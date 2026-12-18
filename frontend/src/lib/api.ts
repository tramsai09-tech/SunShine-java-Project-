import axios, { AxiosError } from 'axios';
import type {
  AccountStatus,
  AnomalyResponse,
  AnomalyStatus,
  ApiErrorResponse,
  BulkGenerateMembersRequest,
  CommunityInsightResponse,
  CommunityPostRequest,
  CommunityPostResponse,
  CommunityRegistrationRequest,
  CommunityResponse,
  CommunityStatus,
  CommunityUpdateRequest,
  CompleteProfileRequest,
  ConsumptionReadingRequest,
  CreateManagerRequest,
  CreateMemberRequest,
  CsvImportPreviewResponse,
  EmissionReportResponse,
  FlatOption,
  ForecastResponse,
  ForgotPasswordRequest,
  GroupInstallationRequest,
  InstallationRequest,
  InstallationResponse,
  InstallationReviewRequest,
  InstallationStatus,
  InstallationSummaryPoint,
  MemberResponse,
  MonthlyTrendPoint,
  NotificationResponse,
  PageResponse,
  PersonalInsightResponse,
  PostStatus,
  ProductionReadingRequest,
  PublicStatsResponse,
  ReadingResponse,
  ReadingReviewRequest,
  ReadingReviewResponse,
  ReadingStatus,
  ResidenceRequest,
  ResidenceResponse,
  ResetPasswordRequest,
  UserProfileResponse,
} from '../types/api';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(message: string, status: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type TokenGetter = () => Promise<string | null>;

let tokenGetter: TokenGetter = async () => null;

export function configureApiClient(getToken: TokenGetter) {
  tokenGetter = getToken;
}

const http = axios.create({
  baseURL: API_BASE,
  timeout: 30000,
});

http.interceptors.request.use(async (config) => {
  const skipAuth = Boolean((config as { skipAuth?: boolean }).skipAuth);
  if (!skipAuth) {
    const token = await tokenGetter();
    if (token) {
      config.headers.set('Authorization', `Bearer ${token}`);
    }
  }
  return config;
});

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (axios.isAxiosError(err)) {
    const axErr = err as AxiosError<Partial<ApiErrorResponse>>;
    const status = axErr.response?.status ?? 0;
    const data = axErr.response?.data;
    const fallbackByStatus: Record<number, string> = {
      400: 'Invalid request input. Please check the highlighted fields.',
      401: 'Session expired or unauthorized. Please sign in again.',
      403: 'You do not have permission to perform this action.',
      404: 'Requested resource was not found.',
      409: 'Conflict detected (e.g., overlapping reading period or duplicate entry).',
      422: 'Business validation rule failed for this submission.',
    };
    const message =
      data?.message ||
      fallbackByStatus[status] ||
      (axErr.code === 'ECONNABORTED'
        ? 'Request timed out while waiting for the server. Please refresh to check if the operation completed.'
        : status === 0
          ? 'Backend server unreachable'
          : `Request failed (${status})`);
    return new ApiError(message, status, data?.fieldErrors);
  }
  return new ApiError(err instanceof Error ? err.message : 'Unexpected error', 500);
}

async function call<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    throw toApiError(err);
  }
}

export const api = {
  // Public
  async getPublicStats(): Promise<PublicStatsResponse> {
    return call(async () => {
      const { data } = await http.get<PublicStatsResponse>('/api/public/stats', {
        skipAuth: true,
      } as object);
      return data;
    });
  },

  async getPublicCommunities(): Promise<CommunityResponse[]> {
    return call(async () => {
      const { data } = await http.get<CommunityResponse[]>('/api/public/communities', {
        skipAuth: true,
      } as object);
      return data;
    });
  },

  async registerCommunity(body: CommunityRegistrationRequest): Promise<CommunityResponse> {
    return call(async () => {
      const { data } = await http.post<CommunityResponse>('/api/platform/communities', body, {
        skipAuth: true,
      } as object);
      return data;
    });
  },

  // Auth
  async forgotPassword(body: ForgotPasswordRequest): Promise<{ message: string }> {
    return call(async () => {
      const { data } = await http.post<{ message: string }>('/api/auth/forgot-password', body, {
        skipAuth: true,
      } as object);
      return data;
    });
  },

  async getMe(): Promise<UserProfileResponse> {
    return call(async () => (await http.get<UserProfileResponse>('/api/auth/me')).data);
  },

  async markPasswordChanged(): Promise<{ message: string }> {
    return call(
      async () => (await http.post<{ message: string }>('/api/auth/mark-password-changed')).data
    );
  },

  async completeProfile(body: CompleteProfileRequest): Promise<UserProfileResponse> {
    return call(
      async () => (await http.post<UserProfileResponse>('/api/auth/complete-profile', body)).data
    );
  },

  async resetPassword(body: ResetPasswordRequest): Promise<{ message: string }> {
    return call(
      async () => (await http.post<{ message: string }>('/api/auth/reset-password', body)).data
    );
  },

  // Platform Admin
  async getPlatformCommunities(
    status?: CommunityStatus,
    page = 0,
    size = 20
  ): Promise<PageResponse<CommunityResponse>> {
    return call(
      async () =>
        (
          await http.get<PageResponse<CommunityResponse>>('/api/platform/communities', {
            params: { status: status || undefined, page, size },
          })
        ).data
    );
  },

  async approveCommunity(id: number): Promise<CommunityResponse> {
    return call(
      async () => (await http.patch<CommunityResponse>(`/api/platform/communities/${id}/approve`)).data
    );
  },

  async updateCommunityStatus(id: number, status: CommunityStatus): Promise<CommunityResponse> {
    return call(
      async () =>
        (
          await http.patch<CommunityResponse>(`/api/platform/communities/${id}/status`, null, {
            params: { status },
          })
        ).data
    );
  },

  async createCommunityManager(
    communityId: number,
    body: CreateManagerRequest
  ): Promise<MemberResponse> {
    return call(
      async () =>
        (
          await http.post<MemberResponse>(`/api/platform/communities/${communityId}/manager`, body)
        ).data
    );
  },

  // Community Manager
  async getCommunityProfile(): Promise<CommunityResponse> {
    return call(async () => (await http.get<CommunityResponse>('/api/community/profile')).data);
  },

  async updateCommunityProfile(body: CommunityUpdateRequest): Promise<CommunityResponse> {
    return call(async () => (await http.put<CommunityResponse>('/api/community/profile', body)).data);
  },

  async getResidences(page = 0, size = 20): Promise<PageResponse<ResidenceResponse>> {
    return call(
      async () =>
        (
          await http.get<PageResponse<ResidenceResponse>>('/api/community/residences', {
            params: { page, size },
          })
        ).data
    );
  },

  async createResidence(body: ResidenceRequest): Promise<ResidenceResponse> {
    return call(
      async () => (await http.post<ResidenceResponse>('/api/community/residences', body)).data
    );
  },

  async getMembers(page = 0, size = 20): Promise<PageResponse<MemberResponse>> {
    return call(
      async () =>
        (
          await http.get<PageResponse<MemberResponse>>('/api/community/members', {
            params: { page, size },
          })
        ).data
    );
  },

  async createMember(body: CreateMemberRequest): Promise<MemberResponse> {
    return call(
      async () => (await http.post<MemberResponse>('/api/community/members', body)).data
    );
  },

  async importMembersCsv(file: File, commit: boolean): Promise<CsvImportPreviewResponse> {
    const form = new FormData();
    form.append('file', file);
    return call(
      async () =>
        (
          await http.post<CsvImportPreviewResponse>('/api/community/members/import', form, {
            params: { commit },
            timeout: 120000,
          })
        ).data
    );
  },

  async bulkGenerateMembers(body: BulkGenerateMembersRequest): Promise<CsvImportPreviewResponse> {
    return call(
      async () =>
        (
          await http.post<CsvImportPreviewResponse>('/api/community/members/bulk-generate', body, {
            timeout: 120000,
          })
        ).data
    );
  },

  async resetMemberPassword(id: number): Promise<MemberResponse> {
    return call(
      async () =>
        (await http.patch<MemberResponse>(`/api/community/members/${id}/reset-password`)).data
    );
  },

  async updateMemberStatus(id: number, status: AccountStatus): Promise<MemberResponse> {
    return call(
      async () =>
        (
          await http.patch<MemberResponse>(`/api/community/members/${id}/status`, null, {
            params: { status },
          })
        ).data
    );
  },

  // Installations
  async createInstallation(body: InstallationRequest): Promise<InstallationResponse> {
    return call(
      async () => (await http.post<InstallationResponse>('/api/installations', body)).data
    );
  },

  async getCommunityFlats(): Promise<FlatOption[]> {
    return call(async () => (await http.get<FlatOption[]>('/api/installations/community-flats')).data);
  },

  async createGroupInstallation(body: GroupInstallationRequest): Promise<InstallationResponse[]> {
    return call(
      async () => (await http.post<InstallationResponse[]>('/api/installations/group', body)).data
    );
  },

  async getInstallations(
    status?: InstallationStatus,
    page = 0,
    size = 20
  ): Promise<PageResponse<InstallationResponse>> {
    return call(
      async () =>
        (
          await http.get<PageResponse<InstallationResponse>>('/api/installations', {
            params: { status: status || undefined, page, size },
          })
        ).data
    );
  },

  async getMyInstallations(): Promise<InstallationResponse[]> {
    return call(
      async () => (await http.get<InstallationResponse[]>('/api/installations/my-installations')).data
    );
  },

  async getInstallation(id: number): Promise<InstallationResponse> {
    return call(async () => (await http.get<InstallationResponse>(`/api/installations/${id}`)).data);
  },

  async reviewInstallation(
    id: number,
    body: InstallationReviewRequest
  ): Promise<InstallationResponse> {
    return call(
      async () =>
        (await http.patch<InstallationResponse>(`/api/installations/${id}/review`, body)).data
    );
  },

  // Readings & Anomalies
  async submitProductionReading(
    body: ProductionReadingRequest,
    file?: File | null
  ): Promise<ReadingResponse> {
    const form = new FormData();
    form.append('reading', new Blob([JSON.stringify(body)], { type: 'application/json' }));
    if (file) form.append('file', file);
    return call(
      async () => (await http.post<ReadingResponse>('/api/readings/production', form)).data
    );
  },

  async submitConsumptionReading(
    body: ConsumptionReadingRequest,
    file?: File | null
  ): Promise<ReadingResponse> {
    const form = new FormData();
    form.append('reading', new Blob([JSON.stringify(body)], { type: 'application/json' }));
    if (file) form.append('file', file);
    return call(
      async () => (await http.post<ReadingResponse>('/api/readings/consumption', form)).data
    );
  },

  async getMyReadings(page = 0, size = 20): Promise<PageResponse<ReadingResponse>> {
    return call(
      async () =>
        (
          await http.get<PageResponse<ReadingResponse>>('/api/readings/my-readings', {
            params: { page, size },
          })
        ).data
    );
  },

  async getPendingReadings(page = 0, size = 20): Promise<PageResponse<ReadingResponse>> {
    return call(
      async () =>
        (
          await http.get<PageResponse<ReadingResponse>>('/api/readings/pending', {
            params: { page, size },
          })
        ).data
    );
  },

  async getReadings(
    status?: ReadingStatus,
    page = 0,
    size = 20
  ): Promise<PageResponse<ReadingResponse>> {
    return call(
      async () =>
        (
          await http.get<PageResponse<ReadingResponse>>('/api/readings', {
            params: { status: status || undefined, page, size },
          })
        ).data
    );
  },

  async getReading(id: number): Promise<ReadingResponse> {
    return call(async () => (await http.get<ReadingResponse>(`/api/readings/${id}`)).data);
  },

  async reviewReading(id: number, body: ReadingReviewRequest): Promise<ReadingResponse> {
    return call(
      async () => (await http.patch<ReadingResponse>(`/api/readings/${id}/review`, body)).data
    );
  },

  async getReadingHistory(id: number): Promise<ReadingReviewResponse[]> {
    return call(
      async () => (await http.get<ReadingReviewResponse[]>(`/api/readings/${id}/history`)).data
    );
  },

  async getAnomalies(
    status?: AnomalyStatus,
    page = 0,
    size = 20
  ): Promise<PageResponse<AnomalyResponse>> {
    return call(
      async () =>
        (
          await http.get<PageResponse<AnomalyResponse>>('/api/readings/anomalies', {
            params: { status: status || undefined, page, size },
          })
        ).data
    );
  },

  async updateAnomalyStatus(id: number, status: AnomalyStatus): Promise<AnomalyResponse> {
    return call(
      async () =>
        (
          await http.patch<AnomalyResponse>(`/api/readings/anomalies/${id}/status`, null, {
            params: { status },
          })
        ).data
    );
  },

  // Insights, Posts, Reports, Notifications
  async getPersonalInsights(): Promise<PersonalInsightResponse> {
    return call(
      async () => (await http.get<PersonalInsightResponse>('/api/insights/personal')).data
    );
  },

  async getCommunityInsights(from?: string, to?: string): Promise<CommunityInsightResponse> {
    return call(
      async () =>
        (
          await http.get<CommunityInsightResponse>('/api/insights/community', {
            params: { from: from || undefined, to: to || undefined },
          })
        ).data
    );
  },

  async getMonthlyTrends(from?: string, to?: string): Promise<MonthlyTrendPoint[]> {
    return call(
      async () =>
        (
          await http.get<MonthlyTrendPoint[]>('/api/insights/monthly', {
            params: { from: from || undefined, to: to || undefined },
          })
        ).data
    );
  },

  async getInstallationInsights(): Promise<InstallationSummaryPoint[]> {
    return call(
      async () => (await http.get<InstallationSummaryPoint[]>('/api/insights/installations')).data
    );
  },

  async getPersonalForecast(months = 6): Promise<ForecastResponse> {
    return call(
      async () =>
        (
          await http.get<ForecastResponse>('/api/insights/forecast/personal', {
            params: { months },
          })
        ).data
    );
  },

  async getCommunityForecast(months = 6): Promise<ForecastResponse> {
    return call(
      async () =>
        (
          await http.get<ForecastResponse>('/api/insights/forecast/community', {
            params: { months },
          })
        ).data
    );
  },

  async getPlatformForecast(months = 6): Promise<ForecastResponse> {
    return call(
      async () =>
        (
          await http.get<ForecastResponse>('/api/insights/forecast/platform', {
            params: { months },
          })
        ).data
    );
  },

  async getCommunityPosts(
    status?: PostStatus,
    page = 0,
    size = 20
  ): Promise<PageResponse<CommunityPostResponse>> {
    return call(
      async () =>
        (
          await http.get<PageResponse<CommunityPostResponse>>('/api/community-posts', {
            params: { status: status || undefined, page, size },
          })
        ).data
    );
  },

  async createCommunityPost(body: CommunityPostRequest): Promise<CommunityPostResponse> {
    return call(
      async () => (await http.post<CommunityPostResponse>('/api/community-posts', body)).data
    );
  },

  async moderateCommunityPost(id: number, status: PostStatus): Promise<CommunityPostResponse> {
    return call(
      async () =>
        (
          await http.patch<CommunityPostResponse>(`/api/community-posts/${id}/moderate`, {
            status,
          })
        ).data
    );
  },

  async getEmissionReport(from?: string, to?: string): Promise<EmissionReportResponse> {
    return call(
      async () =>
        (
          await http.get<EmissionReportResponse>('/api/reports/energy', {
            params: { from: from || undefined, to: to || undefined },
          })
        ).data
    );
  },

  async downloadEmissionReport(format: 'csv' | 'pdf', from?: string, to?: string): Promise<void> {
    const blob = await call(async () => {
      const res = await http.get<Blob>('/api/reports/energy/export', {
        params: { format, from: from || undefined, to: to || undefined },
        responseType: 'blob',
      });
      return res.data;
    });

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sunshare-energy-report.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  async getNotifications(page = 0, size = 20): Promise<PageResponse<NotificationResponse>> {
    return call(
      async () =>
        (
          await http.get<PageResponse<NotificationResponse>>('/api/notifications', {
            params: { page, size },
          })
        ).data
    );
  },

  async getUnreadNotificationCount(): Promise<number> {
    return call(
      async () =>
        (await http.get<{ unreadCount: number }>('/api/notifications/unread-count')).data.unreadCount
    );
  },

  async markNotificationRead(id: number): Promise<void> {
    await call(async () => {
      await http.patch(`/api/notifications/${id}/read`);
    });
  },
};
