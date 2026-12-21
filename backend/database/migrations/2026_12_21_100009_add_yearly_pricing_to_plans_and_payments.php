<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('plans', function (Blueprint $table) {
            $table->unsignedInteger('yearly_price_inr')->nullable()->after('price_inr');
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->string('billing_cycle', 20)->default('monthly')->after('plan_id'); // monthly, yearly
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropColumn('billing_cycle');
        });

        Schema::table('plans', function (Blueprint $table) {
            $table->dropColumn('yearly_price_inr');
        });
    }
};
