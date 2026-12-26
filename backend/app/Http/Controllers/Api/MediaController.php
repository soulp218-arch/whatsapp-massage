<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class MediaController extends Controller
{
    private const ALLOWED_EXTENSIONS = [
        'jpg', 'jpeg', 'png', 'webp', 'gif',
        'mp4', 'mov', 'avi',
        'pdf', 'doc', 'docx',
    ];

    public function upload(Request $request): JsonResponse
    {
        if (! $request->hasFile('file')) {
            return response()->json([
                'message' => 'Please select a file to upload.',
            ], 422);
        }

        $file = $request->file('file');
        if (! $file->isValid()) {
            return response()->json([
                'message' => 'File upload failed. Please try again.',
            ], 422);
        }

        $size = (int) $file->getSize();
        if ($size > 16384 * 1024) {
            return response()->json([
                'message' => 'File size must not exceed 16 MB.',
            ], 422);
        }

        $ext = strtolower((string) $file->getClientOriginalExtension());
        if (! in_array($ext, self::ALLOWED_EXTENSIONS, true)) {
            return response()->json([
                'message' => 'Unsupported file type. Allowed: ' . implode(', ', self::ALLOWED_EXTENSIONS),
            ], 422);
        }

        // Move directly so upload works even when php_fileinfo (finfo) is disabled
        $targetDir = storage_path('app/public/media');
        if (! is_dir($targetDir)) {
            mkdir($targetDir, 0755, true);
        }

        $filename = Str::random(40) . '.' . $ext;
        $file->move($targetDir, $filename);

        return response()->json([
            'message' => 'File uploaded successfully',
            'url' => asset('storage/media/' . $filename),
            'name' => $file->getClientOriginalName(),
            'size' => $size,
        ], 201);
    }
}
