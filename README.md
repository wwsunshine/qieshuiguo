# 一刀爆汁（E版）

切水果解压网页小游戏：经典 90 秒挑战、双人同屏 90 秒对战，支持车机浏览器全屏游玩、触屏/鼠标滑动切水果。

- 在线试玩：https://wwsunshine.github.io/qieshuiguo/
- 本仓库为纯静态站点，可直接通过 GitHub Pages 托管，无需任何后端。

## 目录结构

```
qieshuiguo/
├── index.html        # 页面结构 + 内联样式（约 23 KB）
├── three.min.js      # three.js r170（MIT）
├── app.js            # 游戏逻辑（约 100 KB）
├── assets/
│   ├── skins.webp    # 预烘焙的水果表皮/果肉图集
│   ├── liquid-0.webp # 果汁飞溅纹理 0
│   ├── liquid-1.webp # 果汁飞溅纹理 1
│   └── sfx.mp3       # 音效精灵图（80 kbps MP3）
└── .nojekyll
```

## 相对原版的优化

- 拆分为 HTML / JS / 图片 / 音频，首页 HTML 约 23 KB（样式内联，无额外 CSS 请求），首屏不再是一个约 4.9 MB 的内联大 HTML；gzip 后传输量由约 3.0 MB 降到约 1.1 MB。
- 脚本、贴图与音效优先走 jsDelivr CDN（国内访问更快），失败或超时会自动回退到本站 GitHub Pages 资源；首屏提前预加载三张 WebP 图集。
- 水果表皮/果肉纹理改为预烘焙图集，省去启动时在浏览器里用 Canvas 逐一绘制上万个圆的 10 秒级卡顿，点开始基本即进游戏。
- 音效改为外部 MP3 精灵图，进页面后再后台预取、首次点击时解码。
- 移除了原页面上的抖音账号展示与主页码弹窗，页面只保留游戏本身。
- 添加了图标，避免 favicon 404。

## 本地预览

```bash
python3 -m http.server 8231
# 浏览器打开 http://127.0.0.1:8231/
```

提示：游戏面向车机与触屏优化，车内请停车后游玩。
