import { apiService } from '@/services/api';
import type { ActivityInput, JobInput, OrgDepartment, OrgProfile, OrgWorkerRow } from './types';

interface DataResponse<T> {
  data: T;
}

interface MeResponse {
  data: OrgProfile;
  can_review: boolean;
}

export const orgSchemeService = {
  departments: () => apiService.get<DataResponse<OrgDepartment[]>>('/planika/org-sema/departments'),
  me: () => apiService.get<MeResponse>('/planika/org-sema/me'),
  saveMe: (body: { department_id: number; job_title: string }) =>
    apiService.put<DataResponse<OrgProfile>>('/planika/org-sema/me', body),
  lock: () => apiService.post<DataResponse<OrgProfile>>('/planika/org-sema/me/lock'),
  requestUnlock: (note: string) =>
    apiService.post<DataResponse<OrgProfile>>('/planika/org-sema/me/unlock-request', { note }),
  createJob: (body: JobInput) => apiService.post('/planika/org-sema/jobs', body),
  updateJob: (id: number, body: JobInput) => apiService.put(`/planika/org-sema/jobs/${id}`, body),
  deleteJob: (id: number) => apiService.delete(`/planika/org-sema/jobs/${id}`),
  createActivity: (jobId: number, body: ActivityInput) =>
    apiService.post(`/planika/org-sema/jobs/${jobId}/activities`, body),
  updateActivity: (id: number, body: ActivityInput) =>
    apiService.put(`/planika/org-sema/activities/${id}`, body),
  deleteActivity: (id: number) => apiService.delete(`/planika/org-sema/activities/${id}`),
  people: () => apiService.get<DataResponse<{ id: number; name: string | null }[]>>('/planika/org-sema/people'),
  review: () => apiService.get<DataResponse<OrgWorkerRow[]>>('/planika/org-sema/review'),
  worker: (userId: number) =>
    apiService.get<DataResponse<OrgProfile>>(`/planika/org-sema/review/${userId}`),
  saveWorker: (userId: number, body: { department_id: number; job_title: string }) =>
    apiService.put<DataResponse<OrgProfile>>(`/planika/org-sema/review/${userId}`, body),
  unlock: (userId: number) =>
    apiService.post<DataResponse<OrgProfile>>(`/planika/org-sema/review/${userId}/unlock`),
  moveJob: (jobId: number, targetUserId: number) =>
    apiService.post(`/planika/org-sema/jobs/${jobId}/move`, { target_user_id: targetUserId }),
  compare: (left: number, right: number) =>
    apiService.get<{ left: OrgProfile; right: OrgProfile }>('/planika/org-sema/compare', { left, right }),
  ideal: () => apiService.get<DataResponse<OrgProfile>>('/planika/org-sema/ideal'),
  createIdealJob: (body: JobInput) => apiService.post('/planika/org-sema/ideal/jobs', body),
  copyToIdeal: (jobId: number) => apiService.post(`/planika/org-sema/jobs/${jobId}/copy-to-ideal`),
};
