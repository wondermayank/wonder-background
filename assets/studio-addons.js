/* Wonder Backgrounds — Shared Studio Addons: Copy PNG/SVG, ZIP Pack, Palette Card, Poster Maker, Brand Kit, Global Favorites & Audio-Reactive */
window.WonderAddons = (() => {
  const FAV_KEY = 'wb_favorites';
  const BRAND_KEY = 'wb_brand_kit';

  function getFavorites() {
    try { return JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); } catch { return []; }
  }
  function saveFavorites(list) {
    localStorage.setItem(FAV_KEY, JSON.stringify(list.slice(0, 80)));
  }
  function isFavorite(id) {
    return getFavorites().some(x => x.id === id);
  }
  function toggleFavorite(item) {
    const list = getFavorites();
    const idx = list.findIndex(x => x.id === item.id);
    let added = false;
    if (idx >= 0) list.splice(idx, 1);
    else { list.unshift({ ...item, savedAt: Date.now() }); added = true; }
    saveFavorites(list);
    return added;
  }

  function getBrandKit() {
    try {
      const c = JSON.parse(localStorage.getItem(BRAND_KEY) || 'null');
      return Array.isArray(c) && c.length >= 2 ? c : null;
    } catch { return null; }
  }
  function saveBrandKit(colors) {
    localStorage.setItem(BRAND_KEY, JSON.stringify((colors || []).slice(0, 8)));
  }

  function buildEmbedReactiveCode(isSpecial, cfg, reactiveMouse, scrollDriven) {
    const engName = isSpecial ? 'SpecialEngine' : 'WonderEngine';
    const scriptSrc = isSpecial ? 'assets/special-engines.js' : 'assets/wonder-engine.js';
    const canvasId = isSpecial ? 'bg' : 'wonder-bg';
    const lines = [`const st = ${cfg};`];
    if (reactiveMouse) {
      lines.push(`addEventListener('pointermove', e => { st.params.cx = 44 + (e.clientX / innerWidth) * 12; st.params.cy = 44 + (e.clientY / innerHeight) * 12; }, { passive: true });`);
    }
    if (scrollDriven) {
      lines.push(`addEventListener('scroll', () => { const p = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight); st.params.angle = Math.round((p * 180) % 360); st.params.warp = 0.6 + p * 0.9; }, { passive: true });`);
    }
    lines.push(`${engName}.mount(document.getElementById('${canvasId}'), () => st);`);
    return `<canvas id="${canvasId}" style="position:fixed;inset:0;width:100%;height:100%;z-index:-1"></canvas>\n<script src="${scriptSrc}"><\/script>\n<script>\n${lines.join('\n')}\n<\/script>`;
  }

  function buildReactReactiveCode(isSpecial, cfg, reactiveMouse, scrollDriven) {
    const engName = isSpecial ? 'SpecialEngine' : 'WonderEngine';
    const fnName = isSpecial ? 'Backdrop' : 'WonderBackground';
    const hooks = [];
    const cleanups = [`ctrl?.destroy()`];
    if (reactiveMouse) {
      hooks.push(`    const onMove = (e) => { st.params.cx = 44 + (e.clientX / window.innerWidth) * 12; st.params.cy = 44 + (e.clientY / window.innerHeight) * 12; };\n    window.addEventListener('pointermove', onMove, { passive: true });`);
      cleanups.unshift(`window.removeEventListener('pointermove', onMove)`);
    }
    if (scrollDriven) {
      hooks.push(`    const onScroll = () => { const p = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight); st.params.angle = Math.round((p * 180) % 360); st.params.warp = 0.6 + p * 0.9; };\n    window.addEventListener('scroll', onScroll, { passive: true });`);
      cleanups.unshift(`window.removeEventListener('scroll', onScroll)`);
    }
    return `import { useEffect, useRef } from 'react';\n\nexport function ${fnName}() {\n  const ref = useRef(null);\n  useEffect(() => {\n    const st = ${cfg};\n    const ctrl = window.${engName}?.mount(ref.current, () => st);\n${hooks.join('\n')}\n    return () => { ${cleanups.join('; ')}; };\n  }, []);\n  return <canvas ref={ref} className="fixed inset-0 -z-10 h-full w-full" />;\n}`;
  }

  function mountStudioExtras({ state, live, engine, toast, renderStopDots, syncUI, getDims }) {
    const $ = s => document.querySelector(s);

    // 1. Instant Designer Row (Copy PNG, Copy SVG, Palette Card, ZIP Pack)
    const expBox = $('.export-box');
    const progBox = $('#export-progress');
    if (expBox && progBox) {
      const row = document.createElement('div');
      row.className = 'designer-row';
      row.innerHTML = `
        <button type="button" class="neu-btn sm" id="btn-copy-png">Copy PNG</button>
        <button type="button" class="neu-btn sm" id="btn-copy-svg">Copy SVG</button>
        <button type="button" class="neu-btn sm" id="btn-palette-card">Palette Card</button>
        <button type="button" class="neu-btn sm primary" id="btn-zip-pack">ZIP Pack</button>
      `;
      expBox.insertBefore(row, progBox);

      $('#btn-copy-png').onclick = async () => {
        const [w, h] = getDims();
        try {
          await WonderExport.copyPNG(state, Math.min(w, 1920), Math.min(h, 1920), live.getTime());
          toast('Copied PNG image to clipboard');
        } catch (err) { toast(err.message || 'Clipboard copy blocked'); }
      };
      $('#btn-copy-svg').onclick = async () => {
        const [w, h] = getDims();
        try {
          await WonderExport.copySVG(state, w, h, live.getTime());
          toast('Copied pure-vector SVG code');
        } catch (err) { toast(err.message || 'SVG copy failed'); }
      };
      $('#btn-palette-card').onclick = async () => {
        await WonderExport.exportPaletteCard(state, live.getTime());
        toast('Downloaded Branded Palette Card PNG');
      };
      $('#btn-zip-pack').onclick = async () => {
        const pFill = $('#export-fill'), pTxt = $('#export-status');
        progBox.hidden = false; pFill.style.width = '8%'; pTxt.textContent = 'Bundling ZIP Pack...';
        try {
          await WonderExport.exportZIPPack(state, live.getTime(), pct => {
            pFill.style.width = `${pct}%`;
            pTxt.textContent = `Bundling 4K + iPhone + Square + OG + SVG... ${pct}%`;
          });
          toast('Downloaded Multi-Size ZIP Pack');
        } finally {
          setTimeout(() => { progBox.hidden = true; pFill.style.width = '0%'; }, 800);
        }
      };
    }

    // 2. Poster Maker in Visualize Mode
    state.poster = state.poster || {
      title: state.name || 'Wonder Backgrounds',
      subtitle: 'Crafted in Neumorphic WebGL Studio',
      align: 'center',
      weight: '800',
      color: '#ffffff'
    };
    const devPills = $('#vis-device-pills');
    const stageWell = $('.stage-well');
    let posterBar = null;
    if (devPills && stageWell) {
      const pBtn = document.createElement('button');
      pBtn.type = 'button';
      pBtn.className = 'neu-btn';
      pBtn.dataset.dev = 'poster';
      pBtn.textContent = 'Poster';
      devPills.appendChild(pBtn);
      pBtn.onclick = () => {
        state.mockupType = 'poster';
        devPills.querySelectorAll('[data-dev]').forEach(x => x.classList.toggle('active', x === pBtn));
        renderPosterUI();
      };

      posterBar = document.createElement('div');
      posterBar.id = 'poster-bar';
      posterBar.className = 'poster-bar';
      posterBar.hidden = true;
      posterBar.innerHTML = `
        <div class="section-lbl" style="margin:0">Poster &amp; Social Card Typography</div>
        <div class="poster-row">
          <input class="neu-input" id="post-title" type="text" placeholder="Headline..." value="${state.poster.title}" style="flex:1;min-width:150px">
          <input class="neu-input" id="post-sub" type="text" placeholder="Subtitle..." value="${state.poster.subtitle}" style="flex:1;min-width:150px">
        </div>
        <div class="poster-row">
          <button type="button" class="neu-btn sm active" data-palign="center">Center</button>
          <button type="button" class="neu-btn sm" data-palign="left">Left</button>
          <button type="button" class="neu-btn sm" data-palign="right">Right</button>
          <button type="button" class="neu-btn sm active" data-pcol="#ffffff">White Text</button>
          <button type="button" class="neu-btn sm" data-pcol="#12141c">Dark Text</button>
          <button type="button" class="neu-btn sm primary" id="btn-export-poster" style="margin-left:auto">Export Poster PNG</button>
        </div>
      `;
      stageWell.after(posterBar);

      $('#post-title').oninput = e => { state.poster.title = e.target.value; renderPosterOverlay(); };
      $('#post-sub').oninput = e => { state.poster.subtitle = e.target.value; renderPosterOverlay(); };
      posterBar.querySelectorAll('[data-palign]').forEach(b => b.onclick = () => {
        state.poster.align = b.dataset.palign;
        posterBar.querySelectorAll('[data-palign]').forEach(x => x.classList.toggle('active', x === b));
        renderPosterOverlay();
      });
      posterBar.querySelectorAll('[data-pcol]').forEach(b => b.onclick = () => {
        state.poster.color = b.dataset.pcol;
        posterBar.querySelectorAll('[data-pcol]').forEach(x => x.classList.toggle('active', x === b));
        renderPosterOverlay();
      });
      $('#btn-export-poster').onclick = async () => {
        const [w, h] = getDims();
        await WonderExport.exportPosterPNG(state, w, h, live.getTime(), state.poster);
        toast(`Exported Poster PNG (${w}×${h})`);
      };
    }

    function renderPosterOverlay() {
      const layer = $('#vis-layer');
      if (!layer || state.stageMode !== 'visualize' || state.mockupType !== 'poster') return;
      layer.hidden = false;
      const al = state.poster.align || 'center';
      layer.innerHTML = `<div class="vis-poster" style="text-align:${al};align-items:${al === 'left' ? 'flex-start' : (al === 'right' ? 'flex-end' : 'center')};color:${state.poster.color}"><h2>${state.poster.title || state.name}</h2>${state.poster.subtitle ? `<p>${state.poster.subtitle}</p>` : ''}</div>`;
    }
    function renderPosterUI() {
      if (!posterBar) return;
      const show = state.stageMode === 'visualize' && state.mockupType === 'poster';
      posterBar.hidden = !show;
      if (show) renderPosterOverlay();
    }

    // Hook into stage-mode & device clicks cleanly
    document.addEventListener('click', e => {
      if (e.target.closest('[data-smode],[data-dev]')) setTimeout(renderPosterUI, 0);
    });

    // 3. Brand Kit & Global Favorites Bar
    const heroNav = $('.style-hero .nav-row');
    if (heroNav) {
      const favId = `${state.style}:${state.name}`;
      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = 'neu-btn';
      favBtn.id = 'btn-fav';
      const syncFavBtn = () => {
        const id = state.selectedId || `${state.style}:${state.name}`;
        const on = isFavorite(id);
        favBtn.textContent = on ? '★ Favorited' : '☆ Favorite';
        favBtn.classList.toggle('active', on);
      };
      syncFavBtn();
      favBtn.onclick = () => {
        const cols = engine.getStops(state).map(s => s.color);
        const item = {
          id: state.selectedId || `${state.style}:${state.name}`,
          name: state.name,
          style: state.style,
          colors: cols,
          stops: state.stops.map(s => ({ ...s })),
          params: { ...state.params }
        };
        const added = toggleFavorite(item);
        syncFavBtn();
        toast(added ? 'Added to Global Favorites' : 'Removed from Global Favorites');
      };

      const saveBk = document.createElement('button');
      saveBk.type = 'button'; saveBk.className = 'neu-btn sm'; saveBk.id = 'btn-save-brand';
      saveBk.textContent = 'Save Brand Kit';
      saveBk.onclick = () => {
        const cols = engine.getStops(state).map(s => s.color);
        saveBrandKit(cols);
        toast(`Saved ${cols.length} Brand Kit colors across all 69 styles`);
      };

      const applyBk = document.createElement('button');
      applyBk.type = 'button'; applyBk.className = 'neu-btn sm'; applyBk.id = 'btn-apply-brand';
      applyBk.textContent = 'Apply Brand Kit';
      applyBk.onclick = () => {
        const cols = getBrandKit();
        if (!cols) return toast('No Brand Kit saved yet — click Save Brand Kit first');
        state.stops = cols.map((color, i) => ({ color, pos: Math.round((i / (cols.length - 1)) * 100) }));
        state.selectedStop = 0;
        state.name = `${state.style} Brand Kit`;
        state.selectedId = '';
        renderStopDots();
        syncUI(true);
        toast('Applied Brand Kit palette');
      };

      heroNav.append(favBtn, saveBk, applyBk);
    }

    // 4. Audio-Reactive Mode (Web Audio API AnalyserNode)
    const tileHost = $('#tgl-tileable-host');
    if (tileHost) {
      const aRow = document.createElement('div');
      aRow.className = 'audio-row';
      aRow.innerHTML = `
        <button type="button" class="neu-btn sm" id="btn-audio-mic">Audio Mic</button>
        <button type="button" class="neu-btn sm" id="btn-audio-file">Audio File</button>
        <input type="file" id="audio-file-in" accept="audio/*" hidden>
      `;
      tileHost.after(aRow);

      let actx = null, analyser = null, micStream = null, audioEl = null, rafA = 0, baseVals = null;
      function stopAudio() {
        cancelAnimationFrame(rafA); rafA = 0;
        if (micStream) { micStream.getTracks().forEach(t => t.stop()); micStream = null; }
        if (audioEl) { audioEl.pause(); audioEl = null; }
        if (actx) { actx.close().catch(() => {}); actx = null; }
        if (baseVals) {
          state.params.intensity = baseVals.intensity;
          state.params.warp = baseVals.warp;
          state.params.halation = baseVals.halation;
          baseVals = null;
        }
        $('#btn-audio-mic')?.classList.remove('rec-on');
        $('#btn-audio-file')?.classList.remove('rec-on');
      }
      function startAnalyserLoop(btn) {
        btn.classList.add('rec-on');
        baseVals = {
          intensity: Number(state.params.intensity ?? 1.15),
          warp: Number(state.params.warp ?? 0.9),
          halation: Number(state.params.halation ?? 0.35)
        };
        const bins = new Uint8Array(analyser.frequencyBinCount);
        function tick() {
          analyser.getByteFrequencyData(bins);
          let bass = 0, mid = 0;
          for (let i = 0; i < 8; i++) bass += bins[i];
          for (let i = 8; i < 24; i++) mid += bins[i];
          const bNorm = bass / (8 * 255), mNorm = mid / (16 * 255);
          state.params.intensity = Number((baseVals.intensity + bNorm * 0.65).toFixed(2));
          state.params.warp = Number((baseVals.warp + mNorm * 0.75).toFixed(2));
          state.params.halation = Number(Math.min(1, baseVals.halation + bNorm * 0.5).toFixed(2));
          rafA = requestAnimationFrame(tick);
        }
        rafA = requestAnimationFrame(tick);
      }

      $('#btn-audio-mic').onclick = async () => {
        if (rafA) { stopAudio(); return toast('Audio-Reactive stopped'); }
        try {
          micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
          actx = new AudioContext();
          const src = actx.createMediaStreamSource(micStream);
          analyser = actx.createAnalyser(); analyser.fftSize = 128;
          src.connect(analyser);
          startAnalyserLoop($('#btn-audio-mic'));
          toast('Live Microphone Audio-Reactive ON');
        } catch { toast('Microphone permission denied or unavailable'); }
      };
      $('#btn-audio-file').onclick = () => {
        if (rafA) { stopAudio(); return toast('Audio-Reactive stopped'); }
        $('#audio-file-in').click();
      };
      $('#audio-file-in').onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        stopAudio();
        try {
          actx = new AudioContext();
          audioEl = new Audio(URL.createObjectURL(f));
          audioEl.loop = true;
          const src = actx.createMediaElementSource(audioEl);
          analyser = actx.createAnalyser(); analyser.fftSize = 128;
          src.connect(analyser); analyser.connect(actx.destination);
          await audioEl.play();
          startAnalyserLoop($('#btn-audio-file'));
          toast(`Playing "${f.name}" (Audio-Reactive ON)`);
        } catch { toast('Could not play audio file'); }
        e.target.value = '';
      };
    }

    return { renderPosterUI };
  }

  function mountHubExtras(toast) {
    const nav = document.querySelector('.neu-header .nav-row');
    if (!nav) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'neu-btn';
    btn.id = 'btn-hub-favs';
    btn.textContent = '★ Favorites & Brand Kit';
    nav.insertBefore(btn, document.querySelector('#theme-btn'));

    const modal = document.createElement('div');
    modal.className = 'neu-modal';
    modal.id = 'favs-modal';
    modal.hidden = true;
    modal.innerHTML = `
      <div class="neu-modal-card">
        <div class="modal-head">
          <h3>Global Favorites &amp; Brand Kit</h3>
          <button type="button" class="neu-btn icon" id="close-favs" aria-label="Close">
            <svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div id="favs-brand-sec" style="margin-bottom:18px"></div>
        <div class="section-lbl" style="margin-bottom:10px">Starred Presets Across All 69 Styles <button type="button" class="neu-btn sm primary" id="btn-export-favs">Export Favorites JSON</button></div>
        <div class="style-links-grid" id="favs-grid"></div>
      </div>
    `;
    document.body.appendChild(modal);

    const SPECIAL_SLUGS = new Set([
      'thermal-gradient','3d-particles','fluted-glass','persian-rugs','ascii-pixels',
      'marbled-paper','crt-scanlines','crushed-velvet','pressed-flowers','damaged-film',
      'water-ripples','wasp-nest','iridescent-shades','foggy-window','liquid-metal'
    ]);

    function renderDrawer() {
      const bk = getBrandKit();
      document.querySelector('#favs-brand-sec').innerHTML = `
        <div class="section-lbl" style="margin-bottom:8px">Saved Brand Kit</div>
        ${bk ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${bk.map(c => `<span class="wcag-pill"><i style="width:16px;height:16px;border-radius:50%;background:${c};display:inline-block"></i>${c.toUpperCase()}</span>`).join('')}</div>` : '<p style="font-size:13px;color:var(--muted)">No Brand Kit saved yet. Open any studio and click "Save Brand Kit".</p>'}
      `;
      const favs = getFavorites();
      document.querySelector('#favs-grid').innerHTML = favs.length ? favs.map(f => {
        const href = SPECIAL_SLUGS.has(f.style) ? `${f.style}.html` : `styles/${f.style}.html`;
        return `<a class="style-link-tile" href="${href}"><span class="tile-swatch" style="background:linear-gradient(135deg,${f.colors.join(',')})"></span><span><b>${f.name}</b><small>${f.style}</small></span></a>`;
      }).join('') : '<p style="font-size:13px;color:var(--muted)">No favorites yet. Click "☆ Favorite" inside any of the 69 studios.</p>';
    }

    btn.onclick = () => { renderDrawer(); modal.hidden = false; };
    document.querySelector('#close-favs').onclick = () => { modal.hidden = true; };
    modal.onclick = e => { if (e.target === modal) modal.hidden = true; };
    document.querySelector('#btn-export-favs').onclick = () => {
      const favs = getFavorites();
      const blob = new Blob([JSON.stringify({ favorites: favs, brandKit: getBrandKit() }, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'wonder-backgrounds-favorites.json'; a.click();
      if (toast) toast(`Exported ${favs.length} favorites`);
    };
  }

  return { getFavorites, toggleFavorite, getBrandKit, saveBrandKit, buildEmbedReactiveCode, buildReactReactiveCode, mountStudioExtras, mountHubExtras };
})();
