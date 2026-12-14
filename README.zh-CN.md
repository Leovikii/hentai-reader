# <img src="src/assets/icon.svg" width="48" height="48" align="top" /> Hentai Reader

[![Version](https://img.shields.io/github/package-json/v/Leovikii/hentai-reader?label=version&color=F596AA)](https://github.com/Leovikii/hentai-reader/releases/latest)
[![License](https://img.shields.io/badge/license-GPL--3.0--only-blue)](LICENSE)

面向图库的高性能通用阅读器用户脚本，同时适配桌面端与触控设备。

**支持站点：** E-Hentai / ExHentai · 18comic（禁漫天堂）· 4KHD · [English](README.md)

## 功能特性

- **无限卷轴模式** — 连续纵向浏览并自动分页预取，同时保留原页面标签、标题与评论。
- **沉浸式阅读器** — 全屏阅读，支持键盘、滚轮、点击与滑动翻页，内置虚拟滚动缩略图面板。
- **动态双页阅读** — 宽屏自动将相邻竖图拼为可整体缩放的双页，支持左到右 / 日漫右到左排列；横图或窄屏自动回退单页。
- **画廊悬停预览** — E-Hentai / ExHentai 关闭卷轴时，鼠标悬停缩略图 400 ms 预览清晰图，支持关闭 / 适应窗口 / 紧凑模式（消耗站点图片配额）。
- **桌面与触控** — 统一左右点击翻页与中间显隐控件，支持拖曳/滑动翻页、垂直拖曳退出、缩放（按钮 / `Z` 键 / 双指）与触摸端自动隐藏。
- **性能与容错** — 前台优先调度、5/2 方向预取、有界共享缓存、节点切换自动重试、加载感知滚轮门控、18comic 反乱序解码与 4KHD 镜像域名适配。
- **自动播放** — 支持 1–60 秒间隔（默认 5 秒），加载中最多额外等待 5 秒不永久卡死。

## 安装

1. 安装 [Tampermonkey](https://www.tampermonkey.net/) 浏览器扩展
2. 从 [Sleazy Fork](https://sleazyfork.org/zh-CN/scripts/565718-hentai-reader) 或 [GitHub Release](https://github.com/Leovikii/hentai-reader/releases/latest/download/hentai-reader.user.js) 安装脚本

## 从源码构建

需要 Node.js 22.18 或更高版本，产物输出至 `dist/hentai-reader.user.js`。

```bash
npm install
npm run dev    # 开发模式（热重载）
npm run build  # 生产构建
npm test       # 回归测试
npm run check  # 类型检查、测试与生产构建
```

## 许可证

GNU General Public License v3.0 only（`GPL-3.0-only`），详见 [LICENSE](LICENSE)。
