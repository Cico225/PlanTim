<?php

namespace App\Services;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Shared\Date as ExcelDate;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

class RetailSalesResultsService
{
    /** @var array<string, array{0: string[], 1: string[]}> */
    private const COLUMNS = [
        'worker_name' => [['ime i prezime referenta', 'ime i prezime', 'referent', 'radnik'], []],
        'position' => [['poslovodja prodavac', 'poslovoda prodavac', 'pozicija', 'radno mjesto'], []],
        'store_name' => [['prodavnica', 'radnja', 'poslovnica'], []],
        'turnover_gross' => [['promet bruto', 'bruto promet'], []],
        'turnover_net' => [['promet neto', 'neto promet'], []],
        'plan_net' => [['plan neto individualni', 'plan neto', 'individualni plan'], []],
        'achievement' => [['ostvarenja', 'ostvarenje', 'posto ostvarenja'], []],
        'pairs' => [['pari'], []],
        'pieces' => [['komada', 'komad'], []],
        'par_kom' => [['par kom'], []],
        'upt' => [['upt'], []],
        'receipts' => [['broj racuna', 'racuni'], []],
        'sale_date' => [['datum', 'datum prodaje', 'dan'], []],
    ];

    /**
     * @return array{rows: array<int, array>, errors: array<int, array>, periods: array<int, array{year:int,month:int}>}
     */
    public function parseFile(string $path): array
    {
        $reader = IOFactory::createReaderForFile($path);
        $reader->setReadDataOnly(true);
        $spreadsheet = $reader->load($path);

        $rows = [];
        $errors = [];
        $periods = [];

        foreach ($spreadsheet->getAllSheets() as $sheet) {
            $period = $this->periodFromTitle($sheet->getTitle());
            [$highestRow, $highestCol] = $this->realDataBounds($sheet);
            if ($highestRow < 2) {
                continue;
            }
            $data = $sheet->rangeToArray('A1:'.$highestCol.$highestRow, null, true, false);
            $headerIndex = null;
            $map = null;
            $scan = min(8, count($data));
            for ($i = 0; $i < $scan; $i++) {
                $candidate = $this->mapHeader($data[$i] ?? []);
                if ($candidate !== null) {
                    $headerIndex = $i;
                    $map = $candidate;
                    break;
                }
            }
            if ($map === null || $headerIndex === null) {
                continue;
            }
            if ($period === null && !isset($map['sale_date'])) {
                $errors[] = [
                    'sheet' => $sheet->getTitle(),
                    'message' => 'Naziv lista mora sadržati mjesec i godinu (npr. "Novembar 2026" ili "01.11.2026") ili kolonu Datum.',
                ];
                continue;
            }

            foreach (array_slice($data, $headerIndex + 1, null, true) as $idx => $raw) {
                $rowNumber = $idx + 1;
                $get = fn (string $field) => isset($map[$field]) ? ($raw[$map[$field]] ?? null) : null;
                $worker = trim(preg_replace('/\s+/', ' ', (string) $get('worker_name')));
                $store = trim(preg_replace('/\s+/', ' ', (string) $get('store_name')));
                $workerNorm = RetailPayrollService::normalizeText($worker);
                if ($worker === '' && $store === '') {
                    continue;
                }
                if (in_array($workerNorm, ['ukupno', 'total', 'suma', 'zbir'], true)) {
                    continue;
                }
                if ($worker === '' || $store === '') {
                    $errors[] = [
                        'row' => $rowNumber,
                        'sheet' => $sheet->getTitle(),
                        'message' => 'Nedostaje prodavnica ili ime referenta.',
                    ];
                    continue;
                }

                $gross = $this->num($get('turnover_gross'));
                $net = $this->num($get('turnover_net'));
                $plan = $this->num($get('plan_net'));
                $pairs = (int) round($this->num($get('pairs')));
                $pieces = (int) round($this->num($get('pieces')));
                $receipts = (int) round($this->num($get('receipts')));
                $achievement = $this->num($get('achievement'));
                if ($achievement > 5) {
                    $achievement = $achievement / 100;
                }
                if ($plan > 0) {
                    $achievement = $net / $plan;
                }
                $parKom = $pieces > 0 ? $pairs / $pieces : $this->num($get('par_kom'));
                $upt = $receipts > 0 ? ($pairs + $pieces) / $receipts : $this->num($get('upt'));
                $position = trim((string) $get('position')) ?: null;
                $saleDate = $this->parseSaleDate($get('sale_date'), $period);
                $rowPeriod = $period;
                if ($saleDate) {
                    $rowPeriod = [
                        'year' => (int) substr($saleDate, 0, 4),
                        'month' => (int) substr($saleDate, 5, 2),
                    ];
                }
                if ($rowPeriod === null) {
                    $errors[] = [
                        'row' => $rowNumber,
                        'sheet' => $sheet->getTitle(),
                        'worker' => $worker,
                        'message' => 'Nedostaje datum ili mjesec.',
                    ];
                    continue;
                }

                $rows[] = [
                    'row_number' => $rowNumber,
                    'year' => $rowPeriod['year'],
                    'month' => $rowPeriod['month'],
                    'sale_date' => $saleDate,
                    'worker_name' => $worker,
                    'worker_key' => RetailPayrollService::workerKey($worker),
                    'position' => $position,
                    'position_group' => $this->positionGroup($position),
                    'store_name' => $store,
                    'turnover_gross' => round($gross, 2),
                    'turnover_net' => round($net, 2),
                    'plan_net' => round($plan, 2),
                    'achievement' => round($achievement, 6),
                    'pairs' => max(0, $pairs),
                    'pieces' => max(0, $pieces),
                    'par_kom' => round($parKom, 4),
                    'upt' => round($upt, 4),
                    'receipts' => max(0, $receipts),
                ];
                $periods[$rowPeriod['year'].'-'.$rowPeriod['month']] = $rowPeriod;
            }
        }

        return ['rows' => $rows, 'errors' => $errors, 'periods' => array_values($periods)];
    }

    /**
     * Replace rows for every period found in the file and link workers to users by name.
     *
     * @param  array{rows: array, errors: array, periods: array}  $parsed
     */
    public function storeImport(array $parsed, ?int $userId, ?string $fileName): array
    {
        $now = now();
        $importIds = [];

        DB::transaction(function () use ($parsed, $userId, $fileName, $now, &$importIds) {
            $byPeriod = collect($parsed['rows'])->groupBy(fn ($r) => $r['year'].'-'.$r['month']);
            foreach ($byPeriod as $group) {
                $first = $group->first();
                $dated = $group->filter(fn ($r) => !empty($r['sale_date']));
                $monthly = $group->filter(fn ($r) => empty($r['sale_date']));
                if ($dated->isNotEmpty()) {
                    DB::table('retail_sales_rows')
                        ->where('year', $first['year'])
                        ->where('month', $first['month'])
                        ->whereIn('sale_date', $dated->pluck('sale_date')->unique()->all())
                        ->delete();
                }
                if ($monthly->isNotEmpty()) {
                    DB::table('retail_sales_rows')
                        ->where('year', $first['year'])
                        ->where('month', $first['month'])
                        ->whereNull('sale_date')
                        ->delete();
                }
                $importId = DB::table('retail_sales_imports')->insertGetId([
                    'file_name' => $fileName,
                    'year' => $first['year'],
                    'month' => $first['month'],
                    'rows_count' => $group->count(),
                    'uploaded_by' => $userId,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
                $importIds[] = $importId;
                foreach ($group->chunk(200) as $chunk) {
                    DB::table('retail_sales_rows')->insert($chunk->map(fn ($row) => $row + [
                        'import_id' => $importId,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ])->values()->all());
                }
            }

            $this->syncWorkerLinks(collect($parsed['rows']), $now);
        });

        $keys = collect($parsed['rows'])->pluck('worker_key')->unique();
        $unlinked = DB::table('retail_payroll_worker_links')->whereIn('worker_key', $keys)->whereNull('user_id')->count();
        $linked = DB::table('retail_payroll_worker_links')->whereIn('worker_key', $keys)->whereNotNull('user_id')->count();

        return [
            'rows_count' => count($parsed['rows']),
            'workers_count' => $keys->count(),
            'stores_count' => collect($parsed['rows'])->pluck('store_name')->unique()->count(),
            'linked' => $linked,
            'unlinked' => $unlinked,
            'periods' => collect($parsed['periods'])->map(fn ($p) => [
                'year' => $p['year'],
                'month' => $p['month'],
                'label' => (RetailPayrollService::MONTHS[$p['month']] ?? $p['month']).' '.$p['year'],
            ])->values()->all(),
            'errors' => $parsed['errors'],
            'import_ids' => $importIds,
        ];
    }

    public function dashboard(int $year, int $month, bool $canManage, int $userId): array
    {
        $rows = DB::table('retail_sales_rows')->where('year', $year)->where('month', $month)->orderBy('worker_name')->get();
        $links = DB::table('retail_payroll_worker_links')->whereIn('worker_key', $rows->pluck('worker_key')->unique())->get()->keyBy('worker_key');

        $presented = $rows->groupBy(fn ($r) => $r->worker_key.'|'.$r->store_name)
            ->map(fn ($group) => $this->present($this->monthlyFrom($group), $links->get($group->first()->worker_key)))
            ->sortBy('worker_name')
            ->values();
        $withRank = $this->attachPay($this->applyRanks($presented));

        $mineKeys = DB::table('retail_payroll_worker_links')->where('user_id', $userId)->pluck('worker_key');
        $mine = $withRank->filter(fn ($r) => $mineKeys->contains($r['worker_key']))->values();

        $base = [
            'can_manage' => $canManage,
            'period' => [
                'year' => $year,
                'month' => $month,
                'label' => (RetailPayrollService::MONTHS[$month] ?? $month).' '.$year,
            ],
            'my_worker_key' => $mine->first()['worker_key'] ?? null,
        ];

        if (!$canManage) {
            $mineOut = $mine->map(function ($row) use ($withRank) {
                $row['comparison'] = $this->comparisonFor($row, $withRank);
                return $row;
            })->values()->all();

            return $base + ['mine' => $mineOut];
        }

        return $base + [
            'workers' => $withRank->values()->all(),
            'overview' => $this->overview($withRank),
            'stores' => $withRank->pluck('store_name')->unique()->sort()->values()->all(),
        ];
    }

    public function periods(): array
    {
        if (!\Illuminate\Support\Facades\Schema::hasTable('retail_sales_rows')) {
            return [];
        }

        return DB::table('retail_sales_rows')->select('year', 'month')->distinct()
            ->orderByDesc('year')->orderByDesc('month')->get()
            ->map(fn ($p) => [
                'year' => (int) $p->year,
                'month' => (int) $p->month,
                'label' => (RetailPayrollService::MONTHS[(int) $p->month] ?? $p->month).' '.$p->year,
            ])->values()->all();
    }

    private function syncWorkerLinks(Collection $rows, $now): void
    {
        $existing = DB::table('retail_payroll_worker_links')->get()->keyBy('worker_key');
        $userIndex = DB::table('users')->get(['id', 'name'])->groupBy(fn ($u) => RetailPayrollService::workerKey((string) $u->name));

        foreach ($rows->unique('worker_key') as $row) {
            $userId = $this->matchUser($row['worker_key'], $userIndex);
            $link = $existing->get($row['worker_key']);
            if ($link) {
                $update = [
                    'worker_name' => $row['worker_name'],
                    'updated_at' => $now,
                ];
                if ($link->user_id === null && $userId) {
                    $update['user_id'] = $userId;
                }
                DB::table('retail_payroll_worker_links')->where('id', $link->id)->update($update);
                continue;
            }
            DB::table('retail_payroll_worker_links')->insert([
                'worker_key' => $row['worker_key'],
                'worker_name' => $row['worker_name'],
                'user_id' => $userId,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    /** Link only when exactly one user account matches the name, ignoring single-letter initials. */
    private function matchUser(string $workerKey, $userIndex): ?int
    {
        $exact = $userIndex->get($workerKey);
        if ($exact && $exact->count() === 1) {
            return (int) $exact->first()->id;
        }

        $loose = $this->looseKey($workerKey);
        if ($loose === '') {
            return null;
        }
        $hits = $userIndex->filter(fn ($group, $key) => $this->looseKey((string) $key) === $loose)->flatten(1);
        if ($hits->count() === 1) {
            return (int) $hits->first()->id;
        }

        return null;
    }

    private function looseKey(string $key): string
    {
        $parts = array_values(array_filter(explode(' ', $key), fn ($p) => strlen($p) > 1));
        sort($parts);

        return implode(' ', $parts);
    }

    private function present(object $r, ?object $link): array
    {
        $receipts = (int) $r->receipts;
        $net = (float) $r->turnover_net;
        $plan = (float) $r->plan_net;

        return [
            'id' => (int) $r->id,
            'worker_key' => $r->worker_key,
            'worker_name' => $r->worker_name,
            'store_name' => $r->store_name,
            'position' => $r->position,
            'position_group' => $r->position_group,
            'position_label' => $this->positionLabel($r->position_group),
            'turnover_gross' => (float) $r->turnover_gross,
            'turnover_net' => $net,
            'plan_net' => $plan,
            'achievement' => $plan > 0 ? (float) $r->achievement : null,
            'pairs' => (int) $r->pairs,
            'pieces' => (int) $r->pieces,
            'par_kom' => (float) $r->par_kom,
            'upt' => (float) $r->upt,
            'receipts' => $receipts,
            'avg_receipt' => $receipts > 0 ? round($net / $receipts, 2) : 0.0,
            'linked' => $link && $link->user_id !== null,
            'user_name' => null,
            'day_count' => (int) ($r->day_count ?? 0),
        ];
    }

    /** Daily rows are summed. The monthly plan is kept once (the highest value), not added per day. */
    private function monthlyFrom(Collection $group): object
    {
        $dated = $group->filter(fn ($r) => !empty($r->sale_date));
        $source = $dated->isNotEmpty() ? $dated : $group;
        $base = $group->sortByDesc(fn ($r) => (float) $r->plan_net)->first();
        $net = (float) $source->sum(fn ($r) => (float) $r->turnover_net);
        $plan = (float) $group->max(fn ($r) => (float) $r->plan_net);
        $pairs = (int) $source->sum(fn ($r) => (int) $r->pairs);
        $pieces = (int) $source->sum(fn ($r) => (int) $r->pieces);
        $receipts = (int) $source->sum(fn ($r) => (int) $r->receipts);

        $base->turnover_gross = round((float) $source->sum(fn ($r) => (float) $r->turnover_gross), 2);
        $base->turnover_net = round($net, 2);
        $base->plan_net = round($plan, 2);
        $base->achievement = $plan > 0 ? $net / $plan : 0;
        $base->pairs = $pairs;
        $base->pieces = $pieces;
        $base->receipts = $receipts;
        $base->par_kom = $pieces > 0 ? round($pairs / $pieces, 4) : 0;
        $base->upt = $receipts > 0 ? round(($pairs + $pieces) / $receipts, 4) : 0;
        $base->day_count = $dated->count();

        return $base;
    }

    public function workerDays(int $year, int $month, string $workerKey): array
    {
        $all = DB::table('retail_sales_rows')
            ->where('year', $year)->where('month', $month)->where('worker_key', $workerKey)
            ->orderBy('sale_date')->get();
        $plan = (float) $all->max(fn ($r) => (float) $r->plan_net);
        $daysInMonth = (int) date('t', strtotime(sprintf('%04d-%02d-01', $year, $month)));
        $weekdays = ['ned', 'pon', 'uto', 'sri', 'čet', 'pet', 'sub'];
        $cumulative = 0.0;
        $days = [];

        foreach ($all->filter(fn ($r) => !empty($r->sale_date))->groupBy('sale_date') as $date => $group) {
            $net = (float) $group->sum(fn ($r) => (float) $r->turnover_net);
            $gross = (float) $group->sum(fn ($r) => (float) $r->turnover_gross);
            $pairs = (int) $group->sum(fn ($r) => (int) $r->pairs);
            $pieces = (int) $group->sum(fn ($r) => (int) $r->pieces);
            $receipts = (int) $group->sum(fn ($r) => (int) $r->receipts);
            $cumulative += $net;
            $dayOfMonth = (int) date('j', strtotime((string) $date));
            $days[] = [
                'date' => (string) $date,
                'label' => date('d.m.', strtotime((string) $date)),
                'weekday' => $weekdays[(int) date('w', strtotime((string) $date))],
                'turnover_gross' => round($gross, 2),
                'turnover_net' => round($net, 2),
                'pairs' => $pairs,
                'pieces' => $pieces,
                'receipts' => $receipts,
                'par_kom' => $pieces > 0 ? round($pairs / $pieces, 4) : 0,
                'upt' => $receipts > 0 ? round(($pairs + $pieces) / $receipts, 4) : 0,
                'cumulative_net' => round($cumulative, 2),
                'cumulative_achievement' => $plan > 0 ? round($cumulative / $plan, 4) : null,
                'pace_net' => $plan > 0 ? round($plan * ($dayOfMonth / $daysInMonth), 2) : null,
            ];
        }

        return [
            'worker_key' => $workerKey,
            'plan_net' => round($plan, 2),
            'days_in_month' => $daysInMonth,
            'days_with_sales' => count($days),
            'has_daily' => count($days) > 0,
            'days' => $days,
        ];
    }

    private function applyRanks(Collection $rows): Collection
    {
        $ranks = [];
        foreach ($rows->groupBy('position_group') as $list) {
            $sorted = $list->filter(fn ($r) => $r['plan_net'] > 0 && $r['achievement'] !== null)->sortByDesc('achievement')->values();
            foreach ($sorted as $i => $row) {
                $ranks[$row['worker_key'].'|'.$row['store_name']] = ['rank' => $i + 1, 'group_count' => $sorted->count()];
            }
        }

        return $rows->map(function ($row) use ($ranks) {
            $meta = $ranks[$row['worker_key'].'|'.$row['store_name']] ?? ['rank' => null, 'group_count' => 0];
            $row['rank'] = $meta['rank'];
            $row['group_count'] = $meta['group_count'];

            return $row;
        });
    }

    private function comparisonFor(array $row, Collection $all): array
    {
        $position = $all->filter(fn ($r) => $r['position_group'] === $row['position_group'] && !($r['worker_key'] === $row['worker_key'] && $r['store_name'] === $row['store_name']));
        $store = $all->filter(fn ($r) => $r['store_name'] === $row['store_name'] && $r['worker_key'] !== $row['worker_key']);

        return [
            'position' => $this->averages($position),
            'store' => $store->count() > 0 ? $this->averages($store) : null,
        ];
    }

    private function averages(Collection $rows): ?array
    {
        $n = $rows->count();
        if ($n === 0) {
            return null;
        }

        $rated = $rows->filter(fn ($r) => $r['achievement'] !== null);

        return [
            'count' => $n,
            'achievement' => $rated->count() ? round((float) $rated->avg('achievement'), 4) : 0,
            'par_kom' => round((float) $rows->avg('par_kom'), 4),
            'upt' => round((float) $rows->avg('upt'), 4),
            'avg_receipt' => round((float) $rows->avg('avg_receipt'), 2),
            'receipts' => round((float) $rows->avg('receipts'), 1),
            'turnover_net' => round((float) $rows->avg('turnover_net'), 2),
        ];
    }

    private function overview(Collection $rows): array
    {
        $n = $rows->count();
        $withPlan = $rows->filter(fn ($r) => $r['plan_net'] > 0 && $r['achievement'] !== null);
        $plan = (float) $rows->sum('plan_net');
        $net = (float) $rows->sum('turnover_net');
        $bucketDefs = [
            ['key' => 'lt70', 'label' => 'Ispod 70%', 'test' => fn (float $a) => $a < 0.70],
            ['key' => '70', 'label' => '70–90%', 'test' => fn (float $a) => $a >= 0.70 && $a < 0.90],
            ['key' => '90', 'label' => '90–100%', 'test' => fn (float $a) => $a >= 0.90 && $a < 1],
            ['key' => '100', 'label' => '100–120%', 'test' => fn (float $a) => $a >= 1 && $a < 1.20],
            ['key' => '120', 'label' => 'Preko 120%', 'test' => fn (float $a) => $a >= 1.20],
        ];
        $buckets = [];
        foreach ($bucketDefs as $def) {
            $test = $def['test'];
            $buckets[] = [
                'key' => $def['key'],
                'label' => $def['label'],
                'count' => $withPlan->filter(fn ($r) => $test((float) $r['achievement']))->count(),
            ];
        }

        $byPosition = [];
        foreach (['manager', 'deputy', 'seller'] as $group) {
            $list = $rows->where('position_group', $group)->values();
            if ($list->isEmpty()) {
                continue;
            }
            $planned = $list->filter(fn ($r) => $r['plan_net'] > 0 && $r['achievement'] !== null);
            $byPosition[] = [
                'group' => $group,
                'label' => $this->positionLabel($group),
                'count' => $list->count(),
                'plan_met' => $planned->filter(fn ($r) => $r['achievement'] >= 1)->count(),
                'avg_achievement' => $planned->count() ? round((float) $planned->avg('achievement'), 4) : 0,
                'avg_upt' => round((float) $list->avg('upt'), 4),
                'avg_par_kom' => round((float) $list->avg('par_kom'), 4),
                'avg_receipt' => round((float) $list->avg('avg_receipt'), 2),
            ];
        }

        return [
            'workers_count' => $n,
            'stores_count' => $rows->pluck('store_name')->unique()->count(),
            'plan_met' => $withPlan->filter(fn ($r) => $r['achievement'] >= 1)->count(),
            'below_plan' => $withPlan->filter(fn ($r) => $r['achievement'] < 1)->count(),
            'no_plan' => $n - $withPlan->count(),
            'avg_achievement' => $withPlan->count() ? round((float) $withPlan->avg('achievement'), 4) : 0,
            'team_achievement' => $plan > 0 ? round($net / $plan, 4) : 0,
            'unlinked' => $rows->where('linked', false)->count(),
            'totals' => [
                'turnover_gross' => round((float) $rows->sum('turnover_gross'), 2),
                'turnover_net' => round($net, 2),
                'plan_net' => round($plan, 2),
                'pairs' => (int) $rows->sum('pairs'),
                'pieces' => (int) $rows->sum('pieces'),
                'receipts' => (int) $rows->sum('receipts'),
            ],
            'buckets' => $buckets,
            'by_position' => $byPosition,
            'pay' => [
                'addon' => round((float) $rows->sum(fn ($r) => $r['pay']['category_addon'] ?? 0), 2),
                'stimulation' => round((float) $rows->sum(fn ($r) => $r['pay']['stimulation'] ?? 0), 2),
                'variable' => round((float) $rows->sum(fn ($r) => $r['pay']['variable'] ?? 0), 2),
                'categories' => [
                    'A' => $rows->filter(fn ($r) => ($r['pay']['result_category'] ?? null) === 'A')->count(),
                    'B' => $rows->filter(fn ($r) => ($r['pay']['result_category'] ?? null) === 'B')->count(),
                    'C' => $rows->filter(fn ($r) => ($r['pay']['result_category'] ?? null) === 'C')->count(),
                    'none' => $rows->filter(fn ($r) => ($r['pay']['result_category'] ?? null) === null)->count(),
                ],
            ],
        ];
    }

    private function attachPay(Collection $rows): Collection
    {
        $context = $this->payContext();

        return $rows->map(fn ($row) => $row + ['pay' => $this->payFor($row, $context)]);
    }

    private function payContext(): array
    {
        $addons = [
            'manager' => ['A' => 0.0, 'B' => 0.0, 'C' => 0.0],
            'seller' => ['A' => 0.0, 'B' => 0.0, 'C' => 0.0],
        ];
        if (\Illuminate\Support\Facades\Schema::hasTable('retail_salary_categories')) {
            foreach (DB::table('retail_salary_categories')->get() as $c) {
                $type = $c->position_type === 'manager' ? 'manager' : 'seller';
                $letter = strtoupper((string) $c->category);
                if (isset($addons[$type][$letter])) {
                    $addons[$type][$letter] = (float) $c->base_salary;
                }
            }
        }

        $profiles = [];
        $storeKps = [];
        $workerKps = [];
        if (\Illuminate\Support\Facades\Schema::hasTable('retail_payroll_rows')) {
            foreach (DB::table('retail_payroll_rows')->orderBy('year')->orderBy('month')->get() as $r) {
                $profiles[$r->worker_key] = $r;
                $personal = $this->coefficient($r->net_salary_worker_ly ?? 0, $r->turnover_worker_ly ?? 0);
                if ($personal !== null) {
                    $workerKps[] = $personal;
                }
                $store = $this->coefficient($r->net_salary_store_ly ?? 0, $r->turnover_store_ly ?? 0);
                if ($store !== null) {
                    $storeKps[RetailPayrollService::normalizeText($r->store_name)][] = $store;
                }
            }
        }

        $storeMedian = [];
        foreach ($storeKps as $name => $list) {
            $storeMedian[$name] = $this->median($list);
        }

        return [
            'addons' => $addons,
            'profiles' => $profiles,
            'store_kp' => $storeMedian,
            'company_kp' => $this->median($workerKps),
        ];
    }

    private function payFor(array $row, array $context): array
    {
        $positionType = $row['position_group'] === 'manager' ? 'manager' : 'seller';
        $achievement = $row['achievement'];
        $category = null;
        if ($achievement !== null && $row['plan_net'] > 0) {
            $category = $achievement >= 1 ? 'A' : ($achievement >= 0.9 ? 'B' : 'C');
        }
        $addon = $category ? (float) ($context['addons'][$positionType][$category] ?? 0) : 0.0;

        $profile = $context['profiles'][$row['worker_key']] ?? null;
        $kp = null;
        $kpSource = null;
        if ($profile) {
            $kp = $this->coefficient($profile->net_salary_worker_ly ?? 0, $profile->turnover_worker_ly ?? 0);
            if ($kp !== null) {
                $kpSource = 'worker';
            }
        }
        if ($kp === null) {
            $storeKp = $context['store_kp'][RetailPayrollService::normalizeText($row['store_name'])] ?? null;
            if ($storeKp) {
                $kp = $storeKp;
                $kpSource = 'store';
            }
        }
        if ($kp === null && $context['company_kp'] > 0) {
            $kp = $context['company_kp'];
            $kpSource = 'company';
        }

        $over = max(0, (float) $row['turnover_net'] - (float) $row['plan_net']);
        $planMet = $achievement !== null && $achievement >= 1;
        $stimulation = $planMet && $kp ? round($over * $kp, 2) : 0.0;
        $addon = round($addon, 2);

        $lines = [];
        $fixed = 0.0;
        $note = null;
        if ($profile) {
            $contract = round((float) ($profile->contract_salary ?? 0), 2);
            $seniority = round((float) ($profile->seniority ?? 0), 2);
            $transport = round((float) ($profile->transport_amount ?? 0), 2);
            $lines[] = ['key' => 'contract', 'label' => 'Ugovorna plata', 'amount' => $contract, 'hint' => 'Fiksni dio iz posljednjeg obračuna plata'];
            if ($seniority > 0) {
                $lines[] = ['key' => 'seniority', 'label' => 'Minuli rad', 'amount' => $seniority, 'hint' => 'Fiksni dio iz posljednjeg obračuna plata'];
            }
            if ($transport > 0) {
                $lines[] = ['key' => 'transport', 'label' => 'Prevoz', 'amount' => $transport, 'hint' => 'Fiksni dio iz posljednjeg obračuna plata'];
            }
            $fixed = $contract + $seniority + $transport;
            if ((float) ($profile->meal_allowance ?? 0) > 0) {
                $note = 'Topli obrok nije uračunat: novembarski Excel nema broj radnih dana.';
            }
        } else {
            $note = 'Ugovorna plata, minuli rad i prevoz nisu poznati. Prikazan je dio primanja koji zavisi od ovog rezultata.';
        }

        $positionName = $positionType === 'manager' ? 'Poslovođa' : 'Prodavač';
        $categoryHint = $category
            ? $positionName.' · '.$this->categoryBand($category)
            : 'Bez plana nema dodatka kategorije';
        $lines[] = [
            'key' => 'category',
            'label' => $category ? 'Dodatak kategorije '.$category : 'Dodatak kategorije',
            'amount' => $addon,
            'hint' => $categoryHint,
        ];

        $sourceLabel = match ($kpSource) {
            'worker' => 'lični koeficijent iz prethodnog obračuna',
            'store' => 'koeficijent prodavnice iz prethodnog obračuna',
            'company' => 'prosječni koeficijent firme, nema ličnog',
            default => 'koeficijent nije poznat',
        };
        $stimulationHint = !$planMet
            ? ($row['plan_net'] > 0 ? 'Plan nije ispunjen, stimulacija je 0.' : 'Nema individualnog plana, stimulacija se ne računa.')
            : $this->km($over).' KM iznad plana × '.$this->pctRatio($kp ?? 0).' · '.$sourceLabel;
        $lines[] = [
            'key' => 'stimulation',
            'label' => 'Stimulacija ispunjen plan',
            'amount' => $stimulation,
            'hint' => $stimulationHint,
        ];

        return [
            'result_category' => $category,
            'position_type' => $positionType,
            'category_addon' => $addon,
            'stimulation' => $stimulation,
            'variable' => round($addon + $stimulation, 2),
            'total' => round($fixed + $addon + $stimulation, 2),
            'kp' => $kp !== null ? round($kp, 6) : null,
            'kp_source' => $kpSource,
            'has_profile' => $profile !== null,
            'lines' => $lines,
            'note' => $note,
        ];
    }

    private function categoryBand(string $category): string
    {
        return match ($category) {
            'A' => 'plan ispunjen (100% i više)',
            'B' => 'blizu plana (90–100%)',
            default => 'ispod 90% plana',
        };
    }

    private function coefficient($net, $turnover): ?float
    {
        $net = (float) $net;
        $turnover = (float) $turnover;
        if ($net <= 0 || $turnover <= 0) {
            return null;
        }
        $kp = $net / $turnover;

        return ($kp > 0.02 && $kp < 0.4) ? $kp : null;
    }

    private function median(array $values): float
    {
        $values = array_values(array_filter($values, fn ($v) => $v !== null));
        $n = count($values);
        if ($n === 0) {
            return 0.0;
        }
        sort($values);
        $mid = intdiv($n, 2);

        return $n % 2 ? (float) $values[$mid] : ((float) $values[$mid - 1] + (float) $values[$mid]) / 2;
    }

    private function km(float $v): string
    {
        return number_format($v, 2, ',', '.');
    }

    private function pctRatio(float $ratio): string
    {
        return number_format($ratio * 100, 2, ',', '.').'%';
    }

    public function positionGroup(?string $position): string
    {
        $p = RetailPayrollService::normalizeText($position);
        if (str_contains($p, 'zamjenik') || str_contains($p, 'zamjenica')) {
            return 'deputy';
        }
        if (preg_match('/poslovod|sef|voditelj|menadzer/', $p)) {
            return 'manager';
        }

        return 'seller';
    }

    public function positionLabel(string $group): string
    {
        return match ($group) {
            'manager' => 'Poslovođa',
            'deputy' => 'Zamjenik poslovođe',
            default => 'Prodavač',
        };
    }

    /** @return array{year:int,month:int,day?:int}|null */
    private function periodFromTitle(string $title): ?array
    {
        if (preg_match('/(\d{1,2})[.\-](\d{1,2})[.\-](\d{4})/', $title, $m)) {
            $day = (int) $m[1];
            $month = (int) $m[2];
            $year = (int) $m[3];
            if ($month >= 1 && $month <= 12 && $day >= 1 && $day <= 31) {
                return ['year' => $year, 'month' => $month, 'day' => $day];
            }
        }

        $n = RetailPayrollService::normalizeText($title);
        if (!preg_match('/(19|20)\d{2}/', $title, $y)) {
            return null;
        }
        $year = (int) $y[0];
        foreach ([
            'januar' => 1, 'februar' => 2, 'mart' => 3, 'april' => 4, 'maj' => 5, 'juni' => 6, 'jun' => 6,
            'juli' => 7, 'jul' => 7, 'august' => 8, 'avgust' => 8, 'septembar' => 9, 'oktobar' => 10,
            'novembar' => 11, 'decembar' => 12,
        ] as $name => $month) {
            if (str_contains($n, $name)) {
                return ['year' => $year, 'month' => $month];
            }
        }

        return null;
    }

    private function parseSaleDate($value, ?array $sheetPeriod): ?string
    {
        if ($value !== null && $value !== '') {
            if (is_numeric($value) && (float) $value > 20000) {
                return ExcelDate::excelToDateTimeObject((float) $value)->format('Y-m-d');
            }
            $text = trim((string) $value);
            if (preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $text, $m)) {
                return $m[1].'-'.$m[2].'-'.$m[3];
            }
            if (preg_match('/(\d{1,2})[.\-\/](\d{1,2})[.\-\/](\d{2,4})/', $text, $m)) {
                $year = (int) $m[3];
                if ($year < 100) {
                    $year += 2000;
                }
                $month = (int) $m[2];
                $day = (int) $m[1];
                if ($month >= 1 && $month <= 12 && $day >= 1 && $day <= 31) {
                    return sprintf('%04d-%02d-%02d', $year, $month, $day);
                }
            }
        }

        if (!empty($sheetPeriod['day'])) {
            return sprintf('%04d-%02d-%02d', $sheetPeriod['year'], $sheetPeriod['month'], $sheetPeriod['day']);
        }

        return null;
    }

    private function mapHeader(array $header): ?array
    {
        $normalized = array_map(fn ($h) => RetailPayrollService::normalizeText((string) $h), $header);
        $map = [];
        foreach (self::COLUMNS as $field => [$aliases]) {
            foreach ($normalized as $i => $h) {
                if ($h !== '' && in_array($h, $aliases, true)) {
                    $map[$field] = $i;
                    break;
                }
            }
        }

        if (!isset($map['worker_name'], $map['store_name'], $map['turnover_net'])) {
            return null;
        }

        return $map;
    }

    /** @return array{0:int,1:string} */
    private function realDataBounds(Worksheet $sheet): array
    {
        $rows = [];
        $maxCol = 1;
        foreach ($sheet->getCellCollection()->getCoordinates() as $coordinate) {
            $value = $sheet->getCellCollection()->get($coordinate)?->getValue();
            if ($value === null || (is_string($value) && trim($value) === '')) {
                continue;
            }
            [$col, $row] = Coordinate::coordinateFromString($coordinate);
            $rows[(int) $row] = true;
            $maxCol = max($maxCol, Coordinate::columnIndexFromString($col));
        }
        if (!$rows) {
            return [0, 'A'];
        }
        $rowNumbers = array_keys($rows);
        sort($rowNumbers);
        $maxRow = $rowNumbers[0];
        foreach ($rowNumbers as $row) {
            if ($row - $maxRow > 50) {
                break;
            }
            $maxRow = $row;
        }

        return [$maxRow, Coordinate::stringFromColumnIndex(min($maxCol, 40))];
    }

    private function num($value): float
    {
        if ($value === null || $value === '') {
            return 0.0;
        }
        if (is_int($value) || is_float($value)) {
            return (float) $value;
        }
        $s = trim((string) $value);
        if ($s === '' || $s === '-') {
            return 0.0;
        }
        $s = str_replace([' ', 'KM', 'km'], '', $s);
        if (str_contains($s, ',') && str_contains($s, '.')) {
            $s = str_replace('.', '', $s);
            $s = str_replace(',', '.', $s);
        } elseif (str_contains($s, ',')) {
            $s = str_replace(',', '.', $s);
        }

        return is_numeric($s) ? (float) $s : 0.0;
    }
}
