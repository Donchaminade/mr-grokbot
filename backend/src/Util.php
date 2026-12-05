<?php
declare(strict_types=1);

namespace App;

final class Util
{
    public static function slugify(string $s): string
    {
        $s = mb_strtolower(trim($s));
        $s = strtr($s, ['à' => 'a', 'â' => 'a', 'ä' => 'a', 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'î' => 'i', 'ï' => 'i', 'ô' => 'o', 'ö' => 'o', 'ù' => 'u', 'û' => 'u', 'ü' => 'u', 'ç' => 'c', 'œ' => 'oe', 'æ' => 'ae', 'ñ' => 'n']);
        $s = preg_replace('/[^a-z0-9]+/', '-', $s) ?? '';
        return trim(mb_substr(trim($s, '-'), 0, 100), '-') ?: 'sans-titre';
    }

    public static function uniqueSlug(string $table, string $base, ?int $exceptId = null): string
    {
        if (!in_array($table, ['astuces', 'formations'], true)) {
            throw new \InvalidArgumentException();
        }
        $slug = $base;
        $i = 2;
        while (Db::val("SELECT COUNT(*) FROM `$table` WHERE slug = ? AND id <> ?", [$slug, $exceptId ?? 0]) > 0) {
            $slug = mb_substr($base, 0, 110) . '-' . $i++;
        }
        return $slug;
    }

    public static function ref(): string
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $out = '';
        for ($i = 0; $i < 6; $i++) {
            $out .= $alphabet[random_int(0, strlen($alphabet) - 1)];
        }
        return 'MG-' . $out;
    }

    public static function frontUrl(string $path = ''): string
    {
        return rtrim(Env::get('FRONTEND_URL', 'https://mr-grokbot.vercel.app') ?? '', '/') . $path;
    }

    /** @return array<int,mixed> */
    public static function jsonList(?string $raw): array
    {
        $d = $raw ? json_decode($raw, true) : [];
        return is_array($d) ? $d : [];
    }

    /** @return array{page:int,per:int,offset:int} */
    public static function paging(Request $req, int $defaultPer = 20, int $maxPer = 100): array
    {
        $page = max(1, (int) ($req->query['page'] ?? 1));
        $per = min($maxPer, max(1, (int) ($req->query['per'] ?? $defaultPer)));
        return ['page' => $page, 'per' => $per, 'offset' => ($page - 1) * $per];
    }

    public static function like(string $q): string
    {
        return '%' . addcslashes(mb_substr($q, 0, 80), '%_\\') . '%';
    }

    public static function csvCell(string|int|null $v): string
    {
        $v = (string) $v;
        // Neutralise l'injection de formules (Excel/Sheets)
        if ($v !== '' && in_array($v[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            $v = "'" . $v;
        }
        return '"' . str_replace('"', '""', $v) . '"';
    }

    /** @param array<int,array<int,string|int|null>> $rows @param string[] $header */
    public static function csv(array $header, array $rows): string
    {
        $out = "\xEF\xBB\xBF" . implode(';', array_map([self::class, 'csvCell'], $header)) . "\r\n";
        foreach ($rows as $r) {
            $out .= implode(';', array_map([self::class, 'csvCell'], $r)) . "\r\n";
        }
        return $out;
    }
}
