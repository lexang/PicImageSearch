import { useEffect, useRef } from "react";
import { APP_CONFIG } from "../config";
import { useI18n } from "../i18n";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

interface AdSlotProps {
  slotId: string;
  label?: string;
  minHeightClass?: string;
  className?: string;
}

let adsenseScriptInjected = false;

function ensureAdsenseScript(client: string): void {
  if (adsenseScriptInjected || typeof document === "undefined") return;
  const existing = document.querySelector<HTMLScriptElement>(
    'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]'
  );
  if (existing) {
    adsenseScriptInjected = true;
    return;
  }
  const script = document.createElement("script");
  script.async = true;
  script.crossOrigin = "anonymous";
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
    client
  )}`;
  document.head.appendChild(script);
  adsenseScriptInjected = true;
}

/**
 * 生产级广告位组件：
 * - 配置了 VITE_ADSENSE_CLIENT 与 slotId 时自动加载标准 AdSense 响应式单元；
 * - 未配置时默认不占位，仅在 VITE_SHOW_AD_PLACEHOLDERS=true 时展示尺寸预览。
 */
export function AdSlot({
  slotId,
  label = "Ad Slot",
  minHeightClass = "min-h-[96px]",
  className = "",
}: AdSlotProps) {
  const { t } = useI18n();
  const pushedRef = useRef(false);
  const enabled = Boolean(APP_CONFIG.adsenseClient && slotId);

  useEffect(() => {
    if (!enabled || pushedRef.current) return;
    ensureAdsenseScript(APP_CONFIG.adsenseClient);
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
      pushedRef.current = true;
    } catch {
      // AdSense 被拦截或脚本尚未就绪时静默忽略
    }
  }, [enabled]);

  if (enabled) {
    return (
      <div
        className={`mx-auto w-full overflow-hidden rounded-xl border border-slate-200/70 bg-white/70 p-2 text-center ${minHeightClass} ${className}`}
        aria-label={t.adSponsorLabel}
      >
        <div className="mb-1 text-[10px] tracking-wider text-slate-400">{t.adSponsorLabel}</div>
        <ins
          className="adsbygoogle block"
          style={{ display: "block" }}
          data-ad-client={APP_CONFIG.adsenseClient}
          data-ad-slot={slotId}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    );
  }

  if (!APP_CONFIG.showAdPlaceholders) {
    return null;
  }

  return (
    <div
      className={`mx-auto flex w-full items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-100/80 px-4 py-3 text-xs text-slate-500 ${minHeightClass} ${className}`}
    >
      <span>
        {label}
        {t.adPreviewSuffix}
      </span>
    </div>
  );
}
