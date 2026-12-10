/* 3deck scene: a level map, picture-book style.
 *
 * Two kinds of place:
 *   the map     a small island seen from above: a path of tiles from a start cottage through one numbered pad per zone,
 *               a little icon of each level beside its pad, a river with a bridge, trees and hills. The mascot (the
 *               3deck logo, three cards stepping back, with a flag) drives a small open car along the path.
 *   the levels  one island of its own per zone, far away across the sea, where that zone's pages are shown. Moving
 *               between the map and a level is far, so the engine dissolves: entering a level switches the scene.
 * A zone's first page is its map page (slot 0): the camera looks down on the whole map, framed toward that pad.
 * Its other pages (slot 1, 2, …) are in the zone's level.
 *
 * Marks (zone.mark, else by zone index in this order):
 *   fork   a fork in the path: the main path goes on, a side branch ends at a barrier; a notice board
 *   camp   a tent, a power cabinet and a screen on a crate
 *   hut    a hut with a notice on its front wall
 *   crowd  three people at the edge of a village
 *   river  a river with seven stepping stones; on the far bank a tree and a blank sign (two pages)
 *   gate   an arch with five lamps on its lintel, a notice board under it
 *   stage  an open-air stage with a big screen, benches with an audience, and the goal flag
 * Each level has the car parked at its entrance.
 *
 * Surfaces (data-on): fork.board, hut.board, gate.board, stage.screen
 * Points (data-at, or data-cue to light a beacon): camp.power, camp.screen, say.a, say.b, say.c (above each head),
 *   river.stones (pinned at the first stone; the row runs on to the right), far.tree, far.sign, lamp1 … lamp5
 * Cues:
 *   walk  0..N   where the car stands on the map: 0 the start, k the k-th pad; it drives the path between, nose along the
 *                road, and backs up when going back (0 = start, as built)
 *   clear 0..N   levels done: a flag rises on every pad up to this one (0 = no flags, as built)
 *   steps 0..7   the stepping stones light up one by one (0 = all plain, as built)
 *   party 0..1   fireworks over the map, for the end (0 = none, as built)
 *
 * Colours are written as seen on screen: the output stays linear (like the toon scene). Toon shading with a stepped
 * ramp and a screen-space outline hull. Motion: the goal flag sways (api.motion.sway); the car moves only with
 * the walk cue, the fireworks only with the party cue (both tagged d3motion 'cue'; the fireworks run on api.motion.each).
 * The fireworks: one burst at a time, each burst every 3.4 s, so nothing blinks faster than once every 3 s.
 */
window.D3SCENE = function (THREE, api) {
  var S = api.scene, K = api.kit, M = api.motion;
  var rnd = api.rnd(20261209);
  var Z = Math.max(1, api.zones.length), PI = Math.PI;
  if (K) K.style = 'toon';
  api.renderer.outputEncoding = THREE.LinearEncoding;

  var C = {
    ink: 0x283048, grass: 0x8cc66a, grassD: 0x79b35c, sand: 0xe8d29c, cliff: 0xc9a777, sea: 0x2f74a8, river: 0x63b8e6,
    tile: 0xf3e2b3, pad: 0xe36a52, padTop: 0xfff3da, white: 0xf7f3ea, wood: 0xb47e52, woodD: 0x86603f, roof: 0xc75b48,
    roof2: 0x4e9fa3, cream: 0xf3e6c8, stone: 0xb9b6ad, stoneD: 0x8e8c86, leaf: 0x5ea24f, leafL: 0x86c46a, orange: 0xf0a04b,
    flag: 0x3fbf7f, goal: 0xf2c94c, dark: 0x3a3f4f, lamp: 0xffe07a, card1: 0x46c8ee, card2: 0x3fd6a2, card3: 0xa8b8cc, car: 0xf5c443
  };

  // ---------- light, sky, toon materials ----------
  var SKY = new THREE.Color(0xaedcf2);
  S.background = SKY.clone();
  S.fog = new THREE.FogExp2(SKY.getHex(), 0.0032);
  S.add(new THREE.HemisphereLight(0xf0f7ff, 0x9bb07c, 0.58));
  var sun = new THREE.DirectionalLight(0xfff0d8, 0.5); sun.position.set(-50, 90, 70); S.add(sun);
  var ramp = new THREE.DataTexture(new Uint8Array([120, 120, 140, 255, 170, 170, 186, 255, 218, 218, 226, 255, 255, 255, 255, 255]), 4, 1, THREE.RGBAFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.generateMipmaps = false; ramp.needsUpdate = true;
  var toonMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
  var litMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  var outMat = new THREE.ShaderMaterial({
    uniforms: { uRes: { value: new THREE.Vector2(1280, 720) }, uPx: { value: 2 }, uCol: { value: new THREE.Color(C.ink) } },
    side: THREE.BackSide,
    vertexShader: [
      'attribute vec3 onrm; uniform vec2 uRes; uniform float uPx;',
      'void main(){',
      ' vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      ' vec2 d = normalize((normalMatrix * onrm).xy + vec2(1e-5));',
      ' float k = clamp(150.0 / max(p.w, 1.0), 0.4, 1.0);',
      ' p.xy += d * (uPx * k) * 2.0 / uRes * p.w;',
      ' gl_Position = p; }'].join('\n'),
    fragmentShader: 'uniform vec3 uCol; void main(){ gl_FragColor = vec4(uCol, 1.0); }'
  });

  // ---------- builder: many primitives -> one toon mesh, one unlit mesh, one outline hull ----------
  var _o = new THREE.Object3D(); _o.rotation.order = 'YXZ';
  function Builder() { this.t = { p: [], n: [], c: [] }; this.l = { p: [], n: [], c: [] }; this.o = { p: [], n: [] }; }
  Builder.prototype.add = function (geo, col, p, r, s, opt) {
    opt = opt || {}; p = p || [0, 0, 0]; r = r || [0, 0, 0];
    s = typeof s === 'number' ? [s, s, s] : (s || [1, 1, 1]);
    _o.position.set(p[0], p[1], p[2]); _o.rotation.set(r[0], r[1], r[2]); _o.scale.set(s[0], s[1], s[2]); _o.updateMatrix();
    var g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(_o.matrix);
    var P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, i;
    var dst = opt.lit ? this.l : this.t, c = new THREE.Color(col);
    for (i = 0; i < n; i++) dst.c.push(c.r, c.g, c.b);
    for (i = 0; i < P.length; i++) { dst.p.push(P[i]); dst.n.push(N[i]); }
    if (!opt.nol) {
      var acc = {}, key = [];
      for (i = 0; i < n; i++) {
        var k = Math.round(P[i * 3] * 100) + ',' + Math.round(P[i * 3 + 1] * 100) + ',' + Math.round(P[i * 3 + 2] * 100);
        key.push(k);
        var a = acc[k] || (acc[k] = [0, 0, 0]);
        a[0] += N[i * 3]; a[1] += N[i * 3 + 1]; a[2] += N[i * 3 + 2];
      }
      for (i = 0; i < n; i++) {
        var a2 = acc[key[i]], l = Math.hypot(a2[0], a2[1], a2[2]) || 1;
        this.o.p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
        this.o.n.push(a2[0] / l, a2[1] / l, a2[2] / l);
      }
    }
    g.dispose();
    return this;
  };
  var G = {
    box: new THREE.BoxGeometry(1, 1, 1), sph: new THREE.SphereGeometry(1, 16, 11), ico: new THREE.IcosahedronGeometry(1, 0),
    cyl: function (a, b, seg) { return new THREE.CylinderGeometry(a, b, 1, seg || 16); }
  };
  Builder.prototype.box = function (w, h, d, x, y, z, col, o) { return this.add(G.box, col, [x, y, z], (o && o.r) || null, [w, h, d], o); };
  Builder.prototype.cyl = function (a, b, h, x, y, z, col, o) { o = o || {}; return this.add(G.cyl(a, b, o.seg || 16), col, [x, y + h / 2, z], o.r || null, [1, h, 1], o); };
  Builder.prototype.cone = function (r, h, x, y, z, col, o) { return this.cyl(0.001, r, h, x, y, z, col, o); };
  Builder.prototype.sph = function (r, x, y, z, col, o) { o = o || {}; return this.add(G.sph, col, [x, y, z], o.r || null, o.s || [r, r, r], o); };
  Builder.prototype.rock = function (r, x, y, z, col) { return this.add(G.ico, col, [x, y, z], [x * 1.3, z * 2.1, 0], [r, r * 0.7, r]); };
  // a gable roof with its ridge along x: width across the ridge w, length along it d, rising h, eaves at y
  Builder.prototype.gable = function (w, d, h, x, y, z, col) {
    var sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, h); sh.lineTo(-w / 2, 0);
    var geo = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false });
    geo.translate(0, 0, -d / 2);
    return this.add(geo, col, [x, y, z], [0, PI / 2, 0], 1);
  };
  Builder.prototype.build = function (parent) {
    var g = new THREE.Group();
    var mk = function (d, mat, extra) {
      if (!d.p.length) return null;
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3));
      geo.setAttribute(extra || 'normal', new THREE.Float32BufferAttribute(d.n, 3));
      if (d.c) geo.setAttribute('color', new THREE.Float32BufferAttribute(d.c, 3));
      var m = new THREE.Mesh(geo, mat); m.frustumCulled = false; g.add(m); return m;
    };
    mk(this.t, toonMat); mk(this.l, litMat);
    var o = mk(this.o, outMat, 'onrm'); if (o) o.renderOrder = -1;
    if (parent) parent.add(g);
    return g;
  };

  // ---------- islands: a grass top on a sandy cliff, a ring of foam ----------
  var blob = function (isl, th) { return 1 + 0.06 * Math.sin(3 * th + isl.s) + 0.04 * Math.sin(5 * th + 2 * isl.s); };
  var inside = function (isl, x, z, m) {
    var dx = (x - isl.x) / isl.rx, dz = (z - isl.z) / isl.rz, th = Math.atan2(dz, dx);
    return Math.hypot(dx, dz) < blob(isl, th) - (m || 0);
  };
  var island = function (B, isl) {
    var sh = new THREE.Shape(), n = 72;
    for (var i = 0; i <= n; i++) {
      var th = i / n * PI * 2, r = blob(isl, th), x = isl.x + Math.cos(th) * isl.rx * r, z = isl.z + Math.sin(th) * isl.rz * r;
      if (i === 0) sh.moveTo(x, -z); else sh.lineTo(x, -z);
    }
    B.add(new THREE.ShapeGeometry(sh, 4), C.grass, [0, 0, 0], [-PI / 2, 0, 0], 1);
    B.add(new THREE.ExtrudeGeometry(sh, { depth: 1.6, bevelEnabled: false, curveSegments: 4 }), C.cliff, [0, -1.72, 0], [-PI / 2, 0, 0], 1);
    var foam = [];
    for (var j = 0; j <= n; j++) {
      var t2 = j / n * PI * 2, r2 = blob(isl, t2) + 1.4 / Math.min(isl.rx, isl.rz);
      foam.push(new THREE.Vector3(isl.x + Math.cos(t2) * isl.rx * r2, -0.56, isl.z + Math.sin(t2) * isl.rz * r2));
    }
    S.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(foam), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 })));
  };
  var sea = new THREE.Mesh(new THREE.PlaneGeometry(8000, 3000), new THREE.MeshBasicMaterial({ color: C.sea }));
  sea.rotation.x = -PI / 2; sea.position.set(2500, -0.6, 0);
  S.add(sea);

  // ---------- the mascot: the 3deck logo, with a flag; on two legs, or seated (no legs) ----------
  var mascot = function (s, seated) {
    var g = new THREE.Group(), body = new THREE.Group(), B = new Builder();
    [[0.44, 0.52, -0.48, C.card3], [0.22, 0.26, -0.24, C.card2], [0, 0, 0, C.card1]].forEach(function (c) {
      B.box(1.4, 1.0, 0.12, c[0], 0.98 + c[1], c[2], c[3]);
    });
    [-0.26, 0.22].forEach(function (x) {
      B.sph(0.14, x, 1.08, 0.09, C.white, { s: [0.14, 0.17, 0.08] });
      B.sph(0.065, x + 0.02, 1.05, 0.15, C.ink, { nol: true, s: [0.065, 0.08, 0.04] });
    });
    B.cyl(0.035, 0.035, 1.0, 1.02, 1.5, -0.48, C.white);
    B.box(0.55, 0.34, 0.04, 1.31, 2.32, -0.48, C.pad);
    B.build(body);
    g.add(body);
    var legs = seated ? [] : [-0.32, 0.3].map(function (x) {
      var hip = new THREE.Group(), L = new Builder();
      L.cyl(0.075, 0.075, 0.42, 0, -0.44, 0, C.dark);
      L.box(0.2, 0.09, 0.3, 0, -0.44, 0.05, C.dark);
      L.build(hip);
      hip.position.set(x, 0.48, 0);
      body.add(hip);
      return hip;
    });
    g.scale.setScalar(s);
    g.userData.d3motion = 'cue';
    g.userData.legs = legs; g.userData.body = body;
    return g;
  };
  // ---------- the mascot's car: small and open, nose toward +z, the mascot at the wheel ----------
  var car = function (s) {
    var g = new THREE.Group(), body = new THREE.Group(), B = new Builder(), Y = 0.34;    // Y: axle height = wheel radius
    B.box(1.5, 0.5, 2.5, 0, Y + 0.3, 0, C.car);                        // the tub
    B.box(1.42, 0.24, 0.86, 0, Y + 0.62, 0.8, C.car);                  // the bonnet, a step up at the front
    B.box(1.58, 0.16, 0.18, 0, Y + 0.12, 1.3, C.white);                // bumpers
    B.box(1.58, 0.16, 0.18, 0, Y + 0.12, -1.3, C.white);
    [-0.48, 0.48].forEach(function (x) { B.sph(0.13, x, Y + 0.48, 1.26, C.lamp, { lit: true, s: [0.13, 0.13, 0.07] }); });
    B.cyl(0.05, 0.05, 0.36, 0, Y + 0.58, 0.18, C.dark, { r: [-0.6, 0, 0] });                    // steering column
    B.cyl(0.22, 0.22, 0.05, 0, Y + 0.68, 0.06, C.dark, { r: [-0.6, 0, 0], seg: 12 });           // and wheel
    B.build(body);
    var rider = mascot(0.66, true); rider.position.set(0, Y + 0.14, -0.42); body.add(rider);
    g.add(body);
    var wheels = [[-0.78, 0.8], [0.78, 0.8], [-0.78, -0.8], [0.78, -0.8]].map(function (q) {
      var w = new THREE.Group(), W = new Builder();
      W.cyl(0.34, 0.34, 0.28, 0, -0.14, 0, C.dark, { r: [0, 0, PI / 2], seg: 14 });
      W.box(0.32, 0.4, 0.09, 0, 0, 0, C.white);                         // a hub bar: the wheel is seen to turn
      W.build(w);
      w.position.set(q[0], Y, q[1]); g.add(w);
      return w;
    });
    g.scale.setScalar(s);
    g.userData.d3motion = 'cue';
    g.userData.wheels = wheels; g.userData.body = body;
    return g;
  };

  // ======================= the map =======================
  var MAP = { x: 0, z: 2, rx: 34, rz: 19, s: 0.7 };
  var MB = new Builder();
  island(MB, MAP);
  var NN = Z + 1, nodes = [];
  for (var ni = 0; ni < NN; ni++) nodes.push(new THREE.Vector3(-26 + 52 * ni / Math.max(1, NN - 1), 0, ni % 2 ? 0.5 : 8));
  var MARKS = ['fork', 'camp', 'hut', 'crowd', 'river', 'gate', 'stage'];
  var markOf = function (zi) { var m = api.zones[zi] && api.zones[zi].mark; return MARKS.indexOf(m) >= 0 ? m : MARKS[zi % MARKS.length]; };
  // the river crosses the island between the river level's pad and the next one
  var riverZone = -1;
  for (var rz = 0; rz < Z; rz++) if (markOf(rz) === 'river') { riverZone = rz; break; }
  var RX = riverZone >= 0 && riverZone + 2 < NN ? (nodes[riverZone + 1].x + nodes[riverZone + 2].x) / 2 : 1e9;
  var riverX = function (z) { return RX + 1.1 * Math.sin(z * 0.22); };
  var segs = [];
  for (var si = 0; si < NN - 1; si++) {
    var A = nodes[si], Bn = nodes[si + 1], mid = A.clone().add(Bn).multiplyScalar(0.5);
    var dir = Bn.clone().sub(A).normalize(), perp = new THREE.Vector3(-dir.z, 0, dir.x);
    segs.push(new THREE.QuadraticBezierCurve3(A.clone(), mid.add(perp.multiplyScalar(si % 2 ? 1.8 : -1.8)), Bn.clone()));
  }
  // the path: round tiles, and a bridge where it crosses the river
  segs.forEach(function (cv) {
    var L = cv.getLength(), n = Math.max(2, Math.round(L / 1.35));
    for (var k = 1; k < n; k++) {
      var p = cv.getPointAt(k / n);
      if (p.distanceTo(cv.v0) < 1.9 || p.distanceTo(cv.v2) < 1.9) continue;
      if (Math.abs(p.x - riverX(p.z)) < 2.6) continue;
      MB.cyl(0.52, 0.52, 0.1, p.x, 0, p.z, C.tile, { seg: 12 });
    }
  });
  if (RX < 1e8) {
    var rpts = [];
    for (var zz = MAP.z - MAP.rz * 1.2; zz <= MAP.z + MAP.rz * 1.2; zz += 0.8) if (inside(MAP, riverX(zz), zz, 0.04)) rpts.push(zz);
    if (rpts.length) {
      var z0 = rpts[0], z1 = rpts[rpts.length - 1];
      for (var rr = z0; rr < z1; rr += 0.8) MB.box(3.2, 0.08, 0.9, riverX(rr + 0.4), 0.0, rr + 0.4, C.river, { r: [0, Math.atan(1.1 * 0.22 * Math.cos((rr + 0.4) * 0.22)), 0], nol: true });
      MB.box(3.2, 1.6, 0.3, riverX(z1), -0.78, z1 + 0.35, C.river, { nol: true });   // the waterfall down the near cliff
      var cvB = segs[riverZone + 1], best = 0, bd = 1e9;
      for (var bt = 0; bt <= 1; bt += 0.01) { var bp = cvB.getPointAt(bt), dd = Math.abs(bp.x - riverX(bp.z)); if (dd < bd) { bd = dd; best = bt; } }
      var bpp = cvB.getPointAt(best), tan = cvB.getTangentAt(best), ang = Math.atan2(tan.x, tan.z);
      MB.box(1.9, 0.22, 5.0, bpp.x, 0.16, bpp.z, C.wood, { r: [0, ang, 0] });
      [-1, 1].forEach(function (sd) {
        MB.box(0.14, 0.5, 5.0, bpp.x + Math.cos(ang) * sd * 0.95, 0.45, bpp.z - Math.sin(ang) * sd * 0.95, C.woodD, { r: [0, ang, 0] });
      });
    }
  }
  // pads with their numbers; the start has a cottage
  var numTex = function (n) {
    var cv = document.createElement('canvas'); cv.width = cv.height = 128;
    var g = cv.getContext('2d');
    g.fillStyle = '#fff3da'; g.beginPath(); g.arc(64, 64, 62, 0, PI * 2); g.fill();
    g.fillStyle = '#283048'; g.font = '700 78px system-ui, -apple-system, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(n), 64, 70);
    var t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t;
  };
  nodes.forEach(function (p, i) {
    if (i === 0) {
      MB.cyl(1.6, 1.6, 0.22, p.x, 0, p.z, C.padTop);
      MB.box(2.4, 1.7, 2.0, p.x - 0.4, 0.85, p.z - 3.4, C.cream); MB.gable(2.9, 2.0, 1.1, p.x - 0.4, 1.7, p.z - 3.4, C.roof);
      MB.box(0.5, 0.9, 0.06, p.x - 0.4, 0.45, p.z - 2.38, C.woodD, { nol: true });
      return;
    }
    MB.cyl(1.35, 1.45, 0.32, p.x, 0, p.z, C.pad);
    var top = new THREE.Mesh(new THREE.CircleGeometry(1.05, 32), new THREE.MeshBasicMaterial({ map: numTex(i) }));
    top.rotation.x = -PI / 2; top.position.set(p.x, 0.335, p.z);
    S.add(top);
  });
  // a small icon of each level beside its pad (behind it, -z)
  var icon = {
    fork: function (p) {
      var a = new THREE.Vector3(p.x + 1.2, 0, p.z - 1.6), b = new THREE.Vector3(p.x + 3.4, 0, p.z - 7);
      for (var k = 0; k < 3; k++) { var q = a.clone().lerp(b, k / 2.4); MB.cyl(0.45, 0.45, 0.1, q.x, 0, q.z, C.tile, { seg: 12 }); }
      MB.box(0.16, 1.0, 0.16, b.x - 0.7, 0.5, b.z, C.woodD); MB.box(0.16, 1.0, 0.16, b.x + 0.7, 0.5, b.z, C.woodD);
      MB.box(1.8, 0.28, 0.12, b.x, 0.78, b.z, C.pad);
      MB.box(0.1, 1.6, 0.1, p.x - 1.9, 0.8, p.z - 1.2, C.woodD); MB.box(1.0, 0.32, 0.08, p.x - 1.5, 1.4, p.z - 1.2, C.cream); MB.box(1.0, 0.32, 0.08, p.x - 2.3, 1.0, p.z - 1.2, C.cream);
    },
    camp: function (p) {
      MB.cone(1.4, 1.7, p.x - 0.6, 0, p.z - 3.4, C.orange, { seg: 4 });
      MB.box(0.9, 0.6, 0.7, p.x + 1.6, 0.3, p.z - 2.8, C.wood);
    },
    hut: function (p) {
      MB.box(2.4, 1.5, 2.0, p.x, 0.75, p.z - 3.6, C.wood); MB.gable(2.4, 2.8, 1.1, p.x, 1.5, p.z - 3.6, C.roof2);
      MB.box(0.4, 0.8, 0.4, p.x + 0.8, 2.2, p.z - 3.9, C.stoneD);
    },
    crowd: function (p) {
      [[-1.2, 0xd66a5a], [0, 0x4e86c4], [1.2, 0xe2b04a]].forEach(function (f) {
        MB.cyl(0.32, 0.38, 0.9, p.x + f[0], 0, p.z - 2.8, f[1]); MB.sph(0.3, p.x + f[0], 1.2, p.z - 2.8, 0xf1c7a1);
      });
      MB.box(2.2, 1.4, 1.8, p.x + 3.2, 0.7, p.z - 4.6, C.cream); MB.gable(2.7, 2.2, 1.0, p.x + 3.2, 1.4, p.z - 4.6, C.roof);
    },
    river: function (p) {
      for (var k = 0; k < 7; k++) MB.cyl(0.2, 0.22, 0.16, riverX(p.z - 6) - 1.4 + k * 0.47, 0, p.z - 6 + (k % 2) * 0.3, C.stone, { seg: 8 });
      MB.box(1.6, 1.0, 0.12, p.x - 1.6, 1.1, p.z - 2.6, C.dark); MB.box(0.1, 0.6, 0.1, p.x - 1.6, 0.3, p.z - 2.6, C.woodD);
    },
    gate: function (p) {
      MB.box(0.6, 2.4, 0.6, p.x - 1.5, 1.2, p.z - 3.0, C.stone); MB.box(0.6, 2.4, 0.6, p.x + 1.5, 1.2, p.z - 3.0, C.stone);
      MB.box(3.8, 0.5, 0.7, p.x, 2.6, p.z - 3.0, C.stoneD);
      for (var k = 0; k < 5; k++) MB.sph(0.16, p.x - 1.2 + k * 0.6, 2.6, p.z - 2.6, C.lamp, { lit: true });
    },
    stage: function (p) {
      MB.box(4.2, 0.5, 2.6, p.x + 0.6, 0.25, p.z - 3.6, C.wood);
      MB.box(3.0, 1.7, 0.2, p.x + 0.6, 1.85, p.z - 4.6, C.dark);
      MB.cyl(0.08, 0.08, 4.6, p.x + 3.6, 0, p.z - 1.6, C.white);
      MB.box(1.5, 0.9, 0.06, p.x + 4.35, 4.1, p.z - 1.6, C.goal);
      MB.sph(0.16, p.x + 3.6, 4.7, p.z - 1.6, C.goal);
    }
  };
  for (var zi = 0; zi < Z; zi++) icon[markOf(zi)](nodes[zi + 1]);
  // hills along the back; trees and rocks where nothing else is
  [[-20, -11, 6, 2.4], [-4, -13, 7, 3.0], [12, -12, 5, 2.2], [27, -10, 5, 2.6]].forEach(function (h) {
    MB.sph(1, MAP.x + h[0], 0, h[1], C.grassD, { s: [h[2], h[3], h[2] * 0.7] });
  });
  var clearOf = function (x, z, m) {
    if (!inside(MAP, x, z, 0.12)) return false;
    for (var i = 0; i < nodes.length; i++) if (Math.hypot(x - nodes[i].x, z - (nodes[i].z - 2.5)) < m + 3.6) return false;
    for (var s2 = 0; s2 < segs.length; s2++) for (var t = 0; t <= 1; t += 0.05) { var q = segs[s2].getPointAt(t); if (Math.hypot(x - q.x, z - q.z) < m + 1.6) return false; }
    if (Math.abs(x - riverX(z)) < m + 2.4) return false;
    return true;
  };
  var trees = [];
  for (var tt = 0; tt < 600 && trees.length < 26; tt++) {
    var tx = MAP.x + (rnd() * 2 - 1) * MAP.rx, tz = MAP.z + (rnd() * 2 - 1) * MAP.rz;
    if (tz > MAP.z + 9) continue;                  // keep the near edge open
    if (!clearOf(tx, tz, 1.6)) continue;
    if (trees.some(function (q) { return Math.hypot(q.x - tx, q.z - tz) < 2.6; })) continue;
    trees.push({ x: tx, z: tz, ry: rnd() * 6.28, s: 0.8 + rnd() * 0.4 });
  }
  if (K) {
    S.add(K.instanced('tree', { style: 'toon', kind: 'round', height: 3.2 }, trees.filter(function (q, i) { return i % 3; })));
    S.add(K.instanced('tree', { style: 'toon', kind: 'cone', height: 3.6 }, trees.filter(function (q, i) { return !(i % 3); })));
  }
  for (var rk = 0; rk < 6; rk++) {
    var a2 = rk / 6 * PI * 2 + 0.4;
    MB.rock(0.9 + rnd() * 0.6, MAP.x + Math.cos(a2) * MAP.rx * 1.08, -0.4, MAP.z + Math.sin(a2) * MAP.rz * 1.1, C.stone);
  }
  MB.build(S);

  // flags on the pads, raised by the clear cue
  var flags = nodes.slice(1).map(function (p) {
    var g = new THREE.Group(), B = new Builder();
    B.cyl(0.05, 0.05, 2.2, 0, 0, 0, C.white);
    B.box(0.9, 0.55, 0.05, 0.47, 1.9, 0, C.flag);
    B.build(g);
    g.position.set(p.x + 1.05, 0.3, p.z - 0.5);
    g.scale.set(1, 0.001, 1); g.visible = false; g.userData.d3motion = 'cue';
    S.add(g);
    return g;
  });
  if (api.cue) api.cue('clear', function (level) {
    flags.forEach(function (g, i) { var f = Math.max(0, Math.min(1, level - i)); g.visible = f > 0.01; g.scale.set(1, Math.max(0.001, f), 1); });
  }, { rate: 2 });

  // the mascot's car on the map, driven by the walk cue
  var rig = car(1.4), wheels = rig.userData.wheels, rb = rig.userData.body;
  S.add(rig);
  var cum = [0];
  segs.forEach(function (cv, i) { cum.push(cum[i] + cv.getLength()); });
  var ang = function (cv, t) { var tg = cv.getTangentAt(Math.max(0, Math.min(1, t))); return Math.atan2(tg.x, tg.z); };
  var turn = function (a, b, u) { var d = b - a; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; return a + d * u; };
  // the heading depends only on where the car is: along the road, easing round each pad. It never snaps, and going back
  // the car backs up with its nose still forward
  var heading = function (i, t) {
    var E = 0.2;
    if (i > 0 && t < E) return turn(ang(segs[i - 1], 1), ang(segs[i], E), t / E);
    return ang(segs[i], t);
  };
  var placeCar = function (w, target) {
    var i = Math.max(0, Math.min(segs.length - 1, Math.floor(w))), t = Math.max(0, Math.min(1, w - i));
    if (w >= segs.length) { i = segs.length - 1; t = 1; }
    var cv = segs[i], p = cv.getPointAt(t), L = cv.getLength();
    var near = Math.min(t, 1 - t) * L, lift = near < 1.0 ? 0.32 : near < 1.6 ? 0.1 + 0.22 * (1.6 - near) / 0.6 : 0.1;
    rig.position.set(p.x, lift, p.z);
    rig.rotation.y = heading(i, t);
    var dist = cum[i] + t * L;
    wheels.forEach(function (q) { q.rotation.x = dist / (0.34 * 1.4); });     // rolls: distance over the wheel's radius
    rb.position.y = target != null && Math.abs(target - w) > 1e-3 ? Math.abs(Math.sin(dist * 2.2)) * 0.05 : 0;
  };
  placeCar(0, 0);
  if (api.cue) api.cue('walk', function (level, target) { placeCar(level, target); }, { rate: 0.6 });

  // fireworks over the map, lit by the party cue (the end): one burst at a time, each burst every 3.4 s
  var dotTex = api.radialTex([[0, 1], [0.45, 0.9], [1, 0]]);
  var party = new THREE.Group(), partyLv = 0, NP = 90, PER = 3.4;
  party.userData.d3motion = 'cue'; party.visible = false;
  var dirs = [];
  for (var di = 0; di < NP; di++) {
    var yy = 1 - 2 * (di + 0.5) / NP, rr = Math.sqrt(1 - yy * yy), th = di * 2.39996;
    dirs.push(new THREE.Vector3(Math.cos(th) * rr, yy, Math.sin(th) * rr));
  }
  var bursts = [[18, 18, -14, 0xffd166], [34, 16, -8, 0xef6f8f], [8, 20, -22, 0x5fe0b0], [28, 22, -24, 0x6fd0ff], [42, 19, -18, 0xf79a5b]].map(function (q, bi) {
    var geo = new THREE.BufferGeometry(), pos = new Float32Array(NP * 3), col = new Float32Array(NP * 3), c0 = new THREE.Color(q[3]);
    for (var j = 0; j < NP; j++) { var c = j % 4 ? c0 : new THREE.Color(0xffffff); col[j * 3] = c.r; col[j * 3 + 1] = c.g; col[j * 3 + 2] = c.b; }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    var mat = new THREE.PointsMaterial({ size: 2.1, map: dotTex, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false });
    var pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
    party.add(pts);
    return { c: new THREE.Vector3(MAP.x + q[0], q[1], MAP.z + q[2]), pos: pos, geo: geo, mat: mat, off: bi * PER / 5 };
  });
  // u: 0..1 through one burst's period. Rise 0..0.18, bloom 0.18..0.78, then dark until the next
  var burstAt = function (b, u) {
    var P = b.pos, x = b.c.x, y = b.c.y, z = b.c.z, j, a = 0;
    if (u < 0.18) {
      var h = 1 - Math.pow(1 - u / 0.18, 2);
      for (j = 0; j < NP; j++) { P[j * 3] = x; P[j * 3 + 1] = 1 + (y - 1) * h; P[j * 3 + 2] = z; }
      a = 0.9;
    } else if (u < 0.78) {
      var e = (u - 0.18) / 0.6, R = 10 * (1 - Math.pow(1 - e, 3)), dr = 3 * e * e;
      for (j = 0; j < NP; j++) { var d = dirs[j]; P[j * 3] = x + d.x * R; P[j * 3 + 1] = y + d.y * R - dr; P[j * 3 + 2] = z + d.z * R; }
      a = 1 - e * e;
    }
    b.geo.attributes.position.needsUpdate = true;
    b.mat.opacity = a * partyLv;
  };
  S.add(party);
  M.each(function (dt, t) {
    if (!party.visible) return;
    bursts.forEach(function (b) { burstAt(b, ((t + b.off) % PER) / PER); });
  }, function () {
    bursts.forEach(function (b, bi) { burstAt(b, 0.3 + bi * 0.06); });      // motion off: the bursts held in bloom
  });
  if (api.cue) api.cue('party', function (level) {
    partyLv = level; party.visible = level > 0.01;
    if (party.visible) bursts.forEach(function (b) { b.mat.opacity = Math.min(b.mat.opacity, level); });
  }, { rate: 2 });

  // ======================= the levels =======================
  var LEV = function (zi) { return new THREE.Vector3(700 + 460 * zi, 0, 0); };
  var kit = function (name, opts, O, x, y, z, ry) {
    var g = K.build(name, Object.assign({ style: 'toon' }, opts));
    g.position.set(O.x + x, (y || 0), O.z + z); if (ry) g.rotation.y = ry;
    S.add(g);
    return g;
  };
  var pt = function (name, v, r) { if (api.point) api.point(name, v, { r: r }); };
  var BOARD = '#22304a';
  var level = {
    fork: function (O, B) {
      kit('billboard', { variant: 'pole', surface: 'fork.board', w: 4.8, base: 0.8, face: BOARD }, O, -1.8, 0, -4.6);
      var E = new THREE.Vector3(6.5, 0, -11);
      for (var u = 2.4; u < 11; u += 1.35) { var q = new THREE.Vector3(0, 0, 0).lerp(E, u / 12.5); B.cyl(0.5, 0.5, 0.1, O.x + q.x, 0, O.z + q.z, C.tile, { seg: 12 }); }
      var bx = O.x + E.x, bz = O.z + E.z;
      B.box(0.2, 1.3, 0.2, bx - 1.3, 0.65, bz, C.woodD); B.box(0.2, 1.3, 0.2, bx + 1.3, 0.65, bz, C.woodD);
      for (var s = 0; s < 4; s++) B.box(0.65, 0.34, 0.14, bx - 0.98 + s * 0.65, 1.0, bz, s % 2 ? C.white : C.pad);
      kit('sign', { variant: 'post', text: '→', h: 0.45, base: 1.1 }, O, 3.4, 0, -1.4);
      kit('sign', { variant: 'post', text: '×', h: 0.45, base: 1.1 }, O, 2.3, 0, -3.8, -0.5);
    },
    camp: function (O, B) {
      B.cone(2.1, 2.5, O.x + 10.6, 0, O.z - 6.8, C.orange, { seg: 4, r: [0, PI / 4, 0] });
      B.box(0.6, 1.0, 0.06, O.x + 10.6, 0.5, O.z - 5.3, C.woodD, { nol: true });
      kit('battery', { w: 1.2, h: 1.8, d: 0.7, level: 0.8 }, O, 4.2, 0, -2.6);
      B.box(1.4, 0.8, 0.9, O.x + 7.4, 0.4, O.z - 2.8, C.wood);
      kit('screen', { w: 1.5, stand: true, content: 'dashboard' }, O, 7.4, 0.8, -2.8, -0.15);
      B.cyl(0.5, 0.6, 0.25, O.x + 2.0, 0, O.z - 6.0, C.stoneD);
      pt('camp.power', new THREE.Vector3(O.x + 4.2, 1.1, O.z - 2.4), 1.1);
      pt('camp.screen', new THREE.Vector3(O.x + 7.4, 1.6, O.z - 2.7), 1.0);
    },
    hut: function (O, B) {
      var hw = 7.4, hh = 3.6, hd = 4.2, hx = O.x + 2.6, hz = O.z - 7.4, front = hz + hd / 2;
      B.box(hw, hh, hd, hx, hh / 2, hz, C.cream);
      B.gable(hd + 1.0, hw + 0.8, 2.0, hx, hh, hz, C.roof);
      B.box(0.6, 1.4, 0.6, hx + 2.4, hh + 0.9, hz - 0.8, C.stoneD);
      B.box(1.2, 2.3, 0.08, hx + 2.45, 1.15, front + 0.04, C.woodD, { nol: true });
      kit('billboard', { variant: 'wall', surface: 'hut.board', w: 4.2, base: 0.6, face: BOARD }, O, 2.6 - 1.2, 0, -7.4 + hd / 2 + 0.02);
      kit('lamp', { variant: 'wall', power: 0.6 }, O, 2.6 + 2.45, 2.6, -7.4 + hd / 2);
    },
    crowd: function (O, B) {
      // three people in a row, each pinned just above the head, where a speech bubble starts
      [[0.4, -2.2, 3, 'a'], [4.4, -2.2, 8, 'b'], [8.4, -2.2, 14, 'c']].forEach(function (q) {
        kit('person', { pose: 'stand', seed: q[2] }, O, q[0], 0, q[1]);
        pt('say.' + q[3], new THREE.Vector3(O.x + q[0], 2.05, O.z + q[1]), 0.3);
      });
      // the village sits well back and low, so the bubbles have open sky and sea above the people
      B.box(3.4, 2.0, 2.8, O.x - 1.0, 1.0, O.z - 15.5, C.cream); B.gable(3.4, 3.8, 1.2, O.x - 1.0, 2.0, O.z - 15.5, C.roof2);
      B.box(3.0, 1.8, 2.6, O.x + 9.8, 0.9, O.z - 16.0, C.cream); B.gable(3.2, 3.4, 1.1, O.x + 9.8, 1.8, O.z - 16.0, C.roof);
      [[2.6, -13.5], [6.2, -14.5]].forEach(function (q) {
        B.cyl(0.16, 0.18, 0.9, O.x + q[0], 0, O.z + q[1], C.woodD); B.sph(1.0, O.x + q[0], 1.6, O.z + q[1], C.leafL);
      });
    },
    river: function (O, B) {
      for (var wz = -15; wz < 12; wz += 1) B.box(8, 0.08, 1.02, O.x + 5, 0.0, O.z + wz + 0.5, C.river, { nol: true });
      var stones = [];
      for (var k = 0; k < 7; k++) {
        var sx = 1.9 + k * 1.03, sz = Math.sin(k * 1.3) * 0.25;
        B.cyl(0.42, 0.48, 0.22, O.x + sx, 0, O.z + sz, C.stone, { seg: 12 });
        var top = new THREE.Mesh(new THREE.CircleGeometry(0.4, 20), new THREE.MeshBasicMaterial({ color: C.lamp, transparent: true, opacity: 0 }));
        top.rotation.x = -PI / 2; top.position.set(O.x + sx, 0.235, O.z + sz);
        S.add(top); stones.push(top.material);
      }
      if (api.cue) api.cue('steps', function (lv) { stones.forEach(function (m, i) { m.opacity = 0.9 * Math.max(0, Math.min(1, lv - i)); }); }, { rate: 2.5 });
      pt('river.stones', new THREE.Vector3(O.x + 1.9, 0.25, O.z), 3.0);
      kit('tree', { kind: 'round', height: 5.2 }, O, 13.2, 0, -3.6);
      kit('sign', { variant: 'post', text: '', w: 1.9, h: 1.15, base: 0.9 }, O, 16.4, 0, -2.4);
      pt('far.tree', new THREE.Vector3(O.x + 13.2, 3.2, O.z - 3.6), 2.0);
      pt('far.sign', new THREE.Vector3(O.x + 16.4, 1.5, O.z - 2.4), 1.0);
    },
    gate: function (O, B) {
      var gx = O.x + 3.2, gz = O.z - 4.6;
      kit('billboard', { variant: 'pole', surface: 'gate.board', w: 5.0, base: 0.8, face: BOARD }, O, 3.2, 0, -4.6);
      B.box(0.7, 4.5, 0.7, gx - 3.0, 2.25, gz, C.stone); B.box(0.7, 4.5, 0.7, gx + 3.0, 2.25, gz, C.stone);
      B.box(7.0, 0.8, 0.8, gx, 4.85, gz, C.stoneD);
      for (var k = 0; k < 5; k++) {
        var lx = gx - 2.0 + k * 1.0;
        B.box(0.5, 0.44, 0.3, lx, 4.85, gz + 0.52, C.dark);
        B.sph(0.17, lx, 4.85, gz + 0.72, C.lamp, { lit: true });
        pt('lamp' + (k + 1), new THREE.Vector3(lx, 4.85, gz + 0.75), 0.4);
      }
    },
    stage: function (O, B) {
      var sx = O.x + 6.4, sz = O.z - 8.0;
      B.box(13, 0.8, 6, sx, 0.4, sz, C.wood);
      B.box(13.2, 0.12, 0.3, sx, 0.82, sz + 2.9, C.woodD);
      kit('billboard', { variant: 'pole', surface: 'stage.screen', w: 7.2, base: 2.2, face: BOARD }, O, 6.4, 0.8, -9.6);
      [-1.6, -0.1].forEach(function (rz2, row) {
        [-3, 0, 3].forEach(function (bx, j) {
          kit('bench', { length: 2.2 }, O, 6.4 + bx, 0, rz2, PI);
          if ((j + row) % 2 === 0 || j === 1) kit('person', { pose: 'sit', seat: 0.45, seed: 30 + j + row * 5 }, O, 6.4 + bx - 0.4, 0, rz2 - 0.2, PI);
        });
      });
      B.cyl(0.1, 0.1, 6.6, O.x + 14.8, 0, O.z - 3.2, C.white);
      B.sph(0.22, O.x + 14.8, 6.7, O.z - 3.2, C.goal);
      var flag = new THREE.Group(), FB = new Builder();
      FB.box(2.0, 1.2, 0.06, 1.05, 0, 0, C.goal);
      FB.build(flag);
      flag.position.set(O.x + 14.8, 6.0, O.z - 3.2);
      M.sway(flag, { axis: 'y', amp: 0.03, speed: 0.5 });
      S.add(flag);
    }
  };
  var built = {}, levelOf = [];
  for (var lz = 0; lz < Z; lz++) {
    var kind = markOf(lz), O = LEV(lz);
    levelOf.push(O);
    if (built[kind]) continue;                       // each level once: its surfaces and points are registered by name
    built[kind] = true;
    var LB = new Builder();
    island(LB, { x: O.x + 6, z: O.z - 2, rx: 21, rz: 14, s: lz * 1.7 });
    // the path through the level, from the entrance on the left to the exit on the right
    for (var px = -13; px <= 25; px += 1.35) {
      if (kind === 'river' && px > 0.6 && px < 9.4) continue;
      if (Math.abs(px) < 1.9) continue;
      LB.cyl(0.52, 0.52, 0.1, O.x + px, 0, O.z + 0.4 * Math.sin(px * 0.3), C.tile, { seg: 12 });
    }
    LB.cyl(1.35, 1.45, 0.32, O.x, 0, O.z, C.pad);
    level[kind](O, LB);
    [[-11, -9], [-8, -12], [21, -11], [24, -7]].forEach(function (q, i) {
      LB.cyl(0.18, 0.2, 1.0, O.x + q[0], 0, O.z + q[1], C.woodD);
      LB.cone(1.2, 2.6, O.x + q[0], 1.0, O.z + q[1], i % 2 ? C.leaf : C.leafL, { seg: 8 });
    });
    LB.build(S);
    var parked = car(1.2);             // the car, just arrived along the path from the left
    parked.position.set(O.x - 6.6, 0.1, O.z + 0.4 * Math.sin(-6.6 * 0.3)); parked.rotation.y = PI / 2;
    S.add(parked);
  }

  // ======================= views =======================
  var mapView = function (k) {
    var p = nodes[Math.max(0, Math.min(NN - 1, k))];
    var tx = MAP.x * 0.6 + p.x * 0.4, tz = MAP.z * 0.6 + p.z * 0.4;
    return { x: tx, y: 0, z: tz, d: 66, yaw: 0, pitch: 56, fx: 0.56, subject: { x: p.x, y: 1, z: p.z, r: 3.5 } };
  };
  var view = function (at) {
    // cover and end: the title panel top left over the sea, the whole map below it toward the right (the target sits
    // behind the island's middle, so the island comes out low in the frame); on the end the fireworks fill the sky top right
    if (!at || at.kind === 'cover') return { x: MAP.x + 2, y: 0, z: MAP.z - 12, d: 74, yaw: -10, pitch: 50, fx: 0.6, subject: { x: MAP.x + 2, y: 0, z: MAP.z, r: 16 } };
    if (at.kind === 'end') return { x: MAP.x + 2, y: 0, z: MAP.z - 17, d: 76, yaw: 10, pitch: 50, fx: 0.65, subject: { x: MAP.x + 2, y: 0, z: MAP.z, r: 16 } };
    if (at.zone < 0 || at.zone >= Z) return mapView(0);
    if (at.slot === 0) return mapView(at.zone + 1);
    var O = levelOf[at.zone];
    // the gate: close enough that the board reads, the five lamps still along the top of the frame
    if (at.surface === 'gate.board') return { x: O.x + 3.2, y: 2.8, z: O.z - 4.6, d: 9.2, yaw: 0, pitch: 6, fx: 0.5, surface: at.surface, subject: { x: O.x + 3.2, y: 2.8, z: O.z - 4.6, r: 3 } };
    if (at.surface) return Object.assign({}, at.auto, { surface: at.surface });
    if (at.points && at.points.indexOf('river.stones') >= 0) return { x: O.x + 5.0, y: 0.2, z: O.z, d: 17, yaw: -10, pitch: 30, fx: 0.72, points: at.points, subject: { x: O.x + 5.0, y: 0.2, z: O.z, r: 3.4 } };
    if (at.points && at.points.indexOf('say.a') >= 0) return { x: O.x + 4.4, y: 1.5, z: O.z - 2.2, d: 16, yaw: 0, pitch: 24, fx: 0.5, subject: at.frame || { x: O.x + 4.4, y: 1.5, z: O.z - 2.2, r: 5 } };
    if (at.points) return { x: O.x + 4, y: 1.5, z: O.z - 2, d: 16, yaw: -6, pitch: 24, fx: 0.5, subject: at.frame || { x: O.x + 4, y: 1.5, z: O.z - 2, r: 5 } };
    return { x: O.x + 3, y: 1.5, z: O.z - 3, d: 20, yaw: -8, pitch: 22, fx: 0.72, subject: { x: O.x + 3, y: 1.5, z: O.z - 3, r: 6 } };
  };

  // the talk hops from the map to a level and back on purpose, so most turns fade instead of flying
  return { view: view, cuts: true };
};
