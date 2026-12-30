# my-fluxread — 现代 Miniflux RSS 阅读器

**my-fluxread** 是一个基于 **Next.js + TypeScript + Tailwind CSS** 构建的现代 RSS 阅读器，后端完全依赖 [Miniflux](https://miniflux.app/)。通过内置服务端 API 代理彻底解决跨域问题，融合人文衬线排版、轻拟物触感与流畅动效，提供桌面三栏与手机原生般的一体化阅读体验。

## 核心特性

- **现代轻拟物三栏布局 & 原生级移动端适配**
  - **桌面端**：左侧边栏（智能视图 + 分类/订阅树）、中间文章卡片列表、右侧沉浸式阅读区。
  - **手机端**：底部 4 栏拇指导航（未读/今日/收藏/订阅）、底部弹出订阅抽屉、阅读页底部快捷工具栏、支持**滑到底部继续上拉切换下一篇**与系统返回手势。
- **高可读性排版与偏好设置（⚙️ / Aa）**
  - 四套精选主题：**纯白（极简净白）**、**浅色（米白纸张）**、**暖纸（护眼羊皮）**、**深色（暖炭黑夜）**。
  - 内置 **Newsreader + 思源宋体** 人文衬线字体，支持无衬线/等宽切换、字号（14–24px）、行距、页面宽度及实时预览。
  - 支持自动标为已读开关、列表摘要/缩略图开关、默认视图、排序顺序、自动后台同步间隔、减弱动态效果等丰富设置。
- **多媒体与阅读增强**
  - **自定义影院视频播放器**：支持正文 `<video>` 与附件视频，提供倍速（1x–2x）、进度拖拽、全屏与防盗链回退打开。
  - **图片全屏灯箱**：点击正文图片即可放大查看，支持多图左右切换、缩放与原图打开。
  - **混合中文搜索**：结合 Miniflux 全文搜索与本地子串匹配，完美支持中文与多关键词检索。
  - **一键回到顶部**：桌面与手机端列表/正文均配备醒目悬浮回到顶部按钮。
  - **键盘快捷键**：`j` 上一篇、`k` 下一篇、`m` 已读/未读、`s` 收藏、`v` 打开原文、`/` 聚焦搜索。
- **完整 Miniflux 核心能力**
  - 未读 / 今日更新 / 收藏 / 全部 / 分类 / 单源视图、一键抓取原文全文（`fetch-content`）、新增订阅与分类、手动刷新、取消订阅、全部标为已读。
- **灵活安全认证**
  - 支持环境变量免登录，或通过网页端使用 API Token / 用户名密码登录（凭证以 `HttpOnly` Cookie 安全存储于服务端）。

---

## 快速开始（Docker Compose 部署）

直接拉取 `261du/my-fluxread:latest` 启动 **my-fluxread**，连接你已有的 Miniflux 实例：

```bash
docker compose up -d
```

启动后访问 `http://localhost:3000`（默认支持局域网访问），在登录界面填入你的 Miniflux 地址与 **API Token**（或用户名/密码）即可使用。

如需单用户免登录，可复制 `.env.example` 为 `.env` 并配置 `MINIFLUX_URL` 与 `MINIFLUX_API_KEY`。

---

## GitHub Actions 自动构建并推送 Docker Hub

仓库已内置 [docker-publish.yml](.github/workflows/docker-publish.yml)，推送代码到 `main`/`master` 分支或打 `v*.*.*` 标签时，会自动构建 **linux/amd64 + linux/arm64** 多架构镜像并推送至 Docker Hub（`261du/my-fluxread:latest`）。

在 GitHub 仓库的 **Settings → Secrets and variables → Actions → New repository secret** 中添加以下两个密钥即可启用：

- `DOCKERHUB_USERNAME`：你的 Docker Hub 用户名（`261du`）
- `DOCKERHUB_TOKEN`：你的 Docker Hub Access Token（在 Docker Hub 账户设置 → Personal Access Tokens 中创建，权限选 Read & Write）

---

## 本地开发与 Windows 一键测试

### Windows 一键启动

直接双击项目根目录的 `start-test.bat` 即可自动安装依赖、启动开发服务器（支持局域网访问）并自动打开浏览器。

### 命令行启动

```bash
npm install
cp .env.example .env.local
npm run dev
```

打开 `http://localhost:3000` 即可预览。
