const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT_DIR = __dirname;
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, '..');
const LOCAL_APP_DATA = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
const TOOLS_DIR = process.env.BOOKSTORE_TOOLS_DIR || 'D:\\bookstore-apk-tools';

function step(label, message) {
  console.log('[' + label + '] ' + message);
}

function isFile(filePath) {
  try {
    return fs.existsSync(filePath) && fs.statSync(filePath).isFile();
  } catch (error) {
    return false;
  }
}

function isDir(dirPath) {
  try {
    return fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory();
  } catch (error) {
    return false;
  }
}

function findJdk() {
  const fixed = [
    process.env.JAVA_HOME,
    path.join(TOOLS_DIR, 'jdk17'),
    'D:\\Program Files\\Android\\Android Studio\\jbr',
    'C:\\Program Files\\Android\\Android Studio\\jbr',
    path.join(LOCAL_APP_DATA, 'Programs', 'Android Studio', 'jbr'),
    'C:\\Program Files\\Huawei\\DevEco Studio\\jbr',
    'C:\\Program Files\\DevEco Studio\\jbr'
  ];
  for (const candidate of fixed) {
    if (candidate && isFile(path.join(candidate, 'bin', 'java.exe'))) {
      return candidate;
    }
  }

  const scanRoots = [
    'C:\\Program Files\\Eclipse Adoptium',
    'C:\\Program Files\\Java',
    'C:\\Program Files\\Microsoft',
    path.join(LOCAL_APP_DATA, 'Programs', 'Eclipse Adoptium')
  ];
  for (const root of scanRoots) {
    if (!isDir(root)) {
      continue;
    }
    for (const name of fs.readdirSync(root)) {
      if (!/^jdk[-_]?(17|21)/i.test(name)) {
        continue;
      }
      const candidate = path.join(root, name);
      if (isFile(path.join(candidate, 'bin', 'java.exe'))) {
        return candidate;
      }
    }
  }
  return '';
}

function findSdk() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    path.join(TOOLS_DIR, 'android-sdk'),
    path.join(LOCAL_APP_DATA, 'Android', 'Sdk'),
    'C:\\Android\\Sdk',
    'C:\\Program Files\\Android\\Sdk'
  ];
  for (const candidate of candidates) {
    if (candidate && isDir(candidate)) {
      return candidate;
    }
  }
  return '';
}

step('1/5', '生成离线素材...');
const prepare = spawnSync(process.execPath, [path.join(SCRIPT_DIR, 'prepare-assets.js')], {
  stdio: 'inherit',
  cwd: SCRIPT_DIR
});
if (prepare.error || prepare.status !== 0) {
  console.error('素材生成失败，请确认本机已安装 Node.js 18 或更高版本。');
  process.exit(1);
}

step('2/5', '定位 JDK...');
const jdk = findJdk();
if (!jdk) {
  console.error('未找到 JDK 17 或 21。请安装 Android Studio（自带 JBR），或单独安装 JDK 17。');
  console.error('也可以直接用 Android Studio 打开 android-usb 目录，从 Build 菜单构建 APK。');
  process.exit(1);
}
console.log('      JAVA_HOME = ' + jdk);

step('3/5', '定位 Android SDK...');
const sdk = findSdk();
if (!sdk) {
  console.error('未找到 Android SDK。请安装 Android Studio，并在 SDK Manager 中勾选：');
  console.error('      Android SDK Platform 34');
  console.error('      Android SDK Build-Tools 34.0.0');
  console.error('      Android SDK Platform-Tools');
  process.exit(1);
}
console.log('      ANDROID_HOME = ' + sdk);
if (!isDir(path.join(sdk, 'platforms', 'android-34'))) {
  console.warn('      提示：未找到 platforms/android-34，构建可能失败，请在 SDK Manager 中安装。');
}
if (!isDir(path.join(sdk, 'build-tools', '34.0.0'))) {
  console.warn('      提示：未找到 build-tools/34.0.0，构建可能失败，请在 SDK Manager 中安装。');
}

fs.writeFileSync(
  path.join(SCRIPT_DIR, 'local.properties'),
  'sdk.dir=' + sdk.replace(/\\/g, '/') + '\n',
  'utf8'
);

const buildEnv = Object.assign({}, process.env, {
  JAVA_HOME: jdk,
  ANDROID_HOME: sdk,
  ANDROID_SDK_ROOT: sdk,
  PATH: path.join(jdk, 'bin') + path.delimiter + path.join(TOOLS_DIR, 'gradle-8.7', 'bin') + path.delimiter + (process.env.PATH || '')
});

step('4/5', '构建 APK...');
const gradlew = path.join(SCRIPT_DIR, 'gradlew.bat');
const hasWrapper = isFile(gradlew);

if (!hasWrapper) {
  const gradleCheck = spawnSync('gradle', ['--version'], {
    env: buildEnv,
    shell: true,
    stdio: 'ignore'
  });
  if (gradleCheck.error || gradleCheck.status !== 0) {
    console.error('本机既没有 gradlew.bat，也没有可用的 gradle 命令。');
    console.error('请用 Android Studio 打开 android-usb 目录，从 Build 菜单选择 Build APK。');
    console.error('IDE 首次同步会生成 Gradle Wrapper，之后再运行本脚本即可。');
    process.exit(1);
  }
}

const command = hasWrapper ? gradlew : 'gradle';
const build = spawnSync(command, ['assembleDebug', '--no-daemon'], {
  cwd: SCRIPT_DIR,
  env: buildEnv,
  shell: true,
  stdio: 'inherit'
});

if (build.error || build.status !== 0) {
  console.error('');
  console.error('构建失败。常见原因：');
  console.error('      Gradle 版本低于 8.7（本工程 AGP 8.5.2 需要 Gradle 8.7 或更高版本）；');
  console.error('      Android SDK Platform 34 或 Build-Tools 34.0.0 尚未安装。');
  console.error('推荐改用 Android Studio 打开 android-usb 目录，从 Build 菜单构建 APK。');
  process.exit(1);
}

const builtApk = path.join(SCRIPT_DIR, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
if (!isFile(builtApk)) {
  console.error('构建命令已结束，但没有找到 APK：' + builtApk);
  process.exit(1);
}

const distDir = path.join(PROJECT_ROOT, 'dist');
fs.mkdirSync(distDir, { recursive: true });
const target = path.join(distDir, 'bookstore-tv-usb.apk');
fs.copyFileSync(builtApk, target);

step('5/5', '完成。');
console.log('      APK 大小：' + fs.statSync(target).size + ' 字节');
console.log('      APK 路径：' + target);
console.log('请把这个文件复制到 U 盘根目录，再在电视上通过 全部应用 > 媒体中心 > U盘 > 文件 安装。');
