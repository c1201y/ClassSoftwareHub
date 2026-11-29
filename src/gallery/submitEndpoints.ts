/**
 * 投稿接口，按顺序试。
 *
 * 第一个是本机后端（nginx → api.classsoftwarehub.cn → csh-api）。它的 ALLOWED_ORIGIN
 * 必须覆盖访客实际打开的域名 —— 主域名、两个镜像和旧主域名都在里面，
 * 少一个，从那个域名打开的投稿页就会被浏览器挡在 CORS 预检上。
 *
 * 第二个是备用接口。它跑的是旧版校验（分类表还停在 teaching / schedule / other），
 * 前端下拉里的现行分类在它那边会被判「分类不合法」，所以只能当兜底：
 * 主接口连不上时才值得让访客去撞它。
 */
const SUBMIT_ENDPOINTS = [
  import.meta.env.VITE_CSH_API_BASE ?? 'https://api.classsoftwarehub.cn',
  'https://submit.132614.xyz'
];

/** 单个入口的超时时间：超时后尽快切换下一个入口，避免用户长时间等待（两个入口最坏 20 秒） */
export const SUBMIT_TIMEOUT_MS = 10000;

/** 记住上次成功的入口，下次优先试它 */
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
