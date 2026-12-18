import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

interface StaticSeoRoute {
  slug: string;
  title: string;
  description: string;
}

const STATIC_SEO_ROUTES: StaticSeoRoute[] = [
  {
    slug: "copyright-check",
    title: "Image Copyright & Source Checker | 图片来源与版权盗图追踪 — SnapTrace",
    description:
      "Check where an image appears online and track unauthorized reposts across Copyseeker, TinEye, Bing, and Baidu exact-match reverse image search.",
  },
  {
    slug: "similar-images",
    title: "Find HD Originals & Similar Images | 高清原图与相似图片搜索 — SnapTrace",
    description:
      "Turn blurry thumbnails or screenshots into high-resolution originals and visually similar photos across Bing, Yandex, Baidu, and Copyseeker.",
  },
  {
    slug: "anime-search",
    title: "Anime Screenshot & Artwork Source Finder | 动漫截图搜番与画师溯源 — SnapTrace",
    description:
      "Identify anime episodes, timestamps, characters, and original illustrators in seconds with SauceNAO, TraceMoe, AnimeTrace, and Ascii2D.",
  },
  {
    slug: "privacy",
    title: "Privacy Policy & Disclaimer | 隐私政策与免责声明 — SnapTrace",
    description:
      "Learn how SnapTrace processes uploaded images, temporary result caching, third-party advertising cookies, terms of use, and copyright requests.",
  },
];

function escapeHtmlAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * 构建完成后为每个独立 SEO 落地页生成真实的静态 dist/<route>/index.html，
 * 使搜索引擎爬虫和 Cloudflare Pages 直访任意落地页都能立即拿到独立 title/description。
 */
function generateSeoRoutesPlugin(): Plugin {
  return {
    name: "generate-static-seo-routes",
    closeBundle() {
      const distDir = path.resolve(__dirname, "dist");
      const baseHtmlPath = path.join(distDir, "index.html");
      if (!fs.existsSync(baseHtmlPath)) return;

      const baseHtml = fs.readFileSync(baseHtmlPath, "utf-8");

      for (const route of STATIC_SEO_ROUTES) {
        const safeTitle = escapeHtmlAttr(route.title);
        const safeDesc = escapeHtmlAttr(route.description);

        let html = baseHtml.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
        html = html.replace(
          /<meta\s+name="description"\s+content="[\s\S]*?"\s*\/>/i,
          `<meta name="description" content="${safeDesc}" />`
        );
        html = html.replace(
          /<meta\s+property="og:title"\s+content="[\s\S]*?"\s*\/>/i,
          `<meta property="og:title" content="${safeTitle}" />`
        );
        html = html.replace(
          /<meta\s+property="og:description"\s+content="[\s\S]*?"\s*\/>/i,
          `<meta property="og:description" content="${safeDesc}" />`
        );

        const targetDir = path.join(distDir, route.slug);
        fs.mkdirSync(targetDir, { recursive: true });
        fs.writeFileSync(path.join(targetDir, "index.html"), html, "utf-8");
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), generateSeoRoutesPlugin()],
  server: {
    proxy: {
      "/api": {
        target: "http://127.0.0.1:7860",
        changeOrigin: true,
      },
    },
  },
});
