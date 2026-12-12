import { useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  BookOpen,
  ClipboardList,
  FileText,
  Layers,
  Lock,
  Monitor,
  Pencil,
  Plus,
  Printer,
  Trash2,
  Unlock,
} from 'lucide-react';
import OrgSchemeGuide from './OrgSchemeGuide';
import { orgSchemeService } from './orgSchemeService';
import {
  EXECUTION_MODES,
  FREQUENCIES,
  executionLabel,
  frequencyLabel,
  type ActivityInput,
  type ExecutionMode,
  type Frequency,
  type JobInput,
  type OrgDepartment,
  type OrgJob,
  type OrgProfile,
} from './types';

interface SchemeEditorProps {
  profile: OrgProfile;
  departments: OrgDepartment[];
  mode: 'own' | 'review' | 'ideal';
  workers?: { user_id: number; user_name: string | null }[];
  onRefresh: () => void;
}

const emptyJob = {
  title: '',
  description: '',
  execution_mode: 'electronic' as ExecutionMode,
  frequency: 'daily' as Frequency,
};

const emptyActivity = (frequency: Frequency): ActivityInput => ({
  title: '',
  description: '',
  frequency,
});

export default function SchemeEditor({
  profile,
  departments,
  mode,
  workers = [],
  onRefresh,
}: SchemeEditorProps) {
  const editable = mode === 'ideal' || mode === 'review' || !profile.is_locked;
  const identityReady = mode === 'ideal' || Boolean(profile.department_id && profile.job_title);
  const [view, setView] = useState<'entry' | 'preview' | 'guide'>('guide');
  const [departmentId, setDepartmentId] = useState<number | ''>(profile.department_id ?? '');
  const [jobTitle, setJobTitle] = useState(profile.job_title ?? '');
  const [busy, setBusy] = useState(false);
  const [showJobForm, setShowJobForm] = useState(false);
  const [jobDraft, setJobDraft] = useState(emptyJob);
  const [editingJobId, setEditingJobId] = useState<number | null>(null);
  const [activityDrafts, setActivityDrafts] = useState<Record<number, ActivityInput>>({});
  const [editingActivityId, setEditingActivityId] = useState<number | null>(null);
  const [unlockNote, setUnlockNote] = useState('');
  const [moveTargets, setMoveTargets] = useState<Record<number, string>>({});

  const activityCount = useMemo(
    () => profile.jobs.reduce((sum, job) => sum + job.activities.length, 0),
    [profile.jobs]
  );

  async function run(work: () => Promise<unknown>, success: string) {
    setBusy(true);
    try {
      await work();
      toast.success(success);
      onRefresh();
      return true;
    } catch {
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveIdentity() {
    if (!departmentId) {
      toast.error('Izaberite odjel.');
      return;
    }
    if (!jobTitle.trim()) {
      toast.error('Upišite radno mjesto.');
      return;
    }
    const body = { department_id: Number(departmentId), job_title: jobTitle.trim() };
    await run(async () => {
      if (mode === 'review' && profile.user_id) await orgSchemeService.saveWorker(profile.user_id, body);
      else await orgSchemeService.saveMe(body);
    }, 'Odjel i radno mjesto su sačuvani.');
  }

  async function submitJob() {
    if (!jobDraft.title.trim()) {
      toast.error('Upišite naziv posla.');
      return;
    }
    const body: JobInput = {
      title: jobDraft.title.trim(),
      description: jobDraft.description,
      execution_mode: jobDraft.execution_mode,
      frequency: jobDraft.frequency,
    };
    if (mode === 'review' && profile.user_id) body.user_id = profile.user_id;
    const saved = await run(async () => {
      if (editingJobId) await orgSchemeService.updateJob(editingJobId, body);
      else if (mode === 'ideal') await orgSchemeService.createIdealJob(body);
      else await orgSchemeService.createJob(body);
    }, editingJobId ? 'Posao je izmijenjen.' : 'Posao je dodat.');
    if (!saved) return;
    setJobDraft(emptyJob);
    setEditingJobId(null);
    setShowJobForm(false);
  }

  function beginEditJob(job: OrgJob) {
    setView('entry');
    setEditingJobId(job.id);
    setShowJobForm(true);
    setJobDraft({
      title: job.title,
      description: job.description ?? '',
      execution_mode: job.execution_mode,
      frequency: job.frequency,
    });
  }

  return (
    <div className="space-y-5">
      {mode === 'own' && profile.is_locked && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Šema je zaključana. Izmjene su moguće kad administrator odobri otključavanje.</p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <ViewCard
          active={view === 'guide'}
          icon={BookOpen}
          title="Uputstvo"
          text="Grafički koraci za popunjavanje"
          onClick={() => setView('guide')}
        />
        <ViewCard
          active={view === 'entry'}
          icon={Layers}
          title="Unos poslova"
          text="Odjel, radno mjesto, opis posla i faze"
          onClick={() => setView('entry')}
        />
        <ViewCard
          active={view === 'preview'}
          icon={ClipboardList}
          title="Pregled poslova"
          text="Pregledajte šemu prije zaključavanja"
          onClick={() => setView('preview')}
        />
      </div>

      {view === 'guide' && <OrgSchemeGuide />}

      {view === 'entry' && (
        <div className="space-y-4">
          {mode !== 'ideal' && (
            <section className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-dark-700 dark:bg-dark-800">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">Odjel i radno mjesto</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="text-sm text-gray-600 dark:text-gray-300">
                  Odjel
                  <select
                    value={departmentId}
                    disabled={!editable}
                    onChange={(event) => setDepartmentId(event.target.value ? Number(event.target.value) : '')}
                    className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-gray-900 dark:border-dark-600 dark:bg-dark-900 dark:text-white"
                  >
                    <option value="">Izaberite odjel</option>
                    {departments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm text-gray-600 dark:text-gray-300">
                  Radno mjesto
                  <input
                    value={jobTitle}
                    disabled={!editable}
                    onChange={(event) => setJobTitle(event.target.value)}
                    placeholder="Npr. Referent nabave"
                    className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-gray-900 dark:border-dark-600 dark:bg-dark-900 dark:text-white"
                  />
                </label>
              </div>
              {editable && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={saveIdentity}
                  className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
                >
                  Sačuvaj
                </button>
              )}
            </section>
          )}

          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                {mode === 'ideal' ? 'Idealna šema' : 'Poslovi'}
              </h2>
              <p className="text-sm text-gray-500">{profile.jobs.length} poslova · {activityCount} faza</p>
            </div>
            {editable && (
              <button
                type="button"
                disabled={!identityReady}
                onClick={() => {
                  setShowJobForm(true);
                  setEditingJobId(null);
                  setJobDraft(emptyJob);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
                Novi posao
              </button>
            )}
          </div>

          <AnimatePresence>
            {showJobForm && editable && (
              <motion.section
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="rounded-3xl border border-indigo-200 bg-gradient-to-br from-white to-indigo-50 p-5 dark:border-indigo-900 dark:from-dark-800 dark:to-indigo-950/40"
              >
                <h3 className="font-semibold text-gray-900 dark:text-white">{editingJobId ? 'Izmjena posla' : 'Novi posao'}</h3>
                <div className="mt-3 space-y-3">
                  <input
                    value={jobDraft.title}
                    onChange={(event) => setJobDraft({ ...jobDraft, title: event.target.value })}
                    placeholder="Naziv posla"
                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm dark:border-dark-600 dark:bg-dark-900 dark:text-white"
                  />
                  <textarea
                    value={jobDraft.description}
                    onChange={(event) => setJobDraft({ ...jobDraft, description: event.target.value })}
                    placeholder="Opis posla"
                    rows={3}
                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm dark:border-dark-600 dark:bg-dark-900 dark:text-white"
                  />
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Način obavljanja</p>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {EXECUTION_MODES.map((item) => {
                        const Icon = item.id === 'electronic' ? Monitor : item.id === 'paper' ? FileText : Layers;
                        const selected = jobDraft.execution_mode === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setJobDraft({ ...jobDraft, execution_mode: item.id })}
                            className={`rounded-2xl border px-3 py-3 text-left ${selected ? 'border-indigo-500 bg-indigo-600 text-white' : 'border-gray-200 bg-white dark:border-dark-600 dark:bg-dark-900 dark:text-gray-100'}`}
                          >
                            <Icon className="h-4 w-4" />
                            <span className="mt-2 block text-sm font-medium">{item.label}</span>
                            <span className={`block text-xs ${selected ? 'text-indigo-100' : 'text-gray-500'}`}>{item.hint}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <FrequencyPicker value={jobDraft.frequency} onChange={(frequency) => setJobDraft({ ...jobDraft, frequency })} />
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  <button type="button" onClick={() => { setShowJobForm(false); setEditingJobId(null); }} className="rounded-xl px-3 py-2 text-sm text-gray-600 dark:text-gray-300">
                    Odustani
                  </button>
                  <button type="button" disabled={busy} onClick={submitJob} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
                    Sačuvaj posao
                  </button>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {!identityReady && (
            <p className="rounded-2xl bg-gray-50 px-4 py-3 text-sm text-gray-600 dark:bg-dark-800 dark:text-gray-300">
              Prvo sačuvajte odjel i radno mjesto, pa dodajte poslove.
            </p>
          )}

          {profile.jobs.length === 0 && identityReady && (
            <div className="rounded-3xl border border-dashed border-indigo-200 bg-indigo-50/40 px-4 py-10 text-center dark:border-indigo-900 dark:bg-indigo-950/20">
              <p className="font-medium text-indigo-950 dark:text-indigo-100">Još nema poslova</p>
              <p className="mt-1 text-sm text-indigo-800/80 dark:text-indigo-200/80">Dodajte posao, opišite ga i složite faze ispod njega.</p>
            </div>
          )}

          <div className="space-y-4">
            {profile.jobs.map((job, index) => (
              <motion.article
                key={job.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(index, 6) * 0.04 }}
                className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm dark:border-dark-700 dark:bg-dark-800"
              >
                <div className="flex items-start justify-between gap-3 p-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{job.title}</h3>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${tone(job.execution_mode)}`}>
                        {executionLabel(job.execution_mode)}
                      </span>
                      <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-700 dark:bg-dark-700 dark:text-gray-200">
                        {frequencyLabel(job.frequency)}
                      </span>
                    </div>
                    {job.description && (
                      <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-300">{job.description}</p>
                    )}
                  </div>
                  {editable && (
                    <div className="flex shrink-0">
                      <IconButton label="Izmijeni posao" onClick={() => beginEditJob(job)}>
                        <Pencil className="h-4 w-4" />
                      </IconButton>
                      <IconButton
                        label="Obriši posao"
                        onClick={() => {
                          if (window.confirm('Obrisati ovaj posao i sve njegove faze?')) {
                            run(() => orgSchemeService.deleteJob(job.id), 'Posao je obrisan.');
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </IconButton>
                    </div>
                  )}
                </div>

                <div className="border-t border-gray-100 px-5 py-4 dark:border-dark-700">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Faze i aktivnosti</p>
                  <ol className="relative mt-3 space-y-4 border-l-2 border-indigo-200 pl-5 dark:border-indigo-900">
                    {job.activities.length === 0 && (
                      <li className="text-sm text-gray-500">Nema faza. Dodajte prvu ispod.</li>
                    )}
                    {job.activities.map((activity, activityIndex) => (
                      <li key={activity.id} className="relative">
                        <span className="absolute -left-[1.65rem] top-1 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-semibold text-white">
                          {activityIndex + 1}
                        </span>
                        {editingActivityId === activity.id && editable ? (
                          <ActivityForm
                            value={{ title: activity.title, description: activity.description ?? '', frequency: activity.frequency }}
                            busy={busy}
                            onCancel={() => setEditingActivityId(null)}
                            onSubmit={(value) =>
                              run(async () => {
                                await orgSchemeService.updateActivity(activity.id, value);
                                setEditingActivityId(null);
                              }, 'Faza je izmijenjena.')
                            }
                          />
                        ) : (
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="font-medium text-gray-900 dark:text-white">{activity.title}</p>
                              <p className="text-xs text-indigo-700 dark:text-indigo-300">{frequencyLabel(activity.frequency)}</p>
                              {activity.description && (
                                <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{activity.description}</p>
                              )}
                            </div>
                            {editable && (
                              <div className="flex shrink-0">
                                <IconButton label="Izmijeni fazu" onClick={() => setEditingActivityId(activity.id)}>
                                  <Pencil className="h-4 w-4" />
                                </IconButton>
                                <IconButton
                                  label="Obriši fazu"
                                  onClick={() => {
                                    if (window.confirm('Obrisati ovu fazu?')) {
                                      run(() => orgSchemeService.deleteActivity(activity.id), 'Faza je obrisana.');
                                    }
                                  }}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </IconButton>
                              </div>
                            )}
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>

                  {editable && (
                    <div className="mt-4">
                      {activityDrafts[job.id] ? (
                        <ActivityForm
                          value={activityDrafts[job.id]}
                          busy={busy}
                          onChange={(value) => setActivityDrafts((current) => ({ ...current, [job.id]: value }))}
                          onCancel={() =>
                            setActivityDrafts((current) => {
                              const next = { ...current };
                              delete next[job.id];
                              return next;
                            })
                          }
                          onSubmit={(value) =>
                            run(async () => {
                              await orgSchemeService.createActivity(job.id, value);
                              setActivityDrafts((current) => {
                                const next = { ...current };
                                delete next[job.id];
                                return next;
                              });
                            }, 'Faza je dodata.')
                          }
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setActivityDrafts((current) => ({
                              ...current,
                              [job.id]: emptyActivity(job.frequency),
                            }))
                          }
                          className="text-sm font-medium text-indigo-700 dark:text-indigo-300"
                        >
                          + Dodaj fazu ili aktivnost
                        </button>
                      )}
                    </div>
                  )}

                  {mode === 'review' && profile.user_id && (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3 dark:border-dark-700">
                      <select
                        value={moveTargets[job.id] ?? ''}
                        onChange={(event) => setMoveTargets((current) => ({ ...current, [job.id]: event.target.value }))}
                        className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm dark:border-dark-600 dark:bg-dark-900 dark:text-white"
                      >
                        <option value="">Prebaci posao radniku…</option>
                        {workers
                          .filter((worker) => worker.user_id !== profile.user_id)
                          .map((worker) => (
                            <option key={worker.user_id} value={worker.user_id}>
                              {worker.user_name || `Korisnik #${worker.user_id}`}
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        disabled={!moveTargets[job.id] || busy}
                        onClick={() => run(() => orgSchemeService.moveJob(job.id, Number(moveTargets[job.id])), 'Posao je prebačen.')}
                        className="rounded-xl border border-indigo-200 px-3 py-2 text-sm font-medium text-indigo-700 disabled:opacity-40 dark:border-indigo-800 dark:text-indigo-200"
                      >
                        Prebaci
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => run(() => orgSchemeService.copyToIdeal(job.id), 'Posao je ubačen u idealnu šemu.')}
                        className="rounded-xl bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-800 dark:bg-indigo-950 dark:text-indigo-100"
                      >
                        U idealnu šemu
                      </button>
                    </div>
                  )}
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      )}

      {view === 'preview' && (
        <PreviewPanel
          profile={profile}
          mode={mode}
          busy={busy}
          unlockNote={unlockNote}
          onUnlockNote={setUnlockNote}
          onLock={() => {
            if (window.confirm('Zaključati šemu? Poslije toga izmjene odobrava administrator.')) {
              run(() => orgSchemeService.lock(), 'Šema je zaključana.');
            }
          }}
          onRequestUnlock={() => run(() => orgSchemeService.requestUnlock(unlockNote), 'Zahtjev je poslan.')}
          onUnlock={() => {
            if (profile.user_id) run(() => orgSchemeService.unlock(profile.user_id as number), 'Šema je otključana.');
          }}
        />
      )}
    </div>
  );
}

function PreviewPanel({
  profile,
  mode,
  busy,
  unlockNote,
  onUnlockNote,
  onLock,
  onRequestUnlock,
  onUnlock,
}: {
  profile: OrgProfile;
  mode: 'own' | 'review' | 'ideal';
  busy: boolean;
  unlockNote: string;
  onUnlockNote: (value: string) => void;
  onLock: () => void;
  onRequestUnlock: () => void;
  onUnlock: () => void;
}) {
  const activityCount = profile.jobs.reduce((sum, job) => sum + job.activities.length, 0);

  return (
    <section className="org-scheme-report rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-dark-700 dark:bg-dark-800 sm:p-6">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          .org-scheme-report, .org-scheme-report * { visibility: visible; }
          .org-scheme-report { position: absolute; left: 0; top: 0; width: 100%; }
          .org-scheme-no-print { display: none !important; }
        }
      `}</style>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Pregled poslova</p>
          <h2 className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">{profile.user_name || 'Moja šema'}</h2>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
            {profile.department_name || 'Odjel nije sačuvan'} · {profile.job_title || 'Radno mjesto nije sačuvano'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="org-scheme-no-print inline-flex items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 dark:border-dark-600 dark:text-gray-200"
        >
          <Printer className="h-4 w-4" />
          Štampa
        </button>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <Stat label="Poslovi" value={String(profile.jobs.length)} />
        <Stat label="Faze" value={String(activityCount)} />
        <Stat label="Status" value={profile.is_locked ? 'Zaključano' : 'Otvoreno'} />
      </div>

      <div className="mt-6 space-y-5">
        {profile.jobs.length === 0 && <p className="text-sm text-gray-500">Nema unesenih poslova.</p>}
        {profile.jobs.map((job, index) => (
          <article key={job.id} className="rounded-2xl border border-gray-100 p-4 dark:border-dark-700">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">{index + 1}. {job.title}</h3>
              <span className={`rounded-full px-2 py-0.5 text-xs ${tone(job.execution_mode)}`}>{executionLabel(job.execution_mode)}</span>
              <span className="text-xs text-gray-500">{frequencyLabel(job.frequency)}</span>
            </div>
            {job.description && <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-300">{job.description}</p>}
            <ol className="mt-3 space-y-2 border-l-2 border-indigo-200 pl-4 dark:border-indigo-900">
              {job.activities.length === 0 && <li className="text-sm text-gray-500">Nema faza</li>}
              {job.activities.map((activity) => (
                <li key={activity.id}>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{activity.title}</p>
                  <p className="text-xs text-indigo-700 dark:text-indigo-300">{frequencyLabel(activity.frequency)}</p>
                  {activity.description && <p className="text-sm text-gray-600 dark:text-gray-300">{activity.description}</p>}
                </li>
              ))}
            </ol>
          </article>
        ))}
      </div>

      {mode === 'own' && (
        <div className="org-scheme-no-print mt-6 border-t border-gray-100 pt-4 dark:border-dark-700">
          {!profile.is_locked ? (
            <button
              type="button"
              disabled={busy || !profile.department_id || !profile.job_title}
              onClick={onLock}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-40"
            >
              <Lock className="h-4 w-4" />
              Zaključaj nakon pregleda
            </button>
          ) : (
            <div className="max-w-xl space-y-2">
              <p className="text-sm text-amber-800 dark:text-amber-200">
                {profile.unlock_requested_at ? 'Zahtjev za otključavanje je poslan.' : 'Šema je zaključana.'}
              </p>
              <textarea
                value={unlockNote}
                onChange={(event) => onUnlockNote(event.target.value)}
                rows={2}
                placeholder="Poruka administratoru"
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-dark-600 dark:bg-dark-900 dark:text-white"
              />
              <button type="button" disabled={busy} onClick={onRequestUnlock} className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 px-4 py-2 text-sm font-medium text-indigo-700 dark:border-indigo-800 dark:text-indigo-200">
                <Unlock className="h-4 w-4" />
                Zatraži otključavanje
              </button>
            </div>
          )}
        </div>
      )}

      {mode === 'review' && profile.is_locked && profile.user_id && (
        <div className="org-scheme-no-print mt-6 border-t border-amber-100 pt-4">
          {profile.unlock_request_note && <p className="mb-2 text-sm text-amber-800">Poruka: {profile.unlock_request_note}</p>}
          <button type="button" disabled={busy} onClick={onUnlock} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white">
            <Unlock className="h-4 w-4" />
            Odobri otključavanje
          </button>
        </div>
      )}
    </section>
  );
}

function ViewCard({
  active,
  icon: Icon,
  title,
  text,
  onClick,
}: {
  active: boolean;
  icon: typeof Layers;
  title: string;
  text: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl border p-4 text-left transition ${
        active
          ? 'border-indigo-400 bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
          : 'border-gray-200 bg-white text-gray-800 hover:border-indigo-200 dark:border-dark-700 dark:bg-dark-800 dark:text-gray-100'
      }`}
    >
      <Icon className="h-5 w-5" />
      <span className="mt-2 block text-sm font-semibold">{title}</span>
      <span className={`mt-0.5 block text-xs ${active ? 'text-indigo-100' : 'text-gray-500 dark:text-gray-400'}`}>{text}</span>
    </button>
  );
}

function ActivityForm({
  value,
  busy,
  onChange,
  onCancel,
  onSubmit,
}: {
  value: ActivityInput;
  busy: boolean;
  onChange?: (value: ActivityInput) => void;
  onCancel: () => void;
  onSubmit: (value: ActivityInput) => void;
}) {
  const [local, setLocal] = useState(value);
  const current = onChange ? value : local;
  function update(next: ActivityInput) {
    if (onChange) onChange(next);
    else setLocal(next);
  }
  return (
    <div className="rounded-2xl border border-gray-200 bg-gray-50 p-3 dark:border-dark-600 dark:bg-dark-900">
      <input
        value={current.title}
        onChange={(event) => update({ ...current, title: event.target.value })}
        placeholder="Naziv faze ili aktivnosti"
        className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm dark:border-dark-600 dark:bg-dark-800 dark:text-white"
      />
      <textarea
        value={current.description ?? ''}
        onChange={(event) => update({ ...current, description: event.target.value })}
        placeholder="Opis faze, nije obavezan"
        rows={2}
        className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm dark:border-dark-600 dark:bg-dark-800 dark:text-white"
      />
      <div className="mt-2">
        <FrequencyPicker value={current.frequency} onChange={(frequency) => update({ ...current, frequency })} />
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="text-sm text-gray-500">Odustani</button>
        <button
          type="button"
          disabled={busy || !current.title.trim()}
          onClick={() => onSubmit({ ...current, title: current.title.trim() })}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm text-white disabled:opacity-40"
        >
          Sačuvaj fazu
        </button>
      </div>
    </div>
  );
}

function FrequencyPicker({ value, onChange }: { value: Frequency; onChange: (value: Frequency) => void }) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Učestalost</p>
      <div className="flex flex-wrap gap-2">
        {FREQUENCIES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${
              value === item.id
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-gray-700 ring-1 ring-gray-200 dark:bg-dark-800 dark:text-gray-200 dark:ring-dark-600'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-indigo-50 px-3 py-3 dark:bg-indigo-950/40">
      <p className="text-[11px] uppercase tracking-wide text-indigo-700 dark:text-indigo-300">{label}</p>
      <p className="mt-1 text-lg font-semibold text-gray-900 dark:text-white">{value}</p>
    </div>
  );
}

function IconButton({ children, label, onClick }: { children: ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-dark-700">
      {children}
    </button>
  );
}

function tone(mode: ExecutionMode): string {
  if (mode === 'electronic') return 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200';
  if (mode === 'paper') return 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100';
  return 'bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-100';
}
