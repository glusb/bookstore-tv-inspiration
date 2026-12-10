# 未来书屋 · 抖音 / 小红书读书短视频

面向抖音、小红书的**竖屏 9:16 读书短视频批量生产工程**。改一份 JSON，就能一次生成多期视频（含中文配音与真人出镜）、双平台封面和发布文案。

## 定位与风格

本工程按「文字共鸣型读书短视频」设计：一本书作引子，一段原创读后随笔作主体，一句金句收尾，结尾引导评论。它不是讲书结构或知识点，也不复述书中情节。

我对参照账号「芸曦读书」的公开信息只做事实归纳：该抖音账号简介写着「静下来读书，用文字填满内心」，并注明「视频同款书籍在商品橱窗」；其一条公开内容以《暮色将尽》为书目、用散文式文字谈生命力，带 `#读书分享 #文字共鸣 #文学` 一类标签。本工程沿用的是**形式**（书目 + 情绪共鸣文案 + 金句 + 话题标签），所有文案均为「未来书屋」原创，没有复制该账号的任何句子。

## 目录

| 路径 | 作用 |
| --- | --- |
| `data/books.json` | 唯一内容源：账号信息、视频参数、配音参数、出镜参数、4 组配色、3 期脚本 |
| `player/index.html` | 自包含 9:16 预览器，可在浏览器里按分镜节奏预览三期效果 |
| `scripts/make_voice.py` | 用中文神经语音（edge-tts）逐段生成旁白，并测出每段时长 |
| `scripts/make_frames.py` | 按旁白时长生成每期 8 张分镜帧、双平台封面、出镜文字层 |
| `scripts/render_mp4.sh` | 合成 1080×1920 MP4：旁白 + 真人出镜（整屏/圆角小窗）+ 背景音乐 |
| `assets/presenter.mp4` | 真人出镜素材（当前为 AI 生成占位片，可直接替换为实拍） |
| `assets/bgm.wav` | 背景音乐 |
| `publish/发布文案.md` | 抖音、小红书各 3 期的标题、正文与话题标签 |
| `publish/口播脚本与实拍说明.md` | 实拍替换流程、EP01 口播脚本、配音参数与 AI 标注提醒 |
| `output/EP01` ～ `EP03` | 每期成品：MP4、两张封面、分镜帧、旁白音频 |
| `.github/workflows/build-reading-video.yml` | 推送内容后由 GitHub Actions 自动配音、出片并发布 Release |

## 每期结构（约 37～39 秒，跟着旁白走）

钩子卡片（约 3.9 秒）→ 书目卡片（约 3.6 秒）→ 4 句正文各 4.5～7.5 秒 → 金句卡片（约 4.6 秒）→ 真人整屏落版（约 5 秒）。前 7 段右下角是真人圆角小窗，只有结尾落版整屏。镜头时长不写死，由配音实际长度决定，声音和画面天然对齐。关键信息放在画面中部，上下各留 150px 安全区。

## 本机生成

```bash
python -m pip install Pillow edge-tts
python -m pip install imageio-ffmpeg        # 本机没有 ffmpeg 时

python reading-video/scripts/make_voice.py  # 1. 逐段配音（改文案后必须重跑）
python reading-video/scripts/make_frames.py # 2. 分镜帧 + 封面 + 出镜文字层
bash reading-video/scripts/render_mp4.sh    # 3. 合成 MP4（全部期）

EPS="EP01" bash reading-video/scripts/render_mp4.sh   # 只出某一期
```

Windows Git Bash 若找不到 ffmpeg，可先设 `FFMPEG_BIN`，或直接用 `imageio-ffmpeg` 提供的二进制。产物落在 `output/EP01` ～ `output/EP03`。

## 换一批新内容

只需编辑 `data/books.json` 的 `episodes` 数组，每期一条：

- `id`：期号，也是输出目录名，例如 `EP04`。
- `book`：书名，画面显示《书名》。
- `hook`：开头的钩子，前 4 秒真人整屏，同时用作封面大字。
- `lines`：正文 4 句，每句一张分镜。
- `quote`：金句。
- `cta`：结尾互动引导。
- `theme`：从 `paper / forest / night / river` 选配色。
- `hookSpeak` / `bookSpeak` / `quoteSpeak` / `ctaSpeak` / `linesSpeak`（可选）：只改朗读文本，画面仍用原文，例如把「TA」读成「他」。

`account.name`、`account.slogan` 改一处即可全批次同步。

## 配音与出镜

- 配音走 edge-tts 的 `zh-CN-XiaoxiaoNeural`，默认语速 `+3%`、音高 `-2Hz`，参数在 `voice` 段。换 `zh-CN-YunxiNeural` / `zh-CN-YunyangNeural` 可得男声，换 `zh-CN-XiaoyiNeural` 更年轻。
- 出镜素材走 `presenter.file`，默认 `assets/presenter.mp4`。整屏用在 `fullSegments`（当前只有 cta，即全片走右下圆角小窗、只在结尾整屏），位置尺寸在 `presenter.pip`。
- 想换成自己实拍：拍一段竖屏素材覆盖 `assets/presenter.mp4`，重跑第 2、3 步即可，不需要改代码。详细流程见 `publish/口播脚本与实拍说明.md`。

## 用 GitHub 批量出片

把仓库根的 `.github/workflows/` 与本目录推到 `main`。之后只要修改 `data/books.json` 并推送，Actions 就会跑「逐段配音 → 生成分镜与封面 → 合成各期 MP4 → 上传构建产物 → 尝试发布 Release」。也可以在 Actions 页手动触发。若仓库未启用 Actions，先到 Settings → Actions → General 开启。配音依赖访问微软语音服务的网络，actions 环境一般可直连。

**取片位置**：云端跑完后到 Actions 那次运行的页面底部下载 `social-reading-videos` 产物，解压即是 3 段 MP4 加 6 张封面。Release 那一步标了 `continue-on-error`，因为仓库没有开放 Release 权限时接口返回 404；这一步失败不影响产物，也不会把整条流水线拖红。

## 发布要点

- 抖音用 `cover-douyin.png`（1080×1920），小红书用 `cover-xiaohongshu.png`（1080×1440，3:4）。
- 发布文案直接复制 `publish/发布文案.md`，按当期内容微调话题标签。
- 成片整体响度已按平台习惯抬到均值约 -17 dB、峰值 -0.5 dB；平台自动字幕可以不开，文案已烧进画面。
- 若账号已开通商品橱窗，发布时可自行在平台后台关联同款书，这一步不在本工程内。

## 内容合规

- 全部主文案是原创读后随笔，画面与文案包均标注「文案原创 · 未引用书籍原文」。
- 画面只出现书名，不翻拍书籍内页，不引用大段原文。
- 若改成真实书摘，请自行核对原文并标注出处；本工程不代生成未核实的书籍引文。
- 当前出镜画面是 AI 生成素材，左上角保留了「AI生成」水印。抖音与小红书都要求对 AI 生成内容做显著标识，发布时请勾选「内容由 AI 生成」或在简介注明；换成真人实拍后此要求不再适用。

## 已知限制

- 出镜素材是一段 5.17 秒的 AI 口播占位片，整屏段取不同时间点、小窗段循环使用，长片中会看出重复；换真人实拍即可解决。
- 旁白是机器合成语音，情绪起伏不如真人录音；若追求质感，建议自己录一遍替换 `voice/seg_*.mp3`。
- 转场是淡入淡出，分镜本身为静态排版；没有翻书实拍或运镜。
- GitHub Actions 已实际跑通配音、分镜、合成与产物上传（首次运行产物 16.5 MB），但「发布 Release」在本人仓库返回 404，怀疑与仓库的 Release 权限设置有关，我尚未确认具体原因；产物下载不受影响。
