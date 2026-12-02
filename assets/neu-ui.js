/* Wonder Backgrounds — Custom Neumorphic UI Kit (Large HSV Colour Picker, Dropdowns, Toggles & Sliders — Zero Browser Default UI) */
window.NeuUI = (() => {
  function hexToHsl(hex) {
    let h = (hex || '#5b46f6').replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const r = parseInt(h.slice(0, 2), 16) / 255;
    const g = parseInt(h.slice(2, 4), 16) / 255;
    const b = parseInt(h.slice(4, 6), 16) / 255;
    const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m;
    let hue = 0, sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    if (d) {
      hue = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
      hue *= 60;
    }
    return [hue, sat * 100, l * 100];
  }
  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360; s /= 100; l /= 100;
    const a = s * Math.min(l, 1 - l);
    const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min((n + h / 30) % 12 - 3, 9 - (n + h / 30) % 12, 1)))).toString(16).padStart(2, '0');
    return '#' + f(0) + f(8) + f(4);
  }
  function hexToHsv(hex) {
    const [h, s, l] = hexToHsl(hex);
    const L = l / 100, v = L + (s / 100) * Math.min(L, 1 - L);
    return [h, v ? 2 * (1 - L / v) * 100 : 0, v * 100];
  }
  function hsvToHex(h, s, v) {
    s /= 100; v /= 100;
    const l = v * (1 - s / 2);
    return hslToHex(h, l && l < 1 ? ((v - l) / Math.min(l, 1 - l)) * 100 : 0, l * 100);
  }

  function createColorPicker() {
    const QUICK = [
      '#0b0614', '#1e1b4b', '#3b0764', '#0f3854', '#064e3b', '#451a03',
      '#5b46f6', '#7c3aed', '#e0476a', '#f43f5e', '#f97316', '#f59e0b',
      '#22d3ee', '#38bdf8', '#10b981', '#a855f7', '#ffd29c', '#f8fafc'
    ];
    const pop = document.createElement('div');
    pop.className = 'neu-pk-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Neumorphic Colour Picker');
    pop.hidden = true;
    pop.innerHTML = `
      <div class="neu-pk-head">
        <span>Colour Picker</span>
        <button class="neu-btn icon sm pk-close" type="button" aria-label="Close colour picker">
          <svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>
      <div class="neu-pk-sv" tabindex="0" role="slider" aria-label="Saturation and brightness"><i class="pk-svt"></i></div>
      <div class="neu-pk-hue" tabindex="0" role="slider" aria-label="Hue" aria-valuemin="0" aria-valuemax="360"><i class="pk-hut"></i></div>
      <div class="neu-pk-row">
        <div class="color-pill pk-hex-pill">
          <span class="neu-pk-pv"></span>
          <input class="color-hex pk-hex" type="text" maxlength="7" aria-label="Hex color">
        </div>
        <button class="neu-btn icon pk-eye" type="button" hidden title="Pick from screen" aria-label="Pick from screen">
          <svg viewBox="0 0 24 24"><path d="m2 22 1-1h3l9-9M3 21v-3l9-9M15 6l3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/></svg>
        </button>
        <button class="neu-btn primary pk-done" type="button">Done</button>
      </div>
      <div class="neu-pk-swatches">
        ${QUICK.map(c => `<button type="button" class="neu-pk-sw" data-q="${c}" style="background:${c}" aria-label="Use ${c}"></button>`).join('')}
      </div>
    `;
    document.body.appendChild(pop);

    const sv = pop.querySelector('.neu-pk-sv');
    const hue = pop.querySelector('.neu-pk-hue');
    const svt = pop.querySelector('.pk-svt');
    const hut = pop.querySelector('.pk-hut');
    const pv = pop.querySelector('.neu-pk-pv');
    const hexIn = pop.querySelector('.pk-hex');
    const eyeBtn = pop.querySelector('.pk-eye');
    const doneBtn = pop.querySelector('.pk-done');
    const closeBtn = pop.querySelector('.pk-close');

    const st = { h: 250, s: 80, v: 90, anchor: null, cb: null };
    const clamp01 = x => Math.max(0, Math.min(1, x));

    function paint(explicitHex) {
      const hex = explicitHex || hsvToHex(st.h, st.s, st.v);
      sv.style.setProperty('--pk-h', st.h);
      svt.style.cssText = `left:${st.s}%;top:${100 - st.v}%;background:${hex}`;
      hut.style.cssText = `left:${(st.h / 360) * 100}%;background:${hslToHex(st.h, 100, 50)}`;
      pv.style.background = hex;
      if (document.activeElement !== hexIn) hexIn.value = hex.toUpperCase();
      return hex;
    }

    function commit(explicitHex) {
      const hex = paint(explicitHex);
      if (st.cb) st.cb(hex);
    }

    function drag(el, fn) {
      el.onpointerdown = e => {
        e.stopPropagation();
        el.setPointerCapture(e.pointerId);
        fn(e);
        el.onpointermove = fn;
        el.onpointerup = () => { el.onpointermove = null; };
      };
    }

    drag(sv, e => {
      const r = sv.getBoundingClientRect();
      st.s = clamp01((e.clientX - r.left) / r.width) * 100;
      st.v = 100 - clamp01((e.clientY - r.top) / r.height) * 100;
      commit();
    });
    drag(hue, e => {
      const r = hue.getBoundingClientRect();
      st.h = clamp01((e.clientX - r.left) / r.width) * 360;
      commit();
    });

    sv.onkeydown = e => {
      const m = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, 3], ArrowDown: [0, -3] }[e.key];
      if (!m) return;
      st.s = Math.max(0, Math.min(100, st.s + m[0]));
      st.v = Math.max(0, Math.min(100, st.v + m[1]));
      commit();
      e.preventDefault();
    };
    hue.onkeydown = e => {
      const d = { ArrowLeft: -4, ArrowDown: -4, ArrowRight: 4, ArrowUp: 4 }[e.key];
      if (!d) return;
      st.h = (st.h + d + 360) % 360;
      commit();
      e.preventDefault();
    };
    hexIn.oninput = () => {
      let v = hexIn.value.trim();
      if (/^[0-9a-fA-F]{6}$/.test(v)) v = '#' + v;
      if (/^#[0-9a-fA-F]{6}$/.test(v)) {
        [st.h, st.s, st.v] = hexToHsv(v.toLowerCase());
        commit(v.toLowerCase());
      }
    };
    pop.onclick = e => {
      const q = e.target.closest('[data-q]');
      if (q) {
        const c = q.dataset.q;
        [st.h, st.s, st.v] = hexToHsv(c);
        commit(c);
      }
    };
    if (window.EyeDropper) {
      eyeBtn.hidden = false;
      eyeBtn.onclick = () => new EyeDropper().open().then(res => {
        const c = res.sRGBHex.toLowerCase();
        [st.h, st.s, st.v] = hexToHsv(c);
        commit(c);
      }).catch(() => {});
    }

    function close() { pop.hidden = true; st.anchor = null; }
    doneBtn.onclick = close;
    closeBtn.onclick = close;
    document.addEventListener('pointerdown', e => {
      if (!pop.hidden && !pop.contains(e.target) && e.target !== st.anchor && !st.anchor?.contains(e.target)) {
        close();
      }
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) close(); });

    return {
      open(anchorEl, initialHex, onChange) {
        if (!pop.hidden && st.anchor === anchorEl) return close();
        st.anchor = anchorEl;
        st.cb = onChange;
        [st.h, st.s, st.v] = hexToHsv(initialHex || '#5b46f6');
        pop.hidden = false;
        const r = anchorEl.getBoundingClientRect();
        const pw = Math.min(350, window.innerWidth - 20);
        const ph = pop.offsetHeight || 420;
        let top = r.bottom + 10;
        if (top + ph > window.innerHeight - 10) top = Math.max(10, r.top - ph - 10);
        const left = Math.max(10, Math.min(r.left, window.innerWidth - pw - 10));
        pop.style.top = `${top}px`;
        pop.style.left = `${left}px`;
        paint(initialHex);
      },
      close
    };
  }

  function createDropdown(hostEl, options, initialVal, onChange, ariaLabel = 'Select option') {
    let curVal = initialVal;
    const wrap = document.createElement('div');
    wrap.className = 'neu-dd';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'neu-btn neu-dd-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', ariaLabel);

    const lblSpan = document.createElement('span');
    lblSpan.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    btn.appendChild(lblSpan);
    btn.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>');

    const menu = document.createElement('div');
    menu.className = 'neu-dd-menu';
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;

    function syncLabel() {
      const hit = options.find(o => o[0] === curVal) || options[0];
      lblSpan.textContent = hit ? hit[1] : '';
      menu.querySelectorAll('.neu-dd-opt').forEach(opt => {
        opt.setAttribute('aria-selected', opt.dataset.v === curVal ? 'true' : 'false');
      });
    }

    menu.innerHTML = options.map(([val, text]) => `
      <button type="button" class="neu-dd-opt" role="option" data-v="${val}" aria-selected="${val === curVal}">
        <span>${text}</span>
        <svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>
      </button>
    `).join('');

    function setOpen(open) {
      menu.hidden = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      wrap.classList.toggle('open', open);
    }

    btn.onclick = e => { e.stopPropagation(); setOpen(menu.hidden); };
    menu.onclick = e => {
      const opt = e.target.closest('.neu-dd-opt');
      if (!opt) return;
      curVal = opt.dataset.v;
      syncLabel();
      setOpen(false);
      if (onChange) onChange(curVal);
    };
    document.addEventListener('click', e => { if (!menu.hidden && !wrap.contains(e.target)) setOpen(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) setOpen(false); });

    wrap.appendChild(btn);
    wrap.appendChild(menu);
    hostEl.innerHTML = '';
    hostEl.appendChild(wrap);
    syncLabel();

    return {
      setValue(v) { curVal = v; syncLabel(); },
      getValue: () => curVal
    };
  }

  function createToggle(hostEl, labelText, initialChecked, onChange) {
    let checked = !!initialChecked;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'neu-tgl';
    btn.setAttribute('role', 'switch');
    btn.setAttribute('aria-checked', checked ? 'true' : 'false');
    btn.innerHTML = `<span class="neu-tgl-track"><span class="neu-tgl-knob"></span></span><span class="neu-tgl-lbl">${labelText}</span>`;

    function setChecked(next) {
      checked = !!next;
      btn.setAttribute('aria-checked', checked ? 'true' : 'false');
      btn.classList.toggle('on', checked);
    }

    btn.onclick = () => {
      setChecked(!checked);
      if (onChange) onChange(checked);
    };
    setChecked(checked);
    if (hostEl) {
      hostEl.innerHTML = '';
      hostEl.appendChild(btn);
    }
    return { setChecked, getChecked: () => checked, el: btn };
  }

  function createSlider(hostEl, { label, min = 0, max = 100, step = 1, value = 0, suffix = '', onInput, onCommit }) {
    const decimals = String(step).includes('.') ? String(step).split('.')[1].length : 0;
    const initVal = Number(value);
    let cur = initVal;

    const wrap = document.createElement('div');
    wrap.className = 'neu-sl-item';
    wrap.innerHTML = `
      <div class="neu-sl-head"><span>${label}</span><b class="neu-sl-val"></b></div>
      <div class="neu-sl-track" tabindex="0" role="slider" aria-label="${label}" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${cur}">
        <div class="neu-sl-fill"></div>
        <div class="neu-sl-knob"></div>
      </div>
    `;

    const valEl = wrap.querySelector('.neu-sl-val');
    const track = wrap.querySelector('.neu-sl-track');
    const fill = wrap.querySelector('.neu-sl-fill');
    const knob = wrap.querySelector('.neu-sl-knob');

    function snap(v) {
      const clamped = Math.max(min, Math.min(max, v));
      const stepped = Math.round((clamped - min) / step) * step + min;
      return Number(Math.max(min, Math.min(max, stepped)).toFixed(decimals));
    }

    function render(v) {
      cur = snap(v);
      const pct = max === min ? 0 : ((cur - min) / (max - min)) * 100;
      fill.style.width = `${pct}%`;
      knob.style.left = `${pct}%`;
      valEl.textContent = (decimals ? cur.toFixed(decimals) : String(cur)) + suffix;
      track.setAttribute('aria-valuenow', String(cur));
      return cur;
    }

    function fromClientX(clientX) {
      const r = track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - r.left) / Math.max(1, r.width)));
      const next = render(min + ratio * (max - min));
      if (onInput) onInput(next);
    }

    track.onpointerdown = e => {
      e.preventDefault();
      track.focus({ preventScroll: true });
      track.setPointerCapture(e.pointerId);
      fromClientX(e.clientX);
      track.onpointermove = mv => fromClientX(mv.clientX);
      track.onpointerup = () => {
        track.onpointermove = null;
        if (onCommit) onCommit(cur);
      };
    };
    track.ondblclick = () => {
      const next = render(initVal);
      if (onInput) onInput(next);
      if (onCommit) onCommit(next);
    };
    track.onkeydown = e => {
      const delta = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? step : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -step : 0;
      if (e.key === 'Home') { e.preventDefault(); const n = render(min); onInput?.(n); onCommit?.(n); return; }
      if (e.key === 'End') { e.preventDefault(); const n = render(max); onInput?.(n); onCommit?.(n); return; }
      if (!delta) return;
      e.preventDefault();
      const n = render(cur + delta * (e.shiftKey ? 5 : 1));
      if (onInput) onInput(n);
      if (onCommit) onCommit(n);
    };

    render(cur);
    if (hostEl) {
      hostEl.innerHTML = '';
      hostEl.appendChild(wrap);
    }
    return {
      setValue(v) { render(Number(v)); },
      getValue: () => cur,
      el: wrap
    };
  }

  return { createColorPicker, createDropdown, createToggle, createSlider, hexToHsl, hslToHex };
})();
