<?php
declare(strict_types=1);
// Usage : php bin/seed.php   → insère (sans écraser) les astuces et formations d'exemple, publiées.
require __DIR__ . '/../src/bootstrap.php';

use App\Db;

$now = Db::now();
$n = ['astuces' => 0, 'formations' => 0];
foreach (json_decode((string) file_get_contents(BASE_PATH . '/database/seed/astuces.json'), true, 32, JSON_THROW_ON_ERROR) as $i => $a) {
    if (Db::val('SELECT COUNT(*) FROM astuces WHERE slug = ?', [$a['slug']]) > 0) {
        continue;
    }
    Db::insert('astuces', [
        'slug' => $a['slug'], 'title' => $a['title'], 'category' => $a['category'], 'level' => $a['level'], 'minutes' => $a['minutes'],
        'summary' => $a['summary'], 'intro' => $a['intro'], 'steps' => json_encode($a['steps'], JSON_UNESCAPED_UNICODE),
        'prompt' => $a['prompt'] ?? null, 'pitfall' => $a['pitfall'] ?? null, 'related' => json_encode($a['related'] ?? []),
        'featured' => (int) ($a['featured'] ?? false), 'status' => 'published',
        'published_at' => gmdate('Y-m-d H:i:s', time() - $i * 3600), 'created_at' => $now, 'updated_at' => $now,
    ]);
    $n['astuces']++;
}
foreach (json_decode((string) file_get_contents(BASE_PATH . '/database/seed/formations.json'), true, 32, JSON_THROW_ON_ERROR) as $f) {
    if (Db::val('SELECT COUNT(*) FROM formations WHERE slug = ?', [$f['slug']]) > 0) {
        continue;
    }
    Db::insert('formations', [
        'slug' => $f['slug'], 'title' => $f['title'], 'summary' => $f['summary'], 'description' => $f['description'],
        'start_at' => gmdate('Y-m-d H:i:s', strtotime($f['startISO'])), 'end_at' => gmdate('Y-m-d H:i:s', strtotime($f['endISO'])),
        'duration_label' => $f['durationLabel'], 'format' => $f['format'], 'location' => $f['location'], 'level' => $f['level'],
        'capacity' => $f['capacity'], 'programme' => json_encode($f['programme'], JSON_UNESCAPED_UNICODE),
        'prerequis' => json_encode($f['prerequis'], JSON_UNESCAPED_UNICODE), 'objectifs' => json_encode($f['objectifs'], JSON_UNESCAPED_UNICODE),
        'status' => 'published', 'published_at' => $now, 'created_at' => $now, 'updated_at' => $now,
    ]);
    $n['formations']++;
}
echo "Seed : {$n['astuces']} astuce(s), {$n['formations']} formation(s) ajoutée(s).\n";
