import { ArrowLeft, Cookie, Lock, Mail, Scale, ShieldCheck } from "lucide-react";
import { APP_CONFIG } from "../config";
import { useI18n } from "../i18n";
import type { RoutePath } from "../routes";

interface PrivacyPageProps {
  onNavigate: (path: RoutePath) => void;
}

export function PrivacyPage({ onNavigate }: PrivacyPageProps) {
  const { locale, t, brandName } = useI18n();
  const isZh = locale === "zh";

  const sections = isZh
    ? [
        {
          icon: Lock,
          title: "1. 图片上传与数据处理说明",
          body: [
            `当您在 ${brandName} 上传本地图片或粘贴截图时，浏览器会优先在本地对超大尺寸图片进行缩放压缩，以降低网络传输耗时。`,
            "服务端仅在当前 HTTP 请求的内存中读取图片字节，并将其转发至您主动勾选的第三方公开搜索引擎（例如 Bing、百度识图、Copyseeker、Yandex 等）。",
            "我们不会将您的图片上传至公开图床、不会持久化保存原始图片文件，也不会将用户图片用于任何 AI 模型训练。",
          ],
        },
        {
          icon: ShieldCheck,
          title: "2. 临时缓存、安全过滤与防滥用日志",
          body: [
            "为减少重复查询对上游服务的压力，服务端会使用单向 SHA-256 哈希指纹在内存中短期缓存搜索结果列表（默认数小时内自动过期清除）。该哈希无法反推出您的原始图片。",
            "为防止恶意刷接口，服务端会按访客 IP 地址记录短期滑动窗口内的请求频次；该数据仅用于限流保护。",
            "公开站点默认启用安全过滤模式（Safe Mode），屏蔽成人专项图库并尽量过滤露骨结果，以维护安全的公共浏览环境。",
          ],
        },
        {
          icon: Cookie,
          title: "3. Cookie 与第三方广告服务（Google AdSense）",
          body: [
            "本站使用浏览器本地存储（localStorage）记录您的界面语言偏好（中文 / English），不包含个人身份信息。",
            "本站可能接入 Google AdSense 或其他合规第三方广告网络。第三方广告供应商（包括 Google）可能会使用 Cookie，根据您此前访问本站或其他网站的记录来投放相关广告。",
            "您可以随时访问 Google 广告设置（https://adssettings.google.com/）管理或停用个性化广告，或通过浏览器设置清除 Cookie。",
          ],
        },
        {
          icon: Scale,
          title: "4. 免责声明与合理使用规范",
          body: [
            `${brandName} 是反向图片搜索技术聚合导航工具，所有外部网页链接、标题与缩略图均实时来源于第三方搜索引擎，本站不拥有、不托管也不对其内容真实性或版权归属承担责任。`,
            "您在使用本服务时，应遵守所在地法律法规，不得上传侵犯他人隐私、肖像权、著作权或包含违法违规内容的图片，也不得使用自动化脚本恶意冲击接口。",
          ],
        },
      ]
    : [
        {
          icon: Lock,
          title: "1. Uploaded Images & Data Handling",
          body: [
            `When you upload a photo or paste a screenshot on ${brandName}, oversized images are resized locally in your browser before transmission.`,
            "Our backend processes uploaded image bytes strictly in memory for the lifetime of the request and forwards them only to the third-party reverse image search engines you explicitly selected.",
            "We do not publish user images, do not store raw image files permanently on disk, and do not use uploaded photos to train machine learning models.",
          ],
        },
        {
          icon: ShieldCheck,
          title: "2. Short-Lived Caching, Safe Mode & Abuse Prevention",
          body: [
            "To reduce redundant upstream requests, search result metadata may be cached briefly in memory using a one-way SHA-256 fingerprint that cannot be reversed back into your original photo.",
            "Short-term IP request counters are used solely for rate limiting and protecting service availability.",
            "Safe Mode is enabled by default on public deployments to exclude adult-only sources and filter explicit matches.",
          ],
        },
        {
          icon: Cookie,
          title: "3. Cookies & Third-Party Advertising (Google AdSense)",
          body: [
            "We store only your preferred display language (English / Chinese) in browser localStorage.",
            "This website may display ads served by Google AdSense or other third-party ad networks. Third-party vendors, including Google, use cookies to serve ads based on a user's prior visits to this website or other websites.",
            "You may opt out of personalized advertising by visiting Google Ads Settings (https://adssettings.google.com/) or adjusting your browser cookie preferences.",
          ],
        },
        {
          icon: Scale,
          title: "4. Disclaimer & Acceptable Use",
          body: [
            `${brandName} operates purely as a reverse image search aggregator. All result links and thumbnails originate from external public search engines; we do not host or claim ownership of third-party content.`,
            "Users agree not to upload unlawful, abusive, or private sensitive content without authorization, and not to run automated scraping traffic against this service.",
          ],
        },
      ];

  return (
    <article className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <a
          href="/"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey) return;
            e.preventDefault();
            onNavigate("/");
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t.backToSearch}
        </a>
        <span className="text-xs text-slate-400">
          {isZh ? "生效与更新：2026 年" : "Last updated: 2026"}
        </span>
      </div>

      <div className="space-y-4">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <section
              key={section.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
            >
              <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Icon className="h-4.5 w-4.5 text-blue-600" />
                <h2>{section.title}</h2>
              </div>
              <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-600">
                {section.body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </section>
          );
        })}

        <section className="rounded-2xl border border-blue-100 bg-blue-50/50 p-6">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Mail className="h-4.5 w-4.5 text-blue-600" />
            <h2>{isZh ? "5. 联系与版权反馈通道" : "5. Contact & Copyright Requests"}</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            {isZh
              ? "如您对本隐私政策、广告合规或版权事宜有任何疑问，请通过邮件联系站点管理员："
              : "If you have questions regarding this privacy policy, ad compliance, or copyright notices, please contact us at:"}{" "}
            <a
              href={`mailto:${APP_CONFIG.contactEmail}`}
              className="font-semibold text-blue-700 hover:underline"
            >
              {APP_CONFIG.contactEmail}
            </a>
          </p>
        </section>
      </div>
    </article>
  );
}
