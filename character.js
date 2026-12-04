// BOĞAZ CITY - Karakter modeli & animasyon sistemi
(function(global){
  'use strict';

  var SKIN = 0xc99a78, JK = 0x16161a, JK2 = 0x0e0e11, WH = 0xf2f2f2;

  function createCharacter(THREE, scene, CHAR_TEX, castShadow) {
    var CTX = CHAR_TEX || {};
    var doc = document;

    function B(w, h, d, c, x, y, z) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c }));
      m.position.set(x, y, z);
      return m;
    }

    function RBgeo(w, h, d, t) {
      var g = new THREE.BoxGeometry(w, h, d, 6, 6, 6);
      var a = g.attributes.position.array, hx = w / 2, hy = h / 2, hz = d / 2;
      for (var i = 0; i < a.length; i += 3) {
        var nx = a[i] / hx, ny = a[i + 1] / hy, nz = a[i + 2] / hz;
        var l = Math.hypot(nx, ny, nz) || 1, k = 1 - t + t / l;
        a[i] *= k; a[i + 1] *= k; a[i + 2] *= k;
      }
      if (g.computeVertexNormals) g.computeVertexNormals();
      return g;
    }

    function HEADgeo(w, h, d) {
      var g = new THREE.BoxGeometry(w, h, d, 12, 12, 12);
      var a = g.attributes.position.array, hx = w / 2, hy = h / 2, hz = d / 2;
      for (var i = 0; i < a.length; i += 3) {
        var nx = a[i] / hx, ny = a[i + 1] / hy, nz = a[i + 2] / hz;
        var l = Math.hypot(nx, ny, nz) || 1, k = 0.08 + 0.92 / l;
        a[i] *= k; a[i + 1] *= k; a[i + 2] *= k;
        var u = a[i + 1] / hy * 0.5 + 0.5;
        a[i] *= 0.8 + 0.2 * u;
        a[i + 2] *= 0.88 + 0.12 * u;
      }
      if (g.computeVertexNormals) g.computeVertexNormals();
      return g;
    }

    function MM(g, c, x, y, z) {
      var m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: c }));
      m.position.set(x, y, z);
      return m;
    }

    function CY(rt, rb, h, c, x, y, z, sz) {
      var m = MM(new THREE.CylinderGeometry(rt, rb, h, 14), c, x, y, z);
      if (sz) m.scale.z = sz;
      return m;
    }

    function SP(r, c, x, y, z) {
      return MM(new THREE.SphereGeometry(r, 12, 9), c, x, y, z);
    }

    function ltex(src, flip) {
      var t = new THREE.Texture(), im = new Image();
      im.onload = function () { t.image = im; t.needsUpdate = true; };
      im.src = src || '';
      if (flip) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; }
      return t;
    }

    function hmat(src, flip) {
      if (!src) return new THREE.MeshLambertMaterial({ color: SKIN });
      return new THREE.MeshLambertMaterial({
        map: ltex(src, flip),
        color: 0xd2d2d2,
        emissive: 0x1a1a1a
      });
    }

    var flagM = (function () {
      var c = doc.createElement('canvas');
      c.width = 60; c.height = 40;
      var g = c.getContext('2d');
      g.fillStyle = '#e30a17'; g.fillRect(0, 0, 60, 40);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(22, 20, 11, 0, 7); g.fill();
      g.fillStyle = '#e30a17'; g.beginPath(); g.arc(25, 20, 9, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath();
      for (var i = 0; i < 5; i++) {
        var a = -Math.PI / 2 + i * 4 * Math.PI / 5;
        g.lineTo(35 + Math.cos(a) * 5.5, 20 + Math.sin(a) * 5.5);
      }
      g.closePath(); g.fill();
      return new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(c), emissive: 0x331111 });
    })();

    function stripes(g, x, len, y) {
      [-1, 1].forEach(function (q) {
        g.add(B(0.008, len, 0.026, WH, x, y, q * 0.032));
      });
    }

    function mkLeg(s) {
      var th = new THREE.Group();
      th.position.set(s * 0.105, 0, 0);
      th.add(CY(0.1, 0.078, 0.46, JK, 0, -0.23, 0), SP(0.08, JK, 0, -0.46, 0));
      stripes(th, s * 0.091, 0.42, -0.23);
      var sh = new THREE.Group();
      sh.position.y = -0.46;
      sh.add(CY(0.076, 0.06, 0.38, JK, 0, -0.19, 0), CY(0.068, 0.068, 0.06, JK2, 0, -0.35, 0));
      stripes(sh, s * 0.07, 0.32, -0.18);
      sh.add(new THREE.Mesh(RBgeo(0.2, 0.1, 0.32, 0.7), new THREE.MeshLambertMaterial({ color: WH })));
      sh.children[sh.children.length - 1].position.set(0, -0.41, 0.05);
      sh.add(B(0.205, 0.03, 0.33, 0xdcdcdc, 0, -0.455, 0.05));
      th.add(sh);
      th.sh = sh;
      if (s > 0) {
        var fl = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.067), flagM);
        fl.position.set(0, -0.14, 0.103);
        th.add(fl);
      }
      return th;
    }

    function mkArm(s) {
      var u = new THREE.Group();
      u.position.set(s * 0.31, 0.6, 0);
      u.add(SP(0.085, JK, 0, 0, 0), CY(0.075, 0.062, 0.3, JK, 0, -0.15, 0));
      stripes(u, s * 0.067, 0.26, -0.15);
      var f = new THREE.Group();
      f.position.y = -0.3;
      f.add(SP(0.062, JK, 0, 0, 0), CY(0.06, 0.05, 0.22, JK, 0, -0.11, 0), CY(0.054, 0.054, 0.06, JK2, 0, -0.25, 0));
      stripes(f, s * 0.056, 0.18, -0.1);
      var hd = SP(0.052, SKIN, 0, -0.33, 0.01);
      hd.scale.set(0.9, 1.2, 0.8);
      f.add(hd);
      u.add(f);
      u.fr = f;
      return u;
    }

    // ---- Ana karakter grubu ----
    var chr = new THREE.Group();
    var hips = new THREE.Group();
    var torso = new THREE.Group();
    var head = new THREE.Group();
    chr.add(hips);
    hips.add(torso);
    torso.add(head);
    head.position.y = 0.7;
    hips.position.y = 0.93;

    // Gövde
    torso.add(
      CY(0.22, 0.2, 0.15, JK2, 0, 0.03, 0, 0.6),
      CY(0.27, 0.22, 0.56, JK, 0, 0.39, 0, 0.58),
      CY(0.225, 0.225, 0.07, JK2, 0, 0.15, 0, 0.58),
      CY(0.14, 0.15, 0.07, JK, 0, 0.7, 0, 0.9),
      CY(0.055, 0.06, 0.12, SKIN, 0, 0.66, 0)
    );

    // Fermuar
    var fr = new THREE.Group();
    fr.position.set(0, 0.41, 0.147);
    fr.rotation.x = 0.052;
    fr.add(new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.5), new THREE.MeshLambertMaterial({ color: 0xe9e9e9 })));
    [-1, 1].forEach(function (q) {
      fr.add(B(0.007, 0.5, 0.006, 0x8a8a92, q * 0.108, 0, 0.002));
    });
    torso.add(fr);

    // Zincir
    var chain = new THREE.Mesh(
      new THREE.TorusGeometry(0.09, 0.009, 6, 20),
      new THREE.MeshLambertMaterial({ color: 0xcfd3d8, emissive: 0x222222 })
    );
    chain.position.set(0, 0.6, 0.153);
    chain.rotation.x = -0.2;
    chain.scale.set(1, 1.5, 1);
    torso.add(chain);

    // Bayrak
    var cfl = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.067), flagM);
    cfl.position.set(0.16, 0.47, 0.119);
    cfl.rotation.y = 0.434;
    torso.add(cfl);

    // Kafa (yüz dokuları)
    head.add(new THREE.Mesh(
      HEADgeo(0.24, 0.31, 0.26),
      [
        hmat(CTX.side, true),
        hmat(CTX.side, false),
        new THREE.MeshLambertMaterial({ color: 0x16110e }),
        new THREE.MeshLambertMaterial({ color: SKIN }),
        hmat(CTX.front),
        CTX.back ? hmat(CTX.back) : new THREE.MeshLambertMaterial({ color: 0x16110e })
      ]
    ));
    head.children[0].position.y = 0.16;

    var hairCap = new THREE.Mesh(HEADgeo(0.255, 0.15, 0.275), new THREE.MeshLambertMaterial({ color: 0x16110e }));
    hairCap.position.set(0, 0.25, -0.012);
    head.add(hairCap);

    var brow = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.016, 0.02), new THREE.MeshLambertMaterial({ color: 0x140f0c }));
    brow.position.set(0, 0.195, 0.126);
    head.add(brow);

    var nose = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.045, 0.045), new THREE.MeshLambertMaterial({ color: 0xb88665 }));
    nose.position.set(0, 0.155, 0.138);
    head.add(nose);

    var belt = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.045, 0.21), new THREE.MeshLambertMaterial({ color: 0x221d1a }));
    belt.position.set(0, 0.02, 0);
    torso.add(belt);

    var armL = mkArm(1), armR = mkArm(-1);
    var legL = mkLeg(1), legR = mkLeg(-1);
    torso.add(armL, armR);
    hips.add(legL, legR);

    // Silah tutucu (sağ el)
    var gunHold = new THREE.Group();
    gunHold.visible = false;
    armR.fr.add(gunHold);
    gunHold.position.set(0, -0.35, 0.08);

    chr.scale.set(0.94, 0.94, 0.94);
    chr.traverse(function (o) {
      if (o.isMesh) o.castShadow = !!castShadow;
    });
    scene.add(chr);

    // Gölge blob
    var blob = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 16),
      new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false })
    );
    blob.rotation.x = -Math.PI / 2;
    scene.add(blob);

    // Animasyon state
    var A0 = {
      ph: 0, ss: 0, landT: 0, coy: 0, jb: 0,
      turn: 0, prevHd: Math.PI, eye: 1.68,
      recoil: 0, aimBlend: 0
    };

    function ang(o, v, k) {
      o.rotation.x += (v - o.rotation.x) * k;
    }

    function angY(o, v, k) {
      o.rotation.y += (v - o.rotation.y) * k;
    }

    function angZ(o, v, k) {
      o.rotation.z += (v - o.rotation.z) * k;
    }

    /**
     * Gelişmiş yürüyüş / koşu / silah tutma animasyonu
     */
    function animate(dt, now, state) {
      var spd = state.spd || 0;
      var grounded = state.grounded;
      var crouch = state.crouch;
      var sprint = state.sprint;
      var aiming = state.aiming; // silah kuşanılmış
      var shooting = state.shooting;
      var fp = state.fp;
      var pl = state.pl;
      var Hfn = state.H;
      var k = 1 - Math.exp(-20 * dt);

      A0.ss += (spd - A0.ss) * Math.min(1, 12 * dt);
      var ss = A0.ss;
      var mv = Math.min(1, ss / 1.1);
      var run = Math.max(0, Math.min(1, (ss - 3.4) / 4.6));

      // Aim blend
      A0.aimBlend += ((aiming ? 1 : 0) - A0.aimBlend) * Math.min(1, 8 * dt);
      var ab = A0.aimBlend;

      // Recoil
      if (shooting) A0.recoil = 1;
      A0.recoil = Math.max(0, A0.recoil - dt * 6);

      if (ss > 0.2) A0.ph += dt * (3.2 + ss * 0.82) * (grounded ? 1 : 0.4);
      var ph = A0.ph;

      // Adım genliği
      var A = (0.34 + 0.6 * Math.min(1, Math.max(0, (ss - 1.5) / 6.7))) * mv;
      var Kb = (0.4 + 1.15 * run) * mv;
      var cr = Math.max(crouch ? 1 : 0, A0.landT / 0.35 * 0.7);

      var tL, tR, kL, kR, aL, aR, eL, eR;

      if (grounded) {
        tL = -A * Math.sin(ph);
        tR = -A * Math.sin(ph + Math.PI);
        kL = Kb * Math.max(0, Math.cos(ph)) + 0.06 * mv;
        kR = Kb * Math.max(0, Math.cos(ph + Math.PI)) + 0.06 * mv;
        aL = A * 0.95 * Math.sin(ph);
        aR = -aL;
        eL = eR = -(0.22 + 1.25 * run) * (mv * 0.8 + 0.2) - 0.15;
      } else {
        // Havada
        tL = -0.85; kL = 1.05;
        tR = 0.3; kR = 0.4;
        aL = -1; aR = -0.6;
        eL = -0.5; eR = -0.3;
      }

      // Çömelme
      tL = tL * (1 - cr) - cr;
      tR = tR * (1 - cr) - cr;
      kL = kL * (1 - cr) + 1.9 * cr;
      kR = kR * (1 - cr) + 1.9 * cr;

      // Silah tutma pozu (sağ kol öne, sol kol destek)
      if (ab > 0.05) {
        // Sağ kol: silah tut
        aR = aR * (1 - ab) + (-1.15 - A0.recoil * 0.35) * ab;
        eR = eR * (1 - ab) + (-0.35 - A0.recoil * 0.2) * ab;
        // Sol kol: hafif destek
        aL = aL * (1 - ab * 0.7) + (-0.55) * ab * 0.7;
        eL = eL * (1 - ab * 0.5) + (-0.4) * ab * 0.5;
        // Omuz hafif öne
        armR.rotation.z = (armR.rotation.z || 0) * (1 - k) + (-0.25 * ab) * k;
        armL.rotation.z = (armL.rotation.z || 0) * (1 - k) + (0.12 * ab) * k;
      } else {
        armR.rotation.z *= 0.9;
        armL.rotation.z *= 0.9;
      }

      ang(legL, tL, k);
      ang(legR, tR, k);
      ang(legL.sh, kL, k);
      ang(legR.sh, kR, k);
      ang(armL, aL, k);
      ang(armR, aR, k);
      ang(armL.fr, eL, k);
      ang(armR.fr, eR, k);

      // Dönüş eğimi
      var dh = Math.atan2(Math.sin(pl.hd - A0.prevHd), Math.cos(pl.hd - A0.prevHd));
      A0.prevHd = pl.hd;
      A0.turn += (dh / Math.max(dt, 0.001) - A0.turn) * Math.min(1, 8 * dt);

      // Gövde
      var torsoPitch = 0.05 * mv + 0.3 * run + cr * 0.35 + ab * 0.12;
      ang(torso, torsoPitch, k);
      torso.rotation.z += (-Math.max(-0.25, Math.min(0.25, A0.turn * 0.045)) * run - torso.rotation.z) * k;
      torso.rotation.y += (Math.sin(ph) * 0.14 * mv * (1 - ab * 0.6) - torso.rotation.y) * k;

      // Kafa
      ang(head, -torso.rotation.x * 0.8 + A0.recoil * 0.08, k);
      // Aim sırasında kafa hafif aşağı
      if (ab > 0.1) head.rotation.x += ab * 0.08 * k;

      // Nefes alma
      torso.scale.y = 1 + Math.sin(now * 0.002) * 0.01 * (1 - mv);

      // Kalça yüksekliği (adım)
      var fL = 0.46 * Math.cos(tL) + 0.47 * Math.cos(tL + kL);
      var fR = 0.46 * Math.cos(tR) + 0.47 * Math.cos(tR + kR);
      hips.position.y += (Math.max(fL, fR) - hips.position.y) * Math.min(1, 25 * dt);

      // Silah görünürlüğü
      gunHold.visible = ab > 0.3;

      chr.visible = !fp;
      chr.position.set(pl.x, pl.y, pl.z);
      chr.rotation.y = pl.hd;

      var gh = Hfn(pl.x, pl.z);
      blob.visible = !state.shadows;
      blob.position.set(pl.x, gh + 0.05, pl.z);
      blob.material.opacity = 0.35 * Math.max(0, 1 - (pl.y - gh) / 6);

      A0.eye += ((1.68 - 0.5 * cr) - A0.eye) * Math.min(1, 10 * dt);
      var bob = Math.sin(A0.ph * 2) * 0.04 * mv * (grounded ? 1 : 0) - A0.landT * 0.4;

      return {
        eye: A0.eye,
        bob: bob,
        landT: A0.landT,
        aimBlend: ab,
        recoil: A0.recoil
      };
    }

    function idlePose(dt) {
      var k = Math.min(1, 10 * dt);
      ang(legL, 0, k);
      ang(legR, 0, k);
      ang(legL.sh, 0, k);
      ang(legR.sh, 0, k);
      ang(armL, 0, k);
      ang(armR, 0, k);
      ang(torso, 0, k);
      ang(head, 0, k);
      ang(armL.fr, -0.15, k);
      ang(armR.fr, -0.15, k);
      hips.position.y += (0.93 - hips.position.y) * k;
      torso.rotation.z *= 0.9;
      torso.rotation.y *= 0.9;
      armR.rotation.z *= 0.9;
      armL.rotation.z *= 0.9;
      gunHold.visible = false;
    }

    function setLandImpact(v) {
      A0.landT = Math.min(0.35, v);
    }

    function updateLand(dt) {
      A0.landT = Math.max(0, A0.landT - dt);
    }

    function setCoyote(v) { A0.coy = v; }
    function getCoyote() { return A0.coy; }
    function tickCoyote(dt) { A0.coy -= dt; }
    function setJumpBuffer(v) { A0.jb = v; }
    function getJumpBuffer() { return A0.jb; }
    function tickJumpBuffer(dt) { A0.jb -= dt; }
    function clearJump() { A0.coy = 0; A0.jb = 0; A0.jt = 0; }
    function getJumpTime() { return A0.jt || 0; }
    function addJumpTime(dt) { A0.jt = (A0.jt || 0) + dt; }

    return {
      chr: chr,
      hips: hips,
      torso: torso,
      head: head,
      armL: armL,
      armR: armR,
      legL: legL,
      legR: legR,
      gunHold: gunHold,
      blob: blob,
      A0: A0,
      animate: animate,
      idlePose: idlePose,
      ang: ang,
      setLandImpact: setLandImpact,
      updateLand: updateLand,
      setCoyote: setCoyote,
      getCoyote: getCoyote,
      tickCoyote: tickCoyote,
      setJumpBuffer: setJumpBuffer,
      getJumpBuffer: getJumpBuffer,
      tickJumpBuffer: tickJumpBuffer,
      clearJump: clearJump,
      getJumpTime: getJumpTime,
      addJumpTime: addJumpTime
    };
  }

  global.CharacterSys = {
    create: createCharacter,
    SKIN: SKIN,
    JK: JK
  };
})(typeof window !== 'undefined' ? window : this);
