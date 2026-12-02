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

  // Pure-JS ISO-BMFF H.264 MP4 Muxer for WebCodecs VideoEncoder
  function buildMP4Box(type, ...chunks) {
    let bodyLen = 0;
    for (const c of chunks) bodyLen += c.byteLength;
    const out = new Uint8Array(8 + bodyLen);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, 8 + bodyLen);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    let off = 8;
    for (const c of chunks) {
      out.set(c instanceof Uint8Array ? c : new Uint8Array(c), off);
      off += c.byteLength;
    }
    return out;
  }
  function u32(n) { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n >>> 0); return b; }
  function u16(n) { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, n & 0xffff); return b; }
  function u8(...vals) { return new Uint8Array(vals); }
  function asciiBytes(s) { return Uint8Array.from(s, c => c.charCodeAt(0)); }

  function muxH264ToMP4(chunks, avcC, width, height, fps) {
    const timescale = 90000;
    const sampleDur = Math.round(timescale / fps);
    const totalDur = chunks.length * sampleDur;
    let mdatSize = 0;
    for (const ch of chunks) mdatSize += ch.data.byteLength;

    const ftyp = buildMP4Box('ftyp', asciiBytes('isom'), u32(512), asciiBytes('isomiso2avc1mp41'));

    const mdatHeader = new Uint8Array(8);
    new DataView(mdatHeader.buffer).setUint32(0, 8 + mdatSize);
    mdatHeader.set(asciiBytes('mdat'), 4);

    // Precompute mdat sample offsets (ftyp + 8-byte mdatHeader)
    let curOff = ftyp.byteLength + 8;
    const stszEntries = new Uint8Array(chunks.length * 4);
    const stszDv = new DataView(stszEntries.buffer);
    const stcoEntries = new Uint8Array(chunks.length * 4);
    const stcoDv = new DataView(stcoEntries.buffer);
    const syncSamples = [];
    chunks.forEach((ch, idx) => {
      stszDv.setUint32(idx * 4, ch.data.byteLength);
      stcoDv.setUint32(idx * 4, curOff);
      curOff += ch.data.byteLength;
      if (ch.isKey) syncSamples.push(idx + 1);
    });

    const mvhd = buildMP4Box('mvhd',
      u32(0), u32(0), u32(0), u32(timescale), u32(totalDur),
      u32(0x00010000), u16(0x0100), new Uint8Array(10),
      u32(0x00010000), u32(0), u32(0), u32(0), u32(0x00010000), u32(0), u32(0), u32(0), u32(0x40000000),
      new Uint8Array(24), u32(2)
    );
    const tkhd = buildMP4Box('tkhd',
      u32(3), u32(0), u32(0), u32(1), u32(0), u32(totalDur),
      new Uint8Array(8), u16(0), u16(0), u16(0), u16(0),
      u32(0x00010000), u32(0), u32(0), u32(0), u32(0x00010000), u32(0), u32(0), u32(0), u32(0x40000000),
      u32(width << 16), u32(height << 16)
    );
    const mdhd = buildMP4Box('mdhd', u32(0), u32(0), u32(0), u32(timescale), u32(totalDur), u16(0x55c4), u16(0));
    const hdlr = buildMP4Box('hdlr', u32(0), u32(0), asciiBytes('vide'), new Uint8Array(12), asciiBytes('VideoHandler\0'));
    const vmhd = buildMP4Box('vmhd', u32(1), u16(0), u16(0), u16(0), u16(0));
    const dref = buildMP4Box('dref', u32(0), u32(1), buildMP4Box('url ', u32(1)));
    const dinf = buildMP4Box('dinf', dref);
    const avcCBox = buildMP4Box('avcC', avcC);
    const avc1 = buildMP4Box('avc1',
      new Uint8Array(6), u16(1), new Uint8Array(16),
      u16(width), u16(height), u32(0x00480000), u32(0x00480000), u32(0), u16(1),
      new Uint8Array(32), u16(0x0018), u16(0xffff), avcCBox
    );
    const stsd = buildMP4Box('stsd', u32(0), u32(1), avc1);
    const stts = buildMP4Box('stts', u32(0), u32(1), u32(chunks.length), u32(sampleDur));
    const stssBuf = new Uint8Array(syncSamples.length * 4);
    const stssDv = new DataView(stssBuf.buffer);
    syncSamples.forEach((s, i) => stssDv.setUint32(i * 4, s));
    const stss = buildMP4Box('stss', u32(0), u32(syncSamples.length), stssBuf);
    const stsc = buildMP4Box('stsc', u32(0), u32(1), u32(1), u32(1), u32(1));
    const stsz = buildMP4Box('stsz', u32(0), u32(0), u32(chunks.length), stszEntries);
    const stco = buildMP4Box('stco', u32(0), u32(chunks.length), stcoEntries);
    const stbl = buildMP4Box('stbl', stsd, stts, stss, stsc, stsz, stco);
    const minf = buildMP4Box('minf', vmhd, dinf, stbl);
    const mdia = buildMP4Box('mdia', mdhd, hdlr, minf);
    const trak = buildMP4Box('trak', tkhd, mdia);
    const moov = buildMP4Box('moov', mvhd, trak);

    const parts = [ftyp, mdatHeader, ...chunks.map(c => c.data), moov];
    return new Blob(parts, { type: 'video/mp4' });
  }

  async function tryWebCodecsH264(cv, state, w, h, durationSec, fps, seamless, startTime, speed, onProgress) {
    if (typeof VideoEncoder !== 'function' || typeof VideoFrame !== 'function') return null;
    const codecs = ['avc1.4d002a', 'avc1.42001f', 'avc1.42E01E'];
    let chosen = null;
    for (const codec of codecs) {
      try {
        const sup = await VideoEncoder.isConfigSupported({ codec, width: w, height: h, bitrate: 4500000, framerate: fps, avc: { format: 'avc' } });
        if (sup && sup.supported) { chosen = codec; break; }
      } catch {}
    }
    if (!chosen) return null;

    const encoded = [];
    let avcC = null;
    let encErr = null;
    const encoder = new VideoEncoder({
      output(chunk, meta) {
        if (!avcC && meta?.decoderConfig?.description) {
          avcC = new Uint8Array(meta.decoderConfig.description);
        }
        const buf = new Uint8Array(chunk.byteLength);
        chunk.copyTo(buf);
        encoded.push({ data: buf, isKey: chunk.type === 'key' });
      },
      error(e) { encErr = e; }
    });

    encoder.configure({ codec: chosen, width: w, height: h, bitrate: 4500000, framerate: fps, avc: { format: 'avc' } });
    const totalFrames = Math.min(180, Math.max(24, Math.round(durationSec * fps)));
    const frameUs = Math.round(1000000 / fps);
    for (let i = 0; i < totalFrames; i++) {
      if (encErr) throw encErr;
      const phase = i / totalFrames;
      const t = seamless ? WonderEngine.loopTime(phase, startTime, speed) : startTime + phase * durationSec * speed;
      WonderEngine.renderFrameToCanvas(cv, state, t);
      const vf = new VideoFrame(cv, { timestamp: i * frameUs, duration: frameUs });
      encoder.encode(vf, { keyFrame: i % Math.round(fps) === 0 });
      vf.close();
      if (onProgress && i % 3 === 0) onProgress(Math.min(95, Math.round(((i + 1) / totalFrames) * 95)));
      if (i % 6 === 0) await new Promise(r => setTimeout(r, 0));
    }
    await encoder.flush();
    encoder.close();
    if (encErr || !avcC || encoded.length === 0) return null;
    if (onProgress) onProgress(100);
    return { blob: muxH264ToMP4(encoded, avcC, w, h, fps), ext: 'mp4', width: w, height: h };
  }

  async function exportMP4(state, targetW, targetH, onProgress, startTime = 3.5, opts = {}) {
    const maxEdge = 1280;
    const ratio = Math.min(1, maxEdge / Math.max(targetW, targetH));
    const w = Math.max(64, Math.round((targetW * ratio) / 2) * 2);
    const h = Math.max(64, Math.round((targetH * ratio) / 2) * 2);

    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    cv.style.cssText = 'position:fixed;left:-9999px;top:0;width:4px;height:4px;opacity:0.01;pointer-events:none';
    document.body.appendChild(cv);

    const durationSec = Math.max(2, Math.min(10, Number(opts.duration ?? state.params?.duration ?? 4)));
    const fps = Math.max(24, Math.min(60, Number(opts.fps ?? state.params?.fps ?? 30)));
    const seamless = opts.seamless !== undefined ? opts.seamless : (state.params?.seamlessLoop !== false);
    const speed = Math.max(0.25, Number(state.params?.speed ?? 1.0));

    try {
      // 1. Try native H.264 MP4 via WebCodecs + ISO-BMFF muxer first
      try {
        const wcRes = await tryWebCodecsH264(cv, state, w, h, durationSec, fps, seamless, startTime, speed, onProgress);
        if (wcRes) {
          downloadBlob(wcRes.blob, `${safeName(state.style)}-${safeName(state.name)}-${w}x${h}.mp4`);
          return { ext: 'mp4', width: w, height: h };
        }
      } catch {}

      // 2. Fallback to MediaRecorder
      const candidates = [
        ['video/mp4', 'mp4'],
        ['video/webm;codecs=vp9', 'webm'],
        ['video/webm', 'webm']
      ].filter(([m]) => window.MediaRecorder && MediaRecorder.isTypeSupported(m));

      if (candidates.length === 0) {
        throw new Error('Video recording is not supported in this browser.');
      }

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

  function copyPNG(state, width, height, time = 4.2) {
    return new Promise((resolve, reject) => {
      if (!navigator.clipboard || !window.ClipboardItem) {
        return reject(new Error('Clipboard image copy is not supported in this browser context.'));
      }
      const cv = document.createElement('canvas');
      cv.width = width;
      cv.height = height;
      WonderEngine.renderFrameToCanvas(cv, state, time);
      cv.toBlob(async blob => {
        if (!blob) return reject(new Error('Failed to encode PNG for clipboard'));
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          resolve();
        } catch (err) {
          reject(err);
        }
      }, 'image/png');
    });
  }

  async function copySVG(state, width, height, time = 4.2) {
    const svgText = WonderEngine.generateSVG(state, width, height, time);
    await navigator.clipboard.writeText(svgText);
    return svgText.length;
  }

  // Pure-JS STORE ZIP Archive Builder (zero external dependencies)
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function buildZipBlob(files) {
    const enc = new TextEncoder();
    const locals = [];
    const centrals = [];
    let offset = 0;
    for (const f of files) {
      const nameBytes = enc.encode(f.name);
      const data = f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data);
      const crc = crc32(data);

      const lh = new Uint8Array(30 + nameBytes.length);
      const ldv = new DataView(lh.buffer);
      ldv.setUint32(0, 0x04034b50, true);
      ldv.setUint16(4, 20, true);
      ldv.setUint16(8, 0, true);
      ldv.setUint32(14, crc, true);
      ldv.setUint32(18, data.length, true);
      ldv.setUint32(22, data.length, true);
      ldv.setUint16(26, nameBytes.length, true);
      lh.set(nameBytes, 30);
      locals.push(lh, data);

      const ch = new Uint8Array(46 + nameBytes.length);
      const cdv = new DataView(ch.buffer);
      cdv.setUint32(0, 0x02014b50, true);
      cdv.setUint16(4, 20, true);
      cdv.setUint16(6, 20, true);
      cdv.setUint32(16, crc, true);
      cdv.setUint32(20, data.length, true);
      cdv.setUint32(24, data.length, true);
      cdv.setUint16(28, nameBytes.length, true);
      cdv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      centrals.push(ch);

      offset += lh.length + data.length;
    }
    let cdSize = 0;
    for (const c of centrals) cdSize += c.length;
    const eocd = new Uint8Array(22);
    const edv = new DataView(eocd.buffer);
    edv.setUint32(0, 0x06054b50, true);
    edv.setUint16(8, files.length, true);
    edv.setUint16(10, files.length, true);
    edv.setUint32(12, cdSize, true);
    edv.setUint32(16, offset, true);
    return new Blob([...locals, ...centrals, eocd], { type: 'application/zip' });
  }

  function renderPNGBytes(state, w, h, time) {
    return new Promise((resolve, reject) => {
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      WonderEngine.renderFrameToCanvas(cv, state, time);
      cv.toBlob(async b => {
        if (!b) return reject(new Error(`Failed rendering ${w}x${h}`));
        resolve(new Uint8Array(await b.arrayBuffer()));
      }, 'image/png', 0.94);
    });
  }

  async function exportZIPPack(state, time = 4.2, onProgress) {
    const enc = new TextEncoder();
    const specs = [
      ['desktop-4k-3840x2160.png', 3840, 2160],
      ['iphone-1170x2532.png', 1170, 2532],
      ['square-1080x1080.png', 1080, 1080],
      ['og-banner-1200x630.png', 1200, 630]
    ];
    const files = [];
    for (let i = 0; i < specs.length; i++) {
      const [name, w, h] = specs[i];
      if (onProgress) onProgress(Math.round(((i + 0.5) / 5) * 90));
      files.push({ name, data: await renderPNGBytes(state, w, h, time) });
    }
    const stops = WonderEngine.getStops(state);
    files.push({ name: 'vector.svg', data: enc.encode(WonderEngine.generateSVG(state, 1920, 1080, time)) });
    files.push({
      name: 'preset.json',
      data: enc.encode(JSON.stringify({
        name: state.name || state.style,
        style: state.style,
        colors: stops.map(s => s.color),
        stops,
        params: state.params,
        generator: 'Wonder Backgrounds'
      }, null, 2))
    });
    if (onProgress) onProgress(100);
    const zipBlob = buildZipBlob(files);
    downloadBlob(zipBlob, `${safeName(state.style)}-${safeName(state.name)}-pack.zip`);
  }

  function exportPaletteCard(state, time = 4.2) {
    return new Promise((resolve, reject) => {
      const W = 1200, H = 900;
      const cv = document.createElement('canvas');
      cv.width = W; cv.height = H;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#e8edf5';
      ctx.fillRect(0, 0, W, H);

      const art = document.createElement('canvas');
      art.width = 1080; art.height = 560;
      WonderEngine.renderFrameToCanvas(art, state, time);

      // Rounded shadow card + artwork
      ctx.save();
      ctx.shadowColor = 'rgba(130, 145, 175, 0.45)';
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 14;
      ctx.fillStyle = '#eef2f9';
      ctx.beginPath();
      ctx.roundRect(60, 56, 1080, 560, 32);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(60, 56, 1080, 560, 32);
      ctx.clip();
      ctx.drawImage(art, 60, 56, 1080, 560);
      ctx.restore();

      // Title & metadata
      ctx.fillStyle = '#1d2233';
      ctx.font = '700 40px Inter, system-ui, sans-serif';
      ctx.fillText(state.name || state.style, 64, 686);
      ctx.fillStyle = '#5c6685';
      ctx.font = '600 22px Inter, system-ui, sans-serif';
      ctx.fillText(`Wonder Backgrounds · ${state.style}`, 64, 722);

      // Swatches row
      const stops = WonderEngine.getStops(state);
      const swGap = Math.min(180, Math.floor(1080 / stops.length));
      stops.forEach((s, i) => {
        const sx = 64 + i * swGap;
        ctx.save();
        ctx.shadowColor = 'rgba(130, 145, 175, 0.45)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 6;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(sx + 32, 796, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#1d2233';
        ctx.font = '700 18px ui-monospace, Menlo, monospace';
        ctx.fillText(s.color.toUpperCase(), sx + 74, 802);
      });

      cv.toBlob(blob => {
        if (!blob) return reject(new Error('Palette card export failed'));
        downloadBlob(blob, `${safeName(state.style)}-${safeName(state.name)}-palette-card.png`);
        resolve();
      }, 'image/png', 0.96);
    });
  }

  function exportPosterPNG(state, width, height, time = 4.2, poster = {}) {
    return new Promise((resolve, reject) => {
      const cv = document.createElement('canvas');
      cv.width = width; cv.height = height;
      WonderEngine.renderFrameToCanvas(cv, state, time);
      const ctx = cv.getContext('2d');
      const title = (poster.title || state.name || 'Wonder Backgrounds').trim();
      const sub = (poster.subtitle || '').trim();
      const align = poster.align || 'center';
      const weight = poster.weight || '800';
      const color = poster.color || '#ffffff';

      const padX = Math.round(width * 0.08);
      const x = align === 'left' ? padX : (align === 'right' ? width - padX : width / 2);
      const titleSize = Math.round(Math.min(width, height) * 0.082);
      const subSize = Math.round(titleSize * 0.36);

      ctx.save();
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color;
      ctx.shadowColor = color.toLowerCase() === '#ffffff' ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.45)';
      ctx.shadowBlur = Math.round(titleSize * 0.25);
      ctx.font = `${weight} ${titleSize}px Inter, system-ui, sans-serif`;
      const yBase = sub ? height * 0.45 : height * 0.5;
      ctx.fillText(title, x, yBase, width - padX * 2);

      if (sub) {
        ctx.font = `500 ${subSize}px Inter, system-ui, sans-serif`;
        ctx.globalAlpha = 0.88;
        ctx.fillText(sub, x, yBase + titleSize * 0.95, width - padX * 2);
      }
      ctx.restore();

      cv.toBlob(blob => {
        if (!blob) return reject(new Error('Poster PNG export failed'));
        downloadBlob(blob, `${safeName(state.style)}-${safeName(state.name)}-poster-${width}x${height}.png`);
        resolve();
      }, 'image/png', 0.96);
    });
  }

  return {
    exportJSON,
    exportBatchJSON,
    exportPNG,
    exportSVG,
    exportGIF,
    exportMP4,
    copyPNG,
    copySVG,
    exportZIPPack,
    exportPaletteCard,
    exportPosterPNG
  };
})();
