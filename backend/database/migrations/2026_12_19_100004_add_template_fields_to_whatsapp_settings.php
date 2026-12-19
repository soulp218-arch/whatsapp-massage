<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('whatsapp_settings', function (Blueprint $table) {
            $table->string('default_template_name')->nullable()->after('quick_media_url');
            $table->string('default_template_lang', 20)->default('en_US')->after('default_template_name');
        });
    }

    public function down(): void
    {
        Schema::table('whatsapp_settings', function (Blueprint $table) {
            $table->dropColumn(['default_template_name', 'default_template_lang']);
        });
    }
};
