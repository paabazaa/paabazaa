<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Certificate;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Auth;

class CertificateController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $certificates = $request->user()->certificates()
            ->with('course')
            ->latest()
            ->paginate(10);

        return response()->json([
            'success' => true,
            'data' => $certificates,
        ]);
    }

    /** The learner's Certificates of Completion (raw score and grade): the first of their two certificates. */
    public function completionIndex(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => $request->user()->completionCertificates()->with('course:id,title,slug')->latest()->get(),
        ]);
    }

    public function completionShow(\App\Models\CompletionCertificate $completionCertificate): JsonResponse
    {
        if ($completionCertificate->user_id !== Auth::id() && !Auth::user()->isAdmin()) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        return response()->json(['success' => true, 'data' => $completionCertificate->load('course:id,title,slug')]);
    }

    public function show(Certificate $certificate): JsonResponse
    {
        if ($certificate->user_id !== Auth::id() && !Auth::user()->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $certificate->load('course');

        return response()->json([
            'success' => true,
            'data' => $certificate,
        ]);
    }

    public function download(Certificate $certificate): JsonResponse
    {
        if ($certificate->user_id !== Auth::id() && !Auth::user()->isAdmin()) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        if (!$certificate->isValid()) {
            return response()->json([
                'success' => false,
                'message' => 'Certificate is not valid',
            ], 422);
        }

        $path = $certificate->pdf_path ?? $certificate->generatePdf();

        return response()->json([
            'success' => true,
            'data' => [
                'download_url' => \Storage::url($path),
            ],
        ]);
    }

    public function verify(string $certificateNumber): JsonResponse
    {
        $certificate = Certificate::where('certificate_number', $certificateNumber)
            ->with(['user', 'course'])
            ->first();

        if (!$certificate) {
            return response()->json([
                'success' => false,
                'message' => 'Certificate not found',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'is_valid' => $certificate->isValid(),
                'certificate' => $certificate->toVerificationArray(),
            ],
        ]);
    }
}