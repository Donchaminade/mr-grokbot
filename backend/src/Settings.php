<?php
declare(strict_types=1);

namespace App;

/** Paramètres du site, modifiables depuis l'admin. Liste blanche + types stricts. */
final class Settings
{
    /** @var array<string,array{type:string,default:mixed,public:bool,label:string,max?:int}> */
    public const DEFS = [
        'site_name' => ['type' => 'string', 'default' => 'Mr Grokbot', 'public' => true, 'label' => 'Nom du site', 'max' => 80],
        'contact_email' => ['type' => 'string', 'default' => '', 'public' => true, 'label' => 'E-mail de contact', 'max' => 160],
        'announcement' => ['type' => 'string', 'default' => '', 'public' => true, 'label' => 'Bandeau d’annonce (vide = masqué)', 'max' => 200],
        'registrations_open' => ['type' => 'bool', 'default' => true, 'public' => true, 'label' => 'Inscriptions aux formations ouvertes'],
        'signups_open' => ['type' => 'bool', 'default' => true, 'public' => true, 'label' => 'Création de comptes ouverte'],
        'newsletter_enabled' => ['type' => 'bool', 'default' => true, 'public' => true, 'label' => 'Abonnement aux nouveautés activé'],
        'newsletter_double_optin' => ['type' => 'bool', 'default' => true, 'public' => false, 'label' => 'Double opt-in (confirmation par e-mail)'],
        'require_verified_email' => ['type' => 'bool', 'default' => false, 'public' => false, 'label' => 'E-mail vérifié obligatoire pour s’inscrire à une formation'],
        'notify_on_publish' => ['type' => 'bool', 'default' => true, 'public' => false, 'label' => 'Proposer d’avertir les abonnés à la publication'],
    ];

    /** @return array<string,mixed> */
    public static function all(): array
    {
        $out = [];
        foreach (self::DEFS as $k => $d) {
            $out[$k] = $d['default'];
        }
        foreach (Db::all('SELECT `key`, `value` FROM settings') as $row) {
            if (isset(self::DEFS[$row['key']])) {
                $v = json_decode((string) $row['value'], true);
                if ($v !== null && self::typeOk(self::DEFS[$row['key']]['type'], $v)) {
                    $out[$row['key']] = $v;
                }
            }
        }
        return $out;
    }

    public static function get(string $key): mixed
    {
        return self::all()[$key] ?? null;
    }

    /** @return array<string,mixed> */
    public static function publicOnly(): array
    {
        $all = self::all();
        $out = [];
        foreach (self::DEFS as $k => $d) {
            if ($d['public']) {
                $out[$k] = $all[$k];
            }
        }
        return $out;
    }

    /** @param array<string,mixed> $input @return array<string,mixed> valeurs modifiées */
    public static function update(array $input, ?int $userId): array
    {
        $errors = [];
        $clean = [];
        foreach ($input as $k => $v) {
            if (!isset(self::DEFS[$k])) {
                $errors[(string) $k] = 'Paramètre inconnu.';
                continue;
            }
            $d = self::DEFS[$k];
            if (!self::typeOk($d['type'], $v)) {
                $errors[$k] = 'Type invalide.';
                continue;
            }
            if ($d['type'] === 'string') {
                $v = trim((string) $v);
                if (mb_strlen($v) > ($d['max'] ?? 200) || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $v)) {
                    $errors[$k] = 'Valeur trop longue ou invalide.';
                    continue;
                }
                if ($k === 'contact_email' && $v !== '' && !filter_var($v, FILTER_VALIDATE_EMAIL)) {
                    $errors[$k] = 'Adresse e-mail invalide.';
                    continue;
                }
            }
            $clean[$k] = $v;
        }
        if ($errors) {
            throw HttpException::validation($errors);
        }
        $changed = [];
        $current = self::all();
        foreach ($clean as $k => $v) {
            if ($current[$k] === $v) {
                continue;
            }
            Db::exec(
                'INSERT INTO settings (`key`, `value`, updated_by, updated_at) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`), updated_by = VALUES(updated_by), updated_at = VALUES(updated_at)',
                [$k, json_encode($v, JSON_UNESCAPED_UNICODE), $userId, Db::now()]
            );
            $changed[$k] = ['from' => $current[$k], 'to' => $v];
        }
        return $changed;
    }

    private static function typeOk(string $t, mixed $v): bool
    {
        return $t === 'bool' ? is_bool($v) : is_string($v);
    }
}
