<?php
declare(strict_types=1);

namespace App;

final class Response
{
    /** @param array<string,string> $headers */
    public function __construct(public int $status = 200, public mixed $body = null, public array $headers = [], public ?string $raw = null)
    {
    }

    public static function json(mixed $data, int $status = 200): self
    {
        return new self($status, $data);
    }

    public static function noContent(): self
    {
        return new self(204);
    }

    public static function text(string $body, string $contentType, string $filename = '', int $status = 200): self
    {
        $h = ['Content-Type' => $contentType];
        if ($filename !== '') {
            $h['Content-Disposition'] = 'attachment; filename="' . preg_replace('/[^A-Za-z0-9._-]/', '_', $filename) . '"';
        }
        return new self($status, null, $h, $body);
    }

    public function send(): void
    {
        http_response_code($this->status);
        foreach ($this->headers as $k => $v) {
            header($k . ': ' . str_replace(["\r", "\n"], '', $v));
        }
        if ($this->status === 204) {
            return;
        }
        if ($this->raw !== null) {
            echo $this->raw;
            return;
        }
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($this->body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR);
    }
}
