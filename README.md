<div align="center">

<img src="./public/logo.png" width="88" height="88" alt="my-fluxread logo" style="border-radius: 20px;" />

<h1>my-fluxread</h1>

<p><strong>基于 Miniflux 的现代、轻拟物、高可读性 RSS 阅读器</strong></p>

<p>
  <img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs" alt="Next.js" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=flat-square&logo=tailwindcss" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Docker-261du%2Fmy--fluxread-2496ED?style=flat-square&logo=docker" alt="Docker" />
</p>

<p>
  <a href="#-界面预览">预览</a> ·
  <a href="#-特性">特性</a> ·
  <a href="#-快速部署">部署</a> ·
  <a href="#-环境变量">环境变量</a> ·
  <a href="#-快捷键">快捷键</a>
</p>

</div>

---

## 📸 界面预览

<div align="center">
  <img src="./docs/preview-reader.jpg" alt="阅读界面" width="100%" />
  <br /><br />
  <img src="./docs/preview-login.png" alt="登录界面" width="100%" />
</div>

---

## ✨ 特性

- **现代轻拟物三栏布局**：桌面端三栏高效阅读；手机端采用底部导航栏、底部订阅抽屉、阅读底栏，并支持**滑到底部上拉切下一篇**与返回手势。
- **四套主题 & 排版定制**：内置 **纯白 / 浅色 / 暖纸 / 深色** 四套主题，默认人文衬线字体（Newsreader + 思源宋体），支持自定义字号、行距、页宽与减弱动效。
- **阅读与多媒体增强**：自定义 16:9 影院视频播放器（支持倍速/全屏）、图片全屏灯箱、**混合中文搜索**、一键抓取全文、一键回到顶部。
- **完整 Miniflux 支持**：内置服务端 API 代理无 CORS 烦恼；支持 API Token / 账密登录（`HttpOnly` Cookie）或环境变量免登录；支持订阅/分类管理、自动后台同步与刷新。

---

## 🚀 快速部署

> 需先拥有一个正在运行的 [Miniflux](https://miniflux.app/) 实例。`my-fluxread` 为无状态前端，无需单独挂数据库。

### Docker Compose

```yaml
services:
  my-fluxread:
    image: 261du/my-fluxread:latest
    container_name: my-fluxread
    restart: unless-stopped
    ports:
      - "3000:3000"
    environment:
      MINIFLUX_URL: ""        # 可选，预填 FluxRead 容器可访问的 Miniflux 地址
      MINIFLUX_API_KEY: ""    # 可选，配置后单用户免登录
      COOKIE_SECURE: "false"  # HTTPS 反代或 Cloudflare Tunnel 建议设为 true
```

```bash
docker compose up -d
```

访问 `http://localhost:3000` 即可使用（默认监听 `0.0.0.0`，支持局域网访问）。

### 本地开发

```bash
npm ci
npm run dev
```

Windows 用户也可直接双击 [`start-test.bat`](./start-test.bat) 一键启动测试。

需要预填地址或连接私网 Miniflux 时，可将 `.env.example` 复制为 `.env` 并填写地址。提交前可运行 `npm run lint`、`npm run typecheck`、`npm run build` 和 `npm test`。测试使用本地模拟服务器和生产构建产物。CI 还会用 Chromium 验证未读分页、搜索竞态、批量已读和弹窗焦点。

---

## ⚙️ 环境变量

| 变量名 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `MINIFLUX_URL` | 空 | 登录页预填地址，也是环境变量免登录使用的地址 |
| `MINIFLUX_ALLOWED_URLS` | 空 | 逗号分隔的登录页地址建议，允许连接其中配置的私网地址 |
| `MINIFLUX_API_KEY` | 空 | Miniflux API Token（配置后免登录） |
| `MINIFLUX_USERNAME` / `MINIFLUX_PASSWORD` | 空 | Basic 认证免登录（可选） |
| `COOKIE_SECURE` | `false` | HTTPS 访问建议设为 `true` |

手动登录时，可直接输入公网 Miniflux 地址。私网地址需由管理员配置到 `MINIFLUX_URL` 或 `MINIFLUX_ALLOWED_URLS`。手动登录会话存于当前 FluxRead 进程，容器或进程重启后需要重新登录。使用免登录时，所有能访问 FluxRead 的访客共用环境变量配置的账号，可通过反向代理的访问控制限定访客范围。

---

## ⌨️ 快捷键

| 快捷键 | 功能 | 快捷键 | 功能 |
| :---: | :--- | :---: | :--- |
| `j` / `k` | 上一篇 / 下一篇 | `m` | 切换已读 / 未读 |
| `s` | 收藏 / 取消收藏 | `v` | 打开原文链接 |
| `/` | 聚焦搜索框 | `←` / `→` / `Esc` | 图片灯箱切图 / 关闭 |

---

## 🔄 自动构建

已内置 [`.github/workflows/docker-publish.yml`](./.github/workflows/docker-publish.yml)，推送代码自动构建 `amd64/arm64` 镜像并发布至 Docker Hub（`261du/my-fluxread:latest`）。在仓库 Secrets 配置 `DOCKERHUB_USERNAME` 与 `DOCKERHUB_TOKEN` 即可启用。
