import { buildApiUrl } from './utils';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type RequestOptions = {
  method?: HttpMethod;
  body?: unknown;
  signal?: AbortSignal;
};

async function requestJson<T>(path: string, { method = 'GET', body, signal }: RequestOptions = {}): Promise<T> {
  const response = await fetch(buildApiUrl(path), {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(errorText || `Request failed with status ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export type StaffRole = 'OWNER' | 'MANAGER' | 'STAFF' | string;

export interface StaffMember {
  id: string;
  email: string;
  role: StaffRole;
  name?: string | null;
  invitedAt?: string | null;
  joinedAt?: string | null;
  status?: 'active' | 'invited' | 'inactive';
}

export interface FetchStaffResponse {
  staff: StaffMember[];
}

export async function fetchStaff(signal?: AbortSignal): Promise<FetchStaffResponse> {
  return requestJson<FetchStaffResponse>('/api/staff', { signal });
}

export interface InviteStaffPayload {
  email: string;
  role: StaffRole;
  name?: string;
}

export interface InviteStaffResponse {
  ok: boolean;
  member?: StaffMember;
}

export async function inviteStaff(payload: InviteStaffPayload): Promise<InviteStaffResponse> {
  return requestJson<InviteStaffResponse>('/api/staff/invite', {
    method: 'POST',
    body: payload,
  });
}

export interface UpdateStaffRolePayload {
  role: StaffRole;
}

export async function updateStaffRole(staffId: string, payload: UpdateStaffRolePayload): Promise<{ member: StaffMember }> {
  return requestJson<{ member: StaffMember }>(`/api/staff/${staffId}`, {
    method: 'PATCH',
    body: payload,
  });
}
