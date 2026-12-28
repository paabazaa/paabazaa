<?php

namespace Tests\Unit\Security;

use App\Services\ProfilePhotos;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;

class ProfilePhotosTest extends TestCase
{
    private function image(string $type = 'jpeg', int $w = 400, int $h = 300): string
    {
        $im = imagecreatetruecolor($w, $h);
        imagefill($im, 0, 0, imagecolorallocate($im, 10, 120, 200));
        ob_start();
        match ($type) { 'png' => imagepng($im), 'gif' => imagegif($im), 'webp' => imagewebp($im), default => imagejpeg($im) };
        return (string) ob_get_clean();
    }

    private function refused(string $bytes): bool
    {
        try { ProfilePhotos::reencode($bytes); return false; } catch (InvalidArgumentException) { return true; }
    }

    public function test_real_jpeg_png_and_webp_are_accepted_and_become_clean_jpegs(): void
    {
        foreach (['jpeg', 'png', 'webp'] as $t) {
            $out = ProfilePhotos::reencode($this->image($t));
            $this->assertSame(IMAGETYPE_JPEG, getimagesizefromstring($out)[2], $t);
        }
    }

    public function test_php_code_renamed_as_a_photo_is_refused(): void
    {
        $this->assertTrue($this->refused('<?php system($_GET["c"]); ?>'));
        $this->assertTrue($this->refused("GIF89a<?php system('id'); ?>"));
    }

    public function test_svg_html_and_gif_are_refused(): void
    {
        $this->assertTrue($this->refused('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'));
        $this->assertTrue($this->refused('<html><script>alert(1)</script></html>'));
        $this->assertTrue($this->refused($this->image('gif')));
    }

    public function test_code_appended_to_a_real_image_is_thrown_away(): void
    {
        $evil = $this->image('jpeg') . '<?php system($_GET["c"]); ?>';
        $out = ProfilePhotos::reencode($evil);
        $this->assertStringNotContainsString('<?php', $out);
        $this->assertStringNotContainsString('system(', $out);
    }

    public function test_exif_metadata_is_removed(): void
    {
        $jpeg = $this->image('jpeg');
        // insert an APP1 (EXIF) segment carrying a GPS-like marker right after the SOI marker
        $payload = "Exif\0\0GPSLatitude-secret";
        $app1 = "\xFF\xE1" . pack('n', strlen($payload) + 2) . $payload;
        $withExif = substr($jpeg, 0, 2) . $app1 . substr($jpeg, 2);
        $this->assertStringContainsString('GPSLatitude-secret', $withExif);
        $this->assertStringNotContainsString('GPSLatitude-secret', ProfilePhotos::reencode($withExif));
    }

    public function test_size_and_dimension_limits(): void
    {
        $this->assertTrue($this->refused($this->image('jpeg', 100, 100)));          // too small
        $this->assertTrue($this->refused(str_repeat('a', ProfilePhotos::MAX_BYTES + 1)));
        $this->assertTrue($this->refused(''));
        $big = ProfilePhotos::reencode($this->image('jpeg', 3000, 2000));
        $this->assertLessThanOrEqual(ProfilePhotos::MAX_SIDE, getimagesizefromstring($big)[0]);
    }
}
