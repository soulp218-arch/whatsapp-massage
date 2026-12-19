<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MediaController extends Controller
{
    public function upload(Request $request): JsonResponse
    {
        $request->validate([
            'file' => [
                'required',
                'file',
                'max:16384',
                'mimes:jpg,jpeg,png,webp,gif,mp4,mov,avi,pdf,doc,docx',
            ],
        ]);

        $file = $request->file('file');
        $path = $file->store('media', 'public');

        return response()->json([
            'message' => 'File uploaded successfully',
            'url' => asset('storage/' . $path),
            'name' => $file->getClientOriginalName(),
            'size' => $file->getSize(),
        ], 201);
    }
}
