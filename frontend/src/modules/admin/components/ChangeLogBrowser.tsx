import { useEffect, useMemo, useState } from 'react';
import { apiService } from '@/services/api';
import { formatDateTimeSeconds } from '@/utils/dateFormat';

type PeriodPreset = 'today' | '7d' | 'month' | 'prev-month' | 'custom';

interface ChangeLogRow {
  id: number;
  created_at: string;
  user_name: string | null;
  user_email: string | null;
  action: string;
  category: 'permissions' | 'other';
  log_name: string | null;
  entity: string;
  old_value: string | null;
  new_value: string | null;
}

interface ChangeLogResponse {
  data: ChangeLogRow[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  log_names: string[];
}

const LOG_NAME_LABELS: Record<string, string> = {
  user: 'Korisnici',
  role: 'Uloge',
  system: 'Sistem',
  project: 'Projekti',
  document: 'Dokumenti',
  auth: 'Prijava i lozinka',
  permission: 'Ovlaštenja',
  default: 'Opšte',
};

function isoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function rangeForPreset(preset: PeriodPreset, customFrom: string, customTo: string): { from: string; to: string } {
  const now = new Date();
  const today = isoDate(now);

  if (preset === 'today') {
    return { from: today, to: today };
  }
  if (preset === '7d') {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { from: isoDate(start), to: today };
  }
  if (preset === 'month') {
    return { from: isoDate(new Date(now.getFullYear(), now.getMonth(), 1)), to: today };
  }
  if (preset === 'prev-month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { from: isoDate(start), to: isoDate(end) };
  }

  return { from: customFrom, to: customTo };
}

function valueText(value: string | null, other: string | null): string {
  if (value) return value;
  if (other) return 'Nije zabilježeno';
  return '—';
}

const PRESETS: { id: PeriodPreset; label: string }[] = [
  { id: 'today', label: 'Danas' },
  { id: '7d', label: 'Zadnjih 7 dana' },
  { id: 'month', label: 'Ovaj mjesec' },
  { id: 'prev-month', label: 'Prošli mjesec' },
  { id: 'custom', label: 'Prilagođeno' },
];

export default function ChangeLogBrowser() {
  const [preset, setPreset] = useState<PeriodPreset>('7d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<ChangeLogRow[]>([]);
  const [logNames, setLogNames] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const range = useMemo(
    () => rangeForPreset(preset, customFrom, customTo),
    [preset, customFrom, customTo]
  );

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        params.set('page', String(page));
        params.set('per_page', '25');
        params.set('category', category);
        if (range.from) params.set('date_from', range.from);
        if (range.to) params.set('date_to', range.to);

        const response = await apiService.get<ChangeLogResponse>(
          `/admin/gdpr/change-logs?${params.toString()}`
        );

        if (cancelled) return;
        setRows(Array.isArray(response?.data) ? response.data : []);
        setLastPage(response?.last_page || 1);
        setTotal(response?.total || 0);
        setLogNames(Array.isArray(response?.log_names) ? response.log_names : []);
      } catch (err: any) {
        if (cancelled) return;
        setRows([]);
        setTotal(0);
        setLastPage(1);
        setError(err?.response?.data?.message || 'Greška pri učitavanju dnevnika promjena.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [page, category, range.from, range.to]);

  const applyPreset = (next: PeriodPreset) => {
    setPreset(next);
    setPage(1);
    if (next === 'custom' && !customFrom && !customTo) {
      const current = rangeForPreset('7d', '', '');
      setCustomFrom(current.from);
      setCustomTo(current.to);
    }
  };

  return (
    <div className="card p-6">
      <div className="mb-4">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Dnevnik promjena</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
          Stvarni zapisi iz sistemskog dnevnika aktivnosti. Filtrirajte period i vrstu: sve promjene, promjene ovlaštenja ili ostale promjene.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => applyPreset(item.id)}
            className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
              preset === item.id
                ? 'bg-primary-600 text-white border-primary-600'
                : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
        <label className="text-sm text-gray-700 dark:text-gray-300">
          Od
          <input
            type="date"
            value={preset === 'custom' ? customFrom : range.from}
            onChange={(event) => {
              setCustomTo((current) => (preset === 'custom' ? current : range.to));
              setCustomFrom(event.target.value);
              setPreset('custom');
              setPage(1);
            }}
            className="mt-1 w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white"
          />
        </label>
        <label className="text-sm text-gray-700 dark:text-gray-300">
          Do
          <input
            type="date"
            value={preset === 'custom' ? customTo : range.to}
            onChange={(event) => {
              setCustomFrom((current) => (preset === 'custom' ? current : range.from));
              setCustomTo(event.target.value);
              setPreset('custom');
              setPage(1);
            }}
            className="mt-1 w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white"
          />
        </label>
        <label className="text-sm text-gray-700 dark:text-gray-300">
          Vrsta zapisa
          <select
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setPage(1);
            }}
            className="mt-1 w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white"
          >
            <option value="all">Sve promjene</option>
            <option value="permissions">Promjene ovlaštenja</option>
            <option value="other">Ostale promjene</option>
            {logNames.length > 0 && (
              <optgroup label="Kategorije iz dnevnika">
                {logNames.map((name) => (
                  <option key={name} value={`log:${name}`}>
                    {LOG_NAME_LABELS[name] || name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
      </div>

      <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400 mb-3">
        <span>
          {loading ? 'Učitavanje dnevnika…' : `Ukupno zapisa: ${total}`}
        </span>
        <span>
          {range.from || range.to ? `${range.from || '…'} — ${range.to || '…'}` : 'Cijeli period'}
        </span>
      </div>

      {error && (
        <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px]">
          <thead>
            <tr className="border-b border-gray-200 dark:border-gray-700">
              {['Datum i vrijeme', 'Ko', 'Šta je promijenjeno', 'Stara vrijednost', 'Nova vrijednost', 'Modul / entitet'].map((heading) => (
                <th
                  key={heading}
                  className="text-left py-2 px-3 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={6} className="py-10 px-3 text-center text-sm text-gray-600 dark:text-gray-400">
                  Nema zabilježenih promjena za odabrani period i vrstu zapisa.
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-gray-100 dark:border-gray-800 align-top">
                <td className="py-2 px-3 text-xs text-gray-700 dark:text-gray-300 whitespace-nowrap">
                  {formatDateTimeSeconds(row.created_at, 'N/A')}
                </td>
                <td className="py-2 px-3 text-xs text-gray-900 dark:text-white">
                  <div className="font-medium">{row.user_name || 'Sistem'}</div>
                  {row.user_email && (
                    <div className="text-gray-500 dark:text-gray-400">{row.user_email}</div>
                  )}
                </td>
                <td className="py-2 px-3 text-xs text-gray-800 dark:text-gray-200">
                  <div>{row.action}</div>
                  <div className="text-gray-500 dark:text-gray-400">
                    {row.category === 'permissions' ? 'Ovlaštenja' : 'Ostalo'}
                    {row.log_name ? ` · ${LOG_NAME_LABELS[row.log_name] || row.log_name}` : ''}
                  </div>
                </td>
                <td className="py-2 px-3 text-xs text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words max-w-xs">
                  {valueText(row.old_value, row.new_value)}
                </td>
                <td className="py-2 px-3 text-xs text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words max-w-xs">
                  {valueText(row.new_value, row.old_value)}
                </td>
                <td className="py-2 px-3 text-xs text-gray-700 dark:text-gray-300 break-words">
                  {row.entity || '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {lastPage > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-gray-600 disabled:opacity-40"
          >
            Prethodna
          </button>
          <span className="text-sm text-gray-600 dark:text-gray-400">
            Stranica {page} od {lastPage}
          </span>
          <button
            type="button"
            disabled={page >= lastPage || loading}
            onClick={() => setPage((current) => current + 1)}
            className="px-3 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-gray-600 disabled:opacity-40"
          >
            Sljedeća
          </button>
        </div>
      )}
    </div>
  );
}
