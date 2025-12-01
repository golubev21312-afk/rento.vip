<?php

declare(strict_types=1);

// Загружаем .env из корня монорепо
$envPath = dirname(__DIR__) . '/.env';
if (file_exists($envPath)) {
    foreach (file($envPath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
        if (str_starts_with(trim($line), '#') || !str_contains($line, '=')) continue;
        [$key, $value] = explode('=', $line, 2);
        $_ENV[trim($key)] = trim($value);
        putenv(trim($key) . '=' . trim($value));
    }
}

function env(string $key, mixed $default = null): mixed
{
    return $_ENV[$key] ?? getenv($key) ?: $default;
}

// ── App URLs ───────────────────────────────────────────────────────────
define('APP_BASE_URL', env('APP_BASE_URL', 'http://localhost:8080'));
define('FRONTEND_URL',  env('FRONTEND_URL',  'http://localhost:5173'));

// ── PostgreSQL DSN ─────────────────────────────────────────────────────
define('PG_DSN', sprintf(
    'pgsql:host=%s;port=%s;dbname=%s;sslmode=%s',
    env('DB_HOST', 'localhost'),
    env('DB_PORT', '5432'),
    env('DB_NAME', 'rentfolio'),
    env('DB_SSL_MODE', 'disable')
));
define('PG_USER', env('DB_USER', 'rentfolio'));
define('PG_PASS', env('DB_PASSWORD', ''));

// ── Job Queue (PostgreSQL polling) ─────────────────────────────────────
// Воркеры читают задачи прямо из таблицы job_queue через SELECT FOR UPDATE SKIP LOCKED.
// Нет Redis, нет внешних зависимостей — только PostgreSQL.
define('JOB_POLL_INTERVAL', 1.0);  // секунд ожидания при пустой очереди
define('JOB_MAX_ATTEMPTS', 3);     // максимум попыток на задачу
define('JOB_RETRY_DELAY',  30);    // базовая задержка retry в секундах (×attempt)

// ── SMTP ───────────────────────────────────────────────────────────────
define('SMTP_HOST', env('SMTP_HOST', 'localhost'));
define('SMTP_PORT', (int) env('SMTP_PORT', '587'));
define('SMTP_USER', env('SMTP_USER', ''));
define('SMTP_PASS', env('SMTP_PASSWORD', ''));
define('SMTP_FROM', env('SMTP_FROM', 'noreply@rentfolio.com'));
define('SMTP_FROM_NAME', env('SMTP_FROM_NAME', 'RentFolio'));

// ── VAPID ──────────────────────────────────────────────────────────────
define('VAPID_PUBLIC_KEY', env('VAPID_PUBLIC_KEY', ''));
define('VAPID_PRIVATE_KEY', env('VAPID_PRIVATE_KEY', ''));
define('VAPID_SUBJECT', env('VAPID_SUBJECT', 'mailto:admin@rentfolio.com'));

