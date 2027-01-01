import { inject } from 'vue';
import enUS from '../Strings/en-US/Resources';
import zhCN from '../Strings/zh-CN/Resources';
import { toTraditional } from '../../gallery/zhTw';

export type Locale = 'en-US' | 'zh-CN' | 'zh-TW';
export type I18nValues = Record<string, string | number | boolean | null | undefined>;
export type ResourceMap = Record<string, string>;
export type ResourceBundle = Record<Locale, ResourceMap>;

export interface I18n {
  locale: Locale;
  t: (key: string, values?: I18nValues) => string;
}

export const i18nKey = Symbol.for('WinUIonWeb.i18n');

/** 繁中（台湾）资源由简体资源经 OpenCC 转换得到 */
const toTwMap = (map: ResourceMap): ResourceMap => {
  const out: ResourceMap = {};
  for (const key of Object.keys(map)) out[key] = toTraditional(map[key]);
  return out;
};

export const componentResources: ResourceBundle = {
  'en-US': enUS,
  'zh-CN': zhCN,
  'zh-TW': toTwMap(zhCN)
};

export const normalizeLocale = (locale?: string): Locale => {
  const normalized = (locale || 'en-US').toLowerCase();
  if (normalized.startsWith('zh')) {
    return /^zh[-_](tw|hk|mo|hant)/.test(normalized) ? 'zh-TW' : 'zh-CN';
  }
  return 'en-US';
};

const format = (value: string, values?: I18nValues) => {
  if (!values) return value;
  return value.replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? ''));
};

export const createI18n = (locale = navigator.language, extraResources?: Partial<ResourceBundle>): I18n => {
  const currentLocale = normalizeLocale(locale);
  const extraFor = (loc: Locale): ResourceMap | undefined => {
    const direct = extraResources?.[loc];
    if (direct) return direct;
    if (loc === 'zh-TW' && extraResources?.['zh-CN']) return toTwMap(extraResources['zh-CN'] as ResourceMap);
    return undefined;
  };
  const currentResources = {
    ...componentResources[currentLocale],
    ...extraFor(currentLocale)
  };
  const fallbackResources = {
    ...componentResources['en-US'],
    ...extraResources?.['en-US']
  };

  const t = (key: string, values?: I18nValues) => {
    const value = currentResources[key] ?? fallbackResources[key] ?? key;
    return format(value, values);
  };

  return {
    locale: currentLocale,
    t
  };
};

export const useI18n = () => inject(i18nKey, createI18n('en-US'));
