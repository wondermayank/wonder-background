/* Wonder Backgrounds — Multi-Engine Studio Renderer
   Fast per-style WebGL shader compilation + 2-8 Multi-Stop OKLab/OKLCH/Linear/sRGB blending + Focal Center + Bias/Sharpness + Ordered Dither + Seamless Loop + Vector SVG */
window.WonderEngine = (() => {
  const VS = `attribute vec2 a_pos; void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;

  const FS_HEAD = `
precision highp float;
uniform vec2 R, U_CENTER;
uniform float T, S, U_SCALE, U_INT, U_WARP, U_GRAIN, U_ANG, U_DENS, U_EXP, U_VIG, U_BIAS, U_SHARP, U_DITHER;
uniform float U_CA, U_HALATION, U_TILE;
uniform int U_BLEND, U_SUBSTRATE, U_TOP_PASS;
uniform vec3 U_COLS[8];
uniform float U_POS[8];

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  if (U_TILE > 0.5) {
    float per = 6.0 * max(1.0, floor(U_SCALE * 2.0 + 0.5));
    vec2 i0 = mod(i, per);
    vec2 i1 = mod(i + vec2(1.0), per);
    return mix(
      mix(hash(i0), hash(vec2(i1.x, i0.y)), f.x),
      mix(hash(vec2(i0.x, i1.y)), hash(i1), f.x),
      f.y
    );
  }
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  // ~37 deg irrational octave rotation to break Perlin grid axes
  mat2 rot = mat2(0.7986, 0.6018, -0.6018, 0.7986);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(7.3, 4.1);
    a *= 0.5;
  }
  return v;
}
vec2 curl(vec2 p, float t) {
  float e = 0.04;
  float n1 = fbm(p + vec2(0.0, e) + t * 0.07);
  float n2 = fbm(p - vec2(0.0, e) + t * 0.07);
  float n3 = fbm(p + vec2(e, 0.0) - t * 0.06);
  float n4 = fbm(p - vec2(e, 0.0) - t * 0.06);
  return vec2(n1 - n2, -(n3 - n4)) / (2.0 * e);
}
vec2 rot2(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c) * p;
}
float heightFn(vec2 w, float t) {
  return noise(w + noise(w * 1.35 + t * 0.1) * (1.1 * U_WARP)) * 0.72 + noise(w * 2.2 - t * 0.06) * 0.28;
}
vec3 calcNormal(vec2 w, float t) {
  vec2 e = vec2(0.03, 0.0);
  return normalize(vec3(
    heightFn(w - e, t) - heightFn(w + e, t),
    heightFn(w - e.yx, t) - heightFn(w + e.yx, t),
    0.18 / max(U_WARP, 0.25)
  ));
}
float roughSpec(vec3 N, vec3 L, vec2 q, float basePow) {
  float rMap = noise(q * 8.5 + 3.1);
  float pwr = mix(basePow * 0.35, basePow * 1.45, rMap);
  float spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0), pwr);
  float wrap = max(0.0, (dot(N, L) + 0.35) / 1.35);
  return wrap * 0.58 + spec * mix(0.28, 0.78, rMap);
}

float cbrtApprox(float x) {
  return x >= 0.0 ? pow(max(x, 1e-6), 0.3333333) : -pow(max(-x, 1e-6), 0.3333333);
}
vec3 srgbToOklab(vec3 c) {
  vec3 lin = pow(max(c, vec3(0.0)), vec3(2.2));
  float l = cbrtApprox(0.41222147 * lin.r + 0.53633254 * lin.g + 0.05144599 * lin.b);
  float m = cbrtApprox(0.21190350 * lin.r + 0.68069955 * lin.g + 0.10739696 * lin.b);
  float s = cbrtApprox(0.08830246 * lin.r + 0.28171884 * lin.g + 0.62997870 * lin.b);
  return vec3(
    0.21045426 * l + 0.79361779 * m - 0.00407205 * s,
    1.97799850 * l - 2.42859220 * m + 0.45059371 * s,
    0.02590404 * l + 0.78277177 * m - 0.80867577 * s
  );
}
vec3 oklabToSrgb(vec3 lab) {
  float l_ = lab.x + 0.39633778 * lab.y + 0.21580376 * lab.z;
  float m_ = lab.x - 0.10556135 * lab.y - 0.06385417 * lab.z;
  float s_ = lab.x - 0.08948418 * lab.y - 1.29148555 * lab.z;
  float l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
  vec3 lin = vec3(
    +4.07674166 * l - 3.30771159 * m + 0.23096993 * s,
    -1.26843800 * l + 2.60975740 * m - 0.34131939 * s,
    -0.00419609 * l - 0.70341861 * m + 1.70761470 * s
  );
  return pow(clamp(lin, 0.0, 1.0), vec3(1.0 / 2.2));
}
vec3 mixOklab(vec3 a, vec3 b, float t) {
  return oklabToSrgb(mix(srgbToOklab(a), srgbToOklab(b), clamp(t, 0.0, 1.0)));
}
vec3 mixOklch(vec3 a, vec3 b, float t) {
  vec3 la = srgbToOklab(a), lb = srgbToOklab(b);
  float c1 = length(la.yz), c2 = length(lb.yz);
  float h1 = atan(la.z, la.y), h2 = atan(lb.z, lb.y);
  float dh = mod(h2 - h1 + 3.14159265, 6.2831853) - 3.14159265;
  float h = h1 + dh * clamp(t, 0.0, 1.0);
  float c = mix(c1, c2, clamp(t, 0.0, 1.0));
  float L = mix(la.x, lb.x, clamp(t, 0.0, 1.0));
  return oklabToSrgb(vec3(L, c * cos(h), c * sin(h)));
}
vec3 mixBlend(vec3 a, vec3 b, float t) {
  t = clamp(t, 0.0, 1.0);
  if (U_BLEND == 1) return mixOklch(a, b, t);
  if (U_BLEND == 2) return pow(mix(pow(max(a, 0.0), vec3(2.2)), pow(max(b, 0.0), vec3(2.2)), t), vec3(1.0 / 2.2));
  if (U_BLEND == 3) return mix(a, b, t);
  return mixOklab(a, b, t);
}
vec3 pal(float t) {
  t = clamp((clamp(t, 0.0, 1.0) - 0.5 + U_BIAS) * U_SHARP + 0.5, 0.0, 1.0);
  vec3 a = U_COLS[0];
  vec3 b = U_COLS[0];
  float f = 0.0;
  if (t > U_POS[0]) {
    a = U_COLS[7];
    b = U_COLS[7];
    for (int i = 0; i < 7; i++) {
      if (t >= U_POS[i] && t <= U_POS[i + 1]) {
        a = U_COLS[i];
        b = U_COLS[i + 1];
        f = (t - U_POS[i]) / max(U_POS[i + 1] - U_POS[i], 0.0001);
      }
    }
  }
  return mixBlend(a, b, f);
}
vec3 acesFilm(vec3 x) {
  float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
vec3 iridescenceColor(float x) {
  return 0.5 + 0.5 * cos(6.28318 * (x + vec3(0.0, 0.33, 0.67)));
}
float bayer4(vec2 xy) {
  float x = mod(floor(xy.x), 4.0);
  float y = mod(floor(xy.y), 4.0);
  float i = x + y * 4.0;
  if (i < 0.5) return 0.0 / 16.0;
  if (i < 1.5) return 8.0 / 16.0;
  if (i < 2.5) return 2.0 / 16.0;
  if (i < 3.5) return 10.0 / 16.0;
  if (i < 4.5) return 12.0 / 16.0;
  if (i < 5.5) return 4.0 / 16.0;
  if (i < 6.5) return 14.0 / 16.0;
  if (i < 7.5) return 6.0 / 16.0;
  if (i < 8.5) return 3.0 / 16.0;
  if (i < 9.5) return 11.0 / 16.0;
  if (i < 10.5) return 1.0 / 16.0;
  if (i < 11.5) return 9.0 / 16.0;
  if (i < 12.5) return 15.0 / 16.0;
  if (i < 13.5) return 7.0 / 16.0;
  if (i < 14.5) return 13.0 / 16.0;
  return 5.0 / 16.0;
}

void main() {
  vec2 rawU = gl_FragCoord.xy / R;
  if (U_TOP_PASS == 1) {
    float rib = fract(rawU.x * 38.0 * U_DENS);
    rawU.x += (rib - 0.5) * 0.018;
  } else if (U_TOP_PASS == 2) {
    vec2 dc = rawU - 0.5;
    rawU = 0.5 + dc * (1.0 + 0.08 * dot(dc, dc));
  } else if (U_TOP_PASS == 3) {
    float w1 = sin(length(rawU - U_CENTER) * 32.0 * U_DENS - T * 2.2);
    rawU += normalize(rawU - U_CENTER + 0.0001) * w1 * 0.009;
  } else if (U_TOP_PASS == 4) {
    rawU += (vec2(noise(rawU * 26.0), noise(rawU * 26.0 + 9.2)) - 0.5) * 0.014;
  }
  vec2 u = clamp(rawU - (U_CENTER - 0.5) * 0.65, 0.0, 1.0);
  vec2 p = (rawU * R - U_CENTER * R) / R.y;
  if (U_TILE > 0.5) p = mod(rawU, 1.0) - 0.5;
  vec2 rp = rot2(p, U_ANG);
  vec2 seedOff = vec2(mod(S * 0.73, 37.0), mod(S * 0.37, 29.0));
  vec2 q = rp * U_SCALE + (U_TILE > 0.5 ? vec2(0.0) : seedOff);
  float t = T;
  float v = 0.0;
  vec3 col = vec3(0.0);
  bool customCol = false;
  vec3 L = normalize(vec3(0.45, 0.62, 0.75));
`;

  const FS_TAIL = `
  if (!customCol) col = pal(v);
  // Radial Chromatic Aberration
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
  // Warm Highlight Halation + ACES roll-off
  float lumPre = dot(col, vec3(0.2126, 0.7152, 0.0722));
  if (U_HALATION > 0.001) {
    float hal = smoothstep(0.55, 1.15, lumPre) * U_HALATION * 0.38;
    col += vec3(1.0, 0.78, 0.56) * hal;
  }
  col = mix(col, acesFilm(col * 1.18), 0.42);
  float hiDesat = smoothstep(0.75, 1.05, dot(col, vec3(0.299, 0.587, 0.114)));
  col = mix(col, vec3(1.0, 0.98, 0.94), hiDesat * 0.16);
  // Realistic shadow/highlight grading (cool shadow tint instead of flat black)
  float vig = clamp(1.0 - U_VIG * 0.62 * dot(rawU - U_CENTER, rawU - U_CENTER) * 2.1, 0.22, 1.0);
  vec3 shadowTint = mix(vec3(0.88, 0.93, 1.06), vec3(1.0), vig);
  col *= vig * shadowTint;
  // 2-Layer Optical Top Pass finish
  if (U_TOP_PASS == 1) {
    float ribSpec = pow(abs(sin(rawU.x * 38.0 * U_DENS * 3.14159)), 10.0);
    col += vec3(0.18) * ribSpec;
  } else if (U_TOP_PASS == 2) {
    float scan = 0.86 + 0.14 * sin(gl_FragCoord.y * 1.6 + T * 4.0);
    float grille = 0.92 + 0.08 * sin(gl_FragCoord.x * 2.1);
    col *= scan * grille;
  } else if (U_TOP_PASS == 3) {
    float caus = pow(max(0.0, sin(length(rawU - U_CENTER) * 32.0 * U_DENS - T * 2.2)), 8.0);
    col += U_COLS[7] * caus * 0.14;
  } else if (U_TOP_PASS == 4) {
    col = mix(col, vec3(0.84, 0.89, 0.94), 0.14);
  }
  // Physical Substrate Overlays
  if (U_SUBSTRATE == 1) {
    float fib = (noise(gl_FragCoord.xy * 0.35) * 0.6 + noise(gl_FragCoord.xy * 1.1) * 0.4) - 0.5;
    col += fib * 0.055;
  } else if (U_SUBSTRATE == 2) {
    float speck = step(0.9965, hash(floor(gl_FragCoord.xy * 0.5) + floor(T * 4.0)));
    float scratch = step(0.994, hash(vec2(floor(gl_FragCoord.x * 0.25), floor(T * 3.0)))) * 0.12;
    col += speck * 0.22 + scratch;
  } else if (U_SUBSTRATE == 3) {
    float frost = (noise(gl_FragCoord.xy * 0.6) - 0.5) * 0.08;
    col = mix(col, col + frost, 0.7);
  } else if (U_SUBSTRATE == 4) {
    float brush = (noise(vec2(gl_FragCoord.x * 0.08, gl_FragCoord.y * 1.4)) - 0.5) * 0.065;
    col += brush;
  }
  // Luminance-aware 35mm film grain (strongest in midtones)
  float outLum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float grainMask = 0.28 + 3.2 * outLum * (1.0 - outLum);
  float dith = U_DITHER > 0.5 ? (bayer4(gl_FragCoord.xy) - 0.5) * (3.0 / 255.0) : 0.0;
  float grain = (hash(gl_FragCoord.xy + fract(t) * 31.0) - 0.5) * (0.014 + U_GRAIN * 0.24) * grainMask;
  gl_FragColor = vec4(clamp(col + dith + grain, 0.0, 1.0), 1.0);
}
`;

  const STYLE_BODIES = {
    'edge-glow': `
      vec2 edge = abs(rawU - U_CENTER) * 2.0;
      float d = max(edge.x, edge.y);
      float ring = pow(clamp(d, 0.0, 1.0), 2.1 / max(U_SCALE, 0.3));
      float wv = fbm(vec2(q.x * 2.1, q.y * 2.1 + t * 0.16)) * 0.46 * U_WARP;
      v = clamp(ring * U_INT + wv * (0.35 + 0.65 * ring) - 0.12, 0.0, 1.0);
    `,
    'bloomhaze': `
      vec2 c1p = vec2(sin(t * 0.2 + S) * 0.24, cos(t * 0.17 + S) * 0.18);
      vec2 c2p = vec2(cos(t * 0.15 + S * 2.0) * 0.28, sin(t * 0.22) * 0.22);
      float b1 = exp(-dot(p - c1p, p - c1p) * (3.0 / max(U_SCALE, 0.3)));
      float b2 = exp(-dot(p - c2p, p - c2p) * (2.5 / max(U_SCALE, 0.3)));
      float haze = fbm(q * 1.4 + t * 0.08) * U_WARP;
      v = clamp((b1 * 0.65 + b2 * 0.6 + haze * 0.35) * U_INT, 0.0, 1.0);
      col = mixOklab(pal(v), U_COLS[7], clamp(pow(b1 + b2, 2.0) * 0.35 * U_INT, 0.0, 0.85));
      customCol = true;
    `,
    'light-beam': `
      float x = rp.x * 1.15 + fbm(q * 1.8 + t * 0.12) * 0.32 * U_WARP - 0.08 * sin(t * 0.35);
      float beam = exp(-x * x * (7.5 / max(U_SCALE, 0.35)));
      float shaft2 = exp(-pow((rp.x - 0.32) * 2.4, 2.0)) * 0.45;
      v = clamp((beam + shaft2) * 0.85 * U_INT + fbm(q + t * 0.06) * 0.25, 0.0, 1.0);
    `,
    'animated-backgrounds': `
      vec2 w = q * 0.72;
      w += vec2(noise(w * 1.9 + t * 0.18), noise(w * 1.9 - t * 0.16 + 4.2)) * (1.25 * U_WARP);
      v = smoothstep(0.12, 0.88, noise(w * 1.45 + t * 0.1) * 0.7 + noise(w * 2.9 - t * 0.08) * 0.3) * U_INT;
    `,
    'dreamor': `
      float r = length(p - vec2(0.0, -0.1));
      float planet = smoothstep(0.38, 0.36, r);
      float rim = exp(-abs(r - 0.37) * 24.0) * (0.65 + 0.35 * sin(atan(p.y + 0.1, p.x) * 2.0 + t * 0.4));
      float neb = fbm(q * 1.8 + t * 0.08) * U_WARP;
      v = clamp(neb * 0.65 + rim * 0.9 * U_INT - planet * 0.35, 0.0, 1.0);
    `,
    'curtains': `
      float pleats = sin(q.x * 7.5 * U_DENS + fbm(vec2(q.x * 2.5, t * 0.18)) * 3.0 * U_WARP + t * 0.3);
      float fold = 0.5 + 0.5 * pleats;
      float sheen = pow(fold, 2.2) * (0.65 + 0.35 * (1.0 - u.y));
      v = clamp((u.y * 0.55 + sheen * 0.65) * U_INT, 0.0, 1.0);
    `,
    'aurorix': `
      vec2 cw = q * 0.78 + curl(q * 0.85, t) * (0.22 * U_WARP);
      vec3 N = calcNormal(cw, t);
      v = clamp(roughSpec(N, L, cw, 32.0) * 1.12 * U_INT, 0.0, 1.0);
    `,
    'etherial': `
      vec3 N = calcNormal(q * 0.8, t);
      float rib = exp(-abs(sin(q.x * 3.5 + fbm(q * 1.4 + t * 0.12) * 3.0 * U_WARP)) * 4.5);
      float spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0), 28.0);
      float dust = step(0.992, hash(floor(gl_FragCoord.xy * 0.5) + floor(t * 2.0)));
      v = clamp((rib * 0.75 + spec * 0.55) * U_INT + dust * 0.5, 0.0, 1.0);
    `,
    'chromatica': `
      vec3 N = calcNormal(q * 0.74, t);
      float l = clamp(dot(N, L), 0.0, 1.0);
      float spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0), 24.0);
      vec3 film = iridescenceColor(l * 1.25 + heightFn(q * 0.74, t) + t * 0.05);
      col = mix(pal(clamp(l * U_INT, 0.0, 1.0)), film, 0.55) + spec * 0.35 * U_INT;
      customCol = true;
    `,
    'flow-mesh': `
      vec2 cw = q + curl(q * 1.2, t) * (0.42 * U_WARP);
      v = fbm(cw + t * 0.08) * 1.1 + u.x * 0.25 - 0.1;
      v = clamp(v * U_INT, 0.0, 1.0);
    `,
    'flora': `
      float a = atan(p.y, p.x);
      float r = length(p);
      float petals = 0.5 + 0.5 * sin(a * 5.0 * U_DENS + fbm(q * 2.0 + t * 0.15) * 3.2 * U_WARP);
      float glow = exp(-r * 1.9 / max(U_SCALE, 0.4));
      v = clamp((petals * 0.55 + glow * 0.65) * U_INT, 0.0, 1.0);
    `,
    'elysian': `
      float arch = smoothstep(0.45, 0.1, abs(p.x)) * smoothstep(-0.35, 0.45, p.y);
      float soft = fbm(q * 1.1 + t * 0.06) * U_WARP;
      v = clamp((u.y * 0.5 + arch * 0.35 + soft * 0.35) * U_INT, 0.0, 1.0);
    `,
    'spectral': `
      float d = length(p * vec2(1.0, 1.0));
      v = 0.5 + 0.5 * sin(6.28318 * (d * 1.3 * U_DENS - t * 0.06 + fbm(q * 2.0) * 0.28 * U_WARP));
      v = clamp(v * U_INT, 0.0, 1.0);
    `,
    'high-exposure-gradients': `
      float w = fbm(q * 1.3 + t * 0.12) * U_WARP;
      float streak = exp(-pow((rp.x + rp.y * 0.4 - 0.08 + w * 0.35) * 3.0, 2.0));
      v = clamp((0.35 + w * 0.45 + streak * 0.75) * U_INT, 0.0, 1.0);
      col = mix(pal(v), vec3(1.0), clamp(pow(streak, 2.0) * 0.65 * U_INT, 0.0, 0.92));
      customCol = true;
    `,
    'burst': `
      float a = atan(p.y, p.x), r = length(p);
      v = 0.5 + 0.5 * sin(a * (3.0 * U_DENS) + log(r + 0.025) * 3.0 - t * 0.55 + fbm(q * 2.0) * 2.8 * U_WARP);
      v = clamp(v * U_INT, 0.0, 1.0);
    `,
    'horizon': `
      float hor = exp(-abs(rawU.y - (1.0 - U_CENTER.y) - fbm(vec2(q.x * 1.6, t * 0.05)) * 0.08 * U_WARP) * 6.5);
      v = clamp((hor * 0.85 + (1.0 - rawU.y) * 0.35) * U_INT, 0.0, 1.0);
    `,
    'iridescence': `
      vec3 N = calcNormal(q * 0.74, t);
      float l = clamp(dot(N, L), 0.0, 1.0);
      float spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0), 24.0);
      vec3 film = iridescenceColor(l * 1.25 + heightFn(q * 0.74, t) * 1.6 + t * 0.05);
      col = mix(pal(clamp(l * U_INT, 0.0, 1.0)), film, 0.48) + spec * 0.35 * U_INT;
      customCol = true;
    `,
    'nebuluxe': `
      vec3 N = calcNormal(q * 0.72, t);
      float l = dot(N, L);
      float spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0), 26.0);
      float fog = fbm(q * 1.6 - t * 0.08) * 0.32 * U_WARP;
      v = clamp((l * 0.75 + spec * 0.6 + fog) * U_INT, 0.0, 1.0);
    `,
    'aurora': `
      float a = fbm(vec2(q.x * 2.2, t * 0.12)) * U_WARP;
      float curtain = exp(-pow((rawU.y - (1.0 - U_CENTER.y) - a * 0.34) * 3.4, 2.0)) * 1.05;
      float rays = fbm(vec2(q.x * 9.0 * U_DENS, q.y * 0.5 + t * 0.14)) * 0.28;
      v = clamp((curtain + rays) * U_INT, 0.0, 1.0);
    `,
    'nocturne': `
      float hill1 = smoothstep(0.0, 0.02, rawU.y - (0.28 + 0.08 * sin(u.x * 4.5 + S) + fbm(vec2(u.x * 3.0, 1.0)) * 0.08));
      float stars = step(0.994, hash(floor(gl_FragCoord.xy * 0.55))) * hill1;
      float mist = fbm(q * 1.8 + t * 0.05) * 0.45 * U_WARP;
      v = clamp((u.y * 0.45 + mist) * hill1 * U_INT + stars * 0.9, 0.0, 1.0);
    `,
    'perplex': `
      float facet = abs(sin(q.x * 3.5 + q.y * 1.5)) * 0.45 + fbm(q * 2.0) * 0.4;
      float beam = exp(-pow((rp.x * 0.8 + rp.y * 0.5) * 3.2, 2.0)) * 0.75;
      v = clamp((facet * 0.5 + beam) * U_INT, 0.0, 1.0);
    `,
    'portals': `
      float a = atan(p.y, p.x), d = length(p);
      v = pow(0.5 + 0.5 * sin(d * 18.0 * U_DENS - a * 2.0 + t * 0.45 + fbm(q * 2.0) * 2.0 * U_WARP), 2.0);
      v = clamp(v * U_INT, 0.0, 1.0);
    `,
    'plasma': `
      v = 0.5 + 0.5 * sin(q.x * 3.2 + t * 0.35 + sin(q.y * 3.0 + t * 0.25) * 2.0 + fbm(q * 2.0) * 3.0 * U_WARP);
      v = clamp(v * U_INT, 0.0, 1.0);
    `,
    'prismal': `
      vec3 N = calcNormal(q * 0.74, t);
      float l = clamp(dot(N, L), 0.0, 1.0);
      float spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0), 24.0);
      vec3 film = iridescenceColor(l * 1.25 + heightFn(q * 0.74, t) + t * 0.05);
      col = mix(pal(clamp(l * U_INT, 0.0, 1.0)), film, 0.62) + spec * 0.35 * U_INT;
      customCol = true;
    `,
    'reverie': `
      float hor = clamp(1.0 - U_CENTER.y, 0.2, 0.8);
      if (rawU.y < hor) {
        float z = 0.25 / max(hor - rawU.y, 0.015);
        vec2 grid = vec2(p.x * z, z + t * 0.8);
        float gx = smoothstep(0.06, 0.0, abs(fract(grid.x * 1.2) - 0.5));
        float gz = smoothstep(0.08, 0.0, abs(fract(grid.y * 0.5) - 0.5));
        float g = max(gx, gz) * exp(-z * 0.08);
        v = clamp((0.25 + g * 0.8) * U_INT, 0.0, 1.0);
      } else {
        float glow = exp(-(rawU.y - hor) * 6.0);
        v = clamp((glow * 0.8 + fbm(q * 1.5 + t * 0.05) * 0.35) * U_INT, 0.0, 1.0);
      }
    `,
    'swirl': `
      float r = length(p);
      float ang = atan(p.y, p.x) + r * 3.2 * U_WARP - t * 0.35;
      vec2 sw = vec2(cos(ang), sin(ang)) * r * 2.2 * U_SCALE;
      vec3 N = calcNormal(sw, t);
      float spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0), 20.0);
      v = clamp((0.5 + 0.5 * sin(sw.x * 2.5 + sw.y * 2.0) + spec * 0.5) * 0.8 * U_INT, 0.0, 1.0);
    `,
    'smoke': `
      vec2 w = q * 1.85;
      w += curl(w * 0.9, t) * (0.38 * U_WARP);
      v = fbm(w + fbm(w + t * 0.12) * 0.65 * U_WARP) * 1.32 - 0.14;
      v = clamp(v * U_INT, 0.0, 1.0);
    `,
    'smudge': `
      vec2 dir = vec2(cos(U_ANG), sin(U_ANG));
      vec2 st = q * vec2(0.7, 2.4);
      float sm = fbm(st + dir * fbm(st * 1.8 + t * 0.08) * 1.8 * U_WARP);
      v = clamp(sm * 1.2 * U_INT, 0.0, 1.0);
    `,
    'serenox': `
      float wave1 = 0.34 + 0.09 * sin(q.x * 2.2 + t * 0.12) + fbm(vec2(q.x * 1.3, 1.0)) * 0.14 * U_WARP;
      float wave2 = 0.58 + 0.07 * cos(q.x * 1.7 - t * 0.09) + fbm(vec2(q.x * 2.0, 3.0)) * 0.12 * U_WARP;
      float l1 = smoothstep(wave1 - 0.12, wave1 + 0.12, u.y);
      float l2 = smoothstep(wave2 - 0.14, wave2 + 0.14, u.y);
      v = clamp((l1 * 0.45 + l2 * 0.45 + fbm(q * 2.5 + t * 0.06) * 0.22) * U_INT, 0.0, 1.0);
    `,
    'velvex': `
      float wave1 = 0.36 + 0.11 * sin(q.x * 2.8 + t * 0.1) + fbm(vec2(q.x * 2.1, 1.5)) * 0.16 * U_WARP;
      float ridge = exp(-abs(u.y - wave1) * 12.0) * 0.45;
      float tex = fbm(q * 3.0 + t * 0.05) * 0.35;
      v = clamp((smoothstep(wave1 - 0.1, wave1 + 0.15, u.y) * 0.65 + ridge + tex * 0.5) * U_INT, 0.0, 1.0);
    `,
    'mesh-gradient': `
      vec2 w1 = q * 0.85;
      w1 += curl(w1 * 0.95, t) * (0.55 * U_WARP);
      vec2 w2 = w1 + vec2(noise(w1 * 2.2 - t * 0.1), noise(w1 * 2.2 + t * 0.11 + 6.1)) * (0.65 * U_WARP);
      float folds = smoothstep(0.12, 0.88, fbm(w2 * 1.15 + t * 0.08));
      vec2 p1 = vec2(-0.38, -0.28) + 0.18 * vec2(sin(t * 0.28 + S), cos(t * 0.24));
      vec2 p2 = vec2(0.42, -0.22) + 0.18 * vec2(cos(t * 0.25), sin(t * 0.3 + S));
      vec2 p3 = vec2(-0.32, 0.34) + 0.18 * vec2(cos(t * 0.2 + 2.0), sin(t * 0.27));
      vec2 p4 = vec2(0.36, 0.32) + 0.18 * vec2(sin(t * 0.24 + 1.0), cos(t * 0.29));
      float d1 = 1.0 / (0.09 + dot(rp - p1, rp - p1) * 2.5);
      float d2 = 1.0 / (0.09 + dot(rp - p2, rp - p2) * 2.5);
      float d3 = 1.0 / (0.09 + dot(rp - p3, rp - p3) * 2.5);
      float d4 = 1.0 / (0.09 + dot(rp - p4, rp - p4) * 2.5);
      vec3 meshCol = (U_COLS[0] * d1 + U_COLS[1] * d2 + U_COLS[2] * d3 + U_COLS[7] * d4) / (d1 + d2 + d3 + d4);
      col = mixBlend(meshCol, pal(clamp(folds * U_INT, 0.0, 1.0)), 0.62);
      customCol = true;
    `,
    'viridian': `
      float h = fbm(q * 1.6 + t * 0.08) * U_WARP;
      float coast = smoothstep(0.25, 0.75, h + u.y * 0.35);
      float lines = 1.0 - smoothstep(0.0, 0.045, abs(fract(h * 8.0) - 0.5));
      v = clamp((coast * 0.85 + lines * 0.18) * U_INT, 0.0, 1.0);
    `,
    'velvoura': `
      vec3 N = calcNormal(q * 0.72, t);
      float l = dot(N, L);
      float spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0), 28.0);
      float dust = step(0.991, hash(floor(gl_FragCoord.xy * 0.5) + floor(t * 2.5)));
      v = clamp((l * 0.72 + spec * 0.65 + dust * 0.45) * U_INT, 0.0, 1.0);
    `,
    'zephyr': `
      float wave1 = 0.38 + 0.08 * sin(q.x * 1.8 + t * 0.14) + fbm(vec2(q.x * 1.2, t * 0.05)) * 0.18 * U_WARP;
      float breeze = fbm(vec2(q.x * 0.8 + t * 0.15, q.y * 2.2)) * 0.45;
      v = clamp((smoothstep(wave1 - 0.2, wave1 + 0.2, u.y) * 0.65 + breeze) * U_INT, 0.0, 1.0);
    `,
    'ember-beam': `
      float x = rp.x * 0.9 + fbm(q * 2.2 + t * 0.16) * 0.36 * U_WARP;
      float beam = exp(-x * x * 9.0) * 1.1;
      float sparks = pow(hash(floor(gl_FragCoord.xy * 0.35) + floor(t * 4.0)), 18.0) * 1.2;
      v = clamp((beam + sparks + fbm(q + t * 0.1) * 0.25) * U_INT, 0.0, 1.0);
    `,
    'surrealis-1': `
      float d = length(p * vec2(1.0, 1.45));
      float rings = 0.5 + 0.5 * cos(d * 22.0 * U_DENS - t * 0.45);
      float mask = smoothstep(0.62, 0.15, d);
      vec3 N = calcNormal(q * 0.9, t);
      float spec = pow(max(dot(reflect(-L, N), vec3(0.0, 0.0, 1.0)), 0.0), 26.0);
      v = clamp((rings * mask * 0.8 + spec * 0.45 + (1.0 - mask) * 0.25) * U_INT, 0.0, 1.0);
    `,
    'surrealis-2': `
      float d1 = length(p - vec2(-0.22, 0.08 * sin(t * 0.4)));
      float d2 = length(p - vec2(0.24, -0.06 * cos(t * 0.35)));
      float s1 = smoothstep(0.26, 0.24, d1);
      float s2 = smoothstep(0.21, 0.19, d2);
      vec3 f1 = iridescenceColor(d1 * 3.0 + t * 0.08);
      vec3 f2 = iridescenceColor(d2 * 3.5 - t * 0.06);
      vec3 bg = pal(clamp(fbm(q * 1.4 + t * 0.08) * U_INT, 0.0, 1.0));
      col = mix(bg, mix(pal(0.75), f1, 0.55), s1);
      col = mix(col, mix(pal(0.85), f2, 0.55), s2);
      customCol = true;
    `,
    'surrealis-3': `
      float arch1 = exp(-abs(length(p - vec2(0.0, -0.18)) - 0.36) * 14.0);
      float arch2 = exp(-abs(length(p - vec2(0.0, -0.18)) - 0.52) * 16.0);
      float fog = fbm(q * 1.5 + t * 0.08) * 0.4 * U_WARP;
      v = clamp((arch1 * 0.75 + arch2 * 0.5 + fog + u.y * 0.25) * U_INT, 0.0, 1.0);
    `,
    'peony-curtains': `
      float pleats = sin(q.x * 7.5 * U_DENS + fbm(vec2(q.x * 2.5, t * 0.18)) * 3.0 * U_WARP + t * 0.3);
      float fold = 0.5 + 0.5 * pleats;
      float sheen = pow(fold, 2.2) * (0.65 + 0.35 * (1.0 - u.y));
      v = clamp((u.y * 0.55 + sheen * 0.65) * U_INT, 0.0, 1.0);
    `,
    'aether-glow': `
      vec2 center = vec2(0.22 * sin(t * 0.18 + S), 0.14 * cos(t * 0.15));
      float d = length(p - center);
      float glow = exp(-d * 2.3 / max(U_SCALE, 0.35));
      float mist = fbm(q * 1.8 + t * 0.09) * 0.35 * U_WARP;
      v = clamp((glow + mist + u.y * 0.15) * U_INT, 0.0, 1.0);
    `,
    'glass-halo': `
      float d = length(p);
      float ring = exp(-pow((d - 0.28 * U_SCALE) * 9.5, 2.0));
      float refr = fbm(q * 2.8 + t * 0.1) * 0.2 * (1.0 - ring) * U_WARP;
      v = clamp((ring * 1.1 + refr) * smoothstep(0.11, 0.29, d) * U_INT, 0.0, 1.0);
    `,
    'night-rise': `
      float hor = exp(-abs(rawU.y - (1.0 - U_CENTER.y) - fbm(vec2(q.x * 1.6, t * 0.05)) * 0.08 * U_WARP) * 6.5);
      v = clamp((hor * 0.85 + rawU.y * 0.3) * U_INT, 0.0, 1.0);
    `,
    'midnight-silk': `
      vec3 N = calcNormal(q * 0.72, t);
      float fog = fbm(q * 1.6 - t * 0.08) * 0.32 * U_WARP;
      v = clamp((roughSpec(N, L, q, 26.0) * 1.05 + fog) * U_INT, 0.0, 1.0);
    `,
    'sky-prism': `
      float band = exp(-pow((rp.x * 0.7 + rp.y * 0.7 - 0.05) * 4.2, 2.0));
      vec3 prism = iridescenceColor(rp.x * 1.4 + rp.y * 0.8 + t * 0.06);
      vec3 sky = pal(clamp((u.y * 0.75 + fbm(q * 1.4 + t * 0.06) * 0.35) * U_INT, 0.0, 1.0));
      col = mix(sky, prism, band * 0.6 * U_INT);
      customCol = true;
    `,
    'rust-grain': `
      float base = exp(-length(p - vec2(0.24 * sin(t * 0.16), 0.08)) * 2.0) + u.y * 0.25;
      float gr = (hash(gl_FragCoord.xy * 1.17 + fract(t) * 19.0) - 0.5) * (0.28 + U_GRAIN * 0.45);
      col = pal(clamp(base * U_INT, 0.0, 1.0)) + gr;
      customCol = true;
    `,
    'prism-bloom': `
      float w = fbm(q * 1.7 + t * 0.12) * U_WARP;
      float caustic = pow(0.5 + 0.5 * sin(w * 10.0 + p.x * 4.0 + t * 0.3), 3.0);
      vec3 irr = iridescenceColor(w * 1.5 + t * 0.05);
      col = mix(pal(clamp((caustic * 0.65 + 0.25) * U_INT, 0.0, 1.0)), irr, caustic * 0.42);
      customCol = true;
    `,
    'neon-arcs': `
      float d = length(p - vec2(0.0, -0.35));
      float r = 0.5 + 0.5 * sin(d * 18.0 * U_DENS - t * 0.55 + fbm(q * 2.0) * 2.0 * U_WARP);
      v = clamp((0.08 + 0.92 * pow(r, 3.2) * (1.0 - rawU.y * 0.42)) * U_INT, 0.0, 1.0);
    `,
    'mercury': `
      vec3 N = calcNormal(q * 0.78, t);
      float env = 0.5 + 0.5 * sin(N.x * 7.5 + N.y * 5.2 + 1.8);
      v = clamp(pow(env, 1.3) * 0.68 * U_INT + roughSpec(N, L, q, 28.0) * 0.55, 0.0, 1.0);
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
      return state.stops
        .slice(0, 8)
        .map(s => ({ color: s.color, pos: Math.max(0, Math.min(100, Number(s.pos))) }))
        .sort((a, b) => a.pos - b.pos);
    }
    const cols = Array.isArray(state.colors) && state.colors.length >= 2
      ? state.colors.slice(0, 8)
      : ['#0a0618', '#5b21b6', '#e0476a', '#ffd29c'];
    const n = cols.length;
    return cols.map((c, i) => ({ color: c, pos: Math.round((i / (n - 1)) * 100) }));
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
    return [
      Math.round(ra[0] + (rb[0] - ra[0]) * f),
      Math.round(ra[1] + (rb[1] - ra[1]) * f),
      Math.round(ra[2] + (rb[2] - ra[2]) * f)
    ];
  }

  function rgbCss(rgb) { return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`; }
  function rgbHex(rgb) { return '#' + rgb.map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join(''); }

  function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
  function smoothNoise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  function fbm2(x, y) {
    let v = 0, a = 0.55;
    for (let i = 0; i < 2; i++) { v += a * smoothNoise(x, y); x = x * 2.03 + 7.1; y = y * 2.03 + 4.3; a *= 0.45; }
    return v;
  }

  // Seamless periodic time helper: maps phase 0..1 smoothly back to starting state
  function loopTime(phase01, baseTime = 3.5, speed = 1.0) {
    const amp = 2.4 * Math.max(0.2, speed);
    return baseTime + Math.sin(phase01 * Math.PI * 2) * amp;
  }

  function createGLContext(cv) {
    const gl = cv.getContext('webgl', { preserveDrawingBuffer: true, antialias: true });
    if (!gl) return null;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    const vs = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vs, VS);
    gl.compileShader(vs);

    const progs = new Map();
    const flatCols = new Float32Array(24);
    const flatPos = new Float32Array(8);

    function getProg(slug) {
      if (progs.has(slug)) return progs.get(slug);
      const body = STYLE_BODIES[slug] || STYLE_BODIES['mesh-gradient'];
      const fs = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(fs, FS_HEAD + body + FS_TAIL);
      gl.compileShader(fs);
      if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
        console.error('Shader error for', slug, gl.getShaderInfoLog(fs));
      }
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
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
      const p = state.params || {};
      const stops = getStops(state);
      const last = stops[stops.length - 1];
      for (let i = 0; i < 8; i++) {
        const st = i < stops.length ? stops[i] : last;
        const rgb = hexToRgbArr(st.color);
        flatCols[i * 3] = rgb[0]; flatCols[i * 3 + 1] = rgb[1]; flatCols[i * 3 + 2] = rgb[2];
        flatPos[i] = i < stops.length ? st.pos / 100 : 1.0;
      }

      gl.viewport(0, 0, cv.width, cv.height);
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(U.R, cv.width, cv.height);
      gl.uniform2f(U.U_CENTER, Number(p.cx ?? 50) / 100, 1.0 - Number(p.cy ?? 50) / 100);
      gl.uniform1f(U.T, t);
      gl.uniform1f(U.S, Number(p.seed ?? 12));
      gl.uniform3fv(U['U_COLS[0]'], flatCols);
      gl.uniform1fv(U['U_POS[0]'], flatPos);
      gl.uniform1f(U.U_SCALE, Number(p.scale ?? 1.0));
      gl.uniform1f(U.U_INT, Number(p.intensity ?? 1.15));
      gl.uniform1f(U.U_CA, Number(p.aberration ?? 0.25));
      gl.uniform1f(U.U_HALATION, Number(p.halation ?? 0.35));
      gl.uniform1f(U.U_TILE, p.tileable ? 1.0 : 0.0);
      gl.uniform1i(U.U_SUBSTRATE, SUB_MAP[p.substrate || 'none'] ?? 0);
      gl.uniform1i(U.U_TOP_PASS, TOP_MAP[p.topPass || 'none'] ?? 0);
      gl.uniform1f(U.U_WARP, Number(p.warp ?? 0.9));
      gl.uniform1f(U.U_GRAIN, Number(p.grain ?? 0.1));
      gl.uniform1f(U.U_ANG, (Number(p.angle ?? 0) * Math.PI) / 180);
      gl.uniform1f(U.U_DENS, Number(p.density ?? 1.0));
      gl.uniform1f(U.U_EXP, Number(p.exposure ?? 1.05));
      gl.uniform1f(U.U_VIG, Number(p.vignette ?? 0.2));
      gl.uniform1f(U.U_BIAS, Number(p.bias ?? 0));
      gl.uniform1f(U.U_SHARP, Number(p.sharpness ?? 1.0));
      gl.uniform1f(U.U_DITHER, p.dither === false ? 0.0 : 1.0);
      gl.uniform1i(U.U_BLEND, BLEND_MAP[(p.blend || 'oklab').toLowerCase()] ?? 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  const ASCII_SETS = {
    classic: ' .:-=+*#%@',
    blocks: ' ░▒▓█',
    binary: ' 0101',
    dots: ' ·•○●◆★',
    slash: ' .:/|\\X#'
  };

  function evalField(nx, ny, state, t) {
    const p = state.params || {};
    const seed = Number(p.seed ?? 12) * 0.13;
    const scale = Number(p.scale ?? 1.0);
    const warp = Number(p.warp ?? 0.9);
    const ang = (Number(p.angle ?? 0) * Math.PI) / 180;
    const cx = nx - Number(p.cx ?? 50) / 100, cy = ny - Number(p.cy ?? 50) / 100;
    const rx = (cx * Math.cos(ang) - cy * Math.sin(ang)) * scale;
    const ry = (cx * Math.sin(ang) + cy * Math.cos(ang)) * scale;
    const n1 = fbm2(rx * 3.1 + seed + t * 0.22, ry * 3.1 + seed - t * 0.18);
    const wave = 0.5 + 0.5 * Math.sin((rx * 4.5 + ry * 3.2) + n1 * 4.0 * warp - t * 0.7);
    return Math.max(0, Math.min(1, (wave * 0.55 + n1 * 0.55) * Number(p.intensity ?? 1.1)));
  }

  function renderCanvas2D(ctx, w, h, state, t) {
    const st = state.style, p = state.params || {};
    const stops = getStops(state);
    const bias = Number(p.bias ?? 0), sharp = Number(p.sharpness ?? 1), seed = Number(p.seed ?? 12);

    if (st === 'ascii') {
      const chars = ASCII_SETS[p.mode || 'classic'] || ASCII_SETS.classic;
      const cell = Math.max(10, Math.round((Math.min(w, h) / 34) / Math.max(0.45, Number(p.density ?? 1.0))));
      ctx.fillStyle = stops[0].color;
      ctx.fillRect(0, 0, w, h);
      ctx.font = `700 ${Math.round(cell * 0.92)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let y = cell * 0.5; y < h; y += cell) {
        for (let x = cell * 0.5; x < w; x += cell) {
          const val = evalField(x / w, y / h, state, t);
          const ch = chars[Math.min(chars.length - 1, Math.floor(val * chars.length))];
          if (ch === ' ') continue;
          ctx.fillStyle = rgbCss(lerpStops(stops, Math.min(1, 0.25 + val * 0.85), bias, sharp));
          ctx.fillText(ch, x, y);
        }
      }
      return;
    }
    if (st === 'halftone-wonders') {
      const shape = p.mode || 'circle';
      const step = Math.max(10, Math.round((Math.min(w, h) / 28) / Math.max(0.45, Number(p.density ?? 1.0))));
      ctx.fillStyle = stops[0].color; ctx.fillRect(0, 0, w, h);
      const ang = (Number(p.angle ?? 28) * Math.PI) / 180;
      ctx.save(); ctx.translate(w / 2, h / 2); ctx.rotate(ang);
      const diag = Math.hypot(w, h) * 0.62;
      for (let y = -diag; y <= diag; y += step) {
        for (let x = -diag; x <= diag; x += step) {
          const jx = (hash2(x * 0.13 + seed, y * 0.17) - 0.5) * step * 0.12;
          const jy = (hash2(x * 0.19, y * 0.11 + seed) - 0.5) * step * 0.12;
          const px = x + jx, py = y + jy;
          const nx = (px * Math.cos(ang) - py * Math.sin(ang) + w / 2) / w;
          const ny = (px * Math.sin(ang) + py * Math.cos(ang) + h / 2) / h;
          const val = evalField(nx, ny, state, t);
          const r = step * 0.46 * Math.pow(val, 0.85);
          if (r < 0.7) continue;
          ctx.fillStyle = rgbCss(lerpStops(stops, Math.min(1, 0.2 + val * 0.85), bias, sharp));
          if (shape === 'square') ctx.fillRect(px - r, py - r, r * 2, r * 2);
          else if (shape === 'diamond') {
            ctx.beginPath(); ctx.moveTo(px, py - r * 1.2); ctx.lineTo(px + r * 1.2, py);
            ctx.lineTo(px, py + r * 1.2); ctx.lineTo(px - r * 1.2, py); ctx.closePath(); ctx.fill();
          } else if (shape === 'ring') {
            ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.lineWidth = Math.max(1.5, r * (0.3 + hash2(x, y) * 0.14)); ctx.strokeStyle = ctx.fillStyle; ctx.stroke();
          } else {
            ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      ctx.restore();
      return;
    }
    if (st === 'pixel-dawn') {
      const mode = p.mode || 'bayer';
      const bayer4 = [[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];
      const cell = Math.max(8, Math.round((Math.min(w, h) / 38) / Math.max(0.45, Number(p.density ?? 1.0))));
      const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
      for (let ry = 0; ry < rows; ry++) {
        for (let rx = 0; rx < cols; rx++) {
          let qv = (1 - (ry + 0.5) / rows) * 0.45 + evalField((rx + 0.5) / cols, (ry + 0.5) / rows, state, t) * 0.65;
          if (mode === 'bayer') qv = Math.round(Math.max(0, Math.min(1, qv + (bayer4[ry % 4][rx % 4] / 16 - 0.5) * 0.25)) * 3) / 3;
          else if (mode === 'scanline' && ry % 2 === 1) qv = Math.max(0, qv * 0.72);
          ctx.fillStyle = rgbCss(lerpStops(stops, qv, bias, sharp));
          ctx.fillRect(rx * cell, ry * cell, cell + 0.5, cell + 0.5);
        }
      }
      return;
    }
    if (st === 'contour') {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      stops.forEach(s => grad.addColorStop(s.pos / 100, s.color));
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      const gx = 72, gy = Math.max(40, Math.round(72 * (h / w)));
      const levels = Math.max(6, Math.round(12 * Number(p.density ?? 1.1)));
      const grid = new Float32Array((gx + 1) * (gy + 1));
      for (let j = 0; j <= gy; j++) for (let i = 0; i <= gx; i++) grid[j * (gx + 1) + i] = evalField(i / gx, j / gy, state, t * 0.65);
      const cw = w / gx, ch = h / gy;
      ctx.lineWidth = Math.max(1.2, Math.min(w, h) * 0.0022);
      for (let l = 1; l < levels; l++) {
        const th = l / levels;
        ctx.strokeStyle = rgbCss(lerpStops(stops, 0.35 + (l / levels) * 0.65, bias, sharp));
        ctx.beginPath();
        for (let j = 0; j < gy; j++) {
          for (let i = 0; i < gx; i++) {
            const a = grid[j * (gx + 1) + i], b = grid[j * (gx + 1) + i + 1], c = grid[(j + 1) * (gx + 1) + i + 1], d = grid[(j + 1) * (gx + 1) + i];
            const pts = [];
            if ((a < th) !== (b < th)) pts.push([(i + (th - a) / (b - a)) * cw, j * ch]);
            if ((b < th) !== (c < th)) pts.push([(i + 1) * cw, (j + (th - b) / (c - b)) * ch]);
            if ((c < th) !== (d < th)) pts.push([(i + 1 - (th - c) / (d - c)) * cw, (j + 1) * ch]);
            if ((d < th) !== (a < th)) pts.push([i * cw, (j + 1 - (th - d) / (a - d)) * ch]);
            if (pts.length >= 2) {
              ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]);
              if (pts.length === 4) { ctx.moveTo(pts[2][0], pts[2][1]); ctx.lineTo(pts[3][0], pts[3][1]); }
            }
          }
        }
        ctx.stroke();
      }
      return;
    }
    if (st === 'gradience' || st === 'gradient-bgs') {
      const mode = p.mode || (st === 'gradience' ? 'linear' : 'radial');
      const ang = ((Number(p.angle ?? 135) + Math.sin(t * 0.4) * 18 * Number(p.warp ?? 0.3)) * Math.PI) / 180;
      const cx0 = Number(p.cx ?? 50) / 100, cy0 = Number(p.cy ?? 50) / 100;
      let g;
      if (mode === 'radial') {
        const cx = w * (cx0 + 0.08 * Math.sin(t * 0.5) * Number(p.warp ?? 0.3));
        const cy = h * (cy0 + 0.08 * Math.cos(t * 0.4) * Number(p.warp ?? 0.3));
        g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)));
      } else if (mode === 'conic' && ctx.createConicGradient) {
        g = ctx.createConicGradient(ang, w * cx0, h * cy0);
      } else {
        const L = Math.abs(w * Math.sin(ang)) + Math.abs(h * Math.cos(ang));
        const dx = Math.sin(ang) * L * 0.5, dy = -Math.cos(ang) * L * 0.5;
        g = ctx.createLinearGradient(w * cx0 - dx, h * cy0 - dy, w * cx0 + dx, h * cy0 + dy);
      }
      stops.forEach(s => g.addColorStop(s.pos / 100, s.color));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const grainAmt = Number(p.grain ?? 0.05);
      if (grainAmt > 0.01 && w * h <= 2000000) {
        const img = ctx.getImageData(0, 0, w, h), d = img.data, k = grainAmt * 55;
        for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * k; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
        ctx.putImageData(img, 0, 0);
      }
    }
  }

  function isCanvas2DStyle(slug) {
    return slug === 'ascii' || slug === 'halftone-wonders' || slug === 'pixel-dawn' || slug === 'contour' || slug === 'gradience' || slug === 'gradient-bgs';
  }

  let glCanvas = null, glDraw = null, c2dCanvas = null;

  function renderFrameToCanvas(targetCanvas, state, t) {
    if (isCanvas2DStyle(state.style)) {
      renderCanvas2D(targetCanvas.getContext('2d'), targetCanvas.width, targetCanvas.height, state, t);
      return;
    }
    if (!glCanvas) {
      glCanvas = document.createElement('canvas');
      glDraw = createGLContext(glCanvas);
    }
    if (glDraw) {
      if (glCanvas.width !== targetCanvas.width || glCanvas.height !== targetCanvas.height) {
        glCanvas.width = targetCanvas.width;
        glCanvas.height = targetCanvas.height;
      }
      glDraw(state, t);
      targetCanvas.getContext('2d').drawImage(glCanvas, 0, 0);
    } else {
      const ctx = targetCanvas.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, targetCanvas.width, targetCanvas.height);
      getStops(state).forEach(s => g.addColorStop(s.pos / 100, s.color));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
    }
  }

  function snapDataURL(state, w, h, mime = 'image/png', t = 4.2) {
    if (!c2dCanvas) c2dCanvas = document.createElement('canvas');
    c2dCanvas.width = w;
    c2dCanvas.height = h;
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
        const dur = Number(cur.params.duration ?? 4);
        return loopTime(phase / Math.max(1, dur), 3.5, Number(cur.params.speed ?? 1));
      }
      return tAccum;
    }

    function drawNow() {
      const cur = getState();
      const t = currentT(cur);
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
      if (!ctx2d || (now - lastDraw) >= 55) {
        lastDraw = now;
        drawNow();
      }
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
    const bias = Number(p.bias ?? 0), sharp = Number(p.sharpness ?? 1), seed = Number(p.seed ?? 12);
    const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    if (st === 'ascii') {
      const chars = ASCII_SETS[p.mode || 'classic'] || ASCII_SETS.classic;
      const cell = Math.max(10, Math.round((Math.min(w, h) / 34) / Math.max(0.45, Number(p.density ?? 1.0))));
      const fs = Math.round(cell * 0.92);
      let items = '';
      for (let y = cell * 0.5; y < h; y += cell) {
        for (let x = cell * 0.5; x < w; x += cell) {
          const val = evalField(x / w, y / h, state, t);
          const ch = chars[Math.min(chars.length - 1, Math.floor(val * chars.length))];
          if (ch === ' ') continue;
          const fill = rgbHex(lerpStops(stops, Math.min(1, 0.25 + val * 0.85), bias, sharp));
          items += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${fill}">${esc(ch)}</text>`;
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${stops[0].color}"/><g font-family="ui-monospace,Menlo,monospace" font-weight="700" font-size="${fs}" text-anchor="middle" dominant-baseline="central">${items}</g></svg>`;
    }

    if (st === 'halftone-wonders') {
      const shape = p.mode || 'circle';
      const step = Math.max(10, Math.round((Math.min(w, h) / 28) / Math.max(0.45, Number(p.density ?? 1.0))));
      const angDeg = Number(p.angle ?? 28), ang = (angDeg * Math.PI) / 180, diag = Math.hypot(w, h) * 0.62;
      let shapes = '';
      for (let y = -diag; y <= diag; y += step) {
        for (let x = -diag; x <= diag; x += step) {
          const nx = (x * Math.cos(ang) - y * Math.sin(ang) + w / 2) / w;
          const ny = (x * Math.sin(ang) + y * Math.cos(ang) + h / 2) / h;
          const val = evalField(nx, ny, state, t);
          const r = step * 0.46 * Math.pow(val, 0.85);
          if (r < 0.7) continue;
          const fill = rgbHex(lerpStops(stops, Math.min(1, 0.2 + val * 0.85), bias, sharp));
          const px = x + w / 2, py = y + h / 2;
          if (shape === 'square') shapes += `<rect x="${(px - r).toFixed(1)}" y="${(py - r).toFixed(1)}" width="${(r * 2).toFixed(1)}" height="${(r * 2).toFixed(1)}" fill="${fill}"/>`;
          else if (shape === 'diamond') { const rr = r * 1.2; shapes += `<polygon points="${px.toFixed(1)},${(py - rr).toFixed(1)} ${(px + rr).toFixed(1)},${py.toFixed(1)} ${px.toFixed(1)},${(py + rr).toFixed(1)} ${(px - rr).toFixed(1)},${py.toFixed(1)}" fill="${fill}"/>`; }
          else if (shape === 'ring') shapes += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${r.toFixed(1)}" fill="none" stroke="${fill}" stroke-width="${Math.max(1.5, r * 0.35).toFixed(1)}"/>`;
          else shapes += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}"/>`;
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${stops[0].color}"/><g transform="rotate(${angDeg} ${w / 2} ${h / 2})">${shapes}</g></svg>`;
    }

    if (st === 'pixel-dawn') {
      const mode = p.mode || 'bayer', bayer4 = [[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];
      const cell = Math.max(8, Math.round((Math.min(w, h) / 38) / Math.max(0.45, Number(p.density ?? 1.0))));
      const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
      let rects = '';
      for (let ry = 0; ry < rows; ry++) {
        for (let rx = 0; rx < cols; rx++) {
          let qv = (1 - (ry + 0.5) / rows) * 0.45 + evalField((rx + 0.5) / cols, (ry + 0.5) / rows, state, t) * 0.65;
          if (mode === 'bayer') qv = Math.round(Math.max(0, Math.min(1, qv + (bayer4[ry % 4][rx % 4] / 16 - 0.5) * 0.25)) * 3) / 3;
          else if (mode === 'scanline' && ry % 2 === 1) qv = Math.max(0, qv * 0.72);
          rects += `<rect x="${rx * cell}" y="${ry * cell}" width="${cell + 1}" height="${cell + 1}" fill="${rgbHex(lerpStops(stops, qv, bias, sharp))}"/>`;
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${rects}</svg>`;
    }

    if (st === 'contour') {
      const gx = 72, gy = Math.max(40, Math.round(72 * (h / w))), levels = Math.max(6, Math.round(12 * Number(p.density ?? 1.1)));
      const grid = new Float32Array((gx + 1) * (gy + 1));
      for (let j = 0; j <= gy; j++) for (let i = 0; i <= gx; i++) grid[j * (gx + 1) + i] = evalField(i / gx, j / gy, state, t * 0.65);
      const cw = w / gx, ch = h / gy, lw = Math.max(1.2, Math.min(w, h) * 0.0022).toFixed(1);
      let paths = '';
      for (let l = 1; l < levels; l++) {
        const th = l / levels, sc = rgbHex(lerpStops(stops, 0.35 + (l / levels) * 0.65, bias, sharp));
        let d = '';
        for (let j = 0; j < gy; j++) {
          for (let i = 0; i < gx; i++) {
            const a = grid[j * (gx + 1) + i], b = grid[j * (gx + 1) + i + 1], c = grid[(j + 1) * (gx + 1) + i + 1], dd = grid[(j + 1) * (gx + 1) + i];
            const pts = [];
            if ((a < th) !== (b < th)) pts.push([(i + (th - a) / (b - a)) * cw, j * ch]);
            if ((b < th) !== (c < th)) pts.push([(i + 1) * cw, (j + (th - b) / (c - b)) * ch]);
            if ((c < th) !== (dd < th)) pts.push([(i + 1 - (th - c) / (dd - c)) * cw, (j + 1) * ch]);
            if ((dd < th) !== (a < th)) pts.push([i * cw, (j + 1 - (th - dd) / (a - dd)) * ch]);
            if (pts.length >= 2) {
              d += `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}L${pts[1][0].toFixed(1)},${pts[1][1].toFixed(1)}`;
              if (pts.length === 4) d += `M${pts[2][0].toFixed(1)},${pts[2][1].toFixed(1)}L${pts[3][0].toFixed(1)},${pts[3][1].toFixed(1)}`;
            }
          }
        }
        if (d) paths += `<path d="${d}" fill="none" stroke="${sc}" stroke-width="${lw}"/>`;
      }
      const bgStops = stops.map(s => `<stop offset="${s.pos}%" stop-color="${s.color}"/>`).join('');
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">${bgStops}</linearGradient></defs><rect width="${w}" height="${h}" fill="url(#bg)"/>${paths}</svg>`;
    }

    if (st === 'gradience' || st === 'gradient-bgs') {
      const mode = p.mode || (st === 'gradience' ? 'linear' : 'radial'), ang = (Number(p.angle ?? 135) * Math.PI) / 180;
      const cx0 = Number(p.cx ?? 50), cy0 = Number(p.cy ?? 50);
      const stopTags = stops.map(s => `<stop offset="${s.pos}%" stop-color="${s.color}"/>`).join('');
      let def = '';
      if (mode === 'radial') def = `<radialGradient id="g" cx="${cx0}%" cy="${cy0}%" r="65%">${stopTags}</radialGradient>`;
      else {
        const L = Math.abs(w * Math.sin(ang)) + Math.abs(h * Math.cos(ang));
        const dx = Math.sin(ang) * L * 0.5, dy = -Math.cos(ang) * L * 0.5;
        def = `<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${(w * (cx0 / 100) - dx).toFixed(1)}" y1="${(h * (cy0 / 100) - dy).toFixed(1)}" x2="${(w * (cx0 / 100) + dx).toFixed(1)}" y2="${(h * (cy0 / 100) + dy).toFixed(1)}">${stopTags}</linearGradient>`;
      }
      const grain = Number(p.grain ?? 0.05);
      const nf = grain > 0.01 ? `<filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>` : '';
      const nr = grain > 0.01 ? `<rect width="${w}" height="${h}" filter="url(#n)" opacity="${(grain * 0.7).toFixed(2)}" style="mix-blend-mode:overlay"/>` : '';
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${def}${nf}</defs><rect width="${w}" height="${h}" fill="url(#g)"/>${nr}</svg>`;
    }

    // Pure-vector layered mesh & optical blur SVG (zero embedded raster PNG)
    const ang = ((Number(p.angle ?? 45)) * Math.PI) / 180;
    const cx0 = Number(p.cx ?? 50), cy0 = Number(p.cy ?? 50);
    const scale = Number(p.scale ?? 1.0);
    const warp = Number(p.warp ?? 0.9);
    const grain = Number(p.grain ?? 0.08);
    const x1 = (50 - Math.cos(ang) * 50).toFixed(1), y1 = (50 - Math.sin(ang) * 50).toFixed(1);
    const x2 = (50 + Math.cos(ang) * 50).toFixed(1), y2 = (50 + Math.sin(ang) * 50).toFixed(1);
    const stopTags = stops.map(s => `<stop offset="${s.pos}%" stop-color="${s.color}"/>`).join('');
    let radDefs = '', blobs = '';
    stops.forEach((s, i) => {
      const a = seed * 1.7 + i * 2.09 + t * 0.18;
      const bx = Math.max(8, Math.min(92, cx0 + Math.cos(a) * (24 + warp * 14)));
      const by = Math.max(8, Math.min(92, cy0 + Math.sin(a * 1.3) * (22 + warp * 14)));
      const rx = (w * (0.28 + 0.12 * scale)).toFixed(1), ry = (h * (0.28 + 0.12 * scale)).toFixed(1);
      radDefs += `<radialGradient id="rg${i}" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="${s.color}" stop-opacity="0.88"/><stop offset="100%" stop-color="${s.color}" stop-opacity="0"/></radialGradient>`;
      blobs += `<ellipse cx="${(w * bx / 100).toFixed(1)}" cy="${(h * by / 100).toFixed(1)}" rx="${rx}" ry="${ry}" fill="url(#rg${i})"/>`;
    });
    const blurSd = Math.round(Math.min(w, h) * 0.06);
    const grainDef = grain > 0.01 ? `<filter id="fg"><feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>` : '';
    const grainRect = grain > 0.01 ? `<rect width="${w}" height="${h}" filter="url(#fg)" opacity="${Math.min(0.22, grain * 0.45).toFixed(2)}" style="mix-blend-mode:overlay"/>` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="bg" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">${stopTags}</linearGradient>${radDefs}<filter id="mb" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${blurSd}"/></filter>${grainDef}</defs><rect width="${w}" height="${h}" fill="url(#bg)"/><g filter="url(#mb)">${blobs}</g>${grainRect}</svg>`;
  }

  return {
    ASCII_SETS,
    isCanvas2DStyle,
    getStops,
    lerpStops,
    loopTime,
    mount,
    renderFrameToCanvas,
    snapDataURL,
    generateSVG
  };
})();
