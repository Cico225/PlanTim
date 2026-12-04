import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import {
  Award,
  Banknote,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  Footprints,
  Loader2,
  Package,
  Receipt,
  Search,
  ShoppingBag,
  Store,
  Target,
  TrendingUp,
  Upload,
  UserRound,
  Users,
  Wallet,
  Link2,
  AlertTriangle,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  retailSalesResultsService,
  type SalesDashboard,
  type SalesDays,
  type SalesOverview,
  type SalesPay,
  type SalesPeer,
  type SalesWorker,
} from '../../../services/retailSalesResultsService';
import { buildTips, comparisonFor, type SalesTip } from '../sales/coaching';
import {
  retailPayrollService,
  type PayrollUserOption,
  type PayrollWorkerLink,
} from '../../../services/retailPayrollService';

type Section = 'results' | 'upload' | 'links';

const km = (v: number) =>
  Number(v || 0).toLocaleString('bs-BA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const n0 = (v: number) => Number(v || 0).toLocaleString('bs-BA', { maximumFractionDigits: 0 });
const n1 = (v: number) =>
  Number(v || 0).toLocaleString('bs-BA', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const n2 = (v: number) =>
  Number(v || 0).toLocaleString('bs-BA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (ratio: number) =>
  `${(ratio * 100).toLocaleString('bs-BA', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

const toneOf = (ratio: number | null) => (ratio == null ? 'mid' : ratio >= 1 ? 'good' : ratio >= 0.9 ? 'mid' : 'low');

const TONE = {
  good: { text: 'text-emerald-600 dark:text-emerald-300', bar: 'bg-emerald-500', ring: 'stroke-emerald-500', soft: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-200' },
  mid: { text: 'text-amber-600 dark:text-amber-300', bar: 'bg-amber-400', ring: 'stroke-amber-400', soft: 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-100' },
  low: { text: 'text-rose-600 dark:text-rose-300', bar: 'bg-rose-500', ring: 'stroke-rose-500', soft: 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-200' },
};

const BUCKET_COLOR: Record<string, string> = {
  lt70: '#fb7185',
  '70': '#f59e0b',
  '90': '#fbbf24',
  '100': '#34d399',
  '120': '#0d9488',
};

export default function SalesResultsPanel() {
  const [data, setData] = useState<SalesDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<Section>('results');
  const [year, setYear] = useState<number | null>(null);
  const [month, setMonth] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const load = useCallback(async (y?: number, m?: number) => {
    setLoading(true);
    try {
      const res = await retailSalesResultsService.get(y && m ? { year: y, month: m } : undefined);
      setData(res);
      setYear(res.period?.year ?? null);
      setMonth(res.period?.month ?? null);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Greška pri učitavanju ostvarenih rezultata.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const isAdmin = !!data?.can_manage;
  const workers = data?.workers ?? [];
  const personal = isAdmin ? null : data?.mine?.[0] ?? null;

  const tabs: { key: Section; label: string; icon: typeof Award }[] = isAdmin
    ? [
        { key: 'results', label: 'Rezultati i obračun primanja', icon: Award },
        { key: 'upload', label: 'Uvoz Excela', icon: Upload },
        { key: 'links', label: 'Povezivanje', icon: Link2 },
      ]
    : [];

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-gray-900 dark:text-white sm:text-2xl">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 ring-1 ring-teal-100 dark:bg-teal-900/40 dark:text-teal-300 dark:ring-teal-800">
              <Award className="h-5 w-5" />
            </span>
            Rezultati i obračun primanja
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-gray-500 dark:text-gray-400">
            {isAdmin
              ? 'Prodaja i primanja u istom pregledu. Dodatak i stimulacija prate ostvarenje plana. Običan nalog vidi samo sebe.'
              : 'Vaš promet, plan i primanja koja iz tog rezultata slijede.'}
          </p>
        </div>
        {data?.period && section === 'results' && (data.periods?.length ?? 0) > 0 && (
          <select
            value={`${year}-${month}`}
            onChange={(e) => {
              const [y, m] = e.target.value.split('-').map(Number);
              setSelectedId(null);
              setYear(y);
              setMonth(m);
              load(y, m);
            }}
            className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-800 shadow-sm dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
          >
            {data.periods.map((p) => (
              <option key={`${p.year}-${p.month}`} value={`${p.year}-${p.month}`}>
                {p.label}
              </option>
            ))}
          </select>
        )}
      </div>

      {tabs.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto rounded-2xl border border-gray-200 bg-white p-1.5 dark:border-gray-700 dark:bg-gray-800">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = section === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setSection(t.key)}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${
                  active ? 'bg-teal-600 text-white shadow-sm' : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-24 text-gray-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-teal-500" /> Učitavanje rezultata...
        </div>
      ) : section === 'upload' && isAdmin ? (
        <UploadPanel
          onDone={() => {
            setSection('results');
            setSelectedId(null);
            load(year ?? undefined, month ?? undefined);
          }}
        />
      ) : section === 'links' && isAdmin ? (
        <LinksPanel />
      ) : !data?.period ? (
        <EmptyState
          admin={isAdmin}
          onUpload={() => setSection('upload')}
        />
      ) : !isAdmin ? (
        personal ? (
          <WorkerDetail worker={personal} workers={[]} periodLabel={data.period.label} year={data.period.year} month={data.period.month} />
        ) : (
          <div className="rounded-3xl border border-dashed border-gray-300 bg-white px-6 py-16 text-center dark:border-gray-600 dark:bg-gray-800">
            <UserRound className="mx-auto mb-3 h-10 w-10 text-gray-300" />
            <p className="font-semibold text-gray-900 dark:text-white">Nema rezultata na vašem nalogu</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-gray-500 dark:text-gray-400">
              Rezultati se učitavaju iz Excela za sve radnike. Vaš nalog mora biti povezan s vašim imenom da biste vidjeli samo svoje podatke.
            </p>
          </div>
        )
      ) : selectedId != null && workers.some((w) => w.id === selectedId) ? (
        <WorkerDetail
          worker={workers.find((w) => w.id === selectedId)!}
          workers={workers}
          periodLabel={data.period.label}
          year={data.period.year}
          month={data.period.month}
          onBack={() => setSelectedId(null)}
        />
      ) : (
        <AdminOverview
          overview={data.overview!}
          workers={workers}
          stores={data.stores ?? []}
          periodLabel={data.period.label}
          myWorkerKey={data.my_worker_key}
          onOpen={(id) => setSelectedId(id)}
        />
      )}
    </div>
  );
}

function EmptyState({ admin, onUpload }: { admin: boolean; onUpload: () => void }) {
  return (
    <div className="rounded-3xl border border-dashed border-teal-200 bg-gradient-to-br from-white to-teal-50/60 px-6 py-16 text-center dark:border-teal-900 dark:from-gray-800 dark:to-gray-800">
      <BarChart3 className="mx-auto mb-3 h-10 w-10 text-teal-500" />
      <p className="text-lg font-semibold text-gray-900 dark:text-white">Još nema uvezenih rezultata</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-gray-500 dark:text-gray-400">
        {admin
          ? 'Uvezite Excel „Prodaja po referentima“. Naziv lista treba biti mjesec i godina, npr. Novembar 2026.'
          : 'Rezultati će se pojaviti kada ovlaštena osoba učita mjesečni Excel i poveže vaš nalog.'}
      </p>
      {admin && (
        <button type="button" onClick={onUpload} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700">
          <Upload className="h-4 w-4" /> Uvezi Excel
        </button>
      )}
    </div>
  );
}

function AdminOverview({
  overview,
  workers,
  stores,
  periodLabel,
  myWorkerKey,
  onOpen,
}: {
  overview: SalesOverview;
  workers: SalesWorker[];
  stores: string[];
  periodLabel: string;
  myWorkerKey: string | null;
  onOpen: (id: number) => void;
}) {
  const [q, setQ] = useState('');
  const [store, setStore] = useState('');
  const [position, setPosition] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | 'below' | 'met'>('all');
  const [sort, setSort] = useState<'achievement' | 'net' | 'name' | 'upt' | 'pay'>('achievement');

  const filtered = useMemo(() => {
    const query = q.trim().toLocaleLowerCase('bs-BA');
    const list = workers.filter((w) => {
      if (store && w.store_name !== store) return false;
      if (position && w.position_group !== position) return false;
      if (planFilter === 'below' && (w.achievement == null || w.achievement >= 1)) return false;
      if (planFilter === 'met' && (w.achievement == null || w.achievement < 1)) return false;
      if (query && !`${w.worker_name} ${w.store_name} ${w.position_label}`.toLocaleLowerCase('bs-BA').includes(query)) return false;
      return true;
    });
    list.sort((a, b) => {
      if (sort === 'name') return a.worker_name.localeCompare(b.worker_name, 'bs');
      if (sort === 'net') return b.turnover_net - a.turnover_net;
      if (sort === 'upt') return a.upt - b.upt;
      if (sort === 'pay') return (a.pay?.variable ?? 0) - (b.pay?.variable ?? 0);
      if (a.achievement == null && b.achievement == null) return 0;
      if (a.achievement == null) return 1;
      if (b.achievement == null) return -1;
      return a.achievement - b.achievement;
    });
    return list;
  }, [workers, q, store, position, planFilter, sort]);

  const attention = workers.filter((w) => w.achievement != null).sort((a, b) => (a.achievement ?? 0) - (b.achievement ?? 0)).slice(0, 8);
  const weakest = [...overview.by_position].sort((a, b) => a.avg_achievement - b.avg_achievement)[0];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <SummaryCard label="Radnici" value={n0(overview.workers_count)} hint={`${overview.stores_count} prodavnica · ${periodLabel}`} icon={Users} />
        <SummaryCard label="Ispunili plan" value={n0(overview.plan_met)} hint={`${n0(overview.below_plan)} ispod plana`} icon={Target} tone={overview.plan_met >= overview.below_plan ? 'good' : 'low'} />
        <SummaryCard label="Prosjek ostvarenja" value={pct(overview.avg_achievement)} hint={`Timski neto / plan ${pct(overview.team_achievement)}`} icon={TrendingUp} tone={toneOf(overview.avg_achievement)} />
        <SummaryCard label="Neto promet" value={`${km(overview.totals.turnover_net)} KM`} hint={`Plan ${km(overview.totals.plan_net)} KM`} icon={Wallet} />
        <SummaryCard
          label="Primanja od rezultata"
          value={`${km(overview.pay?.variable ?? 0)} KM`}
          hint={`Dodatak ${km(overview.pay?.addon ?? 0)} · stimulacija ${km(overview.pay?.stimulation ?? 0)}`}
          icon={Banknote}
          tone="good"
        />
      </div>

      <div className="rounded-3xl border border-teal-100 bg-gradient-to-r from-teal-50 via-white to-amber-50 px-5 py-4 text-sm text-gray-700 shadow-sm dark:border-teal-900/40 dark:from-gray-800 dark:via-gray-800 dark:to-gray-800 dark:text-gray-200">
        <p className="flex items-start gap-2">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
          <span>
            Od {n0(overview.workers_count)} radnika, <strong>{n0(overview.below_plan)}</strong> je ispod individualnog plana
            ({pct(overview.workers_count ? overview.below_plan / overview.workers_count : 0)}).
            {weakest ? ` Najniže prosječno ostvarenje imaju ${weakest.label.toLocaleLowerCase('bs-BA')} (${pct(weakest.avg_achievement)}).` : ''}
            {overview.no_plan > 0 ? ` ${n0(overview.no_plan)} radnika nema unesen individualni plan, pa im se procenat ne računa.` : ''}
            {overview.unlinked > 0 ? ` ${n0(overview.unlinked)} radnika još nema povezan nalog, pa svoje rezultate ne vide.` : ''}
            {' '}Kategorija A ({n0(overview.pay?.categories.A ?? 0)}) je ispunjen plan, B ({n0(overview.pay?.categories.B ?? 0)}) je 90–100%, C ({n0(overview.pay?.categories.C ?? 0)}) je ispod 90%. Dodatak ide po toj kategoriji, a stimulacija je iznos iznad plana pomnožen koeficijentom plate.
          </span>
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800 lg:col-span-3">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Raspodjela ostvarenja plana</h3>
          <div className="mt-2 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview.buckets}>
                <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={0} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={28} />
                <Tooltip formatter={(v: number) => [`${v} radnika`, 'Broj']} />
                <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                  {overview.buckets.map((b) => (
                    <Cell key={b.key} fill={BUCKET_COLOR[b.key] ?? '#14b8a6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
        <section className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800 lg:col-span-2">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Prosjek po poziciji</h3>
          <div className="mt-3 space-y-3">
            {overview.by_position.map((p) => (
              <div key={p.group}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-gray-700 dark:text-gray-200">{p.label}</span>
                  <span className={`font-semibold ${TONE[toneOf(p.avg_achievement)].text}`}>{pct(p.avg_achievement)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                  <div className={`h-full rounded-full ${TONE[toneOf(p.avg_achievement)].bar}`} style={{ width: `${Math.min(100, p.avg_achievement * 100)}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-gray-400">
                  {p.plan_met}/{p.count} na planu · UPT {n2(p.avg_upt)} · PAR/KOM {n2(p.avg_par_kom)}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Najviše prostora za napredak</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {attention.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => onOpen(w.id)}
              className="flex items-center gap-3 rounded-2xl bg-gray-50 px-3 py-2 text-left hover:bg-rose-50 dark:bg-gray-900/40 dark:hover:bg-rose-950/30"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-gray-900 dark:text-white">{w.worker_name}</p>
                <p className="truncate text-[11px] text-gray-500">{w.store_name} · {w.position_label}</p>
              </div>
              <div className="w-24">
                <div className="h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                  <div className={`h-full ${TONE[toneOf(w.achievement)].bar}`} style={{ width: `${Math.min(100, (w.achievement ?? 0) * 100)}%` }} />
                </div>
              </div>
              <span className={`w-14 text-right text-sm font-bold tabular-nums ${TONE[toneOf(w.achievement)].text}`}>{pct(w.achievement ?? 0)}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-gray-100 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 p-3 dark:border-gray-700">
          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Radnik ili prodavnica"
              className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100"
            />
          </div>
          <select value={store} onChange={(e) => setStore(e.target.value)} className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100">
            <option value="">Sve prodavnice</option>
            {stores.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select value={position} onChange={(e) => setPosition(e.target.value)} className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100">
            <option value="">Sve pozicije</option>
            <option value="manager">Poslovođa</option>
            <option value="deputy">Zamjenik poslovođe</option>
            <option value="seller">Prodavač</option>
          </select>
          <select value={planFilter} onChange={(e) => setPlanFilter(e.target.value as typeof planFilter)} className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100">
            <option value="all">Svi</option>
            <option value="below">Ispod plana</option>
            <option value="met">Plan ispunjen</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100">
            <option value="achievement">Sort: % plana</option>
            <option value="pay">Sort: primanja od rezultata</option>
            <option value="upt">Sort: UPT</option>
            <option value="net">Sort: neto promet</option>
            <option value="name">Sort: ime</option>
          </select>
          {myWorkerKey && (
            <button
              type="button"
              onClick={() => {
                const mine = workers.find((w) => w.worker_key === myWorkerKey);
                if (mine) onOpen(mine.id);
              }}
              className="rounded-xl bg-teal-50 px-3 py-2 text-sm font-medium text-teal-700 dark:bg-teal-900/30 dark:text-teal-200"
            >
              Moji podaci
            </button>
          )}
        </div>
        <div className="max-h-[32rem] overflow-auto">
          <table className="min-w-full text-sm">
            <thead className="sticky top-0 bg-gray-50 text-left text-[11px] uppercase tracking-wide text-gray-500 dark:bg-gray-900 dark:text-gray-400">
              <tr>
                <th className="px-3 py-2 font-medium">Radnik</th>
                <th className="px-3 py-2 font-medium">Prodavnica</th>
                <th className="px-3 py-2 text-right font-medium">% plana</th>
                <th className="px-3 py-2 font-medium">Kategorija</th>
                <th className="px-3 py-2 text-right font-medium">Dodatak</th>
                <th className="px-3 py-2 text-right font-medium">Stimulacija</th>
                <th className="px-3 py-2 text-right font-medium">Neto</th>
                <th className="px-3 py-2 text-right font-medium">Plan</th>
                <th className="px-3 py-2 text-right font-medium">Pari</th>
                <th className="px-3 py-2 text-right font-medium">Komada</th>
                <th className="px-3 py-2 text-right font-medium">PAR/KOM</th>
                <th className="px-3 py-2 text-right font-medium">UPT</th>
                <th className="px-3 py-2 text-right font-medium">Računi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((w) => (
                <tr key={w.id} onClick={() => onOpen(w.id)} className="cursor-pointer border-t border-gray-100 hover:bg-teal-50/60 dark:border-gray-700/60 dark:hover:bg-teal-900/10">
                  <td className="px-3 py-2.5">
                    <p className="font-medium text-gray-900 dark:text-white">{w.worker_name}</p>
                    <p className="text-[11px] text-gray-400">{w.position_label}{w.linked ? '' : ' · nije povezan'}</p>
                  </td>
                  <td className="px-3 py-2.5 text-gray-600 dark:text-gray-300">{w.store_name}</td>
                  <td className={`px-3 py-2.5 text-right font-semibold tabular-nums ${w.achievement == null ? 'text-gray-400' : TONE[toneOf(w.achievement)].text}`}>{w.achievement == null ? 'nema plana' : pct(w.achievement)}</td>
                  <td className="px-3 py-2.5"><CategoryBadge category={w.pay?.result_category ?? null} /></td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{km(w.pay?.category_addon ?? 0)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{km(w.pay?.stimulation ?? 0)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-gray-800 dark:text-gray-100">{km(w.turnover_net)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-gray-500">{km(w.plan_net)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{n0(w.pairs)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{n0(w.pieces)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{n2(w.par_kom)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{n2(w.upt)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{n0(w.receipts)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && <p className="px-4 py-10 text-center text-sm text-gray-500">Nema radnika za zadate filtere.</p>}
        </div>
      </section>
    </div>
  );
}

function WorkerDetail({
  worker,
  workers,
  periodLabel,
  year,
  month,
  onBack,
}: {
  worker: SalesWorker;
  workers: SalesWorker[];
  periodLabel: string;
  year: number;
  month: number;
  onBack?: () => void;
}) {
  const [scope, setScope] = useState<'month' | 'days'>('month');
  const tips = buildTips(worker, workers);
  const compared = comparisonFor(worker, workers);
  const peers = compared.position;
  const storePeers = compared.store;
  const band = toneOf(worker.achievement);
  const gap = worker.plan_net - worker.turnover_net;
  const hasPlan = worker.plan_net > 0 && worker.achievement != null;
  const vat = Math.max(0, worker.turnover_gross - worker.turnover_net);
  const units = worker.pairs + worker.pieces;
  const pairShare = units > 0 ? (worker.pairs / units) * 100 : 0;
  const hero =
    band === 'good'
      ? 'from-emerald-600 via-teal-600 to-cyan-700'
      : band === 'mid'
        ? 'from-amber-500 via-orange-500 to-amber-600'
        : 'from-rose-600 via-rose-500 to-orange-600';

  const delta = (you: number, peer: number | undefined, digits: 0 | 2) => {
    if (peer == null) return null;
    const diff = you - peer;
    const text = digits === 0 ? n0(Math.abs(diff)) : n2(Math.abs(diff));
    return { better: diff >= 0, text: `${diff >= 0 ? '+' : '−'}${text}` };
  };

  const tiles: { label: string; value: string; hint: string; icon: typeof Award; box: string; chip: string }[] = [
    { label: 'Promet bruto', value: `${km(worker.turnover_gross)} KM`, hint: `PDV ${km(vat)} KM`, icon: Banknote, box: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200', chip: 'bg-sky-50 dark:bg-sky-950/30' },
    { label: 'Promet neto', value: `${km(worker.turnover_net)} KM`, hint: hasPlan ? `${pct(worker.achievement ?? 0)} plana` : 'nema plana', icon: Wallet, box: 'bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-200', chip: 'bg-teal-50 dark:bg-teal-950/30' },
    { label: 'Plan neto', value: `${km(worker.plan_net)} KM`, hint: !hasPlan ? 'nije unesen' : gap <= 0 ? `iznad ${km(-gap)} KM` : `nedostaje ${km(gap)} KM`, icon: Target, box: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200', chip: 'bg-indigo-50 dark:bg-indigo-950/30' },
    { label: 'Pari', value: n0(worker.pairs), hint: units ? `${n1(pairShare)}% svih komada` : 'nema komada', icon: Footprints, box: 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-200', chip: 'bg-violet-50 dark:bg-violet-950/30' },
    { label: 'Komada', value: n0(worker.pieces), hint: units ? `${n1(100 - pairShare)}% svih komada` : 'nema komada', icon: Package, box: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-200', chip: 'bg-orange-50 dark:bg-orange-950/30' },
    { label: 'PAR/KOM', value: n2(worker.par_kom), hint: peers ? `prosjek ${n2(peers.par_kom)} ${delta(worker.par_kom, peers.par_kom, 2)?.text ?? ''}` : 'pari / komada', icon: BarChart3, box: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-200', chip: 'bg-cyan-50 dark:bg-cyan-950/30' },
    { label: 'UPT', value: n2(worker.upt), hint: peers ? `prosjek ${n2(peers.upt)} ${delta(worker.upt, peers.upt, 2)?.text ?? ''}` : '(pari + komada) / računi', icon: ShoppingBag, box: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200', chip: 'bg-blue-50 dark:bg-blue-950/30' },
    { label: 'Računi', value: n0(worker.receipts), hint: `${km(worker.avg_receipt)} KM prosjek${peers ? ` · kolege ${km(peers.avg_receipt)}` : ''}`, icon: Receipt, box: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-100', chip: 'bg-amber-50 dark:bg-amber-950/30' },
  ];

  return (
    <div className="space-y-4">
      {onBack && (
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:underline dark:text-teal-300">
          <ChevronLeft className="h-4 w-4" /> Svi radnici
        </button>
      )}

      <section className="overflow-hidden rounded-3xl shadow-sm">
        <div className={`bg-gradient-to-br ${hasPlan ? hero : 'from-slate-600 to-slate-700'} text-white`}>
          <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[auto,1fr,220px] lg:items-center">
            <PlanGauge ratio={hasPlan ? worker.achievement : null} onDark />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">{periodLabel}</p>
              <h3 className="mt-0.5 truncate text-2xl font-bold">{worker.worker_name}</h3>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-1"><Store className="h-3.5 w-3.5" /> {worker.store_name}</span>
                <span className="rounded-full bg-white/15 px-2 py-1 font-medium">{worker.position || worker.position_label}</span>
                {worker.pay?.result_category && (
                  <span className="rounded-full bg-white px-2 py-1 font-bold text-teal-800">Kategorija {worker.pay.result_category}</span>
                )}
                {worker.rank != null && worker.group_count > 1 && (
                  <span className="rounded-full bg-white/15 px-2 py-1">{worker.rank}. od {worker.group_count} · {worker.position_label}</span>
                )}
                {onBack && !worker.linked && (
                  <span className="rounded-full bg-amber-200 px-2 py-1 font-medium text-amber-900">Nalog nije povezan</span>
                )}
              </div>
              <div className="mt-3 inline-flex rounded-xl bg-black/15 p-1">
                <button type="button" onClick={() => setScope('month')} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${scope === 'month' ? 'bg-white text-gray-900 shadow-sm' : 'text-white/80'}`}>
                  Sumarno mjesec
                </button>
                <button type="button" onClick={() => setScope('days')} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${scope === 'days' ? 'bg-white text-gray-900 shadow-sm' : 'text-white/80'}`}>
                  Po danima{worker.day_count > 0 ? ` (${worker.day_count})` : ''}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 lg:grid-cols-1">
              <HeroStat label="Neto" value={`${km(worker.turnover_net)} KM`} />
              <HeroStat label="Plan" value={hasPlan ? `${km(worker.plan_net)} KM` : 'nema'} />
              <HeroStat label={worker.pay?.has_profile ? 'Primanja' : 'Od rezultata'} value={worker.pay ? `${km(worker.pay.has_profile ? worker.pay.total : worker.pay.variable)} KM` : '—'} />
            </div>
          </div>
        </div>
        <div className="space-y-3 bg-white px-4 py-4 dark:bg-gray-800 sm:px-5">
          <PlanTrack net={worker.turnover_net} plan={worker.plan_net} achievement={worker.achievement} />
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
              <span className="font-medium text-gray-700 dark:text-gray-200">Struktura prodaje</span>
              <span className="inline-flex items-center gap-3">
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-violet-500" /> Pari {n0(worker.pairs)}</span>
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-orange-400" /> Komada {n0(worker.pieces)}</span>
                <span>PAR/KOM {n2(worker.par_kom)}</span>
              </span>
            </div>
            <div className="flex h-3 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
              {units > 0 && <div className="bg-violet-500" style={{ width: `${pairShare}%` }} />}
              {units > 0 && <div className="bg-orange-400" style={{ width: `${Math.max(0, 100 - pairShare)}%` }} />}
            </div>
          </div>
        </div>
      </section>

      {scope === 'days' ? (
        <DailyProgress year={year} month={month} workerKey={worker.worker_key} />
      ) : (
        <>
          <div className="grid items-start gap-4 xl:grid-cols-[1.35fr,0.9fr]">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {tiles.map((c) => {
                const Icon = c.icon;
                return (
                  <div key={c.label} className={`rounded-2xl p-3 ${c.chip}`}>
                    <div className="flex items-center gap-2">
                      <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${c.box}`}>
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{c.label}</p>
                    </div>
                    <p className="mt-2 text-lg font-bold tabular-nums leading-none text-gray-900 dark:text-white">{c.value}</p>
                    <p className="mt-1 text-[11px] leading-snug text-gray-500 dark:text-gray-400">{c.hint}</p>
                  </div>
                );
              })}
            </div>
            {worker.pay && <PayCard pay={worker.pay} />}
          </div>

          <div className="grid items-start gap-4 xl:grid-cols-2">
            {peers && <PeerCompare worker={worker} peers={peers} store={storePeers} />}
            <section className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-5">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Gdje ima prostora za napredak</h3>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Poređenje sa planom i prosjekom iste pozicije{peers ? ` (${n0(peers.count)} kolega)` : ''}.
              </p>
              <div className="mt-3 grid gap-2">
                {tips.map((tip) => (
                  <TipCard key={tip.title} tip={tip} />
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function DailyProgress({ year, month, workerKey }: { year: number; month: number; workerKey: string }) {
  const [data, setData] = useState<SalesDays | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    retailSalesResultsService
      .days(year, month, workerKey)
      .then(setData)
      .catch((e) => toast.error(e?.response?.data?.message || 'Greška pri učitavanju dnevnog napretka.'))
      .finally(() => setLoading(false));
  }, [year, month, workerKey]);

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-3xl border border-gray-100 bg-white py-16 text-gray-500 dark:border-gray-700 dark:bg-gray-800">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-teal-500" /> Učitavanje dana...
      </div>
    );
  }

  if (!data?.has_daily) {
    return (
      <div className="grid gap-3 rounded-3xl border border-amber-100 bg-amber-50 p-4 dark:border-amber-900/40 dark:bg-amber-950/20 sm:grid-cols-[auto,1fr] sm:items-center sm:p-5">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-200 text-amber-800 dark:bg-amber-800 dark:text-amber-100">
          <BarChart3 className="h-6 w-6" />
        </span>
        <div>
          <p className="font-semibold text-gray-900 dark:text-white">Nema dnevnog razreza</p>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
            Za ovaj mjesec učitan je samo zbir. Dnevni grafikon i tabela pojave se kad Excel ima kolonu Datum, ili kad je svaki dan na posebnom listu (npr. 01.11.2026).
          </p>
        </div>
      </div>
    );
  }

  const chart = data.days.map((d) => ({
    name: `${d.label.slice(0, 2)} ${d.weekday}`,
    dnevno: d.turnover_net,
    kumulativno: d.cumulative_net,
    tempo: d.pace_net ?? 0,
  }));

  return (
    <div className="space-y-4">
      <section className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-5">
        <h3 className="text-base font-semibold text-gray-900 dark:text-white">Napredak po danima</h3>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          {data.days_with_sales} dana sa prometom. Isprekidana linija je ravnomjeran hod prema planu od {km(data.plan_net)} KM.
        </p>
        <div className="mt-4 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chart}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={Math.max(0, Math.floor(chart.length / 8) - 1)} />
              <YAxis yAxisId="day" tick={{ fontSize: 11 }} width={56} />
              <YAxis yAxisId="sum" orientation="right" tick={{ fontSize: 11 }} width={64} />
              <Tooltip formatter={(value, name) => [`${km(Number(value ?? 0))} KM`, name === 'dnevno' ? 'Taj dan' : name === 'kumulativno' ? 'Zbir do tada' : 'Tempo plana']} />
              <Bar yAxisId="day" dataKey="dnevno" fill="#5eead4" radius={[6, 6, 0, 0]} />
              <Line yAxisId="sum" type="monotone" dataKey="kumulativno" stroke="#0f766e" strokeWidth={2.5} dot={false} />
              <Line yAxisId="sum" type="monotone" dataKey="tempo" stroke="#94a3b8" strokeDasharray="5 4" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </section>
      <div className="max-h-[28rem] overflow-auto rounded-3xl border border-gray-100 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
        <table className="min-w-full text-sm">
          <thead className="sticky top-0 bg-gray-50 text-left text-[11px] uppercase tracking-wide text-gray-500 dark:bg-gray-900 dark:text-gray-400">
            <tr>
              <th className="px-3 py-2 font-medium">Dan</th>
              <th className="px-3 py-2 text-right font-medium">Neto</th>
              <th className="px-3 py-2 text-right font-medium">Zbir</th>
              <th className="px-3 py-2 text-right font-medium">% plana</th>
              <th className="px-3 py-2 text-right font-medium">Pari</th>
              <th className="px-3 py-2 text-right font-medium">Komada</th>
              <th className="px-3 py-2 text-right font-medium">UPT</th>
              <th className="px-3 py-2 text-right font-medium">Računi</th>
            </tr>
          </thead>
          <tbody>
            {data.days.map((d) => (
              <tr key={d.date} className="border-t border-gray-100 dark:border-gray-700/60">
                <td className="px-3 py-2">
                  <span className="font-medium text-gray-900 dark:text-white">{d.label}</span>
                  <span className="ml-1.5 text-xs text-gray-400">{d.weekday}</span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{km(d.turnover_net)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{km(d.cumulative_net)}</td>
                <td className={`px-3 py-2 text-right font-semibold tabular-nums ${d.cumulative_achievement == null ? 'text-gray-400' : TONE[toneOf(d.cumulative_achievement)].text}`}>
                  {d.cumulative_achievement == null ? '—' : pct(d.cumulative_achievement)}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{n0(d.pairs)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{n0(d.pieces)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{n2(d.upt)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{n0(d.receipts)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/15 px-3 py-2 backdrop-blur-sm">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-white/70">{label}</p>
      <p className="mt-0.5 text-sm font-bold tabular-nums sm:text-base">{value}</p>
    </div>
  );
}

function PlanTrack({ net, plan, achievement }: { net: number; plan: number; achievement: number | null }) {
  if (!(plan > 0) || achievement == null) {
    return <p className="text-sm text-gray-500 dark:text-gray-400">Individualni plan nije unesen, pa se procenat ostvarenja ne računa.</p>;
  }
  const scale = Math.max(achievement, 1);
  const planAt = (1 / scale) * 100;
  const fillAt = (Math.max(0, achievement) / scale) * 100;
  const over = net >= plan;
  const tone = TONE[toneOf(achievement)];
  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-end justify-between gap-2">
        <p className="text-xs font-medium text-gray-700 dark:text-gray-200">Hod prema planu</p>
        <p className={`text-sm font-bold tabular-nums ${tone.text}`}>
          {over ? `Iznad plana ${km(net - plan)} KM` : `Do plana ${km(plan - net)} KM`}
        </p>
      </div>
      <div className="relative h-4 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
        <div className={`absolute inset-y-0 left-0 ${tone.bar}`} style={{ width: `${fillAt}%` }} />
        <div className="absolute inset-y-0 w-0.5 bg-gray-900/70 dark:bg-white" style={{ left: `calc(${planAt}% - 1px)` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-gray-400">
        <span>0</span>
        <span>Oznaka je plan {km(plan)} KM</span>
        <span className={`font-semibold ${tone.text}`}>{pct(achievement)}</span>
      </div>
    </div>
  );
}

function PeerCompare({ worker, peers, store }: { worker: SalesWorker; peers: SalesPeer; store: SalesPeer | null }) {
  const rows = [
    ...(worker.achievement == null
      ? []
      : [{ label: '% plana', you: worker.achievement * 100, peer: peers.achievement * 100, youLabel: pct(worker.achievement), peerLabel: pct(peers.achievement) }]),
    { label: 'PAR/KOM', you: worker.par_kom, peer: peers.par_kom, youLabel: n2(worker.par_kom), peerLabel: n2(peers.par_kom) },
    { label: 'UPT', you: worker.upt, peer: peers.upt, youLabel: n2(worker.upt), peerLabel: n2(peers.upt) },
    { label: 'Prosječan račun', you: worker.avg_receipt, peer: peers.avg_receipt, youLabel: `${km(worker.avg_receipt)} KM`, peerLabel: `${km(peers.avg_receipt)} KM` },
  ];

  return (
    <section className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-gray-900 dark:text-white">Poređenje</h3>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            {n0(peers.count)} {worker.position_label.toLocaleLowerCase('bs-BA')}
            {store ? ` · ${n0(store.count)} u ${worker.store_name}` : ''}
          </p>
        </div>
        <div className="flex gap-2 text-[11px] font-medium">
          <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-1 text-teal-700 dark:bg-teal-900/30 dark:text-teal-200"><span className="h-2 w-2 rounded-full bg-teal-500" /> Radnik</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-1 text-gray-600 dark:bg-gray-700 dark:text-gray-200"><span className="h-2 w-2 rounded-full bg-gray-400" /> Pozicija</span>
        </div>
      </div>
      <div className="mt-4 space-y-3">
        {rows.map((r) => {
          const max = Math.max(r.you, r.peer, 0.001) * 1.08;
          const better = r.you >= r.peer;
          return (
            <div key={r.label}>
              <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-gray-700 dark:text-gray-200">{r.label}</span>
                <span className={`inline-flex items-center gap-1 font-semibold ${better ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}`}>
                  {better ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                  {r.youLabel}
                  <span className="font-normal text-gray-400">prosjek {r.peerLabel}</span>
                </span>
              </div>
              <div className="space-y-1">
                <div className="h-2.5 overflow-hidden rounded-full bg-teal-50 dark:bg-teal-950/40">
                  <div className="h-full rounded-full bg-teal-500" style={{ width: `${(r.you / max) * 100}%` }} />
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700">
                  <div className="h-full rounded-full bg-gray-400" style={{ width: `${(r.peer / max) * 100}%` }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {store && worker.achievement != null && store.achievement > 0 && (
        <p className="mt-3 rounded-xl bg-indigo-50 px-3 py-2 text-xs text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-100">
          Prodavnica {worker.store_name}: prosjek ostvarenja {pct(store.achievement)}, prosječan račun {km(store.avg_receipt)} KM.
        </p>
      )}
    </section>
  );
}

function TipCard({ tip }: { tip: SalesTip }) {
  const styles = {
    gap: 'border-rose-100 bg-rose-50/70 dark:border-rose-900/40 dark:bg-rose-950/20',
    next: 'border-amber-100 bg-amber-50/70 dark:border-amber-900/40 dark:bg-amber-950/20',
    good: 'border-emerald-100 bg-emerald-50/70 dark:border-emerald-900/40 dark:bg-emerald-950/20',
  }[tip.tone];
  const Icon = tip.tone === 'good' ? CheckCircle2 : tip.tone === 'next' ? Sparkles : AlertTriangle;
  const iconColor = tip.tone === 'good' ? 'text-emerald-600' : tip.tone === 'next' ? 'text-amber-600' : 'text-rose-600';
  return (
    <article className={`rounded-2xl border p-4 ${styles}`}>
      <h4 className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
        <Icon className={`h-4 w-4 ${iconColor}`} />
        {tip.title}
      </h4>
      <p className="mt-1.5 text-sm leading-relaxed text-gray-700 dark:text-gray-300">{tip.body}</p>
    </article>
  );
}

const CATEGORY_BADGE = {
  A: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-200 dark:ring-emerald-800',
  B: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-900/30 dark:text-amber-100 dark:ring-amber-800',
  C: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-900/30 dark:text-rose-200 dark:ring-rose-800',
};

function CategoryBadge({ category }: { category: 'A' | 'B' | 'C' | null }) {
  if (!category) return <span className="text-xs text-gray-400">—</span>;
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-bold ring-1 ${CATEGORY_BADGE[category]}`}>{category}</span>;
}

function PayCard({ pay }: { pay: SalesPay }) {
  const fixed = Math.max(0, round2(pay.total - pay.variable));
  const parts = [
    ...(pay.has_profile && fixed > 0 ? [{ key: 'fixed', label: 'Fiksno', amount: fixed, color: 'bg-white/80' }] : []),
    { key: 'addon', label: 'Dodatak', amount: pay.category_addon, color: 'bg-emerald-300' },
    { key: 'stim', label: 'Stimulacija', amount: pay.stimulation, color: 'bg-cyan-300' },
  ];
  const sum = parts.reduce((a, p) => a + p.amount, 0) || 1;
  const shown = pay.has_profile ? pay.total : pay.variable;
  return (
    <section className="flex h-full flex-col overflow-hidden rounded-3xl bg-gradient-to-br from-teal-700 via-teal-800 to-emerald-900 text-white shadow-sm">
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">Obračun primanja</p>
            <p className="mt-1 text-3xl font-bold tabular-nums leading-none">{km(shown)} <span className="text-base font-semibold">KM</span></p>
            <p className="mt-1.5 text-xs text-white/75">{pay.has_profile ? 'Ugovor, dodatak i stimulacija' : 'Samo dio koji zavisi od rezultata'}</p>
          </div>
          <div className="rounded-2xl bg-white px-3 py-2 text-center text-teal-900">
            <p className="text-[10px] font-semibold uppercase tracking-wide">Kategorija</p>
            <p className="text-2xl font-black leading-none">{pay.result_category ?? '—'}</p>
          </div>
        </div>
        <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-white/15">
          {parts.filter((p) => p.amount > 0).map((p) => (
            <div key={p.key} className={p.color} style={{ width: `${(p.amount / sum) * 100}%` }} />
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-white/85">
          {parts.map((p) => (
            <span key={p.key} className="inline-flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${p.color}`} />
              {p.label} {km(p.amount)}
            </span>
          ))}
        </div>
      </div>
      <ul className="divide-y divide-white/10 bg-black/15">
        {pay.lines.map((line) => (
          <li key={line.key} className="px-4 py-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm font-medium">{line.label}</p>
              <p className="shrink-0 text-sm font-bold tabular-nums">{km(line.amount)}</p>
            </div>
            {line.hint && <p className="mt-0.5 text-[11px] leading-snug text-white/70">{line.hint}</p>}
          </li>
        ))}
      </ul>
      <div className="mt-auto flex items-center justify-between bg-black/25 px-4 py-2.5">
        <span className="text-xs font-medium text-emerald-100">Od ovog rezultata</span>
        <span className="text-sm font-bold tabular-nums">{km(pay.variable)} KM</span>
      </div>
      {pay.note && <p className="bg-amber-400/15 px-4 py-2.5 text-[11px] leading-relaxed text-amber-50">{pay.note}</p>}
    </section>
  );
}

function round2(v: number) {
  return Math.round(v * 100) / 100;
}

function PlanGauge({ ratio, onDark = false }: { ratio: number | null; onDark?: boolean }) {
  const tone = TONE[toneOf(ratio)];
  const r = 52;
  const c = 2 * Math.PI * r;
  const fill = ratio == null ? 0 : Math.max(0, Math.min(ratio, 1));
  return (
    <div className="relative mx-auto h-32 w-32 shrink-0">
      <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
        <circle cx="70" cy="70" r={r} fill="none" className={onDark ? 'stroke-white/25' : 'stroke-gray-100 dark:stroke-gray-700'} strokeWidth="12" />
        <circle
          cx="70"
          cy="70"
          r={r}
          fill="none"
          className={onDark ? 'stroke-white' : tone.ring}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${fill * c} ${c}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-2xl font-bold tabular-nums ${onDark ? 'text-white' : tone.text}`}>{ratio == null ? '—' : `${n1(ratio * 100)}%`}</span>
        <span className={`text-[10px] font-medium uppercase tracking-wide ${onDark ? 'text-white/70' : 'text-gray-400'}`}>plana</span>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  icon: typeof Users;
  tone?: 'good' | 'mid' | 'low';
}) {
  return (
    <div className="rounded-3xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800">
      <div className="flex items-center gap-2 text-gray-500">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-900/30 dark:text-teal-300">
          <Icon className="h-4 w-4" />
        </span>
        <p className="text-xs font-medium">{label}</p>
      </div>
      <p className={`mt-3 text-xl font-bold tabular-nums ${tone ? TONE[tone].text : 'text-gray-900 dark:text-white'}`}>{value}</p>
      <p className="mt-0.5 text-[11px] text-gray-400">{hint}</p>
    </div>
  );
}

function UploadPanel({ onDone }: { onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const res = await retailSalesResultsService.upload(file);
      toast.success(res.message);
      if (res.unlinked > 0) {
        toast(`Povežite ${res.unlinked} radnika da bi vidjeli svoje rezultate.`, { icon: '🔗' });
      }
      onDone();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Uvoz nije uspio.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl rounded-3xl border border-gray-100 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Uvoz prodaje po referentima</h3>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        Za mjesečni zbir naziv lista je npr. Novembar 2026. Za napredak po danima dodajte kolonu Datum, ili stavite svaki dan na poseban list (01.11.2026). Dnevni uvoz ne briše zbir, a zbir ne briše dane.
      </p>
      <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-teal-300 bg-teal-50/40 px-4 py-10 text-center dark:border-teal-800 dark:bg-teal-950/20">
        <Upload className="mb-2 h-6 w-6 text-teal-600" />
        <span className="text-sm font-medium text-gray-800 dark:text-gray-100">{file ? file.name : 'Odaberite .xlsx fajl'}</span>
        <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>
      <button
        type="button"
        disabled={!file || busy}
        onClick={submit}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
        Uvezi i zamijeni mjesec
      </button>
    </div>
  );
}

function LinksPanel() {
  const [links, setLinks] = useState<PayrollWorkerLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [onlyUnlinked, setOnlyUnlinked] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    retailPayrollService
      .getWorkerLinks()
      .then((r) => setLinks(r.data))
      .catch((e) => toast.error(e?.response?.data?.message || 'Greška pri učitavanju radnika.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  const save = async (link: PayrollWorkerLink, user: PayrollUserOption | null) => {
    try {
      await retailPayrollService.updateWorkerLink(link.id, user?.id ?? null);
      setLinks((ls) => ls.map((l) => (l.id === link.id ? { ...l, user_id: user?.id ?? null, user_name: user?.name ?? null, user_email: user?.email ?? null } : l)));
      toast.success(user ? `${link.worker_name} je povezan.` : 'Veza je uklonjena.');
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Spremanje nije uspjelo.');
    }
  };

  const filtered = links.filter((l) => {
    if (onlyUnlinked && l.user_id) return false;
    const query = search.trim().toLocaleLowerCase('bs-BA');
    return !query || l.worker_name.toLocaleLowerCase('bs-BA').includes(query) || (l.user_name ?? '').toLocaleLowerCase('bs-BA').includes(query) || l.stores.toLocaleLowerCase('bs-BA').includes(query);
  });
  const unlinked = links.filter((l) => !l.user_id).length;

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-sky-100 bg-sky-50 px-4 py-3 text-sm text-sky-900 dark:border-sky-900/40 dark:bg-sky-950/30 dark:text-sky-100">
        Radnik vidi samo red koji je povezan s njegovim nalogom. Ime iz Excela se samo poveže ako se tačno poklapa s korisnikom. Administrator vidi sve.
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Pretraga" className="w-64 rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100" />
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-200">
          <input type="checkbox" checked={onlyUnlinked} onChange={(e) => setOnlyUnlinked(e.target.checked)} className="rounded border-gray-300 text-teal-600" />
          Samo nepovezani ({unlinked})
        </label>
        <span className="text-sm text-gray-400">Povezano {links.length - unlinked} od {links.length}</span>
      </div>
      <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white dark:border-gray-700 dark:bg-gray-800">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-gray-500"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Učitavanje...</div>
        ) : (
          <ul className="max-h-[36rem] divide-y divide-gray-100 overflow-auto dark:divide-gray-700">
            {filtered.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-[200px] flex-1">
                  <p className="font-medium text-gray-900 dark:text-white">{l.worker_name}</p>
                  <p className="text-xs text-gray-500">{l.stores || '—'}</p>
                </div>
                <LinkEditor link={l} onSelect={(u) => save(l, u)} />
              </li>
            ))}
            {filtered.length === 0 && <li className="px-4 py-10 text-center text-sm text-gray-500">Nema radnika za prikaz.</li>}
          </ul>
        )}
      </div>
    </div>
  );
}

function LinkEditor({ link, onSelect }: { link: PayrollWorkerLink; onSelect: (u: PayrollUserOption | null) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [options, setOptions] = useState<PayrollUserOption[]>([]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      retailPayrollService.searchUsers(query).then((r) => setOptions(r.data)).catch(() => setOptions([]));
    }, 250);
    return () => clearTimeout(t);
  }, [open, query]);

  return (
    <div className="relative flex items-center gap-2">
      {link.user_id ? (
        <span className="text-sm text-emerald-700 dark:text-emerald-300">{link.user_name}</span>
      ) : (
        <span className="text-sm text-amber-600">Nije povezan</span>
      )}
      <button
        type="button"
        onClick={() => {
          setQuery(link.worker_name.split(' ')[0] ?? '');
          setOpen((v) => !v);
        }}
        className="rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-700 dark:border-gray-600 dark:text-gray-200"
      >
        {link.user_id ? 'Promijeni' : 'Poveži'}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-20 mt-1 w-72 rounded-xl border border-gray-200 bg-white p-2 shadow-xl dark:border-gray-700 dark:bg-gray-800">
          <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ime ili email" className="w-full rounded-lg border border-gray-200 px-2 py-1.5 text-sm dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100" />
          <div className="mt-1 max-h-48 overflow-auto">
            {options.map((o) => (
              <button key={o.id} type="button" onClick={() => { setOpen(false); onSelect(o); }} className="block w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-teal-50 dark:hover:bg-teal-900/30">
                <span className="font-medium text-gray-900 dark:text-white">{o.name}</span>
                <span className="block text-xs text-gray-400">{o.email}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
