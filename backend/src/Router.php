<?php
declare(strict_types=1);

namespace App;

final class Router
{
    /** @var array<int,array{0:string,1:string,2:callable,3:array<string,mixed>}> */
    private array $routes = [];

    /** @param array<string,mixed> $opts auth: user|admin, limit: [bucket,max,seconds], csrf: bool */
    public function add(string $method, string $pattern, callable $handler, array $opts = []): void
    {
        $regex = '#^' . preg_replace('#\{([a-z_]+)\}#', '(?P<$1>[A-Za-z0-9._-]+)', $pattern) . '$#';
        $this->routes[] = [$method, $regex, $handler, $opts];
    }

    /** @return array{0:callable,1:array<string,string>,2:array<string,mixed>}|array{allowed:string[]}|null */
    public function match(string $method, string $path): ?array
    {
        $allowed = [];
        foreach ($this->routes as [$m, $regex, $handler, $opts]) {
            if (preg_match($regex, $path, $mm)) {
                if ($m === $method) {
                    $params = array_filter($mm, 'is_string', ARRAY_FILTER_USE_KEY);
                    return [$handler, $params, $opts];
                }
                $allowed[] = $m;
            }
        }
        return $allowed ? ['allowed' => $allowed] : null;
    }
}
