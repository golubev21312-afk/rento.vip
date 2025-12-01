<?php

declare(strict_types=1);

namespace RentFolio\Workers;

use Monolog\Logger;
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception as MailerException;
use Twig\Environment;
use Twig\Loader\FilesystemLoader;

/**
 * EmailWorker — отправляет письма через PHPMailer + Twig шаблоны.
 *
 * Типы писем:
 *   welcome        — приветственное после регистрации
 *   verify         — верификация email
 *   forgot_password — ссылка сброса пароля
 *   booking_request — хосту о новой заявке
 *   booking_confirmed — гостю с PDF ваучером
 *   booking_rejected  — гостю об отклонении
 *   review_reply   — гостю об ответе хоста на отзыв
 */
class EmailWorker
{
    private Environment $twig;

    public function __construct(
        private readonly \PDO    $pdo,
        private readonly Logger  $log
    ) {
        $loader     = new FilesystemLoader(__DIR__ . '/../templates');
        $this->twig = new Environment($loader, ['cache' => false]);
    }

    public function handle(array $payload): void
    {
        $type = $payload['type'] ?? throw new \InvalidArgumentException('Missing email type');

        match ($type) {
            'welcome'            => $this->sendWelcome($payload),
            'verify'             => $this->sendVerify($payload),
            'forgot_password'    => $this->sendForgotPassword($payload),
            'booking_request'    => $this->sendBookingRequest($payload),
            'booking_confirmed'  => $this->sendBookingConfirmed($payload),
            'booking_rejected'   => $this->sendBookingRejected($payload),
            'booking_cancelled'  => $this->sendBookingCancelled($payload),
            'review_reply'       => $this->sendReviewReply($payload),
            default              => throw new \RuntimeException("Unknown email type: {$type}"),
        };
    }

    private function sendWelcome(array $payload): void
    {
        $html = $this->twig->render('welcome.twig', [
            'name' => $payload['name'],
        ]);
        $this->send($payload['email'], 'Добро пожаловать в RentFolio!', $html);
    }

    private function sendVerify(array $payload): void
    {
        $html = $this->twig->render('verify.twig', [
            'name'       => $payload['name'],
            'verify_url' => $payload['verify_url'],
        ]);
        $this->send($payload['email'], 'Подтвердите ваш email — RentFolio', $html);
    }

    private function sendForgotPassword(array $payload): void
    {
        $html = $this->twig->render('forgot_password.twig', [
            'name'      => $payload['name'],
            'reset_url' => $payload['reset_url'],
        ]);
        $this->send($payload['email'], 'Сброс пароля — RentFolio', $html);
    }

    private function sendBookingRequest(array $payload): void
    {
        $html = $this->twig->render('booking_request.twig', $payload);
        $this->send($payload['host_email'], 'Новый запрос на бронирование — RentFolio', $html);
    }

    private function sendBookingConfirmed(array $payload): void
    {
        $html = $this->twig->render('booking_confirmed.twig', $payload);
        $mail = $this->createMailer();
        $mail->addAddress($payload['guest_email'], $payload['guest_name'] ?? '');
        $mail->Subject = 'Бронирование подтверждено — RentFolio';
        $mail->isHTML(true);
        $mail->Body = $html;

        // PDF ваучер как вложение
        if (!empty($payload['pdf_content'])) {
            $mail->addStringAttachment(
                base64_decode($payload['pdf_content']),
                "voucher_{$payload['booking_id']}.pdf",
                'base64',
                'application/pdf'
            );
        }

        $mail->send();
        $this->log->info('booking_confirmed email sent', ['to' => $payload['guest_email']]);
    }

    private function sendBookingRejected(array $payload): void
    {
        $html = $this->twig->render('booking_rejected.twig', $payload);
        $this->send($payload['guest_email'], 'Запрос на бронирование отклонён — RentFolio', $html);
    }

    private function sendBookingCancelled(array $payload): void
    {
        $html = $this->twig->render('booking_cancelled.twig', $payload);
        // Отправляем обеим сторонам (recipient определяется payload)
        $recipient = $payload['recipient_email'] ?? $payload['guest_email'] ?? '';
        $this->send($recipient, 'Бронирование отменено — RentFolio', $html);
    }

    private function sendReviewReply(array $payload): void
    {
        $html = $this->twig->render('review_reply.twig', $payload);
        $this->send($payload['guest_email'], 'Хост ответил на ваш отзыв — RentFolio', $html);
    }

    private function send(string $to, string $subject, string $html): void
    {
        $mail = $this->createMailer();
        $mail->addAddress($to);
        $mail->Subject = $subject;
        $mail->isHTML(true);
        $mail->Body    = $html;
        $mail->AltBody = strip_tags(str_replace(['<br>', '<br/>', '<br />'], "\n", $html));
        $mail->send();
        $this->log->info('email sent', ['to' => $to, 'subject' => $subject]);
    }

    private function createMailer(): PHPMailer
    {
        $mail = new PHPMailer(true);
        $mail->isSMTP();
        $mail->Host       = SMTP_HOST;
        $mail->SMTPAuth   = true;
        $mail->Username   = SMTP_USER;
        $mail->Password   = SMTP_PASS;
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
        $mail->Port       = SMTP_PORT;
        $mail->CharSet    = 'UTF-8';
        $mail->setFrom(SMTP_FROM, SMTP_FROM_NAME);
        return $mail;
    }
}
