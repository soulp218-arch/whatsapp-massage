<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('plans', function (Blueprint $table) {
            $table->boolean('has_calling')->default(false)->after('is_trial');
        });

        Schema::create('calling_leads', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('name');
            $table->string('phone', 30);
            $table->string('email')->nullable();
            $table->string('call_status', 30)->default('pending'); // pending, connected, not_answered, busy, callback, interested, not_interested
            $table->text('admin_note')->nullable();
            $table->string('called_by')->nullable();
            $table->timestamp('last_called_at')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'phone']);
        });

        Schema::create('calling_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('calling_lead_id')->constrained('calling_leads')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('updated_by_name');
            $table->string('status', 30);
            $table->text('note')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('calling_logs');
        Schema::dropIfExists('calling_leads');

        Schema::table('plans', function (Blueprint $table) {
            $table->dropColumn('has_calling');
        });
    }
};
