import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { GitCompare, Lock, Search, Sparkles, UserRound, Users } from 'lucide-react';
import SchemeEditor from './SchemeEditor';
import { orgSchemeService } from './orgSchemeService';
import { executionLabel, frequencyLabel, type OrgProfile } from './types';

type TabId = 'own' | 'all' | 'compare' | 'ideal';

const TABS: { id: TabId; label: string; icon: typeof UserRound }[] = [
  { id: 'own', label: 'Moja šema', icon: UserRound },
  { id: 'all', label: 'Svi radnici', icon: Users },
  { id: 'compare', label: 'Poređenje', icon: GitCompare },
  { id: 'ideal', label: 'Idealna šema', icon: Sparkles },
];

export default function OrgSchemePage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabId>('own');
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [leftId, setLeftId] = useState('');
  const [rightId, setRightId] = useState('');
  const [comparePair, setComparePair] = useState<{ left: number; right: number } | null>(null);

  const meQuery = useQuery({
    queryKey: ['org-scheme', 'me'],
    queryFn: () => orgSchemeService.me(),
  });
  const departmentsQuery = useQuery({
    queryKey: ['org-scheme', 'departments'],
    queryFn: () => orgSchemeService.departments(),
  });

  const canReview = Boolean(meQuery.data?.can_review);

  const reviewQuery = useQuery({
    queryKey: ['org-scheme', 'review'],
    queryFn: () => orgSchemeService.review(),
    enabled: canReview && (tab === 'all' || tab === 'compare' || selectedUserId !== null),
  });
  const peopleQuery = useQuery({
    queryKey: ['org-scheme', 'people'],
    queryFn: () => orgSchemeService.people(),
    enabled: canReview && (tab === 'compare' || selectedUserId !== null),
  });
  const workerQuery = useQuery({
    queryKey: ['org-scheme', 'worker', selectedUserId],
    queryFn: () => orgSchemeService.worker(selectedUserId as number),
    enabled: canReview && selectedUserId !== null,
  });
  const idealQuery = useQuery({
    queryKey: ['org-scheme', 'ideal'],
    queryFn: () => orgSchemeService.ideal(),
    enabled: canReview && tab === 'ideal',
  });
  const compareQuery = useQuery({
    queryKey: ['org-scheme', 'compare', comparePair?.left, comparePair?.right],
    queryFn: () => orgSchemeService.compare(comparePair!.left, comparePair!.right),
    enabled: canReview && comparePair !== null,
  });

  const workers = reviewQuery.data?.data ?? [];
  const people = peopleQuery.data?.data ?? [];
  const filteredWorkers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('bs');
    if (!query) return workers;
    return workers.filter((worker) =>
      `${worker.user_name ?? ''} ${worker.department_name ?? ''} ${worker.job_title ?? ''}`
        .toLocaleLowerCase('bs')
        .includes(query)
    );
  }, [search, workers]);

  function refreshOwn() {
    queryClient.invalidateQueries({ queryKey: ['org-scheme', 'me'] });
    queryClient.invalidateQueries({ queryKey: ['org-scheme', 'review'] });
  }

  function refreshWorker() {
    queryClient.invalidateQueries({ queryKey: ['org-scheme', 'worker', selectedUserId] });
    queryClient.invalidateQueries({ queryKey: ['org-scheme', 'review'] });
    queryClient.invalidateQueries({ queryKey: ['org-scheme', 'ideal'] });
    if (comparePair) {
      queryClient.invalidateQueries({ queryKey: ['org-scheme', 'compare'] });
    }
  }

  const profile = meQuery.data?.data;
  const departments = departmentsQuery.data?.data ?? [];
  const moveWorkers = people.map((person) => ({ user_id: person.id, user_name: person.name }));

  return (
    <div className="relative space-y-6">
      <div className="pointer-events-none absolute -left-10 -top-8 h-40 w-40 rounded-full bg-indigo-400/20 blur-3xl" />
      <div className="pointer-events-none absolute right-0 top-10 h-32 w-32 rounded-full bg-sky-400/20 blur-3xl" />

      <header className="relative overflow-hidden rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-600 via-indigo-500 to-sky-500 p-6 text-white shadow-lg">
        <motion.div
          className="absolute -right-6 -top-8 h-28 w-28 rounded-full bg-white/15"
          animate={{ scale: [1, 1.15, 1], y: [0, 6, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
        />
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-100">Planika</p>
        <h1 className="mt-1 text-3xl font-bold">Organizaciona šema</h1>
        <p className="mt-2 max-w-2xl text-sm text-indigo-50">
          Izaberite odjel, upišite radno mjesto i složite poslove sa fazama. Svaki posao može biti elektronski, papirni ili kombinovani.
        </p>
      </header>

      {canReview && (
        <div className="flex flex-wrap gap-2">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setSelectedUserId(null);
                }}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                    : 'bg-white text-gray-700 ring-1 ring-gray-200 dark:bg-dark-800 dark:text-gray-200 dark:ring-dark-600'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {meQuery.isLoading && <p className="text-sm text-gray-500">Učitavanje šeme…</p>}
      {meQuery.isError && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-200">
          Šema se nije mogla učitati. Provjerite da li imate pristup modulu.
        </p>
      )}

      {tab === 'own' && profile && (
        <SchemeEditor
          key={profile.user_id ?? 'own'}
          profile={profile}
          departments={departments}
          mode="own"
          onRefresh={refreshOwn}
        />
      )}

      {tab === 'all' && canReview && (
        <section className="space-y-4">
          {selectedUserId === null ? (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Pretraga radnika, odjela ili radnog mjesta"
                  className="w-full rounded-2xl border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm dark:border-dark-600 dark:bg-dark-800 dark:text-white"
                />
              </div>
              {reviewQuery.isLoading && <p className="text-sm text-gray-500">Učitavanje radnika…</p>}
              {!reviewQuery.isLoading && filteredWorkers.length === 0 && (
                <p className="rounded-2xl border border-dashed border-gray-200 px-4 py-8 text-center text-sm text-gray-500 dark:border-dark-600">
                  Niko još nije sačuvao šemu. Radnik se pojavljuje ovdje kad izabere odjel i radno mjesto.
                </p>
              )}
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filteredWorkers.map((worker, index) => (
                  <motion.button
                    key={worker.id}
                    type="button"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(index, 8) * 0.03 }}
                    onClick={() => setSelectedUserId(worker.user_id)}
                    className="rounded-3xl border border-gray-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 dark:border-dark-700 dark:bg-dark-800"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-gray-900 dark:text-white">{worker.user_name || 'Bez imena'}</p>
                      {Boolean(worker.is_locked) && <Lock className="h-4 w-4 text-amber-600" />}
                    </div>
                    <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{worker.job_title || 'Radno mjesto nije upisano'}</p>
                    <p className="text-xs text-gray-500">{worker.department_name || 'Odjel nije izabran'}</p>
                    <p className="mt-3 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                      {worker.jobs_count} poslova
                      {worker.unlock_requested_at ? ' · traži otključavanje' : ''}
                    </p>
                  </motion.button>
                ))}
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <button type="button" onClick={() => setSelectedUserId(null)} className="text-sm font-medium text-indigo-700 dark:text-indigo-300">
                ← Svi radnici
              </button>
              {workerQuery.isLoading && <p className="text-sm text-gray-500">Učitavanje šeme radnika…</p>}
              {workerQuery.data?.data && (
                <SchemeEditor
                  key={workerQuery.data.data.user_id ?? selectedUserId}
                  profile={workerQuery.data.data}
                  departments={departments}
                  mode="review"
                  workers={moveWorkers}
                  onRefresh={refreshWorker}
                />
              )}
            </div>
          )}
        </section>
      )}

      {tab === 'compare' && canReview && (
        <section className="space-y-4">
          <div className="grid gap-3 rounded-3xl border border-gray-200 bg-white p-4 dark:border-dark-700 dark:bg-dark-800 md:grid-cols-[1fr_1fr_auto] md:items-end">
            <PersonSelect label="Prvi radnik" value={leftId} people={people} onChange={setLeftId} />
            <PersonSelect label="Drugi radnik" value={rightId} people={people} onChange={setRightId} />
            <button
              type="button"
              disabled={!leftId || !rightId || leftId === rightId}
              onClick={() => setComparePair({ left: Number(leftId), right: Number(rightId) })}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
            >
              Uporedi
            </button>
          </div>
          {compareQuery.isLoading && <p className="text-sm text-gray-500">Poređenje…</p>}
          {compareQuery.data && <CompareColumns left={compareQuery.data.left} right={compareQuery.data.right} />}
        </section>
      )}

      {tab === 'ideal' && canReview && (
        <section>
          {idealQuery.isLoading && <p className="text-sm text-gray-500">Učitavanje idealne šeme…</p>}
          {idealQuery.data?.data && (
            <SchemeEditor
              profile={idealQuery.data.data}
              departments={departments}
              mode="ideal"
              onRefresh={() => queryClient.invalidateQueries({ queryKey: ['org-scheme', 'ideal'] })}
            />
          )}
        </section>
      )}
    </div>
  );
}

function PersonSelect({
  label,
  value,
  people,
  onChange,
}: {
  label: string;
  value: string;
  people: { id: number; name: string | null }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-gray-600 dark:text-gray-300">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 dark:border-dark-600 dark:bg-dark-900 dark:text-white"
      >
        <option value="">Izaberite</option>
        {people.map((person) => (
          <option key={person.id} value={person.id}>
            {person.name || `Korisnik #${person.id}`}
          </option>
        ))}
      </select>
    </label>
  );
}

function CompareColumns({ left, right }: { left: OrgProfile; right: OrgProfile }) {
  const rightTitles = new Set(right.jobs.map((job) => job.title.trim().toLocaleLowerCase('bs')));
  const leftTitles = new Set(left.jobs.map((job) => job.title.trim().toLocaleLowerCase('bs')));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <CompareColumn profile={left} shared={rightTitles} />
      <CompareColumn profile={right} shared={leftTitles} />
    </div>
  );
}

function CompareColumn({ profile, shared }: { profile: OrgProfile; shared: Set<string> }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-3xl border border-gray-200 bg-white p-4 dark:border-dark-700 dark:bg-dark-800"
    >
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{profile.user_name || 'Radnik'}</h2>
      <p className="text-sm text-gray-500">
        {profile.department_name || 'Bez odjela'} · {profile.job_title || 'Bez radnog mjesta'}
      </p>
      <div className="mt-4 space-y-3">
        {profile.jobs.length === 0 && <p className="text-sm text-gray-500">Nema unesenih poslova.</p>}
        {profile.jobs.map((job) => {
          const same = shared.has(job.title.trim().toLocaleLowerCase('bs'));
          return (
            <article
              key={job.id}
              className={`rounded-2xl border p-3 ${same ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30' : 'border-gray-200 dark:border-dark-600'}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-medium text-gray-900 dark:text-white">{job.title}</h3>
                {same && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold uppercase text-white">Isto ime</span>}
              </div>
              <p className="mt-1 text-xs text-gray-500">
                {executionLabel(job.execution_mode)} · {frequencyLabel(job.frequency)}
              </p>
              <ul className="mt-2 space-y-1 text-sm text-gray-700 dark:text-gray-200">
                {job.activities.map((activity) => (
                  <li key={activity.id}>
                    {activity.title}
                    <span className="text-xs text-gray-500"> · {frequencyLabel(activity.frequency)}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
    </motion.div>
  );
}
