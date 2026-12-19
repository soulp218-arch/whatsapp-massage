<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('whatsapp_settings', function (Blueprint $table) {
            $table->string('meta_app_id', 100)->nullable()->after('phone_number_id');
            $table->string('meta_config_id', 100)->nullable()->after('meta_app_id');
            $table->string('waba_id', 100)->nullable()->after('meta_config_id');
            $table->string('business_name')->nullable()->after('waba_id');
            $table->string('connected_phone', 40)->nullable()->after('business_name');
        });
    }

    public function down(): void
    {
        Schema::table('whatsapp_settings', function (Blueprint $table) {
            $table->dropColumn([
                'meta_app_id',
                'meta_config_id',
                'waba_id',
                'business_name',
                'connected_phone',
            ]);
        });
    }
};
