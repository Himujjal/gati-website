/* ==========================================================================
   Gati — hero MeshGradient background (home page only, decorative)
   --------------------------------------------------------------------------
   Adapted from Paper Shaders MeshGradient:
     Upstream : https://github.com/paper-design/shaders
                (@paper-design/shaders v0.0.84, commit
                 0b37965274993bdc37217cdb70bbbed6360a3b40)
     Source   : packages/shaders/src/shaders/mesh-gradient.ts and
                packages/shaders/src/shader-utils.ts (declarePI, rotation2,
                proceduralHash21) at the pinned commit above.
     Changes  : TypeScript removed; upstream sizing/rotation uniforms dropped
                in favour of a minimal fullscreen-triangle vertex shader;
                rendering loop, theme palettes, and all perf/fallback guards
                are Gati's own. Fragment-shader logic is upstream's, with
                u_grainOverlay/u_grainMixer held at 0 for this use, plus
                Gati additions: centred distortion for this port's 0..1 UV
                (upstream assumed centred UV), an always-on ambient flow
                field (u_flowTime, whole-hero travelling waves — the mesh
                flows with no pointer at all), and pointer disruption
                (u_pointer* local bulge/rings/highlight near the cursor
                that relax back into the flow; pointer is never required
                for motion). All Gati motion is no-op/static under
                reduced motion.

   Copyright 2026 Paper

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
   ========================================================================== */
(function () {
  "use strict";

  var canvas = document.querySelector(".hero__mesh");
  var hero = canvas ? canvas.closest(".hero--centered") : null;
  if (!canvas || !hero) return;

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* Theme colours, hardcoded from styles.css tokens (hex + alpha):
     light :root        — --surface #ffffff, --surface-3 #e2ddd5,
                          --rule #d3cec6, --rule-strong #b8b2a8,
                          --ink-3 #767470, --ink-2 #626260. No light pool
                          sits near the cream background colours: every
                          pool must read as visible shading over the CSS
                          gradient (deepest pool displays ~165 vs bg ~235).
     dark  [data-theme] — --surface #1e1d1b, --surface-2 #282724,
                          --surface-3 #33312e, --rule-strong #4a4742,
                          --ink-3 #83807b, --ink-2 #9c9a95
     Five pools per theme with a wider tonal spread and higher alphas than
     a faint wash, so neighbouring pools stay distinct (the pointer wave
     reads by shifting pool boundaries). Still monochrome, soft-edged.
     Order interleaves the extremes so every pool earns its place. */
  var THEMES = {
    light: [
      [255, 255, 255, 0.95],
      [184, 178, 168, 0.85],
      [118, 116, 112, 0.52],
      [ 98,  98,  96, 0.52],
      [211, 206, 198, 0.85]
    ],
    dark: [
      [156, 154, 149, 0.54],
      [ 30,  29,  27, 0.96],
      [ 74,  71,  66, 0.70],
      [131, 128, 123, 0.52],
      [ 51,  49,  46, 0.75]
    ]
  };
  /* Soft pool the wave highlights at the cursor (premultiplied mix target
     in the shader): a deeper taupe on the light hero, a lifted warm grey
     on the dark hero — contrast against the surrounding mesh in both. */
  var HIGHLIGHTS = {
    light: [184, 178, 168, 0.85],
    dark:  [156, 154, 149, 0.60]
  };
  /* Ambient-flow amplitude per theme: light flow must read against the
     cream background (raised from 1.0 — at 1.0 the light motion was
     effectively invisible in a real browser); dark pools sit closer
     together in value, so the same displacement reads fainter — more. */
  var FLOW_BOOST = { light: 1.35, dark: 1.75 };
  /* Pointer influence: spot centres lean toward the cursor (u_mouse,
     MOUSE_MAX in UV units, faded in/out with pointer strength). The wave
     itself lives in the shader (u_pointer* uniforms) — see FRAG. */
  var MOUSE_MAX = 0.09;
  var SPEED = 0.3;             /* spot drift (upstream example is 0.2) */
  var DISTORTION = 0.55;       /* centred now — less needed than before */
  var SWIRL = 0.22;
  var MAX_DPR = 1.5;
  var MAX_PIXELS = 2400000;    /* soft gradient: downscaling is invisible */
  /* Ambient-flow clock wrap: 2π·100 seconds. Every flow frequency in the
     shader is a whole number of cycles per wrap, so wrapping is seamless. */
  var FLOW_WRAP = 628.3185307179587;
  var FRAME_MS = 1000 / 30;    /* slow gradient: 30fps is indistinguishable */
  var MAX_COLORS = 10;         /* upstream meshGradientMeta.maxColorCount */

  /* ---- Fragment shader: upstream MeshGradient logic (see header) ---- */
  var FRAG = [
    "#version 300 es",
    "precision mediump float;",
    "uniform float u_time;",
    "uniform vec4 u_colors[" + MAX_COLORS + "];",
    "uniform float u_colorsCount;",
    "uniform float u_distortion;",
    "uniform float u_swirl;",
    "uniform vec2 u_mouse;",
    "uniform vec2 u_pointer;",
    "uniform float u_pointerStrength;",
    "uniform float u_pointerWave;",
    "uniform vec2 u_pointerVel;",
    "uniform float u_flowTime;",
    "uniform float u_aspect;",
    "uniform vec4 u_highlight;",
    "uniform float u_flowBoost;",
    "uniform float u_grainMixer;",
    "uniform float u_grainOverlay;",
    "in vec2 v_objectUV;",
    "out vec4 fragColor;",
    "#define TWO_PI 6.28318530718",
    "#define PI 3.14159265358979323846",
    "vec2 rotate(vec2 uv, float th) {",
    "  return mat2(cos(th), sin(th), -sin(th), cos(th)) * uv;",
    "}",
    "float hash21(vec2 p) {",
    "  p = fract(p * vec2(0.3183099, 0.3678794)) + 0.1;",
    "  p += dot(p, p + 19.19);",
    "  return fract(p.x * p.y);",
    "}",
    "float valueNoise(vec2 st) {",
    "  vec2 i = floor(st);",
    "  vec2 f = fract(st);",
    "  float a = hash21(i);",
    "  float b = hash21(i + vec2(1.0, 0.0));",
    "  float c = hash21(i + vec2(0.0, 1.0));",
    "  float d = hash21(i + vec2(1.0, 1.0));",
    "  vec2 u = f * f * (3.0 - 2.0 * f);",
    "  float x1 = mix(a, b, u.x);",
    "  float x2 = mix(c, d, u.x);",
    "  return mix(x1, x2, u.y);",
    "}",
    "float noise(vec2 n, vec2 seedOffset) { return valueNoise(n + seedOffset); }",
    "vec2 getPosition(int i, float t) {",
    "  float a = float(i) * .37;",
    "  float b = .6 + fract(float(i) / 3.) * .9;",
    "  float c = .8 + fract(float(i + 1) / 4.);",
    "  float x = sin(t * b + a);",
    "  float y = cos(t * c + a * 1.5);",
    "  return .5 + .5 * vec2(x, y);",
    "}",
    "void main() {",
    "  vec2 uv = v_objectUV;",
    "  uv += .5;",
    "  vec2 grainUV = uv * 1000.;",
    "  float mixerGrain = 0.;",
    "  if (u_grainMixer > 0.) {",
    "    mixerGrain = .4 * u_grainMixer * (noise(grainUV, vec2(0.)) - .5);",
    "  }",
    "  const float firstFrameOffset = 41.5;",
    "  float t = .5 * (u_time + firstFrameOffset);",
    "  /* Gati: centred radius/distortion for this port's 0..1 UV. Upstream",
    "     assumed centred (-.5...5) UV; with 0..1 UV its length(uv-.5) after",
    "     the +.5 shift measured distance from one corner, so distortion",
    "     (and swirl) anchored to that corner and died across the rest of",
    "     the hero. nUV restores plain 0..1 coordinates throughout. */",
    "  vec2 nUV = uv - vec2(.5);",
    "  float radius = smoothstep(0., 1., length(nUV - vec2(.5)) * .7071);",
    "  float center = 1. - radius;",
    "  for (float i = 1.; i <= 2.; i++) {",
    "    nUV = uv - vec2(.5);",
    "    uv.x += u_distortion * center / i * sin(t + i * .4 * smoothstep(.0, 1., nUV.y)) * cos(.2 * t + i * 2.4 * smoothstep(.0, 1., nUV.y));",
    "    nUV.x = uv.x - .5;",
    "    uv.y += u_distortion * center / i * cos(t + i * 2. * smoothstep(.0, 1., nUV.x));",
    "  }",
    "  vec2 uvRotated = uv;",
    "  uvRotated -= vec2(.5);",
    "  float angle = 3. * u_swirl * radius;",
    "  uvRotated = rotate(uvRotated, -angle);",
    "  uvRotated += vec2(.5);",
    "  /* Gati ambient flow + pointer disruption. Flow (always on while",
    "     playing): a slow churn plus two travelling waves and a fine ripple",
    "     displace the field across the WHOLE hero in aspect-corrected",
    "     coordinates, with only a gentle symmetric edge fade, driven by",
    "     u_flowTime — a clock that always advances, pointer or not, so the",
    "     mesh flows at rest and under touch. Disruption (pointer only): a",
    "     local bulge and agitation rings near the cursor, stronger with",
    "     movement speed (u_pointerWave), exponentially local, relaxing",
    "     back into the ambient flow as the cursor rests or leaves. */",
    "  vec2 corr = vec2(u_aspect, 1.);",
    "  float ft = u_flowTime;",
    "  vec2 heroCentre = vec2(.5);",
    "  float churn = (.05 * sin(ft * .21) + .03 * sin(ft * .13 + 1.3)) * u_flowBoost;",
    "  uvRotated = heroCentre + rotate((uvRotated - heroCentre) * corr, churn) / corr;",
    "  vec2 p = uvRotated * corr;",
    "  float edgeFade = min(min(uvRotated.x, 1. - uvRotated.x), min(uvRotated.y, 1. - uvRotated.y));",
    "  edgeFade = smoothstep(0., .16, edgeFade);",
    "  float w1 = sin((p.x * .9 + p.y * .35) * 6.2831 - ft * .85);",
    "  float w2 = sin((p.x * -.55 + p.y * 1.05) * 6.2831 + ft * .62);",
    "  float w3 = sin((p.x * 1.7 - p.y * 1.2) * 6.2831 - ft * 1.25);",
    "  vec2 flowCorr = (vec2(.94, .34) * w1 * .020 + vec2(.42, .91) * w2 * .016 + vec2(.7, -.7) * w3 * .006) * edgeFade * u_flowBoost;",
    "  uvRotated += flowCorr / corr;",
    "  float pointerGlow = 0.;",
    "  if (u_pointerStrength > 0.002) {",
    "    vec2 waveCenter = u_pointer - u_pointerVel * 0.045;",
    "    vec2 delta = (uvRotated - waveCenter) * corr;",
    "    float d = length(delta);",
    "    pointerGlow = exp(-d * d * 14.);",
    "    vec2 dir = d > 0.0001 ? (delta / d) / corr : vec2(0.);",
    "    float ring = sin(d * 34. - ft * 7.) * exp(-d * 3.2);",
    "    float stir = sin(d * 20. + ft * 3.5) * exp(-d * 2.2);",
    "    float amp = (0.010 + 0.040 * u_pointerWave) * u_pointerStrength;",
    "    uvRotated += dir * (ring * amp * .7 + stir * amp * .5 + pointerGlow * .020 * u_pointerStrength);",
    "  }",
    "  vec3 color = vec3(0.);",
    "  float opacity = 0.;",
    "  float totalWeight = 0.;",
    "  for (int i = 0; i < " + MAX_COLORS + "; i++) {",
    "    if (i >= int(u_colorsCount)) break;",
    "    vec2 pos = getPosition(i, t) + mixerGrain + u_mouse;",
    "    vec3 colorFraction = u_colors[i].rgb * u_colors[i].a;",
    "    float opacityFraction = u_colors[i].a;",
    "    float dist = length(uvRotated - pos);",
    "    dist = pow(dist, 3.5);",
    "    float weight = 1. / (dist + 1e-3);",
    "    color += colorFraction * weight;",
    "    opacity += opacityFraction * weight;",
    "    totalWeight += weight;",
    "  }",
    "  color /= max(1e-4, totalWeight);",
    "  opacity /= max(1e-4, totalWeight);",
    "  if (u_grainOverlay > 0.) {",
    "    float grainOverlay = valueNoise(rotate(grainUV, 1.) + vec2(3.));",
    "    grainOverlay = mix(grainOverlay, valueNoise(rotate(grainUV, 2.) + vec2(-1.)), .5);",
    "    grainOverlay = pow(grainOverlay, 1.3);",
    "    float grainOverlayV = grainOverlay * 2. - 1.;",
    "    vec3 grainOverlayColor = vec3(step(0., grainOverlayV));",
    "    float grainOverlayStrength = (u_grainOverlay <= 1. ? u_grainOverlay : sqrt(u_grainOverlay)) * abs(grainOverlayV);",
    "    grainOverlayStrength = pow(grainOverlayStrength, .8);",
    "    color = mix(color, grainOverlayColor, min(1., .35 * grainOverlayStrength));",
    "    opacity += .5 * grainOverlayStrength;",
    "  }",
    "  opacity = clamp(opacity, 0., 1.);",
    "  /* Gati: travelling flow shading — the ambient waves gently",
    "     lighten/darken the field as they pass, so the flow reads even",
    "     where neighbouring pools are close in value (notably light mode",
    "     against cream). Same waves/phase as the displacement above. */",
    "  color *= 1.0 + (w1 * .6 + w3 * .4) * edgeFade * .08 * u_flowBoost;",
    "  /* Gati: pool of highlighted mesh at the cursor (premultiplied",
    "     mix, matching the spot weighting above). */",
    "  if (pointerGlow > 0.001) {",
    "    float hAmt = clamp(pointerGlow * u_pointerStrength * 0.60, 0., 0.60);",
    "    color = mix(color, u_highlight.rgb * u_highlight.a, hAmt);",
    "    opacity = mix(opacity, u_highlight.a, hAmt);",
    "  }",
    "  fragColor = vec4(color, opacity);",
    "}"
  ].join("\n");

  /* Minimal fullscreen-triangle vertex shader (Gati addition — replaces
     upstream's sizing-uniform vertex, unneeded when the canvas exactly
     fills the hero). v_objectUV is plain 0..1 canvas UV. */
  var VERT = [
    "#version 300 es",
    "layout(location = 0) in vec2 a_pos;",
    "out vec2 v_objectUV;",
    "void main() {",
    "  v_objectUV = a_pos * 0.5 + 0.5;",
    "  gl_Position = vec4(a_pos, 0.0, 1.0);",
    "}"
  ].join("\n");

  var gl = null;
  var program = null;
  var U = {};
  var ok = false;

  function fail() {
    ok = false;
    canvas.classList.remove("is-live"); /* stays hidden; CSS gradient carries */
  }

  function compile(type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function initGL() {
    try {
      gl = canvas.getContext("webgl2", {
        alpha: true, antialias: false, depth: false, stencil: false,
        powerPreference: "low-power", preserveDrawingBuffer: false
      });
    } catch (e) { gl = null; }
    if (!gl) return false;

    var vs = compile(gl.VERTEX_SHADER, VERT);
    var fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return false;

    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;

    ["u_time", "u_colors[0]", "u_colorsCount", "u_distortion", "u_swirl",
     "u_grainMixer", "u_grainOverlay", "u_mouse", "u_pointer",
     "u_pointerStrength", "u_pointerWave", "u_pointerVel", "u_flowTime",
     "u_aspect", "u_highlight", "u_flowBoost"].forEach(function (name) {
      U[name] = gl.getUniformLocation(program, name);
    });

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);
    return true;
  }

  function currentTheme() {
    var t = document.documentElement.getAttribute("data-theme");
    if (t === "light" || t === "dark") return t;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function applyColors() {
    if (!ok) return;
    var cols = THEMES[currentTheme()] || THEMES.light;
    var data = new Float32Array(MAX_COLORS * 4);
    cols.forEach(function (c, i) {
      data[i * 4] = c[0] / 255;
      data[i * 4 + 1] = c[1] / 255;
      data[i * 4 + 2] = c[2] / 255;
      data[i * 4 + 3] = c[3];
    });
    gl.uniform4fv(U["u_colors[0]"], data);
    gl.uniform1f(U.u_colorsCount, cols.length);
    gl.uniform1f(U.u_distortion, DISTORTION);
    gl.uniform1f(U.u_swirl, SWIRL);
    gl.uniform1f(U.u_grainMixer, 0);
    gl.uniform1f(U.u_grainOverlay, 0);
    var hl = HIGHLIGHTS[currentTheme()] || HIGHLIGHTS.light;
    gl.uniform4f(U.u_highlight, hl[0] / 255, hl[1] / 255, hl[2] / 255, hl[3]);
    gl.uniform1f(U.u_flowBoost, FLOW_BOOST[currentTheme()] || 1);
    setAspect();
  }

  /* Hero aspect (width/height) keeps flow waves and rings round. */
  function setAspect() {
    if (!ok) return;
    var w = hero.clientWidth, h = hero.clientHeight;
    if (!w || !h) return;
    gl.uniform1f(U.u_aspect, Math.max(0.5, Math.min(3, w / h)));
  }

  function resize() {
    var w = hero.clientWidth, h = hero.clientHeight;
    if (!w || !h) return;
    var dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    var cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    var pixels = cw * ch;
    if (pixels > MAX_PIXELS) {
      var scale = Math.sqrt(MAX_PIXELS / pixels);
      cw = Math.max(1, Math.floor(cw * scale));
      ch = Math.max(1, Math.floor(ch * scale));
    }
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    if (ok) {
      gl.viewport(0, 0, cw, ch);
      setAspect();
    }
  }

  function draw(time) {
    if (!ok) return;
    gl.uniform1f(U.u_time, time);
    gl.uniform2f(U.u_mouse, mouse.x, mouse.y);
    gl.uniform2f(U.u_pointer, pointerUV.x, pointerUV.y);
    gl.uniform1f(U.u_pointerStrength, pointerStrength);
    gl.uniform1f(U.u_pointerWave, pointerWave);
    gl.uniform2f(U.u_pointerVel,
      Math.max(-2, Math.min(2, pointerVel.x)),
      Math.max(-2, Math.min(2, pointerVel.y)));
    gl.uniform1f(U.u_flowTime, flowTime);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.classList.add("is-live");
  }

  /* ---- Play/pause plumbing: IO + visibility + FRAME_MS pacing ---- */
  var raf = 0, lastDraw = 0, elapsed = 0;
  var inView = true;

  /* Pointer disruption only: raw pointer is stored on pointermove and
     converted to a UV target once per drawn frame (one rect read per
     frame). pointerUV chases it with a ~120ms time constant, pointerVel
     tracks its smoothed velocity (UV/sec), pointerStrength fades in on
     entry and decays more slowly on exit, and pointerWave (movement
     energy) rises quickly with speed then settles over ~0.5s when the
     cursor rests — the disruption relaxes back into the ambient flow
     (flowTime, advanced unconditionally in frame()) rather than the
     mesh going still. All constants are time constants (tau), applied
     frame-rate independently. Inactive pointer holds the last UV;
     strength/wave/velocity ease to 0 and the flow continues without it. */
  var pointer = { x: 0, y: 0, active: false };
  var pointerFresh = false; /* snap on (re-)entry instead of sweeping in */
  var pointerUV = { x: 0.5, y: 0.5 };
  var pointerVel = { x: 0, y: 0 };
  var pointerStrength = 0;
  var pointerWave = 0;
  var flowTime = 0; /* ambient-flow clock (real seconds, FLOW_WRAP-cycled);
                       advances every drawn frame, pointer or not */
  var mouse = { x: 0, y: 0 }; /* legacy spot lean, derived from pointerUV */

  function chase(current, target, dt, tau) {
    return current + (target - current) * (1 - Math.exp(-dt / tau));
  }

  function updatePointer(dt) {
    var tx = pointerUV.x, ty = pointerUV.y;
    if (pointer.active) {
      var r = hero.getBoundingClientRect();
      if (r.width && r.height) {
        tx = Math.max(0, Math.min(1, (pointer.x - r.left) / r.width));
        ty = 1 - Math.max(0, Math.min(1, (pointer.y - r.top) / r.height));
      }
    }
    if (pointerFresh) {
      pointerUV.x = tx;
      pointerUV.y = ty;
      pointerVel.x = 0;
      pointerVel.y = 0;
      pointerFresh = false;
    } else if (dt > 0) {
      var px = pointerUV.x, py = pointerUV.y;
      pointerUV.x = chase(px, tx, dt, 0.12);
      pointerUV.y = chase(py, ty, dt, 0.12);
      pointerVel.x = chase(pointerVel.x, (pointerUV.x - px) / dt, dt, 0.16);
      pointerVel.y = chase(pointerVel.y, (pointerUV.y - py) / dt, dt, 0.16);
    }
    var targetStrength =
      (pointer.active && !reduceMotion.matches) ? 1 : 0;
    pointerStrength = chase(pointerStrength, targetStrength, dt,
      targetStrength > pointerStrength ? 0.22 : 0.45);
    if (pointerStrength < 0.001 && !targetStrength) pointerStrength = 0;
    var speed = Math.sqrt(
      pointerVel.x * pointerVel.x + pointerVel.y * pointerVel.y);
    var targetWave = pointer.active ? Math.min(1, speed / 1.1) : 0;
    pointerWave = chase(pointerWave, targetWave, dt,
      targetWave > pointerWave ? 0.12 : 0.55);
    /* Spot lean follows the same smoothed cursor, faded by strength. */
    mouse.x = (pointerUV.x - 0.5) * 2 * MOUSE_MAX * pointerStrength;
    mouse.y = (pointerUV.y - 0.5) * 2 * MOUSE_MAX * pointerStrength;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - lastDraw < FRAME_MS) return;
    /* Real time since the last drawn frame. (Previously measured from the
       previous animation tick, which discarded the skipped tick's time
       and ran every ambient clock at half speed.) */
    var dt = Math.max(0.001, Math.min(0.1, (now - lastDraw) / 1000));
    lastDraw = now;
    elapsed += dt * SPEED;
    flowTime += dt; /* ambient flow: unconditional, pointer or not */
    if (flowTime > FLOW_WRAP) flowTime -= FLOW_WRAP;
    updatePointer(dt);
    draw(elapsed);
  }

  function sync() {
    var shouldPlay = ok && inView && !document.hidden && !reduceMotion.matches;
    if (shouldPlay && !raf) {
      lastDraw = 0;
      raf = requestAnimationFrame(frame);
    } else if (!shouldPlay && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function drawStatic() {
    if (!ok) return;
    resize();
    applyColors();
    draw(1.2);
  }

  canvas.addEventListener("webglcontextlost", function (e) {
    e.preventDefault();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    fail();
  });

  if (!initGL()) {
    fail();
    return;
  }
  ok = true;

  resize();
  applyColors();

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
      sync();
    }, { threshold: 0 }).observe(hero);
  }

  if ("ResizeObserver" in window) {
    new ResizeObserver(function () {
      resize();
      if (reduceMotion.matches) drawStatic();
    }).observe(hero);
  } else {
    window.addEventListener("resize", function () {
      resize();
      if (reduceMotion.matches) drawStatic();
    });
  }

  document.addEventListener("visibilitychange", sync);

  /* Theme follows <html data-theme> (set by the head bootstrap + toggle). */
  new MutationObserver(function () {
    applyColors();
    if (reduceMotion.matches) drawStatic();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  var darkMq = window.matchMedia("(prefers-color-scheme: dark)");
  var onScheme = function () {
    if (!document.documentElement.getAttribute("data-theme")) {
      applyColors();
      if (reduceMotion.matches) drawStatic();
    }
  };
  if (darkMq.addEventListener) darkMq.addEventListener("change", onScheme);
  else if (darkMq.addListener) darkMq.addListener(onScheme);

  /* Mouse only for disruption: touch/pen get the ambient flow with no
     pointer effect; leaving the hero or the window eases back to flow.
     Listeners are passive and always registered; reduced-motion users are
     ignored in the handler and by the static path, so toggling the OS
     setting mid-session works both ways. Canvas stays pointer-events:none
     (CSS), so hero links/text selection are never blocked. */
  hero.addEventListener("pointermove", function (e) {
    if (e.pointerType && e.pointerType !== "mouse") return;
    if (reduceMotion.matches) return;
    if (!pointer.active) pointerFresh = true;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
  }, { passive: true });
  hero.addEventListener("pointerleave", function () { pointer.active = false; });
  window.addEventListener("pointerout", function (e) {
    if (!e.relatedTarget) pointer.active = false;
  });

  if (reduceMotion.addEventListener) {
    reduceMotion.addEventListener("change", function () {
      if (reduceMotion.matches) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        pointer.active = false;
        pointerStrength = 0;
        pointerWave = 0;
        pointerVel.x = 0;
        pointerVel.y = 0;
        mouse.x = 0;
        mouse.y = 0;
        drawStatic();
      } else {
        sync();
      }
    });
  }

  if (reduceMotion.matches) {
    drawStatic(); /* at most one static frame; CSS layers remain beneath */
  } else {
    sync();
  }
})();
