<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BillingController;
use App\Http\Controllers\Api\CallingController;
use App\Http\Controllers\Api\ClientController;
use App\Http\Controllers\Api\ExternalApiController;
use App\Http\Controllers\Api\LiveChatController;
use App\Http\Controllers\Api\MetaWebhookController;
use App\Http\Controllers\Api\UserApiConnectionController;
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

// Public Media File Serving (bypasses Windows symlink issues)
Route::get('/media/{filename}', [MediaController::class, 'show']);

// Public Customer Developer API (X-API-Key)
Route::post('/v1/send', [ExternalApiController::class, 'send']);

// Public Meta WhatsApp Cloud Webhook (Verification & Incoming Replies)
Route::get('/webhooks/meta', [MetaWebhookController::class, 'verify']);
Route::post('/webhooks/meta', [MetaWebhookController::class, 'receive']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);

    Route::get('/dashboard/stats', [DashboardController::class, 'stats']);

    // Clients CRUD + Import / Export (scoped per user)
    Route::get('/clients/export', [ClientController::class, 'export']);
    Route::get('/clients/sample-csv', [ClientController::class, 'sampleCsv']);
    Route::post('/clients/import', [ClientController::class, 'import']);
    Route::post('/clients/resolve-phones', [ClientController::class, 'resolvePhones']);
    Route::post('/clients/bulk-delete', [ClientController::class, 'bulkDestroy']);
    Route::get('/clients', [ClientController::class, 'index']);
    Route::post('/clients', [ClientController::class, 'store']);
    Route::put('/clients/{client}', [ClientController::class, 'update']);
    Route::delete('/clients/{client}', [ClientController::class, 'destroy']);

    // Messaging & Logs (quota enforced for customers)
    Route::get('/whatsapp/meta-templates', [WhatsappController::class, 'metaTemplates']);
    Route::post('/whatsapp/send/{client}', [WhatsappController::class, 'sendToClient']);
    Route::post('/whatsapp/send-bulk', [WhatsappController::class, 'sendBulk']);
    Route::get('/whatsapp/logs', [WhatsappController::class, 'logs']);

    // Templates & Media
    Route::get('/templates', [TemplateController::class, 'index']);
    Route::post('/templates', [TemplateController::class, 'store']);
    Route::post('/templates/sync-meta', [TemplateController::class, 'syncFromMeta']);
    Route::post('/templates/{template}/submit-meta', [TemplateController::class, 'submitToMeta']);
    Route::delete('/templates/{template}', [TemplateController::class, 'destroy']);
    Route::post('/media/upload', [MediaController::class, 'upload']);

    // Customer Billing & Razorpay
    Route::get('/billing/overview', [BillingController::class, 'overview']);
    Route::post('/billing/claim-trial', [BillingController::class, 'claimTrial']);
    Route::post('/billing/razorpay/order', [BillingController::class, 'createRazorpayOrder']);
    Route::post('/billing/razorpay/verify', [BillingController::class, 'verifyRazorpayPayment']);

    // Customer & Admin 1-Click API Connection (Own API / Meta Embedded Signup / Developer Key)
    Route::get('/my-api', [UserApiConnectionController::class, 'show']);
    Route::put('/my-api', [UserApiConnectionController::class, 'update']);
    Route::post('/my-api/meta-embedded-callback', [UserApiConnectionController::class, 'embeddedSignupCallback']);
    Route::post('/my-api/meta-disconnect', [UserApiConnectionController::class, 'disconnectMeta']);
    Route::post('/my-api/developer-key', [UserApiConnectionController::class, 'generateDeveloperKey']);

    // Live Chat Inbox (2-Way Customer Replies)
    Route::get('/live-chat/conversations', [LiveChatController::class, 'conversations']);
    Route::get('/live-chat/messages/{phone}', [LiveChatController::class, 'messages']);
    Route::post('/live-chat/send', [LiveChatController::class, 'send']);

    // Calling CRM & Telecalling Sheet
    Route::get('/calling', [CallingController::class, 'index']);
    Route::post('/calling', [CallingController::class, 'store']);
    Route::post('/calling/import', [CallingController::class, 'import']);
    Route::post('/calling/bulk-delete', [CallingController::class, 'bulkDestroy']);
    Route::put('/calling/{lead}', [CallingController::class, 'update']);
    Route::get('/calling/{lead}/history', [CallingController::class, 'history']);
    Route::delete('/calling/{lead}', [CallingController::class, 'destroy']);

        // Super Admin Calling Accounts Directory
        Route::get('/admin/calling/accounts', [CallingController::class, 'accounts']);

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
