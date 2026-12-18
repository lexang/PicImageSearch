# 生产级通用以图搜图站点 — 本地运行与 0 支出部署指南

本文档对应 `feat/web-production` 分支中的前后端分离架构：

- `backend/`：基于 FastAPI + PicImageSearch 原生异步引擎的后端服务，支持 SSE 逐引擎流式返回、图片 SHA-256 缓存、IP 双窗口限流、SSRF 校验、安全过滤（`SAFE_MODE=true` 默认屏蔽成人源与 NSFW）与 Cloudflare Turnstile 人机校验。
- `frontend/`：基于 React + TypeScript + Tailwind CSS + Vite 的响应式前端，内置 **SnapTrace 图寻**双语品牌、中英双语一键切换（海外访客自动默认英文）、浏览器端自动图片压缩、剪贴板 `Ctrl+V` 截图搜索、实时流式卡片、**5 个独立静态 SEO 落地页**（`/`、`/copyright-check`、`/similar-images`、`/anime-search`、`/privacy`）、合规 AdSense 广告位与隐私/免责声明。

---

## 一、本地联调运行

### 1. 启动后端（端口 `7860`）

```bash
# 在仓库根目录执行（已安装 backend/requirements.txt 依赖）
uvicorn backend.app.main:app --host 127.0.0.1 --port 7860 --reload
```

健康检查：<http://127.0.0.1:7860/api/health>  
引擎清单：<http://127.0.0.1:7860/api/engines>

如需在国内本地测试海外引擎，可设置代理环境变量后再启动：

```bash
export HTTP_PROXY_URL=http://127.0.0.1:1080
uvicorn backend.app.main:app --host 127.0.0.1 --port 7860
```

### 2. 启动前端（端口 `5173`）

```bash
cd frontend
pnpm install
pnpm dev
```

浏览器访问：<http://127.0.0.1:5173>（开发环境 Vite 会自动把 `/api/*` 反向代理至 `http://127.0.0.1:7860`）。

### 3. 运行测试与生产构建

```bash
# 后端自动化测试
python -m pytest backend/tests/test_api.py -v

# 前端类型检查与生产构建
cd frontend && pnpm build
```

---

## 二、0 支出线上部署方案

推荐组合：**Cloudflare Pages（前端，允许商用/挂广告） + Hugging Face Spaces Docker 或 Oracle Always Free VPS（海外后端）**。

### 第一步：部署后端（0 元海外出口）

#### 方式 A：Hugging Face Spaces（免绑卡、2 vCPU / 16GB RAM）

1. 在 Hugging Face 新建 Space，SDK 选择 **Docker（Blank）**。
2. 将仓库根目录下的 `PicImageSearch/`、`backend/` 及 `backend/Dockerfile`（放至 Space 根目录并命名为 `Dockerfile`）推送到该 Space。
3. 在 Space 的 **Settings -> Variables and secrets** 中配置环境变量：
   - `CORS_ORIGINS`：`https://你的前端域名`（如 `https://your-site.pages.dev,https://yourdomain.com`）
   - `SAFE_MODE`：`true`
   - `RATE_LIMIT_PER_MINUTE`：`8`
   - `RATE_LIMIT_PER_DAY`：`100`
   - 可选 Secrets：`TURNSTILE_SECRET_KEY`、`SAUCENAO_API_KEY`、`TRACEMOE_API_KEY`、`GOOGLE_NID_COOKIE`、`HTTP_PROXY_URL`
4. 构建完成后访问 `https://<你的空间名>.hf.space/api/health`，返回 `{"status":"ok",...}` 即成功。

#### 方式 B：Oracle Cloud Always Free / 任意海外 VPS（无休眠、体验最佳）

在仓库根目录执行：

```bash
docker build -f backend/Dockerfile -t picimagesearch-api .
docker run -d --name picimagesearch-api --restart unless-stopped \
  -p 7860:7860 \
  --env-file backend/.env \
  picimagesearch-api
```

再用 Caddy / Nginx 或 Cloudflare Tunnel 绑定 HTTPS 域名即可。

---

### 第二步：部署前端到 Cloudflare Pages（0 元、支持商用与挂广告）

1. 在 Cloudflare Dashboard -> **Workers & Pages -> Create -> Pages -> Connect to Git**。
2. 填入构建配置：
   - **Production branch**：`feat/web-production`（合并到 `main` 后可切回 `main`）
   - **Root directory**：`frontend`
   - **Build command**：`pnpm build`
   - **Build output directory**：`dist`
   - 构建时 Vite 插件会自动输出 `dist/copyright-check/index.html`、`dist/similar-images/index.html`、`dist/anime-search/index.html`、`dist/privacy/index.html` 及 `_redirects`，无需额外 SSR 服务器。
3. 在 **Settings -> Environment variables** 中添加：
   - `VITE_API_BASE_URL`：你的后端 HTTPS 地址（例如 `https://<你的空间名>.hf.space`，末尾不加 `/`）
   - `VITE_SITE_NAME`：你的站点名称
   - `VITE_CONTACT_EMAIL`：你的联系与版权申诉邮箱
   - 如开启人机验证：`VITE_TURNSTILE_SITE_KEY`（与后端 `TURNSTILE_SECRET_KEY` 配对）
4. 部署完成后绑定自有域名，并在 `frontend/public/robots.txt` 与 `frontend/public/sitemap.xml` 中替换成你的正式域名。

---

## 三、Google AdSense 接入与过审检查清单

1. **保持 `SAFE_MODE=true`**：确保公开站点不出现 E-Hentai 等成人源，且自动过滤 `TraceMoe` 成人条目、`SauceNAO` 使用 `hide=3`。
2. **先上线内容、再申广告**：
   - 未通过审核前保持 `VITE_ADSENSE_CLIENT` 为空且 `VITE_SHOW_AD_PLACEHOLDERS=false`，避免页面出现空白或占位广告框。
   - 确认隐私政策、免责声明与联系邮箱可正常展示。
3. **过审后开启变现**：
   - 将 `frontend/public/ads.txt.example` 复制为 `frontend/public/ads.txt`，填入你的发布商 ID；
   - 在 Cloudflare Pages 环境变量中配置 `VITE_ADSENSE_CLIENT` 与 `VITE_ADSENSE_SLOT_TOP` / `MID` / `BOTTOM`，重新触发构建即可生效。
