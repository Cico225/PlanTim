<?php

use App\Support\PlanikaModuleRegistry;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        PlanikaModuleRegistry::sync();

        if (Schema::hasTable('user_module_permissions')) {
            $this->copyRows('user_module_permissions', 'user_id');
        }

        if (Schema::hasTable('role_module_permissions')) {
            $this->copyRows('role_module_permissions', 'role_id');
        }
    }

    public function down(): void
    {
        foreach (['user_module_permissions', 'role_module_permissions'] as $table) {
            if (!Schema::hasTable($table)) {
                continue;
            }

            DB::table($table)
                ->whereIn('module_name', [
                    'planika.maloprodaja.reklamacije.prodavnica',
                    'planika.maloprodaja.reklamacije.direkcija',
                ])
                ->delete();
        }
    }

    private function copyRows(string $table, string $ownerColumn): void
    {
        $rows = DB::table($table)
            ->where('module_name', 'planika.maloprodaja.reklamacije')
            ->get();

        foreach ($rows as $row) {
            $custom = json_decode($row->custom_permissions ?? '{}', true) ?: [];
            $store = !empty($custom['create']) || !empty($custom['view_own']) || !empty($row->can_create);
            $office = !empty($custom['review']) || !empty($custom['view_all']) || !empty($row->can_update);

            if ($store) {
                $this->upsert($table, $ownerColumn, (int) $row->{$ownerColumn}, 'planika.maloprodaja.reklamacije.prodavnica', [
                    'create' => !empty($custom['create']) || !empty($row->can_create),
                    'view_own' => !empty($custom['view_own']) || !empty($row->can_create) || !empty($row->can_read),
                ]);
            }

            if ($office) {
                $this->upsert($table, $ownerColumn, (int) $row->{$ownerColumn}, 'planika.maloprodaja.reklamacije.direkcija', [
                    'review' => !empty($custom['review']) || !empty($row->can_update),
                    'view_all' => !empty($custom['view_all']) || !empty($row->can_read),
                ]);
            }
        }
    }

    private function upsert(string $table, string $ownerColumn, int $ownerId, string $module, array $custom): void
    {
        $now = now();
        DB::table($table)->updateOrInsert(
            [$ownerColumn => $ownerId, 'module_name' => $module],
            [
                'can_view' => true,
                'can_read' => true,
                'can_create' => !empty($custom['create']),
                'can_update' => !empty($custom['review']),
                'can_delete' => false,
                'can_export' => false,
                'can_import' => false,
                'custom_permissions' => json_encode($custom),
                'updated_at' => $now,
                'created_at' => $now,
            ]
        );
    }
};
