<?php
declare(strict_types=1);

namespace App;

/** Journal d'audit : actions sensibles autorisées, refusées ou en échec (acteur, IP, horodatage). */
final class Audit
{
    /** @param array<string,mixed> $meta */
    public static function log(Request $req, string $action, string $outcome = 'allowed', ?string $targetType = null, int|string|null $targetId = null, array $meta = [], ?array $actor = null): void
    {
        try {
            $u = $actor ?? $req->user();
            Db::insert('audit_logs', [
                'actor_id' => $u['id'] ?? null,
                'actor_email' => $u['email'] ?? ($meta['email'] ?? null),
                'action' => mb_substr($action, 0, 80),
                'outcome' => $outcome,
                'target_type' => $targetType,
                'target_id' => $targetId === null ? null : (string) $targetId,
                'ip' => $req->ip(),
                'user_agent' => $req->userAgent(),
                'meta' => $meta ? json_encode(self::scrub($meta), JSON_UNESCAPED_UNICODE) : null,
                'created_at' => Db::now(),
            ]);
        } catch (\Throwable $e) {
            error_log('audit: ' . $e->getMessage());
        }
    }

    /** @param array<string,mixed> $meta @return array<string,mixed> */
    private static function scrub(array $meta): array
    {
        foreach ($meta as $k => $v) {
            if (preg_match('/pass|token|secret|otp|code/i', (string) $k)) {
                $meta[$k] = '[masqué]';
            }
        }
        return $meta;
    }
}
