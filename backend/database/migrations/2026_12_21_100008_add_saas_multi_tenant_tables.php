<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 20)->default('customer')->after('email'); // super_admin, customer
            $table->string('phone', 30)->nullable()->after('role');
            $table->boolean('is_blocked')->default(false)->after('phone');
        });

        Schema::create('plans', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100);
            $table->string('slug', 100)->unique();
            $table->string('description')->nullable();
            $table->unsignedInteger('price_inr')->default(0);
            $table->unsignedInteger('duration_days')->default(30);
            $table->unsignedInteger('total_credits')->default(100);
            $table->unsignedInteger('daily_limit')->default(50);
            $table->json('features')->nullable();
            $table->boolean('is_trial')->default(false);
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('plan_id')->constrained('plans')->cascadeOnDelete();
            $table->string('status', 20)->default('active'); // active, expired, cancelled
            $table->unsignedInteger('total_credits')->default(0);
            $table->unsignedInteger('used_credits')->default(0);
            $table->unsignedInteger('daily_limit')->default(0);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('plan_id')->constrained('plans')->cascadeOnDelete();
            $table->string('razorpay_order_id', 100)->unique();
            $table->string('razorpay_payment_id', 100)->nullable();
            $table->string('razorpay_signature')->nullable();
            $table->unsignedInteger('amount_inr');
            $table->string('status', 20)->default('created'); // created, paid, failed
            $table->timestamps();
        });

        Schema::table('clients', function (Blueprint $table) {
            $table->foreignId('user_id')->nullable()->after('id')->constrained('users')->cascadeOnDelete();
            $table->dropUnique('clients_phone_unique');
            $table->unique(['user_id', 'phone']);
        });

        Schema::table('whatsapp_templates', function (Blueprint $table) {
            $table->foreignId('user_id')->nullable()->after('id')->constrained('users')->cascadeOnDelete();
        });

        Schema::table('whatsapp_logs', function (Blueprint $table) {
            $table->foreignId('user_id')->nullable()->after('id')->constrained('users')->cascadeOnDelete();
        });

        Schema::table('whatsapp_settings', function (Blueprint $table) {
            $table->string('razorpay_key_id', 150)->nullable()->after('sms_auto_fallback');
            $table->text('razorpay_key_secret')->nullable()->after('razorpay_key_id');
        });
    }

    public function down(): void
    {
        Schema::table('whatsapp_settings', function (Blueprint $table) {
            $table->dropColumn(['razorpay_key_id', 'razorpay_key_secret']);
        });

        Schema::table('whatsapp_logs', function (Blueprint $table) {
            $table->dropConstrainedForeignId('user_id');
        });

        Schema::table('whatsapp_templates', function (Blueprint $table) {
            $table->dropConstrainedForeignId('user_id');
        });

        Schema::table('clients', function (Blueprint $table) {
            $table->dropUnique(['user_id', 'phone']);
            $table->dropConstrainedForeignId('user_id');
            $table->unique('phone');
        });

        Schema::dropIfExists('payments');
        Schema::dropIfExists('subscriptions');
        Schema::dropIfExists('plans');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['role', 'phone', 'is_blocked']);
        });
    }
};
