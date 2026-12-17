/*
 * Real interactive 3D gym scene in vanilla WebGL (no library, works offline).
 *
 * Viva explanation, in simple words:
 *  - Every object (dumbbell bar, weight plates, kettlebell, orbiting plates)
 *    is built from vertices: points in 3D space (x, y, z).
 *  - A vertex shader moves those points with matrices: a perspective matrix
 *    (makes far things look smaller, like a real camera) plus rotation
 *    matrices (spin the scene around the X and Y axes).
 *  - A fragment shader colours each pixel using the surface normal (which
 *    way the surface faces) and a light direction, so plates get realistic
 *    shading and a soft teal/gold rim light on their edges.
 *  - Dragging changes the rotation angles with inertia (it keeps spinning
 *    briefly after release); auto-rotation resumes after a few idle seconds.
 *  - The login scene opens with a cinematic camera dolly: the camera starts
 *    far and to the side, then glides in over ~2.5 seconds and settles.
 */
(function () {
  "use strict";

  var VERT = [
    "attribute vec3 aPos; attribute vec3 aNorm; attribute vec3 aCol;",
    "uniform mat4 uMVP; uniform mat4 uModel;",
    "varying vec3 vNorm; varying vec3 vCol; varying vec3 vWorld;",
    "uniform float uAlpha;",
    "void main(){",
    "  vec4 w = uModel * vec4(aPos, 1.0);",
    "  vWorld = w.xyz;",
    "  vNorm = mat3(uModel) * aNorm;",
    "  vCol = aCol;",
    "  gl_Position = uMVP * vec4(aPos, 1.0);",
    "}"
  ].join("\n");

  var FRAG = [
    "precision mediump float;",
    "varying vec3 vNorm; varying vec3 vCol; varying vec3 vWorld;",
    "uniform float uAlpha;",
    "void main(){",
    "  vec3 N = normalize(vNorm);",
    "  vec3 L = normalize(vec3(0.55, 0.85, 0.65));",       // key light
    "  vec3 V = normalize(vec3(0.0, 0.25, 1.0));",          // camera dir
    "  float diff = max(dot(N, L), 0.0);",
    "  float spec = pow(max(dot(reflect(-L, N), V), 0.0), 42.0) * 0.55;",
    "  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);",  // edge glow
    "  vec3 rimCol = mix(vec3(0.08, 0.55, 0.48), vec3(0.85, 0.66, 0.32),",
    "                    clamp(N.x * 0.5 + 0.5, 0.0, 1.0));", // teal -> gold
    "  vec3 col = vCol * (0.34 + 0.78 * diff) + spec + rimCol * rim * 0.55;",
    "  gl_FragColor = vec4(col, uAlpha);",
    "}"
  ].join("\n");

  var POINT_VERT = [
    "attribute vec3 aPos; uniform mat4 uMVP; uniform float uSize;",
    "void main(){ gl_Position = uMVP * vec4(aPos, 1.0);",
    "  gl_PointSize = uSize / max(1.0, -gl_Position.z); }"
  ].join("\n");
  var POINT_FRAG = [
    "precision mediump float;",
    "void main(){ vec2 d = gl_PointCoord - 0.5;",
    "  float a = smoothstep(0.5, 0.05, length(d)) * 0.20;",
    "  gl_FragColor = vec4(0.85, 0.92, 0.82, a); }"
  ].join("\n");

  // ---- tiny matrix helpers (column-major, like WebGL expects) ----
  function perspective(fov, aspect, near, far) {
    var f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0,
            0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
  }
  function multiply(a, b) {
    var o = new Array(16);
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] +
                     a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }
  function translate(x, y, z) { return [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1]; }
  function rotX(a) { var c = Math.cos(a), s = Math.sin(a);
    return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]; }
  function rotY(a) { var c = Math.cos(a), s = Math.sin(a);
    return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]; }
  function rotZ(a) { var c = Math.cos(a), s = Math.sin(a);
    return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]; }
  function scaleM(s) { return [s,0,0,0, 0,s,0,0, 0,0,s,0, 0,0,0,1]; }

  // ---- geometry builders: push triangles into pos/norm/col arrays ----
  function Builder() { this.pos = []; this.norm = []; this.col = []; }
  Builder.prototype.tri = function (a, b, c, n, col) {
    var self = this;
    [a, b, c].forEach(function (v) {
      self.pos.push(v[0], v[1], v[2]);
      self.norm.push(n[0], n[1], n[2]);
      self.col.push(col[0], col[1], col[2]);
    });
  };
  // Cylinder whose axis runs along X (like a dumbbell bar / plate).
  Builder.prototype.cylinderX = function (cx, cy, cz, len, r, col, seg) {
    seg = seg || 40;
    var x0 = cx - len / 2, x1 = cx + len / 2, i, a0, a1;
    for (i = 0; i < seg; i++) {
      a0 = i / seg * Math.PI * 2; a1 = (i + 1) / seg * Math.PI * 2;
      var y0 = Math.cos(a0) * r, z0 = Math.sin(a0) * r;
      var y1 = Math.cos(a1) * r, z1 = Math.sin(a1) * r;
      var n = [0, Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2)];
      this.tri([x0, cy + y0, cz + z0], [x1, cy + y0, cz + z0], [x1, cy + y1, cz + z1], n, col);
      this.tri([x0, cy + y0, cz + z0], [x1, cy + y1, cz + z1], [x0, cy + y1, cz + z1], n, col);
      // end caps (fans) so plates look solid from the side
      this.tri([x0, cy, cz], [x0, cy + y1, cz + z1], [x0, cy + y0, cz + z0], [-1, 0, 0], col);
      this.tri([x1, cy, cz], [x1, cy + y0, cz + z0], [x1, cy + y1, cz + z1], [1, 0, 0], col);
    }
  };
  // Sphere (kettlebell body), squashed a little.
  Builder.prototype.sphere = function (cx, cy, cz, r, squash, col) {
    var lat = 22, lon = 30, i, j;
    function pt(la, lo) {
      return [cx + r * Math.cos(la) * Math.cos(lo),
              cy + r * squash * Math.sin(la),
              cz + r * Math.cos(la) * Math.sin(lo)];
    }
    for (i = 0; i < lat; i++) for (j = 0; j < lon; j++) {
      var la0 = -Math.PI / 2 + i / lat * Math.PI, la1 = -Math.PI / 2 + (i + 1) / lat * Math.PI;
      var lo0 = j / lon * Math.PI * 2, lo1 = (j + 1) / lon * Math.PI * 2;
      var mid = pt((la0 + la1) / 2, (lo0 + lo1) / 2);
      var n = [mid[0] - cx, (mid[1] - cy) / squash, mid[2] - cz];
      var nl = Math.hypot(n[0], n[1], n[2]) || 1;
      n = [n[0] / nl, n[1] / nl, n[2] / nl];
      this.tri(pt(la0, lo0), pt(la1, lo0), pt(la1, lo1), n, col);
      this.tri(pt(la0, lo0), pt(la1, lo1), pt(la0, lo1), n, col);
    }
  };
  // Torus (kettlebell handle / orbit ring), in the XY plane by default.
  Builder.prototype.torus = function (cx, cy, cz, R, r, col, tiltX) {
    var seg = 36, tube = 14, i, j, self = this;
    function pt(a, b) {
      var x = (R + r * Math.cos(b)) * Math.cos(a);
      var y = (R + r * Math.cos(b)) * Math.sin(a);
      var z = r * Math.sin(b);
      if (tiltX) { var y2 = y * Math.cos(tiltX) - z * Math.sin(tiltX);
                   z = y * Math.sin(tiltX) + z * Math.cos(tiltX); y = y2; }
      return [cx + x, cy + y, cz + z];
    }
    for (i = 0; i < seg; i++) for (j = 0; j < tube; j++) {
      var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      var b0 = j / tube * Math.PI * 2, b1 = (j + 1) / tube * Math.PI * 2;
      var c = pt((a0 + a1) / 2, 0), m = pt((a0 + a1) / 2, (b0 + b1) / 2);
      var n = [m[0] - c[0], m[1] - c[1], m[2] - c[2]];
      var nl = Math.hypot(n[0], n[1], n[2]) || 1;
      n = [n[0] / nl, n[1] / nl, n[2] / nl];
      self.tri(pt(a0, b0), pt(a1, b0), pt(a1, b1), n, col);
      self.tri(pt(a0, b0), pt(a1, b1), pt(a0, b1), n, col);
    }
  };

  var STEEL = [0.62, 0.66, 0.66], DARK = [0.10, 0.13, 0.13],
      PLATE = [0.23, 0.28, 0.28], PLATE2 = [0.30, 0.36, 0.34],
      TEAL = [0.05, 0.42, 0.38], LIME = [0.72, 0.47, 0.12];

  function buildDumbbell() {
    var b = new Builder();
    b.cylinderX(0, 0, 0, 3.6, 0.085, STEEL, 24);            // bar
    b.cylinderX(0, 0, 0, 1.1, 0.105, DARK, 24);             // knurl grip
    [-1, 1].forEach(function (s) {
      b.cylinderX(s * 1.52, 0, 0, 0.24, 0.88, PLATE);       // big plate
      b.cylinderX(s * 1.52, 0, 0, 0.26, 0.30, TEAL);        // hub accent
      b.cylinderX(s * 1.28, 0, 0, 0.20, 0.72, PLATE2);
      b.cylinderX(s * 1.06, 0, 0, 0.17, 0.57, PLATE);
      b.cylinderX(s * 0.93, 0, 0, 0.06, 0.60, LIME);        // accent ring
      b.cylinderX(s * 0.82, 0, 0, 0.14, 0.17, STEEL);       // collar
    });
    return b;
  }
  function buildKettlebell() {
    var b = new Builder();
    b.sphere(0, -0.15, 0, 0.52, 0.92, PLATE);
    b.torus(0, 0.42, 0, 0.34, 0.075, DARK, 0);              // handle
    b.cylinderX(0, -0.15, 0, 0.06, 0.54, TEAL, 36);         // accent band
    return b;
  }
  function buildPlate() {
    var b = new Builder();
    b.cylinderX(0, 0, 0, 0.16, 0.55, PLATE2);
    b.cylinderX(0, 0, 0, 0.18, 0.20, LIME);
    return b;
  }
  function buildShadow() {
    var b = new Builder(), seg = 40, i;
    for (i = 0; i < seg; i++) {
      var a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      b.tri([0, 0, 0],
            [Math.cos(a0) * 1.9, 0, Math.sin(a0) * 0.55],
            [Math.cos(a1) * 1.9, 0, Math.sin(a1) * 0.55],
            [0, 1, 0], [0.02, 0.08, 0.07]);
    }
    return b;
  }

  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
  }
  function program(gl, vs, fs) {
    var p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  }
  function upload(gl, builder) {
    function buf(data) {
      var b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      return b;
    }
    return { pos: buf(builder.pos), norm: buf(builder.norm),
             col: buf(builder.col), count: builder.pos.length / 3 };
  }

  function initScene(canvas) {
    var gl = canvas.getContext("webgl", { alpha: true, antialias: true }) ||
             canvas.getContext("experimental-webgl");
    if (!gl) { canvas.classList.add("db3d-fallback"); return null; }
    var prog = program(gl, VERT, FRAG);
    var pProg = program(gl, POINT_VERT, POINT_FRAG);
    if (!prog) { canvas.classList.add("db3d-fallback"); return null; }

    var dumbbell = upload(gl, buildDumbbell());
    var kettle = upload(gl, buildKettlebell());
    var plate = upload(gl, buildPlate());
    var shadow = upload(gl, buildShadow());

    // subtle 3D dust particles
    var dust = [], i;
    for (i = 0; i < 55; i++) {
      dust.push((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 3.4,
                (Math.random() - 0.5) * 3);
    }
    var dustBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dust), gl.STATIC_DRAW);

    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var intro = canvas.hasAttribute("data-db3d-intro") && !reduced;
    var state = {
      rotY: intro ? -1.5 : -0.45, rotX: 0.32,
      velY: 0, velX: 0, dragging: false, lastX: 0, lastY: 0,
      idleMs: 0, start: performance.now(), visible: true,
      camZ: intro ? -10.5 : -5.6, camY: intro ? 1.5 : 0.25
    };
    canvas._db3d = state; // exposed for smoke tests

    canvas.style.touchAction = "pan-y";
    canvas.addEventListener("pointerdown", function (e) {
      state.dragging = true; state.lastX = e.clientX; state.lastY = e.clientY;
      state.velY = 0; state.velX = 0; state.idleMs = 0;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!state.dragging) return;
      var dx = e.clientX - state.lastX, dy = e.clientY - state.lastY;
      state.lastX = e.clientX; state.lastY = e.clientY;
      state.rotY += dx * 0.012;
      state.rotX = Math.max(-0.9, Math.min(0.9, state.rotX + dy * 0.008));
      state.velY = dx * 0.012; state.velX = dy * 0.008;   // inertia velocity
      state.idleMs = 0;
    });
    function endDrag() { state.dragging = false; state.idleMs = 0; }
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        state.visible = es[0].isIntersecting;
      }).observe(canvas);
    }

    var aPos = gl.getAttribLocation(prog, "aPos");
    var aNorm = gl.getAttribLocation(prog, "aNorm");
    var aCol = gl.getAttribLocation(prog, "aCol");
    var uMVP = gl.getUniformLocation(prog, "uMVP");
    var uModel = gl.getUniformLocation(prog, "uModel");
    var uAlpha = gl.getUniformLocation(prog, "uAlpha");
    var pPos = pProg && gl.getAttribLocation(pProg, "aPos");
    var pMVP = pProg && gl.getUniformLocation(pProg, "uMVP");
    var pSize = pProg && gl.getUniformLocation(pProg, "uSize");

    function drawMesh(mesh, model, viewProj, alpha) {
      gl.useProgram(prog);
      gl.uniform1f(uAlpha, alpha === undefined ? 1 : alpha);
      gl.uniformMatrix4fv(uModel, false, model);
      gl.uniformMatrix4fv(uMVP, false, multiply(viewProj, model));
      [[mesh.pos, aPos], [mesh.norm, aNorm], [mesh.col, aCol]].forEach(function (pair) {
        gl.bindBuffer(gl.ARRAY_BUFFER, pair[0]);
        gl.enableVertexAttribArray(pair[1]);
        gl.vertexAttribPointer(pair[1], 3, gl.FLOAT, false, 0, 0);
      });
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    }

    var last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      var dt = Math.min(50, now - last); last = now;
      if (!state.visible || document.hidden) return;

      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);

      var t = (now - state.start) / 1000;
      if (intro) { // cinematic dolly-in, ease-out over 2.5s
        var k = Math.min(1, t / 2.5), e = 1 - Math.pow(1 - k, 3);
        state.camZ = -10.5 + 4.9 * e;
        state.camY = 1.5 - 1.25 * e;
        if (!state.dragging) state.rotY = -1.5 + 1.05 * e;
        if (k >= 1) intro = false;
      } else if (!state.dragging && !reduced) {
        state.idleMs += dt;
        state.rotY += state.velY;                       // inertia glide
        state.rotX = Math.max(-0.9, Math.min(0.9, state.rotX + state.velX));
        state.velY *= 0.94; state.velX *= 0.90;
        if (state.idleMs > 2600 && Math.abs(state.velY) < 0.002) {
          state.rotY += dt * 0.00045;                   // gentle auto-rotate
          state.rotX += (0.32 + Math.sin(t * 0.6) * 0.07 - state.rotX) * 0.02;
        }
      }
      var bob = reduced ? 0 : Math.sin(t * 1.15) * 0.07;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);

      var proj = perspective(0.72, w / h, 0.1, 60);
      var view = multiply(translate(0, -state.camY, state.camZ), rotX(0.06));
      var viewProj = multiply(proj, view);
      var scene = multiply(rotY(state.rotY), rotX(state.rotX));

      // floor shadow (flat ellipse under the dumbbell)
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      drawMesh(shadow, multiply(translate(0, -1.18, 0), scaleM(1)), viewProj, 0.32);
      gl.disable(gl.BLEND);

      // centrepiece dumbbell
      drawMesh(dumbbell, multiply(scene, multiply(translate(0, bob, 0), scaleM(1.12))), viewProj);
      // kettlebell, lower right, counter-sway
      var kb = multiply(translate(2.15, -0.72 + bob * 0.6, -0.7),
                 multiply(rotY(-state.rotY * 0.7 + 0.5), scaleM(0.92)));
      drawMesh(kettle, kb, viewProj);
      // two orbiting weight plates
      [0, Math.PI].forEach(function (phase, idx) {
        var a = t * (reduced ? 0 : 0.45) + phase + state.rotY * 0.35;
        var px = Math.cos(a) * 2.55, pz = Math.sin(a) * 1.15 - 0.35;
        var py = 0.55 + Math.sin(t * 0.9 + phase) * 0.16;
        var m = multiply(translate(px, py, pz),
                  multiply(rotY(a + Math.PI / 2), scaleM(idx ? 0.8 : 1)));
        drawMesh(plate, m, viewProj);
      });

      // dust particles drifting in 3D space
      if (pProg && !reduced) {
        gl.useProgram(pProg);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        var dm = multiply(rotY(state.rotY * 0.25 + t * 0.02), translate(0, bob * 0.5, 0));
        gl.uniformMatrix4fv(pMVP, false, multiply(viewProj, dm));
        gl.uniform1f(pSize, 11 * dpr);
        gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf);
        gl.enableVertexAttribArray(pPos);
        gl.vertexAttribPointer(pPos, 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.POINTS, 0, dust.length / 3);
        gl.depthMask(true); gl.disable(gl.BLEND);
      }
    }
    requestAnimationFrame(frame);
    return state;
  }

  function initAll(root) {
    (root || document).querySelectorAll("canvas[data-dumbbell3d]").forEach(function (c) {
      if (!c._db3d) initScene(c);
    });
  }
  window.Dumbbell3D = { initAll: initAll, initScene: initScene };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { initAll(); });
  } else { initAll(); }
})();
