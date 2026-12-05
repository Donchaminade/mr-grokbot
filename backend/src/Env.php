<?php
declare(strict_types=1);

namespace App;

/** Chargeur .env minimal (pas de dépendance). Les variables d'environnement réelles restent prioritaires. */
final class Env
{
    /** @var array<string,string> */
    private static array $vars = [];

    public static function load(string $file): void
    {
        if (!is_file($file) || !is_readable($file)) {
            return;
        }
        foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
            $line = trim($line);
            if ($line === '' || $line[0] === '#' || !str_contains($line, '=')) {
                continue;
            }
            [$k, $v] = explode('=', $line, 2);
            $k = trim($k);
            $v = trim($v);
            if (preg_match('/^(["\'])(.*)\1$/s', $v, $m)) {
                $v = $m[2];
            } elseif (($pos = strpos($v, ' #')) !== false) {
                $v = rtrim(substr($v, 0, $pos));
            }
            if (preg_match('/^[A-Z][A-Z0-9_]*$/', $k)) {
                self::$vars[$k] = $v;
            }
        }
    }

    public static function get(string $key, ?string $default = null): ?string
    {
        $real = getenv($key);
        if ($real !== false && $real !== '') {
            return $real;
        }
        $v = self::$vars[$key] ?? null;
        return ($v === null || $v === '') ? $default : $v;
    }

    public static function bool(string $key, bool $default = false): bool
    {
        $v = self::get($key);
        return $v === null ? $default : in_array(strtolower($v), ['1', 'true', 'yes', 'on'], true);
    }

    public static function isProd(): bool
    {
        return self::get('APP_ENV', 'production') === 'production';
    }

    /** @return string[] */
    public static function list(string $key): array
    {
        return array_values(array_filter(array_map('trim', explode(',', self::get($key, '') ?? ''))));
    }
}
