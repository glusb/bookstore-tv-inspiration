# 书店每日励志 · 华为智慧屏版

这是一个面向华为智慧屏（TV）的每日励志动态展示程序脚手架。当前版本采用 HarmonyOS Stage 模型 ArkTS 工程，使用 ArkWeb 组件加载本地 H5 页面；页面默认展示包内素材，也可通过局域网内容管理服务拉取最新句子、背景图片和音乐，因此声明了网络权限。

## 当前状态

- 已完成：HarmonyOS TV 工程骨架、全屏 Web 容器、按日期切换的主题文案、森林光束图片背景、中式五声音阶低频背景音乐、背景主题切换、时钟、本地局域网内容管理页面。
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
│               ├── app.js                 # 选句与动效逻辑
│               ├── backgrounds/           # 背景图片素材
│               └── audio/                 # 背景音乐素材
├── scripts/generate_icon.py               # 生成应用图标
├── tools/local-admin/                     # 局域网内容管理服务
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

## 联网内容管理（无需重新编译）

本工程提供本地局域网内容管理服务。店员可以在网页里修改句子、上传背景图片和轻音乐；电视会按 `config.js` 中的 `remote.refreshSeconds` 定时拉取最新配置，默认每 60 秒一次。

1. 在门店电脑上安装 Node.js 18 或更高版本。
2. 在项目根目录运行 `node tools/local-admin/server.js`，或者直接双击 `tools/local-admin/start.bat`。

3. 电脑浏览器打开 `http://127.0.0.1:8787/admin`。
4. 页面会显示本机局域网地址，例如 `http://192.168.1.108:8787/api/config`。
5. 首次安装电视应用前，请把这个地址填入 `entry/src/main/resources/rawfile/inspiration/config.js` 的 `remote.endpoint`，然后重新编译一次。
6. 以后店员只需在管理页修改内容并点击“保存并发布”，电视会在下一轮自动拉取；无需重新编译应用。

管理页的数据文件位于 `tools/local-admin/data/config.json`，上传的图片和音乐位于 `tools/local-admin/data/uploads/`。该服务只适合在同一 Wi-Fi 的门店局域网内使用，不提供登录鉴权，不应直接暴露到公网。

电视端在拉取失败时会继续使用包内 `quotes.js`、`config.js` 和内置生成式音乐，因此断网或电脑关机不会导致屏幕空白。工程已在 `entry/src/main/module.json5` 中声明 `ohos.permission.INTERNET`，用于本地局域网读取（Huawei Developer Alliance, “Development Preparations”）。

## 修改内容

- 店名、句子、图片和音乐：优先使用联网内容管理页面修改；电视会自动更新。
- 书店名称与副标题：`config.js` 中的 `storeName` 与 `subtitle` 仍然是离线兜底值。
- 每日句子：`quotes.js` 仍然是离线兜底句子列表；联网状态下拉取管理页保存的版本。
- 轮播节奏：管理页可修改 `rotateSeconds`，单位为秒。
- 背景颜色：`config.js` 中 `background.themes` 定义色值；页面右下角“背景”按钮或键盘 `B` 键可以循环切换主题。
- 背景图片：在管理页上传图片，并把背景模式改为“背景图片轮播”；上传后的地址会自动写入云端配置。
- 背景音乐：在管理页上传音频文件后，电视优先播放该文件；没有上传时，电视使用 Web Audio 生成的轻音乐。右下角“音乐”按钮或键盘 `M` 键可以开关。

浏览器的自动播放策略通常要求用户先与页面交互，页面才会播放有声内容，因此音乐会在首次点击或按键后启动（Mozilla, “媒体和 Web Audio API 的自动播放指南”）。程序按本地日期确定当天起始句子，并按设定间隔依次展示。包内默认背景为 `backgrounds/forest-light.png`，默认音乐为 `audio/chinese-calm.wav`；联网成功时以管理页保存的内容为准，联网失败时回退到这些包内素材。

## 参考（MLA）

Huawei Developer Alliance. “智慧屏应用开发.” *华为开发者联盟*, https://developer.huawei.com/consumer/cn/doc/best-practices/bpta-matetv-guide. Accessed 9 Dec. 2026.

Huawei Developer Alliance. “构建第一个HarmonyOS应用(ArkTS).” *华为开发者联盟*, https://developer.huawei.com/consumer/cn/doc/HarmonyOS-Guides/start-with-ets-stage. Accessed 9 Dec. 2026.

Huawei Developer Alliance. “Development Preparations.” *华为开发者联盟*, https://developer.huawei.com/consumer/en/doc/harmonyos-guides/graphics-accelerate-assetdownload-prepare/. Accessed 9 Dec. 2026.

Huawei Developer Alliance. “Web.” *华为开发者联盟*, https://developer.huawei.com/consumer/en/doc/harmonyos-references-V3/ts-basic-components-web-0000001333720957-V3/. Accessed 9 Dec. 2026.

Huawei Developer Alliance. “module.json5配置文件.” *华为开发者联盟*, https://developer.huawei.com/consumer/cn/doc/harmonyos-guides/module-configuration-file. Accessed 9 Dec. 2026.

Huawei Developer Alliance. “所有HarmonyOS开发套件版本.” *华为开发者联盟*, https://developer.huawei.com/consumer/cn/doc/harmonyos-faqs-V14/faqs-compiling-and-building-8-0000001967713965-V14. Accessed 9 Dec. 2026.

Mozilla. “媒体和 Web Audio API 的自动播放指南.” *MDN Web Docs*, https://developer.mozilla.org/zh-CN/docs/Web/Media/Guides/Autoplay. Accessed 9 Dec. 2026.
