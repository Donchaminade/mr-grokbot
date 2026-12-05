<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\{Audit, Auth, Db, Env, HttpException, Mailer, RateLimiter, Request, Response, Settings, Util, Validator};

final class AdminController
{
    public static function stats(): array
    {
        $c = fn (string $sql, array $p = []): int => (int) Db::val($sql, $p);
        $since7 = gmdate('Y-m-d H:i:s', time() - 7 * 86400);
        $since30 = gmdate('Y-m-d', time() - 29 * 86400) . ' 00:00:00';
        $series = function (string $table, string $where = '1=1') use ($since30): array {
            $rows = Db::all("SELECT DATE(created_at) AS d, COUNT(*) AS n FROM `$table` WHERE created_at >= ? AND $where GROUP BY DATE(created_at)", [$since30]);
            $map = array_column($rows, 'n', 'd');
            $out = [];
            for ($i = 29; $i >= 0; $i--) {
                $d = gmdate('Y-m-d', time() - $i * 86400);
                $out[] = ['date' => $d, 'count' => (int) ($map[$d] ?? 0)];
            }
            return $out;
        };
        return [
            'users' => ['total' => $c('SELECT COUNT(*) FROM users'), 'last7days' => $c('SELECT COUNT(*) FROM users WHERE created_at >= ?', [$since7]), 'verified' => $c('SELECT COUNT(*) FROM users WHERE email_verified_at IS NOT NULL'), 'admins' => $c("SELECT COUNT(*) FROM users WHERE role = 'admin'"), 'suspended' => $c("SELECT COUNT(*) FROM users WHERE status = 'suspended'")],
            'registrations' => ['confirmed' => $c("SELECT COUNT(*) FROM registrations WHERE status = 'confirmed'"), 'last7days' => $c("SELECT COUNT(*) FROM registrations WHERE status = 'confirmed' AND created_at >= ?", [$since7]), 'cancelled' => $c("SELECT COUNT(*) FROM registrations WHERE status = 'cancelled'")],
            'newsletter' => ['confirmed' => $c("SELECT COUNT(*) FROM newsletter_subscribers WHERE status = 'confirmed'"), 'pending' => $c("SELECT COUNT(*) FROM newsletter_subscribers WHERE status = 'pending'"), 'unsubscribed' => $c("SELECT COUNT(*) FROM newsletter_subscribers WHERE status = 'unsubscribed'")],
            'content' => ['astucesPublished' => $c("SELECT COUNT(*) FROM astuces WHERE status = 'published'"), 'astucesDraft' => $c("SELECT COUNT(*) FROM astuces WHERE status = 'draft'"), 'formationsPublished' => $c("SELECT COUNT(*) FROM formations WHERE status = 'published'"), 'formationsDraft' => $c("SELECT COUNT(*) FROM formations WHERE status = 'draft'"), 'seatsTaken' => $c("SELECT COUNT(*) FROM registrations r JOIN formations f ON f.id = r.formation_id WHERE r.status = 'confirmed' AND f.status = 'published'"), 'seatsTotal' => $c("SELECT COALESCE(SUM(capacity),0) FROM formations WHERE status = 'published'")],
            'security' => ['deniedLast24h' => $c("SELECT COUNT(*) FROM audit_logs WHERE outcome <> 'allowed' AND created_at >= ?", [gmdate('Y-m-d H:i:s', time() - 86400)]), 'activeSessions' => $c('SELECT COUNT(*) FROM sessions WHERE expires_at > ?', [Db::now()])],
            'mail' => ['driver' => Mailer::configured() ? 'smtp' : 'log', 'queued' => $c("SELECT COUNT(*) FROM mail_outbox WHERE status = 'queued'"), 'failed' => $c("SELECT COUNT(*) FROM mail_outbox WHERE status = 'failed'"), 'logged' => $c("SELECT COUNT(*) FROM mail_outbox WHERE status = 'logged'")],
            'series' => ['signups' => $series('users'), 'registrations' => $series('registrations', "status = 'confirmed'")],
            'recentAudit' => array_map([self::class, 'auditRow'], Db::all('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 8')),
        ];
    }

    // ---------- Utilisateurs ----------
    public static function users(Request $req): array
    {
        $w = '1=1';
        $p = [];
        if (is_string($req->query['q'] ?? null) && $req->query['q'] !== '') {
            $w .= ' AND (name LIKE ? OR email LIKE ?)';
            $p[] = $p[] = Util::like($req->query['q']);
        }
        if (in_array($req->query['role'] ?? '', ['user', 'admin'], true)) {
            $w .= ' AND role = ?';
            $p[] = $req->query['role'];
        }
        if (in_array($req->query['status'] ?? '', ['active', 'suspended'], true)) {
            $w .= ' AND status = ?';
            $p[] = $req->query['status'];
        }
        $pg = Util::paging($req, 25);
        $total = (int) Db::val("SELECT COUNT(*) FROM users WHERE $w", $p);
        $rows = Db::all("SELECT u.*, (SELECT COUNT(*) FROM registrations r WHERE r.user_id = u.id AND r.status = 'confirmed') AS regs FROM users u WHERE $w ORDER BY u.created_at DESC LIMIT {$pg['per']} OFFSET {$pg['offset']}", $p);
        $items = array_map(fn ($r) => Auth::publicUser($r) + ['status' => $r['status'], 'lastLoginAt' => Db::iso($r['last_login_at']), 'registrations' => (int) $r['regs']], $rows);
        return ['items' => $items, 'total' => $total, 'page' => $pg['page'], 'per' => $pg['per']];
    }

    public static function userUpdate(Request $req, array $a): array
    {
        $me = $req->user();
        $id = (int) $a['id'];
        $u = Db::one('SELECT * FROM users WHERE id = ?', [$id]) ?? throw HttpException::notFound('Utilisateur introuvable.');
        $d = Validator::check($req->json(), ['role' => 'string,in:user|admin', 'status' => 'string,in:active|suspended']);
        if ($id === (int) $me['id']) {
            Audit::log($req, 'user.update', 'denied', 'user', $id, ['reason' => 'self']);
            throw HttpException::conflict('Vous ne pouvez pas modifier votre propre rôle ou statut.', 'self');
        }
        $loseAdmin = $u['role'] === 'admin' && (($d['role'] ?? 'admin') !== 'admin' || ($d['status'] ?? 'active') !== 'active');
        if ($loseAdmin && (int) Db::val("SELECT COUNT(*) FROM users WHERE role = 'admin' AND status = 'active'") <= 1) {
            throw HttpException::conflict('Impossible de retirer le dernier administrateur actif.', 'last_admin');
        }
        $upd = array_intersect_key($d, ['role' => 1, 'status' => 1]);
        if ($upd) {
            $upd['updated_at'] = Db::now();
            Db::update('users', $upd, ['id' => $id]);
            if (isset($d['role']) && $d['role'] !== $u['role'] || ($d['status'] ?? 'active') === 'suspended') {
                Auth::destroyAll($id); // les droits changent : toutes les sessions sont fermées
            }
            Audit::log($req, 'user.update', 'allowed', 'user', $id, ['from' => ['role' => $u['role'], 'status' => $u['status']], 'to' => array_intersect_key($d, ['role' => 1, 'status' => 1])]);
        }
        return ['user' => Auth::publicUser(Db::one('SELECT * FROM users WHERE id = ?', [$id])) + ['status' => Db::val('SELECT status FROM users WHERE id = ?', [$id])]];
    }

    public static function userRevokeSessions(Request $req, array $a): Response
    {
        Auth::destroyAll((int) $a['id']);
        Audit::log($req, 'user.revoke_sessions', 'allowed', 'user', $a['id']);
        return Response::noContent();
    }

    public static function userDelete(Request $req, array $a): Response
    {
        $id = (int) $a['id'];
        $u = Db::one('SELECT * FROM users WHERE id = ?', [$id]) ?? throw HttpException::notFound('Utilisateur introuvable.');
        if ($id === (int) $req->user()['id']) {
            throw HttpException::conflict('Utilisez « Supprimer mon compte » pour votre propre compte.', 'self');
        }
        if ($u['role'] === 'admin' && (int) Db::val("SELECT COUNT(*) FROM users WHERE role = 'admin' AND status = 'active'") <= 1) {
            throw HttpException::conflict('Impossible de supprimer le dernier administrateur.', 'last_admin');
        }
        Db::exec('DELETE FROM users WHERE id = ?', [$id]);
        Audit::log($req, 'user.delete', 'allowed', 'user', $id, ['email' => $u['email']]);
        return Response::noContent();
    }

    // ---------- Audit ----------
    /** @param array<string,mixed> $r @return array<string,mixed> */
    private static function auditRow(array $r): array
    {
        return ['id' => (int) $r['id'], 'actorId' => $r['actor_id'] === null ? null : (int) $r['actor_id'], 'actorEmail' => $r['actor_email'], 'action' => $r['action'], 'outcome' => $r['outcome'], 'targetType' => $r['target_type'], 'targetId' => $r['target_id'], 'ip' => $r['ip'], 'userAgent' => $r['user_agent'], 'meta' => $r['meta'] ? json_decode($r['meta'], true) : null, 'createdAt' => Db::iso($r['created_at'])];
    }

    /** @return array{0:string,1:array<int,mixed>} */
    private static function auditFilter(Request $req): array
    {
        $w = '1=1';
        $p = [];
        if (in_array($req->query['outcome'] ?? '', ['allowed', 'denied', 'failure'], true)) {
            $w .= ' AND outcome = ?';
            $p[] = $req->query['outcome'];
        }
        if (is_string($req->query['action'] ?? null) && preg_match('/^[a-z0-9_.]{1,40}$/', $req->query['action'])) {
            $w .= ' AND action LIKE ?';
            $p[] = $req->query['action'] . '%';
        }
        if (is_string($req->query['q'] ?? null) && $req->query['q'] !== '') {
            $w .= ' AND (actor_email LIKE ? OR ip LIKE ? OR target_id LIKE ?)';
            $p[] = $p[] = $p[] = Util::like($req->query['q']);
        }
        return [$w, $p];
    }

    public static function audit(Request $req): array
    {
        [$w, $p] = self::auditFilter($req);
        $pg = Util::paging($req, 30, 100);
        $total = (int) Db::val("SELECT COUNT(*) FROM audit_logs WHERE $w", $p);
        $rows = Db::all("SELECT * FROM audit_logs WHERE $w ORDER BY id DESC LIMIT {$pg['per']} OFFSET {$pg['offset']}", $p);
        return ['items' => array_map([self::class, 'auditRow'], $rows), 'total' => $total, 'page' => $pg['page'], 'per' => $pg['per']];
    }

    public static function auditCsv(Request $req): Response
    {
        [$w, $p] = self::auditFilter($req);
        $rows = Db::all("SELECT created_at, action, outcome, actor_email, target_type, target_id, ip FROM audit_logs WHERE $w ORDER BY id DESC LIMIT 20000", $p);
        Audit::log($req, 'audit.export', 'allowed', null, null, ['rows' => count($rows)]);
        return Response::text(Util::csv(['Date (UTC)', 'Action', 'Résultat', 'Acteur', 'Cible', 'ID cible', 'IP'], array_map('array_values', $rows)), 'text/csv; charset=utf-8', 'audit-' . gmdate('Ymd') . '.csv');
    }

    // ---------- Paramètres ----------
    public static function settings(): array
    {
        $values = Settings::all();
        $defs = [];
        foreach (Settings::DEFS as $k => $d) {
            $defs[] = ['key' => $k, 'type' => $d['type'], 'label' => $d['label'], 'public' => $d['public'], 'value' => $values[$k]];
        }
        return ['settings' => $defs, 'environment' => ['mailDriver' => Mailer::configured() ? 'smtp' : 'log', 'frontendUrl' => Util::frontUrl(), 'appEnv' => Env::get('APP_ENV', 'production')]];
    }

    public static function settingsUpdate(Request $req): array
    {
        $changed = Settings::update($req->json(), (int) $req->user()['id']);
        Audit::log($req, 'settings.update', 'allowed', null, null, ['changed' => $changed]);
        return self::settings();
    }

    // ---------- Newsletter ----------
    public static function subscribers(Request $req): array
    {
        $w = '1=1';
        $p = [];
        if (in_array($req->query['status'] ?? '', ['pending', 'confirmed', 'unsubscribed'], true)) {
            $w .= ' AND status = ?';
            $p[] = $req->query['status'];
        }
        if (is_string($req->query['q'] ?? null) && $req->query['q'] !== '') {
            $w .= ' AND email LIKE ?';
            $p[] = Util::like($req->query['q']);
        }
        $pg = Util::paging($req, 25);
        $total = (int) Db::val("SELECT COUNT(*) FROM newsletter_subscribers WHERE $w", $p);
        $rows = Db::all("SELECT * FROM newsletter_subscribers WHERE $w ORDER BY id DESC LIMIT {$pg['per']} OFFSET {$pg['offset']}", $p);
        $items = array_map(fn ($r) => ['id' => (int) $r['id'], 'email' => $r['email'], 'status' => $r['status'], 'source' => $r['source'], 'createdAt' => Db::iso($r['created_at']), 'confirmedAt' => Db::iso($r['confirmed_at'])], $rows);
        return ['items' => $items, 'total' => $total, 'page' => $pg['page'], 'per' => $pg['per']];
    }

    public static function subscribersCsv(Request $req): Response
    {
        $rows = Db::all("SELECT email, status, source, created_at, confirmed_at FROM newsletter_subscribers WHERE status <> 'unsubscribed' ORDER BY id LIMIT 50000");
        Audit::log($req, 'newsletter.export', 'allowed', null, null, ['rows' => count($rows)]);
        return Response::text(Util::csv(['E-mail', 'Statut', 'Source', 'Inscrit le (UTC)', 'Confirmé le (UTC)'], array_map('array_values', $rows)), 'text/csv; charset=utf-8', 'abonnes-' . gmdate('Ymd') . '.csv');
    }

    public static function subscriberDelete(Request $req, array $a): Response
    {
        $n = Db::exec('DELETE FROM newsletter_subscribers WHERE id = ?', [(int) $a['id']]);
        if ($n === 0) {
            throw HttpException::notFound();
        }
        Audit::log($req, 'newsletter.subscriber_delete', 'allowed', 'subscriber', $a['id']);
        return Response::noContent();
    }

    // ---------- Boîte d'envoi ----------
    public static function outbox(Request $req): array
    {
        $pg = Util::paging($req, 25);
        $total = (int) Db::val('SELECT COUNT(*) FROM mail_outbox');
        $rows = Db::all("SELECT id, to_email, subject, kind, status, attempts, error, created_at, sent_at, body_text FROM mail_outbox ORDER BY id DESC LIMIT {$pg['per']} OFFSET {$pg['offset']}");
        $items = array_map(fn ($r) => ['id' => (int) $r['id'], 'to' => $r['to_email'], 'subject' => $r['subject'], 'kind' => $r['kind'], 'status' => $r['status'], 'attempts' => (int) $r['attempts'], 'error' => $r['error'], 'createdAt' => Db::iso($r['created_at']), 'sentAt' => Db::iso($r['sent_at']), 'preview' => $r['status'] === 'logged' ? $r['body_text'] : null], $rows);
        return ['items' => $items, 'total' => $total, 'page' => $pg['page'], 'per' => $pg['per'], 'driver' => Mailer::configured() ? 'smtp' : 'log'];
    }

    public static function outboxFlush(Request $req): array
    {
        RateLimiter::enforce('outbox_flush', (string) $req->user()['id'], 20, 600);
        $n = Mailer::flush(100);
        Audit::log($req, 'outbox.flush', 'allowed', null, null, ['processed' => $n]);
        return ['processed' => $n];
    }
}
