const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const BASE_DIR = __dirname;
const PUBLIC_DIR = path.join(BASE_DIR, 'public');
const DATA_DIR = path.join(BASE_DIR, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const CONFIG_PATH = path.join(DATA_DIR, 'config.json');
const DISPLAY_DIR = path.resolve(BASE_DIR, '../../entry/src/main/resources/rawfile/inspiration');
const PORT = Number(process.env.PORT || 8787);
const MAX_BODY_BYTES = 40 * 1024 * 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4'
};

const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const MUSIC_EXT = new Set(['.mp3', '.wav', '.ogg', '.m4a']);

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(body);
}

function sendText(res, status, text) {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    'Access-Control-Allow-Origin': '*'
  });
  res.end(text);
}

function safeJoin(base, targetPath) {
  const resolvedBase = path.resolve(base);
  const resolvedTarget = path.resolve(base, '.' + targetPath);
  if (!resolvedTarget.startsWith(resolvedBase)) {
    return null;
  }
  return resolvedTarget;
}

function sendFile(res, filePath) {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    sendText(res, 404, 'Not found');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store'
  });
  fs.createReadStream(filePath).pipe(res);
}

function sendDisplayConfig(res) {
  const sourcePath = path.join(DISPLAY_DIR, 'config.js');
  if (!fs.existsSync(sourcePath) || !fs.statSync(sourcePath).isFile()) {
    sendText(res, 404, 'Not found');
    return;
  }
  const source = fs.readFileSync(sourcePath, 'utf8');
  const override = '\nif (window.BOOKSTORE_CONFIG && window.BOOKSTORE_CONFIG.remote) {\n  window.BOOKSTORE_CONFIG.remote.endpoint = "/api/config";\n}\n';
  const body = source + override;
  res.writeHead(200, {
    'Content-Type': MIME['.js'],
    'Content-Length': Buffer.byteLength(body),
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('REQUEST_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function readConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    throw new Error('CONFIG_MISSING');
  }
  return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
}

function writeConfig(payload) {
  const tmpPath = CONFIG_PATH + '.tmp';
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tmpPath, CONFIG_PATH);
}

function sanitizeName(name) {
  const base = path.basename(String(name || 'file'));
  return base.replace(/[^a-zA-Z0-9._\-\u4e00-\u9fff]/g, '_').slice(0, 80) || 'file';
}

function saveUpload(kind, fileName, dataUrl) {
  const allowed = kind === 'image' ? IMAGE_EXT : kind === 'music' ? MUSIC_EXT : null;
  if (!allowed) {
    throw new Error('INVALID_KIND');
  }

  const match = /^data:([^;]+);base64,(.+)$/s.exec(String(dataUrl || ''));
  if (!match) {
    throw new Error('INVALID_DATA_URL');
  }

  const ext = path.extname(fileName).toLowerCase();
  if (!allowed.has(ext)) {
    throw new Error('INVALID_EXTENSION');
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length) {
    throw new Error('EMPTY_FILE');
  }

  const stamp = Date.now();
  const storedName = stamp + '-' + sanitizeName(fileName);
  const target = path.join(UPLOAD_DIR, storedName);
  fs.writeFileSync(target, buffer);
  return '/uploads/' + encodeURIComponent(storedName);
}

function deleteUpload(filePath) {
  const clean = String(filePath || '').replace(/^\/uploads\//, '');
  const decoded = decodeURIComponent(clean);
  const target = safeJoin(UPLOAD_DIR, '/' + decoded);
  if (!target || !target.startsWith(UPLOAD_DIR + path.sep)) {
    throw new Error('INVALID_PATH');
  }
  if (fs.existsSync(target)) {
    fs.unlinkSync(target);
  }
}

function validateConfigPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('INVALID_PAYLOAD');
  }
  if (!Array.isArray(payload.quotes)) {
    throw new Error('QUOTES_REQUIRED');
  }
  if (!payload.config || typeof payload.config !== 'object') {
    throw new Error('CONFIG_REQUIRED');
  }
  payload.version = Number(payload.version || 1) + 1;
  payload.updatedAt = new Date().toISOString();
  return payload;
}

function localAddresses() {
  const interfaces = os.networkInterfaces();
  const result = [];
  Object.keys(interfaces).forEach((name) => {
    (interfaces[name] || []).forEach((item) => {
      if (item.family === 'IPv4' && !item.internal) {
        result.push(item.address);
      }
    });
  });
  return result;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const pathname = decodeURIComponent(url.pathname);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  try {
    if (req.method === 'GET' && pathname === '/api/config') {
      sendJson(res, 200, readConfig());
      return;
    }

    if (req.method === 'GET' && pathname === '/api/network') {
      sendJson(res, 200, { ok: true, addresses: localAddresses(), port: PORT });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/config') {
      const body = await readBody(req);
      const next = validateConfigPayload(body);
      writeConfig(next);
      sendJson(res, 200, { ok: true, version: next.version, updatedAt: next.updatedAt });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/upload') {
      const body = await readBody(req);
      const urlPath = saveUpload(body.kind, body.fileName, body.dataUrl);
      sendJson(res, 200, { ok: true, url: urlPath });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/delete') {
      const body = await readBody(req);
      deleteUpload(body.filePath);
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/uploads/')) {
      const target = safeJoin(UPLOAD_DIR, pathname.replace('/uploads', ''));
      if (!target) {
        sendText(res, 400, 'Bad path');
        return;
      }
      sendFile(res, target);
      return;
    }

    if (req.method === 'GET' && (pathname === '/display' || pathname === '/display/' || pathname === '/display/index.html')) {
      sendFile(res, path.join(DISPLAY_DIR, 'index.html'));
      return;
    }

    if (req.method === 'GET' && pathname === '/display/config.js') {
      sendDisplayConfig(res);
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/display/')) {
      const target = safeJoin(DISPLAY_DIR, pathname.replace('/display', ''));
      if (!target) {
        sendText(res, 400, 'Bad path');
        return;
      }
      sendFile(res, target);
      return;
    }

    if (req.method === 'GET' && (pathname === '/' || pathname === '/admin' || pathname === '/admin.html')) {
      sendFile(res, path.join(PUBLIC_DIR, 'admin.html'));
      return;
    }

    if (req.method === 'GET') {
      const target = safeJoin(PUBLIC_DIR, pathname);
      if (target) {
        sendFile(res, target);
        return;
      }
    }

    sendText(res, 404, 'Not found');
  } catch (error) {
    const code = error && error.message ? error.message : 'SERVER_ERROR';
    sendJson(res, 400, { ok: false, error: code });
  }
});

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
server.listen(PORT, '0.0.0.0', () => {
  const addresses = localAddresses();
  console.log('未来书店本地管理服务已启动');
  console.log('管理页：http://127.0.0.1:' + PORT + '/admin');
  console.log('网页展示页：http://127.0.0.1:' + PORT + '/display');
  addresses.forEach((address) => {
    console.log('局域网展示页：http://' + address + ':' + PORT + '/display');
    console.log('电视端配置接口：http://' + address + ':' + PORT + '/api/config');
  });
});
