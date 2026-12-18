import { Globe, ShieldCheck, Sparkles } from "lucide-react";
import { useI18n } from "../i18n";
import { ROUTE_LIST, ROUTES, type RoutePath } from "../routes";

interface HeaderProps {
  safeMode: boolean;
  currentPath: RoutePath;
  onNavigate: (path: RoutePath) => void;
}

export function Header({ safeMode, currentPath, onNavigate }: HeaderProps) {
  const { locale, toggleLocale, t, brandName } = useI18n();

  const handleLinkClick = (event: React.MouseEvent<HTMLAnchorElement>, path: RoutePath) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <a
          href="/"
          onClick={(e) => handleLinkClick(e, "/")}
          className="flex shrink-0 items-center gap-2.5 text-slate-900"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/25">
            <Sparkles className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <div className="text-base font-bold tracking-tight">{brandName}</div>
            <div className="text-[11px] text-slate-500">{t.brandSubtitle}</div>
          </div>
        </a>

        {/* 桌面端多路由 SEO 导航 */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
          {ROUTE_LIST.map((path) => {
            const active = currentPath === path;
            return (
              <a
                key={path}
                href={path}
                onClick={(e) => handleLinkClick(e, path)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {ROUTES[path].navLabel[locale]}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {safeMode && (
            <div
              className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 sm:inline-flex"
              title={t.safeModeTitle}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{t.safeModeBadge}</span>
            </div>
          )}

          <button
            type="button"
            onClick={toggleLocale}
            title={t.switchLangTitle}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
          >
            <Globe className="h-3.5 w-3.5 text-blue-600" />
            <span>{t.switchLangLabel}</span>
          </button>
        </div>
      </div>

      {/* 移动端/平板端多路由快捷导航条 */}
      <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2 lg:hidden">
        <nav className="mx-auto flex max-w-6xl gap-1.5 overflow-x-auto" aria-label="Mobile navigation">
          {ROUTE_LIST.map((path) => {
            const active = currentPath === path;
            return (
              <a
                key={path}
                href={path}
                onClick={(e) => handleLinkClick(e, path)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-blue-600 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-blue-300"
                }`}
              >
                {ROUTES[path].navLabel[locale]}
              </a>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
