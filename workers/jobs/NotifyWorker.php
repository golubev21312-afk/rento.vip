<?php

declare(strict_types=1);

namespace RentFolio\Workers;

use Monolog\Logger;

/**
 * NotifyWorker — записывает уведомления в БД и инвалидирует Redis кэш.
 */
class NotifyWorker
{
    public function __construct(
        private readonly \PDO   $pdo,
        private readonly Logger $log
    ) {}

    public function handle(array $payload): void
    {
        $stmt = $this->pdo->prepare(
            "INSERT INTO notifications (user_id, type, title, body, link, meta)
             VALUES (?, ?, ?, ?, ?, ?::jsonb)"
        );

        $userIds = is_array($payload['user_ids']) ? $payload['user_ids'] : [$payload['user_id']];

        foreach ($userIds as $userId) {
            $stmt->execute([
                $userId,
                $payload['type'],
                $payload['title'],
                $payload['body'],
                $payload['link'] ?? null,
                json_encode($payload['meta'] ?? []),
            ]);
        }

        $this->log->info('notifications saved', [
            'type'  => $payload['type'],
            'count' => count($userIds),
        ]);
    }
}
