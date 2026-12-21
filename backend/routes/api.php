<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BillingController;
use App\Http\Controllers\Api\ClientController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\MediaController;
use App\Http\Controllers\Api\PlanController;
use App\Http\Controllers\Api\SuperAdminController;
use App\Http\Controllers\Api\TemplateController;
use App\Http\Controllers\Api\WhatsappController;
use App\Http\Middleware\EnsureSuperAdmin;
use Illuminate\Support\Facades\Route;

Route::get('/health', function () {
    return response()->json([
        'status' => 'ok',
        'message' => 'Laravel API is running',
        'laravel_version' => app()->version(),
    ]);
});

// Public Auth & Plans
Route::post('/auth/login', [AuthController::class, 'login']);
Route::post('/auth/register', [AuthController::class, 'register']);
Route::get('/plans', [PlanController::class, 'index']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);

    Route::get('/dashboard/stats', [DashboardController::class, 'stats']);

    // Clients CRUD + Import / Export (scoped per user)
    Route::get('/clients/export', [ClientController::class, 'export']);
    Route::get('/clients/sample-csv', [ClientController::class, 'sampleCsv']);
    Route::post('/clients/import', [ClientController::class, 'import']);
    Route::post('/clients/bulk-delete', [ClientController::class, 'bulkDestroy']);
    Route::get('/clients', [ClientController::class, 'index']);
    Route::post('/clients', [ClientController::class, 'store']);
    Route::put('/clients/{client}', [ClientController::class, 'update']);
    Route::delete('/clients/{client}', [ClientController::class, 'destroy']);

    // Messaging & Logs (quota enforced for customers)
    Route::post('/whatsapp/send/{client}', [WhatsappController::class, 'sendToClient']);
    Route::post('/whatsapp/send-bulk', [WhatsappController::class, 'sendBulk']);
    Route::get('/whatsapp/logs', [WhatsappController::class, 'logs']);

    // Templates & Media
    Route::get('/templates', [TemplateController::class, 'index']);
    Route::post('/templates', [TemplateController::class, 'store']);
    Route::delete('/templates/{template}', [TemplateController::class, 'destroy']);
    Route::post('/media/upload', [MediaController::class, 'upload']);

    // Customer Billing & Razorpay
    Route::get('/billing/overview', [BillingController::class, 'overview']);
    Route::post('/billing/razorpay/order', [BillingController::class, 'createRazorpayOrder']);
    Route::post('/billing/razorpay/verify', [BillingController::class, 'verifyRazorpayPayment']);

    // Super Admin Only Routes
    Route::middleware(EnsureSuperAdmin::class)->group(function () {
        Route::get('/whatsapp/settings', [WhatsappController::class, 'getSettings']);
        Route::put('/whatsapp/settings', [WhatsappController::class, 'updateSettings']);
        Route::post('/whatsapp/meta-connect', [WhatsappController::class, 'metaConnect']);
        Route::post('/whatsapp/meta-disconnect', [WhatsappController::class, 'metaDisconnect']);

        Route::get('/admin/overview', [SuperAdminController::class, 'overview']);
        Route::get('/admin/users', [SuperAdminController::class, 'users']);
        Route::post('/admin/users/{user}/toggle-block', [SuperAdminController::class, 'toggleBlock']);
        Route::post('/admin/users/{user}/assign-plan', [SuperAdminController::class, 'assignPlan']);
        Route::get('/admin/logs', [SuperAdminController::class, 'logs']);

        Route::get('/admin/plans', [PlanController::class, 'adminIndex']);
        Route::post('/admin/plans', [PlanController::class, 'store']);
        Route::put('/admin/plans/{plan}', [PlanController::class, 'update']);
        Route::delete('/admin/plans/{plan}', [PlanController::class, 'destroy']);
    });
});
