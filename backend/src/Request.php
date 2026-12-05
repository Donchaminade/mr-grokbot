<?php
declare(strict_types=1);

namespace App;

final class Request
{
    /** @var array<string,mixed>|null */
    private ?array $json = null;
    /** @var array<string,mixed> */
    public array $attrs = [];

    public function __construct(
        public readonly string $method,
        public readonly string $path,
        /** @var array<string,mixed> */
        public readonly array $query,
        /** @var array<string,string> */
        public readonly array $headers,
        public readonly array $cookies,
        public readonly array $files = [],
    ) {
    }

    public static function fromGlobals(): self
    {
        $uri = $_SERVER['REQUEST_URI'] ?? '/';
        $path = rawurldecode((string) parse_url($uri, PHP_URL_PATH));
        $path = '/' . trim(preg_replace('#/+#', '/', $path) ?? '/', '/');
        // Préfixe /api facultatif (utile derrière un proxy ou un rewrite Vercel).
        if ($path === '/api' || str_starts_with($path, '/api/')) {
            $path = substr($path, 4) ?: '/';
        }
        $headers = [];
        foreach ($_SERVER as $k => $v) {
            if (str_starts_with($k, 'HTTP_')) {
                $headers[strtolower(str_replace('_', '-', substr($k, 5)))] = (string) $v;
            }
        }
        if (isset($_SERVER['CONTENT_TYPE'])) {
            $headers['content-type'] = (string) $_SERVER['CONTENT_TYPE'];
        }
        return new self(strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET'), $path, $_GET, $headers, $_COOKIE, $_FILES);
    }

    public function header(string $name): ?string
    {
        return $this->headers[strtolower($name)] ?? null;
    }

    public function ip(): string
    {
        $h = Env::get('TRUSTED_PROXY_HEADER'); // ex. CF-Connecting-IP — uniquement si l'hébergeur est derrière un proxy de confiance
        if ($h !== null) {
            $v = $this->header($h);
            if ($v !== null) {
                $v = trim(explode(',', $v)[0]);
                if (filter_var($v, FILTER_VALIDATE_IP)) {
                    return $v;
                }
            }
        }
        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
        return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '0.0.0.0';
    }

    public function userAgent(): string
    {
        return mb_substr((string) ($this->header('user-agent') ?? ''), 0, 255);
    }

    public function origin(): ?string
    {
        return $this->header('origin');
    }

    public function isJson(): bool
    {
        return str_starts_with(strtolower($this->header('content-type') ?? ''), 'application/json');
    }

    /** @return array<string,mixed> */
    public function json(): array
    {
        if ($this->json !== null) {
            return $this->json;
        }
        $raw = file_get_contents('php://input', false, null, 0, 1_048_577) ?: '';
        if (strlen($raw) > 1_048_576) {
            throw new HttpException(413, 'Requête trop volumineuse.');
        }
        if ($raw === '') {
            return $this->json = [];
        }
        if (!$this->isJson()) {
            throw new HttpException(415, 'Content-Type application/json requis.');
        }
        try {
            $d = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new HttpException(400, 'JSON invalide.');
        }
        if (!is_array($d) || (array_is_list($d) && $d !== [])) {
            throw new HttpException(400, 'Un objet JSON est attendu.');
        }
        return $this->json = $d;
    }

    public function user(): ?array
    {
        return $this->attrs['user'] ?? null;
    }
}
