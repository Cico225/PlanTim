export type ExecutionMode = 'electronic' | 'paper' | 'combined';
export type Frequency = 'daily' | 'weekly' | 'quarterly' | 'yearly' | 'as_needed';

export interface OrgActivity {
  id: number;
  title: string;
  description: string | null;
  frequency: Frequency;
  sort_order: number;
}

export interface OrgJob {
  id: number;
  title: string;
  description: string | null;
  execution_mode: ExecutionMode;
  frequency: Frequency;
  sort_order: number;
  activities: OrgActivity[];
}

export interface OrgProfile {
  id: number | null;
  user_id: number | null;
  user_name: string | null;
  is_ideal: boolean;
  department_id: number | null;
  department_name: string | null;
  job_title: string | null;
  is_locked: boolean;
  locked_at: string | null;
  unlock_requested_at: string | null;
  unlock_request_note: string | null;
  jobs: OrgJob[];
}

export interface OrgDepartment {
  id: number;
  name: string;
}

export interface OrgWorkerRow {
  id: number;
  user_id: number;
  user_name: string | null;
  department_id: number | null;
  department_name: string | null;
  job_title: string | null;
  is_locked: boolean | number;
  locked_at: string | null;
  unlock_requested_at: string | null;
  unlock_request_note: string | null;
  jobs_count: number;
}

export interface JobInput {
  title: string;
  description?: string | null;
  execution_mode: ExecutionMode;
  frequency: Frequency;
  user_id?: number;
}

export interface ActivityInput {
  title: string;
  description?: string | null;
  frequency: Frequency;
}

export const EXECUTION_MODES: { id: ExecutionMode; label: string; hint: string }[] = [
  { id: 'electronic', label: 'Elektronski', hint: 'U sistemu' },
  { id: 'paper', label: 'Papirno', hint: 'Na papiru' },
  { id: 'combined', label: 'Kombinovano', hint: 'Sistem i papir' },
];

export const FREQUENCIES: { id: Frequency; label: string }[] = [
  { id: 'daily', label: 'Svakodnevno' },
  { id: 'weekly', label: 'Sedmično' },
  { id: 'quarterly', label: 'Kvartalno' },
  { id: 'yearly', label: 'Godišnje' },
  { id: 'as_needed', label: 'Po potrebi' },
];

export function executionLabel(mode: ExecutionMode): string {
  return EXECUTION_MODES.find((item) => item.id === mode)?.label ?? mode;
}

export function frequencyLabel(frequency: Frequency): string {
  return FREQUENCIES.find((item) => item.id === frequency)?.label ?? frequency;
}
