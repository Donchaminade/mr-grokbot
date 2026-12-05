<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Controllers\PublicController;
use App\{Audit, Db, HttpException, Notifier, Request, Response, Serializer, Settings, Util, Validator};

final class ContentController
{
    private const LEVELS = 'Débutant|Intermédiaire|Avancé';

    // ---------- Astuces ----------
    public static function astucesList(Request $req): array
    {
        $w = '1=1';
        $p = [];
        if (in_array($req->query['status'] ?? '', ['draft', 'published'], true)) {
            $w .= ' AND status = ?';
            $p[] = $req->query['status'];
        }
        if (is_string($req->query['q'] ?? null) && $req->query['q'] !== '') {
            $w .= ' AND (title LIKE ? OR slug LIKE ?)';
            $p[] = $p[] = Util::like($req->query['q']);
        }
        $rows = Db::all("SELECT * FROM astuces WHERE $w ORDER BY updated_at DESC LIMIT 300", $p);
        return ['items' => array_map(fn ($r) => Serializer::astuce($r, true), $rows)];
    }

    public static function astuceGet(Request $req, array $a): array
    {
        $r = Db::one('SELECT * FROM astuces WHERE id = ?', [(int) $a['id']]) ?? throw HttpException::notFound();
        return ['item' => Serializer::astuce($r, true)];
    }

    public static function astuceSave(Request $req, array $a = []): Response
    {
        $id = isset($a['id']) ? (int) $a['id'] : null;
        $old = $id ? (Db::one('SELECT * FROM astuces WHERE id = ?', [$id]) ?? throw HttpException::notFound()) : null;
        $body = $req->json();
        $d = Validator::check($body, [
            'title' => 'required,string,min:3,max:200',
            'slug' => 'string,max:120,regex:/^[a-z0-9]+(-[a-z0-9]+)*$/',
            'category' => 'required,string,in:' . implode('|', PublicController::CATEGORIES),
            'level' => 'required,string,in:' . self::LEVELS,
            'minutes' => 'required,int',
            'summary' => 'required,string,min:10,max:400',
            'intro' => 'required,string,min:10,max:4000',
            'prompt' => 'string,max:2000',
            'pitfall' => 'string,max:1000',
            'coverUrl' => 'string,max:500,url',
            'featured' => 'bool',
            'status' => 'required,string,in:draft|published',
            'notify' => 'bool',
        ]);
        if ($d['minutes'] < 1 || $d['minutes'] > 60) {
            throw HttpException::validation(['minutes' => 'Entre 1 et 60 minutes.']);
        }
        $steps = self::pairs($body['steps'] ?? null, 'steps', 1, 12, 'title', 'text', 120, 1200);
        $related = self::slugList($body['related'] ?? []);
        $slug = $d['slug'] ?? ($old['slug'] ?? Util::slugify($d['title']));
        $slug = Util::uniqueSlug('astuces', $slug, $id);
        $now = Db::now();
        $publishing = $d['status'] === 'published' && ($old === null || $old['status'] !== 'published');
        $row = [
            'slug' => $slug, 'title' => $d['title'], 'category' => $d['category'], 'level' => $d['level'], 'minutes' => $d['minutes'],
            'summary' => $d['summary'], 'intro' => $d['intro'], 'steps' => json_encode($steps, JSON_UNESCAPED_UNICODE),
            'prompt' => $d['prompt'] ?? null, 'pitfall' => $d['pitfall'] ?? null, 'related' => json_encode($related),
            'cover_url' => $d['coverUrl'] ?? null, 'featured' => (int) ($d['featured'] ?? false), 'status' => $d['status'], 'updated_at' => $now,
            'published_at' => $d['status'] === 'published' ? ($old['published_at'] ?? $now) : null,
        ];
        if ($old) {
            Db::update('astuces', $row, ['id' => $id]);
        } else {
            $row += ['created_by' => $req->user()['id'], 'created_at' => $now];
            $id = Db::insert('astuces', $row);
        }
        Audit::log($req, $old ? 'astuce.update' : 'astuce.create', 'allowed', 'astuce', $id, ['slug' => $slug, 'status' => $d['status']]);
        $notified = 0;
        if ($publishing && ($d['notify'] ?? false) && Settings::get('notify_on_publish')) {
            $notified = Notifier::announce('astuce', $d['title'], $d['summary'], '/astuces/' . $slug);
            Audit::log($req, 'newsletter.announce', 'allowed', 'astuce', $id, ['recipients' => $notified]);
        }
        $saved = Db::one('SELECT * FROM astuces WHERE id = ?', [$id]);
        return Response::json(['item' => Serializer::astuce($saved, true), 'notified' => $notified], $old ? 200 : 201);
    }

    public static function astuceDelete(Request $req, array $a): Response
    {
        $n = Db::exec('DELETE FROM astuces WHERE id = ?', [(int) $a['id']]);
        if ($n === 0) {
            throw HttpException::notFound();
        }
        Audit::log($req, 'astuce.delete', 'allowed', 'astuce', $a['id']);
        return Response::noContent();
    }

    // ---------- Formations ----------
    public static function formationsList(Request $req): array
    {
        $rows = Db::all(Serializer::FORMATION_SELECT . ' ORDER BY f.start_at DESC LIMIT 300');
        return ['items' => array_map(fn ($r) => Serializer::formation($r, true), $rows)];
    }

    public static function formationGet(Request $req, array $a): array
    {
        $r = Db::one(Serializer::FORMATION_SELECT . ' WHERE f.id = ?', [(int) $a['id']]) ?? throw HttpException::notFound();
        return ['item' => Serializer::formation($r, true)];
    }

    public static function formationSave(Request $req, array $a = []): Response
    {
        $id = isset($a['id']) ? (int) $a['id'] : null;
        $old = $id ? (Db::one('SELECT * FROM formations WHERE id = ?', [$id]) ?? throw HttpException::notFound()) : null;
        $body = $req->json();
        $d = Validator::check($body, [
            'title' => 'required,string,min:3,max:200',
            'slug' => 'string,max:120,regex:/^[a-z0-9]+(-[a-z0-9]+)*$/',
            'summary' => 'required,string,min:10,max:400',
            'description' => 'required,string,min:10,max:4000',
            'startISO' => 'required,date',
            'endISO' => 'required,date',
            'durationLabel' => 'required,string,max:40',
            'format' => 'required,string,in:En ligne|Présentiel',
            'location' => 'required,string,max:200',
            'level' => 'required,string,in:' . self::LEVELS,
            'capacity' => 'required,int',
            'coverUrl' => 'string,max:500,url',
            'status' => 'required,string,in:draft|published',
            'notify' => 'bool',
        ]);
        $start = strtotime($d['startISO']);
        $end = strtotime($d['endISO']);
        if ($end <= $start) {
            throw HttpException::validation(['endISO' => 'La fin doit être postérieure au début.']);
        }
        if ($d['capacity'] < 1 || $d['capacity'] > 5000) {
            throw HttpException::validation(['capacity' => 'Entre 1 et 5000 places.']);
        }
        if ($old) {
            $taken = (int) Db::val("SELECT COUNT(*) FROM registrations WHERE formation_id = ? AND status = 'confirmed'", [$id]);
            if ($d['capacity'] < $taken) {
                throw HttpException::validation(['capacity' => "Déjà $taken inscrits : la capacité ne peut pas être inférieure."]);
            }
        }
        $programme = [];
        foreach (is_array($body['programme'] ?? null) ? $body['programme'] : [] as $i => $b) {
            if (!is_array($b) || !is_string($b['title'] ?? null) || !is_array($b['items'] ?? null) || count($b['items']) > 12) {
                throw HttpException::validation(['programme' => 'Bloc de programme invalide.']);
            }
            $programme[] = ['title' => mb_substr(trim($b['title']), 0, 120), 'items' => self::strings($b['items'], 'programme', 300)];
        }
        if (!$programme || count($programme) > 10) {
            throw HttpException::validation(['programme' => 'Entre 1 et 10 blocs de programme.']);
        }
        $prerequis = self::strings($body['prerequis'] ?? [], 'prerequis', 300);
        $objectifs = self::strings($body['objectifs'] ?? [], 'objectifs', 300);
        $slug = Util::uniqueSlug('formations', $d['slug'] ?? ($old['slug'] ?? Util::slugify($d['title'])), $id);
        $now = Db::now();
        $publishing = $d['status'] === 'published' && ($old === null || $old['status'] !== 'published');
        $row = [
            'slug' => $slug, 'title' => $d['title'], 'summary' => $d['summary'], 'description' => $d['description'],
            'start_at' => gmdate('Y-m-d H:i:s', $start), 'end_at' => gmdate('Y-m-d H:i:s', $end), 'duration_label' => $d['durationLabel'],
            'format' => $d['format'], 'location' => $d['location'], 'level' => $d['level'], 'capacity' => $d['capacity'],
            'programme' => json_encode($programme, JSON_UNESCAPED_UNICODE), 'prerequis' => json_encode($prerequis, JSON_UNESCAPED_UNICODE),
            'objectifs' => json_encode($objectifs, JSON_UNESCAPED_UNICODE), 'cover_url' => $d['coverUrl'] ?? null,
            'status' => $d['status'], 'updated_at' => $now, 'published_at' => $d['status'] === 'published' ? ($old['published_at'] ?? $now) : null,
        ];
        if ($old) {
            Db::update('formations', $row, ['id' => $id]);
        } else {
            $row += ['created_by' => $req->user()['id'], 'created_at' => $now];
            $id = Db::insert('formations', $row);
        }
        Audit::log($req, $old ? 'formation.update' : 'formation.create', 'allowed', 'formation', $id, ['slug' => $slug, 'status' => $d['status']]);
        $notified = 0;
        if ($publishing && ($d['notify'] ?? false) && Settings::get('notify_on_publish')) {
            $notified = Notifier::announce('formation', $d['title'], $d['summary'], '/formations/' . $slug);
            Audit::log($req, 'newsletter.announce', 'allowed', 'formation', $id, ['recipients' => $notified]);
        }
        $saved = Db::one(Serializer::FORMATION_SELECT . ' WHERE f.id = ?', [$id]);
        return Response::json(['item' => Serializer::formation($saved, true), 'notified' => $notified], $old ? 200 : 201);
    }

    public static function formationDelete(Request $req, array $a): Response
    {
        $taken = (int) Db::val("SELECT COUNT(*) FROM registrations WHERE formation_id = ? AND status = 'confirmed'", [(int) $a['id']]);
        if ($taken > 0) {
            throw HttpException::conflict("Cette formation compte $taken inscription(s) : passez-la en brouillon ou annulez les inscriptions d'abord.", 'has_registrations');
        }
        $n = Db::exec('DELETE FROM formations WHERE id = ?', [(int) $a['id']]);
        if ($n === 0) {
            throw HttpException::notFound();
        }
        Audit::log($req, 'formation.delete', 'allowed', 'formation', $a['id']);
        return Response::noContent();
    }

    // ---------- Inscriptions ----------
    public static function registrations(Request $req): Response
    {
        [$where, $p] = self::regFilter($req);
        $pg = Util::paging($req, 25);
        $total = (int) Db::val("SELECT COUNT(*) FROM registrations r JOIN users u ON u.id = r.user_id JOIN formations f ON f.id = r.formation_id WHERE $where", $p);
        $rows = Db::all(
            "SELECT r.*, u.name AS user_name, u.email AS user_email, f.title AS formation_title, f.slug AS formation_slug FROM registrations r JOIN users u ON u.id = r.user_id JOIN formations f ON f.id = r.formation_id WHERE $where ORDER BY r.created_at DESC LIMIT {$pg['per']} OFFSET {$pg['offset']}",
            $p
        );
        $items = array_map(fn ($r) => Serializer::registration($r) + ['userName' => $r['user_name'], 'userEmail' => $r['user_email']], $rows);
        return Response::json(['items' => $items, 'total' => $total, 'page' => $pg['page'], 'per' => $pg['per']]);
    }

    public static function registrationsCsv(Request $req): Response
    {
        [$where, $p] = self::regFilter($req);
        $rows = Db::all("SELECT r.ref, f.title AS formation, u.name, u.email, r.phone, r.level, r.status, r.motivation, r.created_at FROM registrations r JOIN users u ON u.id = r.user_id JOIN formations f ON f.id = r.formation_id WHERE $where ORDER BY r.created_at DESC LIMIT 20000", $p);
        Audit::log($req, 'registrations.export', 'allowed', null, null, ['rows' => count($rows)]);
        return Response::text(Util::csv(['Référence', 'Formation', 'Nom', 'E-mail', 'Téléphone', 'Niveau', 'Statut', 'Motivation', 'Date (UTC)'], array_map('array_values', $rows)), 'text/csv; charset=utf-8', 'inscriptions-' . gmdate('Ymd') . '.csv');
    }

    public static function registrationCancel(Request $req, array $a): Response
    {
        $n = Db::exec("UPDATE registrations SET status = 'cancelled', cancelled_at = ? WHERE id = ? AND status = 'confirmed'", [Db::now(), (int) $a['id']]);
        if ($n === 0) {
            throw HttpException::notFound();
        }
        Audit::log($req, 'registration.cancel_by_admin', 'allowed', 'registration', $a['id']);
        return Response::noContent();
    }

    /** @return array{0:string,1:array<int,mixed>} */
    private static function regFilter(Request $req): array
    {
        $w = '1=1';
        $p = [];
        if (in_array($req->query['status'] ?? '', ['confirmed', 'cancelled'], true)) {
            $w .= ' AND r.status = ?';
            $p[] = $req->query['status'];
        }
        if (isset($req->query['formation']) && ctype_digit((string) $req->query['formation'])) {
            $w .= ' AND r.formation_id = ?';
            $p[] = (int) $req->query['formation'];
        }
        if (is_string($req->query['q'] ?? null) && $req->query['q'] !== '') {
            $w .= ' AND (u.name LIKE ? OR u.email LIKE ? OR r.ref LIKE ?)';
            $p[] = $p[] = $p[] = Util::like($req->query['q']);
        }
        return [$w, $p];
    }

    /** @return string[] */
    private static function strings(mixed $v, string $field, int $max): array
    {
        if (!is_array($v) || !array_is_list($v) || count($v) > 20) {
            throw HttpException::validation([$field => 'Liste invalide.']);
        }
        $out = [];
        foreach ($v as $s) {
            if (!is_string($s) || mb_strlen(trim($s)) > $max) {
                throw HttpException::validation([$field => 'Élément invalide.']);
            }
            if (trim($s) !== '') {
                $out[] = trim($s);
            }
        }
        return $out;
    }

    /** @return array<int,array<string,string>> */
    private static function pairs(mixed $v, string $field, int $min, int $max, string $k1, string $k2, int $l1, int $l2): array
    {
        if (!is_array($v) || !array_is_list($v) || count($v) < $min || count($v) > $max) {
            throw HttpException::validation([$field => "Entre $min et $max éléments."]);
        }
        $out = [];
        foreach ($v as $it) {
            if (!is_array($it) || !is_string($it[$k1] ?? null) || !is_string($it[$k2] ?? null) || trim($it[$k1]) === '' || trim($it[$k2]) === '' || mb_strlen($it[$k1]) > $l1 || mb_strlen($it[$k2]) > $l2) {
                throw HttpException::validation([$field => 'Élément incomplet ou trop long.']);
            }
            $out[] = [$k1 => trim($it[$k1]), $k2 => trim($it[$k2])];
        }
        return $out;
    }

    /** @return string[] */
    private static function slugList(mixed $v): array
    {
        if (!is_array($v) || count($v) > 6) {
            throw HttpException::validation(['related' => 'Liste invalide.']);
        }
        foreach ($v as $s) {
            if (!is_string($s) || !preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/', $s) || strlen($s) > 120) {
                throw HttpException::validation(['related' => 'Slug invalide.']);
            }
        }
        return array_values($v);
    }
}
