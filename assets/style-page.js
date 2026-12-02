/* Wonder Backgrounds — Interactive Style Page Controller */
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

  // Merge user-saved custom presets from localStorage
  const CUSTOM_KEY = `wb_custom_${slug}`;
  function loadCustomPresets() {
    try { return JSON.parse(localStorage.getItem(CUSTOM_KEY) || '[]'); } catch { return []; }
  }
  function saveCustomPreset(item) {
    const cur = loadCustomPresets();
    cur.unshift(item);
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(cur.slice(0, 30)));
  }

  // Theme init
  const savedTheme = localStorage.getItem('theme') || 'light';
  document.documentElement.dataset.theme = savedTheme;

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
    params: { exposure: 1.0, vignette: 0.18, ...firstPreset.params },
    size: '1920x1080',
    customW: 1600,
    customH: 900,
    selectedId: firstPreset.id
  };

  // Parse hash preset if present
  try {
    if (location.hash.length > 1) {
      const h = new URLSearchParams(location.hash.slice(1));
      if (h.get('c')) {
        const cols = h.get('c').split(',').map(x => '#' + x.replace('#', ''));
        if (cols.length === 4) state.colors = cols;
      }
      if (h.get('s')) state.params.seed = Number(h.get('s'));
      if (h.get('p')) {
        const found = presets.find(x => x.id === h.get('p'));
        if (found) {
          state.name = found.name;
          state.colors = [...found.colors];
          state.params = { ...found.params };
          state.selectedId = found.id;
        }
      }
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

  <main class="wrap">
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
        <button class="neu-btn" id="btn-shuffle">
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
        <div class="stage-well">
          <div class="canvas-frame" id="canvas-frame" style="--ar:16/9">
            <canvas id="stage-canvas"></canvas>
            <div class="stage-mockup" id="stage-mockup" hidden>
              <h3>${styleMeta.name} UI Preview</h3>
              <p>Live glassmorphic surface readability check over your animated background.</p>
              <span>Explore Collection →</span>
            </div>
            <div class="stage-overlay">
              <span class="stage-chip" id="stage-label">${state.name}</span>
              <div style="display:flex;gap:8px;align-items:center">
                <span class="stage-chip" id="res-label">1920 × 1080</span>
                <button class="stage-chip" id="btn-mockup" style="cursor:pointer">UI Preview</button>
                <button class="stage-chip" id="btn-pause" style="cursor:pointer">Pause</button>
              </div>
            </div>
          </div>
        </div>

        <div class="export-box">
          <div class="section-lbl">Export Size &amp; Format <span id="size-summary">1920 × 1080</span></div>
          <div class="size-row">
            <select class="neu-select" id="size-select" aria-label="Export dimensions">
              ${SIZES.map(([val, lbl]) => `<option value="${val}" ${val === state.size ? 'selected' : ''}>${lbl}</option>`).join('')}
            </select>
            <div id="custom-size-row" hidden style="display:flex;gap:8px;align-items:center">
              <input class="neu-input neu-num" type="number" id="cust-w" value="1600" min="64" max="4096" aria-label="Custom width">
              <span>×</span>
              <input class="neu-input neu-num" type="number" id="cust-h" value="900" min="64" max="4096" aria-label="Custom height">
            </div>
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
            Colors (Dark → Highlight)
            <button class="neu-btn sm" id="btn-rev-colors">Reverse</button>
          </div>
          <div class="color-slots" id="color-slots">
            ${state.colors.map((c, i) => `
              <div class="color-pill">
                <span class="color-swatch" style="background:${c}" data-sw="${i}">
                  <input type="color" value="${c}" data-ci="${i}" aria-label="Color ${i + 1}">
                </span>
                <input class="color-hex" type="text" maxlength="7" value="${c.toUpperCase()}" data-hi="${i}" aria-label="Hex color ${i + 1}">
              </div>
            `).join('')}
          </div>
        </div>

        ${EXTRA_MODES[slug] ? `
        <div class="ctrl-group">
          <div class="section-lbl">${EXTRA_MODES[slug].label}</div>
          <select class="neu-select" id="extra-mode" style="width:100%">
            ${EXTRA_MODES[slug].options.map(([val, lbl]) => `<option value="${val}" ${(state.params.mode || '') === val ? 'selected' : ''}>${lbl}</option>`).join('')}
          </select>
        </div>` : ''}

        <div class="ctrl-group">
          <div class="section-lbl">Shader &amp; Motion Controls <button class="neu-btn sm" id="btn-reset">Reset</button></div>
          <div class="slider-grid">
            <div class="slider-item">
              <label for="sl-seed">Seed <b id="val-seed">${state.params.seed}</b></label>
              <input class="neu-range" type="range" id="sl-seed" min="0" max="999" step="1" value="${state.params.seed}">
            </div>
            <div class="slider-item">
              <label for="sl-speed">Speed <b id="val-speed">${state.params.speed}</b></label>
              <input class="neu-range" type="range" id="sl-speed" min="0" max="3" step="0.05" value="${state.params.speed}">
            </div>
            <div class="slider-item">
              <label for="sl-scale">Scale <b id="val-scale">${state.params.scale}</b></label>
              <input class="neu-range" type="range" id="sl-scale" min="0.3" max="2.6" step="0.05" value="${state.params.scale}">
            </div>
            <div class="slider-item">
              <label for="sl-intensity">Glow / Intensity <b id="val-intensity">${state.params.intensity}</b></label>
              <input class="neu-range" type="range" id="sl-intensity" min="0.3" max="2.0" step="0.05" value="${state.params.intensity}">
            </div>
            <div class="slider-item">
              <label for="sl-warp">Warp / Distortion <b id="val-warp">${state.params.warp}</b></label>
              <input class="neu-range" type="range" id="sl-warp" min="0" max="2.0" step="0.05" value="${state.params.warp}">
            </div>
            <div class="slider-item">
              <label for="sl-grain">Film Grain <b id="val-grain">${state.params.grain}</b></label>
              <input class="neu-range" type="range" id="sl-grain" min="0" max="0.6" step="0.02" value="${state.params.grain}">
            </div>
            <div class="slider-item">
              <label for="sl-angle">Angle <b id="val-angle">${state.params.angle}°</b></label>
              <input class="neu-range" type="range" id="sl-angle" min="0" max="360" step="1" value="${state.params.angle}">
            </div>
            <div class="slider-item">
              <label for="sl-density">Detail / Density <b id="val-density">${state.params.density}</b></label>
              <input class="neu-range" type="range" id="sl-density" min="0.4" max="2.4" step="0.05" value="${state.params.density}">
            </div>
            <div class="slider-item">
              <label for="sl-exposure">Exposure <b id="val-exposure">${state.params.exposure}</b></label>
              <input class="neu-range" type="range" id="sl-exposure" min="0.5" max="1.6" step="0.05" value="${state.params.exposure}">
            </div>
            <div class="slider-item">
              <label for="sl-vignette">Vignette <b id="val-vignette">${state.params.vignette}</b></label>
              <input class="neu-range" type="range" id="sl-vignette" min="0" max="0.9" step="0.05" value="${state.params.vignette}">
            </div>
          </div>
        </div>

        <div class="ctrl-group">
          <div class="section-lbl">
            Live Preset JSON &amp; Embed
            <span style="display:flex;gap:8px">
              <button class="neu-btn sm" id="btn-copy-json">Copy JSON</button>
              <button class="neu-btn sm" id="btn-copy-link">Copy Link</button>
            </span>
          </div>
          <pre class="code-well" id="json-preview"></pre>
        </div>
      </aside>
    </section>

    <section class="presets-sec" aria-label="Presets Library">
      <div class="presets-head">
        <div>
          <h2>${styleMeta.name} Presets (<span id="shown-count">${presets.length}</span>)</h2>
          <p style="font-size:13.5px;color:var(--muted)">Curated signature looks + open-source GitHub palettes from uiGradients, WebGradients, Chromotome &amp; Nice Color Palettes.</p>
        </div>
        <div class="filter-bar">
          <input class="neu-input search-input" type="search" id="preset-search" placeholder="Search presets or GitHub source...">
          <button class="neu-btn sm active" data-filter="all">All</button>
          <button class="neu-btn sm" data-filter="signature">Signature</button>
          <button class="neu-btn sm" data-filter="dark">Dark</button>
          <button class="neu-btn sm" data-filter="bright">Bright</button>
          <button class="neu-btn sm" data-filter="vibrant">Vibrant</button>
          <button class="neu-btn sm" data-filter="custom">My Saved</button>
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

  // Mount live canvas renderer
  const stageCanvas = $('#stage-canvas');
  const live = WonderEngine.mount(stageCanvas, () => state);

  function syncUI() {
    const [w, h] = getExportDims();
    $('#canvas-frame').style.setProperty('--ar', `${w}/${h}`);
    $('#res-label').textContent = `${w} × ${h}`;
    $('#size-summary').textContent = `${w} × ${h}`;
    $('#stage-label').textContent = state.name;

    state.colors.forEach((c, i) => {
      const sw = $(`[data-sw="${i}"]`);
      const ci = $(`[data-ci="${i}"]`);
      const hi = $(`[data-hi="${i}"]`);
      if (sw) sw.style.background = c;
      if (ci) ci.value = c;
      if (hi && document.activeElement !== hi) hi.value = c.toUpperCase();
    });

    ['seed', 'speed', 'scale', 'intensity', 'warp', 'grain', 'angle', 'density', 'exposure', 'vignette'].forEach(k => {
      const sl = $(`#sl-${k}`);
      const vl = $(`#val-${k}`);
      if (sl) sl.value = state.params[k];
      if (vl) vl.textContent = k === 'angle' ? `${state.params[k]}°` : state.params[k];
    });
    if ($('#extra-mode') && state.params.mode) $('#extra-mode').value = state.params.mode;

    $('#json-preview').textContent = JSON.stringify({
      name: state.name,
      style: state.style,
      size: { width: w, height: h },
      colors: state.colors,
      params: state.params
    }, null, 2);

    $$('.preset-card').forEach(card => {
      card.classList.toggle('selected', card.dataset.pid === state.selectedId);
    });
  }

  // Theme switch
  $('#theme-btn').onclick = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('theme', next);
  };

  // Pause/Play & UI Mockup Preview
  $('#btn-pause').onclick = () => {
    const next = !live.isPaused();
    live.setPaused(next);
    $('#btn-pause').textContent = next ? 'Play' : 'Pause';
  };
  $('#btn-mockup').onclick = () => {
    const m = $('#stage-mockup');
    m.hidden = !m.hidden;
    $('#btn-mockup').textContent = m.hidden ? 'UI Preview' : 'Hide UI';
  };

  // Size controls
  $('#size-select').onchange = e => {
    state.size = e.target.value;
    $('#custom-size-row').hidden = state.size !== 'custom';
    syncUI();
  };
  $('#cust-w').oninput = e => { state.customW = e.target.value; syncUI(); };
  $('#cust-h').oninput = e => { state.customH = e.target.value; syncUI(); };

  // Color controls
  $$('[data-ci]').forEach(inp => {
    inp.oninput = e => {
      const i = Number(e.target.dataset.ci);
      state.colors[i] = e.target.value.toLowerCase();
      state.name = `${styleMeta.name} Custom`;
      state.selectedId = '';
      syncUI();
    };
  });
  $$('[data-hi]').forEach(inp => {
    inp.oninput = e => {
      let v = e.target.value.trim();
      if (/^[0-9a-fA-F]{6}$/.test(v)) v = '#' + v;
      if (!/^#[0-9a-fA-F]{6}$/.test(v)) return;
      const i = Number(e.target.dataset.hi);
      state.colors[i] = v.toLowerCase();
      state.name = `${styleMeta.name} Custom`;
      state.selectedId = '';
      syncUI();
    };
  });
  $('#btn-rev-colors').onclick = () => {
    state.colors.reverse();
    syncUI();
    toast('Reversed color order');
  };

  // Parameter sliders
  ['seed', 'speed', 'scale', 'intensity', 'warp', 'grain', 'angle', 'density', 'exposure', 'vignette'].forEach(k => {
    $(`#sl-${k}`).oninput = e => {
      state.params[k] = Number(e.target.value);
      syncUI();
    };
  });
  if ($('#extra-mode')) {
    $('#extra-mode').onchange = e => {
      state.params.mode = e.target.value;
      syncUI();
    };
  }

  // Randomize & Reset
  function hslHex(h, s, l) {
    h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
    const a = s * Math.min(l, 1 - l);
    const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min((n + h / 30) % 12 - 3, 9 - (n + h / 30) % 12, 1)))).toString(16).padStart(2, '0');
    return '#' + f(0) + f(8) + f(4);
  }
  $('#btn-shuffle').onclick = () => {
    const h = Math.random() * 360;
    const step = (Math.random() < 0.5 ? 1 : -1) * (24 + Math.random() * 48);
    state.colors = [
      hslHex(h, 68, 9),
      hslHex(h + step, 74, 30),
      hslHex(h + step * 1.9, 80, 56),
      hslHex(h + step * 2.6, 75, 86)
    ];
    state.params.seed = Math.floor(Math.random() * 950) + 1;
    state.params.angle = Math.floor(Math.random() * 360);
    state.name = `${styleMeta.name} Remix #${state.params.seed}`;
    state.selectedId = '';
    syncUI();
    toast('Randomized palette & seed');
  };

  $('#btn-reset').onclick = () => {
    state.name = firstPreset.name;
    state.colors = [...firstPreset.colors];
    state.params = { exposure: 1.0, vignette: 0.18, ...firstPreset.params };
    state.selectedId = firstPreset.id;
    syncUI();
    toast('Reset to signature preset');
  };

  // Import & Save JSON
  $('#btn-import').onclick = () => $('#import-file').click();
  $('#import-file').onchange = async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (Array.isArray(data.colors) && data.colors.length >= 4) {
        state.colors = data.colors.slice(0, 4);
      }
      if (data.params) state.params = { ...state.params, ...data.params };
      if (data.name) state.name = data.name;
      if (data.size && data.size.width && data.size.height) {
        const key = `${data.size.width}x${data.size.height}`;
        const opt = SIZES.find(s => s[0] === key);
        if (opt) { state.size = key; $('#size-select').value = key; $('#custom-size-row').hidden = true; }
        else { state.size = 'custom'; state.customW = data.size.width; state.customH = data.size.height; $('#size-select').value = 'custom'; $('#cust-w').value = data.size.width; $('#cust-h').value = data.size.height; $('#custom-size-row').hidden = false; }
      }
      state.selectedId = '';
      syncUI();
      toast('Imported JSON preset');
    } catch {
      toast('Invalid JSON preset file');
    }
    e.target.value = '';
  };

  $('#btn-save-preset').onclick = () => {
    const item = {
      id: `${slug}-custom-${Date.now()}`,
      name: state.name.includes('Custom') ? `${styleMeta.name} Saved ${loadCustomPresets().length + 1}` : `${state.name} (Saved)`,
      style: slug,
      colors: [...state.colors],
      source: 'My Saved Preset',
      tags: ['custom'],
      params: { ...state.params }
    };
    saveCustomPreset(item);
    state.selectedId = item.id;
    renderPresets();
    toast('Saved to My Presets');
  };

  // Copy JSON & Share Link
  $('#btn-copy-json').onclick = () => {
    navigator.clipboard.writeText($('#json-preview').textContent).then(() => toast('Preset JSON copied'));
  };
  $('#btn-copy-link').onclick = () => {
    const q = new URLSearchParams({
      c: state.colors.map(c => c.slice(1)).join(','),
      s: state.params.seed,
      ...(state.selectedId ? { p: state.selectedId } : {})
    });
    const url = `${location.origin}${location.pathname}#${q.toString()}`;
    history.replaceState(0, '', `#${q.toString()}`);
    navigator.clipboard.writeText(url).then(() => toast('Preset link copied'));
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
          progText.textContent = 'Encoding animated GIF frames... 0%';
          await WonderExport.exportGIF(state, w, h, pct => {
            progFill.style.width = `${pct}%`;
            progText.textContent = `Encoding animated GIF... ${pct}%`;
          }, t);
          toast('Downloaded animated GIF');
        } else if (fmt === 'mp4') {
          progText.textContent = 'Recording 4s MP4 loop... 0%';
          const res = await WonderExport.exportMP4(state, w, h, pct => {
            progFill.style.width = `${pct}%`;
            progText.textContent = `Recording 4s video... ${pct}%`;
          }, t);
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

  // Preset Gallery Rendering + Lazy Thumbnail Snapshots
  let activeFilter = 'all';
  let searchQuery = '';
  let renderToken = 0;

  function getAllPresets() {
    const custom = loadCustomPresets();
    return [...custom, ...presets];
  }

  function renderPresets() {
    const all = getAllPresets();
    const q = searchQuery.trim().toLowerCase();
    const list = all.filter(p => {
      if (activeFilter === 'custom' && !p.tags?.includes('custom')) return false;
      if (activeFilter !== 'all' && activeFilter !== 'custom' && !p.tags?.includes(activeFilter)) return false;
      if (q && !`${p.name} ${p.source} ${(p.tags || []).join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });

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

    // Render visible preset thumbnails lazily via IntersectionObserver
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
      if (queue.length > 0) {
        pumping = true;
        setTimeout(pump, 16);
      }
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
        state.colors = [...p.colors];
        state.params = { ...state.params, ...p.params };
        state.selectedId = p.id;
        syncUI();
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

  // Filter & Search
  $$('[data-filter]').forEach(btn => {
    btn.onclick = () => {
      activeFilter = btn.dataset.filter;
      $$('[data-filter]').forEach(b => b.classList.toggle('active', b === btn));
      renderPresets();
    };
  });
  $('#preset-search').oninput = e => {
    searchQuery = e.target.value;
    renderPresets();
  };

  // Style Switcher Modal
  const modal = $('#styles-modal');
  function renderModal(q = '') {
    const query = q.trim().toLowerCase();
    const items = catalog.filter(s => !query || `${s.name} ${s.category} ${s.slug}`.toLowerCase().includes(query));
    $('#modal-grid').innerHTML = items.map(s => `
      <a class="style-link-tile ${s.slug === slug ? 'current' : ''}" href="${s.slug}.html">
        <span class="tile-swatch" style="background:linear-gradient(135deg,${(s.previewColors || ['#4f46e5','#22d3ee']).join(',')})"></span>
        <span>
          <b>${s.name}</b>
          <small>${s.category} · ${s.presetCount} presets</small>
        </span>
      </a>
    `).join('');
  }
  $('#open-styles').onclick = () => {
    renderModal();
    modal.hidden = false;
    $('#modal-search').focus();
  };
  $('#close-modal').onclick = () => { modal.hidden = true; };
  modal.onclick = e => { if (e.target === modal) modal.hidden = true; };
  $('#modal-search').oninput = e => renderModal(e.target.value);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) modal.hidden = true; });

  // Also fetch preset/<slug>.json over HTTP only if needed (avoids file:// CORS warning)
  if (presets.length === 0 && location.protocol.startsWith('http')) {
    fetch(`../preset/${slug}.json`).then(r => r.ok ? r.json() : null).then(data => {
      if (Array.isArray(data) && data.length > 0) {
        presets = data;
        renderPresets();
      }
    }).catch(() => {});
  }

  syncUI();
  renderPresets();
})();
