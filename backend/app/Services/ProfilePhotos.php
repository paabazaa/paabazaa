<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use InvalidArgumentException;

/**
 * Profile and ID-card photos.
 *
 * - Stored on the PRIVATE disk ("local", not reachable from the web server). They are only served through a
 *   signed, expiring URL (ProfilePhotoController).
 * - Every upload is decoded and re-encoded as a fresh JPEG with GD. That throws away anything that is not
 *   pixels (embedded PHP, scripts, polyglot tails, EXIF with GPS position), and a file that is not a real
 *   JPEG/PNG/WebP image is refused. The stored name is random and always ends in .jpg.
 */
class ProfilePhotos
{
    public const DIR = 'profile-photos';
    public const MAX_BYTES = 2 * 1024 * 1024;
    public const MAX_SIDE = 1600;
    private const ALLOWED = [IMAGETYPE_JPEG => 'imagecreatefromstring', IMAGETYPE_PNG => 'imagecreatefromstring', IMAGETYPE_WEBP => 'imagecreatefromstring'];

    /** Returns clean JPEG bytes for the uploaded image, or throws InvalidArgumentException. */
    public static function reencode(string $binary): string
    {
        if ($binary === '' || strlen($binary) > self::MAX_BYTES) {
            throw new InvalidArgumentException('The photo must be 2 MB or smaller.');
        }
        $info = @getimagesizefromstring($binary);
        if ($info === false || !isset(self::ALLOWED[$info[2]])) {
            throw new InvalidArgumentException('Please choose a JPG, PNG or WebP photo.');
        }
        [$w, $h] = $info;
        if ($w < 200 || $h < 200 || $w > 4000 || $h > 4000) {
            throw new InvalidArgumentException('Your photo must be at least 200x200 pixels and no larger than 4000x4000.');
        }
        $src = @imagecreatefromstring($binary);
        if ($src === false) {
            throw new InvalidArgumentException('That image could not be read. Please choose another photo.');
        }
        $scale = min(1, self::MAX_SIDE / max($w, $h));
        $nw = max(1, (int) round($w * $scale));
        $nh = max(1, (int) round($h * $scale));
        $dst = imagecreatetruecolor($nw, $nh);
        imagefill($dst, 0, 0, imagecolorallocate($dst, 255, 255, 255)); // flatten transparency onto white
        imagecopyresampled($dst, $src, 0, 0, 0, 0, $nw, $nh, $w, $h);
        ob_start();
        imagejpeg($dst, null, 85);
        $out = (string) ob_get_clean();
        imagedestroy($src);
        imagedestroy($dst);

        return $out;
    }

    /** Validates, cleans and stores an upload on the private disk. Returns the stored path. */
    public static function store(UploadedFile $file): string
    {
        $path = self::DIR . '/' . Str::random(40) . '.jpg';
        Storage::disk('local')->put($path, self::reencode((string) file_get_contents($file->getRealPath())));

        return $path;
    }

    /** Removes a photo from the private disk and from the old public location. */
    public static function delete(?string $path): void
    {
        if (!$path) {
            return;
        }
        Storage::disk('local')->delete($path);
        Storage::disk('public')->delete($path);
        Storage::disk('public')->delete('avatars/' . basename($path));
    }
}
