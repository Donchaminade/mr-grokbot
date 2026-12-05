<?php
declare(strict_types=1);
/**
 * Tests d'intégration HTTP de l'API (serveur lancé séparément, base dédiée).
 *   php tests/api-test.php http://127.0.0.1:8001
 * Prérequis : variables d'environnement (DB_NAME de test…), migrations + seed appliqués,
 * ADMIN_EMAIL / ADMIN_PASSWORD d'un administrateur de test. Le test lit l'outbox (MAIL_DRIVER=log) pour récupérer les jetons.
 */
require __DIR__ . '/../src/bootstrap.php';

use App\Db;

$base = rtrim($argv[1] ?? 'http://127.0.0.1:8001', '/');
$origin = 'http://localhost:5173';
$pass = 0;
$fail = 0;
$ok = function (bool $cond, string $label) use (&$pass, &$fail): void {
    if ($cond) { $pass++; echo "  ✔ $label\n"; } else { $fail++; echo "  ✘ ÉCHEC : $label\n"; }
};

final class Client
{
    public string $jar;
    public ?string $csrf = null;
    public function __construct(public string $base, public string $origin, public bool $sendOrigin = true)
    {
        $this->jar = tempnam(sys_get_temp_dir(), 'mgjar');
    }
    /** @return array{status:int,json:mixed,headers:array<string,string>,body:string} */
    public function req(string $method, string $path, mixed $body = null, array $headers = [], bool $json = true): array
    {
        $ch = curl_init($this->base . $path);
        $h = $headers;
        if ($this->sendOrigin) { $h[] = 'Origin: ' . $this->origin; }
        if ($this->csrf && !preg_grep('/^X-CSRF/i', $h) && $method !== 'GET') { $h[] = 'X-CSRF-Token: ' . $this->csrf; }
        if ($body !== null && $json) { $h[] = 'Content-Type: application/json'; $body = json_encode($body); }
        curl_setopt_array($ch, [CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true, CURLOPT_COOKIEJAR => $this->jar, CURLOPT_COOKIEFILE => $this->jar, CURLOPT_HTTPHEADER => $h, CURLOPT_TIMEOUT => 20]);
        if ($body !== null) { curl_setopt($ch, CURLOPT_POSTFIELDS, $body); }
        $raw = (string) curl_exec($ch);
        $hs = curl_getinfo($ch, CURLINFO_HEADER_SIZE);
        $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);
        $headers = [];
        foreach (explode("\r\n", substr($raw, 0, $hs)) as $l) { if (str_contains($l, ':')) { [$k, $v] = explode(':', $l, 2); $headers[strtolower(trim($k))] = trim($v); } }
        $b = substr($raw, $hs);
        return ['status' => $status, 'json' => json_decode($b, true), 'headers' => $headers, 'body' => $b];
    }
    public function login(string $email, string $pw): array
    {
        $r = $this->req('POST', '/auth/login', ['email' => $email, 'password' => $pw]);
        $this->csrf = $r['json']['csrfToken'] ?? null;
        return $r;
    }
}

$token = function (string $to, string $needle): ?string {
    $row = Db::one("SELECT body_text FROM mail_outbox WHERE to_email = ? AND body_text LIKE ? ORDER BY id DESC LIMIT 1", [$to, '%' . $needle . '%']);
    return $row && preg_match('/token=([a-f0-9]+)/', $row['body_text'], $m) ? $m[1] : null;
};
$run = bin2hex(random_bytes(3));
$resetRl = fn () => Db::exec('DELETE FROM rate_limits'); // les tests créent beaucoup de comptes depuis une seule IP
$strong = 'Tr0ub4dor&3-' . $run;

echo "── Public\n";
$anon = new Client($base, $origin);
$r = $anon->req('GET', '/health');
$ok($r['status'] === 200 && $r['json']['status'] === 'ok', 'GET /health');
$ok(($r['headers']['x-content-type-options'] ?? '') === 'nosniff' && isset($r['headers']['content-security-policy']) && isset($r['headers']['permissions-policy']) && ($r['headers']['referrer-policy'] ?? '') === 'no-referrer', 'en-têtes de sécurité présents');
$ok(!isset($r['headers']['x-powered-by']), 'X-Powered-By absent');
$r = $anon->req('GET', '/astuces');
$ok($r['status'] === 200 && count($r['json']['items']) >= 10, 'liste des astuces publiées');
$slug = $r['json']['items'][0]['slug'];
$ok($anon->req('GET', "/astuces/$slug")['status'] === 200, 'détail astuce');
$ok($anon->req('GET', '/astuces/inconnu')['status'] === 404, 'astuce inconnue → 404');
$ok($anon->req('GET', "/astuces?category=mail")['status'] === 200, 'filtre catégorie');
$r = $anon->req('GET', "/astuces?q=" . rawurlencode("' OR 1=1 -- "));
$ok($r['status'] === 200 && count($r['json']['items']) === 0, 'sonde SQLi (q) neutralisée');
$ok($anon->req('GET', "/astuces/" . rawurlencode("x' OR '1'='1"))['status'] === 404, 'sonde SQLi (slug) → 404, pas 500');
$r = $anon->req('GET', '/formations');
$ok($r['status'] === 200 && count($r['json']['items']) === 4 && isset($r['json']['items'][0]['placesLeft']), 'liste des formations avec places restantes');
$f = $r['json']['items'][0];
$ok(str_contains($anon->req('GET', '/sitemap.xml')['body'], '<urlset'), 'sitemap.xml dynamique');
$ok($anon->req('GET', '/nimporte-quoi')['status'] === 404, 'route inconnue → 404 JSON');
$ok($anon->req('DELETE', '/astuces')['status'] === 405, 'méthode non autorisée → 405');

echo "── CORS / CSRF\n";
$r = $anon->req('OPTIONS', '/auth/login', null, ['Access-Control-Request-Method: POST']);
$ok($r['status'] === 204 && ($r['headers']['access-control-allow-origin'] ?? '') === $origin && ($r['headers']['access-control-allow-credentials'] ?? '') === 'true', 'pré-vol CORS accepté pour l’origine autorisée');
$evil = new Client($base, 'https://evil.example');
$r = $evil->req('OPTIONS', '/auth/login');
$ok($r['status'] === 403 && !isset($r['headers']['access-control-allow-origin']), 'pré-vol refusé pour une origine inconnue');
$r = $evil->req('POST', '/newsletter/subscribe', ['email' => "evil$run@example.com", 'consent' => true]);
$ok($r['status'] === 403, 'POST depuis une origine non autorisée → 403');
$r = $evil->req('GET', '/astuces');
$ok(!isset($r['headers']['access-control-allow-origin']), 'aucune ACAO pour une origine inconnue (GET)');

echo "── Comptes\n";
$u = new Client($base, $origin);
$email = "user$run@example.com";
$r = $u->req('POST', '/auth/register', ['name' => 'Test User', 'email' => $email, 'password' => 'short', 'acceptTerms' => true]);
$ok($r['status'] === 422 && isset($r['json']['fields']['password']), 'mot de passe faible refusé');
$r = $u->req('POST', '/auth/register', ['name' => 'Test User', 'email' => $email, 'password' => $strong, 'acceptTerms' => false]);
$ok($r['status'] === 422, 'conditions non acceptées refusées');
$r = $u->req('POST', '/auth/register', ['name' => 'Test User', 'email' => $email, 'password' => $strong, 'acceptTerms' => true, 'role' => 'admin']);
$ok($r['status'] === 201 && $r['json']['user']['role'] === 'user', 'inscription OK, champ role ignoré (pas de mass-assignment)');
$u->csrf = $r['json']['csrfToken'];
$ok(isset($r['headers']['set-cookie']) && stripos($r['headers']['set-cookie'], 'httponly') !== false && stripos($r['headers']['set-cookie'], 'samesite') !== false, 'cookie de session httpOnly + SameSite');
$ok(Db::val('SELECT password_hash FROM users WHERE email = ?', [$email]) !== $strong && str_starts_with((string) Db::val('SELECT password_hash FROM users WHERE email = ?', [$email]), '$argon2id$'), 'mot de passe stocké en argon2id');
$r = (new Client($base, $origin))->req('POST', '/auth/register', ['name' => 'Dup', 'email' => $email, 'password' => $strong, 'acceptTerms' => true]);
$ok($r['status'] === 409, 'e-mail déjà utilisé → 409');
$r = $u->req('GET', '/auth/me');
$ok($r['json']['user']['email'] === $email && $r['json']['csrfToken'] === $u->csrf, 'GET /auth/me');
$r = $u->req('POST', '/auth/logout', null, ['X-CSRF-Token: wrong']);
$ok($r['status'] === 403, 'CSRF : jeton invalide → 403');
$v = $token($email, 'verification-email');
$ok($v !== null, 'e-mail de vérification dans l’outbox (mode log)');
$ok($anon->req('POST', '/auth/verify-email', ['token' => str_repeat('a', 64)])['status'] === 400, 'jeton de vérification invalide → 400');
$ok($anon->req('POST', '/auth/verify-email', ['token' => $v])['status'] === 200, 'vérification e-mail');
$ok($anon->req('POST', '/auth/verify-email', ['token' => $v])['status'] === 400, 'jeton à usage unique (rejeu refusé)');
$ok($u->req('GET', '/auth/me')['json']['user']['emailVerified'] === true, 'emailVerified = true');

echo "── Connexion / verrouillage / reset\n";
$c2 = new Client($base, $origin);
$r = $c2->login($email, 'MauvaisMotDePasse!1');
$ok($r['status'] === 401 && $r['json']['error'] === 'invalid_credentials', 'mauvais mot de passe → 401 générique');
$r2 = $c2->req('POST', '/auth/login', ['email' => "inconnu$run@example.com", 'password' => 'MauvaisMotDePasse!1']);
$ok($r2['status'] === 401 && $r2['json']['message'] === $r['json']['message'], 'compte inconnu : même message (pas d’énumération)');
for ($i = 0; $i < 5; $i++) { $c2->login($email, 'MauvaisMotDePasse!1'); }
$ok($c2->login($email, $strong)['status'] === 401, 'compte verrouillé après échecs répétés (même avec le bon mot de passe)');
Db::exec('UPDATE users SET locked_until = NULL, failed_logins = 0 WHERE email = ?', [$email]);
Db::exec("DELETE FROM rate_limits");
$r = $c2->login($email, $strong);
$ok($r['status'] === 200 && $r['json']['user']['email'] === $email, 'connexion OK après déverrouillage');
$r = $anon->req('POST', '/auth/forgot-password', ['email' => "inconnu$run@example.com"]);
$r2 = $anon->req('POST', '/auth/forgot-password', ['email' => $email]);
$ok($r['status'] === 202 && $r2['status'] === 202 && $r['json'] === $r2['json'], 'mot de passe oublié : réponse identique (compte existant ou non)');
$t = $token($email, 'reinitialiser-mot-de-passe');
$ok($t !== null, 'e-mail de réinitialisation émis');
$ok($anon->req('POST', '/auth/reset-password', ['token' => $t, 'password' => 'faible'])['status'] === 422, 'reset : mot de passe faible refusé (jeton non consommé)');
$new = 'N0uveau-Mdp!' . $run;
$ok($anon->req('POST', '/auth/reset-password', ['token' => $t, 'password' => $new])['status'] === 200, 'réinitialisation du mot de passe');
$ok($anon->req('POST', '/auth/reset-password', ['token' => $t, 'password' => $new . 'x'])['status'] === 400, 'jeton de reset à usage unique');
$ok($u->req('GET', '/auth/me')['json']['user'] === null, 'anciennes sessions révoquées après reset');
$u = new Client($base, $origin);
$ok($u->login($email, $new)['status'] === 200, 'connexion avec le nouveau mot de passe');

echo "── Inscriptions aux formations\n";
$ok((new Client($base, $origin))->req('POST', "/formations/{$f['slug']}/register", ['level' => 'Débutant', 'consent' => true])['status'] === 401, 'inscription sans compte → 401');
$r = $u->req('POST', "/formations/{$f['slug']}/register", ['level' => 'Débutant', 'consent' => false]);
$ok($r['status'] === 422, 'consentement obligatoire');
$before = $anon->req('GET', "/formations/{$f['slug']}")['json']['item']['placesLeft'];
$r = $u->req('POST', "/formations/{$f['slug']}/register", ['level' => 'Intermédiaire', 'phone' => '+228 90 00 00 00', 'motivation' => 'Test', 'consent' => true]);
$ok($r['status'] === 201 && str_starts_with($r['json']['registration']['ref'], 'MG-'), 'inscription confirmée avec référence');
$regId = $r['json']['registration']['id'];
$ok($anon->req('GET', "/formations/{$f['slug']}")['json']['item']['placesLeft'] === $before - 1, 'compteur de places décrémenté côté serveur');
$ok($u->req('POST', "/formations/{$f['slug']}/register", ['level' => 'Débutant', 'consent' => true])['status'] === 409, 'doublon refusé');
$ok(count($u->req('GET', '/me/registrations')['json']['items']) === 1, '« Mes inscriptions » lues côté serveur');
$resetRl();
$other = new Client($base, $origin);
$other->req('POST', '/auth/register', ['name' => 'Autre', 'email' => "autre$run@example.com", 'password' => $strong, 'acceptTerms' => true]);
$other->login("autre$run@example.com", $strong);
$ok($other->req('DELETE', "/registrations/$regId")['status'] === 404, 'IDOR : annuler l’inscription d’un autre utilisateur → 404');
$ok($u->req('DELETE', "/registrations/$regId")['status'] === 204, 'annulation de sa propre inscription');
$ok($anon->req('GET', "/formations/{$f['slug']}")['json']['item']['placesLeft'] === $before, 'place libérée');
$ok($u->req('POST', "/formations/{$f['slug']}/register", ['level' => 'Débutant', 'consent' => true])['status'] === 201, 'ré-inscription après annulation');

echo "── Newsletter\n";
$ne = "news$run@example.com";
$r = $anon->req('POST', '/newsletter/subscribe', ['email' => $ne, 'consent' => false]);
$ok($r['status'] === 422, 'consentement requis');
$r = $anon->req('POST', '/newsletter/subscribe', ['email' => $ne, 'consent' => true]);
$ok($r['status'] === 202, 'abonnement accepté');
$r2 = $anon->req('POST', '/newsletter/subscribe', ['email' => $ne, 'consent' => true]);
$ok($r2['status'] === 202 && $r2['json'] === $r['json'], 'réabonnement idempotent (réponse identique)');
$unsub = Db::val('SELECT unsub_token FROM newsletter_subscribers WHERE email = ?', [$ne]);
$ok($anon->req('POST', '/newsletter/unsubscribe', ['token' => $unsub])['status'] === 200 && Db::val('SELECT status FROM newsletter_subscribers WHERE email = ?', [$ne]) === 'unsubscribed', 'désabonnement par jeton');
$anon->req('POST', '/newsletter/subscribe', ['email' => "pending$run@example.com", 'consent' => true]);

echo "── RBAC\n";
$ok($anon->req('GET', '/admin/stats')['status'] === 401, 'admin sans session → 401');
$ok($u->req('GET', '/admin/stats')['status'] === 403, 'admin avec un compte standard → 403');
$ok($u->req('PUT', '/admin/settings', ['site_name' => 'Hack'])['status'] === 403, 'PUT /admin/settings par un utilisateur → 403');
$ok((int) Db::val("SELECT COUNT(*) FROM audit_logs WHERE action = 'admin.access' AND outcome = 'denied'") >= 2, 'accès admin refusés journalisés');

echo "── Administration\n";
$a = new Client($base, $origin);
$ok($a->login((string) getenv('ADMIN_EMAIL'), (string) getenv('ADMIN_PASSWORD'))['status'] === 200, 'connexion admin');
$s = $a->req('GET', '/admin/stats');
$ok($s['status'] === 200 && $s['json']['users']['total'] >= 3 && count($s['json']['series']['signups']) === 30, 'statistiques (utilisateurs, séries 30 jours)');
$r = $a->req('GET', '/admin/users?q=' . rawurlencode($run));
$ok($r['status'] === 200 && $r['json']['total'] >= 2, 'liste et recherche d’utilisateurs');
$uid = Db::val('SELECT id FROM users WHERE email = ?', [$email]);
$ok($a->req('PATCH', "/admin/users/$uid", ['status' => 'suspended'])['status'] === 200, 'suspension d’un utilisateur');
$ok($u->req('GET', '/auth/me')['json']['user'] === null && (new Client($base, $origin))->login($email, $new)['status'] === 401, 'utilisateur suspendu : session coupée et connexion refusée');
$ok($a->req('PATCH', "/admin/users/$uid", ['status' => 'active'])['status'] === 200, 'réactivation');
$aid = Db::val('SELECT id FROM users WHERE email = ?', [getenv('ADMIN_EMAIL')]);
$ok($a->req('PATCH', "/admin/users/$aid", ['role' => 'user'])['status'] === 409, 'un admin ne peut pas se rétrograder lui-même');
$ok($a->req('DELETE', "/admin/users/$aid")['status'] === 409, 'un admin ne peut pas se supprimer lui-même ici');
$ok($a->req('PATCH', "/admin/users/$uid", ['role' => 'superadmin'])['status'] === 422, 'rôle inconnu refusé');

$astuce = ['title' => "Astuce de test $run", 'category' => 'mail', 'level' => 'Débutant', 'minutes' => 4, 'summary' => 'Résumé de test suffisamment long.', 'intro' => 'Introduction de test suffisamment longue.', 'steps' => [['title' => 'Étape 1', 'text' => 'Faire quelque chose.']], 'prompt' => 'Un prompt', 'pitfall' => 'Un piège', 'status' => 'draft', 'featured' => false];
$r = $a->req('POST', '/admin/astuces', $astuce);
$ok($r['status'] === 201 && $r['json']['item']['status'] === 'draft', 'création astuce (brouillon)');
$aid2 = $r['json']['item']['id'];
$aslug = $r['json']['item']['slug'];
$ok($anon->req('GET', "/astuces/$aslug")['status'] === 404, 'brouillon invisible publiquement');
$bad = $astuce; $bad['category'] = 'hack'; $bad['minutes'] = 999;
$ok($a->req('POST', '/admin/astuces', $bad)['status'] === 422, 'validation serveur astuce');
Db::insert('newsletter_subscribers', ['email' => "ok$run@example.com", 'status' => 'confirmed', 'unsub_token' => bin2hex(random_bytes(16)), 'consent_at' => Db::now(), 'created_at' => Db::now()]);
$astuce['status'] = 'published'; $astuce['notify'] = true;
$r = $a->req('PUT', "/admin/astuces/$aid2", $astuce);
$ok($r['status'] === 200 && $r['json']['notified'] >= 1, 'publication + notification des abonnés');
$ok($anon->req('GET', "/astuces/$aslug")['status'] === 200, 'astuce publiée visible');
$ok((int) Db::val("SELECT COUNT(*) FROM mail_outbox WHERE to_email = ? AND kind = 'newsletter'", ["ok$run@example.com"]) === 1, 'e-mail de nouveauté en file / envoyé');
$ok($a->req('DELETE', "/admin/astuces/$aid2")['status'] === 204, 'suppression astuce');

$form = ['title' => "Formation test $run", 'summary' => 'Résumé de formation de test.', 'description' => 'Description de formation de test.', 'startISO' => '2027-03-01T10:00:00Z', 'endISO' => '2027-03-01T12:00:00Z', 'durationLabel' => '2 h', 'format' => 'En ligne', 'location' => 'Visio', 'level' => 'Débutant', 'capacity' => 3, 'programme' => [['title' => 'Bloc', 'items' => ['Point 1']]], 'prerequis' => ['Aucun'], 'objectifs' => ['Un objectif'], 'status' => 'published'];
$r = $a->req('POST', '/admin/formations', $form);
$ok($r['status'] === 201, 'création formation');
$fid = $r['json']['item']['id']; $fslug = $r['json']['item']['slug'];

echo "── Concurrence : 8 inscriptions simultanées pour 3 places\n";
$clients = [];
for ($i = 0; $i < 8; $i++) {
    $resetRl();
    $c = new Client($base, $origin);
    $c->req('POST', '/auth/register', ['name' => "Conc $i", 'email' => "conc$i-$run@example.com", 'password' => $strong, 'acceptTerms' => true]);
    $c->login("conc$i-$run@example.com", $strong);
    $clients[] = $c;
}
$mh = curl_multi_init();
$hs = [];
foreach ($clients as $c) {
    $ch = curl_init($base . "/formations/$fslug/register");
    curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_COOKIEFILE => $c->jar, CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Origin: ' . $origin, 'X-CSRF-Token: ' . $c->csrf], CURLOPT_POSTFIELDS => json_encode(['level' => 'Débutant', 'consent' => true])]);
    curl_multi_add_handle($mh, $ch);
    $hs[] = $ch;
}
do { curl_multi_exec($mh, $running); curl_multi_select($mh); } while ($running);
$codes = array_map(fn ($ch) => curl_getinfo($ch, CURLINFO_RESPONSE_CODE), $hs);
$ok(count(array_filter($codes, fn ($c) => $c === 201)) === 3 && count(array_filter($codes, fn ($c) => $c === 409)) === 5, 'exactement 3 inscriptions acceptées, 5 refusées (complet) — codes : ' . implode(',', $codes));
$ok((int) Db::val("SELECT COUNT(*) FROM registrations WHERE formation_id = ? AND status = 'confirmed'", [$fid]) === 3, 'jamais plus de places que la capacité en base');
$ok($a->req('PUT', "/admin/formations/$fid", array_merge($form, ['capacity' => 2]))['status'] === 422, 'capacité inférieure aux inscrits refusée');
$ok($a->req('DELETE', "/admin/formations/$fid")['status'] === 409, 'suppression d’une formation avec inscrits refusée');
$csv = $a->req('GET', "/admin/registrations.csv?formation=$fid");
$ok($csv['status'] === 200 && str_contains($csv['headers']['content-type'] ?? '', 'text/csv') && substr_count($csv['body'], "\r\n") === 4, 'export CSV des inscriptions');
$ok($a->req('GET', "/admin/registrations?formation=$fid")['json']['total'] === 3, 'liste des inscriptions par formation');

echo "── Paramètres, audit, newsletter, upload\n";
$r = $a->req('PUT', '/admin/settings', ['announcement' => 'Bandeau de test', 'registrations_open' => false]);
$ok($r['status'] === 200, 'mise à jour des paramètres');
$ok($anon->req('GET', '/settings')['json']['settings']['announcement'] === 'Bandeau de test', 'paramètre public visible');
$ok($clients[0]->req('POST', "/formations/{$f['slug']}/register", ['level' => 'Débutant', 'consent' => true])['status'] === 403, 'inscriptions fermées appliquées côté serveur');
$ok($a->req('PUT', '/admin/settings', ['inconnu' => 'x'])['status'] === 422 && $a->req('PUT', '/admin/settings', ['site_name' => 123])['status'] === 422, 'paramètres : liste blanche et types stricts');
$a->req('PUT', '/admin/settings', ['announcement' => '', 'registrations_open' => true]);
$r = $a->req('GET', '/admin/audit?outcome=denied');
$ok($r['status'] === 200 && $r['json']['total'] >= 1 && isset($r['json']['items'][0]['ip']), 'journal d’audit filtré (refus)');
$ok($a->req('GET', '/admin/audit?action=settings')['json']['total'] >= 2, 'journal d’audit : actions de paramètres');
$ok(!str_contains(json_encode($a->req('GET', '/admin/audit?action=auth')['json']), $strong), 'aucun mot de passe dans l’audit');
$subs = $a->req('GET', '/admin/subscribers');
$ok($subs['status'] === 200 && $subs['json']['total'] >= 2, 'liste des abonnés');
Db::insert('newsletter_subscribers', ['email' => "=cmd$run@example.com", 'status' => 'confirmed', 'unsub_token' => bin2hex(random_bytes(16)), 'consent_at' => Db::now(), 'created_at' => Db::now()]);
$csv = $a->req('GET', '/admin/subscribers.csv');
$ok($csv['status'] === 200 && str_contains($csv['body'], "\"'=cmd$run@example.com\""), 'export CSV : injection de formule neutralisée');
$img = imagecreatetruecolor(64, 64); ob_start(); imagepng($img); $png = ob_get_clean();
$tmp = tempnam(sys_get_temp_dir(), 'png'); file_put_contents($tmp, $png);
$up = function (string $file, string $name, string $type) use ($a, $base, $origin): array {
    $ch = curl_init($base . '/admin/uploads');
    curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_COOKIEFILE => $a->jar, CURLOPT_HTTPHEADER => ['Origin: ' . $origin, 'X-CSRF-Token: ' . $a->csrf], CURLOPT_POSTFIELDS => ['file' => new CURLFile($file, $type, $name)]]);
    $b = (string) curl_exec($ch); $s = curl_getinfo($ch, CURLINFO_RESPONSE_CODE); curl_close($ch);
    return ['status' => $s, 'json' => json_decode($b, true)];
};
$r = $up($tmp, 'x.png', 'image/png');
$ok($r['status'] === 201 && str_ends_with($r['json']['url'], '.webp'), 'upload image PNG → WebP ré-encodé');
$img = file_get_contents($r['json']['url']);
$ok($img !== false && str_starts_with((string) $img, 'RIFF'), 'image téléversée accessible');
$php = tempnam(sys_get_temp_dir(), 'php'); file_put_contents($php, '<?php echo "pwn"; ?>');
$ok($up($php, 'shell.png', 'image/png')['status'] === 422, 'upload d’un script PHP déguisé en PNG refusé');
$poly = tempnam(sys_get_temp_dir(), 'poly'); file_put_contents($poly, $png . '<?php echo "pwn"; ?>');
$r = $up($poly, 'poly.png', 'image/png');
$stored = $r['status'] === 201 ? file_get_contents($r['json']['url']) : '';
$ok($r['status'] !== 201 || !str_contains((string) $stored, '<?php'), 'polyglotte PNG+PHP : charge supprimée par ré-encodage');
$ok($up($tmp, 'x.png', 'image/png')['status'] === 201 && (new Client($base, $origin))->req('POST', '/admin/uploads', null)['status'] === 401, 'upload réservé aux admins');

echo "── Mode jeton Bearer (front et API sur des domaines différents)\n";
$resetRl();
$bt = new Client($base, $origin);
$r = $bt->req('POST', '/auth/register', ['name' => 'Bearer', 'email' => "bearer$run@example.com", 'password' => $strong, 'acceptTerms' => true, 'tokenMode' => true]);
$ok($r['status'] === 201 && preg_match('/^[a-f0-9]{64}$/', (string) $r['json']['token']) === 1 && !isset($r['headers']['set-cookie']), 'inscription en mode jeton : jeton retourné, aucun cookie');
$tok = $r['json']['token'];
$bare = new Client($base, $origin);
$ok($bare->req('GET', '/auth/me', null, ['Authorization: Bearer ' . $tok])['json']['user']['email'] === "bearer$run@example.com", 'GET /auth/me avec Authorization: Bearer');
$ok($bare->req('GET', '/auth/me', null, ['Authorization: Bearer ' . str_repeat('0', 64)])['json']['user'] === null, 'jeton Bearer inconnu → anonyme');
$ok($bare->req('GET', '/me/registrations', null, ['Authorization: Bearer ' . $tok])['status'] === 200, 'route protégée accessible avec Bearer');
$ok($bare->req('GET', '/admin/stats', null, ['Authorization: Bearer ' . $tok])['status'] === 403, 'Bearer standard : admin refusé (RBAC)');
$r = $bare->req('POST', '/auth/logout', null, ['Authorization: Bearer ' . $tok]);
$ok($r['status'] === 204, 'déconnexion Bearer (sans CSRF : pas de credentials ambiants)');
$ok($bare->req('GET', '/auth/me', null, ['Authorization: Bearer ' . $tok])['json']['user'] === null, 'jeton invalidé après déconnexion');

echo "── Double authentification (TOTP)\n";
$tf = new Client($base, $origin);
$resetRl();
$tf->req('POST', '/auth/register', ['name' => 'Totp', 'email' => "totp$run@example.com", 'password' => $strong, 'acceptTerms' => true]);
$tf->login("totp$run@example.com", $strong);
$su = $tf->req('POST', '/auth/2fa/setup');
$ok($su['status'] === 200 && preg_match('/^[A-Z2-7]{32}$/', $su['json']['secret']) === 1, 'secret TOTP généré');
$ok($tf->req('POST', '/auth/2fa/enable', ['code' => '000000'])['status'] === 422, 'code TOTP erroné refusé');
$ok($tf->req('POST', '/auth/2fa/enable', ['code' => App\Totp::code($su['json']['secret'])])['status'] === 200, 'activation 2FA');
$ok(!str_contains((string) Db::val('SELECT totp_secret FROM users WHERE email = ?', ["totp$run@example.com"]), $su['json']['secret']), 'secret TOTP chiffré au repos');
$resetRl();
$t2 = new Client($base, $origin);
$r = $t2->req('POST', '/auth/login', ['email' => "totp$run@example.com", 'password' => $strong]);
$ok($r['status'] === 200 && ($r['json']['needOtp'] ?? false) === true && !isset($r['headers']['set-cookie']), 'connexion : code 2FA demandé, aucune session émise');
$ok($t2->req('POST', '/auth/login', ['email' => "totp$run@example.com", 'password' => $strong, 'otp' => '123456'])['status'] === 401, 'mauvais code 2FA → 401');
$code = App\Totp::code($su['json']['secret'], time() + 30);
Db::exec('UPDATE users SET totp_last_step = NULL WHERE email = ?', ["totp$run@example.com"]);
$r = $t2->req('POST', '/auth/login', ['email' => "totp$run@example.com", 'password' => $strong, 'otp' => $code]);
$ok($r['status'] === 200 && isset($r['json']['user']), 'connexion avec code 2FA valide');
$ok((new Client($base, $origin))->req('POST', '/auth/login', ['email' => "totp$run@example.com", 'password' => $strong, 'otp' => $code])['status'] === 401, 'rejeu du même code TOTP refusé');

echo "── Robustesse\n";
$ch = curl_init($base . '/auth/login'); curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => ['Content-Type: application/json'], CURLOPT_POSTFIELDS => str_repeat('a', 1_100_000)]);
curl_exec($ch); $ok(curl_getinfo($ch, CURLINFO_RESPONSE_CODE) === 413, 'corps JSON trop gros → 413'); curl_close($ch);
$ch = curl_init($base . '/auth/login'); curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => ['Content-Type: text/plain'], CURLOPT_POSTFIELDS => '{"email":"a@b.co","password":"x"}']);
curl_exec($ch); $ok(curl_getinfo($ch, CURLINFO_RESPONSE_CODE) === 415, 'Content-Type non JSON → 415'); curl_close($ch);
$ok($anon->req('POST', '/auth/login', ['email' => ['x'], 'password' => 'y'])['status'] === 422, 'types inattendus (tableau) → 422');
$r = $anon->req('POST', '/auth/login', ['email' => 'a@b.co', 'password' => 'x']);
$ok(!str_contains($r['body'], 'PDO') && !str_contains($r['body'], '/src/'), 'aucune fuite technique dans les erreurs');
Db::exec("DELETE FROM rate_limits WHERE k NOT LIKE 'x%'");
$codes = [];
$rl = new Client($base, $origin);
for ($i = 0; $i < 25; $i++) { $codes[] = $rl->req('POST', '/auth/login', ['email' => "rl$i-$run@example.com", 'password' => 'Whatever-123'])['status']; }
$ok(in_array(429, $codes, true), 'limitation de débit sur /auth/login (429) — ' . count(array_filter($codes, fn ($c) => $c === 429)) . ' refus sur 25');

echo "\nRésultat : $pass réussis, $fail échec(s)\n";
exit($fail ? 1 : 0);
