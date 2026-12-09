import { AbilityConstant, UIAbility, Want } from '@kit.AbilityKit';
import { window } from '@kit.ArkUI';

export default class EntryAbility extends UIAbility {
  onCreate(want: Want, launchParam: AbilityConstant.LaunchParam): void {
    console.info('BookstoreInspiration: onCreate');
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    windowStage.loadContent('pages/Index', (err) => {
      if (err.code) {
        console.error(`BookstoreInspiration: loadContent failed, code=${err.code}, message=${err.message}`);
        return;
      }
      console.info('BookstoreInspiration: loadContent succeeded');
    });

    try {
      windowStage.getMainWindowSync().setWindowLayoutFullScreen(true);
    } catch (error) {
      console.error(`BookstoreInspiration: full screen setup failed, ${JSON.stringify(error)}`);
    }
  }

  onForeground(): void {
    console.info('BookstoreInspiration: onForeground');
  }

  onBackground(): void {
    console.info('BookstoreInspiration: onBackground');
  }

  onWindowStageDestroy(): void {
    console.info('BookstoreInspiration: onWindowStageDestroy');
  }

  onDestroy(): void {
    console.info('BookstoreInspiration: onDestroy');
  }
}
