const config = import.meta.env;

function httpsOrigin(value: string | undefined): string | null {
  try {
    const url = new URL(value ?? '');
    return url.protocol === 'https:' && (value === url.origin || value === `${url.origin}/`) ? url.origin : null;
  } catch {
    return null;
  }
}

const siteOrigin = httpsOrigin(config.VITE_ADMIN_SITE_ORIGIN ?? 'https://classsoftwarehub.cn');
const apiOrigin = location.origin === siteOrigin ? httpsOrigin(config.VITE_ADMIN_API_ORIGIN) : null;
const adminBase = apiOrigin ? `${apiOrigin}/api/contribute` : null;
export const adminLoginUrl = adminBase ? `${adminBase}/login` : null;
export const adminRepo = 'https://github.com/c1201y/ClassSoftwareHub';
export const githubAppEditor = (id: string) => `${adminRepo}/edit/main/${encodeURIComponent('软件数据')}/apps/${encodeURIComponent(id)}.json`;

export class AdminApiError extends Error {
  constructor(readonly code: string) { super(code); }
}

async function request<T>(path: string, method = 'GET', body?: object): Promise<T> {
  if (!adminBase) throw new AdminApiError('unavailable');
  let response: Response;
  try {
    response = await fetch(`${adminBase}${path}`, {
      method, credentials: 'include', redirect: 'error', cache: 'no-store',
      signal: AbortSignal.timeout(35_000),
      ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {})
    });
  } catch {
    throw new AdminApiError('network');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new AdminApiError(response.status === 401 ? 'unauthenticated' : data?.code ?? 'github');
  if (!data || typeof data !== 'object') throw new AdminApiError('github');
  return data as T;
}

export interface AdminFile { sha: string; text: string }
export async function getAdminSession() {
  const data = await request<{ login: string }>('/session');
  if (typeof data.login !== 'string' || !/^[a-z0-9][a-z0-9-]{0,38}$/i.test(data.login)) throw new AdminApiError('github');
  return data;
}
export const logoutAdmin = () => request<{ ok: boolean }>('/logout', 'POST');
export async function loadAdminFile(id: string) {
  const data = await request<AdminFile>(`/apps/${encodeURIComponent(id)}`);
  if (typeof data.sha !== 'string' || !/^[0-9a-f]{40}$/.test(data.sha) || typeof data.text !== 'string') throw new AdminApiError('github');
  return data;
}
export async function createAdminPullRequest(data: { id: string; sha: string; text: string; reason: string }) {
  const { url } = await request<{ url: string }>('/pull-requests', 'POST', data);
  if (typeof url !== 'string' || !/^https:\/\/github\.com\/c1201y\/classsoftwarehub\/pull\/\d+$/i.test(url)) {
    throw new AdminApiError('github');
  }
  return url;
}
