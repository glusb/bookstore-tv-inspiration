# 未来书屋 · 抖音 / 小红书读书短视频

面向抖音、小红书的**竖屏 9:16 读书短视频批量生产工程**。改一份 JSON，就能一次生成多期视频、双平台封面和发布文案。

## 定位与风格

本工程按「文字共鸣型读书短视频」设计：一本书作引子，一段原创读后随笔作主体，一句金句收尾，结尾引导评论。它不是讲书结构或知识点，也不复述书中情节。

我对参照账号「芸曦读书」的公开信息只做事实归纳：该抖音账号简介写着「静下来读书，用文字填满内心」，并注明「视频同款书籍在商品橱窗」；其一条公开内容以《暮色将尽》为书目、用散文式文字谈生命力，带 `#读书分享 #文字共鸣 #文学` 一类标签。本工程沿用的是**形式**（书目 + 情绪共鸣文案 + 金句 + 话题标签），所有文案均为「未来书屋」原创，没有复制该账号的任何句子。

## 目录

| 路径 | 作用 |
| --- | --- |
| `data/books.json` | 唯一内容源：账号信息、视频参数、4 组配色、3 期脚本 |
| `player/index.html` | 自包含 9:16 预览器，可在浏览器里按分镜节奏预览三期效果 |
| `scripts/make_frames.py` | 生成每期 8 张 1080×1920 分镜帧 + 抖音/小红书封面 |
| `scripts/render_mp4.sh` | 批量合成 1080×1920 MP4（淡入淡出转场 + 背景音乐） |
| `assets/bgm.wav` | 背景音乐 |
| `publish/发布文案.md` | 抖音、小红书各 3 期的标题、正文与话题标签 |
| `output/EP01` ～ `EP03` | 每期成品：MP4、两张封面、分镜帧 |
| `.github/workflows/build-reading-video.yml` | 推送内容后由 GitHub Actions 自动批量出片并发布 Release |

## 每期结构（约 37 秒）

钩子 3 秒 → 书目 3 秒 → 4 句正文各 5.5 秒 → 金句 5 秒 → 落版与互动引导 4 秒。关键信息放在画面中部，上下各留 150px 安全区，避免被平台界面元素遮挡。

## 本机生成

```bash
python -m pip install Pillow
python -m pip install imageio-ffmpeg        # 本机没有 ffmpeg 时
python reading-video/scripts/make_frames.py
bash reading-video/scripts/render_mp4.sh
```

Windows Git Bash 若找不到 ffmpeg，可先设 `FFMPEG_BIN`，或直接用 `imageio-ffmpeg` 提供的二进制。产物落在 `output/EP01` ～ `output/EP03`。

## 换一批新内容

只需编辑 `data/books.json` 的 `episodes` 数组，每期一条：

- `id`：期号，也是输出目录名，例如 `EP04`。
- `book`：书名，画面显示《书名》。
- `hook`：前 3 秒的钩子，同时用作封面大字。
- `lines`：正文 4 句，每句一张分镜。
- `quote`：金句。
- `cta`：结尾互动引导。
- `theme`：从 `paper / forest / night / river` 选配色。

`account.name`、`account.slogan` 改一处即可全批次同步。视频时长在 `video` 里调。

## 用 GitHub 批量出片

把仓库根的 `.github/workflows/` 与本目录推到 `main`。之后只要修改 `data/books.json` 并推送，Actions 就会跑「生成分镜帧与封面 → 合成各期 MP4 → 上传构建产物 → 发布带 MP4 与封面的 Release」。也可以在 Actions 页手动触发。若仓库未启用 Actions，先到 Settings → Actions → General 开启。

## 发布要点

- 抖音用 `cover-douyin.png`（1080×1920），小红书用 `cover-xiaohongshu.png`（1080×1440，3:4）。
- 发布文案直接复制 `publish/发布文案.md`，按当期内容微调话题标签。
- 文案已烧进画面，静音状态下也能读；平台自动字幕可不开。
- 若账号已开通商品橱窗，发布时可自行在平台后台关联同款书，这一步不在本工程内。

## 内容合规

- 全部主文案是原创读后随笔，画面与文案包均标注「文案原创 · 未引用书籍原文」。
- 画面只出现书名，不翻拍书籍内页，不引用大段原文。
- 若改成真实书摘，请自行核对原文并标注出处；本工程不代生成未核实的书籍引文。

## 已知限制

- **当前版本没有旁白配音**，只有文字卡片与背景音乐。若要加人声朗读，需要先生成 TTS 音轨再混入 MP4。
- 转场是淡入淡出，分镜本身为静态排版；没有真人出镜、翻书实拍或运镜。
- GitHub Actions 的实际运行结果需要推送后才能验证，本机只验证了帧生成与 MP4 合成链路。
