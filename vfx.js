/* Mitos SBT · VFX: motor de partículas en canvas (luz aditiva, chispas con estela, ondas de choque,
 * tajos, la carta que se quiebra en trozos de su propia imagen, brasas, humo, círculo rúnico y
 * temblor de cámara). Un solo canvas encima del juego; el bucle corre solo mientras haya efectos vivos. */
(function () {
  "use strict";
  const RM = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let cv = null, cx = null, host = null, W = 0, H = 0, DPR = 1, running = false, last = 0;
  const P = [];          // partículas y efectos: { kind, ..., t, life, draw(dt) }
  const LOW = (navigator.hardwareConcurrency || 4) <= 4;
  let CAP = LOW ? 420 : 900;
  /* v61: calidad de efectos. "auto" mide los cuadros mientras hay efectos y, si el equipo no da abasto, pasa solo a
     "lite" (y lo recuerda). lite = lienzo de efectos a menos resolución, menos partículas y sin columnas de humo. */
  let QMODE = "auto", LITE = false;
  try { QMODE = localStorage.getItem("mitos-fxq") || "auto"; LITE = QMODE === "lite" || (QMODE === "auto" && localStorage.getItem("mitos-fx-slow") === "1"); } catch (e) { }
  const applyQ = () => { CAP = LITE ? 260 : LOW ? 420 : 900; sizeDirty = true; };
  let slowN = 0, fastN = 0;
  if (LITE) CAP = 260;

  /* El tamaño del lienzo se actualiza solo cuando la pantalla cambia (ResizeObserver): medir en cada cuadro obligaba al
     celular a recalcular toda la página justo en los combates (eso eran los tirones al atacar). */
  let sizeDirty = true, ro = null;
  function ensure(container) {
    if (container && host !== container) { host = container; if (cv) cv.remove(); cv = null; sizeDirty = true; }
    if (!host) host = document.getElementById("app") || document.body;
    if (!cv || !cv.isConnected) {
      cv = document.createElement("canvas"); cv.id = "vfx"; cv.setAttribute("aria-hidden", "true");
      host.append(cv); cx = cv.getContext("2d"); sizeDirty = true;
      try { if (ro) ro.disconnect(); ro = new ResizeObserver(() => { sizeDirty = true; }); ro.observe(host); } catch (e) { }
    }
    if (sizeDirty) {
      sizeDirty = !ro;          // sin ResizeObserver se sigue midiendo (navegadores viejos)
      const w = host.clientWidth, hh = host.clientHeight, BUDGET = LITE ? 5e5 : 1.2e6;      // v61: tope de píxeles del lienzo (en PC 1080p ya no es 2 millones)
      let d = Math.min(1.5, window.devicePixelRatio || 1); if (w * hh * d * d > BUDGET) d = Math.sqrt(BUDGET / Math.max(1, w * hh));
      if (w !== W || hh !== H || d !== DPR) { W = w; H = hh; DPR = d; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); }
    }
    return cx;
  }
  function add(p) { if (RM) return p; if (P.length > CAP) P.splice(0, P.length - CAP); p.t = 0; P.push(p); if (!running) { running = true; if (cv) cv.classList.remove("idle"); last = performance.now(); requestAnimationFrame(loop); } return p; }
  /* capa "detrás de las cartas": el humo se dibuja en un lienzo aparte, se le borran los rectángulos de las cartas
     (unos pocos clearRect, baratísimo) y se pega una vez debajo de los demás efectos */
  let bcv = null, bcx = null;
  function loop(now) {
    const raw = now - last, dt = Math.max(0, Math.min(0.05, raw / 1000)); last = Math.max(last, now);
    if (QMODE === "auto" && !LITE && P.length >= 2 && raw > 0 && raw < 400) {        // v61: ¿el equipo no da abasto con los efectos?
      if (raw > 30) slowN++; else fastN++;
      if (slowN + fastN >= 90) { if (slowN > 40) { LITE = true; applyQ(); try { localStorage.setItem("mitos-fx-slow", "1"); } catch (e) { } } slowN = fastN = 0; }
    }
    ensure(); cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.clearRect(0, 0, W, H);
    let anyBack = false;
    for (const p of P) if (p.back) { anyBack = true; break; }
    if (!anyBack && bcv) bcv._bb = null;         // la próxima vez se limpia entero
    if (anyBack) {
      if (!bcv) { bcv = document.createElement("canvas"); bcx = bcv.getContext("2d"); }
      if (bcv.width !== cv.width || bcv.height !== cv.height) { bcv.width = cv.width; bcv.height = cv.height; }
      const main = cx, holes = new Set(); cx = bcx;
      cx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const bb = bcv._bb; if (bb) cx.clearRect(bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1]); else cx.clearRect(0, 0, W, H);
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i]; if (!p.back) continue; p.t += dt;
        if (p.t >= p.life) { P.splice(i, 1); continue; }
        holes.add(p.back);
        cx.save(); try { p.draw(dt, Math.min(1, Math.max(0, p.t / p.life))); } catch (e) { P.splice(i, 1); } cx.restore();
      }
      // solo se copia la zona del humo (alrededor de las cartas), no el lienzo entero
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const L of holes) for (const q of L) { cx.clearRect(q.x + 2, q.y + 2, q.w - 4, q.h - 4); }
      for (const L of holes) { const q = L[L.length - 1]; x0 = Math.min(x0, q.x - 190); y0 = Math.min(y0, q.y - 170); x1 = Math.max(x1, q.x + q.w + 190); y1 = Math.max(y1, q.y + q.h + 90); }
      x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1); bcv._bb = [x0, y0, x1, y1];
      cx = main;
      if (x1 > x0 && y1 > y0) { cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); const sx = Math.floor(x0 * DPR), sy = Math.floor(y0 * DPR), sw = Math.ceil((x1 - x0) * DPR), sh = Math.ceil((y1 - y0) * DPR); cx.drawImage(bcv, sx, sy, sw, sh, sx, sy, sw, sh); cx.restore(); }
    }
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; if (p.back) continue; p.t += dt;
      if (p.t >= p.life) { P.splice(i, 1); continue; }
      cx.save(); try { p.draw(dt, Math.min(1, Math.max(0, p.t / p.life))); } catch (e) { P.splice(i, 1); } cx.restore();
    }
    if (P.length) requestAnimationFrame(loop); else { running = false; cx.clearRect(0, 0, W, H); cv.classList.add("idle"); }      // sin efectos: el lienzo se oculta y no cuesta nada
  }
  /* brillos pre-dibujados (un canvas chico por color): drawImage es mucho más barato que el difuminado o un gradiente por cuadro */
  const SPR = {};
  function glowSprite(col) {
    if (SPR[col]) return SPR[col];
    const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "#fff"); g.addColorStop(.18, col); g.addColorStop(.5, col + "55"); g.addColorStop(1, col + "00");
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (SPR[col] = c);
  }
  function smokeSprite(rgb) {
    const k = "s" + rgb; if (SPR[k]) return SPR[k];
    const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${rgb},.5)`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (SPR[k] = c);
  }
  const blit = (img, x, y, r) => cx.drawImage(img, x - r, y - r, r * 2, r * 2);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const ease = k => 1 - Math.pow(1 - k, 3);

  /* ---------- paletas por arquetipo / rol ---------- */
  const PAL = {
    dragon: ["#ffd27a", "#ff7a1a", "#ff3b1a"], fuego: ["#ffd27a", "#ff7a1a", "#ff3b1a"],
    hielo: ["#ffffff", "#9fe8ff", "#3fa9ff"], relampago: ["#ffffff", "#fff59a", "#7ec8ff"],
    sombra: ["#f0d0ff", "#b45cff", "#5a1aa8"], estelar: ["#ffffff", "#ffc2f2", "#8a7dff"],
    mecha: ["#e8fffb", "#4ff0d0", "#1aa0a0"], academia: ["#fff6d0", "#ffd24a", "#d08a1a"],
    dano: ["#fff2c8", "#ffb347", "#ff4d3a"], tanque: ["#ffffff", "#b8d4ff", "#5b8cff"], soporte: ["#f0fff4", "#7dffb0", "#22c06a"],
    oro: ["#fff8d6", "#ffd24a", "#c98a16"], sangre: ["#ffd0d0", "#ff4d5e", "#a3122a"],
  };
  function pal(k) { return PAL[k] || PAL.dano; }

  /* ---------- primitivas ---------- */
  // chispa con estela (línea en la dirección de su velocidad)
  function sparks(x, y, o = {}) {
    const c = pal(o.pal), n = o.n || 26, sp = o.speed || 520, g = o.gravity == null ? 900 : o.gravity;
    const a0 = o.angle == null ? 0 : o.angle, spread = o.spread == null ? Math.PI * 2 : o.spread;
    for (let i = 0; i < n; i++) {
      const a = a0 + (Math.random() - .5) * spread, v = sp * rnd(.35, 1), col = c[(Math.random() * c.length) | 0];
      const p = { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(.35, .8) * (o.life || 1), w: rnd(1.2, 2.6) * (o.size || 1) };
      p.draw = (dt, k) => {
        p.vy += g * dt; p.vx *= 1 - 2.2 * dt; p.vy *= 1 - 2.2 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        cx.globalCompositeOperation = "lighter"; cx.globalAlpha = 1 - k; cx.strokeStyle = col; cx.lineWidth = p.w * (1 - k * .6); cx.lineCap = "round";
        cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x - p.vx * .045, p.y - p.vy * .045); cx.stroke();
      };
      add(p);
    }
  }
  // destello de luz redondo
  function flare(x, y, o = {}) {
    const c = pal(o.pal), r = o.r || 90;
    add({ life: o.life || .38, draw(dt, k) {
      const rr = r * (.6 + ease(k) * .7);
      cx.globalCompositeOperation = "lighter"; cx.globalAlpha = (1 - k) * (o.a || 1); blit(glowSprite(c[1]), x, y, rr); cx.globalAlpha *= .7; blit(glowSprite(c[0]), x, y, rr * .5);
    } });
  }
  // onda de choque
  function ring(x, y, o = {}) {
    const c = pal(o.pal), r = o.r || 110, w = o.w || 10, sq = o.squash || 1;
    add({ life: o.life || .5, delay: 0, draw(dt, k) {
      const rr = 6 + ease(k) * r;
      cx.globalCompositeOperation = "lighter"; cx.globalAlpha = (1 - k) * .9; cx.strokeStyle = c[1]; cx.lineWidth = w * (1 - k) + 1;
      cx.beginPath(); cx.ellipse(x, y, rr, rr * sq, 0, 0, 7); cx.stroke();
      cx.globalAlpha = (1 - k) * .6; cx.strokeStyle = c[0]; cx.lineWidth = Math.max(1, w * .35 * (1 - k));
      cx.beginPath(); cx.ellipse(x, y, rr * .96, rr * .96 * sq, 0, 0, 7); cx.stroke();
    } });
  }
  // tajo: media luna brillante que barre y se desvanece
  function slash(x, y, o = {}) {
    const c = pal(o.pal), len = o.len || 130, ang = o.angle == null ? -0.6 : o.angle, th = o.thick || 16;
    add({ life: o.life || .32, draw(dt, k) {
      const sweep = Math.min(1, k * 2.4), a1 = -1.15, a2 = a1 + 2.3 * sweep, R = len * .62;
      cx.translate(x, y); cx.rotate(ang); cx.globalCompositeOperation = "lighter"; cx.globalAlpha = k < .4 ? 1 : 1 - (k - .4) / .6;
      const g = cx.createLinearGradient(-R, 0, R, 0); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(.5, c[0]); g.addColorStop(1, c[1]);
      cx.fillStyle = g;
      cx.beginPath(); cx.arc(0, 0, R, a1, a2); cx.arc(th * .9, 0, Math.max(1, R - th), a2, a1, true); cx.closePath(); cx.fill();
      cx.globalAlpha *= .35; cx.beginPath(); cx.arc(0, 0, R + th * .5, a1, a2); cx.arc(th * 1.4, 0, Math.max(1, R - th * 1.6), a2, a1, true); cx.closePath(); cx.fill();
    } });
  }
  // brasas que suben titilando
  function embers(x, y, o = {}) {
    const c = pal(o.pal), n = o.n || 16, wdt = o.w || 60, hgt = o.h || 20;
    for (let i = 0; i < n; i++) {
      const p = { x: x + rnd(-wdt / 2, wdt / 2), y: y + rnd(-hgt / 2, hgt / 2), vx: rnd(-30, 30), vy: rnd(-140, -50) * (o.up || 1), life: rnd(.7, 1.5), r: rnd(1.2, 3), ph: rnd(0, 6), col: c[(Math.random() * 2) | 0] };
      p.draw = (dt, k) => {
        p.x += (p.vx + Math.sin(p.t * 9 + p.ph) * 20) * dt; p.y += p.vy * dt;
        const a = (1 - k) * (.6 + .4 * Math.sin(p.t * 22 + p.ph));
        cx.globalCompositeOperation = "lighter"; cx.globalAlpha = Math.max(0, a); blit(glowSprite(p.col), p.x, p.y, p.r * 3.2);
      };
      add(p);
    }
  }
  // humo suave
  function smoke(x, y, o = {}) {
    const n = o.n || 8;
    if (puffs(x, y, { tex: /^(70,20|60,50)/.test(o.color || "") ? "dark" : "smoke", n, w: 30, up: 1.4, size: (o.size || 1) * .8, alpha: .6 })) return;
    for (let i = 0; i < n; i++) {
      const p = { x: x + rnd(-20, 20), y: y + rnd(-10, 10), vx: rnd(-40, 40), vy: rnd(-60, -15), r: rnd(14, 26) * (o.size || 1), life: rnd(.8, 1.4), col: o.color || "60,50,70" };
      p.draw = (dt, k) => {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt; const rr = p.r * (1 + k * 1.6);
        cx.globalAlpha = .9 * (1 - k); blit(smokeSprite(p.col), p.x, p.y, rr);
      };
      add(p);
    }
  }
  // escombros (piedra del castillo)
  function debris(x, y, o = {}) {
    const n = o.n || 14;
    for (let i = 0; i < n; i++) {
      const a = rnd(-Math.PI * .9, -Math.PI * .1), v = rnd(140, 300), s = rnd(2, 4.5);
      const p = { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: rnd(0, 6), vr: rnd(-12, 12), s, life: rnd(.7, 1.1), col: ["#5a4a3a", "#7a6450", "#3a2f28", "#9a8468"][i % 4] };
      p.draw = (dt, k) => {
        p.vy += 1300 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        cx.globalAlpha = k > .7 ? (1 - k) / .3 : 1; cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.col;
        cx.beginPath(); cx.moveTo(-p.s, -p.s * .6); cx.lineTo(p.s, -p.s * .8); cx.lineTo(p.s * .7, p.s * .7); cx.lineTo(-p.s * .8, p.s * .5); cx.closePath(); cx.fill();
      };
      add(p);
    }
  }
  // la carta se quiebra en triángulos con su propia imagen, que arden y caen
  function shatter(rect, img, o = {}) {
    const c = pal(o.pal), cols = 3, rows = 4, cw = rect.w / cols, ch = rect.h / rows;
    const ok = img && img.complete && img.naturalWidth > 0;
    // recorte "cover" de la imagen dentro de la carta
    let sx = 0, sy = 0, sw = 1, sh = 1;
    if (ok) { const ir = img.naturalWidth / img.naturalHeight, cr = rect.w / rect.h; if (ir > cr) { sh = img.naturalHeight; sw = sh * cr; sx = (img.naturalWidth - sw) / 2; } else { sw = img.naturalWidth; sh = sw / cr; sy = (img.naturalHeight - sh) * .3; } }
    const ccx = rect.x + rect.w / 2, ccy = rect.y + rect.h / 2;
    // la imagen se copia una vez al tamaño de la carta: cada trozo dibuja algo chico, no la imagen original entera
    const pic = document.createElement("canvas"); pic.width = Math.max(1, Math.round(rect.w)); pic.height = Math.max(1, Math.round(rect.h)); const px = pic.getContext("2d");
    if (ok) { try { px.drawImage(img, sx, sy, sw, sh, 0, 0, pic.width, pic.height); } catch (e) { } }
    else { const g = px.createLinearGradient(0, 0, 0, rect.h); g.addColorStop(0, "#3a3150"); g.addColorStop(1, "#14101f"); px.fillStyle = g; px.fillRect(0, 0, rect.w, rect.h); }
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) for (let t = 0; t < 2; t++) {
      const x0 = q * cw, y0 = r * ch, j = () => rnd(-cw * .18, cw * .18);
      const pts = t ? [[x0, y0], [x0 + cw, y0], [x0 + cw + j(), y0 + ch]] : [[x0, y0], [x0 + cw + j(), y0 + ch], [x0, y0 + ch]];
      const mx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, my = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
      const ax = rect.x + mx - ccx, ay = rect.y + my - ccy, d = Math.hypot(ax, ay) || 1, f = rnd(60, 170) * (o.force || 1);
      const p = { ox: rect.x, oy: rect.y, dx: 0, dy: 0, vx: ax / d * f + rnd(-25, 25), vy: ay / d * f - rnd(40, 130), rot: 0, vr: rnd(-5, 5), mx, my, pts, life: rnd(.7, 1) };
      p.draw = (dt, k) => {
        p.vy += 980 * dt; p.dx += p.vx * dt; p.dy += p.vy * dt; p.rot += p.vr * dt;
        cx.globalAlpha = k > .55 ? Math.max(0, 1 - (k - .55) / .45) : 1;
        cx.translate(p.ox + p.mx + p.dx, p.oy + p.my + p.dy); cx.rotate(p.rot); cx.translate(-p.mx, -p.my);
        cx.beginPath(); cx.moveTo(p.pts[0][0], p.pts[0][1]); cx.lineTo(p.pts[1][0], p.pts[1][1]); cx.lineTo(p.pts[2][0], p.pts[2][1]); cx.closePath();
        cx.save(); cx.clip();
        const bx = Math.max(0, Math.min(...p.pts.map(q => q[0])) - 2), by = Math.max(0, Math.min(...p.pts.map(q => q[1])) - 2);
        const bw = Math.min(cw * 1.5 + 4, pic.width - bx), bh = Math.min(ch + 4, pic.height - by);
        if (bw > 0 && bh > 0) cx.drawImage(pic, bx, by, bw, bh, bx, by, bw, bh);
        cx.fillStyle = `rgba(20,8,4,${Math.min(.6, k * .9)})`; cx.fillRect(0, 0, rect.w, rect.h);         // se carboniza
        cx.restore();
        cx.globalCompositeOperation = "lighter"; cx.strokeStyle = c[1]; cx.lineWidth = 1.6; cx.globalAlpha = (1 - k); cx.stroke();
      };
      add(p);
    }
  }
  // círculo rúnico de invocación (en perspectiva, gira y se apaga)
  function runeCircle(x, y, o = {}) {
    const c = pal(o.pal), R = o.r || 70, sq = o.squash || .42;
    add({ life: o.life || 1.3, draw(dt, k) {
      const sc = k < .2 ? ease(k / .2) : 1, a = k < .7 ? 1 : 1 - (k - .7) / .3, rot = k * 2.2;
      cx.translate(x, y); cx.scale(1, sq); cx.globalCompositeOperation = "lighter"; cx.globalAlpha = a;
      cx.strokeStyle = c[1]; cx.lineWidth = 2.4; cx.beginPath(); cx.arc(0, 0, R * sc, 0, 7); cx.stroke();
      cx.lineWidth = 1.2; cx.beginPath(); cx.arc(0, 0, R * .78 * sc, 0, 7); cx.stroke();
      cx.rotate(rot); cx.strokeStyle = c[0]; cx.lineWidth = 1.6;
      for (let i = 0; i < 12; i++) {           // runas: trazos cortos entre los dos anillos
        const an = i / 12 * Math.PI * 2, r1 = R * .82 * sc, r2 = R * .96 * sc;
        cx.beginPath(); cx.moveTo(Math.cos(an) * r1, Math.sin(an) * r1); cx.lineTo(Math.cos(an + .12) * r2, Math.sin(an + .12) * r2);
        cx.lineTo(Math.cos(an + .2) * r1, Math.sin(an + .2) * r1); cx.stroke();
      }
      cx.rotate(-rot * 2); cx.globalAlpha = a * .8; cx.beginPath();             // estrella interior
      for (let i = 0; i <= 6; i++) { const an = i * (Math.PI * 4 / 6) + Math.PI / 2, rr = R * .74 * sc; i ? cx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr) : cx.moveTo(Math.cos(an) * rr, Math.sin(an) * rr); }
      cx.stroke();
    } });
  }
  // columna de luz que baja/sube
  function pillar(x, y, o = {}) {
    const c = pal(o.pal), w = o.w || 70, hgt = o.h || 260;
    add({ life: o.life || .75, draw(dt, k) {
      const a = k < .25 ? k / .25 : 1 - (k - .25) / .75, ww = w * (1 - k * .55);
      const g = cx.createLinearGradient(x - ww / 2, 0, x + ww / 2, 0);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(.5, c[0]); g.addColorStop(1, "rgba(0,0,0,0)");
      const gv = cx.createLinearGradient(0, y - hgt, 0, y);
      gv.addColorStop(0, "rgba(255,255,255,0)"); gv.addColorStop(1, "rgba(255,255,255,1)");
      cx.globalCompositeOperation = "lighter"; cx.globalAlpha = a * .85; cx.fillStyle = g; cx.fillRect(x - ww / 2, y - hgt, ww, hgt);
      cx.globalAlpha = a * .35; cx.fillStyle = c[1]; cx.fillRect(x - ww * .08, y - hgt, ww * .16, hgt);
    } });
  }
  // rayos de luz que giran (legendarias)
  function godRays(x, y, o = {}) {
    const c = pal(o.pal), R = o.r || 180, n = o.n || 10, sz = Math.ceil(R * 2);
    const off = document.createElement("canvas"); off.width = off.height = sz; const ox = off.getContext("2d");      // se dibuja una vez y luego solo se gira
    ox.translate(R, R); ox.globalCompositeOperation = "lighter";
    for (let i = 0; i < n; i++) {
      const an = i / n * Math.PI * 2, g = ox.createLinearGradient(0, 0, Math.cos(an) * R, Math.sin(an) * R);
      g.addColorStop(0, c[0]); g.addColorStop(1, "rgba(0,0,0,0)"); ox.fillStyle = g; ox.beginPath(); ox.moveTo(0, 0);
      ox.lineTo(Math.cos(an - .07) * R, Math.sin(an - .07) * R); ox.lineTo(Math.cos(an + .07) * R, Math.sin(an + .07) * R); ox.closePath(); ox.fill();
    }
    add({ life: o.life || 1.2, draw(dt, k) {
      const a = k < .2 ? k / .2 : 1 - (k - .2) / .8;
      cx.translate(x, y); cx.rotate(k * .8); cx.globalCompositeOperation = "lighter"; cx.globalAlpha = a * .45; cx.drawImage(off, -R, -R);
    } });
  }
  // rayo zigzag (relámpago)
  function bolt(x1, y1, x2, y2, o = {}) {
    const c = pal(o.pal || "relampago");
    const pts = [[x1, y1]], n = 9;
    for (let i = 1; i < n; i++) { const k = i / n; pts.push([x1 + (x2 - x1) * k + rnd(-22, 22), y1 + (y2 - y1) * k + rnd(-10, 10)]); }
    pts.push([x2, y2]);
    add({ life: o.life || .35, draw(dt, k) {
      cx.globalCompositeOperation = "lighter"; cx.globalAlpha = k < .15 ? 1 : (Math.random() < .3 ? .3 : 1) * (1 - k);
      cx.lineJoin = "round";
      for (const [lw, col] of [[7, c[2]], [3, c[1]], [1.4, c[0]]]) { cx.lineWidth = lw; cx.strokeStyle = col; cx.beginPath(); pts.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.stroke(); }
    } });
  }
  // estela que sigue a un elemento mientras se mueve
  function trail(el, o = {}) {
    if (RM || !el) return () => { };
    if (o.from && o.to) {          // camino conocido: se interpola, sin medir la carta en cada cuadro
      const c = pal(o.pal), t0 = performance.now(), dur = o.dur || 200, w = o.w || 40, hh = o.h || 56;
      let on = true, lastT = t0, acc = 0;
      const tick = now => {
        if (!on) return;
        const k = Math.min(1, (now - t0) / dur), e = k * k, x = o.from.x + (o.to.x - o.from.x) * e, y = o.from.y + (o.to.y - o.from.y) * e;
        acc += Math.min(.05, (now - lastT) / 1000) * 180; lastT = now;          // 180 chispas por segundo, a 60 o a 120 Hz
        const nSp = acc | 0; acc -= nSp;
        for (let i = 0; i < nSp; i++) {
          const col = c[(Math.random() * 3) | 0], p = { x: x + rnd(-w * .3, w * .3), y: y + rnd(-hh * .3, hh * .3), r: rnd(2, 4.5), life: rnd(.25, .45) };
          p.draw = (dt, kk) => { cx.globalCompositeOperation = "lighter"; cx.globalAlpha = 1 - kk; blit(glowSprite(col), p.x, p.y, p.r * 3 * (1 - kk * .5)); };
          add(p);
        }
        if (k < 1) requestAnimationFrame(tick);
      };
      ensure(); requestAnimationFrame(tick);
      return () => { on = false; };
    }
    const c = pal(o.pal), base = host.getBoundingClientRect();
    let on = true, lx = null, ly = null;
    const tick = () => {
      if (!on) return;
      const r = el.getBoundingClientRect(), x = r.left - base.left + r.width / 2, y = r.top - base.top + r.height / 2;
      if (lx != null && Math.hypot(x - lx, y - ly) > 4) {
        for (let i = 0; i < 3; i++) {
          const col = c[(Math.random() * 3) | 0], p = { x: x + rnd(-r.width * .3, r.width * .3), y: y + rnd(-r.height * .3, r.height * .3), r: rnd(2, 4.5), life: rnd(.25, .45) };
          p.draw = (dt, k) => { cx.globalCompositeOperation = "lighter"; cx.globalAlpha = 1 - k; blit(glowSprite(col), p.x, p.y, p.r * 3 * (1 - k * .5)); };
          add(p);
        }
      }
      lx = x; ly = y; requestAnimationFrame(tick);
    };
    ensure(); requestAnimationFrame(tick);
    return () => { on = false; };
  }

  // energía que se junta en un punto (espiral hacia adentro), antes de una invocación
  function converge(x, y, o = {}) {
    const c = pal(o.pal), n = o.n || 24, R = o.r || 120, dur = o.dur || .35;
    for (let i = 0; i < n; i++) {
      const a0 = rnd(0, Math.PI * 2), r0 = R * rnd(.7, 1.15), spin = rnd(1.2, 2.2) * (Math.random() < .5 ? -1 : 1), col = c[(Math.random() * 2) | 0], sz = rnd(2, 4.2), d = dur * rnd(.75, 1);
      add({ life: d, draw(dt, k) {
        const e = k * k, rr = r0 * (1 - e), an = a0 + spin * e, px = x + Math.cos(an) * rr, py = y + Math.sin(an) * rr * .6;
        const tx = x + Math.cos(an - .18) * (rr + 14), ty = y + Math.sin(an - .18) * (rr + 14) * .6;
        cx.globalCompositeOperation = "lighter"; cx.globalAlpha = Math.min(1, k * 3) * .9; cx.strokeStyle = col; cx.lineWidth = sz * .55; cx.lineCap = "round";
        cx.beginPath(); cx.moveTo(tx, ty); cx.lineTo(px, py); cx.stroke(); blit(glowSprite(col), px, py, sz * 2.6);
      } });
    }
  }
  // polvo que sale hacia los lados al aterrizar
  function dust(x, y, o = {}) {
    const n = o.n || 8, w = o.w || 60;
    if (ok("burstDust")) {        // polvo real: dos estallidos aplastados hacia los lados + bocanadas
      const sz = w * 1.25 * (o.size || 1);
      burst(x - w * .3, y + 4, { size: sz, flat: .55, flip: true, life: 1.1, alpha: .9, behind: o.behind });
      burst(x + w * .3, y + 4, { size: sz, flat: .55, life: 1.1, alpha: .9, behind: o.behind });
      puffs(x, y, { tex: "dust", n: Math.min(6, Math.max(4, n)), w, side: true, flat: .7, size: (o.size || 1) * w / 70 * 1.15, alpha: .7, behind: o.behind });
      return;
    }
    for (let i = 0; i < n; i++) {
      const dir = i % 2 ? 1 : -1, p = { x: x + dir * rnd(0, w * .3), y: y + rnd(-4, 4), vx: dir * rnd(60, 190), vy: rnd(-40, -10), r: rnd(10, 18) * (o.size || 1), life: rnd(.6, 1) };
      p.draw = (dt, k) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 3 * dt; cx.globalAlpha = .8 * (1 - k); blit(smokeSprite("150,135,120"), p.x, p.y, p.r * (1 + k * 1.4)); };
      add(p);
    }
  }

  // la moneda del oro, dibujada una vez a 64 px (el SVG no se re-dibuja en cada cuadro)
  const COINS = {};
  function coinSprite(src) {
    if (COINS[src]) return COINS[src];
    const o = { c: document.createElement("canvas"), ok: false }; o.c.width = o.c.height = 64; COINS[src] = o;
    const im = new Image(); im.onload = () => { try { o.c.getContext("2d").drawImage(im, 0, 0, 64, 64); o.ok = true; } catch (e) { } }; im.src = src;
    return o;
  }
  /* ---------- humo real (Unity Labs, CC0: simulaciones de Houdini) ---------- */
  const TEX = {}, TEX_SRC = { dust: "art/fx_dust.webp", smoke: "art/fx_smoke.webp", dark: "art/fx_smoke_dark.webp",
    burstDust: "art/fx_burst_dust.webp", burstSmoke: "art/fx_burst_smoke.webp", column: "art/fx_column.webp",
    flame: "art/fx_flame.webp", fireball: "art/fx_fireball.webp", cut: "art/fx_cut.webp" };     // fuego: Unity Labs (CC0) · tajo: Kenney Particle Pack (CC0)
  let warmC = null;
  function preload() {
    for (const [k, src] of Object.entries(TEX_SRC)) if (!TEX[k]) {
      const im = new Image(); im.decoding = "async"; im.src = src; TEX[k] = im;
      const warm = () => { try { warmC = warmC || document.createElement("canvas"); warmC.width = warmC.height = 2; warmC.getContext("2d").drawImage(im, 0, 0, 2, 2); } catch (e) { } };   // se decodifica antes de usarla (sin tirón la primera vez)
      if (im.decode) im.decode().then(warm).catch(() => { }); else im.onload = warm;
    }
    setTimeout(() => { try { baseNoise(104, 148); coinSprite("art/coinm_0.svg"); } catch (e) { } }, 300);      // el ruido del fuego también se prepara antes
  }
  const ok = k => TEX[k] && TEX[k].complete && TEX[k].naturalWidth > 0;
  // bocanadas: trozos de nube real que crecen, giran y se desvanecen
  /* "detrás de la carta": se recorta el rectángulo de la carta del humo, así la carta queda encima */
  function clipBehind(r, px, py, pr) {           // r: un rectángulo o una lista (todas las cartas de la mesa): el humo queda detrás de todas
    if (!r) return;
    const L = Array.isArray(r) ? r : [r];
    for (const q of L) {             // un recorte por carta (se intersectan): funciona aunque las cartas se encimen
      if (pr != null && (px + pr < q.x || px - pr > q.x + q.w || py + pr < q.y || py - pr > q.y + q.h)) continue;     // esta bocanada no toca esa carta
      const rr = Math.min(10, q.w * .08);
      cx.beginPath(); cx.rect(-10, -10, W + 20, H + 20);
      if (cx.roundRect) cx.roundRect(q.x + 1, q.y + 1, q.w - 2, q.h - 2, rr); else cx.rect(q.x + 1, q.y + 1, q.w - 2, q.h - 2);
      cx.clip("evenodd");
    }
  }
  function puffs(x, y, o = {}) {
    const key = o.tex || "dust"; if (!ok(key)) return false;
    const im = TEX[key], n = o.n || 8, T = 96, w = o.w || 40;
    for (let i = 0; i < n; i++) {
      const dir = o.side ? (i % 2 ? 1 : -1) : rnd(-1, 1), tile = (Math.random() * 8) | 0;
      const p = { x: x + dir * rnd(0, w * .35), y: y + rnd(-6, 6), vx: dir * rnd(40, 170) * (o.speed || 1), vy: -rnd(10, 60) * (o.up || 1), rot: rnd(0, 6.28), vr: rnd(-1.2, 1.2),
        s0: rnd(.35, .6) * (o.size || 1), life: rnd(.7, 1.2) * (o.life || 1), a: o.alpha || .85 };
      p.draw = (dt, k) => {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 2.4 * dt; p.vy *= 1 - 1.5 * dt; p.rot += p.vr * dt;
        const sc = p.s0 * (1 + k * 1.3), A = (k < .15 ? k / .15 : 1 - (k - .15) / .85) * p.a;
        cx.globalAlpha = Math.max(0, A); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.scale(sc, sc * (o.flat || 1));
        cx.drawImage(im, tile * T, 0, T, T, -T / 2, -T / 2, T, T);
      };
      if (o.behind) p.back = Array.isArray(o.behind) ? o.behind : [o.behind];
      add(p);
    }
    return true;
  }
  // estallido de humo animado (25 cuadros de la explosión sin fuego)
  function burst(x, y, o = {}) {
    const key = o.tex === "smoke" ? "burstSmoke" : "burstDust"; if (!ok(key)) return false;
    const im = TEX[key], T = 128, size = o.size || 120, flip = o.flip ? -1 : 1, rot = o.rot || 0, sy = o.flat || 1;
    add({ life: o.life || 1.1, draw(dt, k) {
      // la animación original tiene 25 cuadros: se mezcla cada cuadro con el siguiente para que se vea fluida
      const ff = Math.min(24, k * 24.99), f0 = ff | 0, f1 = Math.min(24, f0 + 1), t = ff - f0, A = (k > .55 ? 1 - (k - .55) / .45 : 1) * (o.alpha || 1);
      cx.translate(x, y); cx.rotate(rot); cx.scale(flip * size / T, size / T * sy);
      cx.globalAlpha = A * (1 - t); cx.drawImage(im, (f0 % 5) * T, ((f0 / 5) | 0) * T, T, T, -T / 2, -T * .62, T, T);
      if (t > .02 && f1 !== f0) { cx.globalAlpha = A * t; cx.drawImage(im, (f1 % 5) * T, ((f1 / 5) | 0) * T, T, T, -T / 2, -T * .62, T, T); }
    }, back: o.behind ? (Array.isArray(o.behind) ? o.behind : [o.behind]) : null });
    return true;
  }
  // fogonazo de fuego real (FireBall01, 25 cuadros sobre negro: se suma con "lighter")
  function fireball(x, y, o = {}) {
    if (!ok("fireball")) return false;
    const im = TEX.fireball, T = 96, size = o.size || 120;
    add({ life: o.life || .7, draw(dt, k) {
      const ff = Math.min(24, k * 24.99), f0 = ff | 0, f1 = Math.min(24, f0 + 1), t = ff - f0, A = o.alpha || .9;
      cx.globalCompositeOperation = "lighter"; cx.translate(x, y);
      cx.globalAlpha = A * (1 - t); cx.drawImage(im, (f0 % 5) * T, ((f0 / 5) | 0) * T, T, T, -size / 2, -size / 2, size, size);
      if (t > .02 && f1 !== f0) { cx.globalAlpha = A * t; cx.drawImage(im, (f1 % 5) * T, ((f1 / 5) | 0) * T, T, T, -size / 2, -size / 2, size, size); }
    } });
    return true;
  }
  // una llamita real (Flame02, 24 cuadros en bucle) apoyada en (x,y)
  function flameAt(x, y, h, A, t) {
    const im = TEX.flame, TW = 56, TH = 96, w = h * TW / TH, ff = t * 30, f0 = (ff | 0) % 24, f1 = (f0 + 1) % 24, q = ff - (ff | 0);
    cx.globalAlpha = A * (1 - q); cx.drawImage(im, (f0 % 8) * TW, ((f0 / 8) | 0) * TH, TW, TH, x - w / 2, y - h * .92, w, h);
    cx.globalAlpha = A * q; cx.drawImage(im, (f1 % 8) * TW, ((f1 / 8) | 0) * TH, TW, TH, x - w / 2, y - h * .92, w, h);
  }
  // columna de humo que sube (una carta que muere)
  function column(x, y, o = {}) {
    if (!ok("column")) return false;
    const im = TEX.column, w = o.w || 70, hh = o.h || 140, t0 = rnd(0, 32);
    add({ life: o.life || 1.4, draw(dt, k) {
      const ff = t0 + k * 40, f0 = (ff | 0) % 32, f1 = (f0 + 1) % 32, t = ff - (ff | 0), A = Math.max(0, (k < .2 ? k / .2 : 1 - (k - .2) / .8) * (o.alpha || .75));
      const yy = y - hh - k * 30;
      cx.globalAlpha = A * (1 - t); cx.drawImage(im, (f0 % 16) * 64, ((f0 / 16) | 0) * 128, 64, 128, x - w / 2, yy, w, hh);
      cx.globalAlpha = A * t; cx.drawImage(im, (f1 % 16) * 64, ((f1 / 16) | 0) * 128, 64, 128, x - w / 2, yy, w, hh);
    } });
    return true;
  }

  /* ---------- la carta como imagen (para quemarla o cortarla) ---------- */
  function cardSnap(rect, img) {
    const w = 104, hh = 148, sc = w / rect.w;      // tamaño fijo: el ruido del fuego se reutiliza
    const c = document.createElement("canvas"); c.width = w; c.height = hh; const x = c.getContext("2d");
    const rr = Math.min(10 * sc, w * .08);
    x.beginPath(); if (x.roundRect) x.roundRect(0, 0, w, hh, rr); else x.rect(0, 0, w, hh); x.closePath();
    x.fillStyle = "#1a1426"; x.fill(); x.save(); x.clip();
    const ok2 = img && img.complete && img.naturalWidth > 0;
    if (ok2) {
      const ir = img.naturalWidth / img.naturalHeight, cr = w / hh; let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
      if (ir > cr) { sw = sh * cr; sx = (img.naturalWidth - sw) / 2; } else { sh = sw / cr; sy = (img.naturalHeight - sh) * .3; }
      try { x.drawImage(img, sx, sy, sw, sh, 0, 0, w, hh); } catch (e) { }
    } else { const g = x.createLinearGradient(0, 0, 0, hh); g.addColorStop(0, "#3a3150"); g.addColorStop(1, "#14101f"); x.fillStyle = g; x.fillRect(0, 0, w, hh); }
    const g2 = x.createLinearGradient(0, hh * .55, 0, hh); g2.addColorStop(0, "#0000"); g2.addColorStop(1, "#000a"); x.fillStyle = g2; x.fillRect(0, 0, w, hh);
    x.restore(); x.lineWidth = 2 * sc; x.strokeStyle = "#c9a55a"; x.stroke();
    return c;
  }
  // ruido suave (value noise en 3 octavas) para que el fuego avance de forma irregular, como papel quemándose
  const NOISE = new Map();
  function baseNoise(w, hh) {
    const key = w + "x" + hh; if (NOISE.has(key)) return NOISE.get(key);
    const out = new Float32Array(w * hh), R = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
    const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = R(xi, yi), b = R(xi + 1, yi), c = R(xi, yi + 1), d = R(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
    for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) { const x = i / w, y = j / hh; out[j * w + i] = vn(x * 4 + 3, y * 4 + 7) * .55 + vn(x * 9 + 11, y * 9 + 5) * .3 + vn(x * 21 + 1, y * 21 + 13) * .15; }
    NOISE.set(key, out); if (NOISE.size > 6) NOISE.delete(NOISE.keys().next().value);
    return out;
  }
  function noiseField(w, hh, seedX, seedY) {
    const B = baseNoise(w, hh), out = new Float32Array(w * hh); let mn = 9, mx = -9;
    for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) { const k = j * w + i, n = B[k] * .45 + Math.hypot(i / w - seedX, j / hh - seedY) * .9 * .55; out[k] = n; if (n < mn) mn = n; if (n > mx) mx = n; }
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - mn) / (mx - mn);
    return out;
  }
  function noiseFieldOld(w, hh, seedX, seedY) {
    const out = new Float32Array(w * hh), R = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7 + seedX * 13.3) * 43758.5453; return n - Math.floor(n); };
    const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = R(xi, yi), b = R(xi + 1, yi), c = R(xi, yi + 1), d = R(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
    const ox = seedX * w, oy = seedY * hh;
    let mn = 9, mx = -9;
    for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
      const x = i / w, y = j / hh;
      let n = vn(x * 4 + 3, y * 4 + 7) * .55 + vn(x * 9 + 11, y * 9 + 5) * .3 + vn(x * 21 + 1, y * 21 + 13) * .15;
      const d = Math.hypot(x - seedX, y - seedY) * .9;                 // empieza a quemarse desde un punto (una esquina o un borde)
      n = n * .45 + d * .55; out[j * w + i] = n; if (n < mn) mn = n; if (n > mx) mx = n;
    }
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - mn) / (mx - mn);
    return out;
  }
  /* la carta se quema: el fuego avanza desde un borde con un filo encendido, deja brasas y sube humo real */
  /* v61: quema "en vivo" sin máscaras ni repintado: sobre la carta real se pone una capa con un degradado
     (transparente → filo encendido → carbón) que solo se desplaza hacia arriba (transform), la carta se apaga con
     opacity al final, y en el lienzo van unas pocas llamas y brasas sobre el filo. Todo lo hace la GPU sin volver a
     dibujar la carta: antes la máscara que cambiaba en cada cuadro obligaba a redibujarla entera (bajones de fps en PC
     modestos y en celulares). */
  /* v63: quema nueva (el usuario: "el fuego de quemar la carta quedó muy feo": era un bloque café con borde recto).
     Un filo irregular que se come la carta (se ve la mesa detrás) con un borde de brasa encima. La forma se calcula
     una vez por quema en un lienzo chico; después la máscara y el borde solo se desplazan (nada se recalcula por cuadro). */
  function burnSheets(w, h) {
    const S = .5, cw = Math.max(24, Math.round(w * S)), ch = Math.max(30, Math.round(h * 3 * S)), hh = ch / 3;
    const amp = hh * .16, ph = [rnd(0, 6.28), rnd(0, 6.28), rnd(0, 6.28), rnd(0, 6.28)];
    const edge = new Float32Array(cw);          // alto del filo en cada columna (curvas grandes + mordiscos chicos)
    for (let x = 0; x < cw; x++) { const u = x / cw;
      edge[x] = hh * 1.5 + amp * (.55 * Math.sin(u * 6.3 + ph[0]) + .3 * Math.sin(u * 15.1 + ph[1]) + .15 * Math.sin(u * 33 + ph[2]) + .12 * Math.sin(u * 71 + ph[3])) + rnd(-.6, .6); }
    const m = document.createElement("canvas"), e = document.createElement("canvas"); m.width = e.width = cw; m.height = e.height = ch;
    const mx = m.getContext("2d"), ex = e.getContext("2d"), mI = mx.createImageData(cw, ch), eI = ex.createImageData(cw, ch), M = mI.data, E = eI.data;
    const GLOW = 3.2, CHAR = 11;          // px (en el lienzo chico) de brasa y de chamuscado por encima del filo
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const d = edge[x] - y, p = (y * cw + x) * 4;          // d > 0: lo que queda de carta
      if (d <= 0) continue;
      M[p + 3] = d < 1 ? 255 * d : 255;
      if (d < GLOW) { const q = d / GLOW;          // filo: blanco-amarillo → naranja → rojo oscuro
        E[p] = 255; E[p + 1] = 245 - q * 150; E[p + 2] = 170 - q * 165; E[p + 3] = 255; }
      else if (d < GLOW + CHAR) { const q = (d - GLOW) / CHAR;          // chamuscado que se aclara hacia arriba
        E[p] = 70 - q * 40; E[p + 1] = 22 - q * 10; E[p + 2] = 6; E[p + 3] = 235 * (1 - q) * (1 - q); }
    }
    mx.putImageData(mI, 0, 0); ex.putImageData(eI, 0, 0);
    return { mask: m.toDataURL(), edgeC: e, edge, cw, hh, amp };
  }
  function burnLive(el, o = {}) {
    const r = rel(el), life = o.life || .9, ms = life * 1000, W = el.offsetWidth || r.w, H = el.offsetHeight || r.h;
    const B = burnSheets(W, H), sc = W / B.cw, ampPx = B.amp * sc;
    const y0 = -0.5 * H + ampPx + 2, y1 = -1.5 * H - ampPx - 2;          // el filo parte bajo la carta y termina sobre ella
    const ov = document.createElement("div"); ov.className = "burnfx";
    const glow = B.edgeC; glow.className = "burn-edge"; glow.style.width = W + "px"; glow.style.height = 3 * H + "px"; ov.append(glow); el.append(ov);
    const mk = `url(${B.mask})`, rad0 = el.style.borderRadius, cf = el.querySelector(".cf");
    el.style.borderRadius = cf ? getComputedStyle(cf).borderRadius : "8px";          // la máscara recorta por el borde redondeado de la carta (que en la mesa es enorme: salía ovalada)
    el.style.webkitMaskImage = el.style.maskImage = mk;
    el.style.webkitMaskSize = el.style.maskSize = `${W}px ${3 * H}px`;
    el.style.webkitMaskRepeat = el.style.maskRepeat = "no-repeat";
    const ease = "cubic-bezier(.35,.1,.65,1)";
    try {
      el.animate([{ webkitMaskPosition: `0 ${y0}px`, maskPosition: `0 ${y0}px` }, { webkitMaskPosition: `0 ${y1}px`, maskPosition: `0 ${y1}px` }], { duration: ms, easing: ease, fill: "forwards" });
      glow.animate([{ transform: `translateY(${y0}px)` }, { transform: `translateY(${y1}px)` }], { duration: ms, easing: ease, fill: "forwards" });
    } catch (e) { }
    setTimeout(() => { el.style.visibility = "hidden"; ov.remove(); el.style.webkitMaskImage = el.style.maskImage = ""; el.style.borderRadius = rad0; }, ms + 60);
    // en pantalla: dónde va el filo en cada columna (misma curva que la animación, aprox.)
    const bez = k => { const u = 1 - k; return 3 * u * u * k * .1 + 3 * u * k * k * 1 + k * k * k; };
    const front = (k, fx) => { const i = Math.min(B.cw - 1, Math.max(0, (fx * B.cw) | 0)); return r.y + (y0 + (y1 - y0) * bez(k)) * (r.h / H) + B.edge[i] * sc * (r.h / H); };
    if (ok("flame")) {
      const NF = LITE ? 3 : 6, F = Array.from({ length: NF }, (_, i) => ({ x: (i + .5) / NF + rnd(-.07, .07), hs: rnd(.35, .8), t0: rnd(0, 1) }));
      add({ life, draw(dt, k) {
        const A = k < .08 ? k / .08 : k > .8 ? (1 - k) / .2 : 1;
        cx.globalCompositeOperation = "lighter";
        for (const f of F) { const fy = front(k, f.x); if (fy < r.y - 4 || fy > r.y + r.h + 4) continue;
          flameAt(r.x + f.x * r.w, fy + 2, r.w * .3 * f.hs, A * .75, f.t0 + k * life); }
      } });
    }
    let tE = 0; add({ life: life * .95, draw(dt, k) {
      tE += dt; if (tE < .05) return; tE = 0;
      const fx = rnd(.05, .95), fy = front(k, fx); if (fy < r.y || fy > r.y + r.h) return;
      embers(r.x + fx * r.w, fy, { pal: "fuego", n: LITE ? 1 : 3, w: 14, h: 6 });
    } });
    if (!LITE) column(r.cx, r.y + r.h * .9, { w: r.w * 1.1, h: r.h * 1.3, life: life + .5, alpha: .4 });
  }
  function burnAway(el, o = {}) {
    if (!el) return;
    if (o.live && typeof el.animate === "function") return burnLive(el, o);
    const r = rel(el), img = el.querySelector(".art img"), base = cardSnap(r, img);
    const live0 = !!o.live && (typeof el.style.maskImage === "string" || typeof el.style.webkitMaskImage === "string");
    /* v60: con la carta real (live) la máscara y el filo se calculan en chico (~1/3) y se estiran: el celular ya no
       recorre todos los píxeles ni codifica un PNG grande en cada cuadro (eso bajaba los fps al matar una carta) */
    const LS = live0 ? .34 : 1, w = Math.max(16, Math.round(base.width * LS)), hh = Math.max(22, Math.round(base.height * LS));
    /* Ojo: las imágenes de LoL, AniList y Coppermind vienen de otros sitios, así que NO se puede leer sus píxeles
       (getImageData daba error y la carta desaparecía sin animación). Por eso el fuego se arma con dos máscaras
       propias (qué queda en pie y el filo encendido) y la carta solo se dibuja, nunca se lee. */
    const corners = [[0, 1], [1, 1], [0, 0], [1, 0], [.5, 1.1]], c0 = corners[(Math.random() * corners.length) | 0];
    const N = noiseField(w, hh, c0[0], c0[1]);
    const mk = () => { const c = document.createElement("canvas"); c.width = w; c.height = hh; return c; };
    const out = mk(), ox = out.getContext("2d"), mC = mk(), mx = mC.getContext("2d"), eC = mk(), ex = eC.getContext("2d");
    const mI = mx.createImageData(w, hh), M = mI.data, eI = ex.createImageData(w, hh), Ed = eI.data;
    const life = o.life || .8, EDGE = .07;
    const live = live0;
    if (live) { el.style.webkitMaskSize = el.style.maskSize = "100% 100%"; el.style.webkitMaskRepeat = el.style.maskRepeat = "no-repeat"; }
    let lastTh = -1, lastT = 0;
    add({ life, draw(dt, k) {
      const th = -0.05 + k * 1.12, nowT = performance.now();
      if (Math.abs(th - lastTh) > .004 && (!live || nowT - lastT > 45 || k > .95)) {          // se recalcula solo si avanzó el fuego (live: a ~20 por segundo)
        lastTh = th; lastT = nowT;
        for (let i = 0, p = 0; i < N.length; i++, p += 4) {
          const n = N[i];
          if (n < th) { M[p + 3] = 0; Ed[p + 3] = 0; continue; }
          M[p + 3] = 255;
          const e = n - th;
          if (e < EDGE) {                       // filo encendido: blanco-amarillo → naranja → carbón
            const q = e / EDGE, m = q > .7 ? (q - .7) / .3 : 0;
            const r0 = q < .7 ? 255 : 120 + (1 - q) * 300, g0 = q < .35 ? 240 - q * 200 : q < .7 ? 150 - (q - .35) * 250 : 40, b0 = q < .35 ? 160 - q * 400 : 20;
            Ed[p] = r0 * (1 - m) + 28 * m; Ed[p + 1] = g0 * (1 - m) + 16 * m; Ed[p + 2] = b0 * (1 - m) + 10 * m; Ed[p + 3] = 255 * (1 - m * .45);
          } else if (e < EDGE * 2.2) {           // chamuscado junto al filo
            const ch = .45 + (e - EDGE) / (EDGE * 1.2) * .55;
            Ed[p] = 20; Ed[p + 1] = 10; Ed[p + 2] = 6; Ed[p + 3] = (1 - ch) * 255;
          } else Ed[p + 3] = 0;
        }
        mx.putImageData(mI, 0, 0); ex.putImageData(eI, 0, 0);
        if (live) {          // v55: se quema la carta de verdad (con su marco): la máscara se le aplica al elemento y el lienzo solo pone el filo encendido
          const u = `url(${mC.toDataURL()})`; el.style.webkitMaskImage = u; el.style.maskImage = u;
        } else {
        ox.globalCompositeOperation = "copy"; ox.drawImage(base, 0, 0);
        ox.globalCompositeOperation = "destination-in"; ox.drawImage(mC, 0, 0);
        ox.globalCompositeOperation = "source-atop"; ox.drawImage(eC, 0, 0);
        ox.globalCompositeOperation = "source-over";
        }
      }
      cx.globalAlpha = 1; cx.drawImage(live ? eC : out, r.x, r.y, r.w, r.h);
      if (live && k > .97) { el.style.visibility = "hidden"; }
    } });
    // brasas que se desprenden del filo y humo real subiendo
    let tE = 0; add({ life: life * .95, draw(dt, k) {
      tE += dt; if (tE < .05) return; tE = 0;
      const ex = r.x + (c0[0] * .5 + rnd(.15, .85) * .5) * r.w, ey = r.y + (1 - k) * r.h * c0[1] + k * r.h * (1 - c0[1]) + rnd(-10, 10);
      embers(ex, ey, { pal: "fuego", n: 2, w: 20, h: 8 });
    } });
    column(r.cx, r.y + r.h * .95, { w: r.w * 1.25, h: r.h * 1.4, life: life + .5, alpha: .65 });
    // llamas reales que van montadas sobre el filo que avanza
    if (ok("flame")) {
      const F = [];
      for (let tries = 0; F.length < 9 && tries < 200; tries++) {
        const i = (Math.random() * w) | 0, j = (Math.random() * hh) | 0, n = N[j * w + i];
        if (n < .08 || n > .92) continue;
        if (F.some(f => Math.abs(f.n - n) < .05 && Math.hypot(f.i - i, f.j - j) < 18)) continue;
        F.push({ i, j, n, t0: rnd(0, 1), hs: rnd(.75, 1.15) });
      }
      add({ life, draw(dt, k) {
        const th = -0.05 + k * 1.12; cx.globalCompositeOperation = "lighter";
        for (const f of F) {
          const d = th - f.n; if (d < -.02 || d > .3) continue;           // la llama nace cuando el filo pasa y se apaga detrás
          const A = d < .04 ? (d + .02) / .06 : 1 - (d - .04) / .26;
          flameAt(r.x + f.i / w * r.w, r.y + f.j / hh * r.h, r.w * .55 * f.hs * (.7 + A * .3), Math.max(0, A) * .95, f.t0 + k * life);
        }
      } });
    }
    fireball(r.x + c0[0] * r.w * .85 + r.w * .075, r.y + Math.min(1, c0[1]) * r.h * .85 + r.h * .075, { size: r.w * 1.1, life: .6, alpha: .8 });
  }
  /* desterrar: un tajo limpio parte la carta en dos y las mitades se separan y caen */
  function slashSplit(el, o = {}) {
    if (!el) return;
    const r = rel(el), img = el.querySelector(".art img"), base = cardSnap(r, img);
    const ang = o.angle == null ? rnd(-.9, -.6) : o.angle, ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;      // dirección del corte y su normal
    const L = Math.hypot(r.w, r.h);
    const half = side => {               // polígono de cada mitad (en coordenadas de la carta)
      const c = { x: r.w / 2, y: r.h / 2 }, far = L * 2;
      return [[c.x - ux * far, c.y - uy * far], [c.x + ux * far, c.y + uy * far], [c.x + ux * far + nx * far * side, c.y + uy * far + ny * far * side], [c.x - ux * far + nx * far * side, c.y - uy * far + ny * far * side]];
    };
    const halves = [half(1), half(-1)];
    const life = o.life || 1.1, cutT = .16;
    add({ life, draw(dt, k) {
      const kk = Math.max(0, (k - cutT) / (1 - cutT)), e = kk * kk;
      halves.forEach((poly, i) => {
        const sgn = i ? -1 : 1, dx = nx * sgn * (6 + e * 34) + ux * sgn * e * 22, dy = ny * sgn * (6 + e * 34) + uy * sgn * e * 22 + e * e * 140, rot = sgn * e * .35;
        cx.save(); cx.globalAlpha = k < cutT ? 1 : Math.max(0, 1 - kk * 1.1);
        cx.translate(r.x + r.w / 2 + (k < cutT ? 0 : dx), r.y + r.h / 2 + (k < cutT ? 0 : dy)); cx.rotate(k < cutT ? 0 : rot); cx.translate(-r.w / 2, -r.h / 2);
        cx.beginPath(); poly.forEach((p, j) => j ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.closePath(); cx.clip();
        cx.drawImage(base, 0, 0, r.w, r.h); cx.restore();
      });
      // tajo real (Kenney): estela de la hoja + arco del espadazo + destello en el corte
      if (ok("cut") && k < cutT + .3) {
        const T = 128, im = TEX.cut, q = Math.min(1, k / cutT), fade = k < cutT ? 1 : 1 - (k - cutT) / .3;
        cx.save(); cx.globalCompositeOperation = "lighter";
        cx.translate(r.cx, r.cy); cx.rotate(ang + Math.PI / 2);
        cx.globalAlpha = fade; cx.drawImage(im, 0, 0, T, T, -r.w * .45, -L * .85, r.w * .9, L * 1.7 * q);          // estela larga a lo largo del corte
        cx.globalAlpha = fade * .8; cx.drawImage(im, 2 * T, 0, T, T, -L * .2 + (1 - q) * 30, -L * .7, L * .55, L * 1.4);  // arco del espadazo
        cx.restore();
        if (k > cutT * .7) { const fq = Math.min(1, (k - cutT * .7) / .3), fs = r.w * (1.2 + fq * .8);
          cx.save(); cx.globalCompositeOperation = "lighter"; cx.globalAlpha = Math.max(0, 1 - fq); cx.translate(r.cx, r.cy); cx.rotate(ang);
          cx.drawImage(im, T, 0, T, T, -fs, -fs * .5, fs * 2, fs); cx.restore(); }
      }
      // la línea del corte: fina y rápida (sin halo exagerado)
      if (k < cutT + .18) {
        const q = Math.min(1, k / cutT), fade = k < cutT ? 1 : 1 - (k - cutT) / .18;
        const x1 = r.cx - ux * L * .75, y1 = r.cy - uy * L * .75, x2 = x1 + ux * L * 1.5 * q, y2 = y1 + uy * L * 1.5 * q;
        cx.globalCompositeOperation = "lighter"; cx.lineCap = "round";
        cx.globalAlpha = .35 * fade; cx.strokeStyle = "#9fd8ff"; cx.lineWidth = 7; cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke();
        cx.globalAlpha = fade; cx.strokeStyle = "#ffffff"; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke();
      }
    } });
    setTimeout(() => { sparks(r.cx, r.cy, { pal: "hielo", n: 10, speed: 260, angle: ang, spread: .5, gravity: 300, life: .6 }); }, cutT * life * 1000);
  }

  /* ---------- cámara ---------- */
  /* temblor con Web Animations: corre en la tarjeta gráfica, no recalcula estilos cada cuadro */
  const SHK = new WeakMap();
  function shake(el, power = 8, ms = 380) {
    if (RM || !el || !el.animate) return;
    const prev = SHK.get(el); if (prev) { try { prev.cancel(); } catch (e) { } }
    const kf = [], n = 9;
    for (let i = 0; i <= n; i++) { const p = power * Math.pow(1 - i / n, 2); kf.push({ transform: i === n ? "none" : `translate3d(${rnd(-p, p).toFixed(1)}px,${rnd(-p, p).toFixed(1)}px,0)` }); }
    const an = el.animate(kf, { duration: ms, easing: "linear" }); SHK.set(el, an);
    an.finished.then(() => SHK.delete(el)).catch(() => { });
  }
  // fogonazo de pantalla (blanco, rojo...)
  function screenFlash(color = "#fff", a = .35, ms = 220) {
    if (RM) return; ensure();
    add({ life: ms / 1000, draw(dt, k) { cx.globalAlpha = a * (1 - k); cx.fillStyle = color; cx.fillRect(0, 0, W, H); } });
  }
  // viñeta roja en los bordes (golpe a tu castillo)
  function vignette(color = "255,40,60", ms = 700) {
    if (RM) return; ensure();
    const g = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .75);
    g.addColorStop(0, `rgba(${color},0)`); g.addColorStop(1, `rgba(${color},.55)`);
    add({ life: ms / 1000, draw(dt, k) { cx.globalAlpha = 1 - k; cx.fillStyle = g; cx.fillRect(0, 0, W, H); } });
  }

  /* ---------- combos listos para usar ---------- */
  const FX = {
    // golpe entre dos cartas: tajo, chispas en abanico, onda, destello
    impact(x, y, o = {}) {
      ensure(); const pk = o.pal, pw = Math.min(1.45, .75 + (o.power || 3) / 12), ang = o.angle == null ? -Math.PI / 2 : o.angle;
      flare(x, y, { pal: pk, r: 46 * pw, life: .28 });
      slash(x, y, { pal: pk, len: 84 * pw, thick: 11, angle: ang + Math.PI / 2 + rnd(-.4, .4), life: .26 });
      if (pw > 1.2) slash(x, y, { pal: pk, len: 70 * pw, thick: 9, angle: ang - Math.PI / 2 + rnd(-.4, .4), life: .3 });
      sparks(x, y, { pal: pk, n: Math.round(18 * pw), speed: 330 * pw, life: .7, angle: ang, spread: Math.PI * 1.2 });
      ring(x, y, { pal: pk, r: 52 * pw, w: 6, squash: .55, life: .4 });
      burst(x, y + 8, { tex: pk === "sombra" ? "smoke" : "dust", size: 70 * pw, life: .7, alpha: .55, flip: Math.random() < .5 });
      if (pk === "relampago") bolt(x, y - 110, x + rnd(-14, 14), y, {});
      if (pk === "hielo") sparks(x, y, { pal: "hielo", n: 14, speed: 300, gravity: 200, size: 1.6 });
      if (pk === "dragon" || pk === "fuego") embers(x, y, { pal: "fuego", n: 20, w: 50 });
      if (pk === "sombra") smoke(x, y, { n: 8, color: "70,20,110" });
    },
    castleHit(x, y, o = {}) {
      ensure(); const pw = Math.min(1.6, .8 + (o.power || 3) / 10);
      flare(x, y, { pal: "fuego", r: 60 * pw, life: .4 });
      ring(x, y, { pal: "fuego", r: 80 * pw, w: 9, squash: .5, life: .5 });
      sparks(x, y, { pal: "fuego", n: Math.round(24 * pw), speed: 380 * pw, life: .75, angle: -Math.PI / 2, spread: Math.PI * 1.5 });
      debris(x, y, { n: Math.round(9 * pw) });
      if (!burst(x, y + 10, { tex: "smoke", size: 150 * pw, life: 1, alpha: .85 })) smoke(x, y, { n: 8, size: pw * .9 });
      embers(x, y, { pal: "fuego", n: 14, w: 60 });
    },
    death(el, o = {}) {
      if (!el) return;
      if (o.banish) return slashSplit(el, o);
      return burnAway(el, o);
    },
    deathShatter(el, o = {}) {
      if (!el) return; const r = rel(el), img = el.querySelector(".art img");
      shatter(r, img, { pal: o.pal || "fuego", force: o.force || 1 });
      flare(r.cx, r.cy, { pal: o.pal || "fuego", r: 55, life: .3 });
      embers(r.cx, r.cy, { pal: "fuego", n: 22, w: r.w, h: r.h });
      if (!column(r.cx, r.y + r.h * .9, { w: r.w * 1.3, h: r.h * 1.5, life: 1.6, alpha: .7 })) smoke(r.cx, r.cy, { n: 10 });
      burst(r.cx, r.cy + r.h * .3, { tex: "smoke", size: r.w * 1.6, life: .9, alpha: .6 });
    },
    summon(el, o = {}) {
      if (!el) return; const r = o.rect || rel(el), pk = o.pal || "academia", big = !!o.legend, ep = !!o.epic;
      runeCircle(r.cx, r.y + r.h * .92, { pal: pk, r: r.w * (big ? .95 : .75) });
      pillar(r.cx, r.y + r.h, { pal: pk, w: r.w * 1.1, h: r.h + 220 });
      if (big || ep) godRays(r.cx, r.cy, { pal: big ? "oro" : pk, r: big ? 230 : 150, n: big ? 14 : 9 });
      setTimeout(() => { ring(r.cx, r.y + r.h * .95, { pal: pk, r: r.w * 1.2, squash: .35 }); smoke(r.cx, r.y + r.h, { n: big ? 12 : 6, color: "120,110,140" }); sparks(r.cx, r.y + r.h * .9, { pal: pk, n: big ? 36 : 16, speed: 360, angle: -Math.PI / 2, spread: Math.PI * 1.1, gravity: 700 }); }, 260);
    },
    // una moneda que vuela girando hasta la reserva (dibujada en el lienzo: fluida, sin emoji que el celular re-dibuje)
    coinFly(from, to, src, done) {
      ensure(); const im = coinSprite(src || "art/coinm_0.svg");
      const dur = .62, sx = from.x, sy = from.y, ex = to.x, ey = to.y, peak = Math.min(sy, ey) - 70;
      add({ life: dur, draw(dt, k) {
        const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const x = sx + (ex - sx) * e, y = (1 - e) * (1 - e) * sy + 2 * (1 - e) * e * peak + e * e * ey;
        const sc = (k < .2 ? .5 + k / .2 * .9 : 1.4 - (k - .2) / .8 * .75), spin = Math.cos(k * Math.PI * 5);
        const R = 15 * sc;
        cx.globalAlpha = .35; blit(glowSprite("#ffcf4a"), x, y, R * 2.2);
        cx.globalAlpha = 1; cx.translate(x, y); cx.scale(Math.max(.08, Math.abs(spin)), 1);
        if (im.ok) cx.drawImage(im.c, -R, -R, R * 2, R * 2);
        if (k > .97 && done) { const d = done; done = null; d(); }
      } });
      setTimeout(() => { if (done) { const d = done; done = null; d(); } }, dur * 1000 + 80);
    },
    coin(x, y) { ensure(); flare(x, y, { pal: "oro", r: 26, life: .3 }); sparks(x, y, { pal: "oro", n: 10, speed: 200, gravity: 500 }); },
    spell(x, y, pk) {            // un hechizo: la carta se deshace en humo real (sin círculos ni rayos)
      ensure();
      if (!burst(x, y + 40, { tex: "smoke", size: 260, life: 1.2, alpha: .8 })) smoke(x, y, { n: 10, size: 1.4 });
      puffs(x, y + 20, { tex: "smoke", n: 10, w: 120, up: 1.2, size: 1.3, alpha: .55 });
    },
    heal(x, y) { ensure(); embers(x, y, { pal: "soporte", n: 26, w: 80, h: 40, up: 1.3 }); flare(x, y, { pal: "soporte", r: 80, a: .6 }); },
    bolt, sparks, flare, ring, slash, embers, smoke, debris, shatter, runeCircle, pillar, godRays, trail, shake, screenFlash, vignette, converge, dust, puffs, burst, column, fireball, preload, burnAway, slashSplit,
    clear() { P.length = 0; },
    init: ensure,
  };
  function rel(el) {
    ensure(); const a = host.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - a.left, y: r.top - a.top, w: r.width, h: r.height, cx: r.left - a.left + r.width / 2, cy: r.top - a.top + r.height / 2 };
  }
  FX.rel = rel;
  FX.setQuality = m => { QMODE = m || "auto"; try { localStorage.setItem("mitos-fxq", QMODE); if (QMODE !== "auto") localStorage.removeItem("mitos-fx-slow"); } catch (e) { } LITE = QMODE === "lite"; applyQ(); };
  FX.quality = () => ({ mode: QMODE, lite: LITE });
  window.VFX = FX;
})();
