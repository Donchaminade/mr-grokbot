<?php
// Routeur du serveur PHP intégré (développement local) :  php -S 127.0.0.1:8000 -t public bin/dev-router.php
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$file = __DIR__ . '/../public' . $path;
if ($path !== '/' && is_file($file) && !str_ends_with($path, '.php') && !preg_match('#/\.#', $path)) {
    return false;
}
require __DIR__ . '/../public/index.php';
