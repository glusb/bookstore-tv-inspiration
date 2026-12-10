(function () {
  'use strict';

  var config = window.BOOKSTORE_CONFIG || {};
  var bgConfig = config.background || {};
  var musicConfig = config.music || {};
  var quotes = Array.isArray(window.BOOKSTORE_QUOTES) ? window.BOOKSTORE_QUOTES : [];
  var rotateSeconds = Math.max(5, Number(config.rotateSeconds) || 45);
  var showClock = config.showClock !== false;
  var remoteConfig = config.remote || {};
  var remoteLoaded = false;
  var remoteInFlight = false;

  var defaultThemes = {
    dawn: { label: '晨光', accent: '#F7C987', glow: 'rgba(247, 201, 135, 0.32)', bgA: '#111827', bgB: '#3B2233' },
    paper: { label: '纸页', accent: '#F3E3C3', glow: 'rgba(243, 227, 195, 0.26)', bgA: '#16201C', bgB: '#3A2B22' },
    river: { label: '河流', accent: '#8FD3C7', glow: 'rgba(143, 211, 199, 0.28)', bgA: '#0D1B26', bgB: '#173A42' },
    forest: { label: '森林', accent: '#B7D99A', glow: 'rgba(183, 217, 154, 0.26)', bgA: '#101F17', bgB: '#29412C' },
    ember: { label: '炉火', accent: '#F2A65A', glow: 'rgba(242, 166, 90, 0.30)', bgA: '#1E1210', bgB: '#4A241C' },
    night: { label: '夜色', accent: '#C7B8FF', glow: 'rgba(199, 184, 255, 0.28)', bgA: '#0B1020', bgB: '#24214A' }
  };

  var themes = {};
  var themeKeys = [];
  var backgroundImages = [];

  function rebuildThemeConfig() {
    var configuredThemes = bgConfig.themes || {};
    var themeNames = {};
    Object.keys(defaultThemes).forEach(function (name) { themeNames[name] = true; });
    Object.keys(configuredThemes).forEach(function (name) { themeNames[name] = true; });

    themes = {};
    Object.keys(themeNames).forEach(function (name) {
      themes[name] = Object.assign({}, defaultThemes[name] || {}, configuredThemes[name] || {});
    });
    themeKeys = Object.keys(themes);
    backgroundImages = Array.isArray(bgConfig.images) ? bgConfig.images : [];
  }

  var el = {
    storeName: document.getElementById('storeName'),
    subtitle: document.getElementById('subtitle'),
    clock: document.getElementById('clock'),
    dateText: document.getElementById('dateText'),
    quoteCard: document.getElementById('quoteCard'),
    quoteText: document.getElementById('quoteText'),
    quoteSource: document.getElementById('quoteSource'),
    dayLabel: document.getElementById('dayLabel'),
    meta: document.getElementById('meta'),
    musicToggle: document.getElementById('musicToggle'),
    bgToggle: document.getElementById('bgToggle')
  };

  var weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  var dailyIndex = 0;
  var currentIndex = 0;
  var phaseStart = Date.now();
  var paused = false;
  var bgOverride = null;
  var imageIndex = 0;
  var musicWanted = musicConfig.enabled !== false;
  var musicUnlocked = false;

  rebuildThemeConfig();

  function createMusicEngine() {
    var AudioContextClass = window.AudioContext || window.webkitAudioContext;
    var ctx = null;
    var master = null;
    var filter = null;
    var playing = false;
    var stepIndex = 0;
    // 书屋轻音乐：Cmaj7 - Am7 - Fmaj7 - G7 的舒缓琶音进行
    var chords = [
      [261.63, 329.63, 392.00, 493.88],
      [220.00, 261.63, 329.63, 392.00],
      [174.61, 261.63, 329.63, 440.00],
      [196.00, 293.66, 349.23, 440.00]
    ];
    var fileAudio = null;

    function currentVolume() {
      return Math.max(0, Math.min(0.5, Number(musicConfig.volume) || 0.16));
    }

    function currentSrc() {
      return musicConfig.mode === 'file' && musicConfig.src ? String(musicConfig.src) : '';
    }

    function ensureAudio() {
      var src = currentSrc();
      if (!src) {
        return null;
      }
      if (!fileAudio) {
        fileAudio = new Audio();
        fileAudio.loop = true;
        fileAudio.preload = 'auto';
      }
      var absoluteSrc = new URL(src, window.location.href).href;
      if (fileAudio.src !== absoluteSrc) {
        fileAudio.src = absoluteSrc;
      }
      fileAudio.volume = currentVolume();
      return fileAudio;
    }

    function makeImpulseResponse(context, seconds, decay) {
      var rate = context.sampleRate;
      var length = Math.max(1, Math.floor(rate * seconds));
      var impulse = context.createBuffer(2, length, rate);
      for (var channel = 0; channel < 2; channel += 1) {
        var data = impulse.getChannelData(channel);
        for (var i = 0; i < length; i += 1) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
        }
      }
      return impulse;
    }

    function ensure() {
      if (!AudioContextClass || ctx) {
        return !!ctx;
      }

      ctx = new AudioContextClass();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);

      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2200;
      filter.Q.value = 0.2;
      filter.connect(master);

      // 书屋空间感：一层柔和混响，让钢琴音更温润
      if (ctx.createConvolver) {
        var convolver = ctx.createConvolver();
        convolver.buffer = makeImpulseResponse(ctx, 2.4, 2.6);
        var wet = ctx.createGain();
        wet.gain.value = 0.35;
        filter.connect(convolver);
        convolver.connect(wet);
        wet.connect(master);
      }

      // 温暖的持续铺底：低音与五度音缓慢起伏
      [130.81, 196.00].forEach(function (frequency, index) {
        var oscillator = ctx.createOscillator();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;

        var gain = ctx.createGain();
        gain.gain.value = 0.028;

        var lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.045 + index * 0.01;
        var lfoGain = ctx.createGain();
        lfoGain.gain.value = 0.012;
        lfo.connect(lfoGain);
        lfoGain.connect(gain.gain);

        oscillator.connect(gain);
        gain.connect(filter);
        oscillator.start();
        lfo.start();
      });

      // 每 720ms 走一步琶音，四步换一个和弦
      window.setInterval(function () {
        if (playing) {
          playNote();
        }
      }, 720);

      return true;
    }

    function playNote() {
      if (!ctx || !playing) {
        return;
      }

      var now = ctx.currentTime;
      var chord = chords[Math.floor(stepIndex / 4) % chords.length];
      var degree = stepIndex % 4;

      // 钢琴式触键：起音快、衰减长，并叠一层轻八度
      [0, 7].forEach(function (semiOffset, layer) {
        var oscillator = ctx.createOscillator();
        oscillator.type = layer === 0 ? 'triangle' : 'sine';
        oscillator.frequency.value = chord[degree] * Math.pow(2, semiOffset / 12);

        var gain = ctx.createGain();
        var peak = layer === 0 ? 0.055 : 0.018;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(peak, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

        oscillator.connect(gain);
        gain.connect(filter);
        oscillator.start(now);
        oscillator.stop(now + 2.7);
      });

      stepIndex += 1;
    }

    return {
      get supported() { return !!AudioContextClass || !!currentSrc(); },
      get playing() { return playing; },
      start: function () {
        var audio = ensureAudio();
        if (audio) {
          var promise = audio.play();
          if (promise && promise.catch) {
            promise.catch(function () {});
          }
          playing = true;
          return true;
        }
        if (!ensure()) {
          return false;
        }
        ctx.resume();
        playing = true;
        master.gain.setTargetAtTime(currentVolume(), ctx.currentTime, 0.8);
        return true;
      },
      stop: function () {
        playing = false;
        if (fileAudio) {
          fileAudio.pause();
        }
        if (!ctx || !master) {
          return;
        }
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
        window.setTimeout(function () {
          if (!playing && ctx && ctx.state === 'running') {
            ctx.suspend();
          }
        }, 600);
      },
      suspend: function () {
        if (fileAudio) {
          fileAudio.pause();
        }
        if (ctx && ctx.state === 'running') {
          ctx.suspend();
        }
      },
      resume: function () {
        if (!playing) {
          return;
        }
        if (fileAudio) {
          var promise = fileAudio.play();
          if (promise && promise.catch) {
            promise.catch(function () {});
          }
        }
        if (ctx && ctx.state === 'suspended') {
          ctx.resume();
        }
      }
    };
  }

  var musicEngine = createMusicEngine();

  function pad(value) {
    return value < 10 ? '0' + value : String(value);
  }

  function formatTime(date) {
    return pad(date.getHours()) + ':' + pad(date.getMinutes());
  }

  function formatDate(date) {
    return date.getFullYear() + '年' + (date.getMonth() + 1) + '月' + date.getDate() + '日 · ' + weekdays[date.getDay()];
  }

  function getDayStamp(date) {
    return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  }

  function applyTheme(name) {
    var theme = themes[name] || themes.dawn;
    var root = document.documentElement;
    root.style.setProperty('--accent', theme.accent);
    root.style.setProperty('--glow', theme.glow);
    root.style.setProperty('--bg-a', theme.bgA);
    root.style.setProperty('--bg-b', theme.bgB);
  }

  function applyBackgroundImage(path) {
    if (!path) {
      document.body.classList.remove('has-bg-image');
      document.body.style.backgroundImage = '';
      document.body.style.backgroundSize = '';
      document.body.style.backgroundPosition = '';
      return;
    }

    var safePath = String(path).replace(/"/g, '%22');
    document.body.style.backgroundImage = 'url("' + safePath + '")';
    document.body.style.backgroundSize = 'cover';
    document.body.style.backgroundPosition = 'center';
    document.body.classList.add('has-bg-image');
  }

  function updateMusicButton() {
    if (!el.musicToggle) {
      return;
    }

    if (!musicEngine.supported) {
      el.musicToggle.textContent = '音乐：不可用';
    } else if (musicEngine.playing) {
      el.musicToggle.textContent = '音乐：开';
    } else if (musicWanted) {
      el.musicToggle.textContent = '音乐：待启动';
    } else {
      el.musicToggle.textContent = '音乐：关';
    }
  }

  function updateBackgroundButton() {
    if (!el.bgToggle) {
      return;
    }

    if (bgConfig.mode === 'image' && backgroundImages.length) {
      el.bgToggle.textContent = '背景：' + (imageIndex + 1) + '/' + backgroundImages.length;
    } else if (bgOverride) {
      el.bgToggle.textContent = '背景：' + (themes[bgOverride].label || bgOverride);
    } else {
      el.bgToggle.textContent = '背景：自动';
    }
  }

  function unlockMusic() {
    if (!musicWanted || musicUnlocked || !musicEngine.supported) {
      return;
    }
    musicUnlocked = true;
    musicEngine.start();
    updateMusicButton();
  }

  function toggleMusic() {
    if (!musicEngine.supported) {
      return;
    }

    if (musicEngine.playing) {
      musicEngine.stop();
      musicWanted = false;
    } else {
      musicWanted = true;
      musicUnlocked = true;
      musicEngine.start();
    }
    updateMusicButton();
  }

  function cycleBackground() {
    if (bgConfig.mode === 'image' && backgroundImages.length) {
      imageIndex = (imageIndex + 1) % backgroundImages.length;
      applyBackgroundImage(backgroundImages[imageIndex]);
    } else {
      var currentName = bgOverride || themeKeys[0];
      var currentIndexInThemes = themeKeys.indexOf(currentName);
      bgOverride = themeKeys[(currentIndexInThemes + 1) % themeKeys.length];
      applyTheme(bgOverride);
    }
    updateBackgroundButton();
  }

  function applyRemotePayload(payload) {
    if (!payload || typeof payload !== 'object') {
      return;
    }

    var nextConfig = payload.config && typeof payload.config === 'object' ? payload.config : {};
    var mergedConfig = Object.assign({}, config, nextConfig);
    mergedConfig.remote = remoteConfig;
    config = mergedConfig;
    bgConfig = config.background || {};
    musicConfig = config.music || {};

    if (Array.isArray(payload.quotes)) {
      quotes = payload.quotes;
    }

    rotateSeconds = Math.max(5, Number(config.rotateSeconds) || 45);
    showClock = config.showClock !== false;
    musicWanted = musicConfig.enabled !== false;
    rebuildThemeConfig();

    if (el.storeName) {
      el.storeName.textContent = config.storeName || '未來書店';
    }
    if (el.subtitle) {
      el.subtitle.textContent = config.subtitle || '每天一句，陪你翻开新的一页';
    }
    if (el.meta) {
      el.meta.style.display = showClock ? '' : 'none';
    }

    if (quotes.length) {
      dailyIndex = getDayStamp(new Date()) % quotes.length;
    } else {
      dailyIndex = 0;
    }

    if (!remoteLoaded) {
      currentIndex = dailyIndex;
      remoteLoaded = true;
    } else {
      currentIndex = currentIndex % Math.max(1, quotes.length);
    }
    phaseStart = Date.now();

    if (remoteConfig.applyBackground !== false) {
      if (bgConfig.mode === 'image' && backgroundImages.length) {
        imageIndex = imageIndex % backgroundImages.length;
        applyBackgroundImage(backgroundImages[imageIndex]);
      } else {
        applyBackgroundImage('');
      }
    }

    if (remoteConfig.applyMusic !== false) {
      var wasPlaying = musicEngine.playing;
      if (wasPlaying) {
        musicEngine.stop();
      }
      if (musicWanted && wasPlaying) {
        musicUnlocked = true;
        musicEngine.start();
      }
    }

    renderQuote();
    updateMusicButton();
    updateBackgroundButton();
  }

  function buildEndpointList() {
    if (Array.isArray(remoteConfig.endpoints) && remoteConfig.endpoints.length) {
      return remoteConfig.endpoints
        .filter(function (item) { return typeof item === 'string' && item.trim(); })
        .map(function (item) { return item.trim(); });
    }
    return remoteConfig.endpoint ? [String(remoteConfig.endpoint)] : [];
  }

  function withCacheBuster(url) {
    if (!/^https?:\/\//i.test(url)) {
      return url;
    }
    var separator = url.indexOf('?') >= 0 ? '&' : '?';
    return url + separator + '_ts=' + Date.now();
  }

  function fetchFromEndpoints(endpoints, index) {
    if (index >= endpoints.length) {
      window.BOOKSTORE_REMOTE_STATUS = 'error: all endpoints failed';
      remoteInFlight = false;
      return;
    }

    window.fetch(withCacheBuster(endpoints[index]), { cache: 'no-store' })
      .then(function (response) {
        if (!response.ok) {
          throw new Error('HTTP ' + response.status);
        }
        return response.json();
      })
      .then(function (payload) {
        applyRemotePayload(payload);
        window.BOOKSTORE_REMOTE_STATUS = 'ok';
        remoteInFlight = false;
      })
      .catch(function () {
        fetchFromEndpoints(endpoints, index + 1);
      });
  }

  function refreshRemoteConfig() {
    if (!remoteConfig.enabled || remoteInFlight) {
      return;
    }

    var endpoints = buildEndpointList();
    if (!endpoints.length) {
      return;
    }
    if (!window.fetch) {
      window.BOOKSTORE_REMOTE_STATUS = 'unsupported';
      return;
    }

    remoteInFlight = true;
    fetchFromEndpoints(endpoints, 0);
  }

  function renderQuote() {
    if (!quotes.length) {
      el.quoteText.textContent = '今日文案尚未配置。';
      el.quoteSource.textContent = '请在 quotes.js 中添加句子';
      el.quoteCard.classList.add('is-visible');
      return;
    }

    var quote = quotes[currentIndex % quotes.length] || {};
    applyTheme(bgOverride || quote.theme);

    el.quoteCard.classList.remove('is-visible');
    void el.quoteCard.offsetWidth;

    el.quoteText.textContent = quote.text || '愿你今天有一页好故事。';
    el.quoteSource.textContent = '— ' + (quote.source || '书店编辑部');
    el.dayLabel.textContent = '今日第 ' + (dailyIndex + 1) + ' 句 / 共 ' + quotes.length + ' 句';

    requestAnimationFrame(function () {
      el.quoteCard.classList.add('is-visible');
    });
  }

  function advance() {
    currentIndex = (currentIndex + 1) % Math.max(1, quotes.length);
    phaseStart = Date.now();
    renderQuote();
  }

  function tick() {
    var now = new Date();

    if (showClock) {
      el.clock.textContent = formatTime(now);
      el.dateText.textContent = formatDate(now);
    }

    if (!paused && quotes.length > 1) {
      var elapsed = (Date.now() - phaseStart) / 1000;
      if (elapsed >= rotateSeconds) {
        advance();
        elapsed = 0;
      }
    }
  }

  function init() {
    if (el.storeName) {
      el.storeName.textContent = config.storeName || '未來書店';
    }
    if (el.subtitle) {
      el.subtitle.textContent = config.subtitle || '每天一句，陪你翻开新的一页';
    }
    if (!showClock && el.meta) {
      el.meta.style.display = 'none';
    }

    var today = new Date();
    dailyIndex = quotes.length ? getDayStamp(today) % quotes.length : 0;
    currentIndex = dailyIndex;
    phaseStart = Date.now();

    if (bgConfig.mode === 'image' && backgroundImages.length) {
      applyBackgroundImage(backgroundImages[0]);
    }

    renderQuote();
    tick();
    window.setInterval(tick, 1000);
    updateMusicButton();
    updateBackgroundButton();

    refreshRemoteConfig();
    var refreshMs = Math.max(15, Number(remoteConfig.refreshSeconds) || 60) * 1000;
    window.setInterval(refreshRemoteConfig, refreshMs);

    if (el.musicToggle) {
      el.musicToggle.addEventListener('click', toggleMusic);
    }
    if (el.bgToggle) {
      el.bgToggle.addEventListener('click', cycleBackground);
    }

    document.addEventListener('pointerdown', function (event) {
      if (event.target && event.target.closest && event.target.closest('.controls')) {
        return;
      }
      unlockMusic();
    });

    document.addEventListener('keydown', function (event) {
      var key = String(event.key || '').toLowerCase();

      if (key === 'm') {
        toggleMusic();
        return;
      }

      unlockMusic();

      if (key === 'n' || key === 'arrowright') {
        advance();
      }
      if (key === 'b') {
        cycleBackground();
      }
      if (event.key === ' ') {
        paused = !paused;
        event.preventDefault();
      }
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        musicEngine.suspend();
      } else {
        musicEngine.resume();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
