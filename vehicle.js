// BOĞAZ CITY - Araç fiziği & geometri (geliştirilmiş)
(function(global){
  'use strict';

  // Araç tipleri — iyileştirilmiş parametreler
  var CT = {
    sedan: {
      L: 4.6, W: 1.85, bh: 0.5, ch: 0.56, cl: 0.5, cz: -0.2,
      rf: 0.3, rr: 0.28, wb: 1.45,
      vmax: 44, pm: 110, mu: 1.05, y0: 0.2,
      brakeForce: 14, drag: 0.00085, roll: 0.55,
      steerSpeed: 9, steerReturn: 12, maxSteer: 0.58
    },
    suv: {
      L: 4.8, W: 1.98, bh: 0.7, ch: 0.74, cl: 0.56, cz: -0.3,
      rf: 0.4, rr: 0.42, wb: 1.5,
      vmax: 40, pm: 90, mu: 0.98, y0: 0.3,
      brakeForce: 16, drag: 0.0011, roll: 0.7,
      steerSpeed: 7.5, steerReturn: 10, maxSteer: 0.52
    },
    sport: {
      L: 4.3, W: 1.92, bh: 0.42, ch: 0.42, cl: 0.42, cz: -0.1,
      rf: 0.22, rr: 0.22, wb: 1.35,
      vmax: 58, pm: 210, mu: 1.3, y0: 0.14, sp: 1,
      brakeForce: 18, drag: 0.0007, roll: 0.4,
      steerSpeed: 11, steerReturn: 14, maxSteer: 0.62
    },
    hatch: {
      L: 3.8, W: 1.72, bh: 0.52, ch: 0.6, cl: 0.62, cz: -0.4,
      rf: 0.36, rr: 0.46, wb: 1.2,
      vmax: 40, pm: 85, mu: 1.0, y0: 0.2,
      brakeForce: 13, drag: 0.0009, roll: 0.6,
      steerSpeed: 10, steerReturn: 13, maxSteer: 0.6
    },
    lambo: {
      L: 4.5, W: 2.05, bh: 0.38, ch: 0.38, cl: 0.45, cz: -0.05,
      rf: 0.18, rr: 0.2, wb: 1.32,
      vmax: 72, pm: 320, mu: 1.45, y0: 0.1, sp: 1, special: 1, color: 0xff6a00,
      brakeForce: 22, drag: 0.00055, roll: 0.3,
      steerSpeed: 12, steerReturn: 15, maxSteer: 0.58
    },
    gwagon: {
      L: 4.7, W: 2.05, bh: 0.85, ch: 0.85, cl: 0.7, cz: -0.15,
      rf: 0.45, rr: 0.45, wb: 1.48,
      vmax: 42, pm: 160, mu: 1.1, y0: 0.42, special: 1, color: 0x6b1a2a,
      brakeForce: 17, drag: 0.0013, roll: 0.85,
      steerSpeed: 7, steerReturn: 9, maxSteer: 0.5
    },
    bmw3: {
      L: 4.7, W: 1.88, bh: 0.48, ch: 0.52, cl: 0.52, cz: -0.15,
      rf: 0.28, rr: 0.32, wb: 1.42,
      vmax: 52, pm: 180, mu: 1.2, y0: 0.18, special: 1, color: 0xf2f2f2,
      brakeForce: 16, drag: 0.00075, roll: 0.45,
      steerSpeed: 10, steerReturn: 13, maxSteer: 0.55
    }
  };

  var CC = [0xc0392b, 0x2c3e50, 0xecf0f1, 0x7f8c8d, 0x1e8449, 0xf1c40f, 0x8e44ad, 0x2980b9, 0x151515, 0x6e2c1f];
  var GR = [0.18, 0.32, 0.48, 0.65, 0.80, 0.95]; // vites oranları (normalize)

  /**
   * Geliştirilmiş araç fiziği (bicycle model + weight transfer + Pacejka-like)
   * - Daha yumuşak direksiyon
   * - Ağırlık transferi (hızlanma/fren)
   * - Daha iyi el freni drift
   * - Gerçekçi vites geçişi
   */
  function driveStep(c, dt, th, si, hb, H, surfFn) {
    var T = CT[c.type];
    var a = T.wb * 0.95;   // ön dingil mesafesi
    var b = T.wb * 1.05;   // arka dingil
    var Ls = a + b;
    var Nf = 9.81 * b / Ls; // ön normal kuvvet (statik)
    var Nr = 9.81 * a / Ls; // arka
    var sf = surfFn ? surfFn(c.x, c.z) : 1;
    var mu = T.mu * sf;
    var br = false, spin = false;

    // Direksiyon — hız bağımlı, yumuşak
    var spdAbs = Math.abs(c.sp);
    var dmax = (T.maxSteer || 0.55) / (1 + Math.pow(spdAbs / 14, 1.55)) *
               (1 + Math.min(0.5, Math.abs(c.vl || 0) * 0.07));
    var steerSpd = si ? (T.steerSpeed || 9) : (T.steerReturn || 12);
    c.steer += (si * dmax - c.steer) * Math.min(1, steerSpd * dt);

    // Substep (daha stabil)
    var steps = 2;
    var h = dt / steps;

    for (var it = 0; it < steps; it++) {
      var fx = Math.sin(c.h), fz = Math.cos(c.h);
      var rx = -Math.cos(c.h), rz = Math.sin(c.h);
      var vF = c.vx * fx + c.vz * fz;  // boyuna hız
      var vL = c.vx * rx + c.vz * rz;  // yanal hız
      var w = c.w || 0;
      var av = Math.abs(vF);
      var sg = vF >= 0 ? 1 : -1;
      var Fx = 0;

      // Ağırlık transferi
      var axEst = c.ax || 0;
      var weightTransfer = Math.max(-0.35, Math.min(0.35, -axEst * 0.018));
      var NfDyn = Nf * (1 - weightTransfer);
      var NrDyn = Nr * (1 + weightTransfer);

      if (c.eng) {
        if (th > 0) {
          // Geri vitese karşı fren
          if (vF < -0.6) {
            Fx = (T.brakeForce || 14) * 0.75;
            br = true;
          } else {
            // Motor gücü — RPM / hız eğrisi
            var gearMul = c.shiftT > 0 ? 0.25 : 1;
            var powerCurve = 1.0;
            // Düşük hızda tork boost, yüksek hızda düşüş
            if (av < 8) powerCurve = 1.15;
            else if (av > T.vmax * 0.7) powerCurve = 0.75 + 0.25 * (1 - (av - T.vmax * 0.7) / (T.vmax * 0.3));

            var driveForce = T.pm / Math.max(av, 4.5) * gearMul * powerCurve;
            var tractionLimit = mu * NrDyn * 1.05;
            if (driveForce > tractionLimit) {
              driveForce = tractionLimit;
              spin = true;
            }
            Fx = driveForce;
          }
        } else if (th < 0) {
          // Fren veya geri
          if (vF > 0.6) {
            Fx = -(T.brakeForce || 14);
            br = true;
          } else if (av < 14) {
            Fx = -6.5 * (1 - av / 14);
          }
        }
      }

      // Hava direnci + yuvarlanma
      var res = (T.drag || 0.0009) * vF * vF + (th ? (T.roll || 0.5) * 0.6 : (T.roll || 0.5));
      if (sf < 1) res += 1.8; // ıslak / offroad

      // El freni
      if (hb) {
        Fx -= (T.brakeForce || 14) * 0.35 * sg;
        br = true;
      }

      // Slip açıları
      var vFa = Math.max(av, 1.2);
      var af = Math.atan2(vL - a * w, vFa) + c.steer * sg; // ön slip
      var ar = Math.atan2(vL + b * w, vFa);                 // arka slip

      // Yanal kuvvet kapasitesi (Pacejka-ish tanh)
      var cF = mu * NfDyn;
      var cR0 = mu * (hb ? 0.22 : 1.0) * NrDyn * 1.15; // el freni arka tutuşu düşürür
      var fxr = Math.max(0, Fx);
      // Birleşik kayma: uzunlamasına kuvvet yanal kapasiteyi azaltır
      var cR = cR0 * Math.sqrt(Math.max(0.4, 1 - (fxr * fxr) / (cR0 * cR0 + 0.01)));

      var Ff = -cF * Math.tanh(6.5 * af);
      var Fr = -cR * Math.tanh(6.5 * ar);

      var cs = Math.cos(c.steer), sn = Math.sin(c.steer);
      var aF = Fx + (sg > 0 ? Ff * sn : 0);
      var aL = Ff * cs + Fr;

      // Açısal ivme
      var wd = (-a * Ff * cs + b * Fr) / 1.85 - w * 1.05;

      // El freni oversteer boost
      if (hb && av > 4) {
        wd += -Math.sign(c.steer || si || 0.01) * Math.min(2.8, av * 0.12);
      }

      // Stabilite limiti
      var wE = vF / Ls * Math.tan(c.steer);
      var lim2 = Math.abs(wE) * 1.35 + 0.18;
      if (!hb && Math.abs(w) > lim2) {
        wd -= (w - Math.sign(w) * lim2) * 3.2;
      }

      // Entegrasyon
      vF += (aF - vL * w) * h;
      vL += (aL + vF * w) * h;
      w += wd * h;
      vF -= Math.sign(vF) * Math.min(Math.abs(vF), res * h);

      // Düşük hızda slip azaltma (stabilize)
      var bl = 1 - Math.min(1, Math.max(0, (av - 1.0) / 3.5));
      var wk = vF / Ls * Math.tan(c.steer);
      w = w * (1 - bl) + wk * bl;
      vL *= Math.exp(-bl * 11 * h);

      // Durma
      if (!th && !hb && av < 0.55) {
        vF *= Math.exp(-5 * h);
        vL *= Math.exp(-7 * h);
      }

      c.h += w * h;
      fx = Math.sin(c.h); fz = Math.cos(c.h);
      rx = -Math.cos(c.h); rz = Math.sin(c.h);
      c.vx = fx * vF + rx * vL;
      c.vz = fz * vF + rz * vL;
      c.sp = vF;
      c.vl = vL;
      c.w = w;
      c.ax = aF;
      c.yr = w;
    }

    c.spin = spin;
    var avn = Math.abs(c.sp);
    c.shiftT = Math.max(0, (c.shiftT || 0) - dt);

    // Vites
    if (c.sp < -0.5) {
      c.gear = 0;
    } else {
      if (!c.gear) c.gear = 1;
      if (c.gear < 6 && avn > T.vmax * GR[c.gear - 1] * 0.96 && c.shiftT <= 0) {
        c.gear++;
        c.shiftT = 0.28; // biraz daha hissedilir vites
      } else if (c.gear > 1 && avn < T.vmax * GR[c.gear - 2] * 0.65 && c.shiftT <= 0) {
        c.gear--;
        c.shiftT = 0.16;
      }
    }

    // RPM (gösterge için)
    var gearIdx = Math.max(c.gear, 1) - 1;
    c.rpm = 0.18 + 0.82 * Math.min(1, avn / (T.vmax * GR[gearIdx]));
    // Vites geçişinde RPM düşüşü
    if (c.shiftT > 0.15) c.rpm *= 0.55 + 0.45 * (1 - (c.shiftT - 0.15) / 0.13);

    // Pozisyon güncelle
    var nx = c.x + c.vx * dt;
    var nz = c.z + c.vz * dt;
    if (H(nx, nz) < -1) {
      c.vx *= -0.25;
      c.vz *= -0.25;
      nx = c.x;
      nz = c.z;
    }
    c.x = Math.max(-1590, Math.min(1590, nx));
    c.z = Math.max(-1590, Math.min(1590, nz));

    return br;
  }

  /**
   * Süspansiyon / gövde eğimi güncelleme
   */
  function updRig(c, dt, br, H) {
    var fx = Math.sin(c.h), fz = Math.cos(c.h);
    var rx = -Math.cos(c.h), rz = Math.sin(c.h);
    var hF = H(c.x + fx * 1.4, c.z + fz * 1.4);
    var hB = H(c.x - fx * 1.4, c.z - fz * 1.4);
    var hL = H(c.x - rx * 0.9, c.z - rz * 0.9);
    var hR = H(c.x + rx * 0.9, c.z + rz * 0.9);

    c.y += ((hF + hB + hL + hR) / 4 - c.y) * Math.min(1, 12 * dt);

    // Pitch: fren/gaz + arazi
    var tp = -Math.atan((hF - hB) / 2.8) + Math.max(-0.07, Math.min(0.07, -(c.ax || 0) * 0.0045));
    // Roll: yanal + arazi
    var tr = Math.atan((hL - hR) / 1.8) + Math.max(-0.1, Math.min(0.1, (c.yr || 0) * c.sp * 0.0045));

    c.tp += (tp - c.tp) * Math.min(1, 8 * dt);
    c.tr += (tr - c.tr) * Math.min(1, 8 * dt);

    if (!c.rig) return;
    var r = c.rig;
    r.root.position.set(c.x, c.y, c.z);
    r.root.rotation.y = c.h;
    r.tilt.rotation.set(c.tp, 0, c.tr);

    // Tekerlek dönüşü
    var d = c.sp * dt / 0.36;
    for (var i = 0; i < 4; i++) r.sp[i].rotation.x += d;
    r.fw[0].rotation.y = r.fw[1].rotation.y = c.steer;

    // Fren ışığı
    if (r.bm) r.bm.color.setHex(br ? 0xff2a2a : 0x5a0f0f);
  }

  global.VehicleSys = {
    CT: CT,
    CC: CC,
    GR: GR,
    driveStep: driveStep,
    updRig: updRig
  };
})(typeof window !== 'undefined' ? window : this);
