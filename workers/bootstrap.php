<?php

declare(strict_types=1);

require_once __DIR__ . '/config.php';
require_once __DIR__ . '/vendor/autoload.php';

use Monolog\Logger;
use Monolog\Handler\RotatingFileHandler;
use Monolog\Handler\StreamHandler;
use RentFolio\Workers\EmailWorker;
use RentFolio\Workers\PushWorker;
use RentFolio\Workers\NotifyWorker;
use RentFolio\Workers\CleanupWorker;

// ── Логгер ─────────────────────────────────────────────────────────────
$log = new Logger('workers');
$log->pushHandler(new RotatingFileHandler(__DIR__ . '/logs/workers.log', 7, Logger::DEBUG));
$log->pushHandler(new StreamHandler('php://stderr', Logger::WARNING));

// ── PostgreSQL ─────────────────────────────────────────────────────────
try {
    $pdo = new PDO(PG_DSN, PG_USER, PG_PASS, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
    $log->info('PostgreSQL connected');
} catch (\PDOException $e) {
    $log->critical('PostgreSQL connection failed', ['error' => $e->getMessage()]);
    exit(1);
}

// ── Воркеры ────────────────────────────────────────────────────────────
$workers = [
    'email'   => new EmailWorker($pdo, $log),
    'push'    => new PushWorker($pdo, $log),
    'notify'  => new NotifyWorker($pdo, $log),
    'cleanup' => new CleanupWorker($pdo, $log),
];

// ── Graceful shutdown ──────────────────────────────────────────────────
$running = true;
if (function_exists('pcntl_signal')) {
    pcntl_signal(SIGTERM, function () use (&$running) { $running = false; });
    pcntl_signal(SIGINT,  function () use (&$running) { $running = false; });
}

$log->info('Workers started, polling job_queue via PostgreSQL...');

// ── Главный цикл — polling PostgreSQL ──────────────────────────────────
// Вместо BRPOP Redis используем SELECT FOR UPDATE SKIP LOCKED.
// Это атомарная операция: два воркера не захватят одну и ту же задачу.
while ($running) {
    if (function_exists('pcntl_signal_dispatch')) {
        pcntl_signal_dispatch();
    }

    // Атомарно берём следующую задачу из очереди
    try {
        $pdo->beginTransaction();

        $stmt = $pdo->prepare(
            "SELECT id, type, payload, attempts
             FROM job_queue
             WHERE status = 'pending' AND run_at <= NOW()
             ORDER BY run_at ASC
             LIMIT 1 FOR UPDATE SKIP LOCKED"
        );
        $stmt->execute();
        $row = $stmt->fetch();

        if (!$row) {
            $pdo->rollBack();
            // Очередь пуста — ждём перед следующим опросом
            usleep((int)(JOB_POLL_INTERVAL * 1_000_000));
            continue;
        }

        // Пометить задачу как processing
        $pdo->prepare(
            "UPDATE job_queue
             SET status = 'processing', locked_at = NOW(), attempts = attempts + 1
             WHERE id = ?"
        )->execute([$row['id']]);

        $pdo->commit();

    } catch (\PDOException $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        $log->error('DB error while fetching job', ['error' => $e->getMessage()]);
        usleep((int)(JOB_POLL_INTERVAL * 1_000_000));
        continue;
    }

    $type    = $row['type'];
    $payload = json_decode($row['payload'], true);
    $attempt = (int) $row['attempts'] + 1;

    $log->info('Processing job', ['type' => $type, 'attempt' => $attempt]);

    // ── Job routing map: тип задачи → воркер + опциональный email_type ──
    $jobRouteMap = [
        // Фаза 02: auth emails
        'send_verification_email'      => ['worker' => 'email', 'email_type' => 'verify'],
        'send_forgot_password_email'   => ['worker' => 'email', 'email_type' => 'forgot_password'],
        // Фаза 05: booking emails
        'send_booking_request_email'   => ['worker' => 'email', 'email_type' => 'booking_request'],
        'send_booking_confirmed_email' => ['worker' => 'email', 'email_type' => 'booking_confirmed'],
        'send_booking_rejected_email'  => ['worker' => 'email', 'email_type' => 'booking_rejected'],
        'send_booking_cancelled_email' => ['worker' => 'email', 'email_type' => 'booking_cancelled'],
        'send_review_reply_email'      => ['worker' => 'email', 'email_type' => 'review_reply'],
        // Фаза 05: push/notify/cleanup
        'send_push_notification'       => ['worker' => 'push'],
        'send_notification'            => ['worker' => 'notify'],
        'cleanup'                      => ['worker' => 'cleanup'],
    ];

    try {
        if (!isset($jobRouteMap[$type])) {
            throw new \RuntimeException("Unknown job type: {$type}");
        }

        $route = $jobRouteMap[$type];

        // Трансформируем payload для email-воркера: добавляем type + строим URL
        if ($route['worker'] === 'email') {
            $payload['type'] = $route['email_type'];
            if ($route['email_type'] === 'verify' && isset($payload['verify_token'])) {
                $payload['verify_url'] = FRONTEND_URL . '/verify-email?token=' . $payload['verify_token'];
            }
            if ($route['email_type'] === 'forgot_password' && isset($payload['reset_token'])) {
                $payload['reset_url'] = FRONTEND_URL . '/reset-password?token=' . $payload['reset_token'];
            }
        }

        $workers[$route['worker']]->handle($payload);

        $pdo->prepare("UPDATE job_queue SET status = 'done' WHERE id = ?")
            ->execute([$row['id']]);

        $log->info('Job done', ['type' => $type]);

    } catch (\Throwable $e) {
        $log->error('Job failed', [
            'type'    => $type,
            'attempt' => $attempt,
            'error'   => $e->getMessage(),
        ]);

        if ($attempt < JOB_MAX_ATTEMPTS) {
            // Экспоненциальная задержка retry: 30s, 60s, 90s
            $delaySecs = $attempt * JOB_RETRY_DELAY;
            $pdo->prepare(
                "UPDATE job_queue
                 SET status = 'pending', locked_at = NULL,
                     run_at = NOW() + make_interval(secs => ?)
                 WHERE id = ?"
            )->execute([$delaySecs, $row['id']]);
            $log->info('Job requeued', ['type' => $type, 'delay_secs' => $delaySecs]);
        } else {
            $pdo->prepare(
                "UPDATE job_queue SET status = 'failed', error_message = ? WHERE id = ?"
            )->execute([$e->getMessage(), $row['id']]);
            $log->error('Job exhausted all attempts', ['type' => $type]);
        }
    }
}

$log->info('Workers stopped gracefully');
