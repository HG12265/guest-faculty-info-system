import { QueryClient, useQuery } from '@tanstack/react-query';
import { useSession } from '../store/session';

export class ApiError extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string>, public code?: string) {
    super(message);
  }
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: (count, error) => count < 1 && (!(error instanceof ApiError) || error.status >= 500) },
  },
});

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown; blob?: boolean; public?: boolean };

export const apiBase = `${import.meta.env.BASE_URL.replace(/\/+$/, '')}/api`;
export const apiUrl = (path: string) => `${apiBase}${path.startsWith('/') ? '' : '/'}${path}`;

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, blob, public: isPublic, ...request } = options;
  const session = useSession.getState().session;
  const headers = new Headers(request.headers);
  if (session && !isPublic) headers.set('Authorization', `Bearer ${session.token}`);
  if (body !== undefined && !(body instanceof FormData)) headers.set('Content-Type', 'application/json');
  let response;
  try {
    response = await fetch(apiUrl(path), {
      ...request, headers, body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new ApiError(503, 'The portal could not reach the server. Try again.');
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    if (response.status === 401 && !isPublic && session && useSession.getState().session?.token === session.token) logout();
    throw new ApiError(response.status, payload.message || 'The request could not be completed.', payload.fields, payload.code);
  }
  if (response.status === 204) return undefined as T;
  return (blob ? await response.blob() : await response.json()) as T;
}

export function logout() {
  useSession.getState().clearSession();
  queryClient.clear();
}

export function useUniversity() {
  return useQuery({
    queryKey: ['branding'], queryFn: ({ signal }) => api<{ university: string }>('/config', { public: true, signal }),
    staleTime: Infinity
  }).data?.university ?? 'University Academic Affairs';
}

export const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'The request could not be completed.';
export const fileBody = (file: File) => { const form = new FormData(); form.append('file', file); return form; };

export async function downloadFile(path: string, filename: string) {
  const file = await api<Blob>(path, { blob: true });
  const url = URL.createObjectURL(file);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
