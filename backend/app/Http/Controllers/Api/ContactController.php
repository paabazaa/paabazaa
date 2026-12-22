<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ContactMessage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ContactController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        // Honeypot: bots fill the hidden field. Pretend it worked and store nothing.
        if ($request->filled('website')) {
            return response()->json(['success' => true, 'message' => 'Thank you. We will reply by email.'], 201);
        }

        $data = $request->validate([
            'name' => 'required|string|min:2|max:120',
            'email' => 'required|email|max:255',
            'subject' => 'nullable|string|max:200',
            'message' => 'required|string|min:10|max:5000',
        ]);

        ContactMessage::create($data + ['ip_address' => $request->ip()]);

        return response()->json(['success' => true, 'message' => 'Thank you. We will reply by email.'], 201);
    }
}
