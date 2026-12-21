# GitHub Star Race

交互式 **GitHub Star 历史动态竞速榜（Bar Chart Race）**，零依赖纯静态页面，每周一由 GitHub Actions 自动通过 GitHub 官方 API 更新并部署到 GitHub Pages。

👉 **在线访问**：https://tandy-tdy.github.io/github-star-race/

## 特性

- **双模式竞速**：
  - `🏆 累计总 Star`：像看开源编年史一样回放 2018-12 至今的头部排位更迭；
  - `🚀 月新增 Star 竞速`：按实际采样间隔折算标准月均值，还原历代爆款项目的空降与退潮。
- **9 个独立榜单**：覆盖 **全站 Top 100** 以及 **Python / JavaScript / TypeScript / Go / Rust / Java / C++ / C** 各语言独立 Top 50。
- **实时生态分类占比**：实时统计 AI/Agent、教程/面试、资源清单、前端/UI、系统/开发工具在榜单中的比例变迁，支持一键勾选 **「仅看纯软件/代码」** 过滤书单与 Awesome 清单。
- **快速直达与 8 年轨迹**：点击仓库名 / `↗` 直接打开 GitHub 主页；点击任意柱状条弹出速览浮窗，查看累计曲线与月新增柱状图，支持 URL Hash 分享任意时刻（如 `#board=all&mode=gain&ym=2026-04`）。
- **零外部 CDN 依赖**：纯原生 HTML / CSS / JS，按需懒加载拆分后的 `data/*.json`，自动跟随系统浅色/深色主题。

## 自动维护机制

- **定时任务**：`.github/workflows/update.yml` 每周一 10:00（UTC+8）自动运行 `scripts/update_rankings.py`，也可在 Actions 页面手动点击 **Run workflow** 随时触发。
- **增量抓取与守护**：仅使用 GitHub Actions 内置 `GITHUB_TOKEN` 调用 GitHub REST API（约 15 次请求），通过永久数字 `repo_id` 追踪仓库改名与组织迁移；若遇到 API 异常或条数/榜首异常下跌，脚本会自动中止写入以保护历史数据。
- **当月覆盖、月初新增**：每周更新会刷新当前月份（`YYYY-MM`）的快照为最新一周数据，进入新月份的首个周一自动追加新的一期。

## 本地预览

```bash
python3 -m http.server 8080
# 打开 http://localhost:8080
```

## 数据来源与声明

- **2018-12 至 2026-12 历史基线**：整理自 [EvanLi/Github-Ranking](https://github.com/EvanLi/Github-Ranking)（MIT License，Copyright (c) 2018 Evan Li），已清洗早期 API 偶发漏抓并合并仓库改名/组织迁移。
- **后续每周增量更新**：通过 GitHub 官方 REST API 采集公开仓库聚合 Star 数，不涉及任何用户个人隐私信息。
- 本项目为非官方开源社区项目（Unofficial project, not affiliated with GitHub, Inc.），代码采用 [MIT License](./LICENSE) 开源。
