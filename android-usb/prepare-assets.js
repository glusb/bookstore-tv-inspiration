const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SOURCE_DIR = path.join(ROOT, 'entry', 'src', 'main', 'resources', 'rawfile', 'inspiration');
const ADMIN_DATA_DIR = path.join(ROOT, 'tools', 'local-admin', 'data');
const UPLOAD_DIR = path.join(ADMIN_DATA_DIR, 'uploads');
const CONFIG_JSON = path.join(ADMIN_DATA_DIR, 'config.json');
const OUTPUT_DIR = path.join(__dirname, 'app', 'src', 'main', 'assets', 'www');

function copyUploadToAssets(uploadPath) {
  const match = /^\/uploads\/(.+)$/.exec(String(uploadPath || ''));
  if (!match) {
    return '';
  }

  const decodedName = decodeURIComponent(match[1]);
  const source = path.join(UPLOAD_DIR, decodedName);
  if (!fs.existsSync(source) || !fs.statSync(source).isFile()) {
    return '';
  }

  const relative = path.join('uploads', decodedName).replace(/\\/g, '/');
  const target = path.join(OUTPUT_DIR, relative);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
  return relative;
}

function resolveAssetPath(value) {
  const raw = String(value || '').trim();
  if (!raw) {
    return '';
  }
  if (/^https?:\/\//i.test(raw)) {
    return '';
  }
  if (raw.startsWith('/uploads/')) {
    return copyUploadToAssets(raw);
  }

  const relative = raw.replace(/^\.\//, '').replace(/^\//, '');
  const source = path.join(SOURCE_DIR, relative);
  return fs.existsSync(source) ? relative.replace(/\\/g, '/') : '';
}

if (!fs.existsSync(CONFIG_JSON)) {
  throw new Error('CONFIG_JSON_MISSING: ' + CONFIG_JSON);
}

const payload = JSON.parse(fs.readFileSync(CONFIG_JSON, 'utf8'));
const quotes = Array.isArray(payload.quotes) ? payload.quotes : [];
const config = JSON.parse(JSON.stringify(payload.config || {}));
const version = Number(payload.version || 1);

// 同 WiFi 本机管理服务优先：店员在管理页换的图/曲/句子能立即被电视拉到。
// 后面两个 GitHub 地址作为兜底，断网或本机不开机时至少文字还能在线更新。
var CONTENT_PRIMARY = 'http://192.168.1.108:8787/api/config';
var CONTENT_BACKUP = 'https://cdn.jsdelivr.net/gh/glusb/bookstore-tv-inspiration@main/tools/local-admin/data/config.json';
var CONTENT_THIRD = 'https://raw.githubusercontent.com/glusb/bookstore-tv-inspiration/main/tools/local-admin/data/config.json';

config.remote = Object.assign({}, config.remote, {
  enabled: true,
  endpoint: CONTENT_PRIMARY,
  endpoints: [CONTENT_PRIMARY, CONTENT_BACKUP, CONTENT_THIRD],
  refreshSeconds: 60,
  applyBackground: true,
  applyMusic: true
});

// 内置版本号：线上配置版本低于它时一律忽略，避免旧内容把店名与素材改回去。
config.buildVersion = version;

if (config.background && Array.isArray(config.background.images)) {
  config.background.images = config.background.images
    .map(resolveAssetPath)
    .filter(Boolean);
}

if (config.music) {
  if (Array.isArray(config.music.playlist)) {
    config.music.playlist = config.music.playlist
      .map(resolveAssetPath)
      .filter(Boolean);
  }
  if (config.music.src) {
    const resolvedMusic = resolveAssetPath(config.music.src);
    if (resolvedMusic) {
      config.music.src = resolvedMusic;
    } else {
      delete config.music.src;
    }
  }
  const hasPlaylist = Array.isArray(config.music.playlist) && config.music.playlist.length;
  if (!hasPlaylist && !config.music.src) {
    config.music.mode = 'generated';
  }
}

fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUTPUT_DIR, { recursive: true });
fs.cpSync(SOURCE_DIR, OUTPUT_DIR, { recursive: true });

fs.writeFileSync(
  path.join(OUTPUT_DIR, 'config.js'),
  'window.BOOKSTORE_CONFIG = ' + JSON.stringify(config, null, 2) + ';\n',
  'utf8'
);

fs.writeFileSync(
  path.join(OUTPUT_DIR, 'quotes.js'),
  'window.BOOKSTORE_QUOTES = ' + JSON.stringify(quotes, null, 2) + ';\n',
  'utf8'
);

// 安装版本号与内容版本解耦：buildVersion 仍用 config 的 version（保证线上内容比对不变），
// 但每次重新打包可用 build-bump.txt 递增安装号，确保电视能覆盖安装。
const BUMP_PATH = path.join(__dirname, 'build-bump.txt');
let buildBump = 0;
if (fs.existsSync(BUMP_PATH)) {
  buildBump = parseInt(fs.readFileSync(BUMP_PATH, 'utf8').trim(), 10) || 0;
}
const installVersion = version + buildBump;
fs.writeFileSync(
  path.join(__dirname, 'version.properties'),
  'VERSION_CODE=' + (1000000 + installVersion) + '\nVERSION_NAME=1.0.' + installVersion + '\n',
  'utf8'
);

console.log('离线素材已生成：' + OUTPUT_DIR);
console.log('句子数量：' + quotes.length);
console.log('背景图片：' + JSON.stringify(config.background && config.background.images ? config.background.images : []));
console.log('音乐列表：' + JSON.stringify(config.music && config.music.playlist ? config.music.playlist : []));
console.log('内置版本：' + version);
