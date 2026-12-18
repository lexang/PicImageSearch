export type EngineCategory = "general" | "copyright" | "anime";

export type EngineStatus = "pending" | "ok" | "empty" | "error" | "timeout";

export interface EngineInfo {
  key: string;
  name: string;
  category: EngineCategory;
  description: string;
  default_enabled: boolean;
  requires_credential: boolean;
  available: boolean;
  supports_url: boolean;
  supports_file: boolean;
}

export interface ServerLimits {
  max_upload_bytes: number;
  max_engines_per_request: number;
  engine_timeout_seconds: number;
  safe_mode: boolean;
  turnstile_required: boolean;
}

export interface EnginesApiResponse {
  engines: EngineInfo[];
  limits: ServerLimits;
}

export interface AnimeCharacter {
  name: string;
  work: string;
}

export interface SearchResultItem {
  title: string;
  url: string;
  thumbnail: string;
  image_url: string;
  similarity: number | null;
  source: string;
  author: string;
  author_url: string;
  size: string;
  ext_urls: string[];
  extra: {
    exact_match?: boolean;
    episode?: number | string;
    timestamp?: string;
    video?: string;
    box?: number[];
    characters?: AnimeCharacter[];
    crawl_date?: string;
    [key: string]: unknown;
  };
}

export interface EngineSearchOutcome {
  engine: string;
  name: string;
  status: Exclude<EngineStatus, "pending">;
  elapsed_ms: number;
  cached: boolean;
  search_url: string;
  total: number;
  items: SearchResultItem[];
  error: string | null;
  meta: {
    best_guess?: string;
    entities?: string;
    [key: string]: unknown;
  };
}

export interface StreamMetaEvent {
  request_id: string;
  fingerprint: string;
  engines: string[];
  total_engines: number;
}

export interface StreamDoneEvent {
  request_id: string;
  completed: number;
  total_engines: number;
}
