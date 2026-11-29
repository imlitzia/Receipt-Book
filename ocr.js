/* Receipt Book: on-device receipt reading with PP-OCRv5 (PaddleOCR) running in ONNX Runtime Web.
   Everything stays on the phone. The engine and models (about 29 MB) download on first use and are
   then kept by the service worker for offline use. */
(function () {
  'use strict';
  var abs = function (p) { return new URL(p, location.href).href; };
  var ready = null;

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('Could not load ' + src)); };
      document.head.appendChild(s);
    });
  }

  /* Download a file, reporting progress as a 0–1 fraction of `share`. */
  async function fetchBuf(url, report) {
    var res = await fetch(url);
    if (!res.ok) throw new Error('Missing file ' + url.replace(location.href.replace(/[^/]*$/, ''), '') + ' (' + res.status + ')');
    var len = +res.headers.get('content-length') || 0;
    if (!res.body || !len || !report) { var b = await res.arrayBuffer(); if (report) report(1); return b; }
    var reader = res.body.getReader(), chunks = [], got = 0;
    for (;;) { var r = await reader.read(); if (r.done) break; chunks.push(r.value); got += r.value.length; report(Math.min(1, got / len)); }
    var out = new Uint8Array(got), o = 0; chunks.forEach(function (c) { out.set(c, o); o += c.length; });
    return out.buffer;
  }

  function init(onProgress) {
    if (ready) return ready;
    ready = (async function () {
      if (!window.ort) await loadScript(abs('vendor/ort/ort.wasm.min.js'));
      if (!window.RBPaddle) await loadScript(abs('vendor/paddleocr.js'));
      var ort = window.ort;
      ort.env.wasm.wasmPaths = abs('vendor/ort/');
      ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
      var parts = { det: 0, rec: 0, dict: 0 }, w = { det: 5, rec: 9, dict: 0.1 };
      var tell = function (k) { return function (f) { parts[k] = f; if (onProgress) onProgress('download', (parts.det * w.det + parts.rec * w.rec + parts.dict * w.dict) / (w.det + w.rec + w.dict)); }; };
      var bufs = await Promise.all([fetchBuf(abs('vendor/models/det.ort'), tell('det')), fetchBuf(abs('vendor/models/rec.onnx'), tell('rec')), fetchBuf(abs('vendor/models/dict.txt'), tell('dict'))]);
      var dict = new TextDecoder().decode(bufs[2]).split(/\r?\n/); if (dict[dict.length - 1] === '') dict.pop();
      if (onProgress) onProgress('start', 1);
      return window.RBPaddle.PaddleOcrService.createInstance({
        ort: ort, modelPreset: 'PP-OCRv5_mobile',
        detection: { modelBuffer: bufs[0] },
        recognition: { modelBuffer: bufs[1], charactersDictionary: dict }
      });
    })();
    ready.catch(function () { ready = null; });
    return ready;
  }

  /* ---------- photo clean-up ---------- */
  function otsu(hist, n) {
    var sum = 0, i; for (i = 0; i < 256; i++) sum += i * hist[i];
    var sB = 0, wB = 0, best = 0, th = 128;
    for (i = 0; i < 256; i++) {
      wB += hist[i]; if (!wB) continue; var wF = n - wB; if (!wF) break;
      sB += i * hist[i]; var mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF);
      if (v > best) { best = v; th = i; }
    }
    return th;
  }
  /* Find the bright paper on a darker background and crop to it. */
  function paperBox(img) {
    var S = 240, k = Math.min(1, S / Math.max(img.width, img.height)), w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
    var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, w, h);
    var d = x.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h), hist = new Uint32Array(256), i;
    for (i = 0; i < w * h; i++) { g[i] = (d[i * 4] * 299 + d[i * 4 + 1] * 587 + d[i * 4 + 2] * 114) / 1000 | 0; hist[g[i]]++; }
    var th = otsu(hist, w * h), seen = new Uint8Array(w * h), best = null;
    for (i = 0; i < w * h; i++) {
      if (seen[i] || g[i] <= th) continue;
      var st = [i], n = 0, x0 = w, y0 = h, x1 = 0, y1 = 0; seen[i] = 1;
      while (st.length) {
        var p = st.pop(), px = p % w, py = (p / w) | 0; n++;
        if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
        [p - 1, p + 1, p - w, p + w].forEach(function (q) { if (q >= 0 && q < w * h && !seen[q] && g[q] > th && Math.abs((q % w) - px) <= 1) { seen[q] = 1; st.push(q); } });
      }
      if (!best || n > best.n) best = { n: n, x0: x0, y0: y0, x1: x1, y1: y1 };
    }
    if (!best) return null;
    var area = (best.x1 - best.x0 + 1) * (best.y1 - best.y0 + 1);
    if (area < w * h * 0.12 || area > w * h * 0.9) return null;
    var m = 0.03 * Math.max(w, h);
    return { x: Math.max(0, (best.x0 - m) / k), y: Math.max(0, (best.y0 - m) / k),
      w: Math.min(img.width, (best.x1 - best.x0 + 2 * m) / k), h: Math.min(img.height, (best.y1 - best.y0 + 2 * m) / k) };
  }
  /* Crop, scale, grey, stretch contrast and sharpen a little: faint and blurry receipts read much better. */
  function prepare(img) {
    var b = paperBox(img) || { x: 0, y: 0, w: img.width, h: img.height };
    b.w = Math.min(b.w, img.width - b.x); b.h = Math.min(b.h, img.height - b.y);
    var k = Math.min(1, 1600 / Math.max(b.w, b.h)), W = Math.round(b.w * k), H = Math.round(b.h * k);
    var c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(img, b.x, b.y, b.w, b.h, 0, 0, W, H);
    var id = x.getImageData(0, 0, W, H), d = id.data, n = W * H, g = new Float32Array(n), hist = new Uint32Array(256), i;
    for (i = 0; i < n; i++) { var v = (d[i * 4] * 299 + d[i * 4 + 1] * 587 + d[i * 4 + 2] * 114) / 1000; g[i] = v; hist[v | 0]++; }
    var lo = 0, hi = 255, acc = 0, cut = n * 0.01;
    for (; lo < 255; lo++) { acc += hist[lo]; if (acc > cut) break; } acc = 0;
    for (; hi > 0; hi--) { acc += hist[hi]; if (acc > cut) break; }
    var span = Math.max(1, hi - lo);
    for (i = 0; i < n; i++) g[i] = Math.max(0, Math.min(255, (g[i] - lo) * 255 / span));
    var out = new Uint8Array(n * 3);
    for (var yy = 0; yy < H; yy++) for (var xx = 0; xx < W; xx++) {
      var j = yy * W + xx, s = 0, cnt = 0;
      for (var dy = -2; dy <= 2; dy++) { var ry = yy + dy; if (ry < 0 || ry >= H) continue; for (var dx = -2; dx <= 2; dx++) { var rx = xx + dx; if (rx < 0 || rx >= W) continue; s += g[ry * W + rx]; cnt++; } }
      var diff = g[j] - s / cnt, val = Math.abs(diff) > 2 ? g[j] + 1.2 * diff : g[j];
      val = val < 0 ? 0 : val > 255 ? 255 : val;
      out[j * 3] = out[j * 3 + 1] = out[j * 3 + 2] = val;
    }
    return { width: W, height: H, data: out, cropped: b.w < img.width || b.h < img.height };
  }

  async function read(img, onProgress) {
    var ocr = await init(onProgress);
    if (onProgress) onProgress('prepare', 0);
    await new Promise(function (r) { setTimeout(r, 30); });
    var px = prepare(img);
    if (onProgress) onProgress('read', 0);
    var results = await ocr.recognize(px, {
      detection: { maxSideLength: 1600 },
      onProgress: function (ev) { if (onProgress && ev && typeof ev.progress === 'number') onProgress('read', ev.progress); }
    });
    return results;
  }

  window.RBOcr = { init: init, read: read, prepare: prepare };
})();
