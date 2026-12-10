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

var CONTENT_PRIMARY = 'https://cdn.jsdelivr.net/gh/glusb/bookstore-tv-inspiration@main/tools/local-admin/data/config.json';
var CONTENT_BACKUP = 'https://raw.githubusercontent.com/glusb/bookstore-tv-inspiration/main/tools/local-admin/data/config.json';

config.remote = Object.assign({}, config.remote, {
  enabled: true,
  endpoint: CONTENT_PRIMARY,
  endpoints: [CONTENT_PRIMARY, CONTENT_BACKUP],
  refreshSeconds: 60,
  applyBackground: true,
  applyMusic: true
});

if (config.background && Array.isArray(config.background.images)) {
  config.background.images = config.background.images
    .map(resolveAssetPath)
    .filter(Boolean);
}

if (config.music && config.music.src) {
  const resolvedMusic = resolveAssetPath(config.music.src);
  if (resolvedMusic) {
    config.music.src = resolvedMusic;
  } else {
    config.music.mode = 'generated';
    delete config.music.src;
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

const version = Number(payload.version || 1);
fs.writeFileSync(
  path.join(__dirname, 'version.properties'),
  'VERSION_CODE=' + (1000000 + version) + '\nVERSION_NAME=1.0.' + version + '\n',
  'utf8'
);

console.log('离线素材已生成：' + OUTPUT_DIR);
console.log('句子数量：' + quotes.length);
console.log('背景图片：' + JSON.stringify(config.background && config.background.images ? config.background.images : []));
console.log('音乐：' + (config.music && config.music.src ? config.music.src : 'generated'));
console.log('版本号：' + version);
