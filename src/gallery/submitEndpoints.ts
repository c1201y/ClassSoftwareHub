/**
 * 投稿接口。
 *
 * 这里只有一个入口：本机后端（nginx → api.classsoftwarehub.cn → csh-api）。
 *
 * 原先还挂了 https://submit.132614.xyz 作兜底，2026-11-29 实测把它下掉了：
 * 它是**另一份独立部署**的旧版实现（请求不进本机后端），分类表停在
 * system / teaching / schedule / other —— 现行六类里只有 system 能过，
 * 选「教学课堂」「办公通讯」等一律报「分类不合法」。也就是说主接口一旦
 * 连不上，兜底那条路反而会让用户撞上这个 bug，还只有四个字、无从下手。
 * 更糟的是 teaching 在那边是**合法**的，会真的落一份分类错误的草稿。
 *
 * 单入口的代价是主接口挂了就没有自动兜底；底下的 `fallback` 分支仍然会在
 * 连不上时把内容存进 localStorage，并提供「下载提交文件 / 复制 JSON / 去 GitHub」，
 * 不会丢用户填的东西。等那份旧实现更新到同一套校验，再考虑加回来。
 */
const SUBMIT_ENDPOINTS = [
  import.meta.env.VITE_CSH_API_BASE ?? 'https://api.classsoftwarehub.cn'
];

/** 单个入口的超时时间：超时后尽快切换下一个入口（只有一个入口时就是总等待上限） */
export const SUBMIT_TIMEOUT_MS = 10000;

/**
 * 返回要尝试的入口顺序。
 *
 * 老访客的 localStorage 里可能还记着已经被移除的 submit.132614.xyz ——
 * 下面的 includes() 会把不在 SUBMIT_ENDPOINTS 里的记忆直接丢掉，
 * 所以下掉一个入口不需要额外做迁移。
 */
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
