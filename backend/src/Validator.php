<?php
declare(strict_types=1);

namespace App;

/**
 * Validation stricte par liste blanche : seuls les champs déclarés sont retournés.
 * Règles : required, string, email, int, bool, array, min:n, max:n, in:a|b, regex:/…/, nullable, url, date
 */
final class Validator
{
    /**
     * @param array<string,mixed> $data
     * @param array<string,string> $rules
     * @return array<string,mixed>
     */
    public static function check(array $data, array $rules): array
    {
        $out = [];
        $errors = [];
        foreach ($rules as $field => $spec) {
            $parts = explode(',', str_replace('\,', "\x00", $spec));
            $parts = array_map(fn ($p) => str_replace("\x00", ',', $p), $parts);
            $present = array_key_exists($field, $data);
            $v = $data[$field] ?? null;
            $nullable = in_array('nullable', $parts, true);
            $required = in_array('required', $parts, true);
            if (!$present || $v === null || $v === '') {
                if ($required) {
                    $errors[$field] = 'Ce champ est requis.';
                } elseif ($present) {
                    $out[$field] = $nullable || $v === '' ? null : $v;
                }
                continue;
            }
            $isString = in_array('string', $parts, true) || in_array('email', $parts, true) || in_array('url', $parts, true) || in_array('date', $parts, true);
            $isInt = in_array('int', $parts, true);
            $isBool = in_array('bool', $parts, true);
            $isArray = in_array('array', $parts, true);
            if ($isString) {
                if (!is_string($v)) {
                    $errors[$field] = 'Texte attendu.';
                    continue;
                }
                $v = trim($v);
                if (preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $v)) {
                    $errors[$field] = 'Caractères non autorisés.';
                    continue;
                }
            } elseif ($isInt) {
                if (is_string($v) && preg_match('/^-?\d{1,10}$/', $v)) {
                    $v = (int) $v;
                }
                if (!is_int($v)) {
                    $errors[$field] = 'Nombre entier attendu.';
                    continue;
                }
            } elseif ($isBool) {
                if (!is_bool($v)) {
                    $errors[$field] = 'Booléen attendu.';
                    continue;
                }
            } elseif ($isArray) {
                if (!is_array($v)) {
                    $errors[$field] = 'Liste attendue.';
                    continue;
                }
            }
            foreach ($parts as $p) {
                [$name, $arg] = array_pad(explode(':', $p, 2), 2, null);
                $len = is_string($v) ? mb_strlen($v) : (is_array($v) ? count($v) : (is_int($v) ? $v : 0));
                switch ($name) {
                    case 'min':
                        if ($len < (int) $arg) {
                            $errors[$field] ??= is_string($v) ? "Au moins $arg caractères." : "Minimum $arg.";
                        }
                        break;
                    case 'max':
                        if ($len > (int) $arg) {
                            $errors[$field] ??= is_string($v) ? "Au plus $arg caractères." : "Maximum $arg.";
                        }
                        break;
                    case 'in':
                        if (!in_array($v, explode('|', (string) $arg), true)) {
                            $errors[$field] ??= 'Valeur non autorisée.';
                        }
                        break;
                    case 'email':
                        if (!filter_var($v, FILTER_VALIDATE_EMAIL) || mb_strlen($v) > 254 || preg_match('/[\r\n]/', $v)) {
                            $errors[$field] ??= 'Adresse e-mail invalide.';
                        }
                        break;
                    case 'url':
                        if (!filter_var($v, FILTER_VALIDATE_URL) || !preg_match('#^https?://#i', $v)) {
                            $errors[$field] ??= 'URL invalide.';
                        }
                        break;
                    case 'date':
                        if (!preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/', $v) || strtotime($v) === false) {
                            $errors[$field] ??= 'Date invalide (ISO 8601).';
                        }
                        break;
                    case 'regex':
                        if (!preg_match((string) $arg, (string) $v)) {
                            $errors[$field] ??= 'Format invalide.';
                        }
                        break;
                }
            }
            if ($isString && in_array('email', $parts, true)) {
                $v = strtolower($v);
            }
            $out[$field] = $v;
        }
        if ($errors) {
            throw HttpException::validation($errors);
        }
        return $out;
    }
}
