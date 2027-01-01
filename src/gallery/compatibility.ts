// ⚠️ 边界必须说清楚：浏览器**拿不到**真实硬件信息（CPU 型号、内存、
//    显卡），UA 上报的系统也声明不了全部情况（比如 ARM 版 Windows 会在
//      兼容 / 不兼容 / 无法确定

/** 浏览器能识别出的系统族 */
export type PlatformFamily = 'windows' | 'macos' | 'linux' | 'android' | 'ios' | 'unknown';

/** 探测结果 */
export interface DeviceProfile {
  family: PlatformFamily;
  /** 人类可读的系统名，如「Windows 11」「macOS」 */
  label: string;
  /** 主版本号，识别不出时为 null（如 Windows 识别不出就 null） */
  majorVersion: number | null;
  /** 架构：'x64' | 'arm64' | null（识别不出） */
  arch: string | null;
  /** 是否为触屏 / 手机形态（用屏幕宽度 + 触点数粗判） */
  mobile: boolean;
  /** 界面文案使用的设备形态 */
  form: 'phone' | 'tablet' | 'desktop' | 'device';
}

/** 兼容结论 */
export type CompatVerdict = 'ok' | 'no' | 'unknown';

export interface CompatResult {
  verdict: CompatVerdict;
  /** 命中的是哪个平台 key（platforms.json 里的） */
  platform: PlatformFamily;
  /** 解释性文案的 i18n key */
  reasonKey: string;
  /** 插值参数 */
  reasonParams?: Record<string, string | number>;
}

export function detectDevice(): DeviceProfile {
  const ua = navigator.userAgent;
  const uaData = (navigator as { userAgentData?: { platform?: string; mobile?: boolean } }).userAgentData;
  const platformHint = (uaData?.platform || navigator.platform || '').toLowerCase();
  const tvLike = /Android TV|Google ?TV|Smart-?TV|HbbTV|NetCast|Tizen|WebOS|BRAVIA|AFT[A-Z0-9]|Roku|AppleTV/i.test(ua);
  const wideViewport = (window.innerWidth || window.screen?.width || 0) >= 1280;

  const mobile =
    uaData?.mobile === true ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ||
    (window.matchMedia?.('(pointer: coarse)').matches === true && window.innerWidth <= 820);

  const android = ua.match(/Android\s+([\d.]+)/i);
  if (android) {
    return {
      family: 'android',
      label: `Android ${android[1]}`,
      majorVersion: Number(android[1].split('.')[0]) || null,
      arch: /arm64|aarch64/i.test(ua) ? 'arm64' : /x86_64/i.test(ua) ? 'x64' : null,
      mobile: true,
      form: tvLike || wideViewport ? 'device' : /Mobile/i.test(ua) ? 'phone' : 'tablet'
    };
  }

  const ios = ua.match(/(?:iPhone|iPad|iPod).*?OS\s+([\d_]+)/i);
  const iosLike = /iPad|iPhone|iPod/.test(ua) || (platformHint.includes('mac') && navigator.maxTouchPoints > 1);
  if (ios || iosLike) {
    const ver = ios ? ios[1].replace(/_/g, '.') : '';
    const tablet = /iPad/.test(ua) || (!/iPhone|iPod/.test(ua) && navigator.maxTouchPoints > 1);
    return {
      family: 'ios',
      label: ver ? `iOS ${ver}` : 'iOS',
      majorVersion: ver ? Number(ver.split('.')[0]) || null : null,
      arch: /arm64|aarch64/i.test(ua) ? 'arm64' : null,
      mobile: true,
      form: tablet ? 'tablet' : 'phone'
    };
  }

  if (/Windows/i.test(ua) || platformHint.includes('win')) {
    const nt = ua.match(/Windows NT\s+([\d.]+)/i);
    const ntMajor = nt ? Number(nt[1].split('.')[0]) : null;
    return {
      family: 'windows',
      label: nt ? `Windows NT ${nt[1]}` : 'Windows',
      majorVersion: ntMajor,
      arch: /ARM64|aarch64/i.test(ua) ? 'arm64' : /Win64|x64|WOW64/i.test(ua) ? 'x64' : null,
      mobile: false,
      form: tvLike ? 'device' : 'desktop'
    };
  }

  const mac = ua.match(/Mac OS X\s+([\d_.]+)/i);
  if (mac || platformHint.includes('mac')) {
    const ver = mac ? mac[1].replace(/_/g, '.') : '';
    return {
      family: 'macos',
      label: ver ? `macOS ${ver}` : 'macOS',
      majorVersion: ver ? Number(ver.split('.')[0]) || null : null,
      arch: /ARM64|aarch64/i.test(ua) ? 'arm64' : 'x64',
      mobile: false,
      form: tvLike ? 'device' : 'desktop'
    };
  }

  if (/Linux/i.test(ua) || platformHint.includes('linux')) {
    return {
      family: 'linux',
      label: 'Linux',
      majorVersion: null,
      arch: /aarch64|arm64/i.test(ua) ? 'arm64' : /x86_64|x64/i.test(ua) ? 'x64' : null,
      mobile: false,
      form: tvLike ? 'device' : 'desktop'
    };
  }

  return { family: 'unknown', label: '', majorVersion: null, arch: null, mobile, form: 'device' };
}

/**
 * 判断一个软件是否兼容当前设备。
 *
 */
export function checkCompat(platforms: string[] | undefined, device: DeviceProfile): CompatResult {
  if (!platforms || platforms.length === 0) {
    return { verdict: 'unknown', platform: device.family, reasonKey: 'compat.no-platform-data' };
  }

  if (device.family === 'unknown') {
    return { verdict: 'unknown', platform: 'unknown', reasonKey: 'compat.unknown-os' };
  }

  if (platforms.includes('web')) {
    return { verdict: 'ok', platform: device.family, reasonKey: 'compat.web-app' };
  }

  if (platforms.includes(device.family)) {
    return {
      verdict: 'ok',
      platform: device.family,
      reasonKey:
        device.form === 'phone'
          ? 'compat.match.phone'
          : device.form === 'tablet'
            ? 'compat.match.tablet'
            : device.form === 'device'
              ? 'compat.match.device'
              : 'compat.match',
      reasonParams: { os: device.label || device.family }
    };
  }

  return {
    verdict: 'no',
    platform: device.family,
    reasonKey: 'compat.mismatch',
    reasonParams: { os: device.label || device.family }
  };
}

const PLATFORM_LABEL: Record<string, string> = {
  windows: 'Windows',
  macos: 'macOS',
  linux: 'Linux',
  android: 'Android',
  ios: 'iOS',
  web: '网页'
};

export function platformNames(platforms: string[] | undefined): string[] {
  if (!platforms) return [];
  return platforms.map((p) => PLATFORM_LABEL[p] ?? p);
}
