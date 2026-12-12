<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\ModulePermissionHelper;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;

class OrgSchemeController extends Controller
{
    private const MODULE = 'planika.orgsema';

    private const MODES = ['electronic', 'paper', 'combined'];

    private const FREQUENCIES = ['daily', 'weekly', 'quarterly', 'yearly', 'as_needed'];

    public function departments(Request $request)
    {
        $this->assertMember($request->user());

        if (!Schema::hasTable('hrm_departments')) {
            return response()->json(['data' => []]);
        }

        $rows = DB::table('hrm_departments')
            ->orderBy('name')
            ->get(['id', 'name']);

        return response()->json(['data' => $rows]);
    }

    public function me(Request $request)
    {
        $user = $request->user();
        $this->assertMember($user);

        $row = DB::table('org_scheme_profiles')->where('user_id', $user->id)->where('is_ideal', false)->first();

        return response()->json([
            'data' => $row ? $this->presentProfile((int) $row->id) : $this->blankProfile($user),
            'can_review' => $this->canReview($user),
        ]);
    }

    public function updateMe(Request $request)
    {
        $user = $request->user();
        $this->assertMember($user);
        $data = $this->validateIdentity($request);
        $profile = $this->ensureProfile((int) $user->id);
        $this->assertCanMutate($user, $profile);

        DB::table('org_scheme_profiles')->where('id', $profile->id)->update([
            'department_id' => $data['department_id'],
            'job_title' => trim($data['job_title']),
            'updated_at' => now(),
        ]);

        return response()->json(['data' => $this->presentProfile((int) $profile->id)]);
    }

    public function lock(Request $request)
    {
        $user = $request->user();
        $this->assertMember($user);
        $profile = DB::table('org_scheme_profiles')->where('user_id', $user->id)->where('is_ideal', false)->first();

        if (!$profile) {
            return response()->json(['message' => 'Prvo izaberite odjel i upišite radno mjesto.'], 422);
        }

        if ($profile->is_locked) {
            return response()->json(['message' => 'Šema je već zaključana.'], 422);
        }

        if (!$profile->department_id || !trim((string) $profile->job_title)) {
            return response()->json(['message' => 'Prvo izaberite odjel i upišite radno mjesto.'], 422);
        }

        DB::table('org_scheme_profiles')->where('id', $profile->id)->update([
            'is_locked' => true,
            'locked_at' => now(),
            'unlock_requested_at' => null,
            'unlock_request_note' => null,
            'updated_at' => now(),
        ]);

        return response()->json(['data' => $this->presentProfile((int) $profile->id)]);
    }

    public function requestUnlock(Request $request)
    {
        $user = $request->user();
        $this->assertMember($user);
        $data = $request->validate([
            'note' => 'nullable|string|max:500',
        ]);

        $profile = DB::table('org_scheme_profiles')->where('user_id', $user->id)->where('is_ideal', false)->first();

        if (!$profile || !$profile->is_locked) {
            return response()->json(['message' => 'Šema nije zaključana.'], 422);
        }

        DB::table('org_scheme_profiles')->where('id', $profile->id)->update([
            'unlock_requested_at' => now(),
            'unlock_request_note' => isset($data['note']) ? trim((string) $data['note']) : null,
            'updated_at' => now(),
        ]);

        return response()->json(['data' => $this->presentProfile((int) $profile->id)]);
    }

    public function storeJob(Request $request)
    {
        $user = $request->user();
        $this->assertMember($user);
        $data = $this->validateJob($request);
        $profile = $this->profileForStore($user, $data['user_id'] ?? null);
        $this->assertReady($profile);

        $sort = (int) DB::table('org_scheme_jobs')->where('profile_id', $profile->id)->max('sort_order');

        $id = DB::table('org_scheme_jobs')->insertGetId([
            'profile_id' => $profile->id,
            'title' => trim($data['title']),
            'description' => $this->nullableText($data['description'] ?? null),
            'execution_mode' => $data['execution_mode'],
            'frequency' => $data['frequency'],
            'sort_order' => $sort + 1,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['data' => $this->presentJob($id)], 201);
    }

    public function updateJob(Request $request, int $id)
    {
        $user = $request->user();
        $this->assertMember($user);
        $data = $this->validateJob($request, false);
        [$job, $profile] = $this->jobAndProfile($id);
        $this->assertCanMutate($user, $profile);

        DB::table('org_scheme_jobs')->where('id', $job->id)->update([
            'title' => trim($data['title']),
            'description' => $this->nullableText($data['description'] ?? null),
            'execution_mode' => $data['execution_mode'],
            'frequency' => $data['frequency'],
            'updated_at' => now(),
        ]);

        return response()->json(['data' => $this->presentJob((int) $job->id)]);
    }

    public function destroyJob(Request $request, int $id)
    {
        $user = $request->user();
        $this->assertMember($user);
        [, $profile] = $this->jobAndProfile($id);
        $this->assertCanMutate($user, $profile);

        DB::table('org_scheme_jobs')->where('id', $id)->delete();

        return response()->json(['ok' => true]);
    }

    public function storeActivity(Request $request, int $id)
    {
        $user = $request->user();
        $this->assertMember($user);
        $data = $this->validateActivity($request);
        [$job, $profile] = $this->jobAndProfile($id);
        $this->assertCanMutate($user, $profile);

        $sort = (int) DB::table('org_scheme_activities')->where('job_id', $job->id)->max('sort_order');

        $activityId = DB::table('org_scheme_activities')->insertGetId([
            'job_id' => $job->id,
            'title' => trim($data['title']),
            'description' => $this->nullableText($data['description'] ?? null),
            'frequency' => $data['frequency'],
            'sort_order' => $sort + 1,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['data' => $this->presentJob((int) $job->id), 'activity_id' => $activityId], 201);
    }

    public function updateActivity(Request $request, int $id)
    {
        $user = $request->user();
        $this->assertMember($user);
        $data = $this->validateActivity($request);
        $activity = DB::table('org_scheme_activities')->where('id', $id)->first();

        if (!$activity) {
            return response()->json(['message' => 'Aktivnost nije pronađena.'], 404);
        }

        [, $profile] = $this->jobAndProfile((int) $activity->job_id);
        $this->assertCanMutate($user, $profile);

        DB::table('org_scheme_activities')->where('id', $id)->update([
            'title' => trim($data['title']),
            'description' => $this->nullableText($data['description'] ?? null),
            'frequency' => $data['frequency'],
            'updated_at' => now(),
        ]);

        return response()->json(['data' => $this->presentJob((int) $activity->job_id)]);
    }

    public function destroyActivity(Request $request, int $id)
    {
        $user = $request->user();
        $this->assertMember($user);
        $activity = DB::table('org_scheme_activities')->where('id', $id)->first();

        if (!$activity) {
            return response()->json(['message' => 'Aktivnost nije pronađena.'], 404);
        }

        [, $profile] = $this->jobAndProfile((int) $activity->job_id);
        $this->assertCanMutate($user, $profile);
        DB::table('org_scheme_activities')->where('id', $id)->delete();

        return response()->json(['ok' => true]);
    }

    public function people(Request $request)
    {
        $this->assertReviewer($request->user());

        $rows = DB::table('users')
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name']);

        return response()->json(['data' => $rows]);
    }

    public function review(Request $request)
    {
        $this->assertReviewer($request->user());

        $rows = DB::table('org_scheme_profiles as p')
            ->leftJoin('users as u', 'u.id', '=', 'p.user_id')
            ->leftJoin('hrm_departments as d', 'd.id', '=', 'p.department_id')
            ->where('p.is_ideal', false)
            ->whereNotNull('p.user_id')
            ->orderBy('u.name')
            ->select(
                'p.id',
                'p.user_id',
                'u.name as user_name',
                'p.department_id',
                'd.name as department_name',
                'p.job_title',
                'p.is_locked',
                'p.locked_at',
                'p.unlock_requested_at',
                'p.unlock_request_note'
            )
            ->selectRaw('(select count(*) from org_scheme_jobs j where j.profile_id = p.id) as jobs_count')
            ->get();

        return response()->json(['data' => $rows]);
    }

    public function showWorker(Request $request, int $userId)
    {
        $this->assertReviewer($request->user());
        $profile = DB::table('org_scheme_profiles')->where('user_id', $userId)->where('is_ideal', false)->first();

        if (!$profile) {
            return response()->json(['message' => 'Radnik još nema šemu.'], 404);
        }

        return response()->json(['data' => $this->presentProfile((int) $profile->id)]);
    }

    public function updateWorker(Request $request, int $userId)
    {
        $user = $request->user();
        $this->assertReviewer($user);
        $data = $this->validateIdentity($request);
        $profile = $this->ensureProfile($userId);

        DB::table('org_scheme_profiles')->where('id', $profile->id)->update([
            'department_id' => $data['department_id'],
            'job_title' => trim($data['job_title']),
            'updated_at' => now(),
        ]);

        return response()->json(['data' => $this->presentProfile((int) $profile->id)]);
    }

    public function unlock(Request $request, int $userId)
    {
        $this->assertReviewer($request->user());
        $profile = DB::table('org_scheme_profiles')->where('user_id', $userId)->where('is_ideal', false)->first();

        if (!$profile) {
            return response()->json(['message' => 'Radnik još nema šemu.'], 404);
        }

        DB::table('org_scheme_profiles')->where('id', $profile->id)->update([
            'is_locked' => false,
            'locked_at' => null,
            'unlock_requested_at' => null,
            'unlock_request_note' => null,
            'updated_at' => now(),
        ]);

        return response()->json(['data' => $this->presentProfile((int) $profile->id)]);
    }

    public function moveJob(Request $request, int $id)
    {
        $user = $request->user();
        $this->assertReviewer($user);
        $data = $request->validate([
            'target_user_id' => 'required|integer|exists:users,id',
        ]);

        [$job, $profile] = $this->jobAndProfile($id);

        if ($profile->is_ideal) {
            return response()->json(['message' => 'Posao iz idealne šeme se ne premješta. Premjestite posao sa šeme jednog radnika na drugog.'], 422);
        }

        $target = $this->ensureProfile((int) $data['target_user_id']);

        if ((int) $target->id === (int) $job->profile_id) {
            return response()->json(['message' => 'Posao je već kod ovog radnika.'], 422);
        }

        DB::table('org_scheme_jobs')->where('id', $job->id)->update([
            'profile_id' => $target->id,
            'updated_at' => now(),
        ]);

        return response()->json(['data' => $this->presentProfile((int) $target->id)]);
    }

    public function compare(Request $request)
    {
        $this->assertReviewer($request->user());
        $data = $request->validate([
            'left' => 'required|integer|exists:users,id',
            'right' => 'required|integer|exists:users,id|different:left',
        ]);

        return response()->json([
            'left' => $this->presentUserScheme((int) $data['left']),
            'right' => $this->presentUserScheme((int) $data['right']),
        ]);
    }

    public function ideal(Request $request)
    {
        $this->assertReviewer($request->user());
        $profile = $this->ensureIdeal();

        return response()->json(['data' => $this->presentProfile((int) $profile->id)]);
    }

    public function storeIdealJob(Request $request)
    {
        $user = $request->user();
        $this->assertReviewer($user);
        $data = $this->validateJob($request, false);
        $profile = $this->ensureIdeal();
        $sort = (int) DB::table('org_scheme_jobs')->where('profile_id', $profile->id)->max('sort_order');

        $id = DB::table('org_scheme_jobs')->insertGetId([
            'profile_id' => $profile->id,
            'title' => trim($data['title']),
            'description' => $this->nullableText($data['description'] ?? null),
            'execution_mode' => $data['execution_mode'],
            'frequency' => $data['frequency'],
            'sort_order' => $sort + 1,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['data' => $this->presentJob($id)], 201);
    }

    public function copyToIdeal(Request $request, int $id)
    {
        $this->assertReviewer($request->user());
        [$job] = $this->jobAndProfile($id);
        $ideal = $this->ensureIdeal();

        DB::transaction(function () use ($job, $ideal) {
            $sort = (int) DB::table('org_scheme_jobs')->where('profile_id', $ideal->id)->max('sort_order');
            $newId = DB::table('org_scheme_jobs')->insertGetId([
                'profile_id' => $ideal->id,
                'title' => $job->title,
                'description' => $job->description,
                'execution_mode' => $job->execution_mode,
                'frequency' => $job->frequency,
                'sort_order' => $sort + 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $activities = DB::table('org_scheme_activities')->where('job_id', $job->id)->orderBy('sort_order')->get();
            foreach ($activities as $activity) {
                DB::table('org_scheme_activities')->insert([
                    'job_id' => $newId,
                    'title' => $activity->title,
                    'description' => $activity->description,
                    'frequency' => $activity->frequency,
                    'sort_order' => $activity->sort_order,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        });

        return response()->json(['data' => $this->presentProfile((int) $ideal->id)]);
    }

    private function validateIdentity(Request $request): array
    {
        return $request->validate([
            'department_id' => 'required|integer|exists:hrm_departments,id',
            'job_title' => 'required|string|max:255',
        ]);
    }

    private function validateJob(Request $request, bool $withUser = true): array
    {
        $rules = [
            'title' => 'required|string|max:255',
            'description' => 'nullable|string|max:2000',
            'execution_mode' => ['required', Rule::in(self::MODES)],
            'frequency' => ['required', Rule::in(self::FREQUENCIES)],
        ];

        if ($withUser) {
            $rules['user_id'] = 'nullable|integer|exists:users,id';
        }

        return $request->validate($rules);
    }

    private function validateActivity(Request $request): array
    {
        return $request->validate([
            'title' => 'required|string|max:255',
            'description' => 'nullable|string|max:2000',
            'frequency' => ['required', Rule::in(self::FREQUENCIES)],
        ]);
    }

    private function profileForStore($user, $requestedUserId): object
    {
        $ownId = (int) $user->id;
        $targetId = $requestedUserId ? (int) $requestedUserId : $ownId;

        if ($targetId !== $ownId && !$this->canReview($user)) {
            $this->deny();
        }

        $profile = $this->ensureProfile($targetId);

        if ($targetId === $ownId) {
            $this->assertCanMutate($user, $profile);
        }

        return $profile;
    }

    private function assertReady(object $profile): void
    {
        if ($profile->is_ideal) {
            return;
        }

        if (!$profile->department_id || !trim((string) $profile->job_title)) {
            throw new HttpResponseException(response()->json([
                'message' => 'Prvo izaberite odjel i upišite radno mjesto.',
            ], 422));
        }
    }

    private function assertCanMutate($user, object $profile): void
    {
        if ($profile->is_ideal) {
            if (!$this->canReview($user)) {
                $this->deny();
            }

            return;
        }

        $isOwner = (int) $profile->user_id === (int) $user->id;

        if ($isOwner && $profile->is_locked) {
            throw new HttpResponseException(response()->json([
                'message' => 'Šema je zaključana. Izmjene nisu moguće dok administrator ne odobri otključavanje.',
            ], 423));
        }

        if ($this->canReview($user)) {
            return;
        }

        if (!$isOwner) {
            $this->deny();
        }
    }

    private function jobAndProfile(int $jobId): array
    {
        $job = DB::table('org_scheme_jobs')->where('id', $jobId)->first();

        if (!$job) {
            throw new HttpResponseException(response()->json(['message' => 'Posao nije pronađen.'], 404));
        }

        $profile = DB::table('org_scheme_profiles')->where('id', $job->profile_id)->first();

        if (!$profile) {
            throw new HttpResponseException(response()->json(['message' => 'Šema nije pronađena.'], 404));
        }

        return [$job, $profile];
    }

    private function ensureProfile(int $userId): object
    {
        $existing = DB::table('org_scheme_profiles')->where('user_id', $userId)->where('is_ideal', false)->first();

        if ($existing) {
            return $existing;
        }

        $id = DB::table('org_scheme_profiles')->insertGetId([
            'user_id' => $userId,
            'is_ideal' => false,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return DB::table('org_scheme_profiles')->where('id', $id)->first();
    }

    private function ensureIdeal(): object
    {
        $existing = DB::table('org_scheme_profiles')->where('is_ideal', true)->orderBy('id')->first();

        if ($existing) {
            return $existing;
        }

        $id = DB::table('org_scheme_profiles')->insertGetId([
            'user_id' => null,
            'is_ideal' => true,
            'job_title' => 'Idealna šema',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return DB::table('org_scheme_profiles')->where('id', $id)->first();
    }

    private function presentUserScheme(int $userId): array
    {
        $profile = DB::table('org_scheme_profiles')->where('user_id', $userId)->where('is_ideal', false)->first();

        if (!$profile) {
            $user = DB::table('users')->where('id', $userId)->first();

            return $this->blankProfile($user ?: (object) ['id' => $userId, 'name' => 'Korisnik #' . $userId]);
        }

        return $this->presentProfile((int) $profile->id);
    }

    private function blankProfile(object $user): array
    {
        return [
            'id' => null,
            'user_id' => (int) $user->id,
            'user_name' => $user->name ?? null,
            'is_ideal' => false,
            'department_id' => null,
            'department_name' => null,
            'job_title' => null,
            'is_locked' => false,
            'locked_at' => null,
            'unlock_requested_at' => null,
            'unlock_request_note' => null,
            'jobs' => [],
        ];
    }

    private function presentProfile(int $profileId): array
    {
        $profile = DB::table('org_scheme_profiles as p')
            ->leftJoin('users as u', 'u.id', '=', 'p.user_id')
            ->leftJoin('hrm_departments as d', 'd.id', '=', 'p.department_id')
            ->where('p.id', $profileId)
            ->select('p.*', 'u.name as user_name', 'd.name as department_name')
            ->first();

        $jobs = DB::table('org_scheme_jobs')
            ->where('profile_id', $profileId)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $activities = $jobs->isEmpty()
            ? collect()
            : DB::table('org_scheme_activities')
                ->whereIn('job_id', $jobs->pluck('id'))
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get()
                ->groupBy('job_id');

        return [
            'id' => (int) $profile->id,
            'user_id' => $profile->user_id ? (int) $profile->user_id : null,
            'user_name' => $profile->user_name,
            'is_ideal' => (bool) $profile->is_ideal,
            'department_id' => $profile->department_id ? (int) $profile->department_id : null,
            'department_name' => $profile->department_name,
            'job_title' => $profile->job_title,
            'is_locked' => (bool) $profile->is_locked,
            'locked_at' => $profile->locked_at,
            'unlock_requested_at' => $profile->unlock_requested_at,
            'unlock_request_note' => $profile->unlock_request_note,
            'jobs' => $jobs->map(function ($job) use ($activities) {
                $rows = $activities->get($job->id, collect());

                return $this->mapJob($job, $rows);
            })->values(),
        ];
    }

    private function presentJob(int $jobId): array
    {
        $job = DB::table('org_scheme_jobs')->where('id', $jobId)->first();
        $activities = DB::table('org_scheme_activities')
            ->where('job_id', $jobId)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        return $this->mapJob($job, $activities);
    }

    private function mapJob(object $job, $activities): array
    {
        return [
            'id' => (int) $job->id,
            'title' => $job->title,
            'description' => $job->description,
            'execution_mode' => $job->execution_mode,
            'frequency' => $job->frequency,
            'sort_order' => (int) $job->sort_order,
            'activities' => collect($activities)->map(fn ($activity) => [
                'id' => (int) $activity->id,
                'title' => $activity->title,
                'description' => $activity->description,
                'frequency' => $activity->frequency,
                'sort_order' => (int) $activity->sort_order,
            ])->values(),
        ];
    }

    private function nullableText($value): ?string
    {
        $text = trim((string) $value);

        return $text === '' ? null : $text;
    }

    private function assertMember($user): void
    {
        if (!ModulePermissionHelper::hasModuleAccess($user, self::MODULE)) {
            $this->deny();
        }
    }

    private function assertReviewer($user): void
    {
        $this->assertMember($user);

        if (!$this->canReview($user)) {
            $this->deny();
        }
    }

    private function canReview($user): bool
    {
        return ModulePermissionHelper::isAdmin($user)
            || ModulePermissionHelper::allows($user, self::MODULE, 'scheme_review');
    }

    private function deny(): void
    {
        throw new HttpResponseException(response()->json([
            'message' => 'Nemate dozvolu za ovu akciju.',
        ], 403));
    }
}
