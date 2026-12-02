# 谐音梗大师 🦆

看图猜谐音的网页小游戏。50 关、三档难度（入门/进阶/高手），手机优先适配，支持离线。

## 玩法

- 看谜面（emoji + 提示卡），点下方字块拼出谐音答案
- 每关 3 颗心，答错扣一颗；限时：入门 75s / 进阶 60s / 高手 50s
- 可用「💡提示」（自动填下一个字）和「⏱加时」（+15s）
- 答对弹「谐音小课堂」讲这个梗为什么好笑
- 关卡地图逐步解锁，进度本地保存；BGM 可开关

## 本地运行

纯静态，无需构建：

```bash
python3 -m http.server 8000
# 打开 http://localhost:8000
```

或直接部署到任意静态托管（GitHub Pages / Netlify / Vercel）。

## 文件

- `index.html` — 单文件游戏（题库+逻辑内联）
- `levels.js` / `game.js` — 题库与逻辑源（合并自这两个文件）
- `sw.js` / `manifest.webmanifest` — PWA 离线支持
- `icons/` — 各尺寸图标

## 改题

在 `levels.js` 的 `LEVELS` 数组里加一行即可（同时同步到 `index.html` 内联脚本）。
