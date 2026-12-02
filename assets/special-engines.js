/* Wonder Backgrounds — 15 Bespoke Procedural Engines (WebGL + 3D Particles + Persian Rugs + ASCII & Pixels + Pressed Flowers + Wasp Nest) */
window.SpecialEngine = (() => {
  const VS = `attribute vec2 a_pos; void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;

  const FS_HEAD = `
precision highp float;
uniform vec2 R, U_CENTER;
uniform float T, S, U_SCALE, U_INT, U_WARP, U_GRAIN, U_ANG, U_DENS, U_EXP, U_VIG, U_BIAS, U_SHARP, U_DITHER;
uniform float U_CA, U_HALATION, U_TILE;
uniform int U_BLEND, U_SUBSTRATE, U_TOP_PASS;
uniform vec3 U_COLS[8];
uniform float U_POS[8];

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  if (U_TILE > 0.5) {
    float per = 6.0 * max(1.0, floor(U_SCALE * 2.0 + 0.5));
    vec2 i0 = mod(i, per), i1 = mod(i + vec2(1.0), per);
    return mix(mix(hash(i0), hash(vec2(i1.x, i0.y)), f.x), mix(hash(vec2(i0.x, i1.y)), hash(i1), f.x), f.y);
  }
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 rot = mat2(0.7986, 0.6018, -0.6018, 0.7986);
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = rot * p * 2.03 + vec2(7.3, 4.1); a *= 0.5; }
  return v;
}
vec2 curl(vec2 p, float t) {
  float e = 0.04;
  float n1 = fbm(p + vec2(0.0, e) + t * 0.07), n2 = fbm(p - vec2(0.0, e) + t * 0.07);
  float n3 = fbm(p + vec2(e, 0.0) - t * 0.06), n4 = fbm(p - vec2(e, 0.0) - t * 0.06);
  return vec2(n1 - n2, -(n3 - n4)) / (2.0 * e);
}
vec2 rot2(vec2 p, float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c) * p; }
vec3 acesFilm(vec3 x) { float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14; return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0); }
float roughSpec(vec3 N, vec3 L, vec2 q, float basePow) {
  float rMap = noise(q * 8.5 + 3.1);
  float pwr = mix(basePow * 0.35, basePow * 1.45, rMap);
  float spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0), pwr);
  float wrap = max(0.0, (dot(N, L) + 0.35) / 1.35);
  return wrap * 0.58 + spec * mix(0.28, 0.78, rMap);
}
float cbrtApprox(float x) { return x >= 0.0 ? pow(max(x, 1e-6), 0.3333333) : -pow(max(-x, 1e-6), 0.3333333); }
vec3 srgbToOklab(vec3 c) {
  vec3 lin = pow(max(c, vec3(0.0)), vec3(2.2));
  float l = cbrtApprox(0.41222147 * lin.r + 0.53633254 * lin.g + 0.05144599 * lin.b);
  float m = cbrtApprox(0.21190350 * lin.r + 0.68069955 * lin.g + 0.10739696 * lin.b);
  float s = cbrtApprox(0.08830246 * lin.r + 0.28171884 * lin.g + 0.62997870 * lin.b);
  return vec3(0.21045426 * l + 0.79361779 * m - 0.00407205 * s, 1.97799850 * l - 2.42859220 * m + 0.45059371 * s, 0.02590404 * l + 0.78277177 * m - 0.80867577 * s);
}
vec3 oklabToSrgb(vec3 lab) {
  float l_ = lab.x + 0.39633778 * lab.y + 0.21580376 * lab.z;
  float m_ = lab.x - 0.10556135 * lab.y - 0.06385417 * lab.z;
  float s_ = lab.x - 0.08948418 * lab.y - 1.29148555 * lab.z;
  float l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
  vec3 lin = vec3(+4.07674166 * l - 3.30771159 * m + 0.23096993 * s, -1.26843800 * l + 2.60975740 * m - 0.34131939 * s, -0.00419609 * l - 0.70341861 * m + 1.70761470 * s);
  return pow(clamp(lin, 0.0, 1.0), vec3(1.0 / 2.2));
}
vec3 mixBlend(vec3 a, vec3 b, float t) {
  t = clamp(t, 0.0, 1.0);
  if (U_BLEND == 2) return pow(mix(pow(max(a, 0.0), vec3(2.2)), pow(max(b, 0.0), vec3(2.2)), t), vec3(1.0 / 2.2));
  if (U_BLEND == 3) return mix(a, b, t);
  return oklabToSrgb(mix(srgbToOklab(a), srgbToOklab(b), t));
}
vec3 pal(float t) {
  t = clamp((clamp(t, 0.0, 1.0) - 0.5 + U_BIAS) * U_SHARP + 0.5, 0.0, 1.0);
  vec3 a = U_COLS[0], b = U_COLS[0];
  float f = 0.0;
  if (t > U_POS[0]) {
    a = U_COLS[7]; b = U_COLS[7];
    for (int i = 0; i < 7; i++) {
      if (t >= U_POS[i] && t <= U_POS[i + 1]) {
        a = U_COLS[i]; b = U_COLS[i + 1];
        f = (t - U_POS[i]) / max(U_POS[i + 1] - U_POS[i], 0.0001);
      }
    }
  }
  return mixBlend(a, b, f);
}
vec3 iridescenceColor(float x) { return 0.5 + 0.5 * cos(6.28318 * (x + vec3(0.0, 0.33, 0.67))); }

void main() {
  vec2 rawU = gl_FragCoord.xy / R;
  if (U_TOP_PASS == 1) {
    rawU.x += (fract(rawU.x * 38.0 * U_DENS) - 0.5) * 0.018;
  } else if (U_TOP_PASS == 2) {
    vec2 dc = rawU - 0.5;
    rawU = 0.5 + dc * (1.0 + 0.08 * dot(dc, dc));
  } else if (U_TOP_PASS == 3) {
    float w1 = sin(length(rawU - U_CENTER) * 32.0 * U_DENS - T * 2.2);
    rawU += normalize(rawU - U_CENTER + 0.0001) * w1 * 0.009;
  } else if (U_TOP_PASS == 4) {
    rawU += (vec2(noise(rawU * 26.0), noise(rawU * 26.0 + 9.2)) - 0.5) * 0.014;
  }
  vec2 p = (rawU * R - U_CENTER * R) / R.y;
  if (U_TILE > 0.5) p = mod(rawU, 1.0) - 0.5;
  vec2 rp = rot2(p, U_ANG);
  vec2 seedOff = vec2(mod(S * 0.73, 37.0), mod(S * 0.37, 29.0));
  vec2 q = rp * U_SCALE + (U_TILE > 0.5 ? vec2(0.0) : seedOff);
  float t = T, v = 0.0;
  vec3 col = vec3(0.0);
  bool customCol = false;
  vec3 L = normalize(vec3(0.45, 0.62, 0.75));
`;

  const FS_TAIL = `
  if (!customCol) col = pal(v);
  if (U_CA > 0.001) {
    float rDist = length(rawU - U_CENTER);
    float caShift = U_CA * 0.045 * rDist;
    if (!customCol) {
      col.r = pal(clamp(v + caShift, 0.0, 1.0)).r;
      col.b = pal(clamp(v - caShift, 0.0, 1.0)).b;
    } else {
      col.r = clamp(col.r + caShift * 0.55, 0.0, 1.0);
      col.b = clamp(col.b - caShift * 0.35, 0.0, 1.0);
    }
  }
  col *= U_EXP;
  float lumPre = dot(col, vec3(0.2126, 0.7152, 0.0722));
  if (U_HALATION > 0.001) {
    col += vec3(1.0, 0.78, 0.56) * (smoothstep(0.55, 1.15, lumPre) * U_HALATION * 0.38);
  }
  col = mix(col, acesFilm(col * 1.18), 0.38);
  float hiDesat = smoothstep(0.75, 1.05, dot(col, vec3(0.299, 0.587, 0.114)));
  col = mix(col, vec3(1.0, 0.98, 0.94), hiDesat * 0.16);
  float vig = clamp(1.0 - U_VIG * 0.6 * dot(rawU - U_CENTER, rawU - U_CENTER) * 2.1, 0.22, 1.0);
  col *= vig * mix(vec3(0.88, 0.93, 1.06), vec3(1.0), vig);
  if (U_TOP_PASS == 1) col += vec3(0.18) * pow(abs(sin(rawU.x * 38.0 * U_DENS * 3.14159)), 10.0);
  else if (U_TOP_PASS == 2) col *= (0.86 + 0.14 * sin(gl_FragCoord.y * 1.6 + T * 4.0)) * (0.92 + 0.08 * sin(gl_FragCoord.x * 2.1));
  else if (U_TOP_PASS == 3) col += U_COLS[7] * pow(max(0.0, sin(length(rawU - U_CENTER) * 32.0 * U_DENS - T * 2.2)), 8.0) * 0.14;
  else if (U_TOP_PASS == 4) col = mix(col, vec3(0.84, 0.89, 0.94), 0.14);
  if (U_SUBSTRATE == 1) col += ((noise(gl_FragCoord.xy * 0.35) * 0.6 + noise(gl_FragCoord.xy * 1.1) * 0.4) - 0.5) * 0.055;
  else if (U_SUBSTRATE == 2) col += step(0.9965, hash(floor(gl_FragCoord.xy * 0.5) + floor(T * 4.0))) * 0.22 + step(0.994, hash(vec2(floor(gl_FragCoord.x * 0.25), floor(T * 3.0)))) * 0.12;
  else if (U_SUBSTRATE == 3) col = mix(col, col + (noise(gl_FragCoord.xy * 0.6) - 0.5) * 0.08, 0.7);
  else if (U_SUBSTRATE == 4) col += (noise(vec2(gl_FragCoord.x * 0.08, gl_FragCoord.y * 1.4)) - 0.5) * 0.065;
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float grainMask = 0.28 + 3.2 * lum * (1.0 - lum);
  float grain = (hash(gl_FragCoord.xy + fract(t) * 31.0) - 0.5) * (0.015 + U_GRAIN * 0.28) * grainMask;
  gl_FragColor = vec4(clamp(col + grain, 0.0, 1.0), 1.0);
}
`;

  const WEBGL_BODIES = {
    'thermal-gradient': `
      vec2 w = q * 1.15;
      w += vec2(fbm(w + t * 0.14), fbm(w - t * 0.12 + 4.3)) * (1.25 * U_WARP);
      float heat = clamp(fbm(w * 1.3 + t * 0.08) * 1.15 * U_INT - length(p) * 0.28, 0.0, 1.0);
      float iso = 1.0 - smoothstep(0.0, 0.045, abs(fract(heat * (7.0 * U_DENS)) - 0.5));
      col = pal(heat) + iso * 0.14 * U_COLS[7];
      customCol = true;
    `,
    'fluted-glass': `
      float ribs = 26.0 * U_DENS;
      float phase = rp.x * ribs;
      float ribCell = fract(phase) - 0.5;
      float refractX = sin(ribCell * 3.14159) * (0.085 * U_WARP);
      vec2 refrUV = rp + vec2(refractX, 0.0);
      vec2 b1 = vec2(0.28 * sin(t * 0.35 + S), 0.18 * cos(t * 0.28));
      vec2 b2 = vec2(-0.26 * cos(t * 0.25), -0.16 * sin(t * 0.32 + S));
      float g1 = exp(-dot(refrUV - b1, refrUV - b1) * (3.2 / max(U_SCALE, 0.3)));
      float g2 = exp(-dot(refrUV - b2, refrUV - b2) * (2.6 / max(U_SCALE, 0.3)));
      float edgeSpec = pow(1.0 - abs(ribCell * 2.0), 6.0) * 0.22;
      float baseField = clamp((g1 * 0.72 + g2 * 0.65 + fbm(refrUV * 1.8 + seedOff) * 0.28) * U_INT, 0.0, 1.0);
      col = pal(baseField) + edgeSpec * U_COLS[7];
      customCol = true;
    `,
    'marbled-paper': `
      vec2 mp = q * 1.3 + curl(q * 0.9, t) * (0.35 * U_WARP);
      float r = length(mp - vec2(0.2 * sin(t * 0.15), 0.15 * cos(t * 0.12)));
      mp.x += sin(mp.y * (5.5 * U_DENS) + t * 0.2) * 0.24 * U_WARP;
      mp.y += cos(mp.x * (4.2 * U_DENS) - t * 0.16) * 0.20 * U_WARP;
      float veins = sin((length(mp) * 7.5 + fbm(mp * 2.2) * 5.0 * U_WARP) - t * 0.25);
      float paperTooth = (noise(gl_FragCoord.xy * 0.45) - 0.5) * 0.04;
      v = clamp((0.5 + 0.5 * veins) * U_INT + 0.1 * sin(r * 8.0) + paperTooth, 0.0, 1.0);
    `,
    'crt-scanlines': `
      vec2 cuv = rawU * 2.0 - 1.0;
      cuv *= 1.0 + 0.12 * dot(cuv, cuv);
      vec2 buv = cuv * 0.5 + 0.5;
      float maskBound = step(0.0, buv.x) * step(buv.x, 1.0) * step(0.0, buv.y) * step(buv.y, 1.0);
      float wave = 0.5 + 0.5 * sin(buv.x * 5.0 * U_SCALE + t * 0.8 + fbm(q * 2.0) * 3.0 * U_WARP);
      float syncBar = exp(-pow(fract(buv.y - t * 0.18) - 0.5, 2.0) * 80.0) * 0.35;
      vec3 base = pal(clamp((wave * 0.8 + syncBar) * U_INT, 0.0, 1.0));
      float scan = 0.74 + 0.26 * sin(gl_FragCoord.y * (1.8 * U_DENS));
      float sub = mod(floor(gl_FragCoord.x), 3.0);
      vec3 grille = sub < 0.5 ? vec3(1.15, 0.88, 0.88) : (sub < 1.5 ? vec3(0.88, 1.15, 0.88) : vec3(0.88, 0.88, 1.15));
      col = base * scan * mix(vec3(1.0), grille, 0.45) * maskBound;
      customCol = true;
    `,
    'crushed-velvet': `
      vec2 w = q * (1.4 * U_DENS);
      float h0 = fbm(w + vec2(noise(w * 2.5 + t * 0.08), noise(w * 2.5 - t * 0.06)) * (1.5 * U_WARP));
      vec2 e = vec2(0.025, 0.0);
      float hx = fbm((w + e) + vec2(noise((w + e) * 2.5 + t * 0.08), noise((w + e) * 2.5)) * (1.5 * U_WARP));
      float hy = fbm((w + e.yx) + vec2(noise((w + e.yx) * 2.5), noise((w + e.yx) * 2.5)) * (1.5 * U_WARP));
      vec3 N = normalize(vec3(h0 - hx, h0 - hy, 0.14));
      float nap = pow(1.0 - abs(dot(N, L)), 2.2) * 0.55 + roughSpec(N, L, w, 16.0) * 0.58;
      v = clamp((nap * U_INT + h0 * 0.22), 0.0, 1.0);
    `,
    'damaged-film': `
      float flicker = 0.92 + 0.08 * sin(t * 24.0 + S);
      float leak1 = exp(-length(rawU - vec2(0.08, 0.5 + 0.2 * sin(t * 0.4))) * 2.4) * 0.95;
      float leak2 = exp(-length(rawU - vec2(0.92, 0.25)) * 2.8) * 0.7;
      float scratchX = floor(rawU.x * 260.0);
      float scratch = step(0.992 - 0.008 * U_DENS, hash(vec2(scratchX, floor(t * 8.0)))) * (0.4 + 0.6 * noise(vec2(rawU.y * 8.0, t * 5.0)));
      float dust = step(0.9965, hash(floor(gl_FragCoord.xy * 0.45) + floor(t * 6.0))) * 0.7;
      float base = clamp((fbm(q * 1.4 + t * 0.08) * 0.45 + leak1 + leak2) * U_INT * flicker, 0.0, 1.0);
      col = pal(base) + (scratch + dust) * 0.45 * U_COLS[7];
      customCol = true;
    `,
    'water-ripples': `
      float sum = 0.0;
      for (int i = 0; i < 4; i++) {
        float fi = float(i);
        vec2 src = vec2(sin(fi * 2.1 + S + t * 0.12) * 0.35, cos(fi * 1.7 + S - t * 0.1) * 0.25);
        float d = length(p - src);
        sum += sin(d * (22.0 * U_DENS) - t * 2.2 + fi) * exp(-d * 1.8);
      }
      float caustic = pow(clamp(0.5 + 0.32 * sum, 0.0, 1.0), 1.8);
      v = clamp((caustic * 0.85 + fbm(q * 1.4) * 0.22) * U_INT, 0.0, 1.0);
    `,
    'iridescent-shades': `
      float slat = fract(rp.y * (14.0 * U_DENS) + 0.05 * sin(t * 0.3));
      float shadeMask = smoothstep(0.05, 0.16, slat) * smoothstep(0.98, 0.84, slat);
      float tilt = slat * 0.7 + fbm(q * 1.4 + t * 0.1) * 0.4 * U_WARP;
      vec3 irr = iridescenceColor(tilt + rp.x * 0.6 + t * 0.06);
      col = mixBlend(pal(clamp(tilt * U_INT, 0.0, 1.0)), irr, 0.48) * (0.25 + 0.85 * shadeMask);
      customCol = true;
    `,
    'foggy-window': `
      float blurBg = fbm(q * 1.2 + t * 0.07);
      float bokeh1 = exp(-dot(p - vec2(-0.25, 0.1), p - vec2(-0.25, 0.1)) * 4.5);
      float bokeh2 = exp(-dot(p - vec2(0.28, -0.08), p - vec2(0.28, -0.08)) * 3.8);
      vec2 dropGrid = rawU * vec2(18.0 * U_DENS, 11.0 * U_DENS);
      vec2 cell = floor(dropGrid), f = fract(dropGrid) - 0.5;
      vec2 jitter = vec2(hash(cell + S), hash(cell * 1.7 + S)) - 0.5;
      float dDrop = length(f - jitter * 0.55);
      float dropMask = smoothstep(0.22, 0.15, dDrop) * step(0.45, hash(cell + 9.2));
      float drip = exp(-abs(f.x - jitter.x * 0.55) * 18.0) * smoothstep(0.0, 0.4, f.y + 0.3) * step(0.75, hash(cell + 3.1));
      float clearAmt = clamp(dropMask + drip * 0.5, 0.0, 1.0);
      float lum = clamp((blurBg * 0.55 + bokeh1 * 0.65 + bokeh2 * 0.55) * U_INT, 0.0, 1.0);
      vec3 frosted = mix(pal(lum * 0.85), vec3(0.84, 0.88, 0.92), 0.25);
      vec3 clearGlass = pal(clamp(lum * 1.25 + 0.15, 0.0, 1.0)) + dropMask * 0.2;
      col = mix(frosted, clearGlass, clearAmt);
      customCol = true;
    `,
    'liquid-metal': `
      vec2 w = q * 0.9;
      float h0 = noise(w + noise(w * 1.5 + t * 0.14) * (1.25 * U_WARP));
      vec2 e = vec2(0.025, 0.0);
      float hx = noise((w + e) + noise((w + e) * 1.5 + t * 0.14) * (1.25 * U_WARP));
      float hy = noise((w + e.yx) + noise((w + e.yx) * 1.5 + t * 0.14) * (1.25 * U_WARP));
      vec3 N = normalize(vec3(h0 - hx, h0 - hy, 0.15));
      float env = 0.5 + 0.5 * sin(N.x * 8.5 + N.y * 6.0 + 1.5);
      v = clamp(pow(env, 1.25) * 0.68 * U_INT + roughSpec(N, L, w, 28.0) * 0.58, 0.0, 1.0);
    `
  };

  function hexToRgbArr(hex) {
    let h = (hex || '#5b46f6').replace('#', '').trim();
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    if (!/^[0-9a-fA-F]{6}$/.test(h)) h = '5b46f6';
    return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
  }
  function hexToRgb255(hex) { return hexToRgbArr(hex).map(v => Math.round(v * 255)); }

  function getStops(state) {
    if (Array.isArray(state.stops) && state.stops.length >= 2) {
      return state.stops.slice(0, 8).map(s => ({ color: s.color, pos: Math.max(0, Math.min(100, Number(s.pos))) })).sort((a, b) => a.pos - b.pos);
    }
    const cols = Array.isArray(state.colors) && state.colors.length >= 2 ? state.colors.slice(0, 8) : ['#0a0618', '#5b21b6', '#e0476a', '#ffd29c'];
    return cols.map((c, i) => ({ color: c, pos: Math.round((i / (cols.length - 1)) * 100) }));
  }

  function lerpStops(stops, t01, bias = 0, sharp = 1) {
    const t = Math.max(0, Math.min(1, (Math.max(0, Math.min(1, t01)) - 0.5 + bias) * sharp + 0.5)) * 100;
    if (t <= stops[0].pos) return hexToRgb255(stops[0].color);
    const last = stops[stops.length - 1];
    if (t >= last.pos) return hexToRgb255(last.color);
    let a = stops[0], b = last;
    for (let i = 0; i < stops.length - 1; i++) {
      if (t >= stops[i].pos && t <= stops[i + 1].pos) { a = stops[i]; b = stops[i + 1]; break; }
    }
    const f = b.pos === a.pos ? 0 : (t - a.pos) / (b.pos - a.pos);
    const ra = hexToRgb255(a.color), rb = hexToRgb255(b.color);
    return [Math.round(ra[0] + (rb[0] - ra[0]) * f), Math.round(ra[1] + (rb[1] - ra[1]) * f), Math.round(ra[2] + (rb[2] - ra[2]) * f)];
  }
  function rgbCss(rgb) { return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`; }
  function rgbHex(rgb) { return '#' + rgb.map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join(''); }

  function mulberry32(a) {
    return () => {
      let t = a += 0x6D2B79F5;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function isCanvas2DStyle(slug) {
    return slug === '3d-particles' || slug === 'persian-rugs' || slug === 'ascii-pixels' || slug === 'pressed-flowers' || slug === 'wasp-nest';
  }

  // Canvas2D Procedural Engines
  function renderCanvas2D(ctx, w, h, state, t) {
    const st = state.style, p = state.params || {}, stops = getStops(state);
    const bias = Number(p.bias ?? 0), sharp = Number(p.sharpness ?? 1);
    const seed = Math.round(Number(p.seed ?? 14));
    const detail = Number(p.detail ?? 1.1);
    const warp = Number(p.warp ?? 0.8);
    const intensity = Number(p.intensity ?? 1.15);
    const cx0 = Number(p.cx ?? 50) / 100, cy0 = Number(p.cy ?? 50) / 100;

    if (st === '3d-particles') {
      const bg = ctx.createRadialGradient(w * cx0, h * cy0, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.7);
      bg.addColorStop(0, stops[1]?.color || stops[0].color);
      bg.addColorStop(1, stops[0].color);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

      const count = Math.min(220, Math.max(40, Math.round(110 * detail)));
      const rand = mulberry32(seed * 97 + 11);
      const pts = [];
      const yaw = t * 0.25 + (Number(p.angle ?? 30) * Math.PI) / 180;
      const pitch = Math.sin(t * 0.18) * 0.25;
      const fov = Math.min(w, h) * 0.85;
      for (let i = 0; i < count; i++) {
        let x = (rand() - 0.5) * 2.2, y = (rand() - 0.5) * 1.6, z = (rand() - 0.5) * 2.2;
        if (p.mode === 'galaxy') {
          const arm = (i % 3) * (Math.PI * 2 / 3) + rand() * 0.6;
          const rad = Math.pow(rand(), 0.7) * 1.1;
          x = Math.cos(arm + rad * 3.2) * rad; z = Math.sin(arm + rad * 3.2) * rad; y = (rand() - 0.5) * 0.25;
        }
        const rx = x * Math.cos(yaw) - z * Math.sin(yaw);
        const rz = x * Math.sin(yaw) + z * Math.cos(yaw);
        const ry = y * Math.cos(pitch) - rz * Math.sin(pitch);
        const fz = y * Math.sin(pitch) + rz * Math.cos(pitch) + 2.1;
        if (fz <= 0.2) continue;
        const sx = w * cx0 + (rx / fz) * fov;
        const sy = h * cy0 + (ry / fz) * fov;
        const sz = Math.max(1.2, (12 / fz) * Number(p.scale ?? 1.0));
        const colIdx = Math.min(1, Math.max(0, 1 - (fz - 0.8) / 2.6));
        pts.push({ sx, sy, fz, sz, col: rgbCss(lerpStops(stops, colIdx, bias, sharp)) });
      }
      pts.sort((a, b) => b.fz - a.fz);
      if (p.mode === 'constellation') {
        ctx.lineWidth = Math.max(0.8, w * 0.0012);
        const maxD = Math.min(w, h) * 0.16;
        for (let i = 0; i < pts.length; i++) {
          for (let j = i + 1; j < pts.length; j++) {
            const d = Math.hypot(pts[i].sx - pts[j].sx, pts[i].sy - pts[j].sy);
            if (d < maxD) {
              ctx.strokeStyle = pts[i].col;
              ctx.globalAlpha = (1 - d / maxD) * 0.35;
              ctx.beginPath(); ctx.moveTo(pts[i].sx, pts[i].sy); ctx.lineTo(pts[j].sx, pts[j].sy); ctx.stroke();
            }
          }
        }
      }
      for (const pt of pts) {
        const dof = Math.abs(pt.fz - 2.1); // 0 = sharp mid-plane, >0.8 = soft bokeh foreground/bg
        if (p.mode === 'confetti') {
          ctx.globalAlpha = Math.min(0.95, 0.35 * intensity + (1 / pt.fz) * 0.45);
          ctx.fillStyle = pt.col;
          ctx.fillRect(pt.sx - pt.sz * 0.5, pt.sy - pt.sz * 0.5, pt.sz, pt.sz * 0.65);
        } else if (dof > 0.65) {
          const blurRad = pt.sz * (1.15 + dof * 0.45);
          const g = ctx.createRadialGradient(pt.sx, pt.sy, 0, pt.sx, pt.sy, blurRad);
          g.addColorStop(0, pt.col);
          g.addColorStop(0.55, pt.col);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = Math.max(0.14, 0.52 - dof * 0.2) * intensity;
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(pt.sx, pt.sy, blurRad, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.globalAlpha = Math.min(0.95, 0.35 * intensity + (1 / pt.fz) * 0.45);
          ctx.fillStyle = pt.col;
          ctx.beginPath(); ctx.arc(pt.sx, pt.sy, pt.sz, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      return;
    }

    if (st === 'persian-rugs') {
      ctx.fillStyle = stops[0].color; ctx.fillRect(0, 0, w, h);
      const pad = Math.min(w, h) * 0.07;
      // Outer ornate guard borders
      [0, 1, 2].forEach(b => {
        const inset = pad * (0.4 + b * 0.45);
        ctx.strokeStyle = stops[Math.min(stops.length - 1, b + 1)].color;
        ctx.lineWidth = Math.max(2, pad * 0.18);
        ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
      });
      const cx = w * cx0, cy = h * cy0;
      const maxR = Math.min(w, h) * 0.36 * Number(p.scale ?? 1.0);
      const petals = Math.max(8, Math.round(12 * detail));
      const rings = Math.max(3, Math.round(5 * detail));
      ctx.save(); ctx.translate(cx, cy); ctx.rotate((Number(p.angle ?? 0) * Math.PI) / 180 + t * 0.05);
      for (let r = rings; r >= 1; r--) {
        const rad = (r / rings) * maxR;
        ctx.fillStyle = rgbCss(lerpStops(stops, r / rings, bias, sharp));
        ctx.strokeStyle = stops[stops.length - 1].color;
        ctx.lineWidth = Math.max(1.2, maxR * 0.015);
        ctx.beginPath();
        for (let i = 0; i <= petals * 2; i++) {
          const a = (i / (petals * 2)) * Math.PI * 2;
          const rr = rad * (i % 2 === 0 ? 1.0 : (p.mode === 'kilim' ? 0.72 : 0.82));
          const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
          i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
      // Woven textile warp/weft grain overlay
      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      const step = Math.max(4, Math.round(Math.min(w, h) / 120));
      for (let y = 0; y < h; y += step * 2) ctx.fillRect(0, y, w, 1);
      for (let x = 0; x < w; x += step * 2) ctx.fillRect(x, 0, 1, h);
      return;
    }

    if (st === 'ascii-pixels') {
      const sets = { hybrid: ' .:-=+*#%@', blocks: ' ░▒▓█', matrix: ' 0101', dots: ' ·•○●◆' };
      const chars = sets[p.mode || 'hybrid'] || sets.hybrid;
      const cell = Math.max(10, Math.round((Math.min(w, h) / 32) / Math.max(0.5, detail)));
      const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
      ctx.font = `700 ${Math.round(cell * 0.85)}px ui-monospace, Menlo, monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let ry = 0; ry < rows; ry++) {
        for (let rx = 0; rx < cols; rx++) {
          const nx = (rx + 0.5) / cols, ny = (ry + 0.5) / rows;
          const v = 0.5 + 0.5 * Math.sin(nx * 6 * Number(p.scale ?? 1) + ny * 4 + seed + t * 0.6 + Math.cos(ny * 5 - t * 0.4) * warp);
          const qv = Math.max(0, Math.min(1, v * intensity));
          ctx.fillStyle = rgbCss(lerpStops(stops, qv * 0.7, bias, sharp));
          ctx.fillRect(rx * cell, ry * cell, cell + 0.5, cell + 0.5);
          const ch = chars[Math.min(chars.length - 1, Math.floor(qv * chars.length))];
          if (ch !== ' ') {
            ctx.fillStyle = rgbCss(lerpStops(stops, Math.min(1, qv * 1.15), bias, sharp));
            ctx.fillText(ch, (rx + 0.5) * cell, (ry + 0.5) * cell);
          }
        }
      }
      return;
    }

    if (st === 'pressed-flowers') {
      ctx.fillStyle = stops[0].color; ctx.fillRect(0, 0, w, h);
      const rand = mulberry32(seed * 131 + 7);
      const count = Math.max(6, Math.round(10 * detail));
      for (let f = 0; f < count; f++) {
        const plane = f < count * 0.3 ? 0 : (f > count * 0.78 ? 2 : 1); // 0=bg soft, 1=mid crisp, 2=fg large
        const fx = w * (0.12 + rand() * 0.76), fy = h * (0.12 + rand() * 0.76);
        const rad = Math.min(w, h) * (plane === 2 ? 0.13 : (plane === 0 ? 0.065 : 0.09)) * (0.85 + rand() * 0.35) * Number(p.scale ?? 1);
        const pet = 5 + Math.floor(rand() * 4);
        const rot = rand() * Math.PI * 2 + Math.sin(t * 0.25 + f) * 0.08;
        ctx.strokeStyle = stops[1]?.color || '#4a6b48';
        ctx.globalAlpha = plane === 0 ? 0.35 : (plane === 2 ? 0.52 : 0.85);
        ctx.lineWidth = Math.max(1.5, rad * (0.05 + rand() * 0.03));
        ctx.beginPath(); ctx.moveTo(fx, fy);
        ctx.quadraticCurveTo(fx + (rand() - 0.5) * rad, fy + rad * 1.2, fx + (rand() - 0.5) * rad * 0.7, fy + rad * 2.2);
        ctx.stroke();
        ctx.save(); ctx.translate(fx, fy); ctx.rotate(rot);
        if (plane !== 1 && ctx.filter !== undefined) ctx.filter = plane === 0 ? 'blur(2.5px)' : 'blur(1.8px)';
        for (let k = 0; k < pet; k++) {
          ctx.rotate((Math.PI * 2) / pet + (rand() - 0.5) * 0.08);
          ctx.globalAlpha = plane === 0 ? 0.42 : (plane === 2 ? 0.58 : 0.76);
          ctx.fillStyle = stops[2 + (f % Math.max(1, stops.length - 2))]?.color || stops[stops.length - 1].color;
          ctx.beginPath();
          ctx.ellipse(rad * 0.55, 0, rad * (0.48 + rand() * 0.08), rad * (0.23 + rand() * 0.05), 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = plane === 1 ? 0.95 : 0.65;
        ctx.fillStyle = stops[stops.length - 1].color;
        ctx.beginPath(); ctx.arc(0, 0, rad * 0.18, 0, Math.PI * 2); ctx.fill();
        if (ctx.filter !== undefined) ctx.filter = 'none';
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      return;
    }

    if (st === 'wasp-nest') {
      ctx.fillStyle = stops[0].color; ctx.fillRect(0, 0, w, h);
      const r = Math.max(16, Math.round((Math.min(w, h) / 14) / Math.max(0.45, detail)));
      const dx = r * 1.5, dy = r * Math.sqrt(3);
      const cols = Math.ceil(w / dx) + 2, rows = Math.ceil(h / dy) + 2;
      const rand = mulberry32(seed * 53 + 19);
      for (let c = -1; c < cols; c++) {
        for (let row = -1; row < rows; row++) {
          const jx = (rand() - 0.5) * r * 0.22 * warp, jy = (rand() - 0.5) * r * 0.22 * warp;
          const x = c * dx + jx;
          const y = row * dy + (c % 2 ? dy * 0.5 : 0) + jy;
          const distCenter = Math.hypot(x / w - cx0, y / h - cy0);
          const v = Math.max(0, Math.min(1, (1 - distCenter * 0.9 + 0.15 * Math.sin(c * 0.5 + row * 0.4 + t * 0.4)) * intensity));
          ctx.fillStyle = rgbCss(lerpStops(stops, v * 0.72, bias, sharp));
          ctx.strokeStyle = rgbCss(lerpStops(stops, Math.min(1, v * 1.15 + 0.15), bias, sharp));
          ctx.lineWidth = Math.max(1.3, r * (0.11 + rand() * 0.06));
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3 + (rand() - 0.5) * 0.05;
            const rk = r * (0.86 + rand() * 0.08);
            const px = x + Math.cos(a) * rk, py = y + Math.sin(a) * rk;
            k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      }
    }
  }

  function createGLContext(cv) {
    const gl = cv.getContext('webgl', { preserveDrawingBuffer: true, antialias: true });
    if (!gl) return null;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, VS); gl.compileShader(vs);
    const progs = new Map(), flatCols = new Float32Array(24), flatPos = new Float32Array(8);

    function getProg(slug) {
      if (progs.has(slug)) return progs.get(slug);
      const body = WEBGL_BODIES[slug] || WEBGL_BODIES['thermal-gradient'];
      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(fs, FS_HEAD + body + FS_TAIL);
      gl.compileShader(fs);
      if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) console.error('Shader error:', slug, gl.getShaderInfoLog(fs));
      const prog = gl.createProgram();
      gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
      const loc = gl.getAttribLocation(prog, 'a_pos');
      const U = {};
      ['R', 'U_CENTER', 'T', 'S', 'U_COLS[0]', 'U_POS[0]', 'U_SCALE', 'U_INT', 'U_WARP', 'U_GRAIN', 'U_ANG', 'U_DENS', 'U_EXP', 'U_VIG', 'U_BIAS', 'U_SHARP', 'U_DITHER', 'U_BLEND', 'U_CA', 'U_HALATION', 'U_TILE', 'U_SUBSTRATE', 'U_TOP_PASS']
        .forEach(n => { U[n] = gl.getUniformLocation(prog, n); });
      const entry = { prog, loc, U };
      progs.set(slug, entry);
      return entry;
    }

    const BLEND_MAP = { oklab: 0, oklch: 1, linear: 2, srgb: 3 };
    const SUB_MAP = { none: 0, paper: 1, dust: 2, frost: 3, brushed: 4 };
    const TOP_MAP = { none: 0, fluted: 1, crt: 2, ripples: 3, foggy: 4 };
    return (state, t) => {
      const { prog, loc, U } = getProg(state.style);
      const p = state.params || {}, stops = getStops(state), last = stops[stops.length - 1];
      for (let i = 0; i < 8; i++) {
        const st = i < stops.length ? stops[i] : last;
        const rgb = hexToRgbArr(st.color);
        flatCols[i * 3] = rgb[0]; flatCols[i * 3 + 1] = rgb[1]; flatCols[i * 3 + 2] = rgb[2];
        flatPos[i] = i < stops.length ? st.pos / 100 : 1.0;
      }
      gl.viewport(0, 0, cv.width, cv.height);
      gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(U.R, cv.width, cv.height);
      gl.uniform2f(U.U_CENTER, Number(p.cx ?? 50) / 100, 1.0 - Number(p.cy ?? 50) / 100);
      gl.uniform1f(U.T, t); gl.uniform1f(U.S, Number(p.seed ?? 14));
      gl.uniform3fv(U['U_COLS[0]'], flatCols); gl.uniform1fv(U['U_POS[0]'], flatPos);
      gl.uniform1f(U.U_SCALE, Number(p.scale ?? 1.0));
      gl.uniform1f(U.U_INT, Number(p.intensity ?? 1.15));
      gl.uniform1f(U.U_WARP, Number(p.warp ?? 0.9));
      gl.uniform1f(U.U_GRAIN, Number(p.grain ?? 0.1));
      gl.uniform1f(U.U_ANG, (Number(p.angle ?? 0) * Math.PI) / 180);
      gl.uniform1f(U.U_DENS, Number(p.detail ?? p.density ?? 1.1));
      gl.uniform1f(U.U_EXP, Number(p.exposure ?? 1.05));
      gl.uniform1f(U.U_VIG, Number(p.vignette ?? 0.2));
      gl.uniform1f(U.U_BIAS, Number(p.bias ?? 0));
      gl.uniform1f(U.U_SHARP, Number(p.sharpness ?? 1.0));
      gl.uniform1f(U.U_DITHER, p.dither === false ? 0.0 : 1.0);
      gl.uniform1i(U.U_BLEND, BLEND_MAP[(p.blend || 'oklab').toLowerCase()] ?? 0);
      gl.uniform1f(U.U_CA, Number(p.aberration ?? 0.22));
      gl.uniform1f(U.U_HALATION, Number(p.halation ?? 0.3));
      gl.uniform1f(U.U_TILE, p.tileable ? 1.0 : 0.0);
      gl.uniform1i(U.U_SUBSTRATE, SUB_MAP[p.substrate || 'none'] ?? 0);
      gl.uniform1i(U.U_TOP_PASS, TOP_MAP[p.topPass || 'none'] ?? 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  function loopTime(phase01, baseTime = 3.5, speed = 1.0) {
    return baseTime + Math.sin(phase01 * Math.PI * 2) * (2.4 * Math.max(0.2, speed));
  }

  let glCanvas = null, glDraw = null, c2dCanvas = null;

  function renderFrameToCanvas(targetCanvas, state, t) {
    if (isCanvas2DStyle(state.style)) {
      renderCanvas2D(targetCanvas.getContext('2d'), targetCanvas.width, targetCanvas.height, state, t);
      return;
    }
    if (!glCanvas) { glCanvas = document.createElement('canvas'); glDraw = createGLContext(glCanvas); }
    if (glDraw) {
      if (glCanvas.width !== targetCanvas.width || glCanvas.height !== targetCanvas.height) {
        glCanvas.width = targetCanvas.width; glCanvas.height = targetCanvas.height;
      }
      glDraw(state, t);
      targetCanvas.getContext('2d').drawImage(glCanvas, 0, 0);
    }
  }

  function snapDataURL(state, w, h, mime = 'image/png', t = 4.2) {
    if (!c2dCanvas) c2dCanvas = document.createElement('canvas');
    c2dCanvas.width = w; c2dCanvas.height = h;
    renderFrameToCanvas(c2dCanvas, state, t);
    return c2dCanvas.toDataURL(mime, 0.9);
  }

  function mount(cv, getState) {
    const st = getState();
    const glDrawFn = isCanvas2DStyle(st.style) ? null : createGLContext(cv);
    const ctx2d = isCanvas2DStyle(st.style) ? cv.getContext('2d') : null;
    let rafId = 0, paused = false, tAccum = 3.5, phase = 0, lastNow = performance.now(), lastDraw = 0;

    function fit() {
      const dpr = Math.min(window.devicePixelRatio || 1, ctx2d ? 1.0 : 1.5);
      const rect = cv.getBoundingClientRect();
      const w = Math.max(320, Math.round(rect.width * dpr));
      const h = Math.max(180, Math.round(rect.height * dpr));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    }
    fit();
    const ro = new ResizeObserver(() => { fit(); drawNow(); });
    ro.observe(cv);

    function currentT(cur) {
      if (cur.params && cur.params.seamlessLoop) {
        return loopTime(phase / Math.max(1, Number(cur.params.duration ?? 4)), 3.5, Number(cur.params.speed ?? 1));
      }
      return tAccum;
    }
    function drawNow() {
      const cur = getState(), t = currentT(cur);
      if (ctx2d) renderCanvas2D(ctx2d, cv.width, cv.height, cur, t);
      else if (glDrawFn) glDrawFn(cur, t);
    }
    function loop(now) {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      const cur = getState();
      if (!paused) {
        tAccum += dt * Number(cur.params?.speed ?? 1.0);
        phase = (phase + dt) % Math.max(1, Number(cur.params?.duration ?? 4));
      }
      if (!ctx2d || (now - lastDraw) >= 55) { lastDraw = now; drawNow(); }
      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    return {
      drawNow,
      getTime: () => currentT(getState()),
      setPaused(v) { paused = v; },
      isPaused: () => paused,
      destroy() { cancelAnimationFrame(rafId); ro.disconnect(); }
    };
  }

  function generateSVG(state, w, h, t = 4.2) {
    const st = state.style, p = state.params || {}, stops = getStops(state);
    const bias = Number(p.bias ?? 0), sharp = Number(p.sharpness ?? 1);
    const seed = Math.round(Number(p.seed ?? 14));
    const detail = Number(p.detail ?? 1.1);
    const warp = Number(p.warp ?? 0.8);
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    if (st === '3d-particles') {
      const rand = mulberry32(seed * 97 + 11), count = Math.min(200, Math.max(40, Math.round(110 * detail)));
      const yaw = t * 0.25 + (Number(p.angle ?? 30) * Math.PI) / 180, pitch = Math.sin(t * 0.18) * 0.25, fov = Math.min(w, h) * 0.85;
      const cx0 = Number(p.cx ?? 50) / 100, cy0 = Number(p.cy ?? 50) / 100;
      let circles = '';
      for (let i = 0; i < count; i++) {
        let x = (rand() - 0.5) * 2.2, y = (rand() - 0.5) * 1.6, z = (rand() - 0.5) * 2.2;
        const rx = x * Math.cos(yaw) - z * Math.sin(yaw), rz = x * Math.sin(yaw) + z * Math.cos(yaw);
        const ry = y * Math.cos(pitch) - rz * Math.sin(pitch), fz = y * Math.sin(pitch) + rz * Math.cos(pitch) + 2.1;
        if (fz <= 0.2) continue;
        const sx = w * cx0 + (rx / fz) * fov, sy = h * cy0 + (ry / fz) * fov, sz = Math.max(1.5, (12 / fz) * Number(p.scale ?? 1));
        const fill = rgbHex(lerpStops(stops, Math.min(1, Math.max(0, 1 - (fz - 0.8) / 2.6)), bias, sharp));
        circles += `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sz.toFixed(1)}" fill="${fill}" opacity="0.82"/>`;
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><radialGradient id="bg" cx="${cx0 * 100}%" cy="${cy0 * 100}%" r="70%"><stop offset="0%" stop-color="${stops[1]?.color || stops[0].color}"/><stop offset="100%" stop-color="${stops[0].color}"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#bg)"/>${circles}</svg>`;
    }

    if (st === 'wasp-nest') {
      const r = Math.max(18, Math.round((Math.min(w, h) / 14) / Math.max(0.45, detail)));
      const dx = r * 1.5, dy = r * Math.sqrt(3), cols = Math.ceil(w / dx) + 2, rows = Math.ceil(h / dy) + 2;
      const rand = mulberry32(seed * 53 + 19), cx0 = Number(p.cx ?? 50) / 100, cy0 = Number(p.cy ?? 50) / 100;
      let polys = '';
      for (let c = -1; c < cols; c++) {
        for (let row = -1; row < rows; row++) {
          const x = c * dx + (rand() - 0.5) * r * 0.18 * warp;
          const y = row * dy + (c % 2 ? dy * 0.5 : 0) + (rand() - 0.5) * r * 0.18 * warp;
          const v = Math.max(0, Math.min(1, (1 - Math.hypot(x / w - cx0, y / h - cy0) * 0.9) * Number(p.intensity ?? 1.1)));
          const fill = rgbHex(lerpStops(stops, v * 0.72, bias, sharp)), stroke = rgbHex(lerpStops(stops, Math.min(1, v * 1.15 + 0.15), bias, sharp));
          const pts = [];
          for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; pts.push(`${(x + Math.cos(a) * r * 0.9).toFixed(1)},${(y + Math.sin(a) * r * 0.9).toFixed(1)}`); }
          polys += `<polygon points="${pts.join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${(r * 0.14).toFixed(1)}"/>`;
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${stops[0].color}"/>${polys}</svg>`;
    }

    if (st === 'ascii-pixels') {
      const sets = { hybrid: ' .:-=+*#%@', blocks: ' ░▒▓█', matrix: ' 0101', dots: ' ·•○●◆' };
      const chars = sets[p.mode || 'hybrid'] || sets.hybrid;
      const cell = Math.max(12, Math.round((Math.min(w, h) / 32) / Math.max(0.5, detail)));
      const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
      let els = '';
      for (let ry = 0; ry < rows; ry++) {
        for (let rx = 0; rx < cols; rx++) {
          const nx = (rx + 0.5) / cols, ny = (ry + 0.5) / rows;
          const v = 0.5 + 0.5 * Math.sin(nx * 6 * Number(p.scale ?? 1) + ny * 4 + seed + t * 0.6 + Math.cos(ny * 5 - t * 0.4) * warp);
          const qv = Math.max(0, Math.min(1, v * Number(p.intensity ?? 1.15)));
          const bg = rgbHex(lerpStops(stops, qv * 0.7, bias, sharp));
          els += `<rect x="${rx * cell}" y="${ry * cell}" width="${cell + 1}" height="${cell + 1}" fill="${bg}"/>`;
          const ch = chars[Math.min(chars.length - 1, Math.floor(qv * chars.length))];
          if (ch !== ' ') {
            const fg = rgbHex(lerpStops(stops, Math.min(1, qv * 1.15), bias, sharp));
            els += `<text x="${((rx + 0.5) * cell).toFixed(1)}" y="${((ry + 0.5) * cell).toFixed(1)}" fill="${fg}">${esc(ch)}</text>`;
          }
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><g font-family="ui-monospace,Menlo,monospace" font-weight="700" font-size="${Math.round(cell * 0.85)}" text-anchor="middle" dominant-baseline="central">${els}</g></svg>`;
    }

    // Pure-vector layered mesh & optical blur SVG (zero embedded raster PNG)
    const ang = ((Number(p.angle ?? 35)) * Math.PI) / 180;
    const cx0 = Number(p.cx ?? 50), cy0 = Number(p.cy ?? 50);
    const scale = Number(p.scale ?? 1.0), grain = Number(p.grain ?? 0.08);
    const x1 = (50 - Math.cos(ang) * 50).toFixed(1), y1 = (50 - Math.sin(ang) * 50).toFixed(1);
    const x2 = (50 + Math.cos(ang) * 50).toFixed(1), y2 = (50 + Math.sin(ang) * 50).toFixed(1);
    const stopTags = stops.map(s => `<stop offset="${s.pos}%" stop-color="${s.color}"/>`).join('');
    let radDefs = '', blobs = '';
    stops.forEach((s, i) => {
      const a = seed * 1.9 + i * 2.15 + t * 0.16;
      const bx = Math.max(8, Math.min(92, cx0 + Math.cos(a) * (24 + warp * 14)));
      const by = Math.max(8, Math.min(92, cy0 + Math.sin(a * 1.25) * (22 + warp * 14)));
      radDefs += `<radialGradient id="rg${i}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${s.color}" stop-opacity="0.88"/><stop offset="100%" stop-color="${s.color}" stop-opacity="0"/></radialGradient>`;
      blobs += `<ellipse cx="${(w * bx / 100).toFixed(1)}" cy="${(h * by / 100).toFixed(1)}" rx="${(w * (0.28 + 0.12 * scale)).toFixed(1)}" ry="${(h * (0.28 + 0.12 * scale)).toFixed(1)}" fill="url(#rg${i})"/>`;
    });
    const blurSd = Math.round(Math.min(w, h) * 0.06);
    const grainDef = grain > 0.01 ? `<filter id="fg"><feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>` : '';
    const grainRect = grain > 0.01 ? `<rect width="${w}" height="${h}" filter="url(#fg)" opacity="${Math.min(0.22, grain * 0.45).toFixed(2)}" style="mix-blend-mode:overlay"/>` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="bg" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">${stopTags}</linearGradient>${radDefs}<filter id="mb" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${blurSd}"/></filter>${grainDef}</defs><rect width="${w}" height="${h}" fill="url(#bg)"/><g filter="url(#mb)">${blobs}</g>${grainRect}</svg>`;
  }

  return { isCanvas2DStyle, getStops, lerpStops, loopTime, mount, renderFrameToCanvas, snapDataURL, generateSVG };
})();
window.WonderEngine = window.SpecialEngine;
