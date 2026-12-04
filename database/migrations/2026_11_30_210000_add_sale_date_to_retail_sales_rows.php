<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('retail_sales_rows') && !Schema::hasColumn('retail_sales_rows', 'sale_date')) {
            Schema::table('retail_sales_rows', function (Blueprint $table) {
                $table->date('sale_date')->nullable()->after('month');
                $table->index(['year', 'month', 'sale_date'], 'retail_sales_rows_period_date_idx');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('retail_sales_rows') && Schema::hasColumn('retail_sales_rows', 'sale_date')) {
            Schema::table('retail_sales_rows', function (Blueprint $table) {
                $table->dropIndex('retail_sales_rows_period_date_idx');
                $table->dropColumn('sale_date');
            });
        }
    }
};
