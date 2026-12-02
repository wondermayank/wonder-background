/* Wonder Backgrounds — Custom Neumorphic Studio Controller for the 15 Root Background Generators (Zero Native Browser UI) */
(() => {
  const slug = document.documentElement.dataset.style;
  if (!slug) return;

  const specialList = window.WONDER_SPECIAL_15 || [];
  const styleMeta = specialList.find(s => s.slug === slug) || {
    slug, name: slug, category: 'Studio', engine: 'webgl', paramLabel: 'Detail',
    description: 'Bespoke interactive background studio.', modes: [], defaults: { scale: 1, intensity: 1.15, warp: 0.9, grain: 0.1, speed: 0.85, angle: 30, detail: 1.1 }
  };
  let presets = (window.WONDER_PRESETS && window.WONDER_PRESETS[slug]) ? [...window.WONDER_PRESETS[slug]] : [];

  const CUSTOM_KEY = `wb_custom_${slug}`;
  const loadCustom = () => { try { return JSON.parse(localStorage.getItem(CUSTOM_KEY) || '[]'); } catch { return []; } };
  const saveCustom = item => { const c = loadCustom(); c.unshift(item); localStorage.setItem(CUSTOM_KEY, JSON.stringify(c.slice(0, 20))); };

  document.documentElement.dataset.theme = localStorage.getItem('theme') || 'light';

  const SIZES = [
    ['1920x1080', 'Full HD · 1920 × 1080'],
    ['3840x2160', '4K UHD · 3840 × 2160'],
    ['1080x1080', 'Square · 1080 × 1080'],
    ['1080x1920', 'Story · 1080 × 1920'],
    ['1170x2532', 'iPhone · 1170 × 2532'],
    ['1080x2400', 'Android · 1080 × 2400'],
    ['1200x630', 'Social OG · 1200 × 630'],
    ['800x600', 'Classic · 800 × 600'],
    ['custom', 'Custom Width × Height']
  ];

  function colorsToStops(cols) {
    const c = (cols && cols.length >= 2) ? cols.slice(0, 8) : ['#0a0618', '#5b21b6', '#e0476a', '#ffd29c'];
    return c.map((color, i) => ({ color, pos: Math.round((i / (c.length - 1)) * 100) }));
  }

  const first = presets[0] || { id: `${slug}-01`, name: `${styleMeta.name} 1`, colors: ['#080226','#680c8c','#e8364f','#ffffc8'], params: { seed: 14, ...styleMeta.defaults } };
  const state = {
    style: slug,
    name: first.name,
    colors: [...first.colors],
    stops: Array.isArray(first.stops) ? first.stops.map(s => ({ ...s })) : colorsToStops(first.colors),
    selectedStop: 0,
    params: {
      blend: 'oklab', exposure: 1.05, vignette: 0.2, bias: 0, sharpness: 1.0,
      cx: 50, cy: 50, dither: true, seamlessLoop: true, duration: 4, fps: 30,
      aberration: 0.22, halation: 0.3, substrate: 'none', topPass: 'none', tileable: false, reactiveEmbed: true,
      ...first.params
    },
    size: '1920x1080',
    customW: 1600,
    customH: 900,
    selectedId: first.id,
    handlesMode: 'hover',
    stageMode: 'editor',
    mockupType: 'phone',
    codeTab: 'svg'
  };

  function getExportDims() {
    if (state.size === 'custom') {
      return [Math.max(64, Math.min(4096, Math.round(Number(state.customW) || 1600))), Math.max(64, Math.min(4096, Math.round(Number(state.customH) || 900)))];
    }
    return state.size.split('x').map(Number);
  }

  // Undo / Redo History
  const hist = []; let hIdx = -1, lastPush = 0;
  function pushHist(force = false) {
    const snap = JSON.stringify({ name: state.name, stops: state.stops, params: state.params, selectedId: state.selectedId });
    if (hIdx >= 0 && hist[hIdx] === snap) return;
    const now = Date.now();
    if (!force && now - lastPush < 350 && hIdx >= 0) { hist[hIdx] = snap; return; }
    lastPush = now;
    hist.splice(hIdx + 1); hist.push(snap);
    if (hist.length > 40) hist.shift();
    hIdx = hist.length - 1;
    updateUndoBtns();
  }
  function applySnap(str) {
    const s = JSON.parse(str);
    state.name = s.name; state.stops = s.stops.map(x => ({ ...x })); state.colors = state.stops.map(x => x.color);
    state.params = { ...s.params }; state.selectedId = s.selectedId;
    state.selectedStop = Math.min(state.selectedStop, state.stops.length - 1);
    renderStopDots(); syncUI(false); updateUndoBtns();
  }
  function undo() { if (hIdx > 0) { hIdx--; applySnap(hist[hIdx]); toast('Undid change'); } }
  function redo() { if (hIdx < hist.length - 1) { hIdx++; applySnap(hist[hIdx]); toast('Redid change'); } }

  const root = document.getElementById('app');
  root.innerHTML = `
  <header class="neu-header">
    <div class="wrap">
      <a class="brand" href="index.html">
        <span class="brand-mark"><svg viewBox="0 0 24 24"><path d="M3 15c3-6 6-6 9 0s6 6 9 0"/></svg></span>
        <span class="brand-txt"><b>Wonder<em>Backgrounds</em></b><small>background.wondermayank.in/${slug}.html</small></span>
      </a>
      <nav class="nav-row">
        <button class="neu-btn" id="open-15">
          <svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>
          15 Special Studios
        </button>
        <a class="neu-btn" href="index.html">All 69 Styles</a>
        <a class="neu-btn" href="gallery.html">Gallery</a>
        <a class="neu-btn" href="gradient-maker.html">Gradient Maker</a>
        <button class="neu-btn icon" id="theme-btn" aria-label="Toggle theme" title="Toggle Light/Dark Theme">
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
          <span class="neu-badge">Custom Neumorphic Studio</span>
          <span class="neu-badge" id="preset-count-badge">${presets.length} Presets</span>
        </div>
        <h1>${styleMeta.name}</h1>
        <p>${styleMeta.description}</p>
      </div>
      <div class="nav-row">
        <button class="neu-btn icon" id="btn-undo" title="Undo (Ctrl+Z)" disabled><svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg></button>
        <button class="neu-btn icon" id="btn-redo" title="Redo (Ctrl+Y)" disabled><svg viewBox="0 0 24 24"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg></button>
        <button class="neu-btn" id="btn-shuffle">Randomize</button>
        <button class="neu-btn" id="btn-import">Import JSON</button>
        <input type="file" id="import-file" accept=".json,application/json" hidden>
        <button class="neu-btn primary" id="btn-save-preset">Save Preset</button>
      </div>
    </section>

    <section class="studio-grid">
      <div class="neu-card">
        <div class="stage-top-bar">
          <div class="seg-pills">
            <button class="neu-btn active" data-smode="editor">Editor</button>
            <button class="neu-btn" data-smode="visualize">Visualize</button>
          </div>
          <div class="seg-pills" id="vis-device-pills" hidden>
            <button class="neu-btn active" data-dev="phone">iPhone</button>
            <button class="neu-btn" data-dev="desktop">macOS</button>
            <button class="neu-btn" data-dev="saas">SaaS Hero</button>
            <button class="neu-btn" data-dev="card">App Card</button>
          </div>
          <div class="seg-pills">
            <button class="neu-btn active" data-hmode="hover">Handles: Hover</button>
            <button class="neu-btn" data-hmode="always">Always</button>
            <button class="neu-btn" data-hmode="off">Off</button>
          </div>
        </div>

        <div class="stage-well">
          <div class="canvas-frame handles-hover" id="canvas-frame" style="--ar:16/9">
            <canvas id="stage-canvas"></canvas>
            <div class="canvas-handles">
              <div class="handle-line" id="handle-line"></div>
              <button class="handle-knob" id="handle-center" aria-label="Drag focal center"></button>
              <button class="handle-knob angle" id="handle-angle" aria-label="Drag angle direction"></button>
            </div>
            <div class="vis-layer" id="vis-layer" hidden></div>
            <div class="stage-overlay">
              <span class="stage-chip" id="stage-label">${state.name}</span>
              <div style="display:flex;gap:6px;align-items:center">
                <span class="stage-chip" id="res-label">1920 × 1080</span>
                <button class="stage-chip" id="btn-fullscreen" style="cursor:pointer">Fullscreen</button>
                <button class="stage-chip" id="btn-pause" style="cursor:pointer">Pause</button>
              </div>
            </div>
          </div>
        </div>

        <div class="wcag-row" id="wcag-row"></div>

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

      <aside class="neu-card ctrl-panel">
        <div class="ctrl-group">
          <div class="section-lbl">
            Custom Neumorphic Colour Stops (2–8)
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
              <button class="neu-btn sm" id="btn-add-stop">+ Stop</button>
              <button class="neu-btn sm" id="btn-rm-stop">− Stop</button>
            </div>
          </div>

          <div class="section-lbl" style="margin-top:12px;margin-bottom:8px">Gradient Map Blend</div>
          <div class="blend-pills">
            ${[['oklab','OKLab'],['oklch','OKLCH'],['linear','Linear'],['srgb','sRGB']].map(([k, lbl]) => `
              <button class="neu-btn sm ${(state.params.blend || 'oklab') === k ? 'active' : ''}" data-blend="${k}">${lbl}</button>
            `).join('')}
          </div>

          <div class="slider-grid" style="margin-top:14px">
            <div id="sl-host-bias"></div>
            <div id="sl-host-sharpness"></div>
          </div>
        </div>

        ${styleMeta.modes?.length ? `
        <div class="ctrl-group">
          <div class="section-lbl">${styleMeta.name} Mode</div>
          <div id="dd-mode"></div>
        </div>` : ''}

        <div class="ctrl-group">
          <div class="section-lbl">${styleMeta.name} Parameters <button class="neu-btn sm" id="btn-reset">Reset</button></div>
          <div class="slider-grid">
            <div id="sl-host-seed"></div>
            <div id="sl-host-speed"></div>
            <div id="sl-host-scale"></div>
            <div id="sl-host-intensity"></div>
            <div id="sl-host-warp"></div>
            <div id="sl-host-grain"></div>
            <div id="sl-host-angle"></div>
            <div id="sl-host-detail"></div>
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
            Download &amp; Copy Code
            <span style="display:flex;gap:6px">
              <button class="neu-btn sm" id="btn-copy-code">Copy Code</button>
              <button class="neu-btn sm" id="btn-copy-link">Copy Link</button>
            </span>
          </div>
          <div id="tgl-reactive-host" style="margin-bottom:10px"></div>
          <div class="code-tabs">
            <button class="neu-btn sm active" data-ctab="svg">SVG Code</button>
            <button class="neu-btn sm" data-ctab="json">JSON</button>
            <button class="neu-btn sm" data-ctab="css">CSS</button>
            <button class="neu-btn sm" data-ctab="embed">HTML Embed</button>
            <button class="neu-btn sm" data-ctab="react">React</button>
          </div>
          <pre class="code-well" id="code-preview"></pre>
        </div>
      </aside>
    </section>

    <section class="presets-sec">
      <div class="presets-head">
        <div>
          <h2>${styleMeta.name} — <span id="shown-count">${presets.length}</span> Presets</h2>
          <p style="font-size:13.5px;color:var(--muted)">Curated &amp; GitHub-sourced palettes. Click any card to edit, or download SVG / PNG / JSON directly.</p>
        </div>
        <div class="filter-bar">
          <input class="neu-input search-input" type="search" id="preset-search" placeholder="Search 15 presets...">
          <button class="neu-btn sm active" data-filter="all">All</button>
          <button class="neu-btn sm" data-filter="signature">Signature</button>
          <button class="neu-btn sm" data-filter="github">GitHub</button>
          <button class="neu-btn sm" data-filter="custom">My Saved</button>
          <button class="neu-btn sm primary" id="btn-batch-json">Batch JSON</button>
        </div>
      </div>
      <div class="preset-grid" id="preset-grid"></div>
    </section>

    <section class="neu-card" style="margin-bottom:40px">
      <div class="section-lbl" style="margin-bottom:14px">Explore All 15 Special Background Studios</div>
      <div class="style-links-grid">
        ${specialList.map(s => `
          <a class="style-link-tile ${s.slug === slug ? 'current' : ''}" href="${s.slug}.html">
            <span class="tile-swatch" style="background:linear-gradient(135deg,${s.previewColors.join(',')})"></span>
            <span><b>${s.name}</b><small>${s.category} · ${s.presetCount} presets</small></span>
          </a>
        `).join('')}
      </div>
    </section>
  </main>

  <footer class="neu-footer">
    <div class="wrap">
      <span>Wonder Backgrounds · <a href="https://background.wondermayank.in/${slug}.html">background.wondermayank.in/${slug}.html</a></span>
      <span style="display:flex;gap:14px">
        <a href="index.html">All 69 Styles</a>
        <a href="gallery.html">Gallery</a>
        <a href="gradient-maker.html">Gradient Maker</a>
      </span>
    </div>
  </footer>

  <div class="neu-modal" id="modal-15" hidden role="dialog" aria-modal="true" aria-label="15 Special Studios">
    <div class="neu-modal-card">
      <div class="modal-head">
        <h3>15 Special Background Studios</h3>
        <button class="neu-btn icon" id="close-15" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>
      <div class="style-links-grid">
        ${specialList.map(s => `
          <a class="style-link-tile ${s.slug === slug ? 'current' : ''}" href="${s.slug}.html">
            <span class="tile-swatch" style="background:linear-gradient(135deg,${s.previewColors.join(',')})"></span>
            <span><b>${s.name}</b><small>/${s.slug}.html</small></span>
          </a>
        `).join('')}
      </div>
    </div>
  </div>

  <div class="neu-toast" id="toast" role="status"></div>
  `;

  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

  let toastTimer = 0;
  function toast(msg) {
    const el = $('#toast'); el.textContent = msg; el.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 2400);
  }
  function updateUndoBtns() { $('#btn-undo').disabled = hIdx <= 0; $('#btn-redo').disabled = hIdx >= hist.length - 1; }

  // Custom Neumorphic Colour Picker + Custom Neumorphic Dropdowns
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
  }, 'Export size');
  const ddDur = NeuUI.createDropdown($('#dd-dur'), [['2','Loop: 2s'],['4','Loop: 4s'],['6','Loop: 6s'],['10','Loop: 10s']], '4', v => {
    state.params.duration = Number(v); syncUI(true);
  }, 'Loop duration');
  const ddFps = NeuUI.createDropdown($('#dd-fps'), [['24','24 FPS'],['30','30 FPS'],['60','60 FPS']], '30', v => {
    state.params.fps = Number(v); syncUI(true);
  }, 'Video FPS');
  const ddMode = styleMeta.modes?.length ? NeuUI.createDropdown($('#dd-mode'), styleMeta.modes, state.params.mode || styleMeta.modes[0][0], v => {
    state.params.mode = v; syncUI(true);
  }, `${styleMeta.name} mode`) : null;

  const tglSeamless = NeuUI.createToggle($('#tgl-seamless-host'), 'Seamless Loop', state.params.seamlessLoop !== false, v => {
    state.params.seamlessLoop = v; syncUI(true);
  });
  const tglDither = NeuUI.createToggle($('#tgl-dither-host'), 'Ordered Dither', state.params.dither !== false, v => {
    state.params.dither = v; syncUI(true);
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
    state.params.tileable = v; syncUI(true);
  });
  const tglReactive = NeuUI.createToggle($('#tgl-reactive-host'), 'Mouse Parallax Reactive Embed', state.params.reactiveEmbed !== false, v => {
    state.params.reactiveEmbed = v; syncUI(false);
  });

  const SLIDER_DEFS = [
    ['bias', 'Ramp Bias', -0.45, 0.45, 0.02, ''],
    ['sharpness', 'Sharpness', 0.4, 2.8, 0.05, ''],
    ['seed', 'Seed', 0, 999, 1, ''],
    ['speed', 'Speed', 0, 3, 0.05, ''],
    ['scale', 'Scale', 0.3, 2.5, 0.05, ''],
    ['intensity', 'Intensity', 0.3, 2.0, 0.05, ''],
    ['warp', 'Warp / Flow', 0, 2.0, 0.05, ''],
    ['grain', 'Grain', 0, 0.6, 0.02, ''],
    ['angle', 'Angle', 0, 360, 1, '°'],
    ['detail', styleMeta.paramLabel || 'Detail', 0.4, 2.2, 0.05, ''],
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
      onCommit: () => pushHist(true)
    });
  });

  function hexLum(hex) {
    const rgb = [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }
  const cr = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const grade = r => r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'Large' : 'Fail';

  function updateWCAG() {
    const lums = SpecialEngine.getStops(state).map(s => hexLum(s.color));
    const dk = hexLum('#12141c');
    const w = Math.min(...lums.map(l => cr(1, l))), d = Math.min(...lums.map(l => cr(dk, l)));
    const wg = grade(w), dg = grade(d);
    $('#wcag-row').innerHTML = `
      <span class="wcag-pill">White text ${w.toFixed(1)}:1 <span class="wcag-tag ${wg === 'Fail' ? 'fail' : ''}">${wg}</span></span>
      <span class="wcag-pill">Dark text ${d.toFixed(1)}:1 <span class="wcag-tag ${dg === 'Fail' ? 'fail' : ''}">${dg}</span></span>
      <span class="wcag-pill">Center ${Math.round(state.params.cx)}% × ${Math.round(state.params.cy)}%</span>
      ${w < 4.5 ? `<button type="button" class="neu-btn sm" data-autotune="white">Auto-Fix White Text</button>` : ''}
      ${d < 4.5 ? `<button type="button" class="neu-btn sm" data-autotune="dark">Auto-Fix Dark Text</button>` : ''}
    `;
  }
  $('#wcag-row').onclick = e => {
    const btn = e.target.closest('[data-autotune]');
    if (!btn) return;
    const targetDark = btn.dataset.autotune === 'white';
    state.stops.forEach(st => {
      const [h, s, curL] = NeuUI.hexToHsl(st.color);
      const l = targetDark ? Math.min(26, Math.max(5, curL * 0.48)) : Math.max(76, Math.min(96, curL + (94 - curL) * 0.65));
      st.color = NeuUI.hslToHex(h, Math.min(88, s), l);
    });
    renderStopDots();
    syncUI(true);
    toast(targetDark ? 'Tuned stops for crisp white text (AA+)' : 'Tuned stops for crisp dark text (AA+)');
  };

  function renderVis() {
    const layer = $('#vis-layer'); layer.hidden = state.stageMode !== 'visualize';
    if (layer.hidden) return;
    if (state.mockupType === 'phone') layer.innerHTML = `<div class="vis-phone"><div class="vis-notch"></div><div class="vis-time"><b>9:41</b><small>Wednesday, Dec 2</small></div><div class="vis-notif"><b>${styleMeta.name}</b><br>Live interactive backdrop</div></div>`;
    else if (state.mockupType === 'desktop') layer.innerHTML = `<div class="vis-desktop"><div class="vis-dots"><i></i><i></i><i></i></div><div style="text-align:center"><b>${styleMeta.name}</b><p style="font-size:11px;opacity:.8">macOS Wallpaper Preview</p></div><div class="vis-dock"><span></span><span></span><span></span><span></span><span></span></div></div>`;
    else if (state.mockupType === 'saas') layer.innerHTML = `<div class="vis-saas"><h3>Crafted with ${styleMeta.name}</h3><p>Procedural WebGL &amp; vector studio backgrounds.</p><div class="vis-saas-btns"><span>Get Started</span><span>Live Demo</span></div></div>`;
    else layer.innerHTML = `<div class="vis-appcard"><small style="opacity:.75;text-transform:uppercase">${styleMeta.category}</small><h3 style="margin:6px 0 4px">${state.name}</h3><p style="font-size:12px;opacity:.86">Neumorphic glass card readability preview.</p></div>`;
  }

  function buildCode(tab) {
    const [w, h] = getExportDims(), stops = SpecialEngine.getStops(state);
    const stopCss = stops.map(s => `${s.color} ${s.pos}%`).join(', ');
    if (tab === 'svg') return SpecialEngine.generateSVG(state, Math.min(w, 800), Math.min(h, 600), live.getTime()).slice(0, 1200) + (SpecialEngine.isCanvas2DStyle(slug) ? '' : '\n<!-- Full-res SVG exported via SVG button -->');
    if (tab === 'css') return `:root {\n${stops.map((s, i) => `  --bg-c${i + 1}: ${s.color};`).join('\n')}\n  --bg-gradient: linear-gradient(${state.params.angle}deg, ${stopCss});\n}`;
    if (tab === 'embed') {
      const cfg = JSON.stringify({ style: slug, colors: stops.map(s => s.color), stops, params: state.params });
      const reactive = state.params.reactiveEmbed !== false
        ? `const st = ${cfg};\naddEventListener('pointermove', e => { st.params.cx = 44 + (e.clientX / innerWidth) * 12; st.params.cy = 44 + (e.clientY / innerHeight) * 12; }, { passive: true });\nSpecialEngine.mount(document.getElementById('bg'), () => st);`
        : `SpecialEngine.mount(document.getElementById('bg'), () => (${cfg}));`;
      return `<canvas id="bg" style="position:fixed;inset:0;width:100%;height:100%;z-index:-1"></canvas>\n<script src="assets/special-engines.js"><\/script>\n<script>${reactive}<\/script>`;
    }
    if (tab === 'react') {
      const cfg = JSON.stringify({ style: slug, stops, params: state.params });
      const reactiveHook = state.params.reactiveEmbed !== false
        ? `\n    const onMove = (e) => { st.params.cx = 44 + (e.clientX / window.innerWidth) * 12; st.params.cy = 44 + (e.clientY / window.innerHeight) * 12; };\n    window.addEventListener('pointermove', onMove, { passive: true });\n    return () => { window.removeEventListener('pointermove', onMove); c?.destroy(); };`
        : `\n    return () => c?.destroy();`;
      return `import { useEffect, useRef } from 'react';\nexport function Backdrop() {\n  const ref = useRef(null);\n  useEffect(() => {\n    const st = ${cfg};\n    const c = window.SpecialEngine?.mount(ref.current, () => st);${reactiveHook}\n  }, []);\n  return <canvas ref={ref} className="fixed inset-0 -z-10 h-full w-full" />;\n}`;
    }
    return JSON.stringify({ name: state.name, style: slug, size: { width: w, height: h }, colors: stops.map(s => s.color), stops, params: state.params }, null, 2);
  }

  function renderStopDots() {
    const bar = $('#stop-bar'); bar.innerHTML = '';
    const qRow = $('#stop-quick-row'); if (qRow) qRow.innerHTML = '';
    state.stops.forEach((st, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stop-dot';
      btn.setAttribute('aria-label', `Stop ${idx + 1}`);
      btn.onpointerdown = e => {
        e.stopPropagation(); state.selectedStop = idx; btn.setPointerCapture(e.pointerId);
        btn.onpointermove = mv => { const r = bar.getBoundingClientRect(); st.pos = Math.round(Math.max(0, Math.min(100, ((mv.clientX - r.left) / r.width) * 100))); syncUI(false); };
        btn.onpointerup = () => { btn.onpointermove = null; pushHist(true); };
        syncUI(false);
      };
      btn.ondblclick = e => {
        e.stopPropagation();
        state.selectedStop = idx;
        picker.open(btn, st.color, hex => { st.color = hex; syncUI(true); });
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
          picker.open(chip, st.color, hex => { st.color = hex; syncUI(true); });
        };
        qRow.appendChild(chip);
      }
    });
  }

  $('#stop-bar').onclick = e => {
    if (e.target !== e.currentTarget || state.stops.length >= 8) return;
    const r = e.currentTarget.getBoundingClientRect();
    const pos = Math.round(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)));
    const rgb = SpecialEngine.lerpStops(SpecialEngine.getStops(state), pos / 100, 0, 1);
    const color = '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('');
    state.stops.push({ color, pos }); state.selectedStop = state.stops.length - 1;
    renderStopDots(); syncUI(true);
  };

  function syncHandles() {
    const frame = $('#canvas-frame'), cx = Number(state.params.cx ?? 50), cy = Number(state.params.cy ?? 50);
    const rad = ((Number(state.params.angle ?? 30) - 90) * Math.PI) / 180;
    const ax = Math.max(4, Math.min(96, cx + Math.cos(rad) * 18));
    const ay = Math.max(4, Math.min(96, cy + Math.sin(rad) * 18 * (frame.clientWidth / Math.max(1, frame.clientHeight))));
    $('#handle-center').style.left = `${cx}%`; $('#handle-center').style.top = `${cy}%`;
    $('#handle-angle').style.left = `${ax}%`; $('#handle-angle').style.top = `${ay}%`;
    const x1 = (cx / 100) * frame.clientWidth, y1 = (cy / 100) * frame.clientHeight;
    const x2 = (ax / 100) * frame.clientWidth, y2 = (ay / 100) * frame.clientHeight;
    $('#handle-line').style.left = `${x1}px`; $('#handle-line').style.top = `${y1}px`;
    $('#handle-line').style.width = `${Math.hypot(x2 - x1, y2 - y1)}px`;
    $('#handle-line').style.transform = `rotate(${(Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI}deg)`;
  }

  const stageCanvas = $('#stage-canvas');
  const live = SpecialEngine.mount(stageCanvas, () => state);

  function syncUI(record = false) {
    state.colors = SpecialEngine.getStops(state).map(s => s.color);
    const [w, h] = getExportDims();
    $('#canvas-frame').style.setProperty('--ar', `${w}/${h}`);
    $('#res-label').textContent = `${w} × ${h}`; $('#size-summary').textContent = `${w} × ${h}`;
    $('#stage-label').textContent = state.name;

    const str = SpecialEngine.getStops(state).map(s => `${s.color} ${s.pos}%`).join(', ');
    $('#stop-bar').style.background = `linear-gradient(90deg, ${str})`;
    $$('.stop-dot').forEach((d, idx) => {
      const st = state.stops[idx]; if (!st) return;
      d.style.left = `${st.pos}%`; d.style.background = st.color; d.dataset.pos = `${st.pos}%`;
      d.classList.toggle('sel', idx === state.selectedStop);
    });
    $$('#stop-quick-row .stop-sw-chip').forEach((chip, idx) => {
      const st = state.stops[idx]; if (!st) return;
      chip.style.background = st.color;
      chip.title = `Stop ${idx + 1} (${st.pos}%) · Click to pick color`;
      chip.classList.toggle('sel', idx === state.selectedStop);
    });
    const cur = state.stops[state.selectedStop] || state.stops[0];
    $('#sel-sw-btn').style.background = cur.color;
    if (document.activeElement !== $('#sel-hi')) $('#sel-hi').value = cur.color.toUpperCase();
    $('#btn-add-stop').disabled = state.stops.length >= 8;
    $('#btn-rm-stop').disabled = state.stops.length <= 2;

    Object.entries(sliders).forEach(([k, sl]) => sl.setValue(state.params[k]));
    $$('[data-blend]').forEach(b => b.classList.toggle('active', b.dataset.blend === (state.params.blend || 'oklab')));
    if (ddMode && state.params.mode) ddMode.setValue(state.params.mode);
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
    $('#code-preview').textContent = buildCode(state.codeTab);
    updateWCAG(); syncHandles(); renderVis();
    $$('.preset-card').forEach(c => c.classList.toggle('selected', c.dataset.pid === state.selectedId));
    if (record) pushHist(false);
  }

  const frame = $('#canvas-frame');
  $('#handle-center').onpointerdown = e => {
    e.stopPropagation(); frame.classList.add('dragging'); const el = e.currentTarget; el.setPointerCapture(e.pointerId);
    el.onpointermove = mv => { const r = frame.getBoundingClientRect(); state.params.cx = Math.round(Math.max(5, Math.min(95, ((mv.clientX - r.left) / r.width) * 100))); state.params.cy = Math.round(Math.max(5, Math.min(95, ((mv.clientY - r.top) / r.height) * 100))); syncUI(false); };
    el.onpointerup = () => { el.onpointermove = null; frame.classList.remove('dragging'); pushHist(true); };
  };
  $('#handle-angle').onpointerdown = e => {
    e.stopPropagation(); frame.classList.add('dragging'); const el = e.currentTarget; el.setPointerCapture(e.pointerId);
    el.onpointermove = mv => { const r = frame.getBoundingClientRect(); const cxPx = (state.params.cx / 100) * r.width + r.left, cyPx = (state.params.cy / 100) * r.height + r.top; state.params.angle = Math.round(((Math.atan2(mv.clientY - cyPx, mv.clientX - cxPx) * 180) / Math.PI + 450) % 360); syncUI(false); };
    el.onpointerup = () => { el.onpointermove = null; frame.classList.remove('dragging'); pushHist(true); };
  };
  new ResizeObserver(() => syncHandles()).observe(frame);

  $$('[data-smode]').forEach(b => b.onclick = () => { state.stageMode = b.dataset.smode; $$('[data-smode]').forEach(x => x.classList.toggle('active', x === b)); $('#vis-device-pills').hidden = state.stageMode !== 'visualize'; renderVis(); });
  $$('[data-dev]').forEach(b => b.onclick = () => { state.mockupType = b.dataset.dev; $$('[data-dev]').forEach(x => x.classList.toggle('active', x === b)); renderVis(); });
  $$('[data-hmode]').forEach(b => b.onclick = () => { state.handlesMode = b.dataset.hmode; $$('[data-hmode]').forEach(x => x.classList.toggle('active', x === b)); frame.className = `canvas-frame handles-${state.handlesMode}`; });

  $('#theme-btn').onclick = () => { const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = n; localStorage.setItem('theme', n); };
  $('#btn-pause').onclick = () => { const n = !live.isPaused(); live.setPaused(n); $('#btn-pause').textContent = n ? 'Play' : 'Pause'; };
  $('#btn-fullscreen').onclick = () => document.fullscreenElement ? document.exitFullscreen() : frame.requestFullscreen?.().catch(() => {});
  $('#cust-w').oninput = e => { state.customW = e.target.value; syncUI(false); };
  $('#cust-h').oninput = e => { state.customH = e.target.value; syncUI(false); };

  $('#sel-hi').oninput = e => {
    let v = e.target.value.trim(); if (/^[0-9a-fA-F]{6}$/.test(v)) v = '#' + v;
    if (/^#[0-9a-fA-F]{6}$/.test(v)) { state.stops[state.selectedStop].color = v.toLowerCase(); state.name = `${styleMeta.name} Custom`; state.selectedId = ''; syncUI(true); }
  };
  $('#btn-add-stop').onclick = () => {
    if (state.stops.length >= 8) return;
    const sorted = SpecialEngine.getStops(state); let maxGap = -1, mid = 50;
    for (let i = 0; i < sorted.length - 1; i++) { const g = sorted[i + 1].pos - sorted[i].pos; if (g > maxGap) { maxGap = g; mid = Math.round((sorted[i].pos + sorted[i + 1].pos) / 2); } }
    const rgb = SpecialEngine.lerpStops(sorted, mid / 100, 0, 1);
    state.stops.push({ color: '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join(''), pos: mid });
    state.selectedStop = state.stops.length - 1; renderStopDots(); syncUI(true);
  };
  $('#btn-rm-stop').onclick = () => { if (state.stops.length <= 2) return; state.stops.splice(state.selectedStop, 1); state.selectedStop = Math.max(0, state.selectedStop - 1); renderStopDots(); syncUI(true); };
  $('#btn-rev-colors').onclick = () => { state.stops.forEach(s => { s.pos = 100 - s.pos; }); state.stops.sort((a, b) => a.pos - b.pos); renderStopDots(); syncUI(true); };
  $$('[data-blend]').forEach(b => b.onclick = () => { state.params.blend = b.dataset.blend; syncUI(true); });

  $('#btn-from-img').onclick = () => $('#palette-img').click();
  $('#palette-img').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 48, 48);
      const d = x.getImageData(0, 0, 48, 48).data, bins = {};
      for (let i = 0; i < d.length; i += 4) { const k = `${d[i] >> 5},${d[i + 1] >> 5},${d[i + 2] >> 5}`; const v = bins[k] || [0,0,0,0]; v[0]++; v[1]+=d[i]; v[2]+=d[i+1]; v[3]+=d[i+2]; bins[k]=v; }
      const sorted = Object.values(bins).map(v => ({ r: Math.round(v[1]/v[0]), g: Math.round(v[2]/v[0]), b: Math.round(v[3]/v[0]), n: v[0] })).sort((a,b)=>b.n-a.n);
      const out = []; for (const p of sorted) { if (out.every(o=>Math.hypot(p.r-o.r,p.g-o.g,p.b-o.b)>55)) out.push(p); if (out.length===4) break; }
      URL.revokeObjectURL(im.src); if (out.length < 2) return toast('Not enough distinct colors');
      out.sort((a,b)=>(a.r+a.g+a.b)-(b.r+b.g+b.b));
      state.stops = colorsToStops(out.map(p=>'#'+[p.r,p.g,p.b].map(v=>v.toString(16).padStart(2,'0')).join('')));
      state.selectedStop = 0; state.name = `${styleMeta.name} Photo`; state.selectedId = ''; renderStopDots(); syncUI(true); toast('Extracted palette');
    };
    im.src = URL.createObjectURL(f); e.target.value = '';
  };

  $('#btn-undo').onclick = undo; $('#btn-redo').onclick = redo;
  $('#btn-shuffle').onclick = () => {
    const h = Math.random() * 360, step = (Math.random() < 0.5 ? 1 : -1) * (25 + Math.random() * 48);
    state.stops = colorsToStops([NeuUI.hslToHex(h, 68, 9), NeuUI.hslToHex(h + step, 74, 30), NeuUI.hslToHex(h + step * 1.9, 80, 56), NeuUI.hslToHex(h + step * 2.6, 75, 86)]);
    state.selectedStop = 0; state.params.seed = Math.floor(Math.random() * 950) + 1; state.params.angle = Math.floor(Math.random() * 360);
    state.name = `${styleMeta.name} Remix #${state.params.seed}`; state.selectedId = ''; renderStopDots(); syncUI(true);
  };
  $('#btn-reset').onclick = () => {
    state.name = first.name; state.stops = colorsToStops(first.colors); state.selectedStop = 0;
    state.params = { blend:'oklab', exposure:1.05, vignette:0.2, bias:0, sharpness:1, cx:50, cy:50, dither:true, seamlessLoop:true, duration:4, fps:30, ...first.params };
    state.selectedId = first.id; renderStopDots(); syncUI(true);
  };

  $('#btn-import').onclick = () => $('#import-file').click();
  $('#import-file').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (Array.isArray(data.stops)) state.stops = data.stops.slice(0, 8);
      else if (Array.isArray(data.colors)) state.stops = colorsToStops(data.colors);
      if (data.params) state.params = { ...state.params, ...data.params };
      if (data.name) state.name = data.name;
      state.selectedStop = 0; state.selectedId = ''; renderStopDots(); syncUI(true); toast('Imported JSON');
    } catch { toast('Invalid JSON'); }
    e.target.value = '';
  };

  $('#btn-save-preset').onclick = () => {
    const cols = SpecialEngine.getStops(state).map(s => s.color);
    const item = { id: `${slug}-custom-${Date.now()}`, name: `${state.name} (Saved)`, style: slug, colors: cols, stops: state.stops.map(s=>({...s})), source: 'My Saved', tags: ['custom'], params: { ...state.params } };
    saveCustom(item); state.selectedId = item.id; renderPresets(); toast('Saved preset');
  };

  $$('[data-ctab]').forEach(b => b.onclick = () => { state.codeTab = b.dataset.ctab; $$('[data-ctab]').forEach(x => x.classList.toggle('active', x === b)); $('#code-preview').textContent = buildCode(state.codeTab); });
  $('#btn-copy-code').onclick = () => navigator.clipboard.writeText($('#code-preview').textContent).then(() => toast(`${state.codeTab.toUpperCase()} copied`));
  $('#btn-copy-link').onclick = () => {
    const q = new URLSearchParams({ st: SpecialEngine.getStops(state).map(s => `${s.color.slice(1)}:${s.pos}`).join(','), seed: state.params.seed });
    history.replaceState(0, '', `#${q.toString()}`);
    navigator.clipboard.writeText(location.href).then(() => toast('Share link copied'));
  };

  let exporting = false;
  $$('[data-export]').forEach(btn => btn.onclick = async () => {
    if (exporting) return;
    const fmt = btn.dataset.export, [w, h] = getExportDims(), t = live.getTime();
    const opts = { duration: state.params.duration, fps: state.params.fps, seamless: state.params.seamlessLoop };
    try {
      if (fmt === 'json') { WonderExport.exportJSON(state, w, h); return toast('Downloaded JSON'); }
      if (fmt === 'svg') { WonderExport.exportSVG(state, w, h, t); return toast(`Downloaded SVG (${w}×${h})`); }
      if (fmt === 'png') { await WonderExport.exportPNG(state, w, h, t); return toast(`Downloaded PNG (${w}×${h})`); }
      exporting = true; $('#export-progress').hidden = false; $('#export-fill').style.width = '5%';
      if (fmt === 'gif') {
        await WonderExport.exportGIF(state, w, h, p => { $('#export-fill').style.width = `${p}%`; $('#export-status').textContent = `Encoding GIF... ${p}%`; }, t, opts);
        toast('Downloaded GIF');
      } else {
        const res = await WonderExport.exportMP4(state, w, h, p => { $('#export-fill').style.width = `${p}%`; $('#export-status').textContent = `Recording ${opts.duration}s video... ${p}%`; }, t, opts);
        toast(`Downloaded ${res.ext.toUpperCase()} (${res.width}×${res.height})`);
      }
    } catch (err) {
      console.error(err);
      toast(`Export error: ${err.message || err}`);
    } finally { exporting = false; setTimeout(() => { $('#export-progress').hidden = true; $('#export-fill').style.width = '0%'; }, 700); }
  });

  document.addEventListener('keydown', e => {
    if (e.target.closest('input, textarea')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    else if (e.code === 'Space') { e.preventDefault(); $('#btn-shuffle').click(); }
    else if (e.key.toLowerCase() === 'p') $('#btn-pause').click();
    else if (e.key.toLowerCase() === 'f') $('#btn-fullscreen').click();
  });

  let filter = 'all', query = '', tk = 0, curList = [];
  function renderPresets() {
    const all = [...loadCustom(), ...presets];
    const q = query.trim().toLowerCase();
    const list = all.filter(p => (filter === 'all' || p.tags?.includes(filter)) && (!q || `${p.name} ${p.source}`.toLowerCase().includes(q)));
    curList = list;
    $('#shown-count').textContent = list.length;
    $('#preset-count-badge').textContent = `${all.length} Presets`;
    const grid = $('#preset-grid');
    grid.innerHTML = list.map((p, i) => `
      <article class="preset-card ${p.id === state.selectedId ? 'selected' : ''}" data-pid="${p.id}">
        <div class="preset-thumb" data-use="${i}"><img alt="${p.name}" loading="lazy" style="background:linear-gradient(135deg,${p.colors.join(',')})"></div>
        <div class="preset-title-row">
          <div><b>${p.name}</b><span class="preset-src">${p.source}</span></div>
          <span class="dots-mini">${p.colors.map(c => `<i style="background:${c}"></i>`).join('')}</span>
        </div>
        <div class="preset-actions">
          <button class="neu-btn sm primary" data-use="${i}">Use</button>
          <button class="neu-btn sm" data-pdl="svg" data-idx="${i}">SVG</button>
          <button class="neu-btn sm" data-pdl="png" data-idx="${i}">PNG</button>
          <button class="neu-btn sm" data-pdl="json" data-idx="${i}">JSON</button>
        </div>
      </article>
    `).join('');

    const my = ++tk, imgs = [...grid.querySelectorAll('.preset-thumb img')];
    let i = 0;
    function step() {
      if (my !== tk) return;
      for (let b = 0; b < 3 && i < list.length; b++, i++) imgs[i].src = SpecialEngine.snapDataURL(list[i], 320, 200, 'image/jpeg', 4.2);
      if (i < list.length) setTimeout(step, 16);
    }
    setTimeout(step, 20);

    grid.onclick = async e => {
      const u = e.target.closest('[data-use]');
      if (u) {
        const p = list[Number(u.dataset.use)];
        state.name = p.name; state.stops = Array.isArray(p.stops) ? p.stops.map(s=>({...s})) : colorsToStops(p.colors);
        state.selectedStop = 0; state.params = { ...state.params, ...p.params }; state.selectedId = p.id;
        renderStopDots(); syncUI(true); window.scrollTo({ top: 0, behavior: 'smooth' }); toast(`Loaded "${p.name}"`);
        return;
      }
      const d = e.target.closest('[data-pdl]');
      if (d) {
        const p = list[Number(d.dataset.idx)], [w, h] = getExportDims();
        if (d.dataset.pdl === 'json') WonderExport.exportJSON(p, w, h);
        else if (d.dataset.pdl === 'svg') WonderExport.exportSVG(p, w, h, 4.2);
        else await WonderExport.exportPNG(p, w, h, 4.2);
        toast(`Downloaded ${d.dataset.pdl.toUpperCase()}`);
      }
    };
  }

  $('#btn-batch-json').onclick = () => { WonderExport.exportBatchJSON(slug, curList); toast('Downloaded preset pack JSON'); };
  $$('[data-filter]').forEach(b => b.onclick = () => { filter = b.dataset.filter; $$('[data-filter]').forEach(x => x.classList.toggle('active', x === b)); renderPresets(); });
  $('#preset-search').oninput = e => { query = e.target.value; renderPresets(); };

  $('#open-15').onclick = () => { $('#modal-15').hidden = false; };
  $('#close-15').onclick = () => { $('#modal-15').hidden = true; };
  $('#modal-15').onclick = e => { if (e.target.id === 'modal-15') $('#modal-15').hidden = true; };

  renderStopDots();
  syncUI(true);
  renderPresets();
})();
