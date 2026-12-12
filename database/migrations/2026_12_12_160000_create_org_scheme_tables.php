<?php

use App\Support\PlanikaModuleRegistry;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('org_scheme_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->unique()->constrained('users')->nullOnDelete();
            $table->boolean('is_ideal')->default(false);
            $table->foreignId('department_id')->nullable()->constrained('hrm_departments')->nullOnDelete();
            $table->string('job_title')->nullable();
            $table->boolean('is_locked')->default(false);
            $table->timestamp('locked_at')->nullable();
            $table->timestamp('unlock_requested_at')->nullable();
            $table->text('unlock_request_note')->nullable();
            $table->timestamps();
            $table->index('is_ideal');
        });

        Schema::create('org_scheme_jobs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('profile_id')->constrained('org_scheme_profiles')->cascadeOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('execution_mode', 20);
            $table->string('frequency', 20);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('org_scheme_activities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_id')->constrained('org_scheme_jobs')->cascadeOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('frequency', 20);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        PlanikaModuleRegistry::sync();
    }

    public function down(): void
    {
        Schema::dropIfExists('org_scheme_activities');
        Schema::dropIfExists('org_scheme_jobs');
        Schema::dropIfExists('org_scheme_profiles');
    }
};
