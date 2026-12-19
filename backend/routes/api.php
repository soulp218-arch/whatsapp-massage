<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ClientController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\WhatsappController;
use Illuminate\Support\Facades\Route;

Route::get('/health', function () {
    return response()->json([
        'status' => 'ok',
        'message' => 'Laravel API is running',
        'laravel_version' => app()->version(),
    ]);
});

// Auth (Login only — no public signup)
Route::post('/auth/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);

    Route::get('/dashboard/stats', [DashboardController::class, 'stats']);

    // Clients CRUD + Import / Export
    Route::get('/clients/export', [ClientController::class, 'export']);
    Route::get('/clients/sample-csv', [ClientController::class, 'sampleCsv']);
    Route::post('/clients/import', [ClientController::class, 'import']);
    Route::get('/clients', [ClientController::class, 'index']);
    Route::post('/clients', [ClientController::class, 'store']);
    Route::put('/clients/{client}', [ClientController::class, 'update']);
    Route::delete('/clients/{client}', [ClientController::class, 'destroy']);

    // WhatsApp 1-Click Send, Bulk Post/Message, Logs & Settings
    Route::post('/whatsapp/send/{client}', [WhatsappController::class, 'sendToClient']);
    Route::post('/whatsapp/send-bulk', [WhatsappController::class, 'sendBulk']);
    Route::get('/whatsapp/logs', [WhatsappController::class, 'logs']);
    Route::get('/whatsapp/settings', [WhatsappController::class, 'getSettings']);
    Route::put('/whatsapp/settings', [WhatsappController::class, 'updateSettings']);
});
