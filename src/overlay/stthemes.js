// Temas do Estúdio de telas. Usados nas telas do Estúdio e no overlay de últimos eventos (lastev.js).
(function () {
  const THEMES = {
    neon: { name: 'Neon', bg: ['#1b0f3d', '#0b0a1a'], text: '#ffffff', muted: '#b8b3d9', accent: '#22d3ee', accent2: '#e879f9', onAccent: '#0b0a1a', panel: '#150f2e', deco: 'grid', font: 'Bahnschrift' },
    esports: { name: 'E-sports', bg: ['#0d1117', '#122018'], text: '#ecfdf5', muted: '#8fb9a0', accent: '#4ade80', accent2: '#16a34a', onAccent: '#06130a', panel: '#0d1511', deco: 'stripes', font: 'Impact' },
    sunset: { name: 'Pôr do sol', bg: ['#ff7a18', '#af002d'], text: '#ffffff', muted: '#ffe7d1', accent: '#ffe29a', accent2: '#ffffff', onAccent: '#4a0a18', panel: '#7a0f2a', deco: 'circles', font: 'Segoe UI' },
    ocean: { name: 'Oceano', bg: ['#04384f', '#021c2b'], text: '#f0fbff', muted: '#9bd0de', accent: '#5ce1e6', accent2: '#38b6ff', onAccent: '#02222f', panel: '#052d40', deco: 'waves', font: 'Segoe UI' },
    sakura: { name: 'Sakura', bg: ['#4a1942', '#2a1030'], text: '#fff1fa', muted: '#e0b3d3', accent: '#ff7ac6', accent2: '#ffd1ec', onAccent: '#2a0f26', panel: '#3a1536', deco: 'circles', font: 'Segoe UI' },
    retro: { name: 'Retrô', bg: ['#232323', '#111111'], text: '#fffbe8', muted: '#b9b49a', accent: '#ffd400', accent2: '#ff4d4d', onAccent: '#1a1600', panel: '#1b1b1b', deco: 'dots', font: 'Arial Black' },
    claro: { name: 'Claro', bg: ['#ffffff', '#e6eaf5'], text: '#1f2937', muted: '#5b6475', accent: '#6d28d9', accent2: '#db2777', onAccent: '#ffffff', panel: '#ffffff', deco: 'none', font: 'Segoe UI' }
  };
  if (typeof window !== 'undefined') window.GMStudioThemes = THEMES;
  if (typeof module !== 'undefined') module.exports = THEMES;
})();
