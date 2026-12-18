import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  ImageOff,
  Loader2,
  Sparkles,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { localizeEngine, useI18n } from "../i18n";
import type { EngineInfo, EngineSearchOutcome, SearchResultItem } from "../types";

interface ResultGridProps {
  enginesCatalog: EngineInfo[];
  requestedEngines: string[];
  outcomes: Record<string, EngineSearchOutcome>;
  isSearching: boolean;
  uploadedPreviewUrl: string | null;
}

/** 安全外部缩略图：自带 no-referrer 防盗链与破图兜底 */
function SafeThumbnail({
  src,
  alt,
  source,
  fallbackText,
}: {
  src: string;
  alt: string;
  source: string;
  fallbackText: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-slate-100 p-3 text-center text-slate-400">
        <ImageOff className="h-6 w-6" />
        <span className="mt-1.5 line-clamp-1 text-[11px]">{source || fallbackText}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
    />
  );
}

/** AnimeTrace 识别框预览：直接在前端 Canvas 绘制归一化红框 */
function BoundingBoxPreview({
  imageUrl,
  box,
  emptyLabel,
}: {
  imageUrl: string | null;
  box?: number[];
  emptyLabel: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!imageUrl || !box || box.length !== 4 || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      const maxW = 360;
      const scale = Math.min(1, maxW / Math.max(img.width, 1));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(img, 0, 0, w, h);

      const [x1, y1, x2, y2] = box;
      const left = Math.min(x1, x2) * w;
      const top = Math.min(y1, y2) * h;
      const bw = Math.abs(x2 - x1) * w;
      const bh = Math.abs(y2 - y1) * h;

      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = Math.max(2, Math.round(w * 0.008));
      ctx.strokeRect(left, top, bw, bh);
    };
    img.src = imageUrl;
  }, [imageUrl, box]);

  if (!imageUrl) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-100 text-xs text-slate-400">
        {emptyLabel}
      </div>
    );
  }

  return <canvas ref={canvasRef} className="h-full w-full bg-slate-900/5 object-contain" />;
}

function ResultCard({
  engineName,
  item,
  uploadedPreviewUrl,
}: {
  engineName: string;
  item: SearchResultItem;
  uploadedPreviewUrl: string | null;
}) {
  const { t } = useI18n();

  const hostname = useMemo(() => {
    if (!item.url) return item.source || "";
    try {
      return new URL(item.url).hostname.replace(/^www\./, "");
    } catch {
      return item.source || "";
    }
  }, [item.url, item.source]);

  const characters = item.extra.characters;
  const hasCharacters = Array.isArray(characters) && characters.length > 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs transition hover:border-blue-300 hover:shadow-md">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        {hasCharacters && item.extra.box ? (
          <BoundingBoxPreview
            imageUrl={uploadedPreviewUrl}
            box={item.extra.box}
            emptyLabel={t.characterRegion}
          />
        ) : (
          <SafeThumbnail
            src={item.thumbnail || item.image_url}
            alt={item.title || t.similarFallbackTitle}
            source={hostname || engineName}
            fallbackText={t.noPreview}
          />
        )}

        <span className="absolute top-2 left-2 rounded-lg bg-slate-900/75 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
          {engineName}
        </span>

        {item.extra.exact_match ? (
          <span className="absolute top-2 right-2 rounded-lg bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white shadow-xs">
            {t.exactMatchBadge}
          </span>
        ) : item.similarity !== null ? (
          <span className="absolute top-2 right-2 rounded-lg bg-blue-600/90 px-2 py-0.5 text-[11px] font-semibold text-white">
            {t.similarityPrefix} {item.similarity}%
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        <h3 className="line-clamp-2 text-sm font-semibold text-slate-900">
          {item.title || t.similarFallbackTitle}
        </h3>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          {hostname && <span className="truncate font-medium text-slate-600">{hostname}</span>}
          {item.size && <span>· {item.size}</span>}
          {item.author && (
            <span>
              · {t.authorPrefix}
              {item.author}
            </span>
          )}
          {item.extra.episode && <span>· {t.episodeLabel(String(item.extra.episode))}</span>}
          {item.extra.timestamp && <span>· {String(item.extra.timestamp)}</span>}
        </div>

        {hasCharacters && (
          <ul className="mt-2 space-y-1 rounded-lg bg-slate-50 p-2 text-xs text-slate-700">
            {characters.slice(0, 4).map((c, idx) => (
              <li key={`${c.name}-${idx}`} className="truncate">
                <span className="font-semibold text-slate-900">{c.name}</span>
                {c.work && <span className="text-slate-500"> · {c.work}</span>}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-600"
            >
              {t.visitSource}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          {item.image_url && item.image_url !== item.url && (
            <a
              href={item.image_url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              {t.fullImage}
            </a>
          )}
          {item.extra.video && (
            <a
              href={String(item.extra.video)}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center justify-center rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 transition hover:bg-blue-100"
            >
              {t.videoClip}
            </a>
          )}
        </div>
      </div>
    </article>
  );
}

export function ResultGrid({
  enginesCatalog,
  requestedEngines,
  outcomes,
  isSearching,
  uploadedPreviewUrl,
}: ResultGridProps) {
  const { locale, t } = useI18n();
  const [activeTab, setActiveTab] = useState<string>("all");

  useEffect(() => {
    setActiveTab("all");
  }, [requestedEngines]);

  const nameMap = useMemo(
    () =>
      Object.fromEntries(
        enginesCatalog.map((e) => [e.key, localizeEngine(locale, e.key, e.name).name])
      ),
    [enginesCatalog, locale]
  );

  const orderedOutcomes = useMemo(
    () => requestedEngines.map((key) => outcomes[key]).filter(Boolean),
    [requestedEngines, outcomes]
  );

  const bestGuesses = useMemo(() => {
    const list: string[] = [];
    for (const o of orderedOutcomes) {
      const guess = o.meta?.best_guess;
      if (guess && !list.includes(guess)) list.push(guess);
    }
    return list;
  }, [orderedOutcomes]);

  const flattenedItems = useMemo(() => {
    const cards: Array<{ engineKey: string; engineName: string; item: SearchResultItem }> = [];
    for (const o of orderedOutcomes) {
      if (activeTab !== "all" && o.engine !== activeTab) continue;
      const localizedName = nameMap[o.engine] || o.name;
      for (const item of o.items) {
        cards.push({ engineKey: o.engine, engineName: localizedName, item });
      }
    }
    return cards;
  }, [orderedOutcomes, activeTab, nameMap]);

  if (requestedEngines.length === 0) return null;

  const finishedCount = orderedOutcomes.length;
  const totalCount = requestedEngines.length;
  const totalResults = orderedOutcomes.reduce((acc, o) => acc + o.items.length, 0);

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-slate-900">
            {t.progressSummary(finishedCount, totalCount, totalResults)}
          </div>
          {isSearching && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {t.otherEnginesRunning}
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("all")}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              activeTab === "all"
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            }`}
          >
            {t.allResultsTab} ({totalResults})
          </button>

          {requestedEngines.map((key) => {
            const outcome = outcomes[key];
            const label = nameMap[key] || outcome?.name || key;
            const isActive = activeTab === key;

            if (!outcome) {
              return (
                <span
                  key={key}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-medium text-blue-700"
                >
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {label}
                </span>
              );
            }

            const isError = outcome.status === "error" || outcome.status === "timeout";
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  isActive
                    ? "border-blue-600 bg-blue-600 text-white"
                    : isError
                      ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                      : outcome.items.length > 0
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {isError ? (
                  outcome.status === "timeout" ? (
                    <Clock className="h-3.5 w-3.5" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5" />
                  )
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                <span>{label}</span>
                <span>({outcome.items.length})</span>
                {outcome.cached && (
                  <span title={t.cachedTooltip} className="inline-flex items-center">
                    <Zap className="h-3 w-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {bestGuesses.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs">
            <span className="inline-flex items-center gap-1 font-medium text-slate-600">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              {t.bestGuessLabel}
            </span>
            {bestGuesses.map((guess) => (
              <span
                key={guess}
                className="rounded-full bg-amber-50 px-2.5 py-0.5 font-medium text-amber-800 ring-1 ring-amber-200"
              >
                {guess}
              </span>
            ))}
          </div>
        )}
      </div>

      {activeTab !== "all" && outcomes[activeTab]?.error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <div className="font-semibold">
              {nameMap[activeTab] || outcomes[activeTab].name} {t.engineFailedTitle}
            </div>
            <div className="mt-0.5 text-xs text-amber-800">{outcomes[activeTab].error}</div>
          </div>
        </div>
      )}

      {flattenedItems.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {flattenedItems.map((entry, index) => (
            <ResultCard
              key={`${entry.engineKey}-${entry.item.url}-${entry.item.thumbnail}-${index}`}
              engineName={entry.engineName}
              item={entry.item}
              uploadedPreviewUrl={uploadedPreviewUrl}
            />
          ))}
        </div>
      ) : !isSearching ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
          <div className="text-base font-semibold text-slate-800">{t.noResultTitle}</div>
          <p className="mt-1.5 text-xs text-slate-500">{t.noResultTip}</p>
        </div>
      ) : null}
    </section>
  );
}
