<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('whatsapp_settings', function (Blueprint $table) {
            if (! Schema::hasColumn('whatsapp_settings', 'meta_app_id')) {
                $table->string('meta_app_id')->nullable();
            }
            if (! Schema::hasColumn('whatsapp_settings', 'meta_app_secret')) {
                $table->text('meta_app_secret')->nullable();
            }
            if (! Schema::hasColumn('whatsapp_settings', 'meta_config_id')) {
                $table->string('meta_config_id')->nullable();
            }
        });

        Schema::create('user_api_connections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->string('mode', 20)->default('platform'); // platform | custom
            $table->string('whatsapp_provider', 30)->default('meta_cloud'); // meta_cloud | msg91 | custom
            $table->string('meta_phone_number_id')->nullable();
            $table->string('meta_waba_id')->nullable();
            $table->text('meta_access_token')->nullable();
            $table->string('meta_business_name')->nullable();
            $table->string('meta_display_phone')->nullable();
            $table->string('custom_api_url')->nullable();
            $table->text('custom_api_token')->nullable();
            $table->string('sms_provider', 30)->default('none'); // none | fast2sms | twilio | msg91
            $table->text('sms_api_key')->nullable();
            $table->string('sms_sender_id', 30)->nullable();
            $table->string('developer_api_key', 80)->nullable()->unique();
            $table->timestamp('meta_connected_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_api_connections');

        Schema::table('whatsapp_settings', function (Blueprint $table) {
            $table->dropColumn(['meta_app_id', 'meta_app_secret', 'meta_config_id']);
        });
    }
};
