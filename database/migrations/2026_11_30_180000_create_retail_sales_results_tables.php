<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('retail_sales_imports')) {
            Schema::create('retail_sales_imports', function (Blueprint $table) {
                $table->id();
                $table->string('file_name')->nullable();
                $table->unsignedSmallInteger('year');
                $table->unsignedTinyInteger('month');
                $table->unsignedInteger('rows_count')->default(0);
                $table->unsignedBigInteger('uploaded_by')->nullable();
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('retail_sales_rows')) {
            Schema::create('retail_sales_rows', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('import_id')->nullable()->index();
                $table->unsignedSmallInteger('year');
                $table->unsignedTinyInteger('month');
                $table->unsignedInteger('row_number')->nullable();
                $table->string('worker_name');
                $table->string('worker_key')->index();
                $table->string('position')->nullable();
                $table->string('position_group', 20)->default('seller');
                $table->string('store_name');
                $table->decimal('turnover_gross', 14, 2)->default(0);
                $table->decimal('turnover_net', 14, 2)->default(0);
                $table->decimal('plan_net', 14, 2)->default(0);
                $table->decimal('achievement', 10, 6)->default(0);
                $table->unsignedInteger('pairs')->default(0);
                $table->unsignedInteger('pieces')->default(0);
                $table->decimal('par_kom', 10, 4)->default(0);
                $table->decimal('upt', 10, 4)->default(0);
                $table->unsignedInteger('receipts')->default(0);
                $table->timestamps();
                $table->index(['year', 'month']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('retail_sales_rows');
        Schema::dropIfExists('retail_sales_imports');
    }
};
