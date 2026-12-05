<?php
declare(strict_types=1);

namespace App;

final class Serializer
{
    /** @param array<string,mixed> $r @return array<string,mixed> */
    public static function astuce(array $r, bool $admin = false): array
    {
        $o = [
            'slug' => $r['slug'], 'title' => $r['title'], 'category' => $r['category'], 'level' => $r['level'],
            'minutes' => (int) $r['minutes'], 'summary' => $r['summary'], 'intro' => $r['intro'],
            'steps' => Util::jsonList($r['steps']), 'prompt' => $r['prompt'] ?? '', 'pitfall' => $r['pitfall'] ?? '',
            'related' => Util::jsonList($r['related'] ?? null), 'featured' => (bool) $r['featured'],
            'coverUrl' => $r['cover_url'], 'publishedAt' => Db::iso($r['published_at']),
        ];
        if ($admin) {
            $o += ['id' => (int) $r['id'], 'status' => $r['status'], 'createdAt' => Db::iso($r['created_at']), 'updatedAt' => Db::iso($r['updated_at'])];
        }
        return $o;
    }

    /** @param array<string,mixed> $r @return array<string,mixed> */
    public static function formation(array $r, bool $admin = false): array
    {
        $taken = (int) ($r['taken'] ?? 0);
        $o = [
            'slug' => $r['slug'], 'title' => $r['title'], 'summary' => $r['summary'], 'description' => $r['description'],
            'startISO' => Db::iso($r['start_at']), 'endISO' => Db::iso($r['end_at']), 'durationLabel' => $r['duration_label'],
            'format' => $r['format'], 'location' => $r['location'], 'level' => $r['level'], 'capacity' => (int) $r['capacity'],
            'placesLeft' => max(0, (int) $r['capacity'] - $taken), 'programme' => Util::jsonList($r['programme']),
            'prerequis' => Util::jsonList($r['prerequis']), 'objectifs' => Util::jsonList($r['objectifs']),
            'coverUrl' => $r['cover_url'],
        ];
        if ($admin) {
            $o += ['id' => (int) $r['id'], 'status' => $r['status'], 'registrations' => $taken, 'createdAt' => Db::iso($r['created_at']), 'updatedAt' => Db::iso($r['updated_at'])];
        }
        return $o;
    }

    public const FORMATION_SELECT = "SELECT f.*, (SELECT COUNT(*) FROM registrations r WHERE r.formation_id = f.id AND r.status = 'confirmed') AS taken FROM formations f";

    /** @param array<string,mixed> $r @return array<string,mixed> */
    public static function registration(array $r): array
    {
        return [
            'id' => (int) $r['id'], 'ref' => $r['ref'], 'formationSlug' => $r['formation_slug'] ?? null, 'formationTitle' => $r['formation_title'] ?? null,
            'startISO' => isset($r['start_at']) ? Db::iso($r['start_at']) : null,
            'level' => $r['level'], 'phone' => $r['phone'], 'motivation' => $r['motivation'], 'status' => $r['status'],
            'createdAt' => Db::iso($r['created_at']), 'cancelledAt' => Db::iso($r['cancelled_at'] ?? null),
        ];
    }
}
