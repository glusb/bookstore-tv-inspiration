# 书店每日励志 · 华为智慧屏版

这是一个面向华为智慧屏（TV）的每日励志动态展示程序脚手架。当前版本采用 HarmonyOS Stage 模型 ArkTS 工程，使用 ArkWeb 组件加载本地 H5 页面；页面默认展示包内素材，也可通过局域网内容管理服务拉取最新句子、背景图片和音乐，因此声明了网络权限。

## 当前状态

- 已完成：HarmonyOS TV 工程骨架、全屏 Web 容器、按日期切换的主题文案、森林光束图片背景、中式五声音阶低频背景音乐、背景主题切换、时钟、本地局域网内容管理页面。
- 未完成：真机画面校准、遥控器交互、书店专属视觉素材、上架签名与发布。
- 已知设备：用户电视为 `HD98SOKA`（华为智慧屏 V 98），系统版本为 `HarmonyOS 4.3.0.130`；原生 HAP 真机部署暂未完成，门店可先用网页版展示。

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
├── android-usb/                           # U 盘安装的 Android TV WebView 工程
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

## 网页版门店展示（无需安装 HAP）

当前电视系统版本不满足公开文档中的 DevEco 本地真机运行前提，因此门店可以先用网页版展示。网页版使用同一套句子、背景图和音乐内容，店员仍然通过管理页更新。

1. 在门店电脑上安装 Node.js 18 或更高版本。
2. 双击 `tools/local-admin/start.bat` 启动管理服务。
3. 在电脑浏览器打开 `http://127.0.0.1:8787/display`，确认展示页正常显示。
4. 在浏览器按 `F11` 进入全屏。
5. 用 HDMI 线把电脑接到电视，或把电脑画面投屏到电视。这样电视上看到的是电脑浏览器中的展示页。
6. 如果电视自带浏览器并且允许访问局域网，也可以直接在电视浏览器打开 `http://电脑IP:8787/display`；这一步取决于电视浏览器能力，本项目不依赖它。
7. 店员管理地址仍是 `http://127.0.0.1:8787/admin`。保存内容后，展示页最多 60 秒自动更新；也可以按 `F5` 立即刷新。
8. 音乐需要用户先点击页面或按一次 `M` 键后才会启动，这是浏览器自动播放策略的要求（Mozilla, “媒体和 Web Audio API 的自动播放指南”）。

网页版展示页会自动把远程配置接口设为同源的 `/api/config`，因此不需要再修改 `config.js` 里的 `remote.endpoint`。`config.js` 中的地址只用于原生 HAP 真机部署。

## U 盘 APK 安装包（HD98SOKA 推荐路线）

华为官方支持页说明，HarmonyOS 4.3 智慧屏支持在 `全部应用 > 媒体中心 > U盘 > 文件` 中安装第三方应用；华为英文支持页进一步说明该入口兼容 APK 格式安装包。因此，门店可以不用 DevEco 真机调试，改为用 U 盘安装 APK。（华为消费者业务官网，“华为智慧屏如何安装/卸载第三方应用”；Huawei Consumer Business UK, “How to install a third-party app on the HUAWEI Vision using a USB flash drive”）

这个 APK 是 Android TV WebView 容器。它把当前 24 句、森林背景和中式低频音乐打包进去作为离线兜底，安装后通过电视自身的网络定时拉取线上内容，因此不需要门店电脑常开，也不需要在电视上打开浏览器。

1. 在电脑上安装 Android Studio，并完成 Android SDK 初始化。请确保已安装 `Android SDK Platform 34` 和 `Android SDK Build-Tools 34.0.0`。Android Studio 会自带 JDK（JBR）与匹配的 Gradle。
2. 先在管理页 `http://127.0.0.1:8787/admin` 更新句子、背景和音乐并保存。
3. 用 Android Studio 选择 `File > Open` 打开 `android-usb` 目录，等待 Gradle 同步完成。本工程使用 AGP 8.5.2，需要 Gradle 8.7 或更高版本；IDE 会自动使用匹配版本。
4. 选择 `Build > Build Bundle(s) / APK(s) > Build APK(s)` 构建。这是推荐路径，不要求系统 PATH 里存在 `gradle` 命令。
5. 也可以运行 `android-usb/build-apk.bat`。这是一个纯 ASCII 启动器，实际逻辑在 `android-usb/build-apk.js`，这样中文提示不会受 Windows 批处理代码页影响。脚本会先调用 `prepare-assets.js` 把管理页内容写入 `assets/www`，再自动定位 JDK 与 Android SDK、生成 `local.properties`，最后构建并把产物复制到 `dist/bookstore-tv-usb.apk`。脚本默认在 `D:\bookstore-apk-tools` 下寻找 `jdk17`、`gradle-8.7` 和 `android-sdk`，可用环境变量 `BOOKSTORE_TOOLS_DIR` 覆盖该目录。本机另部署这套工具链，是因为 Android Studio 自带 JBR 为 OpenJDK 25，与 AGP 8.5.2 所需的 JDK 17 不匹配。本机构建已完成，成品为 `dist/bookstore-tv-usb.apk`（4,961,280 字节，包名 `com.bookstore.tvinspiration.usb`，versionCode 1，含 INTERNET 权限，v1+v2 debug 签名）。
6. 构建完成后找到 APK：IDE 构建产物在 `android-usb/app/build/outputs/apk/debug/app-debug.apk`；用 `build-apk.bat` 构建时脚本会自动复制为 `dist/bookstore-tv-usb.apk`。把 APK 复制到 U 盘根目录。华为官方建议把 APK 放在 U 盘根目录，不要放在中文目录里。（华为消费者业务官网，“华为智慧屏第三方应用安装失败”）
7. 在电视上进入 `全部应用 > 媒体中心 > U盘 > 文件`，选择 APK 并安装。
8. 以后更新励志句和主题色时，不需要重新生成 APK，直接修改线上内容文件即可，详见下一节。只有更换背景图或音乐文件、或升级 APK 本身时，才需要重新构建并用 U 盘覆盖安装。

华为官方资料说明，智慧屏支持识别 exFAT、FAT16 和 NTFS 文件系统；其中 FAT32 格式的 U 盘无法识别，建议格式化为 NTFS。（华为消费者业务官网，“华为智慧屏支持连接USB存储设备的规格”）

## 联网自动同步内容（U 盘 APK 安装后）

APK 安装后，电视通过自身的 WiFi 定时拉取内容，门店电脑不需要常开。内容文件位于 GitHub 仓库的 `tools/local-admin/data/config.json`，结构为 `{version, config, quotes}`。

- 主线路：`https://cdn.jsdelivr.net/gh/glusb/bookstore-tv-inspiration@main/tools/local-admin/data/config.json`
- 备用线路：`https://raw.githubusercontent.com/glusb/bookstore-tv-inspiration/main/tools/local-admin/data/config.json`
- 刷新周期：60 秒。主线路失败时自动切换备用线路；两条都失败时，电视继续使用 APK 内置的 24 句、森林背景和中式低频音乐，屏幕不会空白。
- 请求会附加时间戳参数 `_ts`，用于绕过 CDN 缓存。本机实测 jsDelivr 返回 `Cache-Control: public, max-age=604800`，因此该参数不能省略。
- 本机实测 `cdn.jsdelivr.net` 稳定返回 200 且 `Access-Control-Allow-Origin: *`；`raw.githubusercontent.com` 出现连续超时，`github.com` 主站也超时。因此以 jsDelivr 为主线路。

店员更新内容的方式：在手机或电脑浏览器打开 GitHub 仓库中的 `tools/local-admin/data/config.json`，编辑 `quotes` 数组里各条目的 `text` 字段后提交。电视会在下一轮刷新时显示新句子。**这一步在浏览器完成，不在电视上完成**；电视只负责联网拉取和展示。

更换背景图或音乐：把文件上传到仓库后，将 `config.background.images` 或 `config.music.src` 改为 `https://` 开头的绝对地址，电视会直接加载线上素材。包内相对路径（如 `audio/chinese-drive.wav`）仍然有效，对应 APK 内置素材。

已知限制：jsDelivr 对 `@main` 分支存在 CDN 缓存，改动后电视可能延迟数分钟才显示新内容，重启电视端应用可立即重新拉取。电视端 WebView 的实际联网行为需在装上 APK 后真机确认；本机只验证了内容地址可达、CORS 开放、数据结构一致，以及远程拉取逻辑的主备切换与缓存穿透。

## 联网内容管理（无需重新编译）

本工程提供本地局域网内容管理服务。店员可以在网页里修改句子、上传背景图片和轻音乐；电视会按 `config.js` 中的 `remote.refreshSeconds` 定时拉取最新配置，默认每 60 秒一次。

1. 在门店电脑上安装 Node.js 18 或更高版本。
2. 在项目根目录运行 `node tools/local-admin/server.js`，或者直接双击 `tools/local-admin/start.bat`。

3. 电脑浏览器打开 `http://127.0.0.1:8787/admin`。
4. 页面会显示本机局域网地址，例如 `http://192.168.1.108:8787/api/config`。
5. 首次安装电视应用前，请把这个地址填入 `entry/src/main/resources/rawfile/inspiration/config.js` 的 `remote.endpoint`，然后重新编译一次。网页版展示不需要执行此步。
6. 以后店员只需在管理页修改内容并点击“保存并发布”，电视或网页展示页会在下一轮自动拉取；无需重新编译应用。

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

浏览器的自动播放策略通常要求用户先与页面交互，页面才会播放有声内容，因此音乐会在首次点击或按键后启动（Mozilla, “媒体和 Web Audio API 的自动播放指南”）。程序按本地日期确定当天起始句子，并按设定间隔依次展示。包内默认背景为 `backgrounds/forest-light-wide.png`，默认音乐为 `audio/chinese-drive.wav`；联网成功时以管理页保存的内容为准，联网失败时回退到这些包内素材。

## 参考（MLA）

Huawei Consumer Business UK. “How to install a third-party app on the HUAWEI Vision using a USB flash drive.” *Huawei Consumer Business UK*, https://consumer.huawei.com/uk/support/content/en-gb15815774. Accessed 9 Dec. 2026.

华为消费者业务官网. “华为智慧屏第三方应用安装失败.” *华为消费者业务官网*, https://consumer.huawei.com/cn/support/content/zh-cn15773624. Accessed 9 Dec. 2026.

华为消费者业务官网. “华为智慧屏支持连接USB存储设备的规格.” *华为消费者业务官网*, https://consumer.huawei.com/cn/support/content/zh-cn15812774. Accessed 9 Dec. 2026.

华为消费者业务官网. “华为智慧屏如何安装/卸载第三方应用.” *华为消费者业务官网*, https://consumer.huawei.com/cn/support/content/zh-cn01089258. Accessed 9 Dec. 2026.

Huawei Developer Alliance. “智慧屏应用开发.” *华为开发者联盟*, https://developer.huawei.com/consumer/cn/doc/best-practices/bpta-matetv-guide. Accessed 9 Dec. 2026.

Huawei Developer Alliance. “构建第一个HarmonyOS应用(ArkTS).” *华为开发者联盟*, https://developer.huawei.com/consumer/cn/doc/HarmonyOS-Guides/start-with-ets-stage. Accessed 9 Dec. 2026.

Huawei Developer Alliance. “Development Preparations.” *华为开发者联盟*, https://developer.huawei.com/consumer/en/doc/harmonyos-guides/graphics-accelerate-assetdownload-prepare/. Accessed 9 Dec. 2026.

Huawei Developer Alliance. “Web.” *华为开发者联盟*, https://developer.huawei.com/consumer/en/doc/harmonyos-references-V3/ts-basic-components-web-0000001333720957-V3/. Accessed 9 Dec. 2026.

Huawei Developer Alliance. “module.json5配置文件.” *华为开发者联盟*, https://developer.huawei.com/consumer/cn/doc/harmonyos-guides/module-configuration-file. Accessed 9 Dec. 2026.

Huawei Developer Alliance. “所有HarmonyOS开发套件版本.” *华为开发者联盟*, https://developer.huawei.com/consumer/cn/doc/harmonyos-faqs-V14/faqs-compiling-and-building-8-0000001967713965-V14. Accessed 9 Dec. 2026.

Mozilla. “媒体和 Web Audio API 的自动播放指南.” *MDN Web Docs*, https://developer.mozilla.org/zh-CN/docs/Web/Media/Guides/Autoplay. Accessed 9 Dec. 2026.
