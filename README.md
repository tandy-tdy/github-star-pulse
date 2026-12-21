# GitHub Star Pulse

**历史竞速 × 黑马雷达**：交互式 **GitHub 开源项目 8 年历史动态竞速榜（Bar Chart Race）** 与 **近期黑马新星雷达（7 / 30 / 90 天）**，零依赖纯静态页面，由 GitHub Actions 自动通过 GitHub 官方 API 每日刷新雷达、每周刷新历史并部署到 GitHub Pages。

👉 **在线访问**：https://tandy-tdy.github.io/github-star-pulse/

## 双视角特性

### 📜 历史竞速（慢变量 · 8 年开源编年史）
- **双模式竞速**：
  - `🏆 累计总 Star`：回放 2018-12 至今头部排位与时代格局更迭；
  - `🚀 月新增 Star 竞速`：按实际采样间隔折算标准月均值，还原历代爆款项目的空降与退潮。
- **9 个独立榜单**：覆盖 **全站 Top 100** 以及 **Python / JavaScript / TypeScript / Go / Rust / Java / C++ / C** 各语言独立 Top 50。
- **实时生态分类占比与纯代码过滤**：实时追踪 AI/Agent、教程/面试、资源清单、前端/UI、系统/开发工具在榜单中的比例变迁，支持一键勾选 **「仅看纯软件/代码」** 过滤书单与 Awesome 清单。
- **快速直达与 8 年轨迹浮窗**：点击仓库名 / `↗` 直接打开 GitHub 主页；点击任意柱状条弹出速览浮窗，查看累计曲线与月新增柱状图。

### 🔥 近期黑马雷达（快变量 · 早期高增速新星）
- **三档时间窗口**：**7 天新星**（近 7 天新建）、**30 天黑马**（近 30 天新建）、**90 天潜力**（近 90 天新建），避开几十万 Star 老巨头，专注捕捉低基数 + 陡斜率的早期好项目。
- **双维度排序与日增追踪**：支持按 **总 Star 数** 或 **日均增速（`★/天`）** 排序；每日自动滚动快照后展示 24h 日增与新入榜/排名升降标记。
- **多维筛选**：支持按编程语言、生态分类、**「仅看纯软件/代码」**、关键词或点击 Topic 标签即时筛选，同样附带实时生态分类占比条。

### ⚡ 工程与体验
- **零外部 CDN 依赖**：纯原生 HTML / CSS / JS，按需懒加载 `data/*.json`，自动跟随系统浅色/深色主题。
- **URL Hash 状态分享**：支持分享任意视角与时刻（如 `#tab=history&board=all&mode=gain&ym=2026-04` 或 `#tab=radar&win=d7&sort=velocity`）。

## 自动维护机制

- **定时任务**：`.github/workflows/update.yml` 每日 09:30（UTC+8）自动运行 `scripts/update_data.py --scope auto`：
  - **每日**调用 GitHub 官方 REST API（3 次请求）刷新 `data/radar.json`；
  - **每周一**（或历史数据超过 7 天未更新时）额外调用 9 次请求刷新全站 Top 100 与 8 大语言历史榜单，当月覆盖最新快照、月初自动追加新一期。
  - 也可在 Actions 页面手动点击 **Run workflow** 并按需选择 `all` / `radar` / `history` / `auto`。
- **数据守护与改名追踪**：仅使用内置 `GITHUB_TOKEN`，通过永久数字 `repo_id` 追踪历史仓库改名与组织迁移；若遇到 API 异常或条数/榜首异常下跌，脚本会自动中止写入以保护历史数据。

## 本地预览

```bash
python3 -m http.server 8080
# 打开 http://localhost:8080
```

## 数据来源与声明

- **2018-12 至 2026-12 历史基线**：整理自 [EvanLi/Github-Ranking](https://github.com/EvanLi/Github-Ranking)（MIT License，Copyright (c) 2018 Evan Li），已清洗早期 API 偶发漏抓并合并仓库改名/组织迁移。
- **每日雷达与每周历史增量**：通过 GitHub 官方 REST API 采集公开仓库聚合 Star 数、Fork 数与公开元数据，不涉及任何用户个人隐私信息。
- 本项目为非官方开源社区项目（Unofficial project, not affiliated with GitHub, Inc.），代码采用 [MIT License](./LICENSE) 开源。
