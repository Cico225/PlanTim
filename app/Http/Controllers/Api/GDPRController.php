<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Storage;

class GDPRController extends Controller
{
    /**
     * Get user consent records
     */
    public function getConsents(Request $request)
    {
        $consents = DB::table('gdpr_consents')
            ->where('user_id', $request->user()->id)
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json($consents);
    }

    /**
     * Give or withdraw consent
     */
    public function updateConsent(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'consent_type' => 'required|string|max:255',
            'consent_text' => 'required|string',
            'is_given' => 'required|boolean',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $data = [
            'user_id' => $request->user()->id,
            'consent_type' => $request->input('consent_type'),
            'consent_text' => $request->input('consent_text'),
            'is_given' => $request->input('is_given'),
            'created_at' => now(),
            'updated_at' => now(),
        ];

        if ($request->input('is_given')) {
            $data['given_at'] = now();
            $data['withdrawn_at'] = null;
        } else {
            $data['withdrawn_at'] = now();
        }

        $consentId = DB::table('gdpr_consents')->insertGetId($data);
        $consent = DB::table('gdpr_consents')->find($consentId);

        return response()->json($consent, 201);
    }

    /**
     * Request data export
     */
    public function requestDataExport(Request $request)
    {
        $userId = $request->user()->id;

        // Check if there's a pending request
        $pending = DB::table('gdpr_data_requests')
            ->where('user_id', $userId)
            ->where('type', 'export')
            ->where('status', 'pending')
            ->first();

        if ($pending) {
            return response()->json([
                'message' => 'You already have a pending data export request',
                'request' => $pending,
            ], 422);
        }

        $requestId = DB::table('gdpr_data_requests')->insertGetId([
            'user_id' => $userId,
            'type' => 'export',
            'status' => 'pending',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $exportRequest = DB::table('gdpr_data_requests')->find($requestId);

        // TODO: Trigger background job to process data export

        return response()->json([
            'message' => 'Data export request submitted successfully',
            'request' => $exportRequest,
        ], 201);
    }

    /**
     * Get data export requests
     */
    public function getDataExports(Request $request)
    {
        $exports = DB::table('gdpr_data_requests')
            ->where('user_id', $request->user()->id)
            ->where('type', 'export')
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json($exports);
    }

    /**
     * Download data export
     */
    public function downloadDataExport($id, Request $request)
    {
        $export = DB::table('gdpr_data_requests')
            ->where('id', $id)
            ->where('user_id', $request->user()->id)
            ->where('type', 'export')
            ->first();

        if (!$export) {
            return response()->json(['message' => 'Export request not found'], 404);
        }

        if ($export->status !== 'completed') {
            return response()->json(['message' => 'Export is not ready yet'], 422);
        }

        if (!$export->file_path) {
            return response()->json(['message' => 'Export file not found'], 404);
        }

        // Return download URL or file
        return response()->json([
            'download_url' => $export->file_path,
        ]);
    }

    /**
     * Request data deletion
     */
    public function requestDataDeletion(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'reason' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $userId = $request->user()->id;

        // Check if there's a pending request
        $pending = DB::table('gdpr_data_requests')
            ->where('user_id', $userId)
            ->where('type', 'deletion')
            ->whereIn('status', ['pending', 'approved'])
            ->first();

        if ($pending) {
            return response()->json([
                'message' => 'You already have a pending data deletion request',
                'request' => $pending,
            ], 422);
        }

        $requestId = DB::table('gdpr_data_requests')->insertGetId([
            'user_id' => $userId,
            'type' => 'deletion',
            'status' => 'pending',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $deletionRequest = DB::table('gdpr_data_requests')->find($requestId);

        return response()->json([
            'message' => 'Data deletion request submitted successfully. An administrator will review your request.',
            'request' => $deletionRequest,
        ], 201);
    }

    /**
     * Get data deletion requests
     */
    public function getDataDeletions(Request $request)
    {
        $deletions = DB::table('gdpr_data_requests')
            ->where('user_id', $request->user()->id)
            ->where('type', 'deletion')
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json($deletions);
    }

    /**
     * Get audit log
     * Uses activity_log table for GDPR audit trail
     */
    public function getAuditLog(Request $request)
    {
        $logs = DB::table('activity_log')
            ->where('causer_id', $request->user()->id)
            ->where('causer_type', 'App\\Models\\User')
            ->where(function ($query) {
                $query->where('description', 'like', '%GDPR%')
                      ->orWhere('description', 'like', '%consent%')
                      ->orWhere('description', 'like', '%export%')
                      ->orWhere('description', 'like', '%deletion%');
            })
            ->orderBy('created_at', 'desc')
            ->paginate(50);

        return response()->json($logs);
    }

    // ==================== ADMIN METHODS ====================

    /**
     * Get all consents (Admin only)
     */
    public function getAllConsents(Request $request)
    {
        // Check admin access
        $user = $request->user();
        if (!$user || !$user->hasAnyRole(['admin', 'super-admin'])) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $query = DB::table('gdpr_consents')
            ->select(
                'gdpr_consents.*',
                'users.name as user_name',
                'users.email as user_email'
            )
            ->leftJoin('users', 'gdpr_consents.user_id', '=', 'users.id')
            ->orderBy('gdpr_consents.created_at', 'desc');

        // Filters
        if ($request->has('user_id')) {
            $query->where('gdpr_consents.user_id', $request->input('user_id'));
        }

        if ($request->has('type')) {
            $query->where('gdpr_consents.type', $request->input('type'));
        }

        if ($request->has('accepted')) {
            $query->where('gdpr_consents.accepted', $request->input('accepted'));
        }

        $consents = $query->paginate(50);

        return response()->json($consents);
    }

    /**
     * Get all data export requests (Admin only)
     */
    public function getAllDataExports(Request $request)
    {
        // Check admin access
        $user = $request->user();
        if (!$user || !$user->hasAnyRole(['admin', 'super-admin'])) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $query = DB::table('gdpr_data_requests')
            ->select(
                'gdpr_data_requests.*',
                'users.name as user_name',
                'users.email as user_email',
                'processed_by_user.name as processed_by_name'
            )
            ->leftJoin('users', 'gdpr_data_requests.user_id', '=', 'users.id')
            ->leftJoin('users as processed_by_user', 'gdpr_data_requests.processed_by', '=', 'processed_by_user.id')
            ->where('gdpr_data_requests.type', 'export')
            ->orderBy('gdpr_data_requests.created_at', 'desc');

        // Filters
        if ($request->has('status')) {
            $query->where('gdpr_data_requests.status', $request->input('status'));
        }

        if ($request->has('user_id')) {
            $query->where('gdpr_data_requests.user_id', $request->input('user_id'));
        }

        $exports = $query->paginate(50);

        return response()->json($exports);
    }

    /**
     * Process data export request (Admin only)
     */
    public function processDataExport(Request $request, $id)
    {
        // Check admin access
        $user = $request->user();
        if (!$user || !$user->hasAnyRole(['admin', 'super-admin'])) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $validator = Validator::make($request->all(), [
            'status' => 'required|in:pending,processing,completed,rejected',
            'file_path' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $exportRequest = DB::table('gdpr_data_requests')
            ->where('id', $id)
            ->where('type', 'export')
            ->first();

        if (!$exportRequest) {
            return response()->json(['message' => 'Export request not found'], 404);
        }

        DB::table('gdpr_data_requests')
            ->where('id', $id)
            ->update([
                'status' => $request->input('status'),
                'processed_by' => $user->id,
                'processed_at' => now(),
                'file_path' => $request->input('file_path'),
                'updated_at' => now(),
            ]);

        // Log activity
        activity()
            ->causedBy($user)
            ->log('GDPR data export request processed: ' . $id);

        return response()->json([
            'message' => 'Export request processed successfully',
        ]);
    }

    /**
     * Get all data deletion requests (Admin only)
     */
    public function getAllDataDeletions(Request $request)
    {
        // Check admin access
        $user = $request->user();
        if (!$user || !$user->hasAnyRole(['admin', 'super-admin'])) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $query = DB::table('gdpr_data_requests')
            ->select(
                'gdpr_data_requests.*',
                'users.name as user_name',
                'users.email as user_email',
                'processed_by_user.name as processed_by_name'
            )
            ->leftJoin('users', 'gdpr_data_requests.user_id', '=', 'users.id')
            ->leftJoin('users as processed_by_user', 'gdpr_data_requests.processed_by', '=', 'processed_by_user.id')
            ->where('gdpr_data_requests.type', 'deletion')
            ->orderBy('gdpr_data_requests.created_at', 'desc');

        // Filters
        if ($request->has('status')) {
            $query->where('gdpr_data_requests.status', $request->input('status'));
        }

        if ($request->has('user_id')) {
            $query->where('gdpr_data_requests.user_id', $request->input('user_id'));
        }

        $deletions = $query->paginate(50);

        return response()->json($deletions);
    }

    /**
     * Process data deletion request (Admin only)
     */
    public function processDataDeletion(Request $request, $id)
    {
        // Check admin access
        $user = $request->user();
        if (!$user || !$user->hasAnyRole(['admin', 'super-admin'])) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $validator = Validator::make($request->all(), [
            'status' => 'required|in:pending,approved,rejected,completed',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $deletionRequest = DB::table('gdpr_data_requests')
            ->where('id', $id)
            ->where('type', 'deletion')
            ->first();

        if (!$deletionRequest) {
            return response()->json(['message' => 'Deletion request not found'], 404);
        }

        $status = $request->input('status');

        DB::table('gdpr_data_requests')
            ->where('id', $id)
            ->update([
                'status' => $status,
                'processed_by' => $user->id,
                'processed_at' => now(),
                'updated_at' => now(),
            ]);

        // If approved, trigger data deletion (should be done via queue/job)
        if ($status === 'approved') {
            // TODO: Queue job to delete user data
            // This should anonymize or delete all user data across all modules
        }

        // Log activity
        activity()
            ->causedBy($user)
            ->log('GDPR data deletion request processed: ' . $id . ' - Status: ' . $status);

        return response()->json([
            'message' => 'Deletion request processed successfully',
        ]);
    }

    /**
     * Get GDPR statistics (Admin only)
     */
    public function getGDPRStats()
    {
        // Check admin access
        $user = request()->user();
        if (!$user || !$user->hasAnyRole(['admin', 'super-admin'])) {
            return response()->json(['message' => 'Unauthorized'], 403);
        }

        $stats = [
            'total_consents' => DB::table('gdpr_consents')->count(),
            'active_consents' => DB::table('gdpr_consents')->where('accepted', true)->count(),
            'revoked_consents' => DB::table('gdpr_consents')->whereNotNull('revoked_at')->count(),
            'pending_exports' => DB::table('gdpr_data_requests')
                ->where('type', 'export')
                ->where('status', 'pending')
                ->count(),
            'pending_deletions' => DB::table('gdpr_data_requests')
                ->where('type', 'deletion')
                ->where('status', 'pending')
                ->count(),
            'completed_exports' => DB::table('gdpr_data_requests')
                ->where('type', 'export')
                ->where('status', 'completed')
                ->count(),
            'completed_deletions' => DB::table('gdpr_data_requests')
                ->where('type', 'deletion')
                ->where('status', 'completed')
                ->count(),
        ];

        return response()->json($stats);
    }

    /**
     * Admin audit browser: real rows from activity_log, filtered by period and category.
     */
    public function getChangeLogs(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'date_from' => 'nullable|date_format:Y-m-d',
            'date_to' => 'nullable|date_format:Y-m-d',
            'per_page' => 'nullable|integer|min:1|max:100',
            'page' => 'nullable|integer|min:1',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Neispravan period ili parametri stranice.',
                'errors' => $validator->errors(),
            ], 422);
        }

        $dateFrom = $request->input('date_from');
        $dateTo = $request->input('date_to');
        if ($dateFrom && $dateTo && $dateTo < $dateFrom) {
            return response()->json([
                'message' => 'Datum „do“ ne može biti prije datuma „od“.',
            ], 422);
        }

        $category = (string) $request->input('category', 'all');
        if (!in_array($category, ['all', 'permissions', 'other'], true)
            && !preg_match('/^log:[A-Za-z0-9_.:-]{1,64}$/', $category)) {
            return response()->json(['message' => 'Nepoznata vrsta zapisa.'], 422);
        }

        $perPage = min(100, max(1, (int) $request->input('per_page', 25)));

        if (!Schema::hasTable('activity_log')) {
            return response()->json([
                'data' => [],
                'current_page' => 1,
                'last_page' => 1,
                'per_page' => $perPage,
                'total' => 0,
                'log_names' => [],
            ]);
        }

        try {
            $query = DB::table('activity_log')
                ->select(
                    'activity_log.id',
                    'activity_log.log_name',
                    'activity_log.description',
                    'activity_log.subject_type',
                    'activity_log.subject_id',
                    'activity_log.properties',
                    'activity_log.created_at',
                    'users.name as user_name',
                    'users.email as user_email'
                )
                ->leftJoin('users', function ($join) {
                    $join->on('activity_log.causer_id', '=', 'users.id')
                        ->where('activity_log.causer_type', '=', 'App\\Models\\User');
                });

            if ($dateFrom) {
                $query->whereDate('activity_log.created_at', '>=', $dateFrom);
            }
            if ($dateTo) {
                $query->whereDate('activity_log.created_at', '<=', $dateTo);
            }

            if (str_starts_with($category, 'log:')) {
                $query->where('activity_log.log_name', substr($category, 4));
            } elseif ($category === 'permissions' || $category === 'other') {
                [$sql, $bindings] = $this->permissionPredicate();
                $query->whereRaw(($category === 'other' ? 'NOT ' : '').'('.$sql.')', $bindings);
            }

            $query->orderBy('activity_log.created_at', 'desc')->orderBy('activity_log.id', 'desc');

            $logs = $query->paginate($perPage);

            $logNames = DB::table('activity_log')
                ->whereNotNull('log_name')
                ->where('log_name', '!=', '')
                ->distinct()
                ->orderBy('log_name')
                ->pluck('log_name')
                ->map(fn ($name) => (string) $name)
                ->values()
                ->all();

            $data = collect($logs->items())->map(function ($row) {
                $props = $this->redactProperties($this->decodeProperties($row->properties));
                [$oldValue, $newValue] = $this->formatOldNew($props, (string) $row->description);
                $isPermission = $this->rowIsPermission($row);

                return [
                    'id' => $row->id,
                    'created_at' => $row->created_at,
                    'user_name' => $row->user_name ?: ($props['user_name'] ?? null),
                    'user_email' => $row->user_email,
                    'action' => $this->actionLabel((string) $row->description),
                    'category' => $isPermission ? 'permissions' : 'other',
                    'log_name' => $row->log_name,
                    'entity' => $this->entityLabel($row, $props),
                    'old_value' => $oldValue,
                    'new_value' => $newValue,
                ];
            })->values();

            return response()->json([
                'data' => $data,
                'current_page' => $logs->currentPage(),
                'last_page' => $logs->lastPage(),
                'per_page' => $logs->perPage(),
                'total' => $logs->total(),
                'log_names' => $logNames,
            ]);
        } catch (\Throwable $e) {
            Log::error('getChangeLogs failed', ['error' => $e->getMessage()]);

            return response()->json([
                'message' => 'Greška pri učitavanju dnevnika promjena.',
            ], 500);
        }
    }

    /**
     * COALESCE keeps NULL log/subject columns out of three-valued NOT logic,
     * so "permissions" and "other" together cover every row.
     *
     * @return array{0: string, 1: array<int, string>}
     */
    private function permissionPredicate(): array
    {
        $sql = "COALESCE(activity_log.log_name, '') IN (?, ?)
            OR COALESCE(activity_log.subject_type, '') LIKE ?
            OR COALESCE(activity_log.subject_type, '') LIKE ?
            OR activity_log.description LIKE ?
            OR activity_log.description LIKE ?
            OR activity_log.description LIKE ?
            OR activity_log.description LIKE ?
            OR activity_log.description LIKE ?
            OR activity_log.description LIKE ?";

        $bindings = [
            'permission',
            'role',
            '%Permission',
            '%\\\\Role',
            '%permission%',
            '%ovlašten%',
            '%ovlasten%',
            '%uloga%',
            '% role%',
            'role %',
        ];

        return [$sql, $bindings];
    }

    private function rowIsPermission(object $row): bool
    {
        $logName = (string) ($row->log_name ?? '');
        if (in_array($logName, ['permission', 'role'], true)) {
            return true;
        }

        $subject = (string) ($row->subject_type ?? '');
        if (str_ends_with($subject, 'Permission') || str_ends_with($subject, '\\Role') || str_ends_with($subject, 'Role')) {
            if (str_ends_with($subject, 'Role') || str_ends_with($subject, 'Permission')) {
                return true;
            }
        }

        $description = mb_strtolower((string) ($row->description ?? ''));
        foreach (['permission', 'ovlašten', 'ovlasten', 'uloga', ' role', 'role '] as $needle) {
            if (str_contains($description, $needle)) {
                return true;
            }
        }

        return false;
    }

    private function decodeProperties($raw): array
    {
        if (is_array($raw)) {
            return $raw;
        }
        if (is_object($raw)) {
            $decoded = json_decode(json_encode($raw), true);
            return is_array($decoded) ? $decoded : [];
        }
        if (is_string($raw) && $raw !== '') {
            $decoded = json_decode($raw, true);
            return is_array($decoded) ? $decoded : [];
        }

        return [];
    }

    private function redactProperties(array $data): array
    {
        $blocked = [
            'password', 'password_confirmation', 'current_password', 'remember_token',
            'token', 'access_token', 'refresh_token', 'api_key', 'secret', 'client_secret',
            'authorization', 'code', 'verification_code', 'app_key', 'plain_text_token',
        ];

        $clean = [];
        foreach ($data as $key => $value) {
            $norm = strtolower((string) $key);
            if ($norm === 'password_changed') {
                $clean[$key] = (bool) $value;
                continue;
            }
            if (in_array($norm, $blocked, true) || str_contains($norm, 'password') || str_contains($norm, 'secret') || str_contains($norm, 'token')) {
                continue;
            }
            if (is_array($value)) {
                $clean[$key] = $this->redactProperties($value);
                continue;
            }
            if (is_string($value) && preg_match('/^\$2[aby]\$/', $value)) {
                continue;
            }
            $clean[$key] = $value;
        }

        return $clean;
    }

    /**
     * @return array{0: ?string, 1: ?string}
     */
    private function formatOldNew(array $props, string $description): array
    {
        if (!empty($props['changes']) && is_array($props['changes'])) {
            return [
                $this->summarizePermissionChanges($props['changes'], 'old'),
                $this->summarizePermissionChanges($props['changes'], 'new'),
            ];
        }

        if (!empty($props['targets']) && is_array($props['targets'])) {
            return $this->summarizeCopyTargets($props['targets']);
        }

        $oldBag = [];
        $newBag = [];

        if (isset($props['old']) && is_array($props['old'])) {
            $oldBag = $props['old'];
        }
        if (isset($props['attributes']) && is_array($props['attributes'])) {
            $newBag = $props['attributes'];
        } elseif (isset($props['new']) && is_array($props['new']) && $this->isAssoc($props['new'])) {
            $newBag = $props['new'];
        }

        if (array_key_exists('old_roles', $props)) {
            $oldBag['uloge'] = $props['old_roles'];
        }
        if (array_key_exists('new_role', $props)) {
            $newBag['uloga'] = $props['new_role'];
        }
        if (array_key_exists('old_permissions', $props)) {
            $oldBag['ovlaštenja'] = $props['old_permissions'];
        }
        if (array_key_exists('new_permissions', $props)) {
            $newBag['ovlaštenja'] = $props['new_permissions'];
        }
        if (array_key_exists('old_name', $props)) {
            $oldBag['naziv'] = $props['old_name'];
        }
        if (array_key_exists('new_name', $props)) {
            $newBag['naziv'] = $props['new_name'];
        }
        if (!empty($props['deleted_user_name'])) {
            $oldBag['korisnik'] = $props['deleted_user_name'];
            if (!empty($props['deleted_user_email'])) {
                $oldBag['email'] = $props['deleted_user_email'];
            }
        }
        if (!empty($props['deleted_role_name'])) {
            $oldBag['uloga'] = $props['deleted_role_name'];
        }
        if ($newBag === [] && !empty($props['updated_modules']) && is_array($props['updated_modules'])) {
            $newBag['moduli'] = $props['updated_modules'];
        }

        $lower = mb_strtolower($description);
        if ($newBag === [] && (str_contains($lower, 'delet') || str_contains($lower, 'obris'))) {
            $newBag['status'] = 'obrisano';
        }

        return [$this->stringifyBag($oldBag), $this->stringifyBag($newBag)];
    }

    private function summarizePermissionChanges(array $changes, string $side): ?string
    {
        $lines = [];
        foreach ($changes as $change) {
            if (!is_array($change)) {
                continue;
            }
            $module = (string) ($change['module_name'] ?? '?');
            $diff = is_array($change['diff'] ?? null) ? $change['diff'] : [];
            $bits = [];
            foreach ($diff as $field => $pair) {
                if (!is_array($pair) || !array_key_exists($side, $pair)) {
                    continue;
                }
                $bits[] = $this->fieldLabel((string) $field).': '.$this->displayValue($pair[$side]);
            }
            if ($bits === [] && array_key_exists($side, $change) && $change[$side] === null) {
                $bits[] = 'nije postojalo';
            }
            if ($bits !== []) {
                $lines[] = $module.' — '.implode(', ', $bits);
            }
        }

        if ($lines === []) {
            return null;
        }

        return $this->truncate(implode("\n", $lines), 500);
    }

    /**
     * @return array{0: ?string, 1: ?string}
     */
    private function summarizeCopyTargets(array $targets): array
    {
        $oldLines = [];
        $newLines = [];
        foreach ($targets as $target) {
            if (!is_array($target)) {
                continue;
            }
            $who = $target['user_name'] ?? ('korisnik #'.($target['user_id'] ?? '?'));
            $oldMap = $this->indexPermissionStates(is_array($target['old'] ?? null) ? $target['old'] : []);
            $newMap = $this->indexPermissionStates(is_array($target['new'] ?? null) ? $target['new'] : []);
            $modules = array_unique(array_merge(array_keys($oldMap), array_keys($newMap)));
            sort($modules);
            foreach ($modules as $module) {
                $oldState = $oldMap[$module] ?? null;
                $newState = $newMap[$module] ?? null;
                $diff = $this->simpleStateDiff($oldState, $newState);
                if ($diff === []) {
                    continue;
                }
                $oldBits = [];
                $newBits = [];
                foreach ($diff as $field => $pair) {
                    $oldBits[] = $this->fieldLabel($field).': '.$this->displayValue($pair['old']);
                    $newBits[] = $this->fieldLabel($field).': '.$this->displayValue($pair['new']);
                }
                $oldLines[] = $who.' / '.$module.' — '.implode(', ', $oldBits);
                $newLines[] = $who.' / '.$module.' — '.implode(', ', $newBits);
            }
        }

        return [
            $oldLines === [] ? null : $this->truncate(implode("\n", $oldLines), 500),
            $newLines === [] ? null : $this->truncate(implode("\n", $newLines), 500),
        ];
    }

    private function indexPermissionStates(array $states): array
    {
        $map = [];
        foreach ($states as $state) {
            if (!is_array($state) || empty($state['module_name'])) {
                continue;
            }
            $map[(string) $state['module_name']] = $state;
        }

        return $map;
    }

    private function simpleStateDiff(?array $old, ?array $new): array
    {
        $keys = ['can_view', 'can_read', 'can_create', 'can_update', 'can_delete', 'can_export', 'can_import'];
        $diff = [];
        foreach ($keys as $key) {
            $previous = !empty($old[$key]);
            $current = !empty($new[$key]);
            if ($old === null) {
                $previous = false;
            }
            if ($new === null) {
                $current = false;
            }
            if ($previous !== $current) {
                $diff[$key] = ['old' => $old === null ? null : $previous, 'new' => $new === null ? null : $current];
            }
        }

        return $diff;
    }

    private function entityLabel(object $row, array $props): string
    {
        if (!empty($row->subject_type)) {
            $short = class_basename($row->subject_type);
            return $row->subject_id ? $short.' #'.$row->subject_id : $short;
        }
        if (!empty($props['role_name'])) {
            return 'Uloga: '.$props['role_name'];
        }
        if (!empty($props['user_name'])) {
            return 'Korisnik: '.$props['user_name'];
        }
        if (!empty($props['module_display_name'])) {
            return 'Modul: '.$props['module_display_name'];
        }
        if (!empty($props['module_name'])) {
            return 'Modul: '.$props['module_name'];
        }
        if (!empty($props['updated_modules']) && is_array($props['updated_modules'])) {
            $names = array_slice(array_map('strval', $props['updated_modules']), 0, 6);
            $suffix = count($props['updated_modules']) > 6 ? '…' : '';

            return 'Moduli: '.implode(', ', $names).$suffix;
        }
        if (!empty($props['source_user_name'])) {
            return 'Izvor: '.$props['source_user_name'];
        }

        return $row->log_name ? (string) $row->log_name : 'sistem';
    }

    private function actionLabel(string $description): string
    {
        $needles = [
            'updated user module permissions' => 'Ažurirana modulska ovlaštenja korisnika',
            'updated role module permissions' => 'Ažurirana modulska ovlaštenja uloge',
            'copied user module permissions' => 'Kopirana ovlaštenja korisnika',
            'assigned role to user' => 'Dodijeljena uloga korisniku',
            'assigned role' => 'Dodijeljena uloga korisniku',
            'role assigned' => 'Dodijeljena uloga korisniku',
            'granted permission' => 'Dodijeljeno ovlaštenje',
            'updated system settings' => 'Ažurirane sistemske postavke',
            'backup settings updated' => 'Ažurirane postavke rezervne kopije',
            'performed system backup' => 'Napravljena rezervna kopija',
            'cleared system cache' => 'Očišćen keš sistema',
            'ai configuration updated' => 'Ažurirana AI konfiguracija',
            'deactivated module' => 'Deaktiviran modul',
            'activated module' => 'Aktiviran modul',
            'created module' => 'Kreiran modul',
            'downloaded document' => 'Preuzet dokument',
            'uploaded document' => 'Otpremljen dokument',
            'deleted document' => 'Obrisan dokument',
            'deleted project' => 'Obrisan projekat',
            'updated project' => 'Ažuriran projekat',
            'created project' => 'Kreiran projekat',
            'deactivated user' => 'Deaktiviran korisnik',
            'password reset by admin' => 'Administrator resetovao lozinku',
            'changed password' => 'Promijenjena lozinka',
            'deleted user' => 'Obrisan korisnik',
            'updated user' => 'Ažuriran korisnik',
            'created user' => 'Kreiran korisnik',
            'logged out' => 'Odjava',
            'logged in' => 'Prijava',
            'created role' => 'Kreirana uloga',
            'updated role' => 'Ažurirana uloga',
            'deleted role' => 'Obrisana uloga',
            'user activated' => 'Aktiviran korisnik',
            'user deactivated' => 'Deaktiviran korisnik',
        ];

        $lower = mb_strtolower($description);
        foreach ($needles as $needle => $label) {
            if (str_contains($lower, $needle)) {
                return $label;
            }
        }

        return match ($lower) {
            'updated' => 'Ažuriran zapis',
            'created' => 'Kreiran zapis',
            'deleted' => 'Obrisan zapis',
            default => $description,
        };
    }

    private function stringifyBag(array $bag): ?string
    {
        if ($bag === []) {
            return null;
        }

        $parts = [];
        foreach ($bag as $key => $value) {
            if ($value === null || $value === '' || $value === []) {
                continue;
            }
            if (is_int($key)) {
                $parts[] = $this->displayValue($value);
            } else {
                $parts[] = $this->fieldLabel((string) $key).': '.$this->displayValue($value);
            }
        }

        if ($parts === []) {
            return null;
        }

        return $this->truncate(implode('; ', $parts), 500);
    }

    private function fieldLabel(string $key): string
    {
        return match ($key) {
            'name' => 'ime',
            'email' => 'email',
            'is_active' => 'aktivan',
            'role', 'uloga' => 'uloga',
            'uloge' => 'uloge',
            'password_changed' => 'lozinka promijenjena',
            'can_view' => 'pregled',
            'can_read' => 'čitanje',
            'can_create' => 'kreiranje',
            'can_update' => 'izmjena',
            'can_delete' => 'brisanje',
            'can_export' => 'izvoz',
            'can_import' => 'uvoz',
            'custom_permissions' => 'posebna ovlaštenja',
            'ovlaštenja' => 'ovlaštenja',
            'naziv' => 'naziv',
            'moduli' => 'moduli',
            'korisnik' => 'korisnik',
            'status' => 'status',
            default => $key,
        };
    }

    private function displayValue($value): string
    {
        if ($value === null) {
            return 'prazno';
        }
        if (is_bool($value)) {
            return $value ? 'da' : 'ne';
        }
        if (is_array($value)) {
            if ($value === []) {
                return 'prazno';
            }
            if (array_is_list($value)) {
                $items = array_map(fn ($item) => $this->displayValue($item), $value);
                return implode(', ', $items);
            }
            $parts = [];
            foreach ($value as $key => $item) {
                $parts[] = $this->fieldLabel((string) $key).': '.$this->displayValue($item);
            }
            return implode(', ', $parts);
        }

        return $this->truncate((string) $value, 180);
    }

    private function truncate(string $value, int $limit): string
    {
        if (mb_strlen($value) <= $limit) {
            return $value;
        }

        return rtrim(mb_substr($value, 0, $limit - 1)).'…';
    }

    private function isAssoc(array $arr): bool
    {
        if ($arr === []) {
            return false;
        }

        return array_keys($arr) !== range(0, count($arr) - 1);
    }
}

