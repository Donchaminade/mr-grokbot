<?php
declare(strict_types=1);

namespace App;

/** Limiteur à fenêtre fixe, stocké en base (atomique via INSERT … ON DUPLICATE KEY UPDATE) : fonctionne sans Redis. */
final class RateLimiter
{
    public static function hit(string $bucket, string $subject, int $limit, int $windowSeconds): bool
    {
        $key = hash('sha256', $bucket . '|' . $subject);
        $window = intdiv(time(), $windowSeconds) * $windowSeconds;
        Db::exec(
            'INSERT INTO rate_limits (k, window_start, hits) VALUES (?, ?, 1)
             ON DUPLICATE KEY UPDATE hits = IF(window_start = VALUES(window_start), hits + 1, 1), window_start = VALUES(window_start)',
            [$key, $window]
        );
        $hits = (int) Db::val('SELECT hits FROM rate_limits WHERE k = ?', [$key]);
        if (random_int(1, 200) === 1) {
            Db::exec('DELETE FROM rate_limits WHERE window_start < ?', [time() - 86400]);
        }
        return $hits <= $limit;
    }

    public static function enforce(string $bucket, string $subject, int $limit, int $windowSeconds): void
    {
        if (!self::hit($bucket, $subject, $limit, $windowSeconds)) {
            throw new HttpException(429, 'Trop de tentatives. Réessayez dans quelques instants.', ['retryAfter' => $windowSeconds], 'rate_limited');
        }
    }
}
