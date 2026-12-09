# 书店每日励志 · 华为智慧屏版

这是一个面向华为智慧屏（TV）的每日励志动态展示程序脚手架。当前版本采用 HarmonyOS Stage 模型 ArkTS 工程，使用 ArkWeb 组件加载本地 H5 页面，因此不依赖网络，也不申请网络权限。

## 当前状态

- 已完成：HarmonyOS TV 工程骨架、全屏 Web 容器、按日期切换的主题文案、动态渐变背景、Web Audio 生成式背景音乐、背景主题切换、时钟与进度条。
- 未完成：真机画面校准、遥控器交互、书店专属视觉素材、上架签名与发布。
- 数据缺口：尚未确认用户电视的具体型号与系统版本，因此分辨率与安全区参数需要在真机上再校准。

## 目录结构

```text
.
├── AppScope/
│   └── app.json5                          # 应用全局配置
├── entry/
│   └── src/main/
│       ├── ets/
│       │   ├── entryability/EntryAbility.ets
│       │   └── pages/Index.ets            # ArkWeb 容器
│       └── resources/
│           ├── base/                      # 字符串、颜色、页面路由
│           └── rawfile/inspiration/       # 展示页
│               ├── index.html
│               ├── styles.css
│               ├── config.js              # 店名、轮播、背景与音乐配置
│               ├── quotes.js              # 每日句子
│               └── app.js                 # 选句与动效逻辑
├── scripts/generate_icon.py               # 生成应用图标
├── build-profile.json5
└── oh-package.json5
```

## 本地启动

1. 生成图标资源：

   ```bash
   python scripts/generate_icon.py
   ```

2. 打开 DevEco Studio 26.0.0 或更高版本，选择 `File > Open` 打开本目录。

3. 等待工程同步完成后，连接华为智慧屏或使用 TV 模拟器，点击运行。

4. 若 DevEco Studio 提示签名配置，请按向导生成调试证书。

## 修改内容

- 书店名称与副标题：编辑 `entry/src/main/resources/rawfile/inspiration/config.js` 中的 `storeName` 与 `subtitle`。
- 每日句子：编辑 `entry/src/main/resources/rawfile/inspiration/quotes.js`。
- 轮播节奏：修改 `config.js` 中的 `rotateSeconds`，单位为秒。
- 背景颜色：修改 `config.js` 中 `background.themes` 的色值；页面右下角“背景”按钮或键盘 `B` 键可以循环切换主题。
- 背景图片：把图片放进 `entry/src/main/resources/rawfile/inspiration/backgrounds/`，再把相对路径写进 `config.js` 的 `background.images`，并把 `background.mode` 设为 `image`。
- 背景音乐：`config.js` 中 `music.enabled` 控制是否启用，`music.volume` 控制音量；右下角“音乐”按钮或键盘 `M` 键可以开关。音乐由 Web Audio 实时生成，不需要外部音频文件。

浏览器的自动播放策略通常要求用户先与页面交互，页面才会播放有声内容，因此音乐会在首次点击或按键后启动（Mozilla, “媒体和 Web Audio API 的自动播放指南”）。程序按本地日期确定当天起始句子，并按设定间隔依次展示。页面不请求外部接口，所有文案都来自包内文件。

## 参考（MLA）

Huawei Developer Alliance. “智慧屏应用开发.” *华为开发者联盟*, https://developer.huawei.com/consumer/cn/doc/best-practices/bpta-matetv-guide. Accessed 9 Dec. 2026.

Huawei Developer Alliance. “构建第一个HarmonyOS应用(ArkTS).” *华为开发者联盟*, https://developer.huawei.com/consumer/cn/doc/HarmonyOS-Guides/start-with-ets-stage. Accessed 9 Dec. 2026.

Huawei Developer Alliance. “Web.” *华为开发者联盟*, https://developer.huawei.com/consumer/en/doc/harmonyos-references-V3/ts-basic-components-web-0000001333720957-V3/. Accessed 9 Dec. 2026.

Huawei Developer Alliance. “module.json5配置文件.” *华为开发者联盟*, https://developer.huawei.com/consumer/cn/doc/harmonyos-guides/module-configuration-file. Accessed 9 Dec. 2026.

Huawei Developer Alliance. “所有HarmonyOS开发套件版本.” *华为开发者联盟*, https://developer.huawei.com/consumer/cn/doc/harmonyos-faqs-V14/faqs-compiling-and-building-8-0000001967713965-V14. Accessed 9 Dec. 2026.

Mozilla. “媒体和 Web Audio API 的自动播放指南.” *MDN Web Docs*, https://developer.mozilla.org/zh-CN/docs/Web/Media/Guides/Autoplay. Accessed 9 Dec. 2026.
