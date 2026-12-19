<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('whatsapp_settings', function (Blueprint $table) {
            $table->string('sms_provider', 30)->default('test')->after('default_template_lang');
            $table->string('sms_api_url')->nullable()->after('sms_provider');
            $table->text('sms_api_key')->nullable()->after('sms_api_url');
            $table->string('sms_sender_id', 50)->nullable()->after('sms_api_key');
            $table->boolean('sms_auto_fallback')->default(false)->after('sms_sender_id');
        });

        Schema::table('whatsapp_logs', function (Blueprint $table) {
            $table->string('channel', 20)->default('whatsapp')->after('client_name');
        });
    }

    public function down(): void
    {
        Schema::table('whatsapp_settings', function (Blueprint $table) {
            $table->dropColumn([
                'sms_provider',
                'sms_api_url',
                'sms_api_key',
                'sms_sender_id',
                'sms_auto_fallback',
            ]);
        });

        Schema::table('whatsapp_logs', function (Blueprint $table) {
            $table->dropColumn('channel');
        });
    }
};
