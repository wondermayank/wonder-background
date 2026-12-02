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
    const payload = {
      name: state.name || state.style,
      style: state.style,
      size: { width, height },
      colors: state.colors,
      params: state.params,
      generator: 'Wonder Backgrounds',
      exportedAt: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    downloadBlob(blob, `${safeName(state.style)}-${safeName(state.name)}.json`);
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

    let dict = new Int32Array(4096 * 256); // flat hash/trie? Simpler: Map per code or Int32 pair
    let codeSize = minCodeSize + 1;
    let nextCode = eofCode + 1;
    const table = new Map();

    function resetTable() {
      table.clear();
      codeSize = minCodeSize + 1;
      nextCode = eofCode + 1;
    }

    writeBits(clearCode, codeSize);
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i];
      const key = (prefix << 8) | k;
      const hit = table.get(key);
      if (hit !== undefined) {
        prefix = hit;
      } else {
        writeBits(prefix, codeSize);
        if (nextCode < 4096) {
          table.set(key, nextCode++);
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

    // Split into GIF sub-blocks (max 255 bytes each)
    const subBlocks = [];
    for (let i = 0; i < bytes.length; i += 255) {
      const chunk = bytes.slice(i, i + 255);
      subBlocks.push(chunk.length, ...chunk);
    }
    subBlocks.push(0);
    return subBlocks;
  }

  async function exportGIF(state, targetW, targetH, onProgress, startTime = 3.5) {
    // Scale to aspect-preserved max 420px edge so GIF encoding completes in ~1s
    const maxEdge = 420;
    const ratio = Math.min(1, maxEdge / Math.max(targetW, targetH));
    const w = Math.max(64, Math.round(targetW * ratio));
    const h = Math.max(64, Math.round(targetH * ratio));
    const frames = 22;
    const delayCs = 8; // 80ms per frame (~12.5 fps)

    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext('2d', { willReadFrequently: true });

    const out = [];
    const pushStr = s => { for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); };
    const push16 = n => { out.push(n & 0xff, (n >> 8) & 0xff); };

    // Header + Logical Screen Descriptor
    pushStr('GIF89a');
    push16(w); push16(h);
    out.push(0x70, 0x00, 0x00);

    // Netscape 2.0 infinite loop extension
    out.push(0x21, 0xff, 0x0b);
    pushStr('NETSCAPE2.0');
    out.push(0x03, 0x01, 0x00, 0x00, 0x00);

    let sharedPalette = null;
    let mapper = null;
    const speed = Math.max(0.25, Number(state.params?.speed ?? 1.0));

    for (let f = 0; f < frames; f++) {
      const t = startTime + (f / frames) * 3.0 * speed;
      WonderEngine.renderFrameToCanvas(cv, state, t);
      const rgba = ctx.getImageData(0, 0, w, h).data;
      if (!sharedPalette) {
        sharedPalette = buildPaletteMedianCut(rgba);
        mapper = createPaletteMapper(sharedPalette);
      }
      const indices = mapper(rgba, w, h);
      const lzw = encodeLZW(indices, 8);

      // Graphic Control Extension
      out.push(0x21, 0xf9, 0x04, 0x04);
      push16(delayCs);
      out.push(0x00, 0x00);

      // Image Descriptor + Local Color Table (256 colors)
      out.push(0x2c);
      push16(0); push16(0); push16(w); push16(h);
      out.push(0x87);
      for (let i = 0; i < sharedPalette.length; i++) out.push(sharedPalette[i]);

      out.push(0x08);
      for (let i = 0; i < lzw.length; i++) out.push(lzw[i]);

      if (onProgress) onProgress(Math.round(((f + 1) / frames) * 100));
      await new Promise(r => setTimeout(r, 0));
    }

    out.push(0x3b);
    const blob = new Blob([new Uint8Array(out)], { type: 'image/gif' });
    downloadBlob(blob, `${safeName(state.style)}-${safeName(state.name)}-${w}x${h}.gif`);
  }

  async function exportMP4(state, targetW, targetH, onProgress, startTime = 3.5) {
    // Cap video dimension at 1920px max edge for reliable hardware/software MediaRecorder encoding
    const maxEdge = 1920;
    const ratio = Math.min(1, maxEdge / Math.max(targetW, targetH));
    // Ensure even dimensions for H.264/MP4 codecs
    const w = Math.max(64, Math.round((targetW * ratio) / 2) * 2);
    const h = Math.max(64, Math.round((targetH * ratio) / 2) * 2);

    const mp4Types = [
      'video/mp4;codecs=avc1.42E01E',
      'video/mp4;codecs=avc1',
      'video/mp4'
    ];
    const webmTypes = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    let mime = mp4Types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
    let ext = 'mp4';
    if (!mime) {
      mime = webmTypes.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
      ext = 'webm';
    }
    if (!mime) throw new Error('Video recording is not supported in this browser.');

    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const durationSec = 4;
    const stream = cv.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
    const chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };

    return new Promise((resolve, reject) => {
      let stopped = false;
      const t0 = performance.now();
      const speed = Math.max(0.25, Number(state.params?.speed ?? 1.0));

      rec.onstop = () => {
        const blob = new Blob(chunks, { type: mime });
        downloadBlob(blob, `${safeName(state.style)}-${safeName(state.name)}-${w}x${h}.${ext}`);
        resolve({ ext, width: w, height: h });
      };
      rec.onerror = err => reject(err);

      WonderEngine.renderFrameToCanvas(cv, state, startTime);
      rec.start(120);

      function step(now) {
        if (stopped) return;
        const elapsed = (now - t0) / 1000;
        const t = startTime + elapsed * speed;
        WonderEngine.renderFrameToCanvas(cv, state, t);
        if (onProgress) onProgress(Math.min(99, Math.round((elapsed / durationSec) * 100)));
        if (elapsed >= durationSec) {
          stopped = true;
          if (onProgress) onProgress(100);
          rec.stop();
        } else {
          requestAnimationFrame(step);
        }
      }
      requestAnimationFrame(step);
    });
  }

  return {
    exportJSON,
    exportPNG,
    exportSVG,
    exportGIF,
    exportMP4
  };
})();
