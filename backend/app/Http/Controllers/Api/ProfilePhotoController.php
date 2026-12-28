<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\UserProfile;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

/** Serves a profile photo from private storage. Only reachable through a signed, expiring URL. */
class ProfilePhotoController extends Controller
{
    public function show(int $profile): Response
    {
        $path = UserProfile::whereKey($profile)->value('avatar');
        if (!$path) {
            abort(404);
        }
        // Photos live on the private disk; rows not yet moved by `php artisan photos:make-private` are still on the old public disk.
        $disk = Storage::disk('local')->exists($path) ? 'local' : (Storage::disk('public')->exists($path) ? 'public' : null);
        if (!$disk) {
            abort(404);
        }

        return response(Storage::disk($disk)->get($path), 200, [
            'Content-Type' => 'image/jpeg',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Disposition' => 'inline; filename="photo.jpg"',
            'Content-Security-Policy' => "default-src 'none'; sandbox",
            'Cache-Control' => 'private, max-age=300',
            'Referrer-Policy' => 'no-referrer',
        ]);
    }
}
