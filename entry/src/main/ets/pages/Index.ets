import { webview } from '@kit.ArkWeb';

@Entry
@Component
struct Index {
  private controller: webview.WebviewController = new webview.WebviewController();

  build() {
    Stack() {
      Web({
        src: $rawfile('inspiration/index.html'),
        controller: this.controller
      })
        .width('100%')
        .height('100%')
        .backgroundColor(Color.Black)
        .javaScriptAccess(true)
        .domStorageAccess(true)
        .fileAccess(true)
        .fileFromUrlAccess(true)
        .zoomAccess(false)
        .overviewModeAccess(false)
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Color.Black)
  }
}
