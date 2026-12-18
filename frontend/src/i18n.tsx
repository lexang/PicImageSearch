import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { APP_CONFIG } from "./config";
import type { Locale } from "./routes";

const STORAGE_KEY = "snaptrace_locale";

function detectInitialLocale(): Locale {
  if (typeof window === "undefined") return "zh";
  const params = new URLSearchParams(window.location.search);
  const queryLang = params.get("lang")?.toLowerCase();
  if (queryLang === "en" || queryLang === "zh") {
    return queryLang;
  }
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "zh") {
      return saved;
    }
  } catch {
    // 忽略隐私模式下 localStorage 限制
  }
  const browserLang = (navigator.language || "zh").toLowerCase();
  return browserLang.startsWith("zh") ? "zh" : "en";
}

export interface EngineLocalizedCopy {
  name: string;
  description: string;
}

const ENGINE_COPY: Record<Locale, Record<string, EngineLocalizedCopy>> = {
  zh: {
    bing: {
      name: "Bing 视觉搜索",
      description: "微软通用以图搜图，覆盖商品、人物、风景与全球网页来源。",
    },
    baidu: {
      name: "百度识图",
      description: "中文互联网通用识图，擅长同图精准溯源、壁纸与商品资料查找。",
    },
    copyseeker: {
      name: "Copyseeker",
      description: "跨站图片来源与相似网页追踪，支持最佳主题猜测。",
    },
    yandex: {
      name: "Yandex 识图",
      description: "海外高召回通用以图搜图，擅长相似图、壁纸与摄影构图检索。",
    },
    tineye: {
      name: "TinEye",
      description: "专注图片版权追踪与最早出现网页的反向检索。",
    },
    saucenao: {
      name: "SauceNAO",
      description: "插画、画师与作品高精度溯源（公开安全模式自动过滤敏感内容）。",
    },
    tracemoe: {
      name: "TraceMoe",
      description: "动画/番剧截图精准定位到具体集数与秒级时间点。",
    },
    animetrace: {
      name: "AnimeTrace",
      description: "二次元角色与出处识别，并标注图中角色位置。",
    },
    ascii2d: {
      name: "Ascii2D",
      description: "基于色彩与特征的插画检索，适合二次裁剪过的配图。",
    },
    iqdb: {
      name: "IQDB",
      description: "多图库二次元相似图聚合查询。",
    },
    google_lens: {
      name: "Google Lens",
      description: "Google 通用视觉搜索（需服务端配置有效 NID Cookie 后可用）。",
    },
  },
  en: {
    bing: {
      name: "Bing Visual",
      description: "Microsoft general reverse search for web pages, products, landmarks, and photos.",
    },
    baidu: {
      name: "Baidu Image",
      description: "Broad Chinese web visual index with strong exact-match page discovery.",
    },
    copyseeker: {
      name: "Copyseeker",
      description: "Cross-site image source tracker with webpage backlinks and best-guess labels.",
    },
    yandex: {
      name: "Yandex Images",
      description: "High-recall visual similarity engine for photography, wallpapers, and portraits.",
    },
    tineye: {
      name: "TinEye",
      description: "Copyright and attribution reverse search with historical crawl dates.",
    },
    saucenao: {
      name: "SauceNAO",
      description: "High-precision artwork and illustrator lookup (Safe Mode enabled).",
    },
    tracemoe: {
      name: "TraceMoe",
      description: "Pinpoints anime episodes and exact second-level timestamps from screenshots.",
    },
    animetrace: {
      name: "AnimeTrace",
      description: "Detects anime characters with bounding boxes and source series.",
    },
    ascii2d: {
      name: "Ascii2D",
      description: "Color and feature-based illustration lookup, effective on cropped artwork.",
    },
    iqdb: {
      name: "IQDB",
      description: "Multi-gallery anime and illustration similarity aggregator.",
    },
    google_lens: {
      name: "Google Lens",
      description: "Google visual search (available when configured on the server).",
    },
  },
};

export function localizeEngine(
  locale: Locale,
  key: string,
  fallbackName: string,
  fallbackDesc = ""
): EngineLocalizedCopy {
  const entry = ENGINE_COPY[locale]?.[key];
  if (entry) return entry;
  return { name: fallbackName, description: fallbackDesc };
}

/** 面向双语 UI 的核心词典 */
export const MESSAGES = {
  zh: {
    brandSubtitle: "多引擎聚合以图搜图",
    safeModeBadge: "安全过滤已开",
    safeModeTitle: "已自动过滤成人及敏感来源，保障安全浏览体验",
    switchLangLabel: "EN",
    switchLangTitle: "Switch to English",
    tabUpload: "上传图片 / 粘贴截图",
    tabUrl: "图片链接搜图",
    fillSample: "填入示例图片链接体验",
    dropTitle: "点击选择图片，或将图片拖拽到此处",
    pasteHint: "支持直接 Ctrl+V 粘贴截图",
    uploadSubHint: "JPG / PNG / WebP / GIF · 本地自动压缩 · 不永久存储图片",
    sizePrefix: "尺寸",
    optimizedSize: "已自动优化上传体积：",
    fileSizeLabel: "体积",
    changeImage: "更换图片",
    removeImage: "移除",
    urlInputLabel: "输入公开可访问的图片直链（http:// 或 https://）",
    clearBtn: "清空",
    selectEnginesLabel: "选择搜索引擎",
    quickPresetsLabel: "快捷场景：",
    presetGeneral: "通用以图搜图",
    presetCopyright: "版权与原图溯源",
    presetAnime: "插画 / 动漫截图",
    engineDisabledTag: "未启用",
    startSearch: "开始多引擎以图搜图",
    searchingBtn: "正在并发检索中（结果实时流式返回）...",
    stopSearch: "停止检索",
    errInvalidFileType: "请选择有效的图片文件（支持 JPG、PNG、WebP、GIF）。",
    errRawTooLarge: "原始图片过大（超过 20MB），请先裁剪后再上传。",
    errCompressedTooLarge: "压缩后仍超过服务端限制，请换一张较小的图片。",
    errImageProcess: "图片处理失败，请重试。",
    errKeepOneEngine: "请至少保留 1 个搜索引擎。",
    errMaxEngines: (max: number) => `为保障响应速度，单次最多同时选择 ${max} 个引擎。`,
    errNeedFile: "请先上传本地图片，或直接按 Ctrl+V 粘贴截图。",
    errNeedUrl: "请输入以 http:// 或 https:// 开头的公开图片链接。",
    errNeedTurnstile: "请先完成下方人机安全验证。",
    errTurnstileMissingKey: "后端已开启人机验证，但前端尚未配置 VITE_TURNSTILE_SITE_KEY。",
    backendOfflinePrefix: "连接后端服务失败",
    backendOfflineSuffix: "，请确认 FastAPI 后端已启动并检查 API 地址配置。",
    progressSummary: (done: number, total: number, count: number) =>
      `检索进度：${done} / ${total} 个引擎完成 · 共找到 ${count} 条结果`,
    otherEnginesRunning: "其余引擎检索中...",
    allResultsTab: "全部结果",
    bestGuessLabel: "可能匹配的主题：",
    engineFailedTitle: "暂时未能返回结果",
    noResultTitle: "当前筛选条件下暂无匹配结果",
    noResultTip:
      "建议尝试：切换到其他场景预设（如“版权与原图溯源”或“插画 / 动漫截图”），或裁剪掉图片周围无关边框后重新检索。",
    exactMatchBadge: "同图精准匹配",
    similarityPrefix: "相似度",
    noPreview: "暂无预览图",
    characterRegion: "角色识别区域",
    similarFallbackTitle: "相似图片",
    authorPrefix: "作者：",
    episodeLabel: (ep: string | number) => `第 ${ep} 集`,
    visitSource: "访问来源页",
    fullImage: "原图",
    videoClip: "视频片段",
    adSponsorLabel: "赞助商广告",
    adTopPlaceholder: "顶部横幅广告位（建议 728×90 / 自适应）",
    adMidPlaceholder: "结果区上方广告位（自适应信息流）",
    adBottomPlaceholder: "页脚上方横幅广告位（自适应）",
    adPreviewSuffix: "（预览占位：生产环境配置 VITE_ADSENSE_CLIENT 后自动生效）",
    cachedTooltip: "命中缓存，极速返回",
    footerBuiltWith: "基于 PicImageSearch 开源引擎构建 · 仅作聚合检索导航使用",
    backToSearch: "返回以图搜图首页",
    explorePagesTitle: "按场景直达专属搜图入口",
  },
  en: {
    brandSubtitle: "Multi-Engine Reverse Image Search",
    safeModeBadge: "Safe Mode On",
    safeModeTitle: "Adult sources and explicit matches are filtered automatically",
    switchLangLabel: "中文",
    switchLangTitle: "切换为简体中文",
    tabUpload: "Upload / Paste Image",
    tabUrl: "Search by Image URL",
    fillSample: "Try sample image URL",
    dropTitle: "Click to upload an image, or drag and drop it here",
    pasteHint: "Press Ctrl+V / Cmd+V to paste screenshots",
    uploadSubHint: "JPG / PNG / WebP / GIF · Client-side resize · No permanent storage",
    sizePrefix: "Dimensions",
    optimizedSize: "Auto-optimized size: ",
    fileSizeLabel: "Size",
    changeImage: "Replace",
    removeImage: "Remove",
    urlInputLabel: "Enter a publicly accessible image URL (http:// or https://)",
    clearBtn: "Clear",
    selectEnginesLabel: "Search Engines",
    quickPresetsLabel: "Presets:",
    presetGeneral: "General Search",
    presetCopyright: "Copyright & Source",
    presetAnime: "Anime & Artwork",
    engineDisabledTag: "Off",
    startSearch: "Search Across Selected Engines",
    searchingBtn: "Searching in parallel (streaming results live)...",
    stopSearch: "Stop",
    errInvalidFileType: "Please choose a valid image file (JPG, PNG, WebP, or GIF).",
    errRawTooLarge: "Image is too large (over 20 MB). Please crop or resize it first.",
    errCompressedTooLarge: "Image still exceeds the server upload limit after compression.",
    errImageProcess: "Failed to process this image. Please try another file.",
    errKeepOneEngine: "Please keep at least 1 search engine selected.",
    errMaxEngines: (max: number) => `Select up to ${max} engines per search for fast responses.`,
    errNeedFile: "Upload an image or press Ctrl+V / Cmd+V to paste a screenshot first.",
    errNeedUrl: "Please enter a valid public image URL starting with http:// or https://.",
    errNeedTurnstile: "Please complete the human verification check below.",
    errTurnstileMissingKey:
      "Human verification is enabled on the backend, but VITE_TURNSTILE_SITE_KEY is not set.",
    backendOfflinePrefix: "Cannot reach search API",
    backendOfflineSuffix: ". Please verify the backend service is running and VITE_API_BASE_URL is configured.",
    progressSummary: (done: number, total: number, count: number) =>
      `Progress: ${done} / ${total} engines finished · ${count} matches found`,
    otherEnginesRunning: "Waiting for remaining engines...",
    allResultsTab: "All Results",
    bestGuessLabel: "Best guess:",
    engineFailedTitle: "could not return results",
    noResultTitle: "No matches found under the current filter",
    noResultTip:
      "Try switching presets (such as Copyright & Source or Anime & Artwork), or crop out surrounding borders and search again.",
    exactMatchBadge: "Exact Match",
    similarityPrefix: "Match",
    noPreview: "No preview",
    characterRegion: "Character region",
    similarFallbackTitle: "Similar Image",
    authorPrefix: "Artist: ",
    episodeLabel: (ep: string | number) => `Ep. ${ep}`,
    visitSource: "Visit Page",
    fullImage: "Image",
    videoClip: "Preview Clip",
    adSponsorLabel: "Advertisement",
    adTopPlaceholder: "Top Leaderboard Ad Slot (728×90 / Responsive)",
    adMidPlaceholder: "In-Feed Ad Slot Above Results (Responsive)",
    adBottomPlaceholder: "Footer Banner Ad Slot (Responsive)",
    adPreviewSuffix: " (Preview placeholder: activates when VITE_ADSENSE_CLIENT is set)",
    cachedTooltip: "Served from cache",
    footerBuiltWith: "Powered by PicImageSearch open-source SDK · Reverse search aggregator",
    backToSearch: "Back to Reverse Image Search",
    explorePagesTitle: "Dedicated Search Tools by Use Case",
  },
} as const;

export type Messages = (typeof MESSAGES)[Locale];

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  t: Messages;
  brandName: string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(detectInitialLocale);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
  }, [locale]);

  const value = useMemo<I18nContextValue>(() => {
    const customName = APP_CONFIG.customSiteName;
    const brandName = customName || (locale === "zh" ? "图寻 SnapTrace" : "SnapTrace");
    return {
      locale,
      setLocale,
      toggleLocale: () => setLocale(locale === "zh" ? "en" : "zh"),
      t: MESSAGES[locale],
      brandName,
    };
  }, [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used inside I18nProvider");
  }
  return ctx;
}
