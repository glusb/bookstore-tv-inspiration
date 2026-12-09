'use strict';

const THEMES = ['dawn', 'paper', 'river', 'forest', 'ember', 'night'];
const THEME_LABELS = {
  dawn: '晨光',
  paper: '纸页',
  river: '河流',
  forest: '森林',
  ember: '炉火',
  night: '夜色'
};

let state = null;
let lanBase = window.location.origin;

const $ = (id) => document.getElementById(id);

function setStatus(text, isError) {
  const node = $('saveStatus');
  node.textContent = text;
  node.style.color = isError ? '#a33b2a' : '#5e5145';
}

function absoluteUrl(url) {
  if (!url) return '';
  return new URL(url, window.location.origin).href;
}

function tvUrl(url) {
  if (!url) return '';
  return new URL(url, lanBase).href;
}

function toServerPath(url) {
  try {
    return new URL(url, window.location.origin).pathname;
  } catch (error) {
    return String(url || '');
  }
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function api(path, options) {
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok || data.ok === false) {
    throw new Error(data.error || 'REQUEST_FAILED');
  }
  return data;
}

function renderBasic() {
  $('storeName').value = state.config.storeName || '';
  $('subtitle').value = state.config.subtitle || '';
  $('rotateSeconds').value = state.config.rotateSeconds || 45;
  $('backgroundMode').value = state.config.background.mode || 'gradient';
  $('musicEnabled').checked = state.config.music.enabled !== false;
  $('musicVolume').value = state.config.music.volume || 0.16;
}

function bindBasic() {
  $('storeName').addEventListener('input', (event) => {
    state.config.storeName = event.target.value;
  });
  $('subtitle').addEventListener('input', (event) => {
    state.config.subtitle = event.target.value;
  });
  $('rotateSeconds').addEventListener('input', (event) => {
    state.config.rotateSeconds = Math.max(5, Number(event.target.value) || 45);
  });
  $('backgroundMode').addEventListener('change', (event) => {
    state.config.background.mode = event.target.value;
    renderImages();
  });
  $('musicEnabled').addEventListener('change', (event) => {
    state.config.music.enabled = event.target.checked;
  });
  $('musicVolume').addEventListener('input', (event) => {
    state.config.music.volume = Math.max(0, Math.min(0.5, Number(event.target.value) || 0));
  });
}

function renderQuotes() {
  const list = $('quoteList');
  list.innerHTML = '';

  state.quotes.forEach((quote, index) => {
    const item = document.createElement('div');
    item.className = 'quote-item';
    item.innerHTML = `
      <span class="quote-index">${index + 1}</span>
      <input type="text" data-field="text" value="${escapeHtml(quote.text)}" maxlength="120" aria-label="第 ${index + 1} 句内容">
      <input type="text" data-field="source" value="${escapeHtml(quote.source)}" maxlength="30" aria-label="第 ${index + 1} 句署名">
      <select data-field="theme" aria-label="第 ${index + 1} 句主题">
        ${THEMES.map((theme) => `<option value="${theme}" ${theme === quote.theme ? 'selected' : ''}>${THEME_LABELS[theme]}</option>`).join('')}
      </select>
      <div class="quote-actions">
        <button class="mini" type="button" data-action="up" ${index === 0 ? 'disabled' : ''}>↑</button>
        <button class="mini" type="button" data-action="down" ${index === state.quotes.length - 1 ? 'disabled' : ''}>↓</button>
        <button class="mini danger" type="button" data-action="delete">删除</button>
      </div>
    `;

    item.querySelectorAll('[data-field]').forEach((input) => {
      input.addEventListener('input', () => {
        quote[input.dataset.field] = input.value;
      });
      input.addEventListener('change', () => {
        quote[input.dataset.field] = input.value;
      });
    });

    item.querySelectorAll('[data-action]').forEach((button) => {
      button.addEventListener('click', () => {
        const action = button.dataset.action;
        if (action === 'delete') {
          state.quotes.splice(index, 1);
        } else if (action === 'up') {
          [state.quotes[index - 1], state.quotes[index]] = [state.quotes[index], state.quotes[index - 1]];
        } else if (action === 'down') {
          [state.quotes[index + 1], state.quotes[index]] = [state.quotes[index], state.quotes[index + 1]];
        }
        renderQuotes();
      });
    });

    list.appendChild(item);
  });
}

function renderImages() {
  const list = $('imageList');
  const images = state.config.background.images || [];
  list.innerHTML = '';

  images.forEach((image) => {
    const card = document.createElement('div');
    card.className = 'media-card';
    card.innerHTML = `
      <img class="media-preview" src="${escapeHtml(absoluteUrl(image))}" alt="背景图片预览">
      <div class="media-meta">
        <span class="media-name">${escapeHtml(image.split('/').pop())}</span>
        <button class="mini danger" type="button" data-action="delete">删除</button>
      </div>
    `;
    card.querySelector('[data-action="delete"]').addEventListener('click', async () => {
      await api('/api/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath: toServerPath(image) })
      });
      state.config.background.images = images.filter((item) => item !== image);
      renderImages();
    });
    list.appendChild(card);
  });

  $('imageModeNote').textContent = state.config.background.mode === 'image'
    ? '当前使用背景图片轮播。电视会按顺序循环展示以上图片。'
    : '当前使用主题渐变。上传图片后，请把上方“背景模式”改为“背景图片轮播”。';
}

function renderMusic() {
  const list = $('musicList');
  const src = state.config.music.src || '';
  list.innerHTML = '';

  if (!src) {
    const empty = document.createElement('div');
    empty.className = 'mode-note';
    empty.textContent = '当前使用内置生成式轻音乐。';
    list.appendChild(empty);
    return;
  }

  const card = document.createElement('div');
  card.className = 'media-card';
  card.innerHTML = `
    <div class="media-audio">当前轻音乐</div>
    <div class="media-meta">
      <span class="media-name">${escapeHtml(src.split('/').pop())}</span>
      <audio controls src="${escapeHtml(absoluteUrl(src))}"></audio>
      <button class="mini danger" type="button" data-action="delete">移除</button>
    </div>
  `;
  card.querySelector('[data-action="delete"]').addEventListener('click', async () => {
    await api('/api/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath: toServerPath(src) })
    });
    state.config.music.src = '';
    state.config.music.mode = 'generated';
    renderMusic();
  });
  list.appendChild(card);
}

function bindUploads() {
  $('imageInput').addEventListener('change', async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    setStatus('正在上传图片…', false);
    try {
      for (const file of files) {
        const dataUrl = await readAsDataURL(file);
        const result = await api('/api/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kind: 'image', fileName: file.name, dataUrl })
        });
        state.config.background.images.push(tvUrl(result.url));
      }
      renderImages();
      setStatus('图片已上传，记得点击“保存并发布”。', false);
    } catch (error) {
      setStatus('图片上传失败：' + error.message, true);
    }
    event.target.value = '';
  });

  $('musicInput').addEventListener('change', async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    setStatus('正在上传音乐…', false);
    try {
      const dataUrl = await readAsDataURL(file);
      const result = await api('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'music', fileName: file.name, dataUrl })
      });
      state.config.music.src = tvUrl(result.url);
      state.config.music.mode = 'file';
      renderMusic();
      setStatus('音乐已上传，记得点击“保存并发布”。', false);
    } catch (error) {
      setStatus('音乐上传失败：' + error.message, true);
    }
    event.target.value = '';
  });
}

async function bindSave() {
  $('saveBtn').addEventListener('click', async () => {
    setStatus('正在保存…', false);
    try {
      const result = await api('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state)
      });
      setStatus('已保存，版本 ' + result.version + '；电视会在下一轮自动更新。', false);
    } catch (error) {
      setStatus('保存失败：' + error.message, true);
    }
  });
}

async function loadNetwork() {
  try {
    const result = await api('/api/network');
    const port = result.port || window.location.port || 8787;
    const pageHost = window.location.hostname;
    const isLocalHost = pageHost === '127.0.0.1' || pageHost === 'localhost';
    const address = !isLocalHost && pageHost ? pageHost : (result.addresses[0] || pageHost);
    lanBase = 'http://' + address + ':' + port;
    $('remoteUrl').textContent = tvUrl('/api/config');
    $('lanHint').textContent = '检测到本机局域网地址：' + (result.addresses.join('、') || '未检测到');
  } catch (error) {
    $('remoteUrl').textContent = window.location.origin + '/api/config';
    $('lanHint').textContent = '未能自动检测局域网地址，请用电脑的 ipconfig 命令查看。';
  }
}

async function init() {
  try {
    state = await api('/api/config');
    renderBasic();
    renderQuotes();
    renderImages();
    renderMusic();
    bindBasic();
    bindUploads();
    await bindSave();
    await loadNetwork();
    setStatus('配置已读取；修改后点击“保存并发布”。', false);
  } catch (error) {
    setStatus('配置读取失败：' + error.message, true);
  }
}

init();
