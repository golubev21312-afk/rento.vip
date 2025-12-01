<?php

declare(strict_types=1);

namespace RentFolio\Workers;

use Monolog\Logger;

/**
 * CleanupWorker — периодическая очистка:
 *   orphan_files — файлы без привязки в БД
 *   expired_tokens — verify/reset токены
 *   old_jobs — завершённые job_queue записи старше 7 дней
 */
class CleanupWorker
{
    public function __construct(
        private readonly \PDO   $pdo,
        private readonly Logger $log
    ) {}

    public function handle(array $payload): void
    {
        $task = $payload['task'] ?? 'all';

        match ($task) {
            'expired_tokens'    => $this->cleanExpiredTokens(),
            'old_jobs'          => $this->cleanOldJobs(),
            'jwt_blacklist'     => $this->cleanJwtBlacklist(),
            'all'               => $this->runAll(),
            default             => $this->log->warning('CleanupWorker: unknown task', ['task' => $task]),
        };
    }

    private function runAll(): void
    {
        $this->cleanExpiredTokens();
        $this->cleanOldJobs();
        $this->cleanJwtBlacklist();
    }

    private function cleanExpiredTokens(): void
    {
        // Удаляем истёкшие токены верификации и сброса пароля
        $stmt = $this->pdo->prepare(
            "UPDATE users SET
                verify_token = NULL,
                verify_token_expires_at = NULL
             WHERE verify_token_expires_at < NOW()"
        );
        $stmt->execute();
        $this->log->info('CleanupWorker: expired verify tokens cleared', ['rows' => $stmt->rowCount()]);

        $stmt = $this->pdo->prepare(
            "UPDATE users SET
                reset_token = NULL,
                reset_token_expires_at = NULL
             WHERE reset_token_expires_at < NOW()"
        );
        $stmt->execute();
        $this->log->info('CleanupWorker: expired reset tokens cleared', ['rows' => $stmt->rowCount()]);
    }

    private function cleanOldJobs(): void
    {
        // Удаляем завершённые/провалившиеся задачи старше 7 дней
        $stmt = $this->pdo->prepare(
            "DELETE FROM job_queue
             WHERE status IN ('done', 'failed')
               AND created_at < NOW() - INTERVAL '7 days'"
        );
        $stmt->execute();
        $this->log->info('CleanupWorker: old jobs cleared', ['rows' => $stmt->rowCount()]);
    }

    private function cleanJwtBlacklist(): void
    {
        // Удаляем истёкшие записи из blacklist JWT токенов
        $stmt = $this->pdo->prepare(
            "DELETE FROM jwt_blacklist WHERE expires_at < NOW()"
        );
        $stmt->execute();
        $this->log->info('CleanupWorker: jwt_blacklist cleared', ['rows' => $stmt->rowCount()]);
    }
}
