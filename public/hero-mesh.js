/* ==========================================================================
   Gati — Subtle Onboarding Gradient Pools + Short Silk Wisps (home page only)
   --------------------------------------------------------------------------
   Single-loop dual-canvas animation uniting `gati-app` onboarding/auth
   (`auth-canvas.web.tsx`) with a soft pointer glass halo:
     1. Layer A (WebGL2 `[data-airstream-field]`):
        - Mild drifting warm/cool onboarding radial gradient pools & pointer
          sunlight-through-glass aura (read from CSS `--ui-airstream-*`).
        - Premultiplied bottom gradient transparency (`alpha: true`).
     2. Layer B (2D Canvas `[data-airstream-ribbons]`):
        - 130 short, whisper-subtle silk wisps aligned to the ~26.4° upward-
          right trajectory, parting smoothly around `<GatiWing>` & cursor,
          gently responding to hovered app-demo pillar tabs (`Chat/Tasks/Files/AI`),
          paired with feathered click ripples and a 2% matte grain tile.
   Zero external dependencies. Theme-reactive & `prefers-reduced-motion` safe.
   ========================================================================== */
(function () {
  "use strict";

  var container = document.querySelector("[data-ui-airstream]");
  var glCanvas = container
    ? container.querySelector("[data-airstream-field]")
    : document.querySelector(".hero__mesh");
  var ribbonCanvas = container
    ? container.querySelector("[data-airstream-ribbons]")
    : null;
  var hero = glCanvas ? glCanvas.closest(".hero--centered") : null;
  if (!hero || (!glCanvas && !ribbonCanvas)) return;

  var markEl = hero.querySelector(".hero__mark");
  var titleEl = hero.querySelector("#hero-title");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

  var MAX_DPR = 2.0;
  var MAX_PIXELS = 2600000;
  var RIBBON_ANGLE = -0.46;   /* 2D top-down upward-right ~26.4 deg */
  var RIBBON_COUNT = 130;
  var TRAIL_POINTS = 12;

  function isDarkTheme() {
    var attr = document.documentElement.getAttribute("data-theme");
    if (attr === "dark") return true;
    if (attr === "light") return false;
    return darkQuery.matches;
  }

  function parseCssColor(str, fallbackRgb) {
    if (!str) return fallbackRgb;
    var s = str.trim();
    if (s.charAt(0) === "#") {
      var h = s.slice(1);
      if (h.length === 3) {
        return [
          parseInt(h.charAt(0) + h.charAt(0), 16),
          parseInt(h.charAt(1) + h.charAt(1), 16),
          parseInt(h.charAt(2) + h.charAt(2), 16)
        ];
      }
      if (h.length >= 6) {
        return [
          parseInt(h.slice(0, 2), 16),
          parseInt(h.slice(2, 4), 16),
          parseInt(h.slice(4, 6), 16)
        ];
      }
    }
    var m = s.match(/rgba?\((\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
    if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
    return fallbackRgb;
  }

  function rgbaStr(rgb, a) {
    return "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + "," + Math.max(0, Math.min(1, a)).toFixed(4) + ")";
  }

  function isInteractiveTarget(target) {
    if (!target || typeof target.closest !== "function") return false;
    return Boolean(target.closest("a, button, input, textarea, select, label, [role='tab'], [role='button']"));
  }

  function pillarBlendTargets(pillar) {
    if (pillar === "chat") return { waveAmp: 1, parallelBias: 0, layerLock: 0, radialPull: 0 };
    if (pillar === "projects") return { waveAmp: 0, parallelBias: 1, layerLock: 0, radialPull: 0 };
    if (pillar === "files") return { waveAmp: 0, parallelBias: 0, layerLock: 1, radialPull: 0 };
    if (pillar === "ai") return { waveAmp: 0, parallelBias: 0, layerLock: 0, radialPull: 1 };
    return { waveAmp: 0, parallelBias: 0, layerLock: 0, radialPull: 0 };
  }

  /* ── WebGL2 Setup (Layer A) ──────────────────────────────────────────────── */
  var VERT_SRC = [
    "#version 300 es",
    "precision highp float;",
    "const vec2 POS[3] = vec2[3](",
    "  vec2(-1.0, -1.0),",
    "  vec2( 3.0, -1.0),",
    "  vec2(-1.0,  3.0)",
    ");",
    "out vec2 v_uv;",
    "void main() {",
    "  vec2 p = POS[gl_VertexID];",
    "  v_uv = p * 0.5 + 0.5;",
    "  gl_Position = vec4(p, 0.0, 1.0);",
    "}"
  ].join("\n");

  var FRAG_SRC = [
    "#version 300 es",
    "precision highp float;",
    "",
    "in vec2 v_uv;",
    "out vec4 fragColor;",
    "",
    "uniform vec2  u_res;",
    "uniform float u_time;",
    "uniform float u_theme;",
    "uniform vec2  u_mouse;",
    "uniform float u_hover;",
    "uniform vec2  u_focal;",
    "uniform vec3  u_warm;",
    "uniform vec3  u_cool;",
    "",
    "float hash12(vec2 p) {",
    "  vec3 p3 = fract(vec3(p.xyx) * 0.1031);",
    "  p3 += dot(p3, p3.yzx + 33.33);",
    "  return fract((p3.x + p3.y) * p3.z);",
    "}",
    "",
    "void main() {",
    "  float aspect = u_res.x / max(u_res.y, 1.0);",
    "  vec2 uv = v_uv;",
    "",
    "  /* ── Mild drifting onboarding gradient pools ────────────────────────── */",
    "  float maxSpan = max(aspect, 1.0);",
    "  vec2 p1 = vec2(0.24 * aspect + sin(u_time * 0.22) * 0.045 * aspect, 0.68 - cos(u_time * 0.18) * 0.038);",
    "  float d1 = length(vec2(uv.x * aspect, uv.y) - p1) / (0.62 * maxSpan);",
    "  float w1 = pow(clamp(1.0 - d1, 0.0, 1.0), 2.1);",
    "",
    "  vec2 p2 = vec2(0.78 * aspect + cos(u_time * 0.19) * 0.040 * aspect, 0.32 - sin(u_time * 0.24) * 0.034);",
    "  float d2 = length(vec2(uv.x * aspect, uv.y) - p2) / (0.58 * maxSpan);",
    "  float w2 = pow(clamp(1.0 - d2, 0.0, 1.0), 2.0);",
    "",
    "  vec2 p3 = vec2(u_focal.x * aspect + sin(u_time * 0.30) * 0.015, u_focal.y - cos(u_time * 0.26) * 0.015);",
    "  float d3 = length(vec2(uv.x * aspect, uv.y) - p3) / (0.44 * maxSpan);",
    "  float w3 = pow(clamp(1.0 - d3, 0.0, 1.0), 2.2);",
    "",
    "  float dPtr = length(vec2(uv.x * aspect, uv.y) - vec2(u_mouse.x * aspect, u_mouse.y)) / 0.26;",
    "  float wPtr = pow(clamp(1.0 - dPtr, 0.0, 1.0), 2.2) * u_hover;",
    "",
    "  /* Light ground + mild onboarding pools */",
    "  vec3 lBg   = vec3(0.9608, 0.9451, 0.9255); /* #f5f1ec */",
    "  vec3 lCard = vec3(1.0000, 1.0000, 1.0000);",
    "",
    "  vec3 lightCol = lBg;",
    "  lightCol = mix(lightCol, u_warm, w1 * 0.072);",
    "  lightCol = mix(lightCol, u_cool, w2 * 0.036);",
    "  lightCol = mix(lightCol, lCard,  w3 * 0.42);",
    "  lightCol = mix(lightCol, lCard,  wPtr * 0.22);",
    "",
    "  /* Softened Dark ground + quiet onboarding pools */",
    "  vec3 dBg   = vec3(0.0863, 0.0824, 0.0745); /* #161513 */",
    "  vec3 dSec  = vec3(0.1490, 0.1451, 0.1294); /* #262521 */",
    "  vec3 dAsh  = vec3(0.6078, 0.5882, 0.5569); /* #9b968e */",
    "",
    "  vec3 darkCol = dBg;",
    "  darkCol = mix(darkCol, dAsh,  w1 * 0.050);",
    "  darkCol = mix(darkCol, dSec,  w2 * 0.38);",
    "  darkCol = mix(darkCol, dAsh,  w3 * 0.045);",
    "  darkCol = mix(darkCol, dAsh,  wPtr * 0.038);",
    "",
    "  vec3 col = mix(lightCol, darkCol, u_theme);",
    "  float endAlpha = smoothstep(0.0, 0.26, uv.y);",
    "",
    "  float dither = (hash12(gl_FragCoord.xy + fract(u_time) * 17.3) - 0.5) / 255.0;",
    "  vec3 outRgb = clamp(col + dither, 0.0, 1.0);",
    "  fragColor = vec4(outRgb * endAlpha, endAlpha);",
    "}"
  ].join("\n");

  function compileShader(glCtx, type, source) {
    var shader = glCtx.createShader(type);
    if (!shader) return null;
    glCtx.shaderSource(shader, source);
    glCtx.compileShader(shader);
    if (!glCtx.getShaderParameter(shader, glCtx.COMPILE_STATUS)) {
      console.warn("[hero-mesh] Shader compile error:", glCtx.getShaderInfoLog(shader));
      glCtx.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function createProgram(glCtx, vsSrc, fsSrc) {
    var vs = compileShader(glCtx, glCtx.VERTEX_SHADER, vsSrc);
    var fs = compileShader(glCtx, glCtx.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return null;
    }
    var prog = glCtx.createProgram();
    if (!prog) return null;
    glCtx.attachShader(prog, vs);
    glCtx.attachShader(prog, fs);
    glCtx.linkProgram(prog);
    glCtx.deleteShader(vs);
    glCtx.deleteShader(fs);
    if (!glCtx.getProgramParameter(prog, glCtx.LINK_STATUS)) {
      console.warn("[hero-mesh] Program link error:", glCtx.getProgramInfoLog(prog));
      glCtx.deleteProgram(prog);
      return null;
    }
    return prog;
  }

  var gl = glCanvas
    ? glCanvas.getContext("webgl2", {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance"
      })
    : null;

  var program = gl ? createProgram(gl, VERT_SRC, FRAG_SRC) : null;
  var vao = program ? gl.createVertexArray() : null;
  var uLoc = program
    ? {
        res: gl.getUniformLocation(program, "u_res"),
        time: gl.getUniformLocation(program, "u_time"),
        theme: gl.getUniformLocation(program, "u_theme"),
        mouse: gl.getUniformLocation(program, "u_mouse"),
        hover: gl.getUniformLocation(program, "u_hover"),
        focal: gl.getUniformLocation(program, "u_focal"),
        warm: gl.getUniformLocation(program, "u_warm"),
        cool: gl.getUniformLocation(program, "u_cool")
      }
    : null;

  /* ── 2D Ribbon Context + Matte Grain (Layer B) ──────────────────────────── */
  var rCtx = ribbonCanvas ? ribbonCanvas.getContext("2d") : null;

  function createMatteGrainPattern(ctx2d, grainRgb, isDark) {
    var tile = document.createElement("canvas");
    tile.width = 128;
    tile.height = 128;
    var tctx = tile.getContext("2d");
    if (!tctx) return null;
    for (var i = 0; i < 420; i++) {
      var gx = Math.floor(Math.random() * 128);
      var gy = Math.floor(Math.random() * 128);
      var a = isDark ? 0.006 + Math.random() * 0.008 : 0.009 + Math.random() * 0.011;
      tctx.fillStyle = rgbaStr(grainRgb, a);
      tctx.fillRect(gx, gy, 1, 1);
    }
    return ctx2d.createPattern(tile, "repeat");
  }

  function createSilkRibbon(w, h, scatter) {
    var x = scatter ? Math.random() * w : -40 - Math.random() * 80;
    var y = scatter ? Math.random() * h : Math.random() * (h + 160) - 40;
    return {
      x: x,
      y: y,
      xs: [x],
      ys: [y],
      speed: 1.3 + Math.random() * 1.8,
      width: 0.65 + Math.random() * 0.85,
      alpha: 0.14 + Math.random() * 0.28,
      phaseOffset: Math.random() * Math.PI * 2,
      accent: Math.random() < 0.25
    };
  }

  var ribbons = [];
  var ripples = [];
  var baseCos = Math.cos(RIBBON_ANGLE);
  var baseSin = Math.sin(RIBBON_ANGLE);
  var grainDarkMode = null;
  var grainPattern = null;

  /* ── Shared Runtime State ────────────────────────────────────────────────── */
  var state = {
    cssW: 0,
    cssH: 0,
    glW: 0,
    glH: 0,
    dpr: 1,
    time: 0.0,
    theme: isDarkTheme() ? 1.0 : 0.0,
    targetTheme: isDarkTheme() ? 1.0 : 0.0,
    mouseX: 0.5,
    mouseY: 0.5,
    targetMouseX: 0.5,
    targetMouseY: 0.5,
    hover: 0.0,
    targetHover: 0.0,
    focalX: 0.5,
    focalY: 0.72,
    focalCssX: 0,
    focalCssY: 0,
    titleCssY: 0,
    titleHalfW: 220,
    activePillar: null,
    waveBlend: 0,
    parallelBlend: 0,
    layerBlend: 0,
    radialBlend: 0,
    warmRgb: [251, 191, 36],
    coolRgb: [37, 99, 235],
    visible: true,
    rafId: 0,
    lastTs: 0,
    frames: 0,
    liveMarked: false
  };

  function syncCssTokens() {
    var target = container || hero;
    var cs = window.getComputedStyle(target);
    state.warmRgb = parseCssColor(cs.getPropertyValue("--ui-airstream-warm"), [251, 191, 36]);
    state.coolRgb = parseCssColor(cs.getPropertyValue("--ui-airstream-cool"), [37, 99, 235]);
  }

  function resize() {
    var rect = hero.getBoundingClientRect();
    var cssW = Math.max(1, Math.round(rect.width));
    var cssH = Math.max(1, Math.round(rect.height));
    var dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

    state.cssW = cssW;
    state.cssH = cssH;
    state.dpr = dpr;

    if (glCanvas) {
      var pxW = Math.round(cssW * dpr);
      var pxH = Math.round(cssH * dpr);
      if (pxW * pxH > MAX_PIXELS) {
        var scale = Math.sqrt(MAX_PIXELS / (pxW * pxH));
        pxW = Math.max(1, Math.round(pxW * scale));
        pxH = Math.max(1, Math.round(pxH * scale));
      }
      if (glCanvas.width !== pxW || glCanvas.height !== pxH) {
        glCanvas.width = pxW;
        glCanvas.height = pxH;
      }
      state.glW = pxW;
      state.glH = pxH;
    }

    if (ribbonCanvas) {
      var rW = Math.max(1, Math.floor(cssW * dpr));
      var rH = Math.max(1, Math.floor(cssH * dpr));
      if (ribbonCanvas.width !== rW || ribbonCanvas.height !== rH) {
        ribbonCanvas.width = rW;
        ribbonCanvas.height = rH;
      }
    }

    if (markEl) {
      var mr = markEl.getBoundingClientRect();
      state.focalCssX = (mr.left - rect.left) + mr.width * 0.5;
      state.focalCssY = (mr.top - rect.top) + mr.height * 0.5;
      state.focalX = Math.max(0.1, Math.min(0.9, state.focalCssX / cssW));
      state.focalY = Math.max(0.1, Math.min(0.95, 1.0 - state.focalCssY / cssH));
    } else {
      state.focalCssX = cssW * 0.5;
      state.focalCssY = cssH * 0.24;
      state.focalX = 0.5;
      state.focalY = 0.76;
    }

    if (titleEl) {
      var tr = titleEl.getBoundingClientRect();
      state.titleCssY = (tr.top - rect.top) + tr.height * 0.5;
      state.titleHalfW = Math.max(160, tr.width * 0.54);
    } else {
      state.titleCssY = cssH * 0.34;
      state.titleHalfW = 220;
    }

    if (!ribbons.length && rCtx) {
      for (var i = 0; i < RIBBON_COUNT; i++) {
        ribbons.push(createSilkRibbon(cssW, cssH, true));
      }
      /* Pre-warm ribbon trails so full tapered tails render from frame 1 */
      for (var wStep = 0; wStep < 14; wStep++) {
        renderRibbons(0.016, true, true);
      }
    }

    syncCssTokens();
  }

  function renderWebGL() {
    if (!gl || !program || state.glW <= 0 || state.glH <= 0) return;
    gl.viewport(0, 0, state.glW, state.glH);
    gl.clearColor(0.0, 0.0, 0.0, 0.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform2f(uLoc.res, state.glW, state.glH);
    gl.uniform1f(uLoc.time, state.time);
    gl.uniform1f(uLoc.theme, state.theme);
    gl.uniform2f(uLoc.mouse, state.mouseX, state.mouseY);
    gl.uniform1f(uLoc.hover, state.hover);
    gl.uniform2f(uLoc.focal, state.focalX, state.focalY);
    gl.uniform3f(uLoc.warm, state.warmRgb[0] / 255, state.warmRgb[1] / 255, state.warmRgb[2] / 255);
    gl.uniform3f(uLoc.cool, state.coolRgb[0] / 255, state.coolRgb[1] / 255, state.coolRgb[2] / 255);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  function renderRibbons(dt, animate, dryRun) {
    if (!rCtx || state.cssW <= 0 || state.cssH <= 0) return;

    var w = state.cssW;
    var h = state.cssH;
    var dpr = state.dpr;
    var isDark = state.theme >= 0.5;
    var isWide = w >= 768;

    var inkRgb = isDark ? [226, 221, 213] : [17, 17, 17];
    var mutedRgb = isDark ? [168, 162, 152] : [98, 98, 96];
    var waveRgb = isDark ? [155, 150, 142] : [211, 206, 198];

    if (grainDarkMode !== isDark) {
      grainDarkMode = isDark;
      grainPattern = createMatteGrainPattern(rCtx, mutedRgb, isDark);
    }

    var ptrCssX = state.mouseX * w;
    var ptrCssY = (1.0 - state.mouseY) * h;
    var ptrActive = state.hover > 0.02 && !reduceMotion.matches;

    var focalX = state.focalCssX;
    var focalY = state.focalCssY;
    var foilRx = isWide ? 115 : 68;
    var foilRy = isWide ? 62 : 38;

    if (!dryRun) {
      rCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rCtx.clearRect(0, 0, w, h);
    }

    var themeScale = isDark ? 0.50 : 0.65;
    var maxCap = isDark ? 0.16 : 0.24;
    var waveBlend = state.waveBlend;
    var parallelBlend = state.parallelBlend;
    var layerBlend = state.layerBlend;
    var radialBlend = state.radialBlend;

    for (var i = 0; i < ribbons.length; i++) {
      var r = ribbons[i];
      var vx = baseCos;
      var vy = baseSin;
      var speedBoost = 1.0;

      /* Subtle pillar lens modulation when hovering/focusing Chat/Tasks/Files/AI tabs */
      if (waveBlend > 0.01) {
        var wave = Math.sin(r.x * 0.016 - state.time * 2.4 + r.phaseOffset) * 0.55;
        vx += -baseSin * wave * waveBlend;
        vy += baseCos * wave * waveBlend;
      }
      if (parallelBlend > 0.01) {
        var band = Math.round(r.y / 44) * 44;
        vy += (band - r.y) * 0.016 * parallelBlend;
      }
      if (layerBlend > 0.01) {
        vx = vx * (1 - layerBlend * 0.7) + 1.0 * (layerBlend * 0.7);
        vy = vy * (1 - layerBlend * 0.85);
      }
      if (radialBlend > 0.01) {
        var tx = focalX - r.x;
        var ty = focalY - r.y;
        var td = Math.hypot(tx, ty) || 1;
        vx = vx * (1 - radialBlend * 0.48) + (tx / td) * (radialBlend * 0.55);
        vy = vy * (1 - radialBlend * 0.48) + (ty / td) * (radialBlend * 0.55);
      }

      /* Smooth airfoil deflection around the GatiWing focal mark */
      var dxWing = (r.x - focalX) / foilRx;
      var dyWing = (r.y - focalY) / foilRy;
      var wingDistSq = dxWing * dxWing + dyWing * dyWing;
      if (wingDistSq < 4.5 && wingDistSq > 0.08) {
        var wingDist = Math.sqrt(wingDistSq);
        var repel = (1.0 / Math.max(0.5, wingDistSq)) * 0.42;
        vx += (dxWing / wingDist) * repel;
        vy += (dyWing / wingDist) * repel;
        speedBoost += Math.min(0.85, repel * 0.78);
      }

      /* Silky cursor fluid deflection + swirl from auth-canvas.web.tsx */
      if (ptrActive) {
        var dxPtr = r.x - ptrCssX;
        var dyPtr = r.y - ptrCssY;
        var ptrDist = Math.hypot(dxPtr, dyPtr);
        if (ptrDist < 185 && ptrDist > 4) {
          var influence = Math.pow(1.0 - ptrDist / 185, 2) * state.hover;
          vx += (-dyPtr / ptrDist) * influence * 1.2 + (dxPtr / ptrDist) * influence * 0.35;
          vy += (dxPtr / ptrDist) * influence * 1.2 + (dyPtr / ptrDist) * influence * 0.35;
          speedBoost += influence * 0.75;
        }
      }

      /* Gentle ripple nudge */
      for (var sIdx = 0; sIdx < ripples.length; sIdx++) {
        var sw = ripples[sIdx];
        var sdx = r.x - sw.x;
        var sdy = r.y - sw.y;
        var sd = Math.hypot(sdx, sdy) || 1;
        var bandDist = Math.abs(sd - sw.radius);
        if (bandDist < 44) {
          var kick = (1.0 - bandDist / 44) * 0.45;
          vx += (sdx / sd) * kick;
          vy += (sdy / sd) * kick;
        }
      }

      var norm = Math.hypot(vx, vy) || 1;
      vx /= norm;
      vy /= norm;

      if (animate) {
        var stepDist = r.speed * speedBoost * (dt * 60);
        r.x += vx * stepDist;
        r.y += vy * stepDist;
        r.xs.push(r.x);
        r.ys.push(r.y);
        if (r.xs.length > TRAIL_POINTS) {
          r.xs.shift();
          r.ys.shift();
        }
        if (r.x > w + 80 || r.y < -80 || r.x < -100 || r.y > h + 100) {
          var fromBottom = Math.random() < 0.45;
          var nx = fromBottom ? Math.random() * (w * 0.9) : -40;
          var ny = fromBottom ? h + 40 : Math.random() * (h + 40);
          r.x = nx;
          r.y = ny;
          r.xs = [nx];
          r.ys = [ny];
          continue;
        }
      } else if (r.xs.length < 2) {
        r.xs = [r.x - vx * 18, r.x];
        r.ys = [r.y - vy * 18, r.y];
      }

      if (!dryRun && r.xs.length >= 2) {
        var hdx = (r.x - w * 0.5) / state.titleHalfW;
        var hdy = (r.y - state.titleCssY) / 88;
        var headQuiet = Math.exp(-(hdx * hdx + hdy * hdy) * 1.2);
        var textAtten = 1.0 - 0.58 * headQuiet;

        var ribbonRgb = r.accent ? inkRgb : mutedRgb;
        var peakAlpha = Math.min(maxCap, r.alpha * themeScale * (r.accent ? 1.18 : 1.0)) * textAtten;
        if (peakAlpha <= 0.004) continue;

        var x0 = r.xs[0];
        var y0 = r.ys[0];
        var grad = rCtx.createLinearGradient(x0, y0, r.x, r.y);
        grad.addColorStop(0, rgbaStr(ribbonRgb, 0));
        grad.addColorStop(0.65, rgbaStr(ribbonRgb, peakAlpha));
        grad.addColorStop(1, rgbaStr(ribbonRgb, 0));

        rCtx.strokeStyle = grad;
        rCtx.lineWidth = r.width;
        rCtx.lineCap = "round";
        rCtx.lineJoin = "round";
        rCtx.beginPath();
        rCtx.moveTo(x0, y0);
        for (var k = 1; k < r.xs.length; k++) {
          rCtx.lineTo(r.xs[k], r.ys[k]);
        }
        rCtx.stroke();
      }
    }

    if (!dryRun) {
      /* Ultra-mild feathered click ripple waves */
      for (var j = ripples.length - 1; j >= 0; j--) {
        var rp = ripples[j];
        if (animate) {
          rp.radius += dt * 230;
        }
        if (rp.radius >= rp.maxRadius) {
          ripples.splice(j, 1);
          continue;
        }
        var progress = rp.radius / rp.maxRadius;
        var basePeak = isDark ? 0.055 : 0.075;
        var alpha = Math.sin(progress * Math.PI) * basePeak * rp.intensity;
        if (alpha <= 0.002) continue;

        var rg = rCtx.createRadialGradient(
          rp.x,
          rp.y,
          Math.max(1, rp.radius - 36),
          rp.x,
          rp.y,
          rp.radius + 36
        );
        rg.addColorStop(0, rgbaStr(waveRgb, 0));
        rg.addColorStop(0.28, rgbaStr(waveRgb, alpha * 0.35));
        rg.addColorStop(0.5, rgbaStr(waveRgb, alpha));
        rg.addColorStop(0.72, rgbaStr(waveRgb, alpha * 0.35));
        rg.addColorStop(1, rgbaStr(waveRgb, 0));
        rCtx.strokeStyle = rg;
        rCtx.lineWidth = 44;
        rCtx.beginPath();
        rCtx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
        rCtx.stroke();
      }

      /* Faint 2% matte grain tile to keep dark & light gradients smooth */
      if (grainPattern) {
        rCtx.fillStyle = grainPattern;
        rCtx.fillRect(0, 0, w, h);
      }
    }
  }

  function renderFrame(dt, animate) {
    renderWebGL();
    renderRibbons(dt, animate, false);
    state.frames += 1;
    if (!state.liveMarked) {
      state.liveMarked = true;
      if (glCanvas) glCanvas.classList.add("is-live");
      if (ribbonCanvas) ribbonCanvas.classList.add("is-live");
    }
  }

  function step(ts) {
    state.rafId = 0;
    if (!state.visible || document.hidden || reduceMotion.matches) return;

    var dt = state.lastTs ? Math.min((ts - state.lastTs) / 1000, 0.05) : 0.016;
    state.lastTs = ts;
    state.time += dt;

    var dampFast = 1.0 - Math.exp(-dt * 10.0);
    var dampMed = 1.0 - Math.exp(-dt * 6.5);
    state.mouseX += (state.targetMouseX - state.mouseX) * dampFast;
    state.mouseY += (state.targetMouseY - state.mouseY) * dampFast;
    state.hover += (state.targetHover - state.hover) * dampMed;
    state.theme += (state.targetTheme - state.theme) * dampMed;

    var lens = pillarBlendTargets(state.activePillar);
    state.waveBlend += (lens.waveAmp - state.waveBlend) * dampMed;
    state.parallelBlend += (lens.parallelBias - state.parallelBlend) * dampMed;
    state.layerBlend += (lens.layerLock - state.layerBlend) * dampMed;
    state.radialBlend += (lens.radialPull - state.radialBlend) * dampMed;

    renderFrame(dt, true);
    state.rafId = window.requestAnimationFrame(step);
  }

  function startLoop() {
    if (reduceMotion.matches) {
      state.theme = state.targetTheme;
      renderFrame(0.016, false);
      return;
    }
    if (!state.rafId && state.visible && !document.hidden) {
      state.lastTs = 0;
      state.rafId = window.requestAnimationFrame(step);
    }
  }

  function stopLoop() {
    if (state.rafId) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
  }

  function updatePointer(clientX, clientY) {
    var rect = hero.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    state.targetMouseX = Math.max(0.0, Math.min(1.0, (clientX - rect.left) / rect.width));
    state.targetMouseY = Math.max(0.0, Math.min(1.0, 1.0 - (clientY - rect.top) / rect.height));
    state.targetHover = 1.0;
  }

  hero.addEventListener("pointermove", function (e) {
    updatePointer(e.clientX, e.clientY);
  }, { passive: true });

  hero.addEventListener("pointerleave", function () {
    state.targetHover = 0.0;
  }, { passive: true });

  hero.addEventListener("pointerdown", function (e) {
    if (reduceMotion.matches || isInteractiveTarget(e.target)) return;
    var rect = hero.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    ripples.push({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      radius: 12,
      maxRadius: Math.max(state.cssW, state.cssH) * 0.45,
      intensity: 1.0
    });
    if (ripples.length > 5) ripples.shift();
  }, { passive: true });

  /* Sync pillar flow lens to hovered/focused app-demo tabs */
  var pillarMap = {
    "ad-tab-chat": "chat",
    "ad-tab-projects": "projects",
    "ad-tab-files": "files",
    "ad-tab-ai": "ai"
  };
  Object.keys(pillarMap).forEach(function (tabId) {
    var tabEl = document.getElementById(tabId);
    if (!tabEl) return;
    var name = pillarMap[tabId];
    tabEl.addEventListener("pointerenter", function () { state.activePillar = name; }, { passive: true });
    tabEl.addEventListener("focus", function () { state.activePillar = name; });
    tabEl.addEventListener("pointerleave", function () {
      if (state.activePillar === name) state.activePillar = null;
    }, { passive: true });
    tabEl.addEventListener("blur", function () {
      if (state.activePillar === name) state.activePillar = null;
    });
  });

  function syncTheme() {
    state.targetTheme = isDarkTheme() ? 1.0 : 0.0;
    syncCssTokens();
    if (reduceMotion.matches || document.hidden || !state.rafId) {
      state.theme = state.targetTheme;
      renderFrame(0.016, false);
    }
  }

  var themeObserver = new MutationObserver(syncTheme);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  if (darkQuery.addEventListener) {
    darkQuery.addEventListener("change", syncTheme);
  }

  if (typeof ResizeObserver !== "undefined") {
    var ro = new ResizeObserver(function () {
      resize();
      if (reduceMotion.matches || document.hidden || !state.rafId) renderFrame(0.016, false);
    });
    ro.observe(hero);
  } else {
    window.addEventListener("resize", resize, { passive: true });
  }

  if (typeof IntersectionObserver !== "undefined") {
    var io = new IntersectionObserver(function (entries) {
      var entry = entries[0];
      state.visible = !entry || entry.isIntersecting;
      if (state.visible) startLoop();
      else stopLoop();
    }, { threshold: 0.01 });
    io.observe(hero);
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stopLoop();
    else startLoop();
  });

  if (reduceMotion.addEventListener) {
    reduceMotion.addEventListener("change", function () {
      if (reduceMotion.matches) {
        stopLoop();
        state.theme = state.targetTheme;
        renderFrame(0.016, false);
      } else {
        startLoop();
      }
    });
  }

  hero.__gatiShader = {
    getState: function () {
      return {
        live: Boolean(
          (glCanvas && glCanvas.classList.contains("is-live")) ||
          (ribbonCanvas && ribbonCanvas.classList.contains("is-live"))
        ),
        webgl: Boolean(program),
        ribbonsCount: ribbons.length,
        activePillar: state.activePillar,
        width: state.glW || state.cssW,
        height: state.glH || state.cssH,
        time: Number(state.time.toFixed(3)),
        theme: Number(state.theme.toFixed(3)),
        targetTheme: state.targetTheme,
        hover: Number(state.hover.toFixed(3)),
        frames: state.frames
      };
    }
  };

  resize();
  renderFrame(0.016, false);
  startLoop();
})();
