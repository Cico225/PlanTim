<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\ModulePermissionHelper;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Http\UploadedFile;

class RetailComplaintsController extends Controller
{
    private const STORAGE_FOLDER = 'planika_maloprodaja_complaints';

    private const MODULE_NAME = 'planika.maloprodaja.reklamacije';

    private const MODULE_STORE = 'planika.maloprodaja.reklamacije.prodavnica';

    private const MODULE_OFFICE = 'planika.maloprodaja.reklamacije.direkcija';

    private function isAdmin($user): bool
    {
        return ModulePermissionHelper::isAdmin($user);
    }

    private function canReview($user): bool
    {
        return ModulePermissionHelper::allows(
            $user,
            self::MODULE_OFFICE,
            'review',
            'planika.maloprodaja.complaints.review'
        ) || ModulePermissionHelper::allows(
            $user,
            self::MODULE_NAME,
            'review'
        );
    }

    private function canViewAll($user): bool
    {
        return ModulePermissionHelper::allows(
            $user,
            self::MODULE_OFFICE,
            'view_all',
            'planika.maloprodaja.complaints.view_all'
        ) || ModulePermissionHelper::allows(
            $user,
            self::MODULE_NAME,
            'view_all'
        );
    }

    private function canCreate($user): bool
    {
        return ModulePermissionHelper::allows(
            $user,
            self::MODULE_STORE,
            'create',
            'planika.maloprodaja.complaints.create'
        ) || ModulePermissionHelper::allows(
            $user,
            self::MODULE_NAME,
            'create'
        );
    }

    private function canViewOwn($user): bool
    {
        return ModulePermissionHelper::allows($user, self::MODULE_STORE, 'view_own')
            || ModulePermissionHelper::allows($user, self::MODULE_NAME, 'view_own');
    }

    private function canAccessModule($user): bool
    {
        return ModulePermissionHelper::hasModuleAccess($user, self::MODULE_NAME)
            || ModulePermissionHelper::hasModuleAccess($user, self::MODULE_STORE)
            || ModulePermissionHelper::hasModuleAccess($user, self::MODULE_OFFICE)
            || $this->canCreate($user)
            || $this->canViewOwn($user)
            || $this->canReview($user)
            || $this->canViewAll($user);
    }

    private function getEmployeeStoreId($user): ?int
    {
        $employee = DB::table('hrm_employees')
            ->where('user_id', $user->id)
            ->where('status', 'active')
            ->first();

        if (!$employee || !$employee->store) {
            $managedStore = DB::table('hrm_stores')
                ->where('store_manager_id', $user->id)
                ->where('is_active', true)
                ->value('id');

            return $managedStore ? (int) $managedStore : null;
        }

        $store = DB::table('hrm_stores')
            ->where(function ($query) use ($employee) {
                $query->where('name', $employee->store)
                    ->orWhere('code', $employee->store)
                    ->orWhere('name', 'like', '%' . $employee->store . '%');
            })
            ->where('is_active', true)
            ->first();

        return $store ? (int) $store->id : null;
    }

    private function resolveStoreId(Request $request, $user): ?int
    {
        if ($request->filled('store_id')) {
            $storeId = (int) $request->input('store_id');
            $exists = DB::table('hrm_stores')->where('id', $storeId)->where('is_active', true)->exists();

            return $exists ? $storeId : null;
        }

        return $this->getEmployeeStoreId($user);
    }

    private function tablesExist(): bool
    {
        return Schema::hasTable('planika_maloprodaja_complaints');
    }

    private function generateComplaintNumber(): string
    {
        $year = date('Y');
        $count = DB::table('planika_maloprodaja_complaints')
            ->whereYear('created_at', $year)
            ->count() + 1;

        return sprintf('RC-%s-%05d', $year, $count);
    }

    private function formatComplaint($row): array
    {
        $data = (array) $row;
        for ($i = 1; $i <= 4; $i++) {
            $pathKey = "photo_{$i}_path";
            if (!empty($data[$pathKey])) {
            $data["photo_{$i}_url"] = "/api/planika/maloprodaja/complaints/{$data['id']}/photos/{$i}";
            }
        }

        return $data;
    }

    private function storeUploadedImage(UploadedFile $file): array
    {
        if (function_exists('imagecreatefromstring') && function_exists('imagejpeg')) {
            try {
                return $this->optimizeWithGd($file);
            } catch (\Throwable $e) {
                Log::warning('GD optimization failed, storing original file', [
                    'error' => $e->getMessage(),
                ]);
            }
        }

        $extension = strtolower($file->getClientOriginalExtension() ?: 'jpg');
        if (!in_array($extension, ['jpg', 'jpeg', 'png', 'webp', 'gif'], true)) {
            $extension = 'jpg';
        }

        $filename = uniqid('complaint_', true) . '.' . $extension;
        $path = $file->storeAs(self::STORAGE_FOLDER, $filename, 'public');

        return [
            'path' => $path,
            'size' => Storage::disk('public')->size($path),
        ];
    }

    private function optimizeWithGd(UploadedFile $file): array
    {
        $maxEdge = 1280;
        $content = file_get_contents($file->getRealPath());
        $image = @imagecreatefromstring($content);

        if (!$image) {
            throw new \RuntimeException('Neispravna slika.');
        }

        $image = $this->orientImage($image, $file->getRealPath());

        $width = imagesx($image);
        $height = imagesy($image);
        $longest = max($width, $height);

        if ($longest > $maxEdge) {
            $scale = $maxEdge / $longest;
            $newWidth = max(1, (int) round($width * $scale));
            $newHeight = max(1, (int) round($height * $scale));
            $resized = imagecreatetruecolor($newWidth, $newHeight);
            $white = imagecolorallocate($resized, 255, 255, 255);
            imagefilledrectangle($resized, 0, 0, $newWidth, $newHeight, $white);
            imagecopyresampled($resized, $image, 0, 0, 0, 0, $newWidth, $newHeight, $width, $height);
            imagedestroy($image);
            $image = $resized;
        }

        $filename = uniqid('complaint_', true) . '.jpg';
        $relativePath = self::STORAGE_FOLDER . '/' . $filename;
        $directory = Storage::disk('public')->path(self::STORAGE_FOLDER);

        if (!is_dir($directory)) {
            mkdir($directory, 0755, true);
        }

        $fullPath = Storage::disk('public')->path($relativePath);
        $quality = 72;
        imagejpeg($image, $fullPath, $quality);

        while (filesize($fullPath) > 450000 && $quality > 50) {
            $quality -= 8;
            imagejpeg($image, $fullPath, $quality);
        }

        imagedestroy($image);

        return [
            'path' => $relativePath,
            'size' => filesize($fullPath),
        ];
    }

    private function orientImage($image, string $path)
    {
        if (!function_exists('exif_read_data')) {
            return $image;
        }

        $exif = @exif_read_data($path);
        $orientation = (int) ($exif['Orientation'] ?? 1);
        $angle = match ($orientation) {
            3 => 180,
            6 => -90,
            8 => 90,
            default => 0,
        };

        if ($angle === 0) {
            return $image;
        }

        $rotated = imagerotate($image, $angle, 0);
        if ($rotated) {
            imagedestroy($image);
            return $rotated;
        }

        return $image;
    }

    private function deletePhotoFile(?string $path): void
    {
        if ($path && Storage::disk('public')->exists($path)) {
            Storage::disk('public')->delete($path);
        }
    }

    public function capabilities(Request $request)
    {
        $user = $request->user();

        if (!$this->canAccessModule($user)) {
            return response()->json(['error' => 'Nemate dozvolu za modul reklamacija'], 403);
        }

        $storeId = $this->getEmployeeStoreId($user);
        $canViewAll = $this->canViewAll($user);
        $requiresStoreSelection = $canViewAll && !$storeId;
        $stores = [];

        if ($canViewAll || $requiresStoreSelection) {
            $stores = DB::table('hrm_stores')
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name']);
        }

        return response()->json([
            'can_create' => $this->canCreate($user),
            'can_review' => $this->canReview($user),
            'can_view_all' => $canViewAll,
            'can_store' => $this->canCreate($user) || $this->canViewOwn($user),
            'can_office' => $this->canReview($user) || $canViewAll,
            'store_id' => $storeId,
            'requires_store_selection' => $requiresStoreSelection,
            'stores' => $stores,
        ]);
    }

    public function index(Request $request)
    {
        if (!$this->tablesExist()) {
            return response()->json([]);
        }

        $user = $request->user();
        if (!$this->canAccessModule($user)) {
            return response()->json(['error' => 'Nemate dozvolu za pregled reklamacija'], 403);
        }

        $query = DB::table('planika_maloprodaja_complaints as c')
            ->leftJoin('hrm_stores as s', 's.id', '=', 'c.store_id')
            ->select(
                'c.id',
                'c.complaint_number',
                'c.store_id',
                'c.customer_name',
                'c.article_code',
                'c.status',
                'c.submitted_at',
                'c.created_at',
                's.name as store_name'
            );

        if (!$this->canViewAll($user)) {
            $storeId = $this->getEmployeeStoreId($user);
            if (!$storeId) {
                return response()->json($this->emptyComplaintPage());
            }
            $query->where('c.store_id', $storeId);
        }

        if ($request->boolean('for_review') && $this->canReview($user)) {
            $query->where(function ($q) {
                $q->whereNotNull('c.submitted_at')
                    ->orWhereIn('c.status', ['odobrena', 'odbijena']);
            });
        }

        if ($request->filled('store_id') && $this->canViewAll($user)) {
            $query->where('c.store_id', (int) $request->store_id);
        }

        if ($request->filled('year') && $request->year !== 'all') {
            $query->whereYear('c.created_at', (int) $request->year);
        }

        if ($request->filled('search')) {
            $search = '%' . $request->search . '%';
            $query->where(function ($q) use ($search) {
                $q->where('c.complaint_number', 'like', $search)
                    ->orWhere('c.customer_name', 'like', $search)
                    ->orWhere('c.article_code', 'like', $search)
                    ->orWhere('c.receipt_number', 'like', $search)
                    ->orWhere('s.name', 'like', $search);
            });
        }

        $countRows = (clone $query)
            ->select('c.status as status', DB::raw('COUNT(*) as total'))
            ->groupBy('c.status')
            ->pluck('total', 'status');

        $counts = [
            'all' => (int) $countRows->sum(),
            'zaprimljena' => (int) ($countRows['zaprimljena'] ?? 0),
            'odobrena' => (int) ($countRows['odobrena'] ?? 0),
            'odbijena' => (int) ($countRows['odbijena'] ?? 0),
        ];

        if ($request->filled('status') && $request->status !== 'all') {
            $query->where('c.status', $request->status);
        }

        $perPage = min(80, max(20, (int) $request->input('per_page', 40)));
        $page = max(1, (int) $request->input('page', 1));
        $total = (clone $query)->count();
        $lastPage = max(1, (int) ceil($total / $perPage));
        $page = min($page, $lastPage);

        $complaints = $query
            ->orderByDesc('c.created_at')
            ->forPage($page, $perPage)
            ->get();

        return response()->json([
            'data' => $complaints,
            'counts' => $counts,
            'meta' => [
                'current_page' => $page,
                'last_page' => $lastPage,
                'per_page' => $perPage,
                'total' => $total,
            ],
        ]);
    }

    private function emptyComplaintPage(): array
    {
        return [
            'data' => [],
            'counts' => ['all' => 0, 'zaprimljena' => 0, 'odobrena' => 0, 'odbijena' => 0],
            'meta' => ['current_page' => 1, 'last_page' => 1, 'per_page' => 40, 'total' => 0],
        ];
    }

    public function show(Request $request, $id)
    {
        if (!$this->tablesExist()) {
            return response()->json(['error' => 'Modul nije dostupan'], 503);
        }

        $complaint = $this->findComplaintOrFail($request, $id);
        return response()->json($this->formatComplaint($complaint));
    }

    public function store(Request $request)
    {
        if (!$this->tablesExist()) {
            return response()->json(['error' => 'Modul nije dostupan'], 503);
        }

        $user = $request->user();
        if (!$this->canCreate($user)) {
            return response()->json(['error' => 'Nemate dozvolu za unos reklamacija'], 403);
        }

        $storeId = $this->resolveStoreId($request, $user);
        if (!$storeId) {
            return response()->json(['error' => 'Odaberite prodavnicu ili provjerite HRM vezu korisnika sa prodavnicom.'], 422);
        }

        if (!$this->canViewAll($user) && $storeId != $this->getEmployeeStoreId($user)) {
            return response()->json(['error' => 'Možete unositi reklamacije samo za svoju prodavnicu'], 403);
        }

        $validator = Validator::make($request->all(), $this->complaintFieldRules());

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $data = $validator->validated();

        if ($request->boolean('finalize')) {
            return response()->json([
                'errors' => ['photos' => ['Potrebna je barem jedna fotografija artikla.']],
            ], 422);
        }

        $id = DB::table('planika_maloprodaja_complaints')->insertGetId([
            'complaint_number' => $this->generateComplaintNumber(),
            'store_id' => $storeId,
            'created_by' => $user->id,
            'customer_name' => $data['customer_name'],
            'customer_address' => $data['customer_address'] ?? null,
            'customer_phone' => $data['customer_phone'] ?? null,
            'customer_city' => $data['customer_city'] ?? null,
            'customer_email' => $data['customer_email'] ?? null,
            'article_code' => $data['article_code'] ?? null,
            'article_price' => $data['article_price'] ?? null,
            'payment_method' => $data['payment_method'] ?? null,
            'receipt_number' => $data['receipt_number'] ?? null,
            'purchase_date' => $data['purchase_date'] ?? null,
            'defect_description' => $data['defect_description'] ?? null,
            'status' => 'zaprimljena',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $complaint = $this->findComplaintOrFail($request, $id, true);
        return response()->json($this->formatComplaint($complaint), 201);
    }

    public function update(Request $request, $id)
    {
        if (!$this->tablesExist()) {
            return response()->json(['error' => 'Modul nije dostupan'], 503);
        }

        $user = $request->user();
        $complaint = $this->findComplaintOrFail($request, $id, true);

        $canUpdate =
            (
                $complaint->status === 'zaprimljena'
                && empty($complaint->submitted_at)
            )
            && (
                $this->canReview($user)
                || (
                    $this->canCreate($user)
                    && (
                        $this->canViewAll($user)
                        || (int) $complaint->store_id === (int) $this->getEmployeeStoreId($user)
                    )
                )
            );

        if (!$canUpdate) {
            return response()->json(['error' => 'Nemate dozvolu za izmjenu reklamacije'], 403);
        }

        $validator = Validator::make($request->all(), $this->complaintFieldRules());

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $data = $validator->validated();

        if ($request->boolean('finalize') && !$this->hasAtLeastOnePhoto($complaint)) {
            return response()->json(['errors' => ['photos' => ['Potrebna je barem jedna fotografija artikla.']]], 422);
        }

        $update = [
            'customer_name' => $data['customer_name'],
            'customer_address' => $data['customer_address'],
            'customer_phone' => $data['customer_phone'],
            'customer_city' => $data['customer_city'],
            'customer_email' => $data['customer_email'] ?? null,
            'article_code' => $data['article_code'],
            'article_price' => $data['article_price'],
            'payment_method' => $data['payment_method'],
            'receipt_number' => $data['receipt_number'] ?? null,
            'purchase_date' => $data['purchase_date'],
            'defect_description' => $data['defect_description'],
            'updated_at' => now(),
        ];

        // Pošalji u direkciju: ostaje status Zaprimljena, ali se bilježi submitted_at
        if ($request->boolean('finalize')) {
            $update['submitted_at'] = now();
            $update['status'] = 'zaprimljena';
        }

        DB::table('planika_maloprodaja_complaints')->where('id', $id)->update($update);

        $fresh = $this->findComplaintOrFail($request, $id, true);
        return response()->json($this->formatComplaint($fresh));
    }

    public function uploadPhoto(Request $request, $id, $slot)
    {
        if (!$this->tablesExist()) {
            return response()->json(['error' => 'Modul nije dostupan'], 503);
        }

        $slot = (int) $slot;
        if ($slot < 1 || $slot > 4) {
            return response()->json(['error' => 'Neispravan slot za fotografiju'], 422);
        }

        $user = $request->user();
        $complaint = $this->findComplaintOrFail($request, $id, true);

        $canUpload =
            $complaint->status === 'zaprimljena'
            && empty($complaint->submitted_at)
            && (
                $this->canReview($user)
                || (
                    $this->canCreate($user)
                    && (
                        $this->canViewAll($user)
                        || (int) $complaint->store_id === (int) $this->getEmployeeStoreId($user)
                    )
                )
            );

        if (!$canUpload) {
            return response()->json(['error' => 'Nemate dozvolu za upload fotografije'], 403);
        }

        $validator = Validator::make($request->all(), [
            'photo' => 'required|image|max:20480',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        try {
            $stored = $this->storeUploadedImage($request->file('photo'));
            $pathKey = "photo_{$slot}_path";
            $sizeKey = "photo_{$slot}_size";

            $this->deletePhotoFile($complaint->{$pathKey} ?? null);

            DB::table('planika_maloprodaja_complaints')->where('id', $id)->update([
                $pathKey => $stored['path'],
                $sizeKey => $stored['size'],
                'updated_at' => now(),
            ]);

            $fresh = $this->findComplaintOrFail($request, $id, true);
            return response()->json($this->formatComplaint($fresh));
        } catch (\Throwable $e) {
            Log::error('Complaint photo upload failed', ['error' => $e->getMessage()]);
            return response()->json(['error' => 'Greška pri uploadu fotografije: ' . $e->getMessage()], 500);
        }
    }

    public function getPhoto(Request $request, $id, $slot)
    {
        $slot = (int) $slot;
        if ($slot < 1 || $slot > 4) {
            return response()->json(['error' => 'Neispravan slot'], 422);
        }

        $complaint = $this->findComplaintOrFail($request, $id, true);
        $pathKey = "photo_{$slot}_path";
        $path = $complaint->{$pathKey} ?? null;

        if (!$path || !Storage::disk('public')->exists($path)) {
            return response()->json(['error' => 'Fotografija nije pronađena'], 404);
        }

        $extension = strtolower(pathinfo($path, PATHINFO_EXTENSION));
        $mime = match ($extension) {
            'png' => 'image/png',
            'webp' => 'image/webp',
            'gif' => 'image/gif',
            default => 'image/jpeg',
        };

        return response()->file(Storage::disk('public')->path($path), [
            'Content-Type' => $mime,
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }

    public function review(Request $request, $id)
    {
        if (!$this->tablesExist()) {
            return response()->json(['error' => 'Modul nije dostupan'], 503);
        }

        $user = $request->user();
        if (!$this->canReview($user)) {
            return response()->json(['error' => 'Nemate dozvolu za obradu reklamacija'], 403);
        }

        $complaint = $this->findComplaintOrFail($request, $id, true);

        if ($complaint->status !== 'zaprimljena') {
            return response()->json(['error' => 'Reklamacija je već obrađena'], 422);
        }

        if (empty($complaint->submitted_at)) {
            return response()->json(['error' => 'Reklamacija još nije poslana u direkciju'], 422);
        }

        if (!$this->hasAtLeastOnePhoto($complaint)) {
            return response()->json(['error' => 'Reklamacija nema fotografije artikla'], 422);
        }

        $validator = Validator::make($request->all(), [
            'action' => 'required|in:odobrena,odbijena',
            'admin_response' => 'required|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $data = $validator->validated();
        $status = $data['action'];

        DB::table('planika_maloprodaja_complaints')->where('id', $id)->update([
            'status' => $status,
            'admin_comment' => null,
            'admin_response' => $data['admin_response'] ?? null,
            'reviewed_by' => $user->id,
            'reviewed_at' => now(),
            'updated_at' => now(),
        ]);

        $fresh = $this->findComplaintOrFail($request, $id, true);
        return response()->json($this->formatComplaint($fresh));
    }

    private function findComplaintOrFail(Request $request, $id, bool $skipStoreCheck = false)
    {
        $complaint = DB::table('planika_maloprodaja_complaints as c')
            ->leftJoin('hrm_stores as s', 's.id', '=', 'c.store_id')
            ->leftJoin('users as u', 'u.id', '=', 'c.created_by')
            ->leftJoin('users as r', 'r.id', '=', 'c.reviewed_by')
            ->select(
                'c.*',
                's.name as store_name',
                'u.name as created_by_name',
                'r.name as reviewed_by_name'
            )
            ->where('c.id', $id)
            ->first();

        if (!$complaint) {
            abort(404, 'Reklamacija nije pronađena');
        }

        if (!$skipStoreCheck && !$this->canViewAll($request->user())) {
            $storeId = $this->getEmployeeStoreId($request->user());
            if (!$storeId || (int) $complaint->store_id !== (int) $storeId) {
                abort(403, 'Nemate pristup ovoj reklamaciji');
            }
        }

        return $complaint;
    }

    private function complaintFieldRules(): array
    {
        return [
            'customer_name' => 'required|string|max:255',
            'customer_address' => 'required|string|max:255',
            'customer_phone' => 'required|string|max:50',
            'customer_city' => 'required|string|max:255',
            'customer_email' => 'nullable|email|max:255',
            'article_code' => 'required|string|max:100',
            'article_price' => 'required|numeric|min:0',
            'payment_method' => 'required|string|max:50',
            'receipt_number' => 'nullable|string|max:100',
            'purchase_date' => 'required|date',
            'defect_description' => 'required|string',
        ];
    }

    private function hasAtLeastOnePhoto(object $complaint): bool
    {
        for ($i = 1; $i <= 4; $i++) {
            $key = "photo_{$i}_path";
            if (!empty($complaint->{$key})) {
                return true;
            }
        }

        return false;
    }
}
