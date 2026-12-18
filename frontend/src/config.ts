/** 前端站点与变现配置（来源于构建期环境变量 VITE_*） */

const rawApiBase = (import.meta.env.VITE_API_BASE_URL || "").trim();

export const APP_CONFIG = {
  /** 留空时由双语模块自动展示「图寻 SnapTrace / SnapTrace」，填写后强制使用自定义品牌名 */
  customSiteName: (import.meta.env.VITE_SITE_NAME || "").trim(),
  siteName: (import.meta.env.VITE_SITE_NAME || "SnapTrace").trim(),
  contactEmail: (import.meta.env.VITE_CONTACT_EMAIL || "contact@example.com").trim(),
  apiBaseUrl: rawApiBase.replace(/\/+$/, ""),
  adsenseClient: (import.meta.env.VITE_ADSENSE_CLIENT || "").trim(),
  adSlots: {
    top: (import.meta.env.VITE_ADSENSE_SLOT_TOP || "").trim(),
    mid: (import.meta.env.VITE_ADSENSE_SLOT_MID || "").trim(),
    bottom: (import.meta.env.VITE_ADSENSE_SLOT_BOTTOM || "").trim(),
  },
  showAdPlaceholders:
    String(import.meta.env.VITE_SHOW_AD_PLACEHOLDERS || "false").toLowerCase() === "true",
  turnstileSiteKey: (import.meta.env.VITE_TURNSTILE_SITE_KEY || "").trim(),
};

export function buildApiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return APP_CONFIG.apiBaseUrl ? `${APP_CONFIG.apiBaseUrl}${normalized}` : normalized;
}
