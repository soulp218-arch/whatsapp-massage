<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('whatsapp_templates', function (Blueprint $table) {
            $table->id();
            $table->string('name', 512);
            $table->string('category', 30)->default('MARKETING'); // MARKETING, UTILITY, AUTHENTICATION
            $table->string('language', 20)->default('en_US');
            $table->string('variable_type', 20)->default('number'); // number, name
            $table->string('header_type', 20)->default('none'); // none, text, image, video, document
            $table->string('header_text', 60)->nullable();
            $table->string('header_media_url', 1000)->nullable();
            $table->boolean('is_limited_offer')->default(false);
            $table->string('offer_text', 60)->nullable();
            $table->text('body');
            $table->string('footer', 60)->nullable();
            $table->json('buttons')->nullable();
            $table->string('status', 30)->default('draft'); // draft, submitted, approved, rejected
            $table->string('meta_template_id')->nullable();
            $table->text('meta_response')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('whatsapp_templates');
    }
};
