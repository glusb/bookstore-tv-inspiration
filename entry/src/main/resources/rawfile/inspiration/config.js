window.BOOKSTORE_CONFIG = {
  storeName: "未來書屋",
  subtitle: "每天一句，陪你翻开新的一页",
  rotateSeconds: 45,
  showClock: true,
  dateLocale: "zh-CN",
  buildVersion: 6,

  remote: {
    enabled: true,
    endpoint: "http://192.168.1.108:8787/api/config",
    endpoints: [
      "http://192.168.1.108:8787/api/config",
      "https://cdn.jsdelivr.net/gh/glusb/bookstore-tv-inspiration@main/tools/local-admin/data/config.json",
      "https://raw.githubusercontent.com/glusb/bookstore-tv-inspiration/main/tools/local-admin/data/config.json"
    ],
    refreshSeconds: 60,
    applyBackground: true,
    applyMusic: true
  },

  background: {
    mode: "image",
    images: [
      "backgrounds/bg-forest.jpg",
      "backgrounds/bg-river.jpg",
      "backgrounds/bg-ember.jpg",
      "backgrounds/bg-stars.jpg",
      "backgrounds/bg-night.jpg"
    ],
    themes: {
      dawn: { label: "晨光", accent: "#F7C987", glow: "rgba(247, 201, 135, 0.32)", bgA: "#111827", bgB: "#3B2233" },
      paper: { label: "纸页", accent: "#F3E3C3", glow: "rgba(243, 227, 195, 0.26)", bgA: "#16201C", bgB: "#3A2B22" },
      river: { label: "河流", accent: "#8FD3C7", glow: "rgba(143, 211, 199, 0.28)", bgA: "#0D1B26", bgB: "#173A42" },
      forest: { label: "森林", accent: "#B7D99A", glow: "rgba(183, 217, 154, 0.26)", bgA: "#101F17", bgB: "#29412C" },
      ember: { label: "炉火", accent: "#F2A65A", glow: "rgba(242, 166, 90, 0.30)", bgA: "#1E1210", bgB: "#4A241C" },
      night: { label: "夜色", accent: "#C7B8FF", glow: "rgba(199, 184, 255, 0.28)", bgA: "#0B1020", bgB: "#24214A" }
    }
  },

  music: {
    enabled: true,
    volume: 0.16,
    mode: "playlist",
    labels: ["茶禅", "云水禅心", "半山听雨", "新山新雨", "一杯清茶", "清风徐来", "一花一世界"],
    playlist: [
      "audio/tea-zen.wav",
      "audio/cloud-water.wav",
      "audio/rain-hills.wav",
      "audio/mountain-rain.wav",
      "audio/clear-tea.wav",
      "audio/soft-breeze.wav",
      "audio/one-flower.wav"
    ]
  }
};
