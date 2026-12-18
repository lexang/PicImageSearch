import { buildApiUrl } from "../config";
import type {
  EngineSearchOutcome,
  EnginesApiResponse,
  StreamDoneEvent,
  StreamMetaEvent,
} from "../types";

export async function fetchEnginesConfig(signal?: AbortSignal): Promise<EnginesApiResponse> {
  const resp = await fetch(buildApiUrl("/api/engines"), { signal });
  if (!resp.ok) {
    throw new Error(`加载引擎配置失败（HTTP ${resp.status}）`);
  }
  return (await resp.json()) as EnginesApiResponse;
}

export interface StreamSearchParams {
  file?: File | null;
  url?: string;
  engines: string[];
  turnstileToken?: string;
  signal?: AbortSignal;
  onMeta?: (meta: StreamMetaEvent) => void;
  onEngineResult: (outcome: EngineSearchOutcome) => void;
  onDone?: (done: StreamDoneEvent) => void;
}

/**
 * 通过 fetch + ReadableStream 消费 POST SSE 流，
 * 实现图片上传后逐个搜索引擎实时返回并渲染。
 */
export async function streamReverseSearch(params: StreamSearchParams): Promise<void> {
  const formData = new FormData();
  if (params.file) {
    formData.append("file", params.file, params.file.name || "image.jpg");
  } else if (params.url && params.url.trim()) {
    formData.append("url", params.url.trim());
  } else {
    throw new Error("请先上传图片或输入图片链接。");
  }

  if (params.engines.length > 0) {
    formData.append("engines", params.engines.join(","));
  }
  if (params.turnstileToken) {
    formData.append("cf_turnstile_token", params.turnstileToken);
  }

  const resp = await fetch(buildApiUrl("/api/search/stream"), {
    method: "POST",
    body: formData,
    signal: params.signal,
  });

  if (!resp.ok) {
    let detail = `搜索请求失败（HTTP ${resp.status}）`;
    try {
      const errJson = (await resp.json()) as { detail?: string };
      if (errJson?.detail) {
        detail = errJson.detail;
      }
    } catch {
      // 忽略非 JSON 错误体
    }
    throw new Error(detail);
  }

  if (!resp.body) {
    throw new Error("浏览器不支持流式响应，请更换新版浏览器后重试。");
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex: number;
    while ((sepIndex = buffer.indexOf("\n\n")) !== -1) {
      const rawBlock = buffer.slice(0, sepIndex).trim();
      buffer = buffer.slice(sepIndex + 2);
      if (!rawBlock) continue;

      let eventType = "message";
      const dataLines: string[] = [];
      for (const line of rawBlock.split("\n")) {
        if (line.startsWith("event:")) {
          eventType = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trim());
        }
      }

      if (dataLines.length === 0) continue;
      const payload = JSON.parse(dataLines.join("\n"));

      if (eventType === "meta" && params.onMeta) {
        params.onMeta(payload as StreamMetaEvent);
      } else if (eventType === "engine_result") {
        params.onEngineResult(payload as EngineSearchOutcome);
      } else if (eventType === "done" && params.onDone) {
        params.onDone(payload as StreamDoneEvent);
      }
    }
  }
}
