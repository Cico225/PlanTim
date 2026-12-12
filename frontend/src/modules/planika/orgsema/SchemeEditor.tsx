import { useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  FileText,
  Layers,
  Lock,
  Monitor,
  Pencil,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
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

const STEPS = [
  { id: 0, label: 'Odjel', icon: Building2 },
  { id: 1, label: 'Radno mjesto', icon: Briefcase },
  { id: 2, label: 'Poslovi', icon: Layers },
  { id: 3, label: 'Zaključavanje', icon: Lock },
];

const emptyJob = {
  title: '',
  description: '',
  execution_mode: 'electronic' as ExecutionMode,
  frequency: 'daily' as Frequency,
};

export default function SchemeEditor({
  profile,
  departments,
  mode,
  workers = [],
  onRefresh,
}: SchemeEditorProps) {
  const lockedForOwner = mode === 'own' && profile.is_locked;
  const editable = mode === 'ideal' || mode === 'review' || !profile.is_locked;
  const [step, setStep] = useState(() => {
    if (mode === 'ideal') return 2;
    if (!profile.department_id) return 0;
    if (!profile.job_title) return 1;
    return 2;
  });
  const [departmentId, setDepartmentId] = useState<number | null>(profile.department_id);
  const [departmentQuery, setDepartmentQuery] = useState('');
  const [jobTitle, setJobTitle] = useState(profile.job_title ?? '');
  const [busy, setBusy] = useState(false);
  const [showJobForm, setShowJobForm] = useState(false);
  const [jobDraft, setJobDraft] = useState(emptyJob);
  const [editingJobId, setEditingJobId] = useState<number | null>(null);
  const [activityDrafts, setActivityDrafts] = useState<Record<number, ActivityInput>>({});
  const [editingActivityId, setEditingActivityId] = useState<number | null>(null);
  const [unlockNote, setUnlockNote] = useState(profile.unlock_request_note ?? '');
  const [moveTargets, setMoveTargets] = useState<Record<number, string>>({});

  const visibleSteps = mode === 'own' ? STEPS : STEPS.slice(0, 3);
  const filteredDepartments = useMemo(() => {
    const query = departmentQuery.trim().toLocaleLowerCase('bs');
    if (!query) return departments;
    return departments.filter((item) => item.name.toLocaleLowerCase('bs').includes(query));
  }, [departmentQuery, departments]);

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
    const body = { department_id: departmentId, job_title: jobTitle.trim() };
    const saved = await run(async () => {
      if (mode === 'review' && profile.user_id) {
        await orgSchemeService.saveWorker(profile.user_id, body);
      } else {
        await orgSchemeService.saveMe(body);
      }
    }, 'Odjel i radno mjesto su sačuvani.');
    if (saved) setStep(2);
  }

  function beginEditJob(job: OrgJob) {
    setEditingJobId(job.id);
    setShowJobForm(false);
    setJobDraft({
      title: job.title,
      description: job.description ?? '',
      execution_mode: job.execution_mode,
      frequency: job.frequency,
    });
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
    if (mode === 'review' && profile.user_id) {
      body.user_id = profile.user_id;
    }
    const saved = await run(async () => {
      if (editingJobId) {
        await orgSchemeService.updateJob(editingJobId, body);
      } else if (mode === 'ideal') {
        await orgSchemeService.createIdealJob(body);
      } else {
        await orgSchemeService.createJob(body);
      }
    }, editingJobId ? 'Posao je izmijenjen.' : 'Posao je dodat.');
    if (!saved) return;
    setJobDraft(emptyJob);
    setEditingJobId(null);
    setShowJobForm(false);
  }

  return (
    <div className="space-y-6">
      {lockedForOwner && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <Lock className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-medium">Šema je zaključana</p>
            <p className="text-sm opacity-80">
              Poslove više ne možete mijenjati. Administrator može odobriti otključavanje.
            </p>
          </div>
        </motion.div>
      )}

      {mode !== 'ideal' && (
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {visibleSteps.map((item, index) => {
            const Icon = item.icon;
            const active = step === item.id;
            const done = step > item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    if (item.id > 1 && (!profile.department_id || !profile.job_title)) {
                      toast.error('Prvo sačuvajte odjel i radno mjesto.');
                      return;
                    }
                    setStep(item.id);
                  }}
                  className={`flex w-full items-center gap-2 rounded-2xl border px-3 py-2.5 text-left transition ${
                    active
                      ? 'border-indigo-400 bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
                      : done
                        ? 'border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-100'
                        : 'border-gray-200 bg-white text-gray-600 dark:border-dark-700 dark:bg-dark-800 dark:text-gray-300'
                  }`}
                >
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${active ? 'bg-white/20' : 'bg-black/5 dark:bg-white/10'}`}>
                    {done ? <Check className="h-3.5 w-3.5" /> : index + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{item.label}</span>
                    <Icon className="mt-0.5 h-3.5 w-3.5 opacity-70" />
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={mode === 'ideal' ? 'ideal' : step}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.28 }}
        >
          {mode !== 'ideal' && step === 0 && (
            <section className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-dark-700 dark:bg-dark-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Izaberite odjel</h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Odjel se učitava iz postojeće organizacije.</p>
              <input
                value={departmentQuery}
                onChange={(event) => setDepartmentQuery(event.target.value)}
                disabled={!editable}
                placeholder="Pretraga odjela"
                className="mt-4 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm dark:border-dark-600 dark:bg-dark-900 dark:text-white"
              />
              <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
                {filteredDepartments.length === 0 && (
                  <p className="rounded-xl bg-gray-50 px-3 py-6 text-center text-sm text-gray-500 dark:bg-dark-900">
                    Nema odjela za ovu pretragu.
                  </p>
                )}
                {filteredDepartments.map((department) => {
                  const selected = departmentId === department.id;
                  return (
                    <button
                      key={department.id}
                      type="button"
                      disabled={!editable}
                      onClick={() => setDepartmentId(department.id)}
                      className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${
                        selected
                          ? 'border-indigo-400 bg-indigo-50 text-indigo-900 dark:border-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-100'
                          : 'border-gray-200 hover:border-indigo-200 dark:border-dark-600 dark:text-gray-100 dark:hover:border-indigo-800'
                      }`}
                    >
                      <span className="font-medium">{department.name}</span>
                      {selected && <Check className="h-4 w-4" />}
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  disabled={!departmentId}
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
                >
                  Dalje
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </section>
          )}

          {mode !== 'ideal' && step === 1 && (
            <section className="rounded-3xl border border-gray-200 bg-white p-5 shadow-sm dark:border-dark-700 dark:bg-dark-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Radno mjesto</h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Upišite naziv radnog mjesta za odjel {departments.find((item) => item.id === departmentId)?.name ?? profile.department_name ?? ''}.
              </p>
              <input
                value={jobTitle}
                onChange={(event) => setJobTitle(event.target.value)}
                disabled={!editable}
                placeholder="Npr. Referent nabave"
                className="mt-4 w-full rounded-xl border border-gray-200 px-3 py-3 text-base dark:border-dark-600 dark:bg-dark-900 dark:text-white"
              />
              <div className="mt-4 flex justify-between">
                <button type="button" onClick={() => setStep(0)} className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                  <ArrowLeft className="h-4 w-4" />
                  Nazad
                </button>
                <button
                  type="button"
                  disabled={!editable || busy}
                  onClick={saveIdentity}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
                >
                  Sačuvaj i nastavi
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </section>
          )}

          {(mode === 'ideal' || step === 2) && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                    {mode === 'ideal' ? 'Idealna šema' : 'Poslovi i aktivnosti'}
                  </h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {profile.jobs.length} {profile.jobs.length === 1 ? 'posao' : 'poslova'}
                    {profile.job_title ? ` · ${profile.job_title}` : ''}
                    {profile.department_name ? ` · ${profile.department_name}` : ''}
                  </p>
                </div>
                {editable && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowJobForm((value) => !value);
                      setEditingJobId(null);
                      setJobDraft(emptyJob);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white"
                  >
                    <Plus className="h-4 w-4" />
                    Novi posao
                  </button>
                )}
              </div>

              <AnimatePresence>
                {(showJobForm || editingJobId) && editable && (
                  <JobForm
                    draft={jobDraft}
                    title={editingJobId ? 'Izmjena posla' : 'Novi posao'}
                    busy={busy}
                    onChange={setJobDraft}
                    onCancel={() => {
                      setShowJobForm(false);
                      setEditingJobId(null);
                      setJobDraft(emptyJob);
                    }}
                    onSubmit={submitJob}
                  />
                )}
              </AnimatePresence>

              {profile.jobs.length === 0 && (
                <div className="rounded-3xl border border-dashed border-indigo-200 bg-indigo-50/50 px-4 py-10 text-center dark:border-indigo-900 dark:bg-indigo-950/20">
                  <p className="font-medium text-indigo-900 dark:text-indigo-100">Još nema unesenih poslova</p>
                  <p className="mt-1 text-sm text-indigo-700/80 dark:text-indigo-200/70">Dodajte posao, način rada i faze.</p>
                </div>
              )}

              <div className="space-y-3">
                {profile.jobs.map((job, index) => (
                  <motion.article
                    key={job.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.04 }}
                    className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm dark:border-dark-700 dark:bg-dark-800"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold text-gray-900 dark:text-white">{job.title}</h3>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tone(job.execution_mode)}`}>
                            {executionLabel(job.execution_mode)}
                          </span>
                          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700 dark:bg-dark-700 dark:text-gray-200">
                            {frequencyLabel(job.frequency)}
                          </span>
                        </div>
                        {job.description && (
                          <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{job.description}</p>
                        )}
                      </div>
                      {editable && (
                        <div className="flex gap-1">
                          <IconButton label="Izmijeni posao" onClick={() => beginEditJob(job)}>
                            <Pencil className="h-4 w-4" />
                          </IconButton>
                          <IconButton
                            label="Obriši posao"
                            onClick={() => {
                              if (window.confirm('Obrisati ovaj posao i sve njegove aktivnosti?')) {
                                run(() => orgSchemeService.deleteJob(job.id), 'Posao je obrisan.');
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </IconButton>
                        </div>
                      )}
                    </div>

                    <div className="border-t border-gray-100 px-4 py-3 dark:border-dark-700">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Faze i aktivnosti</p>
                      <ol className="relative space-y-3 border-l border-indigo-200 pl-4 dark:border-indigo-900">
                        {job.activities.length === 0 && (
                          <li className="text-sm text-gray-500">Nema faza. Dodajte prvu aktivnost.</li>
                        )}
                        {job.activities.map((activity) => (
                          <li key={activity.id} className="relative">
                            <span className="absolute -left-[1.2rem] top-1.5 h-2.5 w-2.5 rounded-full bg-indigo-500" />
                            {editingActivityId === activity.id && editable ? (
                              <ActivityForm
                                value={{
                                  title: activity.title,
                                  description: activity.description ?? '',
                                  frequency: activity.frequency,
                                }}
                                busy={busy}
                                onCancel={() => setEditingActivityId(null)}
                                onSubmit={(value) =>
                                  run(async () => {
                                    await orgSchemeService.updateActivity(activity.id, value);
                                    setEditingActivityId(null);
                                  }, 'Aktivnost je izmijenjena.')
                                }
                              />
                            ) : (
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="font-medium text-gray-900 dark:text-white">{activity.title}</p>
                                  <p className="text-xs text-indigo-700 dark:text-indigo-300">{frequencyLabel(activity.frequency)}</p>
                                  {activity.description && (
                                    <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-300">{activity.description}</p>
                                  )}
                                </div>
                                {editable && (
                                  <div className="flex gap-1">
                                    <IconButton label="Izmijeni aktivnost" onClick={() => setEditingActivityId(activity.id)}>
                                      <Pencil className="h-4 w-4" />
                                    </IconButton>
                                    <IconButton
                                      label="Obriši aktivnost"
                                      onClick={() => {
                                        if (window.confirm('Obrisati ovu aktivnost?')) {
                                          run(() => orgSchemeService.deleteActivity(activity.id), 'Aktivnost je obrisana.');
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
                        <div className="mt-3">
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
                                }, 'Aktivnost je dodata.')
                              }
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setActivityDrafts((current) => ({
                                  ...current,
                                  [job.id]: { title: '', description: '', frequency: job.frequency },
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
                            onClick={() =>
                              run(
                                () => orgSchemeService.moveJob(job.id, Number(moveTargets[job.id])),
                                'Posao je prebačen.'
                              )
                            }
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

              {mode !== 'ideal' && (
                <div className="flex justify-between">
                  <button type="button" onClick={() => setStep(1)} className="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                    <ArrowLeft className="h-4 w-4" />
                    Nazad
                  </button>
                  {mode === 'own' && (
                    <button type="button" onClick={() => setStep(3)} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white">
                      Zaključavanje
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )}
            </section>
          )}

          {mode === 'own' && step === 3 && (
            <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-sm dark:border-dark-700 dark:bg-dark-800">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Zaključavanje šeme</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600 dark:text-gray-300">
                Nakon zaključavanja ne možete mijenjati odjel, radno mjesto, poslove ni aktivnosti.
                Samo administrator može odobriti otključavanje.
              </p>
              <dl className="mt-4 grid gap-3 sm:grid-cols-3">
                <Summary label="Odjel" value={profile.department_name || 'Nije izabrano'} />
                <Summary label="Radno mjesto" value={profile.job_title || 'Nije upisano'} />
                <Summary label="Poslovi" value={String(profile.jobs.length)} />
              </dl>
              {!profile.is_locked ? (
                <button
                  type="button"
                  disabled={busy || !profile.department_id || !profile.job_title}
                  onClick={() => {
                    if (window.confirm('Zaključati šemu? Poslije toga izmjene može odobriti samo administrator.')) {
                      run(() => orgSchemeService.lock(), 'Šema je zaključana.');
                    }
                  }}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-40"
                >
                  <Lock className="h-4 w-4" />
                  Zaključaj šemu
                </button>
              ) : (
                <div className="mt-5 space-y-3">
                  <p className="text-sm text-amber-800 dark:text-amber-200">
                    {profile.unlock_requested_at
                      ? 'Zahtjev za otključavanje je poslan.'
                      : 'Šema je zaključana.'}
                  </p>
                  <textarea
                    value={unlockNote}
                    onChange={(event) => setUnlockNote(event.target.value)}
                    placeholder="Poruka administratoru, nije obavezna"
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-dark-600 dark:bg-dark-900 dark:text-white"
                    rows={3}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run(() => orgSchemeService.requestUnlock(unlockNote), 'Zahtjev je poslan.')}
                    className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 px-4 py-2 text-sm font-medium text-indigo-700 dark:border-indigo-800 dark:text-indigo-200"
                  >
                    <Unlock className="h-4 w-4" />
                    Zatraži otključavanje
                  </button>
                </div>
              )}
              <button type="button" onClick={() => setStep(2)} className="mt-4 inline-flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                <ArrowLeft className="h-4 w-4" />
                Nazad na poslove
              </button>
            </section>
          )}
        </motion.div>
      </AnimatePresence>

      {mode === 'review' && profile.is_locked && profile.user_id && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/40 dark:bg-amber-950/30">
          <p className="font-medium text-amber-900 dark:text-amber-100">Šema ovog radnika je zaključana</p>
          {profile.unlock_request_note && (
            <p className="mt-1 text-sm text-amber-800 dark:text-amber-200">Poruka: {profile.unlock_request_note}</p>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => orgSchemeService.unlock(profile.user_id as number), 'Šema je otključana.')}
            className="mt-3 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white"
          >
            <Unlock className="h-4 w-4" />
            Odobri otključavanje
          </button>
        </div>
      )}
    </div>
  );
}

function JobForm({
  draft,
  title,
  busy,
  onChange,
  onCancel,
  onSubmit,
}: {
  draft: typeof emptyJob;
  title: string;
  busy: boolean;
  onChange: (value: typeof emptyJob) => void;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden rounded-3xl border border-indigo-200 bg-gradient-to-br from-white to-indigo-50 p-4 dark:border-indigo-900 dark:from-dark-800 dark:to-indigo-950/40"
    >
      <h3 className="font-semibold text-gray-900 dark:text-white">{title}</h3>
      <div className="mt-3 grid gap-3">
        <input
          value={draft.title}
          onChange={(event) => onChange({ ...draft, title: event.target.value })}
          placeholder="Naziv posla"
          className="rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-dark-600 dark:bg-dark-900 dark:text-white"
        />
        <textarea
          value={draft.description}
          onChange={(event) => onChange({ ...draft, description: event.target.value })}
          placeholder="Kratak opis, nije obavezan"
          rows={2}
          className="rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-dark-600 dark:bg-dark-900 dark:text-white"
        />
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Način obavljanja</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {EXECUTION_MODES.map((mode) => {
              const Icon = mode.id === 'electronic' ? Monitor : mode.id === 'paper' ? FileText : Layers;
              const selected = draft.execution_mode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onChange({ ...draft, execution_mode: mode.id })}
                  className={`rounded-2xl border px-3 py-3 text-left ${selected ? 'border-indigo-500 bg-indigo-600 text-white' : 'border-gray-200 bg-white dark:border-dark-600 dark:bg-dark-900 dark:text-gray-100'}`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="mt-2 block text-sm font-medium">{mode.label}</span>
                  <span className={`block text-xs ${selected ? 'text-indigo-100' : 'text-gray-500'}`}>{mode.hint}</span>
                </button>
              );
            })}
          </div>
        </div>
        <FrequencyPicker value={draft.frequency} onChange={(frequency) => onChange({ ...draft, frequency })} />
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-xl px-3 py-2 text-sm text-gray-600 dark:text-gray-300">
          Odustani
        </button>
        <button type="button" disabled={busy} onClick={onSubmit} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40">
          Sačuvaj posao
        </button>
      </div>
    </motion.div>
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
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-dark-600 dark:bg-dark-800 dark:text-white"
      />
      <textarea
        value={current.description ?? ''}
        onChange={(event) => update({ ...current, description: event.target.value })}
        placeholder="Opis, nije obavezan"
        rows={2}
        className="mt-2 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm dark:border-dark-600 dark:bg-dark-800 dark:text-white"
      />
      <div className="mt-2">
        <FrequencyPicker value={current.frequency} onChange={(frequency) => update({ ...current, frequency })} />
      </div>
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="text-sm text-gray-500">Odustani</button>
        <button
          type="button"
          disabled={busy || !current.title.trim()}
          onClick={() => onSubmit({ ...current, title: current.title.trim() })}
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm text-white disabled:opacity-40"
        >
          Sačuvaj aktivnost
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

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-gray-50 px-3 py-3 dark:bg-dark-900">
      <dt className="text-xs uppercase tracking-wide text-gray-500">{label}</dt>
      <dd className="mt-1 font-medium text-gray-900 dark:text-white">{value}</dd>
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
