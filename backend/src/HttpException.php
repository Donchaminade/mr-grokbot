<?php
declare(strict_types=1);

namespace App;

final class HttpException extends \RuntimeException
{
    /** @param array<string,mixed> $extra */
    public function __construct(public readonly int $status, string $message, public readonly array $extra = [], public readonly string $errorCode = 'error')
    {
        parent::__construct($message);
    }

    /** @param array<string,string> $fields */
    public static function validation(array $fields): self
    {
        return new self(422, 'Certaines informations sont invalides.', ['fields' => $fields], 'validation');
    }

    public static function notFound(string $what = 'Ressource introuvable.'): self
    {
        return new self(404, $what, [], 'not_found');
    }

    public static function forbidden(string $m = 'Accès refusé.'): self
    {
        return new self(403, $m, [], 'forbidden');
    }

    public static function unauthorized(string $m = 'Authentification requise.'): self
    {
        return new self(401, $m, [], 'unauthenticated');
    }

    public static function conflict(string $m, string $code = 'conflict'): self
    {
        return new self(409, $m, [], $code);
    }
}
