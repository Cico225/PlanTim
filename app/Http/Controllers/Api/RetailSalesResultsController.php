<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\RetailSalesResultsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;

class RetailSalesResultsController extends Controller
{
    private const MANAGER_ROLES = ['admin', 'super-admin', 'direktor-maloprodaje'];

    public function __construct(private RetailSalesResultsService $service)
    {
    }

    private function canManage($user): bool
    {
        if (!$user) {
            return false;
        }
        try {
            if (method_exists($user, 'hasAnyRole') && $user->hasAnyRole(self::MANAGER_ROLES)) {
                return true;
            }
            if (method_exists($user, 'hasPermissionTo') && $user->hasPermissionTo('planika.maloprodaja.payroll.manage')) {
                return true;
            }
        } catch (\Throwable $e) {
            // Permission may not exist for the guard yet.
        }

        return isset($user->role) && in_array(strtolower((string) $user->role), self::MANAGER_ROLES, true);
    }

    public function index(Request $request)
    {
        if (!Schema::hasTable('retail_sales_rows')) {
            return response()->json([
                'message' => 'Tabele za ostvarene rezultate nisu kreirane. Pokrenite: php artisan migrate --force',
            ], 503);
        }

        $periods = $this->service->periods();
        $canManage = $this->canManage($request->user());
        $year = (int) $request->input('year', $periods[0]['year'] ?? 0);
        $month = (int) $request->input('month', $periods[0]['month'] ?? 0);

        if ($year < 2000 || $month < 1 || $month > 12) {
            return response()->json([
                'can_manage' => $canManage,
                'periods' => $periods,
                'period' => null,
                'mine' => [],
                'workers' => $canManage ? [] : null,
                'overview' => null,
            ]);
        }

        $data = $this->service->dashboard($year, $month, $canManage, (int) $request->user()->id);
        $data['periods'] = $periods;

        return response()->json($data);
    }

    public function days(Request $request)
    {
        if (!Schema::hasTable('retail_sales_rows')) {
            return response()->json(['message' => 'Tabele nisu kreirane.'], 503);
        }

        $validator = Validator::make($request->all(), [
            'year' => 'required|integer',
            'month' => 'required|integer|min:1|max:12',
            'worker_key' => 'required|string|max:255',
        ]);
        if ($validator->fails()) {
            return response()->json(['message' => 'Odaberite radnika i mjesec.', 'errors' => $validator->errors()], 422);
        }

        $workerKey = (string) $request->worker_key;
        if (!$this->canManage($request->user())) {
            $owns = DB::table('retail_payroll_worker_links')
                ->where('worker_key', $workerKey)
                ->where('user_id', $request->user()->id)
                ->exists();
            if (!$owns) {
                return response()->json(['message' => 'Možete gledati samo svoj napredak.'], 403);
            }
        }

        return response()->json($this->service->workerDays((int) $request->year, (int) $request->month, $workerKey));
    }

    public function upload(Request $request)
    {
        if (!$this->canManage($request->user())) {
            return response()->json(['message' => 'Nemate ovlaštenje za uvoz rezultata.'], 403);
        }
        if (!Schema::hasTable('retail_sales_rows')) {
            return response()->json(['message' => 'Tabele nisu kreirane. Pokrenite migraciju.'], 503);
        }

        $validator = Validator::make($request->all(), [
            'file' => 'required|file|max:20480',
        ]);
        if ($validator->fails()) {
            return response()->json(['message' => 'Odaberite Excel fajl.', 'errors' => $validator->errors()], 422);
        }

        $file = $request->file('file');
        $ext = strtolower((string) $file->getClientOriginalExtension());
        if (!in_array($ext, ['xlsx', 'xls', 'csv'], true)) {
            return response()->json(['message' => 'Dozvoljeni formati su xlsx, xls i csv.'], 422);
        }

        ini_set('memory_limit', '1024M');
        try {
            $parsed = $this->service->parseFile($file->getRealPath());
        } catch (\Throwable $e) {
            Log::error('Retail sales import parse failed', ['error' => $e->getMessage()]);

            return response()->json(['message' => 'Excel fajl nije moguće pročitati: '.$e->getMessage()], 422);
        }

        if (empty($parsed['rows'])) {
            return response()->json([
                'message' => 'U fajlu nije pronađen nijedan radnik. Prvi red treba imati kolone "Ime i prezime referenta", "Prodavnica" i "Promet neto", a naziv lista mjesec i godinu.',
                'errors' => $parsed['errors'],
            ], 422);
        }

        try {
            $stored = $this->service->storeImport($parsed, $request->user()->id, $file->getClientOriginalName());
        } catch (\Throwable $e) {
            Log::error('Retail sales import failed', ['error' => $e->getMessage()]);

            return response()->json(['message' => 'Greška pri spremanju podataka: '.$e->getMessage()], 500);
        }

        $stored['message'] = 'Uvezeno '.$stored['rows_count'].' radnika. Prethodni podaci za taj mjesec su zamijenjeni.';

        return response()->json($stored);
    }
}
