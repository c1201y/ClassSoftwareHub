// 两套接口都启用：独立 API 域名 + 当前站点同源 /api（由站点 Nginx 反代到 csh-api）。
// 某些网络下 api.classsoftwarehub.cn 的 TLS 握手会概率性失败，同源入口能直接兜底。
// 不要再把 submit.132614.xyz / cshapi.132614.xyz 加回来：那两个是旧版独立部署的 Worker，
// 分类表停在 system/schedule/teaching/other，现行六类里只有「系统工具」能过，其余一律「分类不合法」。
const SAME_ORIGIN = typeof window !== 'undefined' && /^https?:$/i.test(window.location.protocol)
  ? window.location.origin
  : '';
const SUBMIT_ENDPOINTS = [
  import.meta.env.VITE_CSH_API_BASE ?? 'https://api.classsoftwarehub.cn',
  SAME_ORIGIN
].filter((item, index, list) => !!item && list.indexOf(item) === index);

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
