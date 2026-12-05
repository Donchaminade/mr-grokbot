<?php
declare(strict_types=1);

namespace App\Controllers;

use App\{Audit, Auth, Crypto, Db, Env, HttpException, Mailer, RateLimiter, Request, Response, Settings, Totp, Util, Validator};

final class AuthController
{
    public static function me(Request $req): array
    {
        $u = $req->user();
        return [
            'user' => $u ? Auth::publicUser($u) : null,
            'csrfToken' => $u['csrf_token'] ?? null,
            'settings' => Settings::publicOnly(),
        ];
    }

    public static function register(Request $req): Response
    {
        if (!Settings::get('signups_open')) {
            throw new HttpException(403, 'La création de compte est momentanément fermée.', [], 'signups_closed');
        }
        $d = Validator::check($req->json(), [
            'name' => 'required,string,min:2,max:80',
            'email' => 'required,email',
            'password' => 'required,string,max:128',
            'acceptTerms' => 'required,bool',
            'tokenMode' => 'bool',
        ]);
        if ($d['acceptTerms'] !== true) {
            throw HttpException::validation(['acceptTerms' => 'Vous devez accepter les conditions.']);
        }
        if ($issue = Auth::passwordIssue($d['password'], $d['email'], $d['name'])) {
            throw HttpException::validation(['password' => $issue]);
        }
        $now = Db::now();
        try {
            $id = Db::insert('users', [
                'name' => $d['name'], 'email' => $d['email'], 'password_hash' => Auth::hash($d['password']),
                'role' => 'user', 'status' => 'active', 'created_at' => $now, 'updated_at' => $now,
            ]);
        } catch (\PDOException $e) {
            if (($e->errorInfo[1] ?? 0) === 1062) {
                Audit::log($req, 'auth.register', 'failure', null, null, ['email' => $d['email'], 'reason' => 'duplicate']);
                throw HttpException::conflict('Un compte existe déjà avec cette adresse e-mail.', 'email_taken');
            }
            throw $e;
        }
        self::sendVerification($id, $d['email'], $d['name']);
        $user = Db::one('SELECT * FROM users WHERE id = ?', [$id]);
        $tm = (bool) ($d['tokenMode'] ?? false);
        $s = Auth::createSession($id, $req, !$tm);
        Audit::log($req, 'auth.register', 'allowed', 'user', $id, [], $user);
        return Response::json(['user' => Auth::publicUser($user), 'csrfToken' => $s['csrf'], 'token' => $tm ? $s['token'] : null, 'emailDelivery' => Mailer::configured() ? 'sent' : 'unavailable'], 201);
    }

    public static function login(Request $req): Response
    {
        $d = Validator::check($req->json(), ['email' => 'required,email', 'password' => 'required,string,max:128', 'otp' => 'string,max:12', 'tokenMode' => 'bool']);
        RateLimiter::enforce('login_email', $d['email'], 8, 900);
        $u = Db::one('SELECT * FROM users WHERE email = ?', [$d['email']]);
        $fail = function (string $reason) use ($req, $d, $u): never {
            if ($u) {
                $n = (int) $u['failed_logins'] + 1;
                $lock = $n >= 5 ? gmdate('Y-m-d H:i:s', time() + min(3600, 60 * (2 ** min($n - 5, 5)))) : null;
                Db::update('users', ['failed_logins' => $n, 'locked_until' => $lock], ['id' => $u['id']]);
            }
            Audit::log($req, 'auth.login', 'failure', 'user', $u['id'] ?? null, ['email' => $d['email'], 'reason' => $reason]);
            throw new HttpException(401, 'Adresse e-mail ou mot de passe incorrect.', [], 'invalid_credentials');
        };
        if ($u === null) {
            Auth::dummyVerify($d['password']);
            $fail('unknown_user');
        }
        if ($u['locked_until'] !== null && strtotime($u['locked_until'] . ' UTC') > time()) {
            Auth::dummyVerify($d['password']);
            Audit::log($req, 'auth.login', 'denied', 'user', $u['id'], ['email' => $d['email'], 'reason' => 'locked']);
            throw new HttpException(401, 'Adresse e-mail ou mot de passe incorrect.', [], 'invalid_credentials');
        }
        if (!Auth::verify($d['password'], $u['password_hash'])) {
            $fail('bad_password');
        }
        if ($u['status'] !== 'active') {
            Audit::log($req, 'auth.login', 'denied', 'user', $u['id'], ['email' => $d['email'], 'reason' => 'suspended']);
            throw new HttpException(401, 'Adresse e-mail ou mot de passe incorrect.', [], 'invalid_credentials');
        }
        if ((int) $u['totp_enabled'] === 1) {
            $otp = preg_replace('/\s+/', '', (string) ($d['otp'] ?? ''));
            if ($otp === '') {
                return Response::json(['needOtp' => true]);
            }
            $secret = Crypto::decrypt((string) $u['totp_secret']);
            $step = $secret ? Totp::verify($secret, $otp) : null;
            if ($step === null || ($u['totp_last_step'] !== null && $step <= (int) $u['totp_last_step'])) {
                $fail('bad_otp');
            }
            Db::update('users', ['totp_last_step' => $step], ['id' => $u['id']]);
        }
        $upd = ['failed_logins' => 0, 'locked_until' => null, 'last_login_at' => Db::now(), 'last_login_ip' => $req->ip()];
        if (Auth::needsRehash($u['password_hash'])) {
            $upd['password_hash'] = Auth::hash($d['password']);
        }
        Db::update('users', $upd, ['id' => $u['id']]);
        // Rotation : toute ancienne session portée par ce navigateur est supprimée.
        if ($old = Auth::load($req)) {
            Db::exec('DELETE FROM sessions WHERE id = ?', [$old['sid']]);
        }
        $tm = (bool) ($d['tokenMode'] ?? false);
        $s = Auth::createSession((int) $u['id'], $req, !$tm);
        Audit::log($req, 'auth.login', 'allowed', 'user', $u['id'], [], $u);
        $u = Db::one('SELECT * FROM users WHERE id = ?', [$u['id']]);
        return Response::json(['user' => Auth::publicUser($u), 'csrfToken' => $s['csrf'], 'token' => $tm ? $s['token'] : null]);
    }

    public static function logout(Request $req): Response
    {
        Audit::log($req, 'auth.logout');
        Auth::destroyCurrent($req);
        return Response::noContent();
    }

    public static function verifyEmail(Request $req): array
    {
        $d = Validator::check($req->json(), ['token' => 'required,string,max:64']);
        $uid = Auth::consumeToken($d['token'], 'verify');
        if ($uid === null) {
            throw new HttpException(400, 'Ce lien est invalide ou expiré.', [], 'invalid_token');
        }
        Db::exec('UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?', [Db::now(), Db::now(), $uid]);
        Audit::log($req, 'auth.email_verified', 'allowed', 'user', $uid, [], Db::one('SELECT * FROM users WHERE id = ?', [$uid]));
        return ['ok' => true];
    }

    public static function resendVerification(Request $req): array
    {
        $u = $req->user();
        RateLimiter::enforce('resend_verify', (string) $u['id'], 3, 3600);
        if ($u['email_verified_at'] === null) {
            self::sendVerification((int) $u['id'], $u['email'], $u['name']);
        }
        return ['ok' => true, 'emailDelivery' => Mailer::configured() ? 'sent' : 'unavailable'];
    }

    public static function forgotPassword(Request $req): Response
    {
        $d = Validator::check($req->json(), ['email' => 'required,email']);
        $limited = !RateLimiter::hit('forgot_email', $d['email'], 3, 3600);
        $u = $limited ? null : Db::one("SELECT * FROM users WHERE email = ? AND status = 'active'", [$d['email']]);
        if ($u) {
            $token = Auth::issueToken((int) $u['id'], 'reset', 3600);
            $url = Util::frontUrl('/reinitialiser-mot-de-passe?token=' . $token);
            $text = "Bonjour {$u['name']},\n\nVous avez demandé la réinitialisation de votre mot de passe Mr Grokbot.\nOuvrez ce lien (valable 1 heure) :\n$url\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message.";
            $html = Mailer::wrap('Réinitialiser votre mot de passe', '<p>Bonjour ' . htmlspecialchars($u['name'], ENT_QUOTES) . ',</p><p>Vous avez demandé la réinitialisation de votre mot de passe. Ce lien est valable 1 heure.</p><p>Si vous n’êtes pas à l’origine de cette demande, ignorez ce message.</p>', $url, 'Choisir un nouveau mot de passe');
            Mailer::sendNow($u['email'], 'Réinitialisation de votre mot de passe', $text, $html, 'transactional');
            Audit::log($req, 'auth.password_reset_requested', 'allowed', 'user', $u['id'], [], $u);
        } else {
            Audit::log($req, 'auth.password_reset_requested', 'failure', null, null, ['email' => $d['email'], 'reason' => $limited ? 'rate_limited' : 'unknown_user']);
        }
        // Réponse identique, que le compte existe ou non (pas d'énumération).
        return Response::json(['ok' => true, 'message' => 'Si un compte existe pour cette adresse, un e-mail vient d’être envoyé.'], 202);
    }

    public static function resetPassword(Request $req): array
    {
        $d = Validator::check($req->json(), ['token' => 'required,string,max:64', 'password' => 'required,string,max:128']);
        $peek = Auth::peekToken($d['token'], 'reset');
        if ($peek === null) {
            throw new HttpException(400, 'Ce lien est invalide ou expiré.', [], 'invalid_token');
        }
        $u = Db::one('SELECT * FROM users WHERE id = ?', [$peek]);
        if ($issue = Auth::passwordIssue($d['password'], $u['email'], $u['name'])) {
            throw HttpException::validation(['password' => $issue]);
        }
        $uid = Auth::consumeToken($d['token'], 'reset');
        if ($uid === null) {
            throw new HttpException(400, 'Ce lien est invalide ou expiré.', [], 'invalid_token');
        }
        Db::update('users', ['password_hash' => Auth::hash($d['password']), 'failed_logins' => 0, 'locked_until' => null, 'email_verified_at' => $u['email_verified_at'] ?? Db::now(), 'updated_at' => Db::now()], ['id' => $uid]);
        Auth::destroyAll($uid);
        Audit::log($req, 'auth.password_reset', 'allowed', 'user', $uid, [], $u);
        return ['ok' => true];
    }

    public static function changePassword(Request $req): Response
    {
        $u = $req->user();
        $d = Validator::check($req->json(), ['currentPassword' => 'required,string,max:128', 'newPassword' => 'required,string,max:128']);
        RateLimiter::enforce('change_pw', (string) $u['id'], 6, 900);
        if (!Auth::verify($d['currentPassword'], $u['password_hash'])) {
            Audit::log($req, 'auth.password_change', 'failure', 'user', $u['id'], ['reason' => 'bad_current']);
            throw HttpException::validation(['currentPassword' => 'Mot de passe actuel incorrect.']);
        }
        if ($issue = Auth::passwordIssue($d['newPassword'], $u['email'], $u['name'])) {
            throw HttpException::validation(['newPassword' => $issue]);
        }
        Db::update('users', ['password_hash' => Auth::hash($d['newPassword']), 'updated_at' => Db::now()], ['id' => $u['id']]);
        Auth::destroyAll((int) $u['id'], (int) $u['sid']);
        Audit::log($req, 'auth.password_change');
        return Response::json(['ok' => true]);
    }

    public static function updateProfile(Request $req): array
    {
        $u = $req->user();
        $d = Validator::check($req->json(), ['name' => 'required,string,min:2,max:80']);
        Db::update('users', ['name' => $d['name'], 'updated_at' => Db::now()], ['id' => $u['id']]);
        return ['user' => Auth::publicUser(Db::one('SELECT * FROM users WHERE id = ?', [$u['id']]))];
    }

    public static function deleteAccount(Request $req): Response
    {
        $u = $req->user();
        $d = Validator::check($req->json(), ['password' => 'required,string,max:128']);
        RateLimiter::enforce('delete_account', (string) $u['id'], 5, 3600);
        if (!Auth::verify($d['password'], $u['password_hash'])) {
            Audit::log($req, 'account.delete', 'failure', 'user', $u['id'], ['reason' => 'bad_password']);
            throw HttpException::validation(['password' => 'Mot de passe incorrect.']);
        }
        if ($u['role'] === 'admin' && (int) Db::val("SELECT COUNT(*) FROM users WHERE role = 'admin' AND status = 'active'") <= 1) {
            throw HttpException::conflict('Impossible de supprimer le dernier administrateur.', 'last_admin');
        }
        Audit::log($req, 'account.delete', 'allowed', 'user', $u['id']);
        Db::exec('DELETE FROM users WHERE id = ?', [$u['id']]);
        Auth::clearCookie();
        return Response::noContent();
    }

    /** Étape 1 de l'activation 2FA : génère un secret (non actif tant que non confirmé). */
    public static function twoFactorSetup(Request $req): array
    {
        $u = $req->user();
        if ((int) $u['totp_enabled'] === 1) {
            throw HttpException::conflict('La double authentification est déjà active.');
        }
        $secret = Totp::generateSecret();
        Db::update('users', ['totp_secret' => Crypto::encrypt($secret)], ['id' => $u['id']]);
        return ['secret' => $secret, 'otpauthUri' => Totp::uri($secret, $u['email'], 'Mr Grokbot')];
    }

    public static function twoFactorEnable(Request $req): array
    {
        $u = $req->user();
        $d = Validator::check($req->json(), ['code' => 'required,string,max:12']);
        RateLimiter::enforce('totp_enable', (string) $u['id'], 8, 900);
        $secret = $u['totp_secret'] ? Crypto::decrypt((string) $u['totp_secret']) : null;
        $step = $secret ? Totp::verify($secret, preg_replace('/\s+/', '', $d['code'])) : null;
        if ($step === null) {
            throw HttpException::validation(['code' => 'Code incorrect.']);
        }
        Db::update('users', ['totp_enabled' => 1, 'totp_last_step' => $step], ['id' => $u['id']]);
        Audit::log($req, 'auth.2fa_enabled');
        return ['ok' => true];
    }

    public static function twoFactorDisable(Request $req): array
    {
        $u = $req->user();
        $d = Validator::check($req->json(), ['password' => 'required,string,max:128', 'code' => 'required,string,max:12']);
        RateLimiter::enforce('totp_disable', (string) $u['id'], 6, 900);
        $secret = $u['totp_secret'] ? Crypto::decrypt((string) $u['totp_secret']) : null;
        if (!Auth::verify($d['password'], $u['password_hash']) || !$secret || Totp::verify($secret, preg_replace('/\s+/', '', $d['code'])) === null) {
            Audit::log($req, 'auth.2fa_disable', 'failure');
            throw HttpException::validation(['code' => 'Mot de passe ou code incorrect.']);
        }
        Db::update('users', ['totp_enabled' => 0, 'totp_secret' => null, 'totp_last_step' => null], ['id' => $u['id']]);
        Audit::log($req, 'auth.2fa_disabled');
        return ['ok' => true];
    }

    private static function sendVerification(int $userId, string $email, string $name): void
    {
        $token = Auth::issueToken($userId, 'verify', 86400 * 2);
        $url = Util::frontUrl('/verification-email?token=' . $token);
        $text = "Bonjour $name,\n\nBienvenue sur Mr Grokbot. Confirmez votre adresse e-mail (lien valable 48 h) :\n$url";
        $html = Mailer::wrap('Confirmez votre adresse e-mail', '<p>Bonjour ' . htmlspecialchars($name, ENT_QUOTES) . ',</p><p>Bienvenue sur Mr Grokbot. Confirmez votre adresse e-mail pour sécuriser votre compte. Ce lien est valable 48 heures.</p>', $url, 'Confirmer mon adresse');
        Mailer::sendNow($email, 'Confirmez votre adresse e-mail', $text, $html);
    }
}
