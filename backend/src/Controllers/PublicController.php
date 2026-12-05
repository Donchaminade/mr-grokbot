<?php
declare(strict_types=1);

namespace App\Controllers;

use App\{Db, HttpException, Request, Response, Serializer, Settings, Util};

final class PublicController
{
    public const CATEGORIES = ['routines', 'mail', 'agenda', 'drive', 'notion', 'slack', 'memoire', 'pages', 'pratiques'];

    private static function cached(mixed $data): Response
    {
        $r = Response::json($data);
        $r->headers['Cache-Control'] = 'public, max-age=30, s-maxage=60, stale-while-revalidate=300';
        return $r;
    }

    public static function health(): array
    {
        Db::val('SELECT 1');
        return ['status' => 'ok', 'time' => gmdate('c')];
    }

    public static function settings(): Response
    {
        return self::cached(['settings' => Settings::publicOnly()]);
    }

    public static function astuces(Request $req): Response
    {
        $where = "status = 'published'";
        $p = [];
        $cat = $req->query['category'] ?? null;
        if (is_string($cat) && in_array($cat, self::CATEGORIES, true)) {
            $where .= ' AND category = ?';
            $p[] = $cat;
        }
        $q = $req->query['q'] ?? null;
        if (is_string($q) && trim($q) !== '') {
            $where .= ' AND (title LIKE ? OR summary LIKE ?)';
            $p[] = Util::like($q);
            $p[] = Util::like($q);
        }
        $rows = Db::all("SELECT * FROM astuces WHERE $where ORDER BY featured DESC, published_at DESC, id DESC LIMIT 200", $p);
        return self::cached(['items' => array_map([Serializer::class, 'astuce'], $rows)]);
    }

    public static function astuce(Request $req, array $a): Response
    {
        $r = Db::one("SELECT * FROM astuces WHERE slug = ? AND status = 'published'", [$a['slug']]);
        if ($r === null) {
            throw HttpException::notFound('Astuce introuvable.');
        }
        return self::cached(['item' => Serializer::astuce($r)]);
    }

    public static function formations(): Response
    {
        $rows = Db::all(Serializer::FORMATION_SELECT . " WHERE f.status = 'published' ORDER BY f.start_at ASC LIMIT 200");
        $r = Response::json(['items' => array_map([Serializer::class, 'formation'], $rows)]);
        $r->headers['Cache-Control'] = 'no-cache'; // le nombre de places évolue
        return $r;
    }

    public static function formation(Request $req, array $a): Response
    {
        $r = Db::one(Serializer::FORMATION_SELECT . " WHERE f.slug = ? AND f.status = 'published'", [$a['slug']]);
        if ($r === null) {
            throw HttpException::notFound('Formation introuvable.');
        }
        $res = Response::json(['item' => Serializer::formation($r)]);
        $res->headers['Cache-Control'] = 'no-cache';
        return $res;
    }

    /** sitemap.xml dynamique (contenu publié). */
    public static function sitemap(): Response
    {
        $site = rtrim((string) \App\Env::get('FRONTEND_URL', 'https://mr-grokbot.vercel.app'), '/');
        $urls = [['/', null], ['/astuces', null], ['/formations', null], ['/a-propos', null], ['/faq', null]];
        foreach (Db::all("SELECT slug, updated_at FROM astuces WHERE status = 'published'") as $r) {
            $urls[] = ['/astuces/' . $r['slug'], $r['updated_at']];
        }
        foreach (Db::all("SELECT slug, updated_at FROM formations WHERE status = 'published'") as $r) {
            $urls[] = ['/formations/' . $r['slug'], $r['updated_at']];
        }
        $x = '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
        foreach ($urls as [$path, $lm]) {
            $x .= '  <url><loc>' . htmlspecialchars($site . $path, ENT_XML1) . '</loc><lastmod>' . gmdate('Y-m-d', $lm ? strtotime($lm . ' UTC') : time()) . "</lastmod></url>\n";
        }
        $r = Response::text($x . '</urlset>', 'application/xml; charset=utf-8');
        $r->headers['Cache-Control'] = 'public, max-age=600';
        return $r;
    }
}
