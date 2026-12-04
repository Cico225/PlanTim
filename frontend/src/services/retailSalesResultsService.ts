import { apiService } from './api';

export interface SalesPeriod {
  year: number;
  month: number;
  label: string;
}

export interface SalesPeer {
  count: number;
  achievement: number;
  par_kom: number;
  upt: number;
  avg_receipt: number;
  receipts: number;
  turnover_net: number;
}

export interface SalesPayLine {
  key: string;
  label: string;
  amount: number;
  hint?: string | null;
}

export interface SalesPay {
  result_category: 'A' | 'B' | 'C' | null;
  position_type: 'manager' | 'seller';
  category_addon: number;
  stimulation: number;
  variable: number;
  total: number;
  kp: number | null;
  kp_source: 'worker' | 'store' | 'company' | null;
  has_profile: boolean;
  lines: SalesPayLine[];
  note: string | null;
}

export interface SalesWorker {
  id: number;
  worker_key: string;
  worker_name: string;
  store_name: string;
  position: string | null;
  position_group: 'manager' | 'deputy' | 'seller';
  position_label: string;
  turnover_gross: number;
  turnover_net: number;
  plan_net: number;
  achievement: number | null;
  pairs: number;
  pieces: number;
  par_kom: number;
  upt: number;
  receipts: number;
  avg_receipt: number;
  linked: boolean;
  rank: number | null;
  group_count: number;
  day_count: number;
  pay: SalesPay;
  comparison?: {
    position: SalesPeer | null;
    store: SalesPeer | null;
  };
}

export interface SalesOverview {
  workers_count: number;
  stores_count: number;
  plan_met: number;
  below_plan: number;
  no_plan: number;
  avg_achievement: number;
  team_achievement: number;
  unlinked: number;
  totals: {
    turnover_gross: number;
    turnover_net: number;
    plan_net: number;
    pairs: number;
    pieces: number;
    receipts: number;
  };
  buckets: { key: string; label: string; count: number }[];
  pay?: {
    addon: number;
    stimulation: number;
    variable: number;
    categories: { A: number; B: number; C: number; none: number };
  };
  by_position: {
    group: string;
    label: string;
    count: number;
    plan_met: number;
    avg_achievement: number;
    avg_upt: number;
    avg_par_kom: number;
    avg_receipt: number;
  }[];
}

export interface SalesDashboard {
  can_manage: boolean;
  periods: SalesPeriod[];
  period: SalesPeriod | null;
  my_worker_key: string | null;
  mine?: SalesWorker[];
  workers?: SalesWorker[];
  overview?: SalesOverview | null;
  stores?: string[];
}

export interface SalesDay {
  date: string;
  label: string;
  weekday: string;
  turnover_gross: number;
  turnover_net: number;
  pairs: number;
  pieces: number;
  receipts: number;
  par_kom: number;
  upt: number;
  cumulative_net: number;
  cumulative_achievement: number | null;
  pace_net: number | null;
}

export interface SalesDays {
  worker_key: string;
  plan_net: number;
  days_in_month: number;
  days_with_sales: number;
  has_daily: boolean;
  days: SalesDay[];
}

export interface SalesUploadResult {
  message: string;
  rows_count: number;
  workers_count: number;
  stores_count: number;
  linked: number;
  unlinked: number;
  periods: SalesPeriod[];
  errors: { row?: number; sheet?: string; message: string }[];
}

export const retailSalesResultsService = {
  get: (params?: { year?: number; month?: number }) =>
    apiService.get<SalesDashboard>('/retail/sales-results', params),
  days: (year: number, month: number, workerKey: string) =>
    apiService.get<SalesDays>('/retail/sales-results/days', { year, month, worker_key: workerKey }),
  upload: (file: File, onProgress?: (p: number) => void) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiService.upload<SalesUploadResult>('/retail/sales-results/upload', fd, onProgress);
  },
};
