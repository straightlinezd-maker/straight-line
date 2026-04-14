import AsyncStorage from '@react-native-async-storage/async-storage';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const API_BASE = `${BACKEND_URL}/api`;

let accessToken: string | null = null;
let refreshTokenStr: string | null = null;

export async function initTokens() {
  accessToken = await AsyncStorage.getItem('access_token');
  refreshTokenStr = await AsyncStorage.getItem('refresh_token');
}

export async function setTokens(access: string, refresh: string) {
  accessToken = access;
  refreshTokenStr = refresh;
  await AsyncStorage.setItem('access_token', access);
  await AsyncStorage.setItem('refresh_token', refresh);
}

export async function clearTokens() {
  accessToken = null;
  refreshTokenStr = null;
  await AsyncStorage.removeItem('access_token');
  await AsyncStorage.removeItem('refresh_token');
}

export function getAccessToken() {
  return accessToken;
}

async function tryRefresh(): Promise<boolean> {
  if (!refreshTokenStr) return false;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshTokenStr }),
    });
    if (res.ok) {
      const data = await res.json();
      accessToken = data.access_token;
      await AsyncStorage.setItem('access_token', data.access_token);
      return true;
    }
  } catch {}
  return false;
}

export async function apiFetch(path: string, options: RequestInit = {}): Promise<any> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  let res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401 && refreshTokenStr) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      headers['Authorization'] = `Bearer ${accessToken}`;
      res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    }
  }

  if (!res.ok) {
    const errData = await res.json().catch(() => ({ detail: 'Request failed' }));
    const detail = errData.detail;
    let message: string;
    if (typeof detail === 'string') message = detail;
    else if (Array.isArray(detail)) message = detail.map((e: any) => e?.msg || JSON.stringify(e)).join(' ');
    else message = JSON.stringify(detail) || 'Request failed';
    throw new Error(message);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/pdf')) {
    return res;
  }
  return res.json();
}

export const api = {
  login: (email: string, password: string) =>
    apiFetch('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),

  register: (data: any) =>
    apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(data) }),

  me: () => apiFetch('/auth/me'),

  // Users
  getUsers: () => apiFetch('/users'),
  updateUserStatus: (id: string, status: string) =>
    apiFetch(`/users/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),
  updateUserRole: (id: string, role: string) =>
    apiFetch(`/users/${id}/role`, { method: 'PUT', body: JSON.stringify({ role }) }),
  deleteUser: (id: string) =>
    apiFetch(`/users/${id}`, { method: 'DELETE' }),

  // Boats
  getBoats: () => apiFetch('/boats'),
  getBoat: (id: string) => apiFetch(`/boats/${id}`),
  createBoat: (data: any) =>
    apiFetch('/boats', { method: 'POST', body: JSON.stringify(data) }),
  updateBoat: (id: string, data: any) =>
    apiFetch(`/boats/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteBoat: (id: string) =>
    apiFetch(`/boats/${id}`, { method: 'DELETE' }),

  // Photos
  uploadPhotos: (boatId: string, photos: string[]) =>
    apiFetch(`/boats/${boatId}/photos`, { method: 'POST', body: JSON.stringify({ photos }) }),
  deletePhoto: (boatId: string, photoId: string) =>
    apiFetch(`/boats/${boatId}/photos/${photoId}`, { method: 'DELETE' }),
  setCoverPhoto: (boatId: string, photoId: string) =>
    apiFetch(`/boats/${boatId}/photos/${photoId}/cover`, { method: 'PUT' }),

  // Reservations
  createReservation: (data: any) =>
    apiFetch('/reservations', { method: 'POST', body: JSON.stringify(data) }),
  getReservations: () => apiFetch('/reservations'),
  getMyReservations: () => apiFetch('/reservations/my'),
  updateReservationStatus: (id: string, status: string) =>
    apiFetch(`/reservations/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }),

  // Stats
  getStats: () => apiFetch('/stats'),

  // PDF
  getBoatPdfUrl: (boatId: string) => `${API_BASE}/boats/${boatId}/pdf`,
};
