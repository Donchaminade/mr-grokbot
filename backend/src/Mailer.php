<?php
declare(strict_types=1);

namespace App;

/**
 * Envoi d'e-mails : SMTP natif (SSL 465 ou STARTTLS 587, AUTH LOGIN) sans dépendance, ou mode « log » (outbox en base).
 * Le flux applicatif n'est jamais bloqué : un échec d'envoi laisse le message dans l'outbox.
 */
final class Mailer
{
    public static function configured(): bool
    {
        return Env::get('MAIL_DRIVER', 'log') === 'smtp' && Env::get('MAIL_HOST') !== null && Env::get('MAIL_FROM_ADDRESS') !== null;
    }

    public static function enqueue(string $to, string $subject, string $text, ?string $html = null, string $kind = 'transactional'): int
    {
        $to = str_replace(["\r", "\n"], '', $to);
        return Db::insert('mail_outbox', [
            'to_email' => $to,
            'subject' => mb_substr(str_replace(["\r", "\n"], ' ', $subject), 0, 200),
            'body_text' => $text,
            'body_html' => $html,
            'kind' => $kind,
            'status' => 'queued',
            'attempts' => 0,
            'created_at' => Db::now(),
        ]);
    }

    public static function sendNow(string $to, string $subject, string $text, ?string $html = null, string $kind = 'transactional'): string
    {
        $id = self::enqueue($to, $subject, $text, $html, $kind);
        return self::deliver($id);
    }

    public static function deliver(int $id): string
    {
        $m = Db::one('SELECT * FROM mail_outbox WHERE id = ?', [$id]);
        if ($m === null || !in_array($m['status'], ['queued', 'failed'], true)) {
            return (string) ($m['status'] ?? 'missing');
        }
        if (!self::configured()) {
            Db::update('mail_outbox', ['status' => 'logged', 'attempts' => (int) $m['attempts'] + 1], ['id' => $id]);
            return 'logged';
        }
        try {
            self::smtp((string) $m['to_email'], (string) $m['subject'], (string) $m['body_text'], $m['body_html'], (string) $m['kind']);
            // Les liens à usage unique ne restent pas lisibles en base une fois l'e-mail parti.
            Db::update('mail_outbox', ['status' => 'sent', 'sent_at' => Db::now(), 'attempts' => (int) $m['attempts'] + 1, 'body_text' => '', 'body_html' => null, 'error' => null], ['id' => $id]);
            return 'sent';
        } catch (\Throwable $e) {
            Db::update('mail_outbox', ['status' => 'failed', 'attempts' => (int) $m['attempts'] + 1, 'error' => mb_substr($e->getMessage(), 0, 250)], ['id' => $id]);
            error_log('mail: ' . $e->getMessage());
            return 'failed';
        }
    }

    /** Traite la file (appelée après une publication et par la tâche cron bin/send-queue.php). */
    public static function flush(int $limit = 50): int
    {
        $n = 0;
        $rows = Db::all("SELECT id FROM mail_outbox WHERE status = 'queued' OR (status = 'failed' AND attempts < 3) ORDER BY id LIMIT " . (int) $limit);
        foreach ($rows as $r) {
            if (in_array(self::deliver((int) $r['id']), ['sent', 'logged'], true)) {
                $n++;
            }
        }
        return $n;
    }

    private static function smtp(string $to, string $subject, string $text, ?string $html, string $kind): void
    {
        $host = (string) Env::get('MAIL_HOST');
        $port = (int) Env::get('MAIL_PORT', '587');
        $enc = strtolower(Env::get('MAIL_ENCRYPTION', 'tls') ?? 'tls'); // ssl | tls | none
        $from = (string) Env::get('MAIL_FROM_ADDRESS');
        $fromName = Env::get('MAIL_FROM_NAME', 'Mr Grokbot') ?? 'Mr Grokbot';
        $remote = ($enc === 'ssl' ? 'ssl://' : 'tcp://') . $host . ':' . $port;
        $ctx = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $host]]);
        $fp = @stream_socket_client($remote, $errno, $errstr, 10, STREAM_CLIENT_CONNECT, $ctx);
        if (!$fp) {
            throw new \RuntimeException("SMTP connexion impossible: $errstr");
        }
        stream_set_timeout($fp, 15);
        $read = function () use ($fp): array {
            $code = 0;
            $lines = [];
            while (($l = fgets($fp, 1024)) !== false) {
                $lines[] = rtrim($l);
                $code = (int) substr($l, 0, 3);
                if (isset($l[3]) && $l[3] === ' ') {
                    break;
                }
            }
            return [$code, implode("\n", $lines)];
        };
        $cmd = function (string $c, array $ok) use ($fp, $read): string {
            fwrite($fp, $c . "\r\n");
            [$code, $msg] = $read();
            if (!in_array($code, $ok, true)) {
                throw new \RuntimeException('SMTP ' . $code . ' ' . substr($msg, 0, 120));
            }
            return $msg;
        };
        try {
            [$code] = $read();
            if ($code !== 220) {
                throw new \RuntimeException('SMTP accueil invalide');
            }
            $ehlo = 'EHLO ' . (parse_url((string) Env::get('APP_URL', 'http://localhost'), PHP_URL_HOST) ?: 'localhost');
            $cmd($ehlo, [250]);
            if ($enc === 'tls') {
                $cmd('STARTTLS', [220]);
                if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) {
                    throw new \RuntimeException('STARTTLS impossible');
                }
                $cmd($ehlo, [250]);
            }
            $user = Env::get('MAIL_USERNAME');
            if ($user !== null) {
                $cmd('AUTH LOGIN', [334]);
                $cmd(base64_encode($user), [334]);
                $cmd(base64_encode((string) Env::get('MAIL_PASSWORD', '')), [235]);
            }
            $cmd('MAIL FROM:<' . $from . '>', [250]);
            $cmd('RCPT TO:<' . $to . '>', [250, 251]);
            $cmd('DATA', [354]);
            fwrite($fp, self::build($from, $fromName, $to, $subject, $text, $html, $kind) . "\r\n.\r\n");
            [$code, $msg] = $read();
            if ($code !== 250) {
                throw new \RuntimeException('SMTP DATA ' . $code . ' ' . substr($msg, 0, 120));
            }
            @fwrite($fp, "QUIT\r\n");
        } finally {
            @fclose($fp);
        }
    }

    private static function build(string $from, string $fromName, string $to, string $subject, string $text, ?string $html, string $kind): string
    {
        $b = 'mg_' . bin2hex(random_bytes(8));
        $enc = fn (string $s): string => '=?UTF-8?B?' . base64_encode($s) . '?=';
        $h = [
            'Date: ' . gmdate('D, d M Y H:i:s') . ' +0000',
            'From: ' . $enc($fromName) . ' <' . $from . '>',
            'To: <' . $to . '>',
            'Subject: ' . $enc($subject),
            'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . (parse_url((string) Env::get('APP_URL', 'http://localhost'), PHP_URL_HOST) ?: 'localhost') . '>',
            'MIME-Version: 1.0',
            'Content-Type: multipart/alternative; boundary="' . $b . '"',
        ];
        if ($kind === 'newsletter') {
            $h[] = 'Precedence: bulk';
            if (preg_match('#https?://\S+/newsletter/desinscription\?token=[A-Za-z0-9]+#', $text, $m)) {
                $h[] = 'List-Unsubscribe: <' . $m[0] . '>';
            }
        }
        $part = fn (string $type, string $body): string => "--$b\r\nContent-Type: $type; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($body));
        $out = implode("\r\n", $h) . "\r\n\r\n" . $part('text/plain', $text);
        if ($html !== null) {
            $out .= $part('text/html', $html);
        }
        $out .= "--$b--";
        // Normalisation CRLF + dot-stuffing (RFC 5321)
        $norm = str_replace(["\r\n", "\r"], "\n", $out);
        $norm = preg_replace('/^\./m', '..', $norm) ?? $norm;
        return str_replace("\n", "\r\n", $norm);
    }

    public static function wrap(string $title, string $bodyHtml, ?string $url = null, ?string $label = null, string $footer = ''): string
    {
        $e = fn (string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $cta = $url ? '<p style="margin:28px 0"><a href="' . $e($url) . '" style="background:#22e07a;color:#04120a;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:8px;display:inline-block">' . $e($label ?? 'Ouvrir') . '</a></p><p style="color:#6b756f;font-size:13px">Si le bouton ne fonctionne pas, copiez ce lien : <br>' . $e($url) . '</p>' : '';
        return '<!doctype html><html lang="fr"><body style="margin:0;background:#f4f6f5;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#0c1410"><div style="max-width:560px;margin:0 auto;padding:32px 20px"><p style="font-weight:700;letter-spacing:.02em;margin:0 0 24px">Mr Grokbot</p><div style="background:#fff;border-radius:12px;padding:28px"><h1 style="font-size:20px;margin:0 0 16px">' . $e($title) . '</h1><div style="font-size:15px;line-height:1.6">' . $bodyHtml . '</div>' . $cta . '</div><p style="color:#6b756f;font-size:12px;margin-top:20px">' . $footer . '</p></div></body></html>';
    }
}
