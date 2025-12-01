<?php

declare(strict_types=1);

namespace RentFolio\Workers;

use Minishlink\WebPush\WebPush;
use Minishlink\WebPush\Subscription;
use Monolog\Logger;

/**
 * PushWorker — отправляет Web Push уведомления через VAPID (без FCM).
 *
 * Payload структура:
 *   user_ids[] — список user_id получателей
 *   title      — заголовок уведомления
 *   body       — текст
 *   icon       — URL иконки
 *   url        — куда вести при клике
 *   badge      — URL badge иконки
 */
class PushWorker
{
    private WebPush $webPush;

    public function __construct(
        private readonly \PDO   $pdo,
        private readonly Logger $log
    ) {
        $this->webPush = new WebPush([
            'VAPID' => [
                'subject'    => VAPID_SUBJECT,
                'publicKey'  => VAPID_PUBLIC_KEY,
                'privateKey' => VAPID_PRIVATE_KEY,
            ],
        ]);
        $this->webPush->setReuseVAPIDHeaders(true);
    }

    public function handle(array $payload): void
    {
        $userIds = $payload['user_ids'] ?? [];
        if (empty($userIds)) return;

        $pushPayload = json_encode([
            'title' => $payload['title'] ?? 'RentFolio',
            'body'  => $payload['body'] ?? '',
            'icon'  => $payload['icon'] ?? '/icons/icon-192.png',
            'url'   => $payload['url'] ?? '/',
            'badge' => $payload['badge'] ?? '/icons/badge.png',
        ]);

        // Загружаем подписки для указанных пользователей
        $placeholders = implode(',', array_fill(0, count($userIds), '?'));
        $stmt = $this->pdo->prepare(
            "SELECT id, push_subscription FROM users
             WHERE id IN ({$placeholders})
               AND push_subscription IS NOT NULL
               AND push_subscription != 'null'"
        );
        $stmt->execute($userIds);

        $sent = 0;
        foreach ($stmt as $row) {
            $subData = json_decode($row['push_subscription'], true);
            if (!$subData) continue;

            try {
                $subscription = Subscription::create($subData);
                $this->webPush->queueNotification($subscription, $pushPayload);
                $sent++;
            } catch (\Throwable $e) {
                $this->log->warning('push queue error', ['user' => $row['id'], 'error' => $e->getMessage()]);
            }
        }

        // Отправляем пакетом
        foreach ($this->webPush->flush() as $report) {
            if (!$report->isSuccess()) {
                $this->log->warning('push failed', [
                    'endpoint' => $report->getEndpoint(),
                    'reason'   => $report->getReason(),
                ]);
                // Если подписка истекла — удаляем её
                if ($report->isSubscriptionExpired()) {
                    $this->removeExpiredSubscription($report->getEndpoint());
                }
            }
        }

        $this->log->info('push notifications sent', ['count' => $sent]);
    }

    private function removeExpiredSubscription(string $endpoint): void
    {
        // Очищаем push_subscription у пользователя с истёкшей подпиской
        $stmt = $this->pdo->prepare(
            "UPDATE users SET push_subscription = NULL
             WHERE push_subscription::jsonb->>'endpoint' = ?"
        );
        $stmt->execute([$endpoint]);
    }
}
