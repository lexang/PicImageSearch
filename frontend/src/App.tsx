import { AlertTriangle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchEnginesConfig, streamReverseSearch } from "./api/search";
import { AdSlot } from "./components/AdSlot";
import { Header } from "./components/Header";
import { PrivacyPage } from "./components/PrivacyPage";
import { ResultGrid } from "./components/ResultGrid";
import { SearchBox, type SearchInputMode } from "./components/SearchBox";
import { SeoSections } from "./components/SeoSections";
import { APP_CONFIG } from "./config";
import { useI18n } from "./i18n";
import { normalizeRoutePath, ROUTE_LIST, ROUTES, type RoutePath } from "./routes";
import type { EngineInfo, EngineSearchOutcome, ServerLimits } from "./types";
import type { PreparedImage } from "./utils/imageCompress";

const FALLBACK_ENGINES: EngineInfo[] = [
  {
    key: "bing",
    name: "Bing Visual",
    category: "general",
    description: "Microsoft general reverse image search",
    default_enabled: true,
    requires_credential: false,
    available: true,
    supports_url: true,
    supports_file: true,
  },
  {
    key: "baidu",
    name: "Baidu Image",
    category: "general",
    description: "Chinese general reverse image search",
    default_enabled: true,
    requires_credential: false,
    available: true,
    supports_url: true,
    supports_file: true,
  },
  {
    key: "copyseeker",
    name: "Copyseeker",
    category: "copyright",
    description: "Cross-site image source tracker",
    default_enabled: true,
    requires_credential: false,
    available: true,
    supports_url: true,
    supports_file: true,
  },
  {
    key: "yandex",
    name: "Yandex Images",
    category: "general",
    description: "High-recall visual similarity search",
    default_enabled: true,
    requires_credential: false,
    available: true,
    supports_url: true,
    supports_file: true,
  },
];

const DEFAULT_LIMITS: ServerLimits = {
  max_upload_bytes: 5 * 1024 * 1024,
  max_engines_per_request: 6,
  engine_timeout_seconds: 22,
  safe_mode: true,
  turnstile_required: false,
};

function pickPresetForRoute(
  path: RoutePath,
  catalog: EngineInfo[],
  maxEngines: number
): string[] {
  const availableKeys = new Set(catalog.filter((e) => e.available).map((e) => e.key));
  const preferred = ROUTES[path].presetEngines.filter((k) => availableKeys.has(k));
  if (preferred.length > 0) {
    return preferred.slice(0, maxEngines);
  }
  const defaults = catalog.filter((e) => e.default_enabled && e.available).map((e) => e.key);
  return defaults.slice(0, maxEngines);
}

export function App() {
  const { locale, t, brandName } = useI18n();

  const [currentPath, setCurrentPath] = useState<RoutePath>(() =>
    normalizeRoutePath(window.location.pathname)
  );

  const [engines, setEngines] = useState<EngineInfo[]>(FALLBACK_ENGINES);
  const [limits, setLimits] = useState<ServerLimits>(DEFAULT_LIMITS);
  const [selectedEngines, setSelectedEngines] = useState<string[]>(() =>
    ROUTES[normalizeRoutePath(window.location.pathname)].presetEngines
  );
  const [backendWarning, setBackendWarning] = useState<string | null>(null);

  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [requestedEngines, setRequestedEngines] = useState<string[]>([]);
  const [outcomes, setOutcomes] = useState<Record<string, EngineSearchOutcome>>({});
  const [lastPreviewUrl, setLastPreviewUrl] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const routeMeta = ROUTES[currentPath];

  // 同步浏览器前进/后退
  useEffect(() => {
    const onPopState = () => {
      const next = normalizeRoutePath(window.location.pathname);
      setCurrentPath(next);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // 动态同步 SEO <title> 与 <meta name="description">
  useEffect(() => {
    document.title = routeMeta.title[locale];
    const descEl = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (descEl) {
      descEl.content = routeMeta.description[locale];
    }
    const ogTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
    if (ogTitle) {
      ogTitle.content = routeMeta.title[locale];
    }
    const ogDesc = document.querySelector<HTMLMetaElement>('meta[property="og:description"]');
    if (ogDesc) {
      ogDesc.content = routeMeta.description[locale];
    }
  }, [routeMeta, locale]);

  // 切换路由时按该落地页自动调整默认引擎组合
  useEffect(() => {
    if (routeMeta.isStaticDoc) return;
    const preset = pickPresetForRoute(currentPath, engines, limits.max_engines_per_request);
    if (preset.length > 0) {
      setSelectedEngines(preset);
    }
  }, [currentPath, engines, limits.max_engines_per_request, routeMeta.isStaticDoc]);

  // 拉取后端可用引擎与服务端安全限制
  useEffect(() => {
    const controller = new AbortController();
    fetchEnginesConfig(controller.signal)
      .then((data) => {
        setEngines(data.engines);
        setLimits(data.limits);
        setBackendWarning(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const msg = err instanceof Error ? err.message : "";
        setBackendWarning(`${t.backendOfflinePrefix}${msg ? ` (${msg})` : ""}${t.backendOfflineSuffix}`);
      });
    return () => controller.abort();
  }, [t.backendOfflinePrefix, t.backendOfflineSuffix]);

  const navigate = useCallback((path: RoutePath) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, "", path);
    }
    setCurrentPath(path);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsSearching(false);
  }, []);

  const handleStartSearch = useCallback(
    async ({
      mode,
      preparedImage,
      imageUrl,
      turnstileToken,
    }: {
      mode: SearchInputMode;
      preparedImage: PreparedImage | null;
      imageUrl: string;
      turnstileToken: string;
    }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setSearchError(null);
      setOutcomes({});
      setRequestedEngines([...selectedEngines]);
      setLastPreviewUrl(mode === "file" ? preparedImage?.previewUrl || null : imageUrl || null);
      setIsSearching(true);

      try {
        await streamReverseSearch({
          file: mode === "file" ? preparedImage?.file : null,
          url: mode === "url" ? imageUrl : undefined,
          engines: selectedEngines,
          turnstileToken: turnstileToken || undefined,
          signal: controller.signal,
          onEngineResult: (outcome) => {
            setOutcomes((prev) => ({
              ...prev,
              [outcome.engine]: outcome,
            }));
          },
        });
      } catch (err) {
        if (controller.signal.aborted) return;
        setSearchError(err instanceof Error ? err.message : "Search failed");
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setIsSearching(false);
        }
      }
    },
    [selectedEngines]
  );

  return (
    <div id="top" className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header safeMode={limits.safe_mode} currentPath={currentPath} onNavigate={navigate} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-16 sm:px-6">
        {/* 落地页专属 Hero 标题与副标题 */}
        <section className="mb-6 text-center">
          <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200/70">
            {routeMeta.badge[locale]}
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            {routeMeta.h1[locale]}
          </h1>
          <p className="mx-auto mt-2.5 max-w-2xl text-sm text-slate-600 sm:text-base">
            {routeMeta.subtitle[locale]}
          </p>
        </section>

        {routeMeta.isStaticDoc ? (
          <PrivacyPage onNavigate={navigate} />
        ) : (
          <>
            <AdSlot
              slotId={APP_CONFIG.adSlots.top}
              label={t.adTopPlaceholder}
              className="mb-6"
            />

            {backendWarning && (
              <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{backendWarning}</span>
              </div>
            )}

            <SearchBox
              engines={engines}
              selectedEngines={selectedEngines}
              maxEngines={limits.max_engines_per_request}
              maxUploadBytes={limits.max_upload_bytes}
              turnstileRequired={limits.turnstile_required}
              isSearching={isSearching}
              onSelectEngines={setSelectedEngines}
              onStartSearch={handleStartSearch}
              onCancelSearch={handleCancel}
            />

            {searchError && (
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{searchError}</span>
              </div>
            )}

            {requestedEngines.length > 0 && (
              <AdSlot
                slotId={APP_CONFIG.adSlots.mid}
                label={t.adMidPlaceholder}
                className="mt-6"
              />
            )}

            <div className="mt-6">
              <ResultGrid
                enginesCatalog={engines}
                requestedEngines={requestedEngines}
                outcomes={outcomes}
                isSearching={isSearching}
                uploadedPreviewUrl={lastPreviewUrl}
              />
            </div>

            <SeoSections currentPath={currentPath} onNavigate={navigate} />

            <AdSlot
              slotId={APP_CONFIG.adSlots.bottom}
              label={t.adBottomPlaceholder}
              className="mt-10"
            />
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-xs text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
          <div>
            © {new Date().getFullYear()} {brandName} · {t.footerBuiltWith}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {ROUTE_LIST.map((path) => (
              <a
                key={path}
                href={path}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey) return;
                  e.preventDefault();
                  navigate(path);
                }}
                className="transition hover:text-blue-600"
              >
                {ROUTES[path].navLabel[locale]}
              </a>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
