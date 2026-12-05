<?php
declare(strict_types=1);

// Autoloader PSR-4 maison : namespace App\ => src/
spl_autoload_register(static function (string $class): void {
    $prefix = 'App\\';
    if (strncmp($class, $prefix, strlen($prefix)) !== 0) {
        return;
    }
    $file = __DIR__ . '/' . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
    if (is_file($file)) {
        require $file;
    }
});

define('BASE_PATH', dirname(__DIR__));
date_default_timezone_set('UTC');
mb_internal_encoding('UTF-8');

App\Env::load(BASE_PATH . '/.env');

if (PHP_VERSION_ID < 80200) {
    http_response_code(500);
    exit('PHP 8.2 minimum requis.');
}

// Aucune erreur PHP ne doit fuiter vers le client.
ini_set('display_errors', '0');
ini_set('log_errors', '1');
ini_set('error_log', BASE_PATH . '/storage/logs/php-error.log');
error_reporting(E_ALL);
