<?php
declare(strict_types=1);

namespace App;

/** Mots de passe (argon2id/bcrypt), sessions opaques en base, jetons e-mail à usage unique. */
final class Auth
{
    public const SESSION_TTL = 14 * 86400;   // durée absolue
    public const SESSION_IDLE = 7 * 86400;   // inactivité maximale
    private const COMMON = ['password', 'motdepasse', '1234567890', '0123456789', 'azertyuiop', 'qwertyuiop', 'password123', 'motdepasse1', 'grokbot123', 'mrgrokbot', 'admin12345', 'changeme123', 'iloveyou12', 'azerty12345', 'qwerty12345'];

    public static function cookieName(): string
    {
        return self::cookieSecure() ? '__Host-mg_session' : 'mg_session';
    }

    private static function cookieSecure(): bool
    {
        return Env::isProd() || (($_SERVER['HTTPS'] ?? 'off') !== 'off');
    }

    public static function hash(string $password): string
    {
        if (defined('PASSWORD_ARGON2ID')) {
            return password_hash($password, PASSWORD_ARGON2ID, ['memory_cost' => 19456, 'time_cost' => 2, 'threads' => 1]);
        }
        return password_hash(self::prehash($password), PASSWORD_BCRYPT, ['cost' => 12]);
    }

    public static function verify(string $password, string $hash): bool
    {
        return str_starts_with($hash, '$argon2') ? password_verify($password, $hash) : password_verify(self::prehash($password), $hash);
    }

    public static function needsRehash(string $hash): bool
    {
        if (defined('PASSWORD_ARGON2ID')) {
            return !str_starts_with($hash, '$argon2id$');
        }
        return password_needs_rehash($hash, PASSWORD_BCRYPT, ['cost' => 12]);
    }

    private static function prehash(string $p): string
    {
        return base64_encode(hash('sha256', $p, true)); // contourne la limite de 72 octets de bcrypt
    }

    /** Vérification factice pour égaliser les temps de réponse quand le compte n'existe pas. */
    public static function dummyVerify(string $password): void
    {
        static $dummy = null;
        $dummy ??= self::hash('dummy-password-for-timing');
        self::verify($password, $dummy);
    }

    /** @return string|null message d'erreur ou null si le mot de passe est acceptable */
    public static function passwordIssue(string $password, string $email = '', string $name = ''): ?string
    {
        $len = mb_strlen($password);
        if ($len < 10) {
            return 'Le mot de passe doit contenir au moins 10 caractères.';
        }
        if ($len > 128) {
            return 'Le mot de passe est trop long (128 caractères maximum).';
        }
        if (ctype_digit($password) || in_array(strtolower($password), self::COMMON, true)) {
            return 'Ce mot de passe est trop courant.';
        }
        $local = strtolower(explode('@', $email)[0] ?? '');
        if ($local !== '' && mb_strlen($local) >= 4 && str_contains(strtolower($password), $local)) {
            return 'Le mot de passe ne doit pas contenir votre adresse e-mail.';
        }
        if (count(array_unique(mb_str_split($password))) < 5) {
            return 'Le mot de passe est trop répétitif.';
        }
        return null;
    }

    /** @return array{token:string,csrf:string} */
    public static function createSession(int $userId, Request $req, bool $cookie = true): array
    {
        $token = Crypto::token(32);
        $csrf = Crypto::token(24);
        Db::insert('sessions', [
            'user_id' => $userId,
            'token_hash' => Crypto::hashToken($token),
            'csrf_token' => $csrf,
            'ip' => $req->ip(),
            'user_agent' => $req->userAgent(),
            'created_at' => Db::now(),
            'last_used_at' => Db::now(),
            'expires_at' => gmdate('Y-m-d H:i:s', time() + self::SESSION_TTL),
        ]);
        Db::exec('DELETE FROM sessions WHERE expires_at < ?', [Db::now()]);
        if ($cookie) {
            self::setCookie($token, time() + self::SESSION_TTL);
        }
        return ['token' => $token, 'csrf' => $csrf];
    }

    public static function setCookie(string $value, int $expires): void
    {
        $sameSite = ucfirst(strtolower(Env::get('COOKIE_SAMESITE', 'None') ?? 'None'));
        if (!in_array($sameSite, ['None', 'Lax', 'Strict'], true)) {
            $sameSite = 'Lax';
        }
        $secure = self::cookieSecure();
        if ($sameSite === 'None' && !$secure) {
            $sameSite = 'Lax'; // SameSite=None exige Secure : repli sûr en HTTP local
        }
        setcookie(self::cookieName(), $value, [
            'expires' => $expires,
            'path' => '/',
            'secure' => $secure,
            'httponly' => true,
            'samesite' => $sameSite,
        ]);
    }

    public static function clearCookie(): void
    {
        self::setCookie('', time() - 3600);
    }

    /** Charge la session depuis le cookie ; retourne l'utilisateur (avec session) ou null. */
    public static function load(Request $req): ?array
    {
        // Deux modes : cookie httpOnly (même site) ou jeton Bearer (front et API sur des domaines différents, Safari/ITP compris).
        $tok = $req->cookies[self::cookieName()] ?? null;
        $via = 'cookie';
        if (!is_string($tok) || $tok === '') {
            $h = $req->header('authorization') ?? '';
            $tok = stripos($h, 'Bearer ') === 0 ? trim(substr($h, 7)) : null;
            $via = 'bearer';
        }
        if (!is_string($tok) || !preg_match('/^[a-f0-9]{64}$/', $tok)) {
            return null;
        }
        $row = Db::one(
            'SELECT s.id AS sid, s.csrf_token, s.last_used_at, s.expires_at, u.*
             FROM sessions s JOIN users u ON u.id = s.user_id
             WHERE s.token_hash = ? AND s.expires_at > ?',
            [Crypto::hashToken($tok), Db::now()]
        );
        if ($row === null || $row['status'] !== 'active') {
            return null;
        }
        $row['via'] = $via;
        if (strtotime($row['last_used_at'] . ' UTC') < time() - self::SESSION_IDLE) {
            Db::exec('DELETE FROM sessions WHERE id = ?', [$row['sid']]);
            return null;
        }
        if (strtotime($row['last_used_at'] . ' UTC') < time() - 300) {
            Db::exec('UPDATE sessions SET last_used_at = ? WHERE id = ?', [Db::now(), $row['sid']]);
        }
        return $row;
    }

    public static function destroyCurrent(Request $req): void
    {
        $u = $req->user();
        if ($u) {
            Db::exec('DELETE FROM sessions WHERE id = ?', [$u['sid']]);
        }
        self::clearCookie();
    }

    public static function destroyAll(int $userId, ?int $exceptSid = null): void
    {
        if ($exceptSid) {
            Db::exec('DELETE FROM sessions WHERE user_id = ? AND id <> ?', [$userId, $exceptSid]);
        } else {
            Db::exec('DELETE FROM sessions WHERE user_id = ?', [$userId]);
        }
    }

    /** @return string jeton en clair (à envoyer par e-mail), seul son hash est stocké */
    public static function issueToken(int $userId, string $type, int $ttlSeconds): string
    {
        Db::exec('UPDATE email_tokens SET used_at = ? WHERE user_id = ? AND type = ? AND used_at IS NULL', [Db::now(), $userId, $type]);
        $token = Crypto::token(32);
        Db::insert('email_tokens', [
            'user_id' => $userId,
            'type' => $type,
            'token_hash' => Crypto::hashToken($token),
            'expires_at' => gmdate('Y-m-d H:i:s', time() + $ttlSeconds),
            'created_at' => Db::now(),
        ]);
        return $token;
    }

    /** Lecture sans consommation (validation préalable du formulaire). @return int|null user_id */
    public static function peekToken(string $token, string $type): ?int
    {
        if (!preg_match('/^[a-f0-9]{64}$/', $token)) {
            return null;
        }
        $v = Db::val('SELECT user_id FROM email_tokens WHERE token_hash = ? AND type = ? AND used_at IS NULL AND expires_at > ?', [Crypto::hashToken($token), $type, Db::now()]);
        return $v === null ? null : (int) $v;
    }

    /** Consomme un jeton (atomique, usage unique). @return int|null user_id */
    public static function consumeToken(string $token, string $type): ?int
    {
        if (!preg_match('/^[a-f0-9]{64}$/', $token)) {
            return null;
        }
        $h = Crypto::hashToken($token);
        $row = Db::one('SELECT id, user_id FROM email_tokens WHERE token_hash = ? AND type = ? AND used_at IS NULL AND expires_at > ?', [$h, $type, Db::now()]);
        if ($row === null) {
            return null;
        }
        $n = Db::exec('UPDATE email_tokens SET used_at = ? WHERE id = ? AND used_at IS NULL', [Db::now(), $row['id']]);
        return $n === 1 ? (int) $row['user_id'] : null;
    }

    /** @param array<string,mixed> $u @return array<string,mixed> */
    public static function publicUser(array $u): array
    {
        return [
            'id' => (int) $u['id'],
            'name' => $u['name'],
            'email' => $u['email'],
            'role' => $u['role'],
            'emailVerified' => $u['email_verified_at'] !== null,
            'totpEnabled' => (int) ($u['totp_enabled'] ?? 0) === 1,
            'createdAt' => Db::iso($u['created_at']),
        ];
    }
}
