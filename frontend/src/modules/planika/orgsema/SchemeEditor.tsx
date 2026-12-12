import { useMemo, useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import { FileText, Lock, Pencil, Plus, Printer, Trash2, Unlock } from 'lucide-react';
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

export default function SchemeEditor({
  profile,
  departments,
  mode,
  workers = [],
  onRefresh,
}: SchemeEditorProps) {
  const editable = mode === 'ideal' || mode === 'review' || !profile.is_locked;
  const identityReady = mode === 'ideal' || Boolean(profile.department_id && profile.job_title);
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
  const modeCounts = useMemo(() => {
    return {
      electronic: profile.jobs.filter((job) => job.execution_mode === 'electronic').length,
      paper: profile.jobs.filter((job) => job.execution_mode === 'paper').length,
      combined: profile.jobs.filter((job) => job.execution_mode === 'combined').length,
    };
  }, [profile.jobs]);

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
      if (mode === 'review' && profile.user_id) {
        await orgSchemeService.saveWorker(profile.user_id, body);
      } else {
        await orgSchemeService.saveMe(body);
      }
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
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          .org-scheme-report, .org-scheme-report * { visibility: visible; }
          .org-scheme-report {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            height: auto;
            overflow: visible;
            border: 0;
            box-shadow: none;
          }
          .org-scheme-no-print { display: none !important; }
        }
      `}</style>

      {mode === 'own' && profile.is_locked && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-100">
          <Lock className="h-3.5 w-3.5" />
          Šema je zaključana. Izmjene čeka odobrenje administratora.
        </div>
      )}

      {mode !== 'ideal' && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-white px-2.5 py-2 dark:border-dark-700 dark:bg-dark-800">
          <label className="min-w-[10rem] flex-1 text-[11px] font-medium text-gray-500">
            Odjel
            <select
              value={departmentId}
              disabled={!editable}
              onChange={(event) => setDepartmentId(event.target.value ? Number(event.target.value) : '')}
              className="mt-0.5 w-full rounded-lg border border-gray-200 bg-gray-50 px-2 py-1.5 text-sm text-gray-900 dark:border-dark-600 dark:bg-dark-900 dark:text-white"
            >
              <option value="">Izaberite odjel</option>
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-[12rem] flex-[1.4] text-[11px] font-medium text-gray-500">
            Radno mjesto
            <input
              value={jobTitle}
              disabled={!editable}
              onChange={(event) => setJobTitle(event.target.value)}
              placeholder="Npr. Referent nabave"
              className="mt-0.5 w-full rounded-lg border border-gray-200 bg-gray-50 px-2 py-1.5 text-sm text-gray-900 dark:border-dark-600 dark:bg-dark-900 dark:text-white"
            />
          </label>
          {editable && (
            <button
              type="button"
              disabled={busy}
              onClick={saveIdentity}
              className="mt-4 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
            >
              Sačuvaj
            </button>
          )}
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-dark-700 dark:bg-dark-800">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-3 py-2 dark:border-dark-700">
            <div>
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                {mode === 'ideal' ? 'Idealna šema' : 'Poslovi i faze'}
              </h2>
              <p className="text-[11px] text-gray-500">
                {profile.jobs.length} poslova · {activityCount} faza
              </p>
            </div>
            {editable && (
              <button
                type="button"
                disabled={!identityReady}
                onClick={() => {
                  setShowJobForm((open) => !open);
                  setEditingJobId(null);
                  setJobDraft(emptyJob);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Posao
              </button>
            )}
          </div>

          {showJobForm && editable && (
            <div className="grid gap-1.5 border-b border-indigo-100 bg-indigo-50/70 px-3 py-2 dark:border-indigo-900 dark:bg-indigo-950/30 sm:grid-cols-[1.4fr_1fr_1fr_auto]">
              <input
                value={jobDraft.title}
                onChange={(event) => setJobDraft({ ...jobDraft, title: event.target.value })}
                placeholder="Naziv posla"
                className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-sm dark:border-dark-600 dark:bg-dark-900 dark:text-white"
              />
              <select
                value={jobDraft.execution_mode}
                onChange={(event) => setJobDraft({ ...jobDraft, execution_mode: event.target.value as ExecutionMode })}
                className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-sm dark:border-dark-600 dark:bg-dark-900 dark:text-white"
              >
                {EXECUTION_MODES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
              <select
                value={jobDraft.frequency}
                onChange={(event) => setJobDraft({ ...jobDraft, frequency: event.target.value as Frequency })}
                className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-sm dark:border-dark-600 dark:bg-dark-900 dark:text-white"
              >
                {FREQUENCIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
              <div className="flex gap-1">
                <button type="button" disabled={busy} onClick={submitJob} className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white disabled:opacity-40">
                  Sačuvaj
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowJobForm(false);
                    setEditingJobId(null);
                  }}
                  className="rounded-lg px-2 py-1.5 text-xs text-gray-500"
                >
                  Odustani
                </button>
              </div>
            </div>
          )}

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
            {!identityReady && (
              <p className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500 dark:bg-dark-900">
                Prvo sačuvajte odjel i radno mjesto, pa dodajte poslove.
              </p>
            )}
            {profile.jobs.length === 0 && identityReady && (
              <p className="rounded-lg border border-dashed border-indigo-200 px-3 py-6 text-center text-sm text-indigo-800 dark:border-indigo-900 dark:text-indigo-200">
                Nema poslova. Dodajte prvi posao, pa faze u istom redu.
              </p>
            )}
            {profile.jobs.map((job) => (
              <article key={job.id} className="rounded-lg border border-gray-200 dark:border-dark-600">
                <div className="flex items-center gap-2 px-2.5 py-1.5">
                  <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-900 dark:text-white">{job.title}</h3>
                  <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${tone(job.execution_mode)}`}>
                    {executionLabel(job.execution_mode)}
                  </span>
                  <span className="shrink-0 text-[10px] text-gray-500">{frequencyLabel(job.frequency)}</span>
                  {editable && (
                    <span className="flex shrink-0">
                      <TinyButton label="Izmijeni posao" onClick={() => beginEditJob(job)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </TinyButton>
                      <TinyButton
                        label="Obriši posao"
                        onClick={() => {
                          if (window.confirm('Obrisati ovaj posao i sve faze?')) {
                            run(() => orgSchemeService.deleteJob(job.id), 'Posao je obrisan.');
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </TinyButton>
                    </span>
                  )}
                </div>
                <ul className="border-t border-gray-100 dark:border-dark-700">
                  {job.activities.map((activity) => (
                    <li key={activity.id} className="flex items-center gap-2 border-b border-gray-50 px-2.5 py-1 last:border-0 dark:border-dark-700/60">
                      {editingActivityId === activity.id && editable ? (
                        <ActivityLine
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
                        <>
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                          <span className="min-w-0 flex-1 truncate text-xs text-gray-800 dark:text-gray-100">{activity.title}</span>
                          <span className="shrink-0 text-[10px] text-indigo-700 dark:text-indigo-300">{frequencyLabel(activity.frequency)}</span>
                          {editable && (
                            <span className="flex shrink-0">
                              <TinyButton label="Izmijeni fazu" onClick={() => setEditingActivityId(activity.id)}>
                                <Pencil className="h-3.5 w-3.5" />
                              </TinyButton>
                              <TinyButton
                                label="Obriši fazu"
                                onClick={() => {
                                  if (window.confirm('Obrisati ovu fazu?')) {
                                    run(() => orgSchemeService.deleteActivity(activity.id), 'Faza je obrisana.');
                                  }
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </TinyButton>
                            </span>
                          )}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
                {editable && (
                  <div className="border-t border-gray-100 px-2 py-1.5 dark:border-dark-700">
                    {activityDrafts[job.id] ? (
                      <ActivityLine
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
                            [job.id]: { title: '', description: '', frequency: job.frequency },
                          }))
                        }
                        className="text-[11px] font-medium text-indigo-700 dark:text-indigo-300"
                      >
                        + Faza ili aktivnost
                      </button>
                    )}
                  </div>
                )}
                {mode === 'review' && profile.user_id && (
                  <div className="flex flex-wrap items-center gap-1 border-t border-gray-100 px-2 py-1.5 dark:border-dark-700">
                    <select
                      value={moveTargets[job.id] ?? ''}
                      onChange={(event) => setMoveTargets((current) => ({ ...current, [job.id]: event.target.value }))}
                      className="min-w-0 flex-1 rounded-md border border-gray-200 bg-white px-2 py-1 text-[11px] dark:border-dark-600 dark:bg-dark-900 dark:text-white"
                    >
                      <option value="">Prebaci radniku…</option>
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
                      className="rounded-md border border-indigo-200 px-2 py-1 text-[11px] text-indigo-700 disabled:opacity-40 dark:border-indigo-800 dark:text-indigo-200"
                    >
                      Prebaci
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => run(() => orgSchemeService.copyToIdeal(job.id), 'Posao je u idealnoj šemi.')}
                      className="rounded-md bg-indigo-50 px-2 py-1 text-[11px] text-indigo-800 dark:bg-indigo-950 dark:text-indigo-100"
                    >
                      U idealnu
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>

        <aside className="org-scheme-report flex min-h-0 flex-col overflow-hidden rounded-xl border border-indigo-200 bg-white dark:border-indigo-900 dark:bg-dark-800">
          <div className="flex items-center justify-between gap-2 border-b border-indigo-100 px-3 py-2 dark:border-indigo-900">
            <div className="flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Izvještaj</h2>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="org-scheme-no-print inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-200 dark:hover:bg-indigo-950"
            >
              <Printer className="h-3.5 w-3.5" />
              Štampa
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-2 text-xs">
            <p className="font-medium text-gray-900 dark:text-white">{profile.user_name || 'Moja šema'}</p>
            <p className="text-gray-500">
              {profile.department_name || 'Odjel nije sačuvan'} · {profile.job_title || 'Radno mjesto nije sačuvano'}
            </p>
            <div className="grid grid-cols-3 gap-1">
              <Stat label="Poslovi" value={profile.jobs.length} />
              <Stat label="Faze" value={activityCount} />
              <Stat label="El. / pap. / kom." value={`${modeCounts.electronic}/${modeCounts.paper}/${modeCounts.combined}`} />
            </div>
            {profile.jobs.length === 0 ? (
              <p className="text-gray-500">Pregled je prazan dok ne dodate poslove.</p>
            ) : (
              <ol className="space-y-2">
                {profile.jobs.map((job, index) => (
                  <li key={job.id}>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {index + 1}. {job.title}
                    </p>
                    <p className="text-[11px] text-gray-500">
                      {executionLabel(job.execution_mode)} · {frequencyLabel(job.frequency)}
                    </p>
                    <ul className="mt-0.5 space-y-0.5 pl-3 text-[11px] text-gray-700 dark:text-gray-200">
                      {job.activities.length === 0 && <li>Nema faza</li>}
                      {job.activities.map((activity) => (
                        <li key={activity.id}>
                          {activity.title} · {frequencyLabel(activity.frequency)}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            )}
          </div>
          {mode === 'own' && (
            <div className="org-scheme-no-print border-t border-indigo-100 p-2.5 dark:border-indigo-900">
              {!profile.is_locked ? (
                <button
                  type="button"
                  disabled={busy || !profile.department_id || !profile.job_title}
                  onClick={() => {
                    if (window.confirm('Zaključati šemu nakon ovog pregleda? Poslije toga izmjene odobrava administrator.')) {
                      run(() => orgSchemeService.lock(), 'Šema je zaključana.');
                    }
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-medium text-white disabled:opacity-40"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Zaključaj nakon pregleda
                </button>
              ) : (
                <div className="space-y-1.5">
                  <p className="text-[11px] text-amber-800 dark:text-amber-200">
                    {profile.unlock_requested_at ? 'Zahtjev za otključavanje je poslan.' : 'Šema je zaključana.'}
                  </p>
                  <input
                    value={unlockNote}
                    onChange={(event) => setUnlockNote(event.target.value)}
                    placeholder="Poruka administratoru"
                    className="w-full rounded-lg border border-gray-200 px-2 py-1.5 text-xs dark:border-dark-600 dark:bg-dark-900 dark:text-white"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run(() => orgSchemeService.requestUnlock(unlockNote), 'Zahtjev je poslan.')}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-indigo-200 px-2 py-1.5 text-xs font-medium text-indigo-700 dark:border-indigo-800 dark:text-indigo-200"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    Zatraži otključavanje
                  </button>
                </div>
              )}
            </div>
          )}
          {mode === 'review' && profile.is_locked && profile.user_id && (
            <div className="org-scheme-no-print border-t border-amber-100 p-2.5 dark:border-amber-900">
              {profile.unlock_request_note && (
                <p className="mb-1.5 text-[11px] text-amber-800 dark:text-amber-200">Poruka: {profile.unlock_request_note}</p>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => run(() => orgSchemeService.unlock(profile.user_id as number), 'Šema je otključana.')}
                className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-indigo-600 px-2 py-1.5 text-xs font-medium text-white"
              >
                <Unlock className="h-3.5 w-3.5" />
                Odobri otključavanje
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function ActivityLine({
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
    <div className="flex min-w-0 flex-1 items-center gap-1">
      <input
        value={current.title}
        onChange={(event) => update({ ...current, title: event.target.value })}
        placeholder="Naziv faze"
        className="min-w-0 flex-1 rounded-md border border-gray-200 px-2 py-1 text-xs dark:border-dark-600 dark:bg-dark-900 dark:text-white"
      />
      <select
        value={current.frequency}
        onChange={(event) => update({ ...current, frequency: event.target.value as Frequency })}
        className="rounded-md border border-gray-200 px-1 py-1 text-[11px] dark:border-dark-600 dark:bg-dark-900 dark:text-white"
      >
        {FREQUENCIES.map((item) => (
          <option key={item.id} value={item.id}>
            {item.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={busy || !current.title.trim()}
        onClick={() => onSubmit({ ...current, title: current.title.trim() })}
        className="rounded-md bg-indigo-600 px-2 py-1 text-[11px] text-white disabled:opacity-40"
      >
        Sačuvaj
      </button>
      <button type="button" onClick={onCancel} className="px-1 text-[11px] text-gray-500">
        ✕
      </button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg bg-indigo-50 px-1.5 py-1 dark:bg-indigo-950/40">
      <p className="text-[10px] uppercase tracking-wide text-indigo-700/80 dark:text-indigo-300">{label}</p>
      <p className="font-semibold text-gray-900 dark:text-white">{value}</p>
    </div>
  );
}

function TinyButton({ children, label, onClick }: { children: ReactNode; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-dark-700">
      {children}
    </button>
  );
}

function tone(mode: ExecutionMode): string {
  if (mode === 'electronic') return 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200';
  if (mode === 'paper') return 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100';
  return 'bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-100';
}
