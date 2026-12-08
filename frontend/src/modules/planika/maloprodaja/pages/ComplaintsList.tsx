import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiChevronLeft, FiChevronRight, FiPlus, FiSearch } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { retailComplaintsService } from '@/services/retailComplaintsService';
import {
  ComplaintCapabilities,
  ComplaintStatus,
  RetailComplaint,
} from '@/types/retail-complaints';
import { ComplaintStatusBadge, getComplaintPhaseLabel } from '../components/ComplaintStatusUI';
import { formatDate } from '@/utils/dateFormat';

const PER_PAGE = 40;
const CURRENT_YEAR = new Date().getFullYear();

type Area = 'unos' | 'obrada';

export default function ComplaintsList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [complaints, setComplaints] = useState<RetailComplaint[]>([]);
  const [capabilities, setCapabilities] = useState<ComplaintCapabilities | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [searchDraft, setSearchDraft] = useState('');
  const [year, setYear] = useState(String(CURRENT_YEAR));
  const [storeId, setStoreId] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [lastPage, setLastPage] = useState(1);
  const [counts, setCounts] = useState({ all: 0, zaprimljena: 0, odobrena: 0, odbijena: 0 });

  const requestedTab = searchParams.get('tab');
  const activeTab: Area = requestedTab === 'obrada' ? 'obrada' : 'unos';
  const canStore = Boolean(capabilities?.can_store || capabilities?.can_create);
  const canOffice = Boolean(capabilities?.can_office || capabilities?.can_review);
  const isOffice = activeTab === 'obrada' && canOffice;

  useEffect(() => {
    if (!capabilities) return;
    if (activeTab === 'obrada' && !canOffice && canStore) {
      setSearchParams({ tab: 'unos' }, { replace: true });
    }
    if (activeTab === 'unos' && !canStore && canOffice) {
      setSearchParams({ tab: 'obrada' }, { replace: true });
    }
  }, [activeTab, canOffice, canStore, capabilities, setSearchParams]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        setLoading(true);
        const [caps, list] = await Promise.all([
          retailComplaintsService.getCapabilities(),
          retailComplaintsService.list({
            status: statusFilter !== 'all' ? statusFilter : undefined,
            search: search.trim() || undefined,
            for_review: activeTab === 'obrada' ? true : undefined,
            page,
            per_page: PER_PAGE,
            year,
            store_id: storeId ? Number(storeId) : undefined,
          }),
        ]);
        if (cancelled) return;
        setCapabilities(caps);
        setComplaints(list.data || []);
        setCounts(list.counts || { all: 0, zaprimljena: 0, odobrena: 0, odbijena: 0 });
        setTotal(list.meta?.total || 0);
        setLastPage(list.meta?.last_page || 1);
      } catch {
        if (!cancelled) toast.error('Greška pri učitavanju reklamacija');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [statusFilter, activeTab, search, page, year, storeId]);

  const switchArea = (area: Area) => {
    setPage(1);
    setStatusFilter('all');
    setStoreId('');
    setSearchParams({ tab: area });
  };

  const statusOptions = [
    { value: 'all', label: 'Sve', count: counts.all },
    { value: 'zaprimljena', label: 'Zaprimljena', count: counts.zaprimljena },
    { value: 'odobrena', label: 'Odobrena', count: counts.odobrena },
    { value: 'odbijena', label: 'Odbijena', count: counts.odbijena },
  ];

  const from = total === 0 ? 0 : (page - 1) * PER_PAGE + 1;
  const to = Math.min(page * PER_PAGE, total);
  const accent = isOffice ? 'indigo' : 'amber';

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            to="/planika/retail"
            className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
          >
            ← Maloprodaja
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-gray-900 dark:text-white">Reklamacije</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Prodavnica unosi zahtjev. Direkcija vidi sve prodavnice i donosi odluku.
          </p>
        </div>
        {capabilities?.can_create && !isOffice && (
          <Link
            to="/planika/retail/reklamacije/nova?tab=unos"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-600"
          >
            <FiPlus size={16} />
            Nova reklamacija
          </Link>
        )}
      </div>

      {(canStore || canOffice) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {canStore && (
            <button
              type="button"
              onClick={() => switchArea('unos')}
              className={`rounded-xl border px-4 py-3 text-left transition ${
                !isOffice
                  ? 'border-amber-400 bg-amber-50 shadow-sm dark:border-amber-500/60 dark:bg-amber-950/30'
                  : 'border-gray-200 bg-white hover:border-amber-300 dark:border-dark-600 dark:bg-dark-800'
              }`}
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                Prodavnica
              </p>
              <p className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">Unos i svoja prodavnica</p>
              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                Zaposleni vidi i unosi samo reklamacije svoje prodavnice.
              </p>
            </button>
          )}
          {canOffice && (
            <button
              type="button"
              onClick={() => switchArea('obrada')}
              className={`rounded-xl border px-4 py-3 text-left transition ${
                isOffice
                  ? 'border-indigo-400 bg-indigo-50 shadow-sm dark:border-indigo-500/60 dark:bg-indigo-950/30'
                  : 'border-gray-200 bg-white hover:border-indigo-300 dark:border-dark-600 dark:bg-dark-800'
              }`}
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                Direkcija
              </p>
              <p className="mt-1 text-sm font-semibold text-gray-900 dark:text-white">Sve prodavnice i odluke</p>
              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                Pregled poslanih zahtjeva, odobrenje ili odbijanje.
              </p>
            </button>
          )}
        </div>
      )}

      <div
        className={`overflow-hidden rounded-xl border bg-white dark:bg-dark-800 ${
          isOffice ? 'border-indigo-200 dark:border-indigo-900' : 'border-amber-200 dark:border-amber-900'
        }`}
      >
        <div
          className={`flex flex-col gap-2 border-b px-3 py-2 sm:flex-row sm:items-center ${
            isOffice
              ? 'border-indigo-100 bg-indigo-50/70 dark:border-indigo-900 dark:bg-indigo-950/20'
              : 'border-amber-100 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/20'
          }`}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setSearch(searchDraft.trim());
            }}
            className="flex min-w-0 flex-1 gap-2"
          >
            <div className="relative min-w-0 flex-1">
              <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
              <input
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                placeholder="Broj, kupac, artikal, račun, prodavnica"
                className="w-full rounded-lg border border-gray-200 bg-white py-1.5 pl-8 pr-2 text-sm dark:border-dark-600 dark:bg-dark-900"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-gray-700 ring-1 ring-gray-200 dark:bg-dark-700 dark:text-gray-200 dark:ring-dark-600"
            >
              Traži
            </button>
          </form>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-sm dark:border-dark-600 dark:bg-dark-900"
            >
              <option value={String(CURRENT_YEAR)}>{CURRENT_YEAR}</option>
              <option value={String(CURRENT_YEAR - 1)}>{CURRENT_YEAR - 1}</option>
              <option value={String(CURRENT_YEAR - 2)}>{CURRENT_YEAR - 2}</option>
              <option value="all">Sve godine</option>
            </select>
            {isOffice && (capabilities?.stores?.length || 0) > 0 && (
              <select
                value={storeId}
                onChange={(e) => {
                  setStoreId(e.target.value);
                  setPage(1);
                }}
                className="max-w-[180px] rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-sm dark:border-dark-600 dark:bg-dark-900"
              >
                <option value="">Sve prodavnice</option>
                {capabilities?.stores?.map((store) => (
                  <option key={store.id} value={store.id}>
                    {store.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 px-3 py-2">
          {statusOptions.map((option) => {
            const active = statusFilter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setStatusFilter(option.value);
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                  active
                    ? accent === 'indigo'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-amber-500 text-white'
                    : 'bg-gray-100 text-gray-600 dark:bg-dark-700 dark:text-gray-300'
                }`}
              >
                {option.label}
                <span className={active ? 'opacity-80' : 'text-gray-400'}>{option.count}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div
              className={`h-8 w-8 animate-spin rounded-full border-4 border-t-transparent ${
                isOffice ? 'border-indigo-500' : 'border-amber-500'
              }`}
            />
          </div>
        ) : complaints.length === 0 ? (
          <p className="px-3 py-10 text-center text-sm text-gray-500">Nema reklamacija za ovaj pregled.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500 dark:bg-dark-900/60 dark:text-gray-400">
                <tr>
                  <th className="px-3 py-2 font-semibold">Broj</th>
                  <th className="px-3 py-2 font-semibold">Datum</th>
                  <th className="px-3 py-2 font-semibold">Prodavnica</th>
                  <th className="px-3 py-2 font-semibold">Kupac</th>
                  <th className="px-3 py-2 font-semibold">Artikal</th>
                  <th className="px-3 py-2 font-semibold">Faza</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-dark-700">
                {complaints.map((complaint) => (
                  <tr key={complaint.id} className="hover:bg-gray-50 dark:hover:bg-dark-700/40">
                    <td className="px-3 py-1.5">
                      <Link
                        to={`/planika/retail/reklamacije/${complaint.id}?tab=${activeTab}`}
                        className={`font-semibold ${isOffice ? 'text-indigo-700 dark:text-indigo-300' : 'text-amber-800 dark:text-amber-300'}`}
                      >
                        {complaint.complaint_number}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-gray-600 dark:text-gray-300">
                      {formatDate(complaint.created_at)}
                    </td>
                    <td className="max-w-[140px] truncate px-3 py-1.5 text-gray-700 dark:text-gray-200">
                      {complaint.store_name || '—'}
                    </td>
                    <td className="max-w-[180px] truncate px-3 py-1.5 text-gray-900 dark:text-white">
                      {complaint.customer_name}
                    </td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-gray-600 dark:text-gray-300">
                      {complaint.article_code || '—'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-xs text-gray-500">
                      {getComplaintPhaseLabel(complaint)}
                    </td>
                    <td className="px-3 py-1.5">
                      <ComplaintStatusBadge status={complaint.status as ComplaintStatus} size="sm" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 border-t border-gray-100 px-3 py-2 text-xs text-gray-500 dark:border-dark-700">
          <span>
            {from}–{to} od {total}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              className="rounded-md p-1.5 hover:bg-gray-100 disabled:opacity-40 dark:hover:bg-dark-700"
            >
              <FiChevronLeft size={16} />
            </button>
            <span>
              {page} / {lastPage}
            </span>
            <button
              type="button"
              disabled={page >= lastPage}
              onClick={() => setPage((value) => value + 1)}
              className="rounded-md p-1.5 hover:bg-gray-100 disabled:opacity-40 dark:hover:bg-dark-700"
            >
              <FiChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
