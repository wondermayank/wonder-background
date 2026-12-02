/* Wonder Backgrounds — Exporters: JSON, PNG, SVG, Animated GIF89a (pure JS), and MP4 */
window.WonderExport = (() => {
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  }

  function safeName(s) {
    return (s || 'wonder-background').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  function exportJSON(state, width, height) {
    const stops = WonderEngine.getStops(state);
    const payload = {
      name: state.name || state.style,
      style: state.style,
      size: { width, height },
      colors: stops.map(s => s.color),
      stops,
      params: state.params,
      generator: 'Wonder Backgrounds',
      exportedAt: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    downloadBlob(blob, `${safeName(state.style)}-${safeName(state.name)}.json`);
  }

  function exportBatchJSON(styleSlug, list) {
    const payload = {
      style: styleSlug,
      count: list.length,
      generator: 'Wonder Backgrounds',
      exportedAt: new Date().toISOString(),
      presets: list
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    downloadBlob(blob, `${safeName(styleSlug)}-presets-pack-${list.length}.json`);
  }

  function exportPNG(state, width, height, time = 4.2) {
    return new Promise((resolve, reject) => {
      const cv = document.createElement('canvas');
      cv.width = width;
      cv.height = height;
      WonderEngine.renderFrameToCanvas(cv, state, time);
      cv.toBlob(blob => {
        if (!blob) return reject(new Error('PNG export failed'));
        downloadBlob(blob, `${safeName(state.style)}-${safeName(state.name)}-${width}x${height}.png`);
        resolve();
      }, 'image/png', 0.96);
    });
  }

  function exportSVG(state, width, height, time = 4.2) {
    const svgText = WonderEngine.generateSVG(state, width, height, time);
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    downloadBlob(blob, `${safeName(state.style)}-${safeName(state.name)}-${width}x${height}.svg`);
  }

  // Median-cut 256-color quantizer + 15-bit LUT for fast smooth gradient GIFs
  function buildPaletteMedianCut(rgba) {
    const samples = [];
    const stride = Math.max(4, Math.floor((rgba.length / 4) / 2500)) * 4;
    for (let i = 0; i < rgba.length; i += stride) {
      samples.push([rgba[i], rgba[i + 1], rgba[i + 2]]);
    }
    function boxRange(pts) {
      let r0 = 255, r1 = 0, g0 = 255, g1 = 0, b0 = 255, b1 = 0;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (p[0] < r0) r0 = p[0]; if (p[0] > r1) r1 = p[0];
        if (p[1] < g0) g0 = p[1]; if (p[1] > g1) g1 = p[1];
        if (p[2] < b0) b0 = p[2]; if (p[2] > b1) b1 = p[2];
      }
      const dr = r1 - r0, dg = g1 - g0, db = b1 - b0;
      return { axis: dr >= dg && dr >= db ? 0 : (dg >= db ? 1 : 2), span: Math.max(dr, dg, db) };
    }
    const boxes = [samples];
    while (boxes.length < 256) {
      let bestIdx = -1, bestSpan = -1, bestAxis = 0;
      for (let i = 0; i < boxes.length; i++) {
        if (boxes[i].length < 2) continue;
        const { axis, span } = boxRange(boxes[i]);
        if (span > bestSpan) { bestSpan = span; bestIdx = i; bestAxis = axis; }
      }
      if (bestIdx === -1 || bestSpan <= 1) break;
      const b = boxes.splice(bestIdx, 1)[0];
      b.sort((x, y) => x[bestAxis] - y[bestAxis]);
      const mid = b.length >> 1;
      boxes.push(b.slice(0, mid), b.slice(mid));
    }
    const pal = new Uint8Array(256 * 3);
    for (let i = 0; i < boxes.length && i < 256; i++) {
      const b = boxes[i];
      let sr = 0, sg = 0, sb = 0;
      for (let j = 0; j < b.length; j++) { sr += b[j][0]; sg += b[j][1]; sb += b[j][2]; }
      const n = Math.max(1, b.length);
      pal[i * 3] = Math.round(sr / n);
      pal[i * 3 + 1] = Math.round(sg / n);
      pal[i * 3 + 2] = Math.round(sb / n);
    }
    return pal;
  }

  function createPaletteMapper(pal) {
    const lut = new Int16Array(32768).fill(-1);
    return function mapFrame(rgba, w, h) {
      const out = new Uint8Array(w * h);
      const bayer2 = [0, 8, -4, 4];
      for (let y = 0; y < h; y++) {
        const yw = y * w;
        const yb = (y & 1) << 1;
        for (let x = 0; x < w; x++) {
          const idx = (yw + x) * 4;
          const d = bayer2[yb | (x & 1)];
          const r = Math.max(0, Math.min(255, rgba[idx] + d));
          const g = Math.max(0, Math.min(255, rgba[idx + 1] + d));
          const b = Math.max(0, Math.min(255, rgba[idx + 2] + d));
          const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
          let ci = lut[key];
          if (ci < 0) {
            let best = 0, bestDist = 1e9;
            for (let p = 0; p < 256; p++) {
              const dr = r - pal[p * 3], dg = g - pal[p * 3 + 1], db = b - pal[p * 3 + 2];
              const dist = dr * dr + dg * dg + db * db;
              if (dist < bestDist) { bestDist = dist; best = p; if (dist === 0) break; }
            }
            ci = best;
            lut[key] = ci;
          }
          out[yw + x] = ci;
        }
      }
      return out;
    };
  }

  const LZW_HT_SIZE = 16384;
  const lzwKeys = new Int32Array(LZW_HT_SIZE);
  const lzwVals = new Int16Array(LZW_HT_SIZE);

  function encodeLZW(indices, minCodeSize = 8) {
    const clearCode = 1 << minCodeSize;
    const eofCode = clearCode + 1;
    const bytes = [];
    let curByte = 0, curBits = 0;

    function writeBits(code, bits) {
      curByte |= (code << curBits);
      curBits += bits;
      while (curBits >= 8) {
        bytes.push(curByte & 0xff);
        curByte >>= 8;
        curBits -= 8;
      }
    }

    let codeSize = minCodeSize + 1;
    let nextCode = eofCode + 1;

    function resetTable() {
      lzwKeys.fill(-1);
      codeSize = minCodeSize + 1;
      nextCode = eofCode + 1;
    }

    resetTable();
    writeBits(clearCode, codeSize);
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i];
      const key = (prefix << 8) | k;
      let slot = (Math.imul(key, 2654435761) >>> 18) & (LZW_HT_SIZE - 1);
      let hit = -1;
      while (lzwKeys[slot] !== -1) {
        if (lzwKeys[slot] === key) { hit = lzwVals[slot]; break; }
        slot = (slot + 1) & (LZW_HT_SIZE - 1);
      }
      if (hit !== -1) {
        prefix = hit;
      } else {
        writeBits(prefix, codeSize);
        if (nextCode < 4096) {
          lzwKeys[slot] = key;
          lzwVals[slot] = nextCode++;
          if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
        } else {
          writeBits(clearCode, codeSize);
          resetTable();
        }
        prefix = k;
      }
    }
    writeBits(prefix, codeSize);
    writeBits(eofCode, codeSize);
    if (curBits > 0) bytes.push(curByte & 0xff);

    const blocks = new Uint8Array(bytes.length + Math.ceil(bytes.length / 255) + 1);
    let pos = 0;
    for (let i = 0; i < bytes.length; i += 255) {
      const len = Math.min(255, bytes.length - i);
      blocks[pos++] = len;
      for (let j = 0; j < len; j++) blocks[pos++] = bytes[i + j];
    }
    blocks[pos++] = 0;
    return blocks;
  }

  async function exportGIF(state, targetW, targetH, onProgress, startTime = 3.5, opts = {}) {
    const maxEdge = 360;
    const ratio = Math.min(1, maxEdge / Math.max(targetW, targetH));
    const w = Math.max(64, Math.round(targetW * ratio));
    const h = Math.max(64, Math.round(targetH * ratio));
    const duration = Math.max(2, Math.min(10, Number(opts.duration ?? state.params?.duration ?? 4)));
    const frames = Math.min(28, Math.max(12, Math.round(duration * 6)));
    const delayCs = Math.max(4, Math.round((duration / frames) * 100));
    const seamless = opts.seamless !== undefined ? opts.seamless : (state.params?.seamlessLoop !== false);

    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext('2d', { willReadFrequently: true });

    const parts = [];
    const header = [];
    const pushStr = (arr, s) => { for (let i = 0; i < s.length; i++) arr.push(s.charCodeAt(i)); };
    const push16 = (arr, n) => { arr.push(n & 0xff, (n >> 8) & 0xff); };

    pushStr(header, 'GIF89a');
    push16(header, w); push16(header, h);
    header.push(0x70, 0x00, 0x00);
    header.push(0x21, 0xff, 0x0b);
    pushStr(header, 'NETSCAPE2.0');
    header.push(0x03, 0x01, 0x00, 0x00, 0x00);
    parts.push(new Uint8Array(header));

    let sharedPalette = null;
    let mapper = null;
    const speed = Math.max(0.25, Number(state.params?.speed ?? 1.0));

    for (let f = 0; f < frames; f++) {
      const phase = f / frames;
      const t = seamless
        ? WonderEngine.loopTime(phase, startTime, speed)
        : startTime + phase * duration * speed;
      WonderEngine.renderFrameToCanvas(cv, state, t);
      const rgba = ctx.getImageData(0, 0, w, h).data;
      if (!sharedPalette) {
        sharedPalette = buildPaletteMedianCut(rgba);
        mapper = createPaletteMapper(sharedPalette);
      }
      const indices = mapper(rgba, w, h);
      const lzw = encodeLZW(indices, 8);

      const fh = [];
      fh.push(0x21, 0xf9, 0x04, 0x04);
      push16(fh, delayCs);
      fh.push(0x00, 0x00, 0x2c);
      push16(fh, 0); push16(fh, 0); push16(fh, w); push16(fh, h);
      fh.push(0x87);

      parts.push(new Uint8Array(fh), sharedPalette, new Uint8Array([0x08]), lzw);

      if (onProgress) onProgress(Math.round(((f + 1) / frames) * 100));
      await new Promise(r => setTimeout(r, 0));
    }

    parts.push(new Uint8Array([0x3b]));
    const blob = new Blob(parts, { type: 'image/gif' });
    downloadBlob(blob, `${safeName(state.style)}-${safeName(state.name)}-${w}x${h}.gif`);
  }

  async function exportMP4(state, targetW, targetH, onProgress, startTime = 3.5, opts = {}) {
    const maxEdge = 1280;
    const ratio = Math.min(1, maxEdge / Math.max(targetW, targetH));
    const w = Math.max(64, Math.round((targetW * ratio) / 2) * 2);
    const h = Math.max(64, Math.round((targetH * ratio) / 2) * 2);

    const candidates = [
      ['video/mp4', 'mp4'],
      ['video/webm;codecs=vp9', 'webm'],
      ['video/webm', 'webm']
    ].filter(([m]) => window.MediaRecorder && MediaRecorder.isTypeSupported(m));

    if (candidates.length === 0) {
      throw new Error('Video recording is not supported in this browser.');
    }

    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    cv.style.cssText = 'position:fixed;left:-9999px;top:0;width:4px;height:4px;opacity:0.01;pointer-events:none';
    document.body.appendChild(cv);

    const durationSec = Math.max(2, Math.min(10, Number(opts.duration ?? state.params?.duration ?? 4)));
    const fps = Math.max(24, Math.min(60, Number(opts.fps ?? state.params?.fps ?? 30)));
    const seamless = opts.seamless !== undefined ? opts.seamless : (state.params?.seamlessLoop !== false);
    const speed = Math.max(0.25, Number(state.params?.speed ?? 1.0));

    function tryRecord(mime, ext) {
      return new Promise((resolve, reject) => {
        const stream = cv.captureStream(fps);
        const track = stream.getVideoTracks()[0];
        let rec;
        try {
          rec = new MediaRecorder(stream, { mimeType: mime });
        } catch (e) {
          stream.getTracks().forEach(t => t.stop());
          return reject(e);
        }
        const chunks = [];
        let stopped = false;
        const t0 = performance.now();

        rec.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
        rec.onerror = err => {
          stopped = true;
          stream.getTracks().forEach(t => t.stop());
          reject(err);
        };
        rec.onstop = () => {
          stream.getTracks().forEach(t => t.stop());
          const blob = new Blob(chunks, { type: mime });
          if (blob.size < 128) return reject(new Error('Empty recording for ' + mime));
          resolve({ blob, ext, width: w, height: h });
        };

        const initT = seamless ? WonderEngine.loopTime(0, startTime, speed) : startTime;
        WonderEngine.renderFrameToCanvas(cv, state, initT);
        if (track && track.requestFrame) track.requestFrame();
        ext === 'webm' ? rec.start(250) : rec.start();

        function step() {
          if (stopped) return;
          const elapsed = (performance.now() - t0) / 1000;
          const phase = Math.min(1, elapsed / durationSec);
          const t = seamless
            ? WonderEngine.loopTime(phase, startTime, speed)
            : startTime + elapsed * speed;
          WonderEngine.renderFrameToCanvas(cv, state, t);
          if (track && track.requestFrame) track.requestFrame();
          if (onProgress) onProgress(Math.min(99, Math.round(phase * 100)));
          if (elapsed >= durationSec) {
            stopped = true;
            if (onProgress) onProgress(100);
            setTimeout(() => { if (rec.state !== 'inactive') rec.stop(); }, 80);
          } else {
            requestAnimationFrame(() => setTimeout(step, 25));
          }
        }
        requestAnimationFrame(step);
      });
    }

    let lastErr = null;
    try {
      for (const [mime, ext] of candidates) {
        try {
          const res = await tryRecord(mime, ext);
          downloadBlob(res.blob, `${safeName(state.style)}-${safeName(state.name)}-${w}x${h}.${res.ext}`);
          return { ext: res.ext, width: w, height: h };
        } catch (err) {
          lastErr = err;
        }
      }
      throw lastErr || new Error('Video recording failed');
    } finally {
      cv.remove();
    }
  }

  return {
    exportJSON,
    exportBatchJSON,
    exportPNG,
    exportSVG,
    exportGIF,
    exportMP4
  };
})();
