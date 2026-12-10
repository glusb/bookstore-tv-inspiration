# 未來書店 · 讀書短片

給「未来书屋 / 未來書店」門店螢幕使用的讀書主題短影片。內容、播放器與自動生成流程都在這個目錄裡，改一份 JSON 就能換一期新片。

## 這包東西有什麼

| 路徑 | 作用 |
| --- | --- |
| `data/books.json` | 唯一的內容源：品牌、配色、片頭／分鏡／片尾時長、10 張書摘卡片 |
| `player/index.html` | 自包含播放頁，雙擊即可全螢幕循環播放，不需伺服器、不需連網 |
| `assets/bgm.wav` | 背景音樂（沿用門店展示頁的中式低頻輕音樂） |
| `scripts/make_frames.py` | 用 Pillow 把 JSON 渲染成 1920×1080 分鏡幀 |
| `scripts/render_mp4.sh` | 用 ffmpeg 把分鏡幀合成帶轉場與配樂的 MP4 |
| `.github/workflows/build-reading-video.yml` | 倉庫根目錄的 Actions：推送內容後自動生成 MP4 並發到 Release |
| `output/` | 本機產生的分鏡幀與 MP4（可不上傳） |

## 三種用法

**一、門店螢幕直接播（最快）**

用瀏覽器打開 `player/index.html`，按 `F` 全螢幕即可。頁面會自動循環片頭 → 10 張書摘 → 片尾，總長約 67.5 秒。鍵盤：`空格` 暫停、`← →` 切分鏡、`F` 全螢幕、`M` 音樂、`1` 回到開頭。點一下畫面會啟動生成式背景音樂（瀏覽器規定音訊必須由使用者互動觸發）。URL 可加 `?speed=1.5`（加速）、`?mute=1`（靜音）、`?start=3`（從第 3 個分鏡開始）。

也可把這個頁面放進既有的門店展示服務，或在上傳 GitHub 後用 GitHub Pages / jsDelivr 的網址在電視瀏覽器打開。

**二、要一支真正的 MP4（本機）**

```bash
python -m pip install Pillow
python reading-video/scripts/make_frames.py
python -m pip install imageio-ffmpeg   # 若本機沒有 ffmpeg
bash reading-video/scripts/render_mp4.sh
```

成品在 `reading-video/output/reading-short-YYYYMMDD.mp4`，可直接拷進 U 盤，用門店螢幕或電視的影片播放器循環播放。

**三、交給 GitHub 自動生成（推薦長期使用）**

把本目錄（含倉庫根的 `.github/workflows/`）推到 `glusb/bookstore-tv-inspiration` 的 `main` 分支。之後只要修改 `reading-video/data/books.json` 並推送，Actions 就會自動跑完「生成分鏡幀 → 合成 MP4 → 上傳建置產物 → 發一個帶 MP4 附件的 Release」。在倉庫的 Actions 頁也能手動觸發。若倉庫還沒開 Actions，先到 Settings → Actions → General 啟用。

## 換一期新內容

只需編輯 `data/books.json`：

- `brand.name`：門店名。目前沿用電視展示頁已確定的繁體店名 **未來書店**；你這次提到「未来书屋」，若要全店統一改成「未來書屋」，改這一個欄位即可，播放頁與 MP4 會同步變。
- `brand.episode`：輯次，例如 `第 02 輯 · 讀書短片`。
- `brand.tagline`：片尾標語。
- `video.introSeconds / cardSeconds / outroSeconds`：片頭、每張卡片、片尾的秒數。
- `cards[]`：每張卡片一筆。`section` 是章節小標，`text` 是主句，`theme` 從 6 組配色（`dawn / paper / river / forest / ember / night`）裡選，`source` 是署名。
- `book` 與 `author` 預設留空：填上真實書名與作者後，畫面會多出一行「《書名》 作者」。

**關於內容來源**：目前的 10 句主文全部取自門店展示頁既有的「書店編輯部」原創文案，是編輯部寫的讀書感悟，**不是任何書籍的原文引文**，所以不會有引文失真或版權問題。若你要改成真正的書摘，請自行核對原文並在 `source` 標明書目資訊；本專案不會代為生成未經核實的書籍引文。

## 已知限制

- MP4 的轉場是「淡入／淡出到暗場」，不是複雜的運鏡；分鏡幀本身是靜態排版。要加動態效果可在 `make_frames.py` 之後接更多 ffmpeg 濾鏡。
- `render_mp4.sh` 需要中文字體。Linux 上安裝 `fonts-noto-cjk`；Windows 會自動用 `C:/Windows/Fonts/simsun.ttc` 或微軟雅黑。
- 播放頁直接以 `file://` 開啟時讀不到外部 JSON，會自動使用內嵌的同一份資料。要讓它讀 `data/books.json`，請用任意靜態伺服器打開（例如 `python -m http.server`）。
- 本模組與電視端 HAP／U 盤 APK 是獨立的兩條路，互不影響；短影片不需要安裝任何 APP。
