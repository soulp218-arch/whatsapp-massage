<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('whatsapp_settings', function (Blueprint $table) {
            if (! Schema::hasColumn('whatsapp_settings', 'webhook_verify_token')) {
                $table->string('webhook_verify_token', 100)->nullable()->after('meta_config_id');
            }
        });

        Schema::create('whatsapp_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->cascadeOnDelete();
            $table->foreignId('client_id')->nullable()->constrained('clients')->nullOnDelete();
            $table->string('phone', 30)->index();
            $table->string('contact_name')->nullable();
            $table->string('direction', 20)->default('inbound'); // inbound | outbound
            $table->string('message_type', 30)->default('text'); // text | image | template | document | audio | video
            $table->text('body')->nullable();
            $table->string('media_url', 1000)->nullable();
            $table->string('wamid', 150)->nullable()->index();
            $table->string('status', 30)->default('received'); // received | sent | delivered | read | failed
            $table->boolean('is_read')->default(false);
            $table->longText('raw_payload')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'phone']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('whatsapp_messages');

        Schema::table('whatsapp_settings', function (Blueprint $table) {
            if (Schema::hasColumn('whatsapp_settings', 'webhook_verify_token')) {
                $table->dropColumn('webhook_verify_token');
            }
        });
    }
};
