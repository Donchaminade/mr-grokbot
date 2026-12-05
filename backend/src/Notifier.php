<?php
declare(strict_types=1);

namespace App;

/** Prévient les abonnés confirmés d'une nouveauté (file d'envoi : outbox, traitée par lot). */
final class Notifier
{
    public static function announce(string $kind, string $title, string $summary, string $path): int
    {
        $subs = Db::all("SELECT email, unsub_token FROM newsletter_subscribers WHERE status = 'confirmed' ORDER BY id LIMIT 5000");
        $label = $kind === 'formation' ? 'Nouvelle formation' : 'Nouvelle astuce';
        $url = Util::frontUrl($path);
        foreach ($subs as $s) {
            $unsub = Util::frontUrl('/newsletter/desinscription?token=' . $s['unsub_token']);
            $text = "$label : $title\n\n$summary\n\nÀ lire : $url\n\nSe désabonner : $unsub";
            $html = Mailer::wrap("$label : $title", '<p>' . htmlspecialchars($summary, ENT_QUOTES, 'UTF-8') . '</p>', $url, 'Découvrir', '<a href="' . htmlspecialchars($unsub, ENT_QUOTES) . '" style="color:#6b756f">Se désabonner</a>');
            Mailer::enqueue($s['email'], "$label — $title", $text, $html, 'newsletter');
        }
        Mailer::flush(50);
        return count($subs);
    }
}
