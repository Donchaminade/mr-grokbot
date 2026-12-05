<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\{Audit, Db, Env, HttpException, RateLimiter, Request, Response};

/** Téléversement d'images : contrôle du type réel, ré-encodage GD (supprime métadonnées et charges cachées), nom aléatoire. */
final class UploadController
{
    private const MAX_BYTES = 3 * 1024 * 1024;
    private const MAX_SIDE = 2000;

    public static function image(Request $req): Response
    {
        $u = $req->user();
        RateLimiter::enforce('upload', (string) $u['id'], 30, 3600);
        $f = $req->files['file'] ?? null;
        if (!is_array($f) || !isset($f['tmp_name']) || is_array($f['tmp_name']) || ($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) {
            throw HttpException::validation(['file' => 'Aucun fichier valide reçu.']);
        }
        if (($f['size'] ?? 0) > self::MAX_BYTES || $f['size'] <= 0) {
            throw HttpException::validation(['file' => 'Image trop volumineuse (3 Mo maximum).']);
        }
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
        if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
            Audit::log($req, 'upload.image', 'denied', null, null, ['reason' => 'mime', 'mime' => (string) $mime]);
            throw HttpException::validation(['file' => 'Formats acceptés : JPEG, PNG ou WebP.']);
        }
        $info = @getimagesize($f['tmp_name']);
        if ($info === false || $info[0] < 16 || $info[1] < 16 || $info[0] * $info[1] > 40_000_000) {
            throw HttpException::validation(['file' => 'Image invalide.']);
        }
        $src = match ($mime) {
            'image/jpeg' => @imagecreatefromjpeg($f['tmp_name']),
            'image/png' => @imagecreatefrompng($f['tmp_name']),
            default => @imagecreatefromwebp($f['tmp_name']),
        };
        if (!$src) {
            throw HttpException::validation(['file' => 'Image illisible.']);
        }
        [$w, $h] = [imagesx($src), imagesy($src)];
        $scale = min(1, self::MAX_SIDE / max($w, $h));
        if ($scale < 1) {
            $src = imagescale($src, (int) round($w * $scale), (int) round($h * $scale)) ?: $src;
            [$w, $h] = [imagesx($src), imagesy($src)];
        }
        $dir = BASE_PATH . '/public/uploads/' . gmdate('Y/m');
        if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
            throw new \RuntimeException('Dossier uploads non inscriptible.');
        }
        $name = bin2hex(random_bytes(16)) . '.webp';
        imagesavealpha($src, true);
        if (!imagewebp($src, $dir . '/' . $name, 82)) {
            throw new \RuntimeException('Encodage impossible.');
        }
        $rel = 'uploads/' . gmdate('Y/m') . '/' . $name;
        $size = (int) filesize($dir . '/' . $name);
        Db::insert('uploads', ['path' => $rel, 'mime' => 'image/webp', 'size' => $size, 'width' => $w, 'height' => $h, 'uploaded_by' => $u['id'], 'created_at' => Db::now()]);
        Audit::log($req, 'upload.image', 'allowed', 'upload', $rel);
        $base = rtrim((string) Env::get('APP_URL', ''), '/');
        return Response::json(['url' => $base . '/' . $rel, 'width' => $w, 'height' => $h, 'size' => $size], 201);
    }
}
