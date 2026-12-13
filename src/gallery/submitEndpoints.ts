const SUBMIT_ENDPOINTS = [
  import.meta.env.VITE_CSH_API_BASE ?? 'https://api.classsoftwarehub.cn'
];

/** 单个入口的超时时间：超时后尽快切换下一个入口（只有一个入口时就是总等待上限） */
export const SUBMIT_TIMEOUT_MS = 10000;

const ENDPOINT_CACHE_KEY = 'csh-submit-endpoint';
export function orderedEndpoints(): string[] {
  let remembered = '';
  try {
    remembered = window.localStorage.getItem(ENDPOINT_CACHE_KEY) ?? '';
  } catch {
    remembered = '';
  }
  if (!remembered || !SUBMIT_ENDPOINTS.includes(remembered)) return SUBMIT_ENDPOINTS;
  return [remembered, ...SUBMIT_ENDPOINTS.filter((item) => item !== remembered)];
}

export function rememberEndpoint(base: string) {
  try {
    window.localStorage.setItem(ENDPOINT_CACHE_KEY, base);
  } catch {
    // 隐私模式等场景写不进去，忽略
  }
}
