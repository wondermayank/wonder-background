/* Wonder Backgrounds — Full-Featured Interactive Style Page Controller */
(() => {
  const slug = document.documentElement.dataset.style;
  if (!slug) return;

  const catalog = window.WONDER_CATALOG || [];
  const styleMeta = catalog.find(s => s.slug === slug) || {
    slug, name: slug, category: 'Backgrounds', engine: 'webgl',
    description: 'Interactive background maker & preset library.',
    defaults: { scale: 1.0, intensity: 1.15, warp: 0.9, grain: 0.1, speed: 0.85, angle: 45, density: 1.0 }
  };

  let presets = (window.WONDER_PRESETS && window.WONDER_PRESETS[slug]) ? [...window.WONDER_PRESETS[slug]] : [];

  const CUSTOM_KEY = `wb_custom_${slug}`;
  function loadCustomPresets() {
    try { return JSON.parse(localStorage.getItem(CUSTOM_KEY) || '[]'); } catch { return []; }
  }
  function saveCustomPreset(item) {
    const cur = loadCustomPresets();
    cur.unshift(item);
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(cur.slice(0, 30)));
  }

  document.documentElement.dataset.theme = localStorage.getItem('theme') || 'light';

  const SIZES = [
    ['1920x1080', 'Full HD · 1920 × 1080 (Desktop 16:9)'],
    ['3840x2160', '4K UHD · 3840 × 2160 (Ultra HD)'],
    ['1080x1080', 'Square · 1080 × 1080 (Instagram)'],
    ['1080x1920', 'Story · 1080 × 1920 (Reels / Mobile)'],
    ['1170x2532', 'iPhone · 1170 × 2532 (Wallpaper)'],
    ['1080x2400', 'Android · 1080 × 2400 (Wallpaper)'],
    ['1200x630', 'Social OG · 1200 × 630 (Banner)'],
    ['800x600', 'Classic · 800 × 600 (4:3)'],
    ['custom', 'Custom Size (Enter Width × Height)']
  ];

  const EXTRA_MODES = {
    'ascii': { label: 'ASCII Character Set', options: [['classic','Classic ( .:-=+*#%@)'],['blocks','Blocks ( ░▒▓█)'],['binary','Binary (01)'],['dots','Geometric Dots (·•○●◆★)'],['slash','Slash Matrix (.:/|\\X#)']] },
    'halftone-wonders': { label: 'Halftone Dot Shape', options: [['circle','Circle Dots'],['diamond','Diamond Screen'],['square','Square Grid'],['ring','Hollow Rings']] },
    'pixel-dawn': { label: 'Pixel Dither Mode', options: [['bayer','Bayer 4×4 Dither'],['mosaic','Clean Pixel Mosaic'],['scanline','Retro Scanline']] },
    'gradience': { label: 'Gradient Geometry', options: [['linear','Linear'],['radial','Radial'],['conic','Conic']] },
    'gradient-bgs': { label: 'Gradient Geometry', options: [['radial','Radial'],['linear','Linear'],['conic','Conic']] }
  };

  function colorsToStops(cols) {
    const c = (cols && cols.length >= 2) ? cols.slice(0, 8) : ['#0a0618', '#5b21b6', '#e0476a', '#ffd29c'];
    return c.map((color, i) => ({ color, pos: Math.round((i / (c.length - 1)) * 100) }));
  }

  const firstPreset = presets[0] || {
    id: `${slug}-01`,
    name: `${styleMeta.name} Default`,
    style: slug,
    colors: ['#0f172a', '#4f46e5', '#22d3ee', '#f8fafc'],
    params: { seed: 12, ...styleMeta.defaults }
  };

  const state = {
    style: slug,
    name: firstPreset.name,
    colors: [...firstPreset.colors],
    stops: colorsToStops(firstPreset.colors),
    selectedStop: 0,
    params: {
      blend: 'oklab',
      exposure: 1.05,
      vignette: 0.2,
      bias: 0,
      sharpness: 1.0,
      cx: 50,
      cy: 50,
      dither: true,
      seamlessLoop: true,
      duration: 4,
      fps: 30,
      aberration: 0.25,
      halation: 0.35,
      substrate: 'none',
      topPass: 'none',
      tileable: false,
      reactiveEmbed: true,
      ...firstPreset.params
    },
    size: '1920x1080',
    customW: 1600,
    customH: 900,
    selectedId: firstPreset.id,
    handlesMode: 'hover',
    stageMode: 'editor',
    mockupType: 'phone',
    codeTab: 'json'
  };

  // Restore full state from URL hash if present
  try {
    if (location.hash.length > 1) {
      const h = new URLSearchParams(location.hash.slice(1));
      if (h.get('p')) {
        const found = presets.find(x => x.id === h.get('p'));
        if (found) {
          state.name = found.name;
          state.colors = [...found.colors];
          state.stops = colorsToStops(found.colors);
          state.params = { ...state.params, ...found.params };
          state.selectedId = found.id;
        }
      }
      if (h.get('st')) {
        const parsedStops = h.get('st').split(',').map(pair => {
          const [hx, ps] = pair.split(':');
          return { color: '#' + hx.replace('#', ''), pos: Math.max(0, Math.min(100, Number(ps) || 0)) };
        }).filter(s => /^#[0-9a-fA-F]{6}$/.test(s.color));
        if (parsedStops.length >= 2) {
          state.stops = parsedStops.slice(0, 8);
          state.colors = state.stops.map(s => s.color);
        }
      } else if (h.get('c')) {
        const cols = h.get('c').split(',').map(x => '#' + x.replace('#', '')).filter(c => /^#[0-9a-fA-F]{6}$/.test(c));
        if (cols.length >= 2) {
          state.colors = cols.slice(0, 8);
          state.stops = colorsToStops(state.colors);
        }
      }
      ['seed', 'speed', 'scale', 'intensity', 'warp', 'grain', 'angle', 'density', 'exposure', 'vignette', 'bias', 'sharpness', 'cx', 'cy', 'duration', 'fps'].forEach(k => {
        if (h.get(k) !== null && !isNaN(Number(h.get(k)))) state.params[k] = Number(h.get(k));
      });
      if (h.get('blend')) state.params.blend = h.get('blend');
      if (h.get('mode')) state.params.mode = h.get('mode');
      if (h.get('dither') !== null) state.params.dither = h.get('dither') !== '0';
      if (h.get('loop') !== null) state.params.seamlessLoop = h.get('loop') !== '0';
    }
  } catch {}

  function getExportDims() {
    if (state.size === 'custom') {
      const w = Math.max(64, Math.min(4096, Math.round(Number(state.customW) || 1600)));
      const h = Math.max(64, Math.min(4096, Math.round(Number(state.customH) || 900)));
      return [w, h];
    }
    return state.size.split('x').map(Number);
  }

  // Undo / Redo Stack
  const historyStack = [];
  let historyIdx = -1;
  let lastPushTime = 0;
  function snapshotState() {
    return JSON.stringify({
      name: state.name,
      stops: state.stops,
      params: state.params,
      selectedId: state.selectedId
    });
  }
  function pushHistory(force = false) {
    const snap = snapshotState();
    if (historyIdx >= 0 && historyStack[historyIdx] === snap) return;
    const now = Date.now();
    if (!force && now - lastPushTime < 350 && historyIdx >= 0) {
      historyStack[historyIdx] = snap;
      return;
    }
    lastPushTime = now;
    historyStack.splice(historyIdx + 1);
    historyStack.push(snap);
    if (historyStack.length > 40) historyStack.shift();
    historyIdx = historyStack.length - 1;
    updateUndoBtns();
  }
  function applySnapshot(snapStr) {
    const s = JSON.parse(snapStr);
    state.name = s.name;
    state.stops = s.stops.map(x => ({ ...x }));
    state.colors = state.stops.map(x => x.color);
    state.params = { ...s.params };
    state.selectedId = s.selectedId;
    state.selectedStop = Math.min(state.selectedStop, state.stops.length - 1);
    renderStopDots();
    syncUI(true);
  }
  function undo() {
    if (historyIdx <= 0) return toast('Nothing to undo');
    historyIdx--;
    applySnapshot(historyStack[historyIdx]);
    updateUndoBtns();
    toast('Undid change');
  }
  function redo() {
    if (historyIdx >= historyStack.length - 1) return toast('Nothing to redo');
    historyIdx++;
    applySnapshot(historyStack[historyIdx]);
    updateUndoBtns();
    toast('Redid change');
  }

  const ENGINE_BADGES = {
    webgl: 'WebGL Shader Studio',
    ascii: 'ASCII Matrix + Vector SVG',
    halftone: 'Halftone Screen + Vector SVG',
    pixel: 'Pixel Dither + Vector SVG',
    contour: 'Topographic Contour + Vector SVG',
    gradient: 'Gradient Geometry + Vector SVG'
  };

  const root = document.getElementById('app');
  root.innerHTML = `
  <header class="neu-header">
    <div class="wrap">
      <a class="brand" href="../index.html">
        <span class="brand-mark">
          <svg viewBox="0 0 24 24"><path d="M3 15c3-6 6-6 9 0s6 6 9 0"/></svg>
        </span>
        <span class="brand-txt">
          <b>Wonder<em>Backgrounds</em></b>
          <small>${styleMeta.name} Studio</small>
        </span>
      </a>
      <nav class="nav-row">
        <button class="neu-btn" id="open-styles">
          <svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>
          All ${catalog.length || 54} Styles
        </button>
        <a class="neu-btn" href="../gallery.html">Gallery</a>
        <a class="neu-btn" href="../gradient-maker.html">Gradient Maker</a>
        <button class="neu-btn icon" id="theme-btn" aria-label="Toggle Light/Dark Theme" title="Toggle Light/Dark Theme">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
        </button>
      </nav>
    </div>
  </header>

  <main class="wrap ambient-hero">
    <section class="style-hero">
      <div>
        <div class="hero-meta">
          <span class="neu-badge">${styleMeta.category}</span>
          <span class="neu-badge">${ENGINE_BADGES[styleMeta.engine] || 'WebGL Studio'}</span>
          <span class="neu-badge" id="preset-count-badge">${presets.length} Presets</span>
        </div>
        <h1>${styleMeta.name}</h1>
        <p>${styleMeta.description}</p>
      </div>
      <div class="nav-row">
        <button class="neu-btn icon" id="btn-undo" title="Undo (Ctrl+Z)" aria-label="Undo" disabled>
          <svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>
        </button>
        <button class="neu-btn icon" id="btn-redo" title="Redo (Ctrl+Y)" aria-label="Redo" disabled>
          <svg viewBox="0 0 24 24"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>
        </button>
        <button class="neu-btn" id="btn-shuffle" title="Randomize (Space)">
          <svg viewBox="0 0 24 24"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>
          Randomize
        </button>
        <button class="neu-btn" id="btn-import">
          <svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          Import JSON
        </button>
        <input type="file" id="import-file" accept=".json,application/json" hidden>
        <button class="neu-btn primary" id="btn-save-preset">
          <svg viewBox="0 0 24 24"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
          Save Preset
        </button>
      </div>
    </section>

    <section class="studio-grid" aria-label="${styleMeta.name} Background Maker">
      <div class="neu-card">
        <div class="stage-top-bar">
          <div class="seg-pills" id="stage-mode-pills">
            <button class="neu-btn active" data-smode="editor">Editor</button>
            <button class="neu-btn" data-smode="visualize">Visualize</button>
          </div>
          <div class="seg-pills" id="vis-device-pills" hidden>
            <button class="neu-btn active" data-dev="phone">iPhone</button>
            <button class="neu-btn" data-dev="desktop">macOS</button>
            <button class="neu-btn" data-dev="saas">SaaS Hero</button>
            <button class="neu-btn" data-dev="card">App Card</button>
          </div>
          <div class="seg-pills" id="handles-mode-pills" title="On-canvas focal & angle handles">
            <button class="neu-btn active" data-hmode="hover">Handles: Hover</button>
            <button class="neu-btn" data-hmode="always">Always</button>
            <button class="neu-btn" data-hmode="off">Off</button>
          </div>
        </div>

        <div class="stage-well" id="stage-well">
          <div class="canvas-frame handles-hover" id="canvas-frame" style="--ar:16/9">
            <canvas id="stage-canvas"></canvas>

            <div class="canvas-handles" id="canvas-handles">
              <div class="handle-line" id="handle-line"></div>
              <button class="handle-knob" id="handle-center" aria-label="Drag focal center"></button>
              <button class="handle-knob angle" id="handle-angle" aria-label="Drag angle direction"></button>
            </div>

            <div class="vis-layer" id="vis-layer" hidden></div>

            <div class="stage-overlay">
              <span class="stage-chip" id="stage-label">${state.name}</span>
              <div style="display:flex;gap:6px;align-items:center">
                <span class="stage-chip" id="res-label">1920 × 1080</span>
                <button class="stage-chip" id="btn-fullscreen" style="cursor:pointer" title="Fullscreen (F)">Fullscreen</button>
                <button class="stage-chip" id="btn-pause" style="cursor:pointer" title="Pause/Play (P)">Pause</button>
              </div>
            </div>
          </div>
        </div>

        <div class="wcag-row" id="wcag-row" aria-label="WCAG Text Contrast"></div>

        <div class="export-box">
          <div class="section-lbl">Export Size &amp; Video Options <span id="size-summary">1920 × 1080</span></div>
          <div class="size-row">
            <div id="dd-size" style="flex:1;min-width:210px"></div>
            <div id="custom-size-row" hidden style="display:flex;gap:8px;align-items:center">
              <input class="neu-input neu-num" type="number" id="cust-w" value="1600" min="64" max="4096" aria-label="Custom width">
              <span>×</span>
              <input class="neu-input neu-num" type="number" id="cust-h" value="900" min="64" max="4096" aria-label="Custom height">
            </div>
          </div>

          <div class="export-opts">
            <div id="dd-dur" style="min-width:120px"></div>
            <div id="dd-fps" style="min-width:115px"></div>
            <div id="tgl-seamless-host"></div>
            <div id="tgl-dither-host"></div>
          </div>

          <div class="dl-grid">
            <button class="neu-btn dl-btn" data-export="json">JSON</button>
            <button class="neu-btn dl-btn primary" data-export="png">PNG</button>
            <button class="neu-btn dl-btn" data-export="svg">SVG</button>
            <button class="neu-btn dl-btn" data-export="gif">GIF</button>
            <button class="neu-btn dl-btn primary" data-export="mp4">MP4</button>
          </div>

          <div class="progress-well" id="export-progress" hidden>
            <span id="export-status">Rendering...</span>
            <div class="progress-track"><div class="progress-fill" id="export-fill"></div></div>
          </div>
        </div>
      </div>

      <aside class="neu-card ctrl-panel" aria-label="Background Parameters">
        <div class="ctrl-group">
          <div class="section-lbl">
            Multi-Stop Ramp (2–8 Colors)
            <span style="display:flex;gap:6px">
              <button class="neu-btn sm" id="btn-from-img">From Image</button>
              <button class="neu-btn sm" id="btn-rev-colors">Reverse</button>
            </span>
          </div>
          <input type="file" id="palette-img" accept="image/*" hidden>

          <div class="stop-bar-wrap">
            <div class="stop-bar" id="stop-bar" title="Click bar to add stop; drag dots to move"></div>
            <div class="stop-quick-row" id="stop-quick-row" aria-label="Color stops quick swatches"></div>
            <div class="stop-toolbar">
              <div class="color-pill" style="flex:1;min-width:140px">
                <button type="button" class="color-swatch" id="sel-sw-btn" aria-label="Open custom neumorphic colour picker"></button>
                <input class="color-hex" type="text" maxlength="7" id="sel-hi" aria-label="Selected stop hex">
              </div>
              <button class="neu-btn sm" id="btn-add-stop" title="Add color stop">+ Stop</button>
              <button class="neu-btn sm" id="btn-rm-stop" title="Remove selected stop">− Stop</button>
            </div>
          </div>

          <div class="section-lbl" style="margin-top:12px;margin-bottom:8px">Gradient Map Blend</div>
          <div class="blend-pills" id="blend-pills">
            ${[['oklab','OKLab'],['oklch','OKLCH'],['linear','Linear'],['srgb','sRGB']].map(([k, lbl]) => `
              <button class="neu-btn sm ${(state.params.blend || 'oklab') === k ? 'active' : ''}" data-blend="${k}">${lbl}</button>
            `).join('')}
          </div>

          <div class="slider-grid" style="margin-top:14px">
            <div id="sl-host-bias"></div>
            <div id="sl-host-sharpness"></div>
          </div>
        </div>

        ${EXTRA_MODES[slug] ? `
        <div class="ctrl-group">
          <div class="section-lbl">${EXTRA_MODES[slug].label}</div>
          <div id="dd-mode"></div>
        </div>` : ''}

        <div class="ctrl-group">
          <div class="section-lbl">Shader, Grade &amp; Motion <button class="neu-btn sm" id="btn-reset">Reset</button></div>
          <div class="slider-grid">
            <div id="sl-host-seed"></div>
            <div id="sl-host-speed"></div>
            <div id="sl-host-scale"></div>
            <div id="sl-host-intensity"></div>
            <div id="sl-host-warp"></div>
            <div id="sl-host-grain"></div>
            <div id="sl-host-angle"></div>
            <div id="sl-host-density"></div>
            <div id="sl-host-exposure"></div>
            <div id="sl-host-vignette"></div>
          </div>
        </div>

        <div class="ctrl-group">
          <div class="section-lbl">Optical Post-Processing &amp; Layer Stack</div>
          <div class="slider-grid" style="margin-bottom:12px">
            <div id="sl-host-aberration"></div>
            <div id="sl-host-halation"></div>
          </div>
          <div class="slider-grid" style="margin-bottom:12px">
            <div>
              <div style="font-size:12px;font-weight:600;color:var(--muted);margin-bottom:6px">Substrate Texture</div>
              <div id="dd-substrate"></div>
            </div>
            <div>
              <div style="font-size:12px;font-weight:600;color:var(--muted);margin-bottom:6px">2-Layer Optical Pass</div>
              <div id="dd-toppass"></div>
            </div>
          </div>
          <div id="tgl-tileable-host"></div>
        </div>

        <div class="ctrl-group">
          <div class="section-lbl">
            Developer Code &amp; Embed
            <span style="display:flex;gap:6px">
              <button class="neu-btn sm" id="btn-copy-code">Copy</button>
              <button class="neu-btn sm" id="btn-copy-link">Copy Link</button>
            </span>
          </div>
          <div id="tgl-reactive-host" style="margin-bottom:10px"></div>
          <div class="code-tabs" id="code-tabs">
            <button class="neu-btn sm active" data-ctab="json">JSON</button>
            <button class="neu-btn sm" data-ctab="css">CSS Vars</button>
            <button class="neu-btn sm" data-ctab="tailwind">Tailwind</button>
            <button class="neu-btn sm" data-ctab="embed">HTML Embed</button>
            <button class="neu-btn sm" data-ctab="react">React</button>
          </div>
          <pre class="code-well" id="code-preview"></pre>
        </div>
      </aside>
    </section>

    <section class="presets-sec" aria-label="Presets Library">
      <div class="presets-head">
        <div>
          <h2>${styleMeta.name} Presets (<span id="shown-count">${presets.length}</span>)</h2>
          <p style="font-size:13.5px;color:var(--muted)">Shortcuts: <b>Space</b> Randomize · <b>P</b> Pause · <b>F</b> Fullscreen · <b>Ctrl+Z/Y</b> Undo/Redo</p>
        </div>
        <div class="filter-bar">
          <input class="neu-input search-input" type="search" id="preset-search" placeholder="Search presets or GitHub source...">
          <button class="neu-btn sm active" data-filter="all">All</button>
          <button class="neu-btn sm" data-filter="signature">Signature</button>
          <button class="neu-btn sm" data-filter="dark">Dark</button>
          <button class="neu-btn sm" data-filter="bright">Bright</button>
          <button class="neu-btn sm" data-filter="vibrant">Vibrant</button>
          <button class="neu-btn sm" data-filter="custom">My Saved</button>
          <button class="neu-btn sm primary" id="btn-batch-json" title="Download all shown presets as a single JSON pack">Batch Pack JSON</button>
        </div>
      </div>
      <div class="preset-grid" id="preset-grid"></div>
    </section>
  </main>

  <footer class="neu-footer">
    <div class="wrap">
      <span>Wonder Backgrounds · Neumorphic 54-Style Studio · Presets stored in <code>preset/${slug}.json</code></span>
      <span style="display:flex;gap:14px">
        <a href="../index.html">All Styles</a>
        <a href="../gallery.html">Full Gallery</a>
        <a href="../gradient-maker.html">Gradient Maker</a>
      </span>
    </div>
  </footer>

  <div class="neu-modal" id="styles-modal" hidden role="dialog" aria-modal="true" aria-label="Switch Background Style">
    <div class="neu-modal-card">
      <div class="modal-head">
        <h3>Switch Style (${catalog.length || 54} Styles)</h3>
        <input class="neu-input" type="search" id="modal-search" placeholder="Filter style name..." style="flex:1;max-width:300px">
        <button class="neu-btn icon" id="close-modal" aria-label="Close">
          <svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <div class="style-links-grid" id="modal-grid"></div>
    </div>
  </div>

  <div class="neu-toast" id="toast" role="status"></div>
  `;

  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

  let toastTimer = 0;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('on'), 2400);
  }

  function updateUndoBtns() {
    $('#btn-undo').disabled = historyIdx <= 0;
    $('#btn-redo').disabled = historyIdx >= historyStack.length - 1;
  }

  // WCAG luminance & contrast helpers
  function hexLum(hex) {
    const rgb = [1, 3, 5].map(i => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }
  function contrastRatio(a, b) { return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }
  function wcagGrade(r) { return r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'Large' : 'Fail'; }

  function updateWCAG() {
    const stops = WonderEngine.getStops(state);
    const lums = stops.map(s => hexLum(s.color));
    const darkLum = hexLum('#12141c');
    const wMin = Math.min(...lums.map(l => contrastRatio(1, l)));
    const dMin = Math.min(...lums.map(l => contrastRatio(darkLum, l)));
    const wg = wcagGrade(wMin), dg = wcagGrade(dMin);
    $('#wcag-row').innerHTML = `
      <span class="wcag-pill">White text ${wMin.toFixed(1)}:1 <span class="wcag-tag ${wg === 'Fail' ? 'fail' : ''}">${wg}</span></span>
      <span class="wcag-pill">Dark text ${dMin.toFixed(1)}:1 <span class="wcag-tag ${dg === 'Fail' ? 'fail' : ''}">${dg}</span></span>
      <span class="wcag-pill">Center ${Math.round(state.params.cx)}% × ${Math.round(state.params.cy)}%</span>
      ${wMin < 4.5 ? `<button type="button" class="neu-btn sm" data-autotune="white">Auto-Fix White Text</button>` : ''}
      ${dMin < 4.5 ? `<button type="button" class="neu-btn sm" data-autotune="dark">Auto-Fix Dark Text</button>` : ''}
    `;
  }
  $('#wcag-row').onclick = e => {
    const btn = e.target.closest('[data-autotune]');
    if (!btn) return;
    const targetDark = btn.dataset.autotune === 'white';
    state.stops.forEach(st => {
      const [h, s] = NeuUI.hexToHsl(st.color);
      let l = NeuUI.hexToHsl(st.color)[2];
      l = targetDark ? Math.min(26, Math.max(5, l * 0.48)) : Math.max(76, Math.min(96, l + (94 - l) * 0.65));
      st.color = NeuUI.hslToHex(h, Math.min(88, s), l);
    });
    renderStopDots();
    syncUI(true);
    toast(targetDark ? 'Tuned stops for crisp white text (AA+)' : 'Tuned stops for crisp dark text (AA+)');
  };

  function renderVisualizeMockup() {
    const layer = $('#vis-layer');
    layer.hidden = state.stageMode !== 'visualize';
    if (state.stageMode !== 'visualize') return;
    if (state.mockupType === 'phone') {
      layer.innerHTML = `<div class="vis-phone"><div class="vis-notch"></div><div class="vis-time"><b>9:41</b><small>Wednesday, Dec 2</small></div><div class="vis-notif"><b>${styleMeta.name}</b><br>Live animated wallpaper</div></div>`;
    } else if (state.mockupType === 'desktop') {
      layer.innerHTML = `<div class="vis-desktop"><div class="vis-dots"><i></i><i></i><i></i></div><div style="text-align:center"><b>${styleMeta.name}</b><p style="font-size:11px;opacity:.8">macOS Desktop Backdrop Preview</p></div><div class="vis-dock"><span></span><span></span><span></span><span></span><span></span></div></div>`;
    } else if (state.mockupType === 'saas') {
      layer.innerHTML = `<div class="vis-saas"><h3>Build luminous interfaces with ${styleMeta.name}</h3><p>Live WebGL &amp; vector studio backgrounds ready for hero sections.</p><div class="vis-saas-btns"><span>Get Started</span><span>Live Demo</span></div></div>`;
    } else {
      layer.innerHTML = `<div class="vis-appcard"><small style="opacity:.75;text-transform:uppercase;letter-spacing:.08em">${styleMeta.category}</small><h3 style="margin:6px 0 4px">${state.name}</h3><p style="font-size:12px;opacity:.86">Glass card contrast preview over your live ${styleMeta.name} shader.</p></div>`;
    }
  }

  // Developer Code Generators
  function buildCodeSnippet(tab) {
    const [w, h] = getExportDims();
    const stops = WonderEngine.getStops(state);
    const stopCss = stops.map(s => `${s.color} ${s.pos}%`).join(', ');
    const gradCss = `linear-gradient(${state.params.angle}deg, ${stopCss})`;
    if (tab === 'css') {
      return `:root {\n${stops.map((s, i) => `  --bg-c${i + 1}: ${s.color};`).join('\n')}\n  --bg-gradient: ${gradCss};\n}\n.hero-bg {\n  background: var(--bg-gradient);\n}`;
    }
    if (tab === 'tailwind') {
      return `<!-- Tailwind arbitrary background + gradient stops -->\n<div class="min-h-screen bg-[${gradCss.replace(/ /g, '_')}]"></div>`;
    }
    if (tab === 'embed') {
      const cfg = JSON.stringify({ style: state.style, colors: stops.map(s => s.color), stops, params: state.params });
      const reactive = state.params.reactiveEmbed !== false
        ? `\nconst st = ${cfg};\naddEventListener('pointermove', e => { st.params.cx = 44 + (e.clientX / innerWidth) * 12; st.params.cy = 44 + (e.clientY / innerHeight) * 12; }, { passive: true });\nWonderEngine.mount(document.getElementById('wonder-bg'), () => st);`
        : `\nWonderEngine.mount(document.getElementById('wonder-bg'), () => (${cfg}));`;
      return `<canvas id="wonder-bg" style="position:fixed;inset:0;width:100%;height:100%;z-index:-1"></canvas>\n<script src="assets/wonder-engine.js"><\/script>\n<script>${reactive.trim()}<\/script>`;
    }
    if (tab === 'react') {
      const cfg = JSON.stringify({ style: state.style, colors: stops.map(s => s.color), stops, params: state.params }, null, 2);
      const reactiveHook = state.params.reactiveEmbed !== false
        ? `\n    const onMove = (e) => { st.params.cx = 44 + (e.clientX / window.innerWidth) * 12; st.params.cy = 44 + (e.clientY / window.innerHeight) * 12; };\n    window.addEventListener('pointermove', onMove, { passive: true });\n    return () => { window.removeEventListener('pointermove', onMove); ctrl?.destroy(); };`
        : `\n    return () => ctrl?.destroy();`;
      return `import { useEffect, useRef } from 'react';\n\nexport function WonderBackground() {\n  const ref = useRef(null);\n  useEffect(() => {\n    const st = ${cfg};\n    const ctrl = window.WonderEngine?.mount(ref.current, () => st);${reactiveHook}\n  }, []);\n  return <canvas ref={ref} className="fixed inset-0 -z-10 h-full w-full" />;\n}`;
    }
    return JSON.stringify({
      name: state.name,
      style: state.style,
      size: { width: w, height: h },
      colors: stops.map(s => s.color),
      stops,
      params: state.params
    }, null, 2);
  }

  function renderStopDots() {
    const bar = $('#stop-bar');
    bar.innerHTML = '';
    const qRow = $('#stop-quick-row');
    if (qRow) qRow.innerHTML = '';
    state.stops.forEach((st, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stop-dot';
      btn.setAttribute('aria-label', `Color stop ${idx + 1}`);
      btn.onpointerdown = e => {
        e.stopPropagation();
        state.selectedStop = idx;
        btn.setPointerCapture(e.pointerId);
        btn.onpointermove = mv => {
          const r = bar.getBoundingClientRect();
          st.pos = Math.round(Math.max(0, Math.min(100, ((mv.clientX - r.left) / r.width) * 100)));
          syncUI(false);
        };
        btn.onpointerup = () => { btn.onpointermove = null; pushHistory(true); };
        syncUI(false);
      };
      btn.ondblclick = e => {
        e.stopPropagation();
        state.selectedStop = idx;
        picker.open(btn, st.color, hex => {
          st.color = hex;
          state.name = `${styleMeta.name} Custom`;
          state.selectedId = '';
          syncUI(true);
        });
      };
      bar.appendChild(btn);

      if (qRow) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'stop-sw-chip';
        chip.setAttribute('aria-label', `Edit color stop ${idx + 1}`);
        chip.onclick = () => {
          state.selectedStop = idx;
          syncUI(false);
          picker.open(chip, st.color, hex => {
            st.color = hex;
            state.name = `${styleMeta.name} Custom`;
            state.selectedId = '';
            syncUI(true);
          });
        };
        qRow.appendChild(chip);
      }
    });
  }

  // Click bar to add a new interpolated stop (up to 8)
  $('#stop-bar').onclick = e => {
    if (e.target !== e.currentTarget) return;
    if (state.stops.length >= 8) return toast('Maximum 8 color stops');
    const r = e.currentTarget.getBoundingClientRect();
    const pos = Math.round(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)));
    const sorted = WonderEngine.getStops(state);
    const rgb = WonderEngine.lerpStops(sorted, pos / 100, 0, 1);
    const color = '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('');
    state.stops.push({ color, pos });
    state.selectedStop = state.stops.length - 1;
    renderStopDots();
    syncUI(true);
    toast(`Added stop at ${pos}%`);
  };

  function syncHandles() {
    const frame = $('#canvas-frame');
    const cx = Number(state.params.cx ?? 50);
    const cy = Number(state.params.cy ?? 50);
    const angRad = ((Number(state.params.angle ?? 45) - 90) * Math.PI) / 180;
    const distPct = 18;
    const ax = Math.max(4, Math.min(96, cx + Math.cos(angRad) * distPct));
    const ay = Math.max(4, Math.min(96, cy + Math.sin(angRad) * distPct * (frame.clientWidth / Math.max(1, frame.clientHeight))));

    const hc = $('#handle-center'), ha = $('#handle-angle'), hl = $('#handle-line');
    hc.style.left = `${cx}%`; hc.style.top = `${cy}%`;
    ha.style.left = `${ax}%`; ha.style.top = `${ay}%`;

    const x1 = (cx / 100) * frame.clientWidth, y1 = (cy / 100) * frame.clientHeight;
    const x2 = (ax / 100) * frame.clientWidth, y2 = (ay / 100) * frame.clientHeight;
    const len = Math.hypot(x2 - x1, y2 - y1);
    const deg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
    hl.style.left = `${x1}px`; hl.style.top = `${y1}px`;
    hl.style.width = `${len}px`; hl.style.transform = `rotate(${deg}deg)`;
  }

  // Custom Neumorphic Controls (Picker, Dropdowns, Toggles, Sliders)
  const picker = NeuUI.createColorPicker();
  $('#sel-sw-btn').onclick = () => {
    const cur = state.stops[state.selectedStop] || state.stops[0];
    picker.open($('#sel-sw-btn'), cur.color, hex => {
      state.stops[state.selectedStop].color = hex;
      state.name = `${styleMeta.name} Custom`;
      state.selectedId = '';
      syncUI(true);
    });
  };

  const ddSize = NeuUI.createDropdown($('#dd-size'), SIZES, state.size, v => {
    state.size = v;
    $('#custom-size-row').hidden = v !== 'custom';
    syncUI(false);
  }, 'Export dimensions');
  const ddDur = NeuUI.createDropdown($('#dd-dur'), [['2','Loop: 2s'],['4','Loop: 4s'],['6','Loop: 6s'],['10','Loop: 10s']], String(state.params.duration ?? 4), v => {
    state.params.duration = Number(v);
    syncUI(true);
  }, 'Video or GIF loop duration');
  const ddFps = NeuUI.createDropdown($('#dd-fps'), [['24','24 FPS'],['30','30 FPS'],['60','60 FPS']], String(state.params.fps ?? 30), v => {
    state.params.fps = Number(v);
    syncUI(true);
  }, 'Video FPS');
  const ddMode = EXTRA_MODES[slug] ? NeuUI.createDropdown($('#dd-mode'), EXTRA_MODES[slug].options, state.params.mode || EXTRA_MODES[slug].options[0][0], v => {
    state.params.mode = v;
    syncUI(true);
  }, EXTRA_MODES[slug].label) : null;

  const tglSeamless = NeuUI.createToggle($('#tgl-seamless-host'), 'Seamless Loop', state.params.seamlessLoop !== false, v => {
    state.params.seamlessLoop = v;
    syncUI(true);
  });
  const tglDither = NeuUI.createToggle($('#tgl-dither-host'), 'Ordered Dither', state.params.dither !== false, v => {
    state.params.dither = v;
    syncUI(true);
  });
  const ddSubstrate = NeuUI.createDropdown($('#dd-substrate'), [
    ['none', 'None (Clean)'],
    ['paper', 'Cotton Paper'],
    ['dust', '35mm Film Dust'],
    ['frost', 'Frosted Glass'],
    ['brushed', 'Brushed Metal']
  ], state.params.substrate || 'none', v => { state.params.substrate = v; syncUI(true); }, 'Substrate texture');
  const ddTopPass = NeuUI.createDropdown($('#dd-toppass'), [
    ['none', 'None (Single Pass)'],
    ['fluted', 'Fluted Glass'],
    ['crt', 'CRT Scanlines'],
    ['ripples', 'Water Ripples'],
    ['foggy', 'Foggy Window']
  ], state.params.topPass || 'none', v => { state.params.topPass = v; syncUI(true); }, '2-Layer Optical Top Pass');
  const tglTileable = NeuUI.createToggle($('#tgl-tileable-host'), 'Tileable 1:1 Seamless', !!state.params.tileable, v => {
    state.params.tileable = v;
    syncUI(true);
  });
  const tglReactive = NeuUI.createToggle($('#tgl-reactive-host'), 'Mouse Parallax Reactive Embed', state.params.reactiveEmbed !== false, v => {
    state.params.reactiveEmbed = v;
    syncUI(false);
  });

  const SLIDER_DEFS = [
    ['bias', 'Ramp Bias', -0.45, 0.45, 0.02, ''],
    ['sharpness', 'Sharpness', 0.4, 2.8, 0.05, ''],
    ['seed', 'Seed', 0, 999, 1, ''],
    ['speed', 'Speed', 0, 3, 0.05, ''],
    ['scale', 'Scale', 0.3, 2.6, 0.05, ''],
    ['intensity', 'Glow / Intensity', 0.3, 2.0, 0.05, ''],
    ['warp', 'Warp / Distortion', 0, 2.0, 0.05, ''],
    ['grain', 'Film Grain', 0, 0.6, 0.02, ''],
    ['angle', 'Angle', 0, 360, 1, '°'],
    ['density', 'Detail / Density', 0.4, 2.4, 0.05, ''],
    ['exposure', 'Exposure', 0.5, 1.6, 0.05, ''],
    ['vignette', 'Vignette', 0, 0.9, 0.05, ''],
    ['aberration', 'Chromatic Aberration', 0, 1.0, 0.05, ''],
    ['halation', 'Halation / Bloom', 0, 1.0, 0.05, '']
  ];
  const sliders = {};
  SLIDER_DEFS.forEach(([k, label, min, max, step, suffix]) => {
    const host = $(`#sl-host-${k}`);
    if (!host) return;
    sliders[k] = NeuUI.createSlider(host, {
      label, min, max, step, suffix, value: state.params[k],
      onInput: val => { state.params[k] = val; syncUI(false); },
      onCommit: () => pushHistory(true)
    });
  });

  // Mount live canvas renderer
  const stageCanvas = $('#stage-canvas');
  const live = WonderEngine.mount(stageCanvas, () => state);

  function syncUI(recordHistory = false) {
    state.colors = WonderEngine.getStops(state).map(s => s.color);
    const [w, h] = getExportDims();
    $('#canvas-frame').style.setProperty('--ar', `${w}/${h}`);
    $('#res-label').textContent = `${w} × ${h}`;
    $('#size-summary').textContent = `${w} × ${h}`;
    $('#stage-label').textContent = state.name;

    const sortedStr = WonderEngine.getStops(state).map(s => `${s.color} ${s.pos}%`).join(', ');
    $('#stop-bar').style.background = `linear-gradient(90deg, ${sortedStr})`;
    $$('.stop-dot').forEach((d, idx) => {
      const st = state.stops[idx];
      if (!st) return;
      d.style.left = `${st.pos}%`;
      d.style.background = st.color;
      d.dataset.pos = `${st.pos}%`;
      d.classList.toggle('sel', idx === state.selectedStop);
    });
    $$('#stop-quick-row .stop-sw-chip').forEach((chip, idx) => {
      const st = state.stops[idx];
      if (!st) return;
      chip.style.background = st.color;
      chip.title = `Stop ${idx + 1} (${st.pos}%) · Click to pick color`;
      chip.classList.toggle('sel', idx === state.selectedStop);
    });

    const curStop = state.stops[state.selectedStop] || state.stops[0];
    $('#sel-sw-btn').style.background = curStop.color;
    if (document.activeElement !== $('#sel-hi')) $('#sel-hi').value = curStop.color.toUpperCase();
    $('#btn-add-stop').disabled = state.stops.length >= 8;
    $('#btn-rm-stop').disabled = state.stops.length <= 2;

    Object.entries(sliders).forEach(([k, sl]) => sl.setValue(state.params[k]));
    if (ddMode && state.params.mode) ddMode.setValue(state.params.mode);
    $$('[data-blend]').forEach(b => b.classList.toggle('active', b.dataset.blend === (state.params.blend || 'oklab')));
    ddDur.setValue(String(state.params.duration ?? 4));
    ddFps.setValue(String(state.params.fps ?? 30));
    tglSeamless.setChecked(state.params.seamlessLoop !== false);
    tglDither.setChecked(state.params.dither !== false);
    ddSubstrate.setValue(state.params.substrate || 'none');
    ddTopPass.setValue(state.params.topPass || 'none');
    tglTileable.setChecked(!!state.params.tileable);
    tglReactive.setChecked(state.params.reactiveEmbed !== false);

    document.documentElement.style.setProperty('--amb-1', `${state.colors[1] || state.colors[0]}33`);
    document.documentElement.style.setProperty('--amb-2', `${state.colors[state.colors.length - 1]}2b`);

    $('#code-preview').textContent = buildCodeSnippet(state.codeTab);
    updateWCAG();
    syncHandles();
    renderVisualizeMockup();

    $$('.preset-card').forEach(card => {
      card.classList.toggle('selected', card.dataset.pid === state.selectedId);
    });
    if (recordHistory) pushHistory(false);
  }

  // On-Canvas Draggable Handles Logic
  const frame = $('#canvas-frame');
  $('#handle-center').onpointerdown = e => {
    e.stopPropagation();
    frame.classList.add('dragging');
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    el.onpointermove = mv => {
      const r = frame.getBoundingClientRect();
      state.params.cx = Math.round(Math.max(5, Math.min(95, ((mv.clientX - r.left) / r.width) * 100)));
      state.params.cy = Math.round(Math.max(5, Math.min(95, ((mv.clientY - r.top) / r.height) * 100)));
      syncUI(false);
    };
    el.onpointerup = () => { el.onpointermove = null; frame.classList.remove('dragging'); pushHistory(true); };
  };
  $('#handle-angle').onpointerdown = e => {
    e.stopPropagation();
    frame.classList.add('dragging');
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    el.onpointermove = mv => {
      const r = frame.getBoundingClientRect();
      const cxPx = (state.params.cx / 100) * r.width + r.left;
      const cyPx = (state.params.cy / 100) * r.height + r.top;
      const deg = (Math.atan2(mv.clientY - cyPx, mv.clientX - cxPx) * 180) / Math.PI + 90;
      state.params.angle = Math.round((deg + 360) % 360);
      syncUI(false);
    };
    el.onpointerup = () => { el.onpointermove = null; frame.classList.remove('dragging'); pushHistory(true); };
  };
  new ResizeObserver(() => syncHandles()).observe(frame);

  // Top Stage Mode & Handles & Device Switchers
  $$('[data-smode]').forEach(b => b.onclick = () => {
    state.stageMode = b.dataset.smode;
    $$('[data-smode]').forEach(x => x.classList.toggle('active', x === b));
    $('#vis-device-pills').hidden = state.stageMode !== 'visualize';
    renderVisualizeMockup();
  });
  $$('[data-dev]').forEach(b => b.onclick = () => {
    state.mockupType = b.dataset.dev;
    $$('[data-dev]').forEach(x => x.classList.toggle('active', x === b));
    renderVisualizeMockup();
  });
  $$('[data-hmode]').forEach(b => b.onclick = () => {
    state.handlesMode = b.dataset.hmode;
    $$('[data-hmode]').forEach(x => x.classList.toggle('active', x === b));
    frame.classList.remove('handles-hover', 'handles-always', 'handles-off');
    frame.classList.add(`handles-${state.handlesMode}`);
  });

  // Theme, Pause, Fullscreen
  $('#theme-btn').onclick = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
  };
  $('#btn-pause').onclick = () => {
    const next = !live.isPaused();
    live.setPaused(next);
    $('#btn-pause').textContent = next ? 'Play' : 'Pause';
  };
  $('#btn-fullscreen').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else frame.requestFullscreen?.().catch(() => {});
  };

  // Custom Size Numeric Inputs
  $('#cust-w').oninput = e => { state.customW = e.target.value; syncUI(false); };
  $('#cust-h').oninput = e => { state.customH = e.target.value; syncUI(false); };

  // Selected Stop Hex Input & Add/Remove/Reverse
  $('#sel-hi').oninput = e => {
    let v = e.target.value.trim();
    if (/^[0-9a-fA-F]{6}$/.test(v)) v = '#' + v;
    if (!/^#[0-9a-fA-F]{6}$/.test(v)) return;
    state.stops[state.selectedStop].color = v.toLowerCase();
    state.name = `${styleMeta.name} Custom`;
    state.selectedId = '';
    syncUI(true);
  };
  $('#btn-add-stop').onclick = () => {
    if (state.stops.length >= 8) return;
    const sorted = WonderEngine.getStops(state);
    let maxGap = -1, mid = 50;
    for (let i = 0; i < sorted.length - 1; i++) {
      const gap = sorted[i + 1].pos - sorted[i].pos;
      if (gap > maxGap) { maxGap = gap; mid = Math.round((sorted[i].pos + sorted[i + 1].pos) / 2); }
    }
    const rgb = WonderEngine.lerpStops(sorted, mid / 100, 0, 1);
    const color = '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('');
    state.stops.push({ color, pos: mid });
    state.selectedStop = state.stops.length - 1;
    renderStopDots();
    syncUI(true);
  };
  $('#btn-rm-stop').onclick = () => {
    if (state.stops.length <= 2) return;
    state.stops.splice(state.selectedStop, 1);
    state.selectedStop = Math.max(0, state.selectedStop - 1);
    renderStopDots();
    syncUI(true);
  };
  $('#btn-rev-colors').onclick = () => {
    state.stops.forEach(s => { s.pos = 100 - s.pos; });
    state.stops.sort((a, b) => a.pos - b.pos);
    renderStopDots();
    syncUI(true);
    toast('Reversed stop ramp');
  };

  $$('[data-blend]').forEach(btn => {
    btn.onclick = () => {
      state.params.blend = btn.dataset.blend;
      syncUI(true);
      toast(`Blend: ${btn.textContent}`);
    };
  });

  // Palette from Uploaded Image
  $('#btn-from-img').onclick = () => $('#palette-img').click();
  $('#palette-img').onchange = e => {
    const f = e.target.files[0];
    if (!f) return;
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = 48;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0, 48, 48);
      const d = x.getImageData(0, 0, 48, 48).data, bins = {};
      for (let i = 0; i < d.length; i += 4) {
        const k = `${d[i] >> 5},${d[i + 1] >> 5},${d[i + 2] >> 5}`;
        const v = bins[k] || [0, 0, 0, 0];
        v[0]++; v[1] += d[i]; v[2] += d[i + 1]; v[3] += d[i + 2];
        bins[k] = v;
      }
      const sorted = Object.values(bins).map(v => {
        const r = Math.round(v[1] / v[0]), g = Math.round(v[2] / v[0]), b = Math.round(v[3] / v[0]);
        return { r, g, b, lum: 0.2126 * r + 0.7152 * g + 0.0722 * b, n: v[0] };
      }).sort((a, b) => b.n - a.n);
      const picked = [];
      for (const p of sorted) {
        if (picked.every(o => Math.hypot(p.r - o.r, p.g - o.g, p.b - o.b) > 55)) picked.push(p);
        if (picked.length === 4) break;
      }
      URL.revokeObjectURL(im.src);
      if (picked.length < 2) return toast('Could not extract enough distinct colors');
      picked.sort((a, b) => a.lum - b.lum);
      const cols = picked.map(p => '#' + [p.r, p.g, p.b].map(v => v.toString(16).padStart(2, '0')).join(''));
      state.stops = colorsToStops(cols);
      state.selectedStop = 0;
      state.name = `${styleMeta.name} From Image`;
      state.selectedId = '';
      renderStopDots();
      syncUI(true);
      toast('Extracted palette from image');
    };
    im.src = URL.createObjectURL(f);
    e.target.value = '';
  };

  // Undo / Redo / Randomize / Reset
  $('#btn-undo').onclick = undo;
  $('#btn-redo').onclick = redo;

  function hslHex(h, s, l) {
    h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
    const a = s * Math.min(l, 1 - l);
    const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min((n + h / 30) % 12 - 3, 9 - (n + h / 30) % 12, 1)))).toString(16).padStart(2, '0');
    return '#' + f(0) + f(8) + f(4);
  }
  $('#btn-shuffle').onclick = () => {
    const h = Math.random() * 360;
    const step = (Math.random() < 0.5 ? 1 : -1) * (24 + Math.random() * 48);
    const cols = [hslHex(h, 68, 9), hslHex(h + step, 74, 30), hslHex(h + step * 1.9, 80, 56), hslHex(h + step * 2.6, 75, 86)];
    state.stops = colorsToStops(cols);
    state.selectedStop = 0;
    state.params.seed = Math.floor(Math.random() * 950) + 1;
    state.params.angle = Math.floor(Math.random() * 360);
    state.name = `${styleMeta.name} Remix #${state.params.seed}`;
    state.selectedId = '';
    renderStopDots();
    syncUI(true);
    toast('Randomized palette & seed');
  };

  $('#btn-reset').onclick = () => {
    state.name = firstPreset.name;
    state.stops = colorsToStops(firstPreset.colors);
    state.selectedStop = 0;
    state.params = {
      blend: 'oklab', exposure: 1.05, vignette: 0.2, bias: 0, sharpness: 1.0,
      cx: 50, cy: 50, dither: true, seamlessLoop: true, duration: 4, fps: 30,
      ...firstPreset.params
    };
    state.selectedId = firstPreset.id;
    renderStopDots();
    syncUI(true);
    toast('Reset to signature preset');
  };

  // Import & Save JSON
  $('#btn-import').onclick = () => $('#import-file').click();
  $('#import-file').onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (Array.isArray(data.stops) && data.stops.length >= 2) {
        state.stops = data.stops.slice(0, 8);
      } else if (Array.isArray(data.colors) && data.colors.length >= 2) {
        state.stops = colorsToStops(data.colors);
      }
      if (data.params) state.params = { ...state.params, ...data.params };
      if (data.name) state.name = data.name;
      if (data.size && data.size.width && data.size.height) {
        const key = `${data.size.width}x${data.size.height}`;
        const opt = SIZES.find(s => s[0] === key);
        if (opt) { state.size = key; ddSize.setValue(key); $('#custom-size-row').hidden = true; }
        else { state.size = 'custom'; state.customW = data.size.width; state.customH = data.size.height; ddSize.setValue('custom'); $('#cust-w').value = data.size.width; $('#cust-h').value = data.size.height; $('#custom-size-row').hidden = false; }
      }
      state.selectedStop = 0;
      state.selectedId = '';
      renderStopDots();
      syncUI(true);
      toast('Imported JSON preset');
    } catch {
      toast('Invalid JSON preset file');
    }
    e.target.value = '';
  };

  $('#btn-save-preset').onclick = () => {
    const cols = WonderEngine.getStops(state).map(s => s.color);
    const item = {
      id: `${slug}-custom-${Date.now()}`,
      name: state.name.includes('Custom') ? `${styleMeta.name} Saved ${loadCustomPresets().length + 1}` : `${state.name} (Saved)`,
      style: slug,
      colors: cols,
      stops: state.stops.map(s => ({ ...s })),
      source: 'My Saved Preset',
      tags: ['custom'],
      params: { ...state.params }
    };
    saveCustomPreset(item);
    state.selectedId = item.id;
    renderPresets();
    toast('Saved to My Presets');
  };

  // Developer Code Tabs & Full-State Share Link
  $$('[data-ctab]').forEach(btn => {
    btn.onclick = () => {
      state.codeTab = btn.dataset.ctab;
      $$('[data-ctab]').forEach(b => b.classList.toggle('active', b === btn));
      $('#code-preview').textContent = buildCodeSnippet(state.codeTab);
    };
  });
  $('#btn-copy-code').onclick = () => {
    navigator.clipboard.writeText($('#code-preview').textContent).then(() => toast(`${state.codeTab.toUpperCase()} copied`));
  };
  $('#btn-copy-link').onclick = () => {
    const p = state.params;
    const stStr = WonderEngine.getStops(state).map(s => `${s.color.slice(1)}:${s.pos}`).join(',');
    const q = new URLSearchParams({
      st: stStr,
      seed: p.seed, speed: p.speed, scale: p.scale, intensity: p.intensity,
      warp: p.warp, grain: p.grain, angle: p.angle, density: p.density,
      exposure: p.exposure, vignette: p.vignette, blend: p.blend,
      bias: p.bias, sharpness: p.sharpness, cx: p.cx, cy: p.cy,
      dither: p.dither ? '1' : '0', loop: p.seamlessLoop ? '1' : '0',
      ...(p.mode ? { mode: p.mode } : {}),
      ...(state.selectedId ? { p: state.selectedId } : {})
    });
    const url = `${location.origin}${location.pathname}#${q.toString()}`;
    history.replaceState(0, '', `#${q.toString()}`);
    navigator.clipboard.writeText(url).then(() => toast('Full-state share link copied'));
  };

  // Export buttons (JSON, PNG, SVG, GIF, MP4)
  let exporting = false;
  $$('[data-export]').forEach(btn => {
    btn.onclick = async () => {
      if (exporting) return toast('Export already in progress...');
      const fmt = btn.dataset.export;
      const [w, h] = getExportDims();
      const t = live.getTime();
      const progBox = $('#export-progress');
      const progText = $('#export-status');
      const progFill = $('#export-fill');
      const opts = {
        duration: state.params.duration,
        fps: state.params.fps,
        seamless: state.params.seamlessLoop
      };

      try {
        if (fmt === 'json') {
          WonderExport.exportJSON(state, w, h);
          return toast('Downloaded JSON preset');
        }
        if (fmt === 'svg') {
          WonderExport.exportSVG(state, w, h, t);
          return toast(`Downloaded SVG (${w}×${h})`);
        }
        if (fmt === 'png') {
          await WonderExport.exportPNG(state, w, h, t);
          return toast(`Downloaded PNG (${w}×${h})`);
        }

        exporting = true;
        progBox.hidden = false;
        progFill.style.width = '4%';
        if (fmt === 'gif') {
          progText.textContent = 'Encoding animated GIF... 0%';
          await WonderExport.exportGIF(state, w, h, pct => {
            progFill.style.width = `${pct}%`;
            progText.textContent = `Encoding animated GIF... ${pct}%`;
          }, t, opts);
          toast('Downloaded animated GIF');
        } else if (fmt === 'mp4') {
          progText.textContent = `Recording ${opts.duration}s video... 0%`;
          const res = await WonderExport.exportMP4(state, w, h, pct => {
            progFill.style.width = `${pct}%`;
            progText.textContent = `Recording ${opts.duration}s video... ${pct}%`;
          }, t, opts);
          toast(res.ext === 'mp4'
            ? `Downloaded MP4 (${res.width}×${res.height})`
            : `Saved WebM (${res.width}×${res.height}; browser lacks native MP4 MediaRecorder)`);
        }
      } catch (err) {
        console.error(err);
        toast(`Export error: ${err.message || err}`);
      } finally {
        exporting = false;
        setTimeout(() => { progBox.hidden = true; progFill.style.width = '0%'; }, 800);
      }
    };
  });

  // Keyboard Shortcuts
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#styles-modal').hidden) { $('#styles-modal').hidden = true; return; }
    if (e.target.closest('input, select, textarea')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      e.shiftKey ? redo() : undo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
    } else if (e.code === 'Space') {
      e.preventDefault();
      $('#btn-shuffle').click();
    } else if (e.key.toLowerCase() === 'p') {
      $('#btn-pause').click();
    } else if (e.key.toLowerCase() === 'f') {
      $('#btn-fullscreen').click();
    }
  });

  // Preset Gallery Rendering + Batch JSON Export
  let activeFilter = 'all';
  let searchQuery = '';
  let renderToken = 0;
  let currentFilteredList = [];

  function getAllPresets() { return [...loadCustomPresets(), ...presets]; }

  function renderPresets() {
    const all = getAllPresets();
    const q = searchQuery.trim().toLowerCase();
    const list = all.filter(p => {
      if (activeFilter === 'custom' && !p.tags?.includes('custom')) return false;
      if (activeFilter !== 'all' && activeFilter !== 'custom' && !p.tags?.includes(activeFilter)) return false;
      if (q && !`${p.name} ${p.source} ${(p.tags || []).join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
    currentFilteredList = list;

    $('#shown-count').textContent = list.length;
    $('#preset-count-badge').textContent = `${all.length} Presets`;

    const grid = $('#preset-grid');
    if (list.length === 0) {
      grid.innerHTML = `<div class="neu-well" style="grid-column:1/-1;text-align:center;padding:32px">No presets match "${searchQuery}". Try another filter or save your own!</div>`;
      return;
    }

    grid.innerHTML = list.map((p, idx) => `
      <article class="preset-card ${p.id === state.selectedId ? 'selected' : ''}" data-pid="${p.id}">
        <div class="preset-thumb" data-use="${idx}" title="Load ${p.name} in maker">
          <img alt="${p.name} preview" loading="lazy" style="background:linear-gradient(135deg,${p.colors.join(',')})">
        </div>
        <div class="preset-title-row">
          <div>
            <b>${p.name}</b>
            <span class="preset-src">${p.source || 'Wonder Curated'}</span>
          </div>
          <span class="dots-mini">${p.colors.map(c => `<i style="background:${c}"></i>`).join('')}</span>
        </div>
        <div class="preset-actions">
          <button class="neu-btn sm primary" data-use="${idx}">Use</button>
          <button class="neu-btn sm" data-pdl="png" data-idx="${idx}">PNG</button>
          <button class="neu-btn sm" data-pdl="json" data-idx="${idx}">JSON</button>
        </div>
      </article>
    `).join('');

    const token = ++renderToken;
    const imgs = [...grid.querySelectorAll('.preset-thumb img')];
    const queue = [];
    let pumping = false;
    function pump() {
      if (token !== renderToken) return;
      pumping = false;
      const item = queue.shift();
      if (!item) return;
      const [img, idx] = item;
      if (!img.dataset.rendered) {
        img.dataset.rendered = '1';
        img.src = WonderEngine.snapDataURL(list[idx], 320, 200, 'image/jpeg', 4.2);
      }
      if (queue.length > 0) { pumping = true; setTimeout(pump, 16); }
    }
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        if (token !== renderToken) { io.disconnect(); return; }
        for (const en of entries) {
          if (en.isIntersecting) {
            io.unobserve(en.target);
            const idx = imgs.indexOf(en.target);
            if (idx >= 0) queue.push([en.target, idx]);
          }
        }
        if (queue.length && !pumping) { pumping = true; setTimeout(pump, 10); }
      }, { rootMargin: '250px' });
      imgs.forEach(im => io.observe(im));
    } else {
      imgs.forEach((im, idx) => queue.push([im, idx]));
      pumping = true; setTimeout(pump, 10);
    }

    grid.onclick = async e => {
      const useEl = e.target.closest('[data-use]');
      if (useEl) {
        const p = list[Number(useEl.dataset.use)];
        if (!p) return;
        state.name = p.name;
        state.stops = Array.isArray(p.stops) && p.stops.length >= 2 ? p.stops.map(s => ({ ...s })) : colorsToStops(p.colors);
        state.selectedStop = 0;
        state.params = { ...state.params, ...p.params };
        state.selectedId = p.id;
        renderStopDots();
        syncUI(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        toast(`Loaded "${p.name}"`);
        return;
      }
      const dlEl = e.target.closest('[data-pdl]');
      if (dlEl) {
        const p = list[Number(dlEl.dataset.idx)];
        const [w, h] = getExportDims();
        if (dlEl.dataset.pdl === 'json') {
          WonderExport.exportJSON(p, w, h);
          toast(`Downloaded ${p.name}.json`);
        } else {
          await WonderExport.exportPNG(p, w, h, 4.2);
          toast(`Downloaded ${p.name} (${w}×${h})`);
        }
      }
    };
  }

  $('#btn-batch-json').onclick = () => {
    if (!currentFilteredList.length) return toast('No presets in current filter');
    WonderExport.exportBatchJSON(slug, currentFilteredList);
    toast(`Exported ${currentFilteredList.length} presets as JSON pack`);
  };

  $$('[data-filter]').forEach(btn => {
    btn.onclick = () => {
      activeFilter = btn.dataset.filter;
      $$('[data-filter]').forEach(b => b.classList.toggle('active', b === btn));
      renderPresets();
    };
  });
  $('#preset-search').oninput = e => { searchQuery = e.target.value; renderPresets(); };

  // Style Switcher Modal
  const modal = $('#styles-modal');
  function renderModal(q = '') {
    const query = q.trim().toLowerCase();
    const items = catalog.filter(s => !query || `${s.name} ${s.category} ${s.slug}`.toLowerCase().includes(query));
    $('#modal-grid').innerHTML = items.map(s => `
      <a class="style-link-tile ${s.slug === slug ? 'current' : ''}" href="${s.slug}.html">
        <span class="tile-swatch" style="background:linear-gradient(135deg,${(s.previewColors || ['#4f46e5','#22d3ee']).join(',')})"></span>
        <span><b>${s.name}</b><small>${s.category} · ${s.presetCount} presets</small></span>
      </a>
    `).join('');
  }
  $('#open-styles').onclick = () => { renderModal(); modal.hidden = false; $('#modal-search').focus(); };
  $('#close-modal').onclick = () => { modal.hidden = true; };
  modal.onclick = e => { if (e.target === modal) modal.hidden = true; };
  $('#modal-search').oninput = e => renderModal(e.target.value);

  if (presets.length === 0 && location.protocol.startsWith('http')) {
    fetch(`../preset/${slug}.json`).then(r => r.ok ? r.json() : null).then(data => {
      if (Array.isArray(data) && data.length > 0) { presets = data; renderPresets(); }
    }).catch(() => {});
  }

  renderStopDots();
  syncUI(true);
  renderPresets();
})();
