export type RoutePath =
  | "/"
  | "/copyright-check"
  | "/anime-search"
  | "/similar-images"
  | "/privacy";

export type Locale = "zh" | "en";

export interface RouteSeoMeta {
  path: RoutePath;
  presetEngines: string[];
  navLabel: Record<Locale, string>;
  title: Record<Locale, string>;
  description: Record<Locale, string>;
  h1: Record<Locale, string>;
  subtitle: Record<Locale, string>;
  badge: Record<Locale, string>;
  highlights: Record<Locale, Array<{ title: string; desc: string }>>;
  isStaticDoc?: boolean;
}

export const ROUTES: Record<RoutePath, RouteSeoMeta> = {
  "/": {
    path: "/",
    presetEngines: ["bing", "baidu", "copyseeker", "yandex"],
    navLabel: {
      zh: "通用搜图",
      en: "General Search",
    },
    title: {
      zh: "SnapTrace 图寻 — 免费在线多引擎以图搜图工具",
      en: "SnapTrace — Free Multi-Engine Reverse Image Search Tool",
    },
    description: {
      zh: "免费在线聚合以图搜图工具，一键同时检索 Bing、百度识图、Copyseeker、Yandex 与 TinEye，实时流式查找高清原图、图片来源、商品同款与相似图片。",
      en: "Free online reverse image search aggregator. Search Bing, Baidu, Copyseeker, Yandex, TinEye and more simultaneously to find image sources, HD originals, and visually similar photos.",
    },
    h1: {
      zh: "免费多引擎聚合以图搜图",
      en: "Free Multi-Engine Reverse Image Search",
    },
    subtitle: {
      zh: "一次上传或粘贴截图，并发调用多家反向图片搜索引擎，实时流式返回高清原图、网页来源与相似图片。",
      en: "Upload a photo, paste a screenshot, or enter an image URL to search multiple reverse image engines in parallel with real-time streamed results.",
    },
    badge: {
      zh: "通用聚合识图",
      en: "All-in-One Image Search",
    },
    highlights: {
      zh: [
        {
          title: "多引擎并发流式返回",
          desc: "无需逐个打开搜图网站，一次上传同时查多家引擎，先返回的结果先展示。",
        },
        {
          title: "浏览器端自动压缩提速",
          desc: "超大原图在本地完成缩放后再上传，省流量、少超时，且不在服务器永久留存原图。",
        },
        {
          title: "支持 Ctrl+V 截图即搜",
          desc: "电脑端复制截图后直接在页面按 Ctrl+V / ⌘+V 即可预览并检索。",
        },
      ],
      en: [
        {
          title: "Parallel Streamed Results",
          desc: "Query multiple reverse image engines in one click—results appear as soon as each engine finishes.",
        },
        {
          title: "Client-Side Smart Compression",
          desc: "Large photos are resized right in your browser for faster uploads and zero permanent storage on our servers.",
        },
        {
          title: "Instant Screenshot Paste",
          desc: "Press Ctrl+V / Cmd+V anywhere on the page to search clipboard screenshots immediately.",
        },
      ],
    },
  },
  "/copyright-check": {
    path: "/copyright-check",
    presetEngines: ["copyseeker", "tineye", "bing", "baidu"],
    navLabel: {
      zh: "版权与溯源",
      en: "Copyright Check",
    },
    title: {
      zh: "图片来源与版权盗图追踪 — SnapTrace 图寻",
      en: "Image Copyright & Source Checker — SnapTrace Reverse Search",
    },
    description: {
      zh: "免费在线图片来源查询与盗图追踪工具，联合 Copyseeker、TinEye、Bing 与百度同图匹配，帮助摄影师、设计师与内容创作者定位全网转载页面。",
      en: "Check where an image appears online and track unauthorized reposts using Copyseeker, TinEye, Bing, and Baidu exact-match reverse image search.",
    },
    h1: {
      zh: "图片来源查询与版权盗图追踪",
      en: "Track Image Sources & Check Unauthorized Use",
    },
    subtitle: {
      zh: "已为您预设 Copyseeker、TinEye、Bing 与百度识图，快速查找图片最早出处、全网转载网页及高分辨率原始页面。",
      en: "Pre-configured with Copyseeker, TinEye, Bing, and Baidu to uncover original publishers, reposted webpages, and crawl dates.",
    },
    badge: {
      zh: "版权与原图溯源专页",
      en: "Copyright & Attribution Finder",
    },
    highlights: {
      zh: [
        {
          title: "全网转载页面核查",
          desc: "适合摄影师、插画师与电商卖家排查商品主图和原创作品被搬运的站点。",
        },
        {
          title: "新闻与网图真伪核验",
          desc: "结合 Copyseeker 主题猜测与 TinEye 抓取日期，快速辨别旧图新用或拼接素材。",
        },
        {
          title: "同图精准匹配优先",
          desc: "自动置顶精准同图命中项，减少无关相似图干扰。",
        },
      ],
      en: [
        {
          title: "Spot Unauthorized Reposts",
          desc: "Ideal for photographers, designers, and store owners checking where original visuals have been reused.",
        },
        {
          title: "Verify Viral Photos & News",
          desc: "Combine Copyseeker page lists with TinEye crawl dates to trace when and where an image first surfaced.",
        },
        {
          title: "Exact Match Priority",
          desc: "Highlights exact-match results first so you spend less time sifting through loose visual matches.",
        },
      ],
    },
  },
  "/anime-search": {
    path: "/anime-search",
    presetEngines: ["saucenao", "tracemoe", "animetrace", "ascii2d"],
    navLabel: {
      zh: "动漫与插画",
      en: "Anime & Art",
    },
    title: {
      zh: "动漫截图搜番与画师出处查找 — SnapTrace 图寻",
      en: "Anime Screenshot & Artwork Source Finder — SnapTrace",
    },
    description: {
      zh: "免费在线搜番与插画溯源工具，一键调用 SauceNAO、TraceMoe、AnimeTrace 与 Ascii2D，精准定位番剧集数秒数、角色名称与画师原作品链接。",
      en: "Identify anime episodes, timestamps, characters, and original illustrators in seconds with SauceNAO, TraceMoe, AnimeTrace, and Ascii2D.",
    },
    h1: {
      zh: "动漫截图搜番与插画画师溯源",
      en: "Anime Screenshot & Artwork Source Finder",
    },
    subtitle: {
      zh: "已自动勾选 SauceNAO、TraceMoe、AnimeTrace 与 Ascii2D（安全过滤已开启），精准定位番剧集数时间点与插画原作者。",
      en: "Pre-selected with SauceNAO, TraceMoe, AnimeTrace, and Ascii2D (Safe Mode enabled) to locate exact episodes, timestamps, characters, and artists.",
    },
    badge: {
      zh: "动漫 / 插画专页",
      en: "Anime & Illustration Search",
    },
    highlights: {
      zh: [
        {
          title: "番剧截图精准到秒",
          desc: "TraceMoe 自动返回匹配番剧名称、具体集数、片段起止秒数与预览视频。",
        },
        {
          title: "图中角色框选识别",
          desc: "AnimeTrace 支持识别画面中的二次元角色并在原图上标出识别框位置。",
        },
        {
          title: "插画画师与安全过滤",
          desc: "SauceNAO 与 Ascii2D 擅长查找 Pixiv/推特等插画出处，并默认过滤成人内容保障浏览安全。",
        },
      ],
      en: [
        {
          title: "Second-Level Episode Lookup",
          desc: "TraceMoe pinpoints the anime title, episode number, exact timestamp range, and a preview clip.",
        },
        {
          title: "On-Image Character Detection",
          desc: "AnimeTrace identifies anime characters and draws bounding boxes directly over your uploaded image.",
        },
        {
          title: "Safe-Mode Artist Attribution",
          desc: "SauceNAO and Ascii2D trace original artwork pages while Safe Mode automatically filters explicit results.",
        },
      ],
    },
  },
  "/similar-images": {
    path: "/similar-images",
    presetEngines: ["bing", "yandex", "baidu", "copyseeker"],
    navLabel: {
      zh: "高清相似图",
      en: "Similar Images",
    },
    title: {
      zh: "高清原图与视觉相似图片搜索 — SnapTrace 图寻",
      en: "Find High-Resolution Originals & Similar Images — SnapTrace",
    },
    description: {
      zh: "上传模糊缩略图、壁纸截图或穿搭商品照片，通过 Bing、Yandex 与百度识图查找更高分辨率原图、同风格壁纸与视觉相似素材。",
      en: "Turn blurry thumbnails or screenshots into crisp high-resolution originals and visually similar photos across Bing, Yandex, Baidu, and Copyseeker.",
    },
    h1: {
      zh: "查找高清无水印原图与相似图片",
      en: "Find HD Originals & Visually Similar Photos",
    },
    subtitle: {
      zh: "融合 Bing、Yandex、百度识图与 Copyseeker 视觉特征检索，帮您从压缩小图找回高清大图、壁纸与同款商品灵感。",
      en: "Combines Bing, Yandex, Baidu, and Copyseeker visual search to recover higher-resolution versions, wallpapers, and similar products.",
    },
    badge: {
      zh: "高清原图与相似图专页",
      en: "HD & Visual Similarity Finder",
    },
    highlights: {
      zh: [
        {
          title: "模糊小图找高清大图",
          desc: "从聊天转发图或视频截图中反查原始网页，一键直达高清原图直链。",
        },
        {
          title: "构图与风格相似拓展",
          desc: "Yandex 与 Bing 擅长基于配色和构图召回相近摄影、壁纸与设计参考图。",
        },
        {
          title: "商品同款与地标识别",
          desc: "上传穿搭、家具或景点实拍图，快速识别相似款式与景点出处。",
        },
      ],
      en: [
        {
          title: "Upgrade Low-Res Thumbnails",
          desc: "Locate full-resolution source images behind compressed social media reposts and chat screenshots.",
        },
        {
          title: "Discover Visually Related Styles",
          desc: "Yandex and Bing excel at matching composition, lighting, wallpapers, and design references.",
        },
        {
          title: "Products, Gear & Landmarks",
          desc: "Upload apparel, gadgets, or travel photos to discover matching products and real-world locations.",
        },
      ],
    },
  },
  "/privacy": {
    path: "/privacy",
    presetEngines: ["bing", "baidu", "copyseeker", "yandex"],
    navLabel: {
      zh: "隐私与条款",
      en: "Privacy & Terms",
    },
    title: {
      zh: "隐私政策、Cookie 披露与免责声明 — SnapTrace 图寻",
      en: "Privacy Policy, Cookie Notice & Disclaimer — SnapTrace",
    },
    description: {
      zh: "了解 SnapTrace 图寻如何处理上传图片、短期缓存策略、第三方广告 Cookie 披露、使用规范与版权申诉联系方式。",
      en: "Learn how SnapTrace handles uploaded images, temporary result caching, third-party advertising cookies, terms of use, and copyright inquiries.",
    },
    h1: {
      zh: "隐私保护政策与服务免责声明",
      en: "Privacy Policy, Cookie Notice & Disclaimer",
    },
    subtitle: {
      zh: "透明说明您的图片处理方式、第三方搜索引擎转发边界、广告 Cookie 政策与版权申诉渠道。",
      en: "Clear details on how uploaded images are processed, third-party search forwarding, advertising cookies, and copyright contact channels.",
    },
    badge: {
      zh: "合规与隐私说明",
      en: "Trust & Compliance",
    },
    highlights: {
      zh: [],
      en: [],
    },
    isStaticDoc: true,
  },
};

export const ROUTE_LIST: RoutePath[] = [
  "/",
  "/copyright-check",
  "/similar-images",
  "/anime-search",
  "/privacy",
];

export function normalizeRoutePath(pathname: string): RoutePath {
  const cleaned = pathname.replace(/\/+$/, "") || "/";
  if (cleaned in ROUTES) {
    return cleaned as RoutePath;
  }
  return "/";
}
