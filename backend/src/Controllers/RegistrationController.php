<?php
declare(strict_types=1);

namespace App\Controllers;

use App\{Audit, Db, HttpException, Mailer, RateLimiter, Request, Response, Serializer, Settings, Util, Validator};

final class RegistrationController
{
    public static function mine(Request $req): array
    {
        $rows = Db::all(
            "SELECT r.*, f.slug AS formation_slug, f.title AS formation_title, f.start_at FROM registrations r JOIN formations f ON f.id = r.formation_id WHERE r.user_id = ? ORDER BY r.created_at DESC",
            [$req->user()['id']]
        );
        return ['items' => array_map([Serializer::class, 'registration'], $rows)];
    }

    public static function register(Request $req, array $a): Response
    {
        $u = $req->user();
        RateLimiter::enforce('register_formation', (string) $u['id'], 10, 3600);
        if (!Settings::get('registrations_open')) {
            throw new HttpException(403, 'Les inscriptions sont momentanément fermées.', [], 'registrations_closed');
        }
        if (Settings::get('require_verified_email') && $u['email_verified_at'] === null) {
            throw new HttpException(403, 'Confirmez votre adresse e-mail avant de vous inscrire.', [], 'email_unverified');
        }
        $d = Validator::check($req->json(), [
            'level' => 'required,string,in:Débutant|Intermédiaire|Avancé',
            'phone' => 'string,max:30,regex:/^[0-9+() .-]{6\,30}$/',
            'motivation' => 'string,max:1000',
            'consent' => 'required,bool',
        ]);
        if ($d['consent'] !== true) {
            throw HttpException::validation(['consent' => 'Le consentement est requis.']);
        }
        $result = Db::transaction(function () use ($a, $u, $d) {
            // Verrou de ligne : la capacité est contrôlée côté serveur, sans course entre deux inscriptions simultanées.
            $f = Db::one("SELECT * FROM formations WHERE slug = ? AND status = 'published' FOR UPDATE", [$a['slug']]);
            if ($f === null) {
                throw HttpException::notFound('Formation introuvable.');
            }
            if (strtotime($f['end_at'] . ' UTC') < time()) {
                throw new HttpException(409, 'Cette formation est terminée.', [], 'formation_ended');
            }
            $taken = (int) Db::val("SELECT COUNT(*) FROM registrations WHERE formation_id = ? AND status = 'confirmed'", [$f['id']]);
            $existing = Db::one('SELECT * FROM registrations WHERE formation_id = ? AND user_id = ? FOR UPDATE', [$f['id'], $u['id']]);
            if ($existing && $existing['status'] === 'confirmed') {
                throw HttpException::conflict('Vous êtes déjà inscrit à cette formation.', 'duplicate');
            }
            if ($taken >= (int) $f['capacity']) {
                throw HttpException::conflict('Cette formation est complète.', 'full');
            }
            $now = Db::now();
            if ($existing) {
                Db::update('registrations', ['status' => 'confirmed', 'cancelled_at' => null, 'level' => $d['level'], 'phone' => $d['phone'] ?? null, 'motivation' => $d['motivation'] ?? null, 'consent_at' => $now, 'created_at' => $now], ['id' => $existing['id']]);
                $id = (int) $existing['id'];
            } else {
                $ref = Util::ref();
                $id = Db::insert('registrations', [
                    'ref' => $ref, 'formation_id' => $f['id'], 'user_id' => $u['id'], 'level' => $d['level'],
                    'phone' => $d['phone'] ?? null, 'motivation' => $d['motivation'] ?? null, 'consent_at' => $now, 'status' => 'confirmed', 'created_at' => $now,
                ]);
            }
            return [$id, $f];
        });
        [$id, $f] = $result;
        $row = Db::one('SELECT r.*, f.slug AS formation_slug, f.title AS formation_title, f.start_at FROM registrations r JOIN formations f ON f.id = r.formation_id WHERE r.id = ?', [$id]);
        Audit::log($req, 'registration.create', 'allowed', 'registration', $id, ['formation' => $f['slug']]);
        $date = gmdate('d/m/Y à H:i', strtotime($f['start_at'] . ' UTC')) . ' (heure de Lomé, UTC)';
        $text = "Bonjour {$u['name']},\n\nVotre inscription à « {$f['title']} » est confirmée.\nRéférence : {$row['ref']}\nDate : $date\nLieu : {$f['location']}\n\nGérer mes inscriptions : " . Util::frontUrl('/mes-inscriptions');
        $html = Mailer::wrap('Inscription confirmée', '<p>Bonjour ' . htmlspecialchars($u['name'], ENT_QUOTES) . ',</p><p>Votre inscription à <strong>' . htmlspecialchars($f['title'], ENT_QUOTES) . '</strong> est confirmée.</p><p>Référence : <strong>' . $row['ref'] . '</strong><br>Date : ' . $date . '<br>Lieu : ' . htmlspecialchars($f['location'], ENT_QUOTES) . '</p>', Util::frontUrl('/mes-inscriptions'), 'Mes inscriptions');
        Mailer::sendNow($u['email'], 'Inscription confirmée — ' . $f['title'], $text, $html);
        return Response::json(['registration' => Serializer::registration($row)], 201);
    }

    public static function cancel(Request $req, array $a): Response
    {
        $u = $req->user();
        if (!ctype_digit($a['id'])) {
            throw HttpException::notFound();
        }
        $n = Db::exec("UPDATE registrations SET status = 'cancelled', cancelled_at = ? WHERE id = ? AND user_id = ? AND status = 'confirmed'", [Db::now(), (int) $a['id'], $u['id']]);
        if ($n === 0) {
            Audit::log($req, 'registration.cancel', 'denied', 'registration', $a['id'], ['reason' => 'not_found_or_not_owner']);
            throw HttpException::notFound('Inscription introuvable.');
        }
        Audit::log($req, 'registration.cancel', 'allowed', 'registration', $a['id']);
        return Response::noContent();
    }
}
