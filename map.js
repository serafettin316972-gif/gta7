// BOĞAZ CITY - Harita & yükseklik sistemi
(function(global){
  'use strict';

  var CH = 240, BL = 60, CMIN = -7, CMAX = 6;
  var ZN = {
    sea: 'DENİZ',
    beach: 'PLAJ',
    wild: 'DAĞLIK ORMAN',
    downtown: 'ŞEHİR MERKEZİ',
    mid: 'İŞ MERKEZİ',
    port: 'LİMAN',
    suburb: 'MAHALLE'
  };

  function hash(x, z) {
    var n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }

  function vn(x, z) {
    var ix = Math.floor(x), iz = Math.floor(z);
    var fx = x - ix, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx);
    fz = fz * fz * (3 - 2 * fz);
    var a = hash(ix, iz), b = hash(ix + 1, iz);
    var c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  }

  function fbm(x, z) {
    return vn(x / 180, z / 180) * 0.55 +
           vn(x / 70, z / 70) * 0.3 +
           vn(x / 28, z / 28) * 0.15;
  }

  function sm(a, b, x) {
    var t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  function coastZ(x) {
    return 950 + 120 * Math.sin(x / 420) + 60 * Math.sin(x / 130 + 1);
  }

  function mount(x, z) {
    return Math.max(
      sm(-1000, -1450, z),
      sm(1150, 1550, -x),
      sm(1150, 1550, x)
    );
  }

  var INS = false;

  function H(x, z) {
    if (INS) return 0;
    var dc = z - coastZ(x);
    if (dc > 0) return -0.2 - Math.min(dc * 0.07, 14);
    var m = mount(x, z);
    if (m < 0.06) return 0;
    return (m - 0.06) / 0.94 * (30 + 170 * fbm(x + 500, z - 300));
  }

  function zoneAt(x, z) {
    var dc = z - coastZ(x);
    if (dc > 0) return 'sea';
    if (dc > -70) return 'beach';  // daha geniş kum şeridi, yol binmesin
    if (mount(x, z) > 0.03) return 'wild';
    var d = Math.hypot(x, z + 150);
    if (d < 420) return 'downtown';
    if (x > 420 && dc > -300) return 'port';
    if (d < 680) return 'mid';
    return 'suburb';
  }

  function setInside(v) { INS = !!v; }
  function isInside() { return INS; }

  global.MapSys = {
    CH: CH, BL: BL, CMIN: CMIN, CMAX: CMAX, ZN: ZN,
    hash: hash, vn: vn, fbm: fbm, sm: sm,
    coastZ: coastZ, mount: mount,
    H: H, zoneAt: zoneAt,
    setInside: setInside, isInside: isInside
  };

  // Geriye uyumluluk
  global.__mapFns = { zoneAt: zoneAt, H: H };
})(typeof window !== 'undefined' ? window : this);
