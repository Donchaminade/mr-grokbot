<?php
declare(strict_types=1);

namespace App\Controllers;

use App\{Audit, Crypto, Db, Env, HttpException, Mailer, Request, Response, Settings, Util, Validator};

final class NewsletterController
{
    public static function subscribe(Request $req): Response
    {
        if (!Settings::get('newsletter_enabled')) {
            throw new HttpException(403, 'L’abonnement aux nouveautés est momentanément fermé.', [], 'newsletter_closed');
        }
        $d = Validator::check($req->json(), ['email' => 'required,email', 'consent' => 'required,bool', 'source' => 'string,max:40,regex:/^[a-z0-9_-]+$/']);
        if ($d['consent'] !== true) {
            throw HttpException::validation(['consent' => 'Le consentement est requis.']);
        }
        $double = Mailer::configured() && (bool) Settings::get('newsletter_double_optin');
        $existing = Db::one('SELECT * FROM newsletter_subscribers WHERE email = ?', [$d['email']]);
        $now = Db::now();
        $token = Crypto::token(24);
        if ($existing === null) {
            Db::insert('newsletter_subscribers', [
                'email' => $d['email'], 'status' => $double ? 'pending' : 'confirmed', 'confirm_hash' => $double ? Crypto::hashToken($token) : null,
                'unsub_token' => Crypto::token(16), 'source' => $d['source'] ?? 'site', 'ip' => $req->ip(), 'consent_at' => $now, 'confirmed_at' => $double ? null : $now, 'created_at' => $now,
            ]);
            $send = $double;
        } elseif ($existing['status'] !== 'confirmed') {
            Db::update('newsletter_subscribers', ['status' => $double ? 'pending' : 'confirmed', 'confirm_hash' => $double ? Crypto::hashToken($token) : null, 'consent_at' => $now, 'confirmed_at' => $double ? null : $now, 'unsubscribed_at' => null], ['id' => $existing['id']]);
            $send = $double;
        } else {
            $send = false; // déjà abonné : réponse identique, aucun e-mail
        }
        if ($send) {
            $url = Util::frontUrl('/newsletter/confirmation?token=' . $token);
            $text = "Confirmez votre abonnement aux nouveautés Mr Grokbot :\n$url\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message.";
            $html = Mailer::wrap('Confirmez votre abonnement', '<p>Vous avez demandé à être prévenu des nouvelles astuces et formations Grok Bot.</p><p>Si vous n’êtes pas à l’origine de cette demande, ignorez ce message.</p>', $url, 'Confirmer mon abonnement');
            Mailer::sendNow($d['email'], 'Confirmez votre abonnement aux nouveautés', $text, $html);
        }
        Audit::log($req, 'newsletter.subscribe', 'allowed', null, null, ['email' => $d['email'], 'double_optin' => $double]);
        return Response::json(['ok' => true, 'status' => $double ? 'pending' : 'confirmed', 'message' => $double ? 'Consultez votre boîte mail pour confirmer votre abonnement.' : 'Merci, vous êtes inscrit aux nouveautés.'], 202);
    }

    public static function confirm(Request $req): array
    {
        $d = Validator::check($req->json(), ['token' => 'required,string,max:64,regex:/^[a-f0-9]+$/']);
        $n = Db::exec("UPDATE newsletter_subscribers SET status = 'confirmed', confirmed_at = ?, confirm_hash = NULL WHERE confirm_hash = ? AND status = 'pending'", [Db::now(), Crypto::hashToken($d['token'])]);
        if ($n === 0) {
            throw new HttpException(400, 'Ce lien est invalide ou a déjà été utilisé.', [], 'invalid_token');
        }
        Audit::log($req, 'newsletter.confirm');
        return ['ok' => true];
    }

    public static function unsubscribe(Request $req): array
    {
        $d = Validator::check($req->json(), ['token' => 'required,string,max:32,regex:/^[a-f0-9]+$/']);
        $n = Db::exec("UPDATE newsletter_subscribers SET status = 'unsubscribed', unsubscribed_at = ?, confirm_hash = NULL WHERE unsub_token = ? AND status <> 'unsubscribed'", [Db::now(), $d['token']]);
        Audit::log($req, 'newsletter.unsubscribe', $n ? 'allowed' : 'failure');
        // Idempotent : toujours succès côté interface (pas d'oracle sur les jetons).
        return ['ok' => true];
    }
}
