import { ArrowRight, BookOpen, Compass, HelpCircle, Lock, Scale, SearchCheck } from "lucide-react";
import { APP_CONFIG } from "../config";
import { useI18n } from "../i18n";
import { ROUTES, type RoutePath } from "../routes";

interface SeoSectionsProps {
  currentPath: RoutePath;
  onNavigate: (path: RoutePath) => void;
}

const SEO_DATA = {
  zh: {
    scenariosHeading: "多引擎以图搜图的典型使用场景",
    scenariosIntro:
      "单个搜索引擎的索引库各有侧重。通过一次上传并发查询多家引擎，可以显著减少漏查，快速找到最原始、最清晰的图片出处。",
    tableHeading: "各搜索引擎特点对比与选择建议",
    tableCols: ["引擎", "定位", "核心优势", "使用提示"],
    faqHeading: "常见问题（FAQ）",
    privacyHeading: "隐私保护政策",
    privacyBody: (brand: string) =>
      `${brand} 仅在单次请求内存中处理您上传的图片，用于向您勾选的第三方搜索引擎发起检索，不会将您的图片写入公开图床或用于模型训练。服务端仅以哈希指纹短期缓存结果列表，并记录必要防刷计数。`,
    privacyMore: "查看完整隐私与 Cookie 政策",
    disclaimerHeading: "免责声明与版权联系",
    disclaimerBody:
      "本站为反向图片搜索技术聚合工具，所有检索结果及缩略图均实时来源于对应第三方公开搜索引擎，本站不存储也不拥有外部目标网页中的任何图片版权。如涉及权益或合规反馈，请联系：",
    scenarios: [
      {
        title: "查找高清原图与无水印版本",
        desc: "手里只有压缩过的小图或聊天转发截图？同时通过 Bing、百度识图与 Yandex 检索，更容易找到原始高分辨率网页来源。",
      },
      {
        title: "图片来源与版权盗图追踪",
        desc: "设计师、摄影师与自媒体作者可使用 Copyseeker、TinEye 与百度同图匹配，快速定位作品在全网的转载与使用页面。",
      },
      {
        title: "商品同款与实景物体识别",
        desc: "上传穿搭、数码产品、家居摆件或旅游景点照片，快速查找同款商品链接、品牌型号以及地标资料。",
      },
      {
        title: "动漫截图搜番与画师溯源",
        desc: "需要找插画原作者或动画出处时，可一键切换至 SauceNAO、TraceMoe、AnimeTrace 与 Ascii2D 专项引擎。",
      },
    ],
    comparison: [
      {
        name: "Bing 视觉搜索",
        type: "通用识图",
        strength: "全球网页覆盖均衡，适合风景、商品、人物与英文资料来源查找。",
        tip: "默认开启，响应较稳定",
      },
      {
        name: "百度识图",
        type: "通用识图",
        strength: "中文互联网资源最全，支持“同图精准匹配”，擅长国内网页、电商与壁纸溯源。",
        tip: "中文图首选引擎",
      },
      {
        name: "Copyseeker",
        type: "来源追踪",
        strength: "提供图片网页反向列表与最佳主题猜测，适合判断网图原始出处。",
        tip: "适合核验图片来源",
      },
      {
        name: "Yandex 识图",
        type: "通用识图",
        strength: "构图与视觉特征匹配能力强，在人像、摄影与壁纸相似图检索上表现突出。",
        tip: "高峰期偶发上游校验",
      },
      {
        name: "TinEye",
        type: "版权追踪",
        strength: "专注精确图像指纹匹配与抓取时间记录，适合版权排查。",
        tip: "对大幅裁剪较敏感",
      },
      {
        name: "SauceNAO / TraceMoe",
        type: "动漫 / 插画",
        strength: "分别擅长插画画师主页溯源与动画番剧集数/秒级定位。",
        tip: "已开启安全过滤",
      },
    ],
    faqs: [
      {
        q: "我上传的图片会被服务器永久保存或公开吗？",
        a: "不会。浏览器会先在本地对过大图片进行缩放压缩，服务端仅将图片临时转发给您勾选的第三方搜索引擎，并仅以不可逆的哈希指纹短期缓存检索结果列表，不在服务器持久化存储您的原始图片。",
      },
      {
        q: "为什么个别引擎偶尔提示“安全校验”或“频率受限”？",
        a: "聚合搜图依赖外部第三方搜索引擎。由于公开工具由众多访客共享出口，部分站点在高峰期会触发验证码或限流。我们采用独立超时与隔离机制，单个引擎受限时不影响其他引擎正常返回结果。",
      },
      {
        q: "怎样提高以图搜图的命中率？",
        a: "建议先裁掉手机状态栏、聊天窗口黑边和无关文字，保留清晰主体；如果是中文网页常见图片优先保留百度识图与 Bing，如果是二次元插画或番剧截图，请进入“动漫与插画”专页。",
      },
      {
        q: "是否支持手机拍照或电脑直接粘贴截图？",
        a: "支持。电脑端使用系统或聊天软件截图后，直接在页面按 Ctrl+V（Mac 为 Command+V）即可粘贴并搜索；手机端可直接从相册选图，前端会自动压缩后再上传。",
      },
    ],
  },
  en: {
    scenariosHeading: "Popular Reverse Image Search Use Cases",
    scenariosIntro:
      "Every search engine indexes a different slice of the web. Querying multiple engines in parallel increases recall and helps you uncover original high-resolution sources faster.",
    tableHeading: "Search Engine Comparison & Recommendations",
    tableCols: ["Engine", "Category", "Best Strengths", "Tip"],
    faqHeading: "Frequently Asked Questions",
    privacyHeading: "Privacy Policy",
    privacyBody: (brand: string) =>
      `${brand} processes uploaded images strictly in memory for the duration of your search and forwards them only to the third-party engines you select. We do not publish your photos or use them for model training.`,
    privacyMore: "Read full Privacy & Cookie Policy",
    disclaimerHeading: "Disclaimer & Copyright Inquiries",
    disclaimerBody:
      "This site acts solely as a reverse image search aggregator. All thumbnails and links originate from third-party public search engines, and we do not host or claim ownership of external images. For compliance or copyright requests, contact:",
    scenarios: [
      {
        title: "Find HD Originals & Remove Compression",
        desc: "Only have a blurry thumbnail or social media screenshot? Search Bing, Baidu, and Yandex together to locate full-resolution original webpages.",
      },
      {
        title: "Track Image Sources & Copyright Reposts",
        desc: "Photographers, designers, and publishers can use Copyseeker, TinEye, and exact-match engines to discover where visual assets appear online.",
      },
      {
        title: "Identify Products, Gear & Landmarks",
        desc: "Upload apparel, gadgets, furniture, or travel photos to quickly find matching products, model numbers, and real-world locations.",
      },
      {
        title: "Anime Screenshot & Artist Attribution",
        desc: "Switch to our dedicated Anime & Art tool powered by SauceNAO, TraceMoe, AnimeTrace, and Ascii2D to find episodes and original illustrators.",
      },
    ],
    comparison: [
      {
        name: "Bing Visual",
        type: "General",
        strength: "Balanced global web index for products, travel landmarks, portraits, and articles.",
        tip: "Enabled by default",
      },
      {
        name: "Baidu Image",
        type: "General",
        strength: "Strong exact-match detection and broad coverage across Chinese web and e-commerce.",
        tip: "Top pick for Asian web images",
      },
      {
        name: "Copyseeker",
        type: "Attribution",
        strength: "Returns backlink lists and best-guess topic labels for verifying image provenance.",
        tip: "Great for source verification",
      },
      {
        name: "Yandex Images",
        type: "General",
        strength: "High visual-similarity recall for wallpapers, photography, and framing matches.",
        tip: "May throttle during peak traffic",
      },
      {
        name: "TinEye",
        type: "Copyright",
        strength: "Exact visual fingerprint tracking with crawl dates for copyright investigations.",
        tip: "Best with uncropped images",
      },
      {
        name: "SauceNAO / TraceMoe",
        type: "Anime / Art",
        strength: "Pinpoints original illustrators and exact anime episode timestamps.",
        tip: "Safe Mode enabled",
      },
    ],
    faqs: [
      {
        q: "Are my uploaded photos permanently saved or shared?",
        a: "No. Oversized photos are resized locally in your browser before upload. Our backend forwards the image only to the search engines you select and caches result lists temporarily by one-way SHA-256 hash—never storing raw images permanently.",
      },
      {
        q: "Why does an individual engine occasionally show a security check or rate limit?",
        a: "Reverse search engines apply anti-bot checks on shared public servers. Each engine runs in an isolated timeout task, so if one engine is temporarily limited, all other selected engines still return results normally.",
      },
      {
        q: "How can I get more accurate reverse image search results?",
        a: "Crop out phone status bars, black borders, and unrelated text before uploading. Use the Copyright Check page for source tracing, or the Anime & Art page for illustrations and anime screenshots.",
      },
      {
        q: "Can I paste screenshots directly from my clipboard?",
        a: "Yes. On desktop, copy any screenshot and press Ctrl+V (or Cmd+V on macOS) anywhere on the page to preview and search immediately.",
      },
    ],
  },
};

const LANDING_PAGES: RoutePath[] = [
  "/",
  "/copyright-check",
  "/similar-images",
  "/anime-search",
];

export function SeoSections({ currentPath, onNavigate }: SeoSectionsProps) {
  const { locale, t, brandName } = useI18n();
  const copy = SEO_DATA[locale];
  const currentHighlights = ROUTES[currentPath].highlights[locale];

  const handleLinkClick = (event: React.MouseEvent<HTMLAnchorElement>, path: RoutePath) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="mt-14 space-y-12 border-t border-slate-200 pt-12">
      {/* 当前落地页专属核心优势 */}
      {currentHighlights.length > 0 && (
        <section>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {currentHighlights.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-blue-100 bg-gradient-to-b from-blue-50/60 to-white p-5 shadow-2xs"
              >
                <h2 className="text-sm font-bold text-slate-900">{item.title}</h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 多落地页 SEO 内链导航卡片 */}
      <section>
        <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <Compass className="h-5 w-5 text-blue-600" />
          <h2>{t.explorePagesTitle}</h2>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {LANDING_PAGES.map((path) => {
            const meta = ROUTES[path];
            const isCurrent = path === currentPath;
            return (
              <a
                key={path}
                href={path}
                onClick={(e) => handleLinkClick(e, path)}
                className={`group flex flex-col justify-between rounded-2xl border p-4 transition ${
                  isCurrent
                    ? "border-blue-500 bg-blue-50/50"
                    : "border-slate-200 bg-white hover:border-blue-300 hover:shadow-xs"
                }`}
              >
                <div>
                  <div className="text-xs font-semibold text-blue-600">{meta.badge[locale]}</div>
                  <div className="mt-1 text-sm font-bold text-slate-900">
                    {meta.navLabel[locale]}
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">
                    {meta.description[locale]}
                  </p>
                </div>
                <div className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-blue-600 group-hover:translate-x-0.5 transition">
                  <span>{path}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </a>
            );
          })}
        </div>
      </section>

      {/* 使用场景 */}
      <section id="scenarios" className="scroll-mt-20">
        <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <SearchCheck className="h-5 w-5 text-blue-600" />
          <h2>{copy.scenariosHeading}</h2>
        </div>
        <p className="mt-1.5 text-sm text-slate-600">{copy.scenariosIntro}</p>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {copy.scenarios.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 引擎能力对比 */}
      <section id="engines-guide" className="scroll-mt-20">
        <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <BookOpen className="h-5 w-5 text-blue-600" />
          <h2>{copy.tableHeading}</h2>
        </div>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                {copy.tableCols.map((col) => (
                  <th key={col} className="px-4 py-3 font-semibold">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {copy.comparison.map((row) => (
                <tr key={row.name} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-slate-900">{row.name}</td>
                  <td className="px-4 py-3">{row.type}</td>
                  <td className="px-4 py-3 leading-relaxed">{row.strength}</td>
                  <td className="px-4 py-3 text-slate-500">{row.tip}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 常见问题 FAQ */}
      <section id="faq" className="scroll-mt-20">
        <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <HelpCircle className="h-5 w-5 text-blue-600" />
          <h2>{copy.faqHeading}</h2>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {copy.faqs.map((faq) => (
            <div
              key={faq.q}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <h3 className="text-sm font-bold text-slate-900">{faq.q}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{faq.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 隐私摘要与免责条款（带独立 /privacy 页面入口） */}
      <section
        id="privacy"
        className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
      >
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Lock className="h-4 w-4 text-blue-600" />
              <h3>{copy.privacyHeading}</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              {copy.privacyBody(brandName)}
            </p>
            <a
              href="/privacy"
              onClick={(e) => handleLinkClick(e, "/privacy")}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
            >
              {copy.privacyMore}
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Scale className="h-4 w-4 text-blue-600" />
              <h3>{copy.disclaimerHeading}</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              {copy.disclaimerBody}{" "}
              <a
                href={`mailto:${APP_CONFIG.contactEmail}`}
                className="font-medium text-blue-600 hover:underline"
              >
                {APP_CONFIG.contactEmail}
              </a>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
