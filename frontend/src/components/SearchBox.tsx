import {
  ClipboardPaste,
  ImagePlus,
  Link2,
  Loader2,
  Search,
  Sparkles,
  Square,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { localizeEngine, useI18n } from "../i18n";
import type { EngineInfo } from "../types";
import { formatBytes, prepareImageForUpload, type PreparedImage } from "../utils/imageCompress";
import { TurnstileBox } from "./TurnstileBox";

export type SearchInputMode = "file" | "url";

interface SearchBoxProps {
  engines: EngineInfo[];
  selectedEngines: string[];
  maxEngines: number;
  maxUploadBytes: number;
  turnstileRequired: boolean;
  isSearching: boolean;
  onSelectEngines: (keys: string[]) => void;
  onStartSearch: (payload: {
    mode: SearchInputMode;
    preparedImage: PreparedImage | null;
    imageUrl: string;
    turnstileToken: string;
  }) => void;
  onCancelSearch: () => void;
}

const SAMPLE_URL =
  "https://raw.githubusercontent.com/kitUIN/PicImageSearch/main/demo/images/test08.jpg";

export function SearchBox({
  engines,
  selectedEngines,
  maxEngines,
  maxUploadBytes,
  turnstileRequired,
  isSearching,
  onSelectEngines,
  onStartSearch,
  onCancelSearch,
}: SearchBoxProps) {
  const { locale, t } = useI18n();
  const [mode, setMode] = useState<SearchInputMode>("file");
  const [preparedImage, setPreparedImage] = useState<PreparedImage | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const clearImage = useCallback(() => {
    setPreparedImage((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const handleFilePicked = useCallback(
    async (file: File) => {
      setLocalError(null);
      if (!file.type.startsWith("image/")) {
        setLocalError(t.errInvalidFileType);
        return;
      }
      if (file.size > maxUploadBytes * 4) {
        setLocalError(t.errRawTooLarge);
        return;
      }

      setIsPreparing(true);
      try {
        const prepared = await prepareImageForUpload(file);
        if (prepared.compressedBytes > maxUploadBytes) {
          URL.revokeObjectURL(prepared.previewUrl);
          setLocalError(`${t.errCompressedTooLarge} (${formatBytes(maxUploadBytes)})`);
          return;
        }
        setPreparedImage((prev) => {
          if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
          return prepared;
        });
        setMode("file");
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : t.errImageProcess);
      } finally {
        setIsPreparing(false);
      }
    },
    [maxUploadBytes, t]
  );

  // 支持全局 Ctrl+V / Cmd+V 直接粘贴剪贴板截图
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            void handleFilePicked(file);
            break;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleFilePicked]);

  const toggleEngine = (key: string) => {
    setLocalError(null);
    if (selectedEngines.includes(key)) {
      if (selectedEngines.length <= 1) {
        setLocalError(t.errKeepOneEngine);
        return;
      }
      onSelectEngines(selectedEngines.filter((item) => item !== key));
      return;
    }
    if (selectedEngines.length >= maxEngines) {
      setLocalError(t.errMaxEngines(maxEngines));
      return;
    }
    onSelectEngines([...selectedEngines, key]);
  };

  const applyPreset = (preset: "general" | "copyright" | "anime") => {
    setLocalError(null);
    const availableKeys = new Set(engines.filter((e) => e.available).map((e) => e.key));
    const candidates: Record<typeof preset, string[]> = {
      general: ["bing", "baidu", "copyseeker", "yandex"],
      copyright: ["copyseeker", "tineye", "bing", "baidu"],
      anime: ["saucenao", "tracemoe", "animetrace", "ascii2d"],
    };
    const next = candidates[preset].filter((k) => availableKeys.has(k)).slice(0, maxEngines);
    if (next.length > 0) {
      onSelectEngines(next);
    }
  };

  const handleSubmit = () => {
    setLocalError(null);
    if (mode === "file" && !preparedImage) {
      setLocalError(t.errNeedFile);
      return;
    }
    if (mode === "url") {
      const trimmed = imageUrl.trim();
      if (!/^https?:\/\/.+/i.test(trimmed)) {
        setLocalError(t.errNeedUrl);
        return;
      }
    }
    if (turnstileRequired && !turnstileToken) {
      setLocalError(t.errNeedTurnstile);
      return;
    }
    onStartSearch({
      mode,
      preparedImage,
      imageUrl: imageUrl.trim(),
      turnstileToken,
    });
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      {/* 输入模式切换 */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("file");
              setLocalError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
              mode === "file"
                ? "bg-white text-blue-600 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ImagePlus className="h-4 w-4" />
            {t.tabUpload}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("url");
              setLocalError(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
              mode === "url"
                ? "bg-white text-blue-600 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Link2 className="h-4 w-4" />
            {t.tabUrl}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setMode("url");
            setImageUrl(SAMPLE_URL);
            setLocalError(null);
          }}
          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 transition hover:text-blue-700"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {t.fillSample}
        </button>
      </div>

      {/* 上传 / 粘贴 / URL 区域 */}
      {mode === "file" ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) void handleFilePicked(dropped);
          }}
          className={`relative rounded-xl border-2 border-dashed transition ${
            isDragging
              ? "border-blue-500 bg-blue-50/70"
              : "border-slate-300 bg-slate-50/60 hover:border-blue-400"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => {
              const picked = e.target.files?.[0];
              if (picked) void handleFilePicked(picked);
            }}
          />

          {preparedImage ? (
            <div className="flex flex-col items-center gap-4 p-5 sm:flex-row">
              <img
                src={preparedImage.previewUrl}
                alt="Preview"
                className="h-36 w-36 rounded-xl border border-slate-200 bg-white object-contain p-1 shadow-xs"
              />
              <div className="flex-1 text-center sm:text-left">
                <div className="text-sm font-semibold text-slate-900">
                  {preparedImage.file.name}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {preparedImage.width > 0 && (
                    <span>
                      {t.sizePrefix} {preparedImage.width} × {preparedImage.height} ·{" "}
                    </span>
                  )}
                  {preparedImage.wasCompressed ? (
                    <span className="text-emerald-700">
                      {t.optimizedSize}
                      {formatBytes(preparedImage.originalBytes)} →{" "}
                      {formatBytes(preparedImage.compressedBytes)}
                    </span>
                  ) : (
                    <span>
                      {t.fileSizeLabel} {formatBytes(preparedImage.compressedBytes)}
                    </span>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    {t.changeImage}
                  </button>
                  <button
                    type="button"
                    onClick={clearImage}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t.removeImage}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center px-6 py-10 text-center"
            >
              {isPreparing ? (
                <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-100 text-blue-600">
                  <UploadCloud className="h-6 w-6" />
                </div>
              )}
              <div className="mt-3 text-base font-semibold text-slate-800">{t.dropTitle}</div>
              <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 shadow-2xs ring-1 ring-slate-200">
                  <ClipboardPaste className="h-3.5 w-3.5 text-blue-600" />
                  {t.pasteHint}
                </span>
                <span>{t.uploadSubHint}</span>
              </div>
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <label htmlFor="image-url-input" className="block text-xs font-medium text-slate-600">
            {t.urlInputLabel}
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id="image-url-input"
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isSearching) handleSubmit();
              }}
              placeholder="https://example.com/photo.jpg"
              className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            />
            {imageUrl && (
              <button
                type="button"
                onClick={() => setImageUrl("")}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                {t.clearBtn}
              </button>
            )}
          </div>
        </div>
      )}

      {/* 搜索引擎选择与场景预设 */}
      <div className="mt-5 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-700">
            {t.selectEnginesLabel} ({selectedEngines.length}/{maxEngines})
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-400">{t.quickPresetsLabel}</span>
            <button
              type="button"
              onClick={() => applyPreset("general")}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
            >
              {t.presetGeneral}
            </button>
            <button
              type="button"
              onClick={() => applyPreset("copyright")}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
            >
              {t.presetCopyright}
            </button>
            <button
              type="button"
              onClick={() => applyPreset("anime")}
              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
            >
              {t.presetAnime}
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {engines.map((engine) => {
            const active = selectedEngines.includes(engine.key);
            const disabled = !engine.available;
            const localized = localizeEngine(locale, engine.key, engine.name, engine.description);
            return (
              <button
                key={engine.key}
                type="button"
                disabled={disabled}
                title={localized.description}
                onClick={() => toggleEngine(engine.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  disabled
                    ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                    : active
                      ? "border-blue-600 bg-blue-600 text-white shadow-xs shadow-blue-600/20"
                      : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/60"
                }`}
              >
                <span>{localized.name}</span>
                {disabled && <span className="text-[10px]">{t.engineDisabledTag}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* 可选 Turnstile 验证 */}
      <div className="mt-4">
        <TurnstileBox required={turnstileRequired} onTokenChange={setTurnstileToken} />
      </div>

      {localError && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          {localError}
        </div>
      )}

      {/* 主操作按钮 */}
      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          disabled={isSearching || isPreparing}
          onClick={handleSubmit}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm shadow-blue-600/25 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-400"
        >
          {isSearching ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {t.searchingBtn}
            </>
          ) : (
            <>
              <Search className="h-4 w-4" />
              {t.startSearch}
            </>
          )}
        </button>

        {isSearching && (
          <button
            type="button"
            onClick={onCancelSearch}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            {t.stopSearch}
          </button>
        )}
      </div>
    </section>
  );
}
