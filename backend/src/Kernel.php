<?php
declare(strict_types=1);

namespace App;

final class Kernel
{
    public static function run(): void
    {
        $req = null;
        try {
            $req = Request::fromGlobals();
            $res = self::handle($req);
        } catch (HttpException $e) {
            $res = Response::json(['error' => $e->errorCode, 'message' => $e->getMessage()] + $e->extra, $e->status);
            if ($e->status === 429) {
                $res->headers['Retry-After'] = (string) ($e->extra['retryAfter'] ?? 60);
            }
        } catch (\Throwable $e) {
            error_log(sprintf("[%s] %s in %s:%d\n%s", gmdate('c'), $e->getMessage(), $e->getFile(), $e->getLine(), $e->getTraceAsString()));
            $res = Response::json(['error' => 'server_error', 'message' => 'Une erreur est survenue. Réessayez plus tard.'], 500);
        }
        self::securityHeaders($res);
        if ($req !== null) {
            self::cors($req, $res);
        }
        $res->send();
    }

    private static function handle(Request $req): Response
    {
        // 1. Pré-vol CORS
        if ($req->method === 'OPTIONS') {
            if (!self::originAllowed($req->origin())) {
                throw HttpException::forbidden('Origine non autorisée.');
            }
            return new Response(204, null, [
                'Access-Control-Allow-Methods' => 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
                'Access-Control-Allow-Headers' => 'Content-Type, X-CSRF-Token, Authorization',
                'Access-Control-Max-Age' => '600',
            ]);
        }

        // 2. Limite globale par IP (anti-scan / anti-flood)
        RateLimiter::enforce('global', $req->ip(), (int) Env::get('RATE_GLOBAL_PER_MIN', '240'), 60);

        $routes = require BASE_PATH . '/src/routes.php';
        $method = $req->method === 'HEAD' ? 'GET' : $req->method;
        $m = $routes->match($method, $req->path);
        if ($m === null) {
            throw HttpException::notFound('Route introuvable.');
        }
        if (isset($m['allowed'])) {
            throw new HttpException(405, 'Méthode non autorisée.', [], 'method_not_allowed');
        }
        [$handler, $params, $opts] = $m;

        // 3. Défense CSRF par origine : toute requête modifiante portant un Origin doit venir d'une origine autorisée.
        $unsafe = !in_array($method, ['GET', 'HEAD'], true);
        if ($unsafe) {
            $origin = $req->origin();
            if ($origin !== null && !self::originAllowed($origin)) {
                Audit::log($req, 'security.origin_denied', 'denied', null, null, ['origin' => mb_substr($origin, 0, 120), 'path' => $req->path]);
                throw HttpException::forbidden('Origine non autorisée.');
            }
            if ($origin === null && ($req->header('sec-fetch-site') ?? '') === 'cross-site') {
                throw HttpException::forbidden('Origine non autorisée.');
            }
        }

        // 4. Session
        $user = Auth::load($req);
        if ($user !== null) {
            $req->attrs['user'] = $user;
        }

        // 5. Jeton CSRF (synchronizer token) pour toute route protégée modifiante. Les routes publiques (connexion, inscription,
        //    newsletter…) n'utilisent pas la session et sont protégées par la vérification d'origine ci-dessus.
        if ($unsafe && $user !== null && $user['via'] === 'cookie' && ($opts['auth'] ?? null) !== null && ($opts['csrf'] ?? true)) {
            $sent = $req->header('x-csrf-token') ?? '';
            if (!hash_equals((string) $user['csrf_token'], $sent)) {
                Audit::log($req, 'security.csrf_denied', 'denied', null, null, ['path' => $req->path]);
                throw HttpException::forbidden('Jeton CSRF invalide ou manquant.');
            }
        }

        // 6. Authentification / RBAC
        $auth = $opts['auth'] ?? null;
        if ($auth !== null) {
            if ($user === null) {
                if ($auth === 'admin') {
                    Audit::log($req, 'admin.access', 'denied', 'route', $req->path, ['reason' => 'unauthenticated']);
                }
                throw HttpException::unauthorized();
            }
            if ($auth === 'admin' && $user['role'] !== 'admin') {
                Audit::log($req, 'admin.access', 'denied', 'route', $req->path, ['reason' => 'not_admin']);
                throw HttpException::forbidden();
            }
        }

        // 7. Limite spécifique
        if (isset($opts['limit'])) {
            [$bucket, $max, $window] = $opts['limit'];
            RateLimiter::enforce($bucket, $req->ip(), $max, $window);
        }

        $result = $handler($req, $params);
        $res = $result instanceof Response ? $result : Response::json($result);
        if ($req->method === 'HEAD') {
            $res->raw = '';
        }
        return $res;
    }

    private static function originAllowed(?string $origin): bool
    {
        if ($origin === null) {
            return true;
        }
        return in_array($origin, Env::list('CORS_ALLOWED_ORIGINS'), true);
    }

    private static function cors(Request $req, Response $res): void
    {
        $origin = $req->origin();
        if ($origin !== null && self::originAllowed($origin)) {
            $res->headers['Access-Control-Allow-Origin'] = $origin;
            $res->headers['Access-Control-Allow-Credentials'] = 'true';
            $res->headers['Access-Control-Expose-Headers'] = 'Retry-After, Content-Disposition';
        }
        $res->headers['Vary'] = 'Origin';
    }

    private static function securityHeaders(Response $res): void
    {
        $res->headers += [
            'X-Content-Type-Options' => 'nosniff',
            'X-Frame-Options' => 'DENY',
            'Referrer-Policy' => 'no-referrer',
            'Content-Security-Policy' => "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
            'Permissions-Policy' => 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
            'Cross-Origin-Opener-Policy' => 'same-origin',
            'Cross-Origin-Resource-Policy' => 'cross-origin',
            'Cache-Control' => 'no-store',
            'X-Robots-Tag' => 'noindex, nofollow',
        ];
        if (Env::isProd() || (($_SERVER['HTTPS'] ?? 'off') !== 'off')) {
            $res->headers['Strict-Transport-Security'] = 'max-age=63072000; includeSubDomains; preload';
        }
        header_remove('X-Powered-By');
    }
}
