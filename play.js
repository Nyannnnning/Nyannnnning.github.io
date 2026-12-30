/* 兩個互動示意：
   1. 西太平洋地圖：Blue Team（執法）與 Red Team（規避）互相反應
   2. 代理工作流程：一件工作要過四關，最後一關等訪客按核准
   地圖輪廓是手繪的粗略座標，只夠畫點陣，不能拿來量距離或看國界。 */
(() => {
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const zh = () => root.dataset.lang === "zh";
  const pick = (pair) => pair[zh() ? 1 : 0];
  const css = getComputedStyle(root);
  const ink = { hi: css.getPropertyValue("--on-deep").trim(), mid: css.getPropertyValue("--silver").trim(), low: css.getPropertyValue("--steel").trim(), deep: css.getPropertyValue("--deep").trim() };
  const sans = css.getPropertyValue("--sans").trim();
  const frozen = () => reduced.matches || root.hasAttribute("data-paused");
  const ease = (x) => x * x * (3 - 2 * x);

  /* 只在看得到、沒有暫停時才跑；停住時仍可互動，直接畫結果 */
  function stage(canvas, host, { fit, step, draw, settle }) {
    const ctx = canvas.getContext("2d");
    let seen = false, raf = 0, last = 0;
    const size = () => {
      const d = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      fit(w, h); draw(ctx);
    };
    const tick = (now) => {
      raf = 0;
      if (!seen || document.hidden || frozen()) { last = 0; return; }
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016; last = now;
      step(dt); draw(ctx);
      raf = requestAnimationFrame(tick);
    };
    const poke = () => {
      if (frozen()) { settle(); draw(ctx); }
      else if (seen && !raf) raf = requestAnimationFrame(tick);
    };
    new ResizeObserver(size).observe(host);
    new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (seen) poke(); }).observe(host);
    document.addEventListener("visibilitychange", poke);
    document.addEventListener("motionchange", poke);
    document.fonts?.ready.then(() => draw(ctx));
    return poke;
  }

  /* ================= 1. 西太平洋地圖 ================= */
  const war = document.querySelector("#war");
  if (war) {
    const LAND = [
      [85,53,141,53,140.5,50,140.3,48,138.5,46.5,136,44.5,135,43.3,133,42.7,131.8,43.2,130.7,42.3,129.7,41.2,129.7,40.8,128,40,127.5,39.4,128.4,38.5,129.3,37.2,129.5,36,129.2,35.2,128.4,34.8,127.5,34.6,126.4,34.4,126.4,35.5,126.6,36.5,126.7,37.3,125.2,37.7,124.8,38.1,125.2,38.7,125.3,39.5,124.3,39.9,122.9,39.6,121.6,38.9,121.2,38.8,121.9,39.6,122.2,40.4,121.2,40.9,119.8,40,118.9,39.2,117.8,39.1,117.6,38.6,118.5,38,119,37.3,119.9,37.2,120.8,37.8,122.5,37.3,122.4,36.9,120.9,36.5,120.2,36,119.3,35.1,119.3,34.7,120.3,34.2,120.9,33,121.7,32,121.9,31,121.2,30.5,122,29.9,121.7,29,121.5,28.3,120.8,27.8,120.2,26.8,119.7,26,119.2,25.3,118.2,24.5,117.3,23.7,116.6,23.2,115.2,22.8,114.2,22.4,113.6,22.2,112.8,21.8,111.5,21.5,110.6,21.2,110.4,20.4,109.9,20.4,109.8,21.4,108.6,21.7,107.4,21.2,106.7,20.5,105.9,19.5,105.7,18.7,106.5,17.8,107.3,16.8,108.3,16.1,109,14.8,109.3,13.2,109.2,11.8,108.1,10.9,107,10.4,106.6,9.6,104.8,8.6,104.9,10,103.7,10.5,102.9,11.6,101.9,12.6,100.9,12.7,100.9,13.4,100,13.4,100,12,99.3,11,99.2,9.5,100.1,8.9,100.4,7.3,101.6,6.9,102.4,6.1,103.4,4.8,103.4,3.4,104.2,2.2,104.1,1.4,103.5,1.3,102.2,2.2,101.3,3,100.6,4,100.3,5.5,100,6.5,99.2,7.5,98.3,8,98.5,9.5,98.7,11,98.6,12.5,97.8,14.5,97.6,16.4,96.3,16.4,95.2,15.8,94.3,16,94.4,18,93.5,19.8,92,21.5,85,22],
      [121.5,25.4,122.1,25,121.7,24,121.3,22.9,120.9,21.8,120.2,22.6,120,23.5,120.6,24.6],
      [110.6,20.1,111,19.6,110.4,18.6,109.5,18.2,108.7,18.6,108.7,19.3,109.4,20],
      [130.9,33.9,131.7,33.5,131.9,32.7,131.4,31.5,130.7,31,130.2,31.4,130.2,32.4,129.7,33,130.2,33.6],
      [130.9,34,131,34.4,132.6,35.4,134.2,35.6,135.8,35.6,136.1,36.2,136.7,37.3,137.3,37.5,137,36.8,138.5,37.3,139.4,38.2,140,39.5,139.9,40.6,140.3,41.2,141.3,41.4,141.5,40.5,142,39.5,141.5,38.4,140.9,37.8,140.9,36.9,140.6,36.2,140.8,35.7,139.9,34.9,139.7,35.5,138.9,34.7,138.2,34.6,137,34.6,136.8,35,136.9,34.3,135.8,33.5,135.1,34,135.1,34.6,133.9,34.5,132.4,34.2],
      [132.5,34,134.3,34.3,134.7,33.9,134.2,33.3,133,32.7,132.4,33.3],
      [140.1,41.5,139.9,42.5,140.5,43.3,141.4,43.4,141.7,45.4,143.5,44.2,145.2,44.2,145.5,43.3,143.3,42,141.8,42.6,141,42.3,141.1,41.8],
      [142,46,142,51,142.8,54,143.6,51,143,49,142.7,47,143.5,46.2],
      [120.8,18.5,122.2,18.4,122.3,17,121.6,15.9,121.6,14.4,123,14,124,13,123.9,12.6,122.6,13.4,121.8,13.7,120.7,13.8,120.1,14.8,119.9,16,120.4,16.5,120.4,17.6],
      [120.5,13.4,121.4,13.2,121.2,12.2], [124.3,12.5,125.4,12.2,125.7,11,125,10.2,124.5,11],
      [122,11.8,123.1,11.5,124,11,123.5,9.8,123,9.1,122.4,9.8,122,10.6], [117.2,8.4,118.5,9.7,119.4,11.2,119.6,10.2,118.2,8.7],
      [122,7,122.4,8,123.6,8.6,125.4,9.7,126.4,8.3,126.5,7,125.9,6.3,125.4,5.6,124.1,6.5,124,7.5,123.2,7.5],
      [109,1.5,109.6,2,111.3,2.5,113,3.2,114.5,4.7,116,6.2,116.8,7,117.7,6.4,119.2,5.2,118.2,4.3,117.8,3,118.1,2.2,119,1,117.6,0.6,117.4,-0.7,116.4,-1.8,116.3,-3.5,114.7,-4.1,113,-3.1,111.7,-3.4,110.2,-2.8,109.3,-0.6,108.9,0.5],
      [95.3,5.6,97.5,5.2,98.7,3.8,100.4,2.5,102,1,103.6,0,103.6,-1,104.6,-2,106,-3,105.9,-4.5,105.8,-5.8,104.5,-5.8,102.3,-4,100.8,-2,100.3,-0.8,98.8,1.7,97.5,3],
      [119.5,-5.5,119.6,-3.5,118.8,-2.7,119.8,0,120.2,1.2,122.5,1,124.5,1.6,125,1.6,124.3,0.4,121,0.5,120.1,-0.9,121.5,-0.9,123.3,-0.9,121.7,-1.9,122.4,-3.2,122.8,-4.3,121.5,-4.6,121,-2.8,120.4,-3,120.4,-5.5],
    ];
    const A = [120.9, 24.2], B = [115.6, 34.6], HUB = [100.5, 5.4], DATA = [103.6, 1.6];   // 轉運站在檳城一帶，資料中心在柔佛一帶
    /* 每條路線：起點、[中繼站]、終點，中間是貝茲控制點；check 是管制所在的比例 */
    const ROUTES = [
      { legs: [[A, [125.6, 31.5], B]], check: 0.5 },
      { legs: [[A, [112.5, 12], HUB], [HUB, [94.5, 24], B]], check: 0.5 },
      { legs: [[A, [117.6, 20], [113.4, 23]], [[113.4, 23], [109.5, 29], B]], check: 0.34 },
      { legs: [[A, [118.5, 5], DATA], [DATA, [112, 15], B]], check: 0.5, data: true },
    ];
    const RED = [["Ship direct", "直接出貨"], ["Ship via a third country", "經第三國轉運"], ["Buy through a front company", "透過空殼公司購買"], ["Rent computing power abroad", "租用境外算力"]];
    const BLUE = [["License check", "許可證審查"], ["End-use check", "最終用途查核"], ["Ownership check", "股權與實際控制人查核"], ["Cloud customer check", "雲端客戶查核"]];
    const PLACES = [[A, ["Chip supplier", "晶片供應端"], 1], [B, ["Restricted buyer", "受管制買家"], -1], [HUB, ["Transit hub", "轉運站"], -2], [[113.4, 23], ["Front company", "空殼公司"], -1], [DATA, ["Data center", "資料中心"], 1]];
    const SEAS = [[[130.5, 16.5], ["Philippine Sea", "菲律賓海"]], [[113.6, 14.6], ["South China Sea", "南海"]]];
    const CITIES = [[[139.7, 35.7], ["Tokyo", "東京"], 1], [[127, 37.5], ["Seoul", "首爾"], 1], [[121, 14.6], ["Manila", "馬尼拉"], 1], [[100.5, 13.8], ["Bangkok", "曼谷"], 1]];

    const canvas = war.querySelector("canvas"), list = war.querySelector(".moves"), log = war.querySelector(".play-log"), hint = war.querySelector(".play-hint");
    const sides = [...war.querySelectorAll("[data-side]")];
    let side = "blue", active = [], route = 0, touched = false, clock = 0, react = 0, message = null;
    let ocean = [], landLayer = null, cell = 9, W = 0, H = 0, unit = 1, X, Y;
    const flow = [1, 0.3, 0.3, 0.3], shut = [0, 0, 0, 0];
    const dust = ROUTES.map((_, r) => Array.from({ length: 64 }, (_, i) => ({ p: (i * 0.618) % 1, rank: ((i * 13) % 64) / 64, off: ((i * 7919) % 100) / 50 - 1, sp: 0.075 + ((i * 31) % 10) / 260 + (r === 0 ? 0.05 : 0) })));

    const inside = (x, y, p) => {
      let hit = false;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
        if (p[i + 1] > y !== p[j + 1] > y && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) hit = !hit;
      return hit;
    };
    const targets = () => {
      const open = [0, 1, 2, 3].filter((r) => !active.includes(r));
      if (side === "red") return [0, 1, 2, 3].map((r) => (r === route ? (active.includes(r) ? 0.4 : 1) : 0));
      if (open.length === 4) return [1, 0.3, 0.3, 0.3];
      return [0, 1, 2, 3].map((r) => (active.includes(r) ? 0.16 : r === open[0] ? 1 : 0.55));
    };
    const spot = (r, p) => {
      const { legs, check } = ROUTES[r];
      let leg = legs[0], t = p;
      if (legs.length > 1) { if (p < check) t = p / check; else { leg = legs[1]; t = (p - check) / (1 - check); } }
      const [a, c, b] = leg, u = 1 - t;
      return [X(u * u * a[0] + 2 * u * t * c[0] + t * t * b[0]), Y(u * u * a[1] + 2 * u * t * c[1] + t * t * b[1])];
    };

    function fit(w, h) {
      W = w; H = h;
      const wide = matchMedia("(min-width: 1001px)").matches;
      const room = wide ? w - war.querySelector(".war-ui").offsetWidth - 40 : w;
      unit = Math.min(room / 46, h / 41);
      cell = Math.max(4, Math.min(6.5, unit * 0.45));
      const ox = wide ? Math.max(0, (room - 46 * unit) / 2) : (w - 46 * unit) / 2;
      X = (lon) => ox + (lon - 96) * 0.94 * unit;
      Y = (lat) => h / 2 - (lat - 20) * unit;
      landLayer = document.createElement("canvas");
      landLayer.width = canvas.width; landLayer.height = canvas.height;
      const g = landLayer.getContext("2d"), d = canvas.width / w;
      g.scale(d, d); g.fillStyle = ink.mid; ocean = [];
      const s = cell * 0.5;
      for (let y = cell / 2; y < h; y += cell) for (let x = cell / 2; x < w; x += cell) {
        const lon = (x - ox) / (0.94 * unit) + 96, lat = 20 - (y - h / 2) / unit;
        const land = (a, b) => LAND.some((p) => inside(lon + a, lat + b, p));
        if (land(0, 0)) {
          const k = cell / unit, shore = !(land(k, 0) && land(-k, 0) && land(0, k) && land(0, -k));   // 海岸亮、內陸暗，輪廓才讀得出來
          g.globalAlpha = shore ? 0.95 : 0.3 + 0.12 * Math.abs(Math.sin(x * 12.9 + y * 78.2));
          g.fillRect(x - s / 2, y - s / 2, s, s);
        } else if (!wide || x < room) ocean.push(x, y);
      }
    }
    function step(dt) {
      clock += dt;
      const t = targets();
      for (let r = 0; r < 4; r++) {
        flow[r] += (t[r] - flow[r]) * Math.min(1, dt * 1.8);
        shut[r] += ((active.includes(r) ? 1 : 0) - shut[r]) * Math.min(1, dt * 5);
        for (const q of dust[r]) q.p = (q.p + q.sp * dt) % 1;
      }
      if (react && clock > react) { react = 0; answer(); }
      if (!touched && side === "blue" && clock > nextAuto) { nextAuto = clock + 4.5; toggle(auto++ % 4); }
    }
    let nextAuto = 1.5, auto = 0;
    function settle() {
      if (react) { react = 0; answer(); }
      const t = targets();
      for (let r = 0; r < 4; r++) { flow[r] = t[r]; shut[r] = +active.includes(r); }
    }

    function draw(g) {
      if (!landLayer) return;
      g.clearRect(0, 0, W, H);
      g.fillStyle = ink.mid;
      const s = Math.max(0.9, cell * 0.16), lanes = [[], [], [], []];
      for (let i = 0; i < ocean.length; i += 2) {
        const x = ocean[i], y = ocean[i + 1];
        const v = Math.sin(x * 0.016 + y * 0.022 - clock * 0.9) + Math.sin(x * -0.011 + y * 0.03 + clock * 0.6);
        lanes[Math.max(0, Math.min(3, Math.floor((v + 2) * 1.05)))].push(x, y);
      }
      lanes.forEach((lane, k) => {
        g.globalAlpha = [0.07, 0.12, 0.2, 0.34][k];
        const z = s + k * 0.35;
        for (let i = 0; i < lane.length; i += 2) g.fillRect(lane[i], lane[i + 1], z, z);
      });
      g.globalAlpha = 1; g.drawImage(landLayer, 0, 0, W, H);

      const small = W < 560, font = small ? 12 : 13;
      g.font = `500 ${font}px ${sans}`; g.textBaseline = "middle";
      g.fillStyle = ink.mid; g.globalAlpha = 0.8; g.textAlign = "center";
      SEAS.forEach(([p, name], i) => { if (!small || !i) g.fillText(pick(name), X(p[0]), Y(p[1])); });

      g.textAlign = "left";
      for (const [p, name] of CITIES) {
        const x = X(p[0]), y = Y(p[1]), t = pick(name), w = g.measureText(t).width;
        const tx = x + 9 + w > W - 8 ? x - 9 - w : x + 9;                 // 靠右邊界時改放左側
        g.globalAlpha = 0.8; g.fillStyle = ink.deep; g.fillRect(tx - 3, y - font * 0.7, w + 6, font * 1.4);
        g.globalAlpha = 1; g.fillStyle = ink.mid; g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); g.fillText(t, tx, y + 0.5);
      }

      for (let r = 0; r < 4; r++) {
        const f = flow[r], stop = ROUTES[r].check;
        if (f < 0.02) continue;
        g.strokeStyle = ink.hi; g.lineWidth = 1.2;
        g.globalAlpha = 0.16 + 0.42 * f; g.setLineDash([2, 6]); g.lineDashOffset = -clock * 14;
        g.beginPath();
        for (let i = 0; i <= 60; i++) { const [x, y] = spot(r, i / 60); i ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke(); g.setLineDash([]);
        g.fillStyle = ink.hi;
        for (const q of dust[r]) {
          if (q.rank > f) continue;
          const past = q.p - stop;
          let a = Math.min(1, q.p * 14, (1 - q.p) * 14), spread = 3;
          if (past > 0) a *= 1 - shut[r];
          else if (shut[r] > 0.3 && past > -0.06) { a *= 1 + past * 2; spread = 3 + 12 * (1 + past / 0.06); }
          if (a <= 0.02) continue;
          const [x, y] = spot(r, q.p), [x2, y2] = spot(r, Math.min(1, q.p + 0.01));
          const l = Math.hypot(x2 - x, y2 - y) || 1, nx = -(y2 - y) / l, ny = (x2 - x) / l;
          const px = x + nx * q.off * spread, py = y + ny * q.off * spread;
          g.globalAlpha = a;
          if (ROUTES[r].data && past > 0) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + ((x2 - x) / l) * 8, py + ((y2 - y) / l) * 8); g.lineWidth = 1.4; g.stroke(); }
          else { const z = small ? 2.6 : 3.4; g.fillRect(px - z / 2, py - z / 2, z, z); }
        }
      }
      /* Blue Team：實線圓環加雷達掃描 */
      for (let r = 0; r < 4; r++) {
        const b = shut[r]; if (b < 0.02) continue;
        const [x, y] = spot(r, ROUTES[r].check), R = (small ? 15 : 22) * (0.6 + 0.4 * b);
        g.globalAlpha = b * 0.72; g.fillStyle = ink.deep; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill();
        g.globalAlpha = b; g.strokeStyle = ink.hi; g.lineWidth = 2; g.stroke();
        const th = clock * 1.8 + r;
        for (let k = 0; k < 14; k++) { g.globalAlpha = b * 0.5 * (1 - k / 14); g.beginPath(); g.moveTo(x, y); g.arc(x, y, R - 3, th - (k + 1) * 0.09, th - k * 0.09); g.fillStyle = ink.hi; g.fill(); }
        const wave = (clock * 0.45 + r * 0.25) % 1;
        g.globalAlpha = b * 0.45 * (1 - wave); g.lineWidth = 1; g.beginPath(); g.arc(x, y, R + wave * 26, 0, 7); g.stroke();
      }
      /* 地點與標籤 */
      for (const [p, name, where] of PLACES) {
        const x = X(p[0]), y = Y(p[1]), covered = ROUTES.some((q, r) => q.legs.length > 1 && q.legs[1][0] === p || (q.legs.length > 1 && q.legs[1][0][0] === p[0] && shut[r] > 0.5));
        g.globalAlpha = 1; g.fillStyle = ink.hi;
        g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-3.5, -3.5, 7, 7); g.restore();
        const text = pick(name), w = g.measureText(text).width, gap = (small ? 15 : 22) + 8;
        let tx = where === 1 ? x + (covered ? gap : p === A ? 1.6 * unit : 14) : x - w - (covered ? gap : 14), ty = y;
        if (where === -2) { tx = x - w / 2; ty = small ? y - gap - 4 : y + gap + 6; }
        tx = Math.max(8, Math.min(W - w - 8, tx));
        g.globalAlpha = 0.86; g.fillStyle = ink.deep; g.fillRect(tx - 5, ty - font * 0.85, w + 10, font * 1.7);
        g.globalAlpha = 1; g.fillStyle = ink.hi; g.textAlign = "left"; g.fillText(text, tx, ty + 0.5);
      }
      g.globalAlpha = 1;
    }

    const join = (pairs) => pairs.map(pick).join(zh() ? "、" : ", ");
    function say(fn) { message = fn; render(); }
    function toggle(i) {
      if (active.includes(i)) active = active.filter((x) => x !== i);
      else { active.push(i); if (active.length > 2) active.shift(); }
      say(() => {
        const open = [0, 1, 2, 3].filter((r) => !active.includes(r));
        if (!active.length) return pick(["No controls are on. Red Team takes the shortest route.", "目前沒有任何管制，Red Team 走最短的路。"]);
        const on = join(active.map((r) => BLUE[r])), to = join(open.map((r) => RED[r]));
        return zh() ? `Blue Team 正在執行：${on}。Red Team 改走：${to}。` : `Blue Team runs: ${on}. Red Team shifts to: ${to}.`;
      });
    }
    function answer() {
      const r = route; let gone = null;
      if (active.includes(r)) return;
      active.push(r); if (active.length > 2) gone = active.shift();
      say(() => zh()
        ? `Blue Team 發現了，加上「${BLUE[r][1]}」${gone === null ? "" : `，但得放掉「${BLUE[gone][1]}」`}。換一條路試試。`
        : `Blue Team catches on and adds: ${BLUE[r][0]}.${gone === null ? "" : ` It has to drop: ${BLUE[gone][0]}.`} Try another route.`);
    }
    function send(i) {
      route = i;
      if (active.includes(i)) { react = 0; return say(() => zh() ? `Blue Team 已經在查這條路，貨到這裡就停了。` : "Blue Team already watches this route. The shipment stops here."); }
      react = clock + 3.2;
      say(() => zh() ? `Red Team：${RED[i][1]}。Blue Team 還沒發現。` : `Red Team: ${RED[i][0]}. Blue Team has not noticed yet.`);
    }
    const buttons = [0, 1, 2, 3].map((i) => {
      const li = document.createElement("li"), b = document.createElement("button");
      b.type = "button"; li.append(b); list.append(li);
      b.addEventListener("click", () => { touch(); side === "blue" ? toggle(i) : send(i); poke(); });
      return b;
    });
    const touch = () => { touched = true; log.setAttribute("aria-live", "polite"); };
    function render() {
      sides.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.side === side)));
      war.dataset.play = side;
      buttons.forEach((b, i) => {
        b.textContent = pick((side === "blue" ? BLUE : RED)[i]);
        b.setAttribute("aria-pressed", String(side === "blue" ? active.includes(i) : route === i));
      });
      hint.textContent = side === "blue"
        ? pick(["You enforce. Run up to two controls at a time and watch where the flow goes.", "你負責執法。一次最多執行兩項管制，看貨流會往哪裡跑。"])
        : pick(["You evade. Pick a route. Blue Team will find it, but it can only run two controls at a time.", "你負責規避。選一條路，Blue Team 會追上來，但它一次只能執行兩項管制。"]);
      log.textContent = message ? message() : "";
    }
    sides.forEach((b) => b.addEventListener("click", () => {
      touch(); side = b.dataset.side; react = 0; active = [];
      if (side === "red") send(0); else toggle(0);
      poke();
    }));
    message = () => pick(["No controls are on. Red Team takes the shortest route.", "目前沒有任何管制，Red Team 走最短的路。"]);
    const poke = stage(canvas, war, { fit, step, draw, settle });
    render();
    new MutationObserver(() => { render(); poke(); }).observe(root, { attributes: true, attributeFilter: ["data-lang"] });
  }

  /* ================= 2. 代理工作流程 ================= */
  const line = document.querySelector("#line");
  if (line) {
    const CASES = [
      { name: ["Contains a password", "夾帶了密碼"], gate: 2, found: ["The scan found a password. Back to the agent.", "掃描抓到一組密碼，退回給代理。"] },
      { name: ["Fails a test", "測試沒過"], gate: 1, found: ["An acceptance test failed. Back to the agent.", "驗收測試沒過，退回給代理。"] },
      { name: ["Second model disagrees", "另一個模型不同意"], gate: 3, found: ["The second model found a mistake. Back to the agent.", "另一個模型找到錯誤，退回給代理。"] },
      { name: ["Clean work", "沒有問題"], gate: 0 },
    ];
    const SAY = {
      go: ["The agent finished its work. Checks are running.", "代理做完了，正在過關。"], fix: ["The agent is fixing it.", "代理正在修正。"],
      wait: ["All three automatic checks passed. Nothing ships until a person approves. That is you.", "前三關都過了。沒有人核准就不會上線，現在輪到你。"],
      sent: ["You sent it back. The agent will revise it and go through every check again.", "你退回了。代理會修改，再從第一關重來。"], done: ["Approved and shipped.", "已核准，上線。"],
    };
    const STATE = { check: ["Checking", "檢查中"], pass: ["Passed", "通過"], caught: ["Caught", "抓到問題"], fixed: ["Caught, then fixed", "抓到後已修正"], wait: ["Waiting for you", "等你決定"], fix: ["Fixing", "修正中"], done: ["Shipped", "已上線"] };
    const canvas = line.querySelector("canvas"), stops = [...line.querySelectorAll(".stops li")], log = line.querySelector(".play-log"), ask = line.querySelector(".ask"), picks = line.querySelector(".cases");
    let current = 0, fault = 2, pos = 0, phase = "check", target = 0, from = 0, timer = 0, clock = 0, text = "go", marks = Array(6).fill(""), pts = [], upright = false, touched = false, W = 0, H = 0;
    const motes = Array.from({ length: 70 }, (_, i) => ({ p: (i * 0.618) % 1, k: (i % 7) - 3, sp: 0.03 + ((i * 17) % 12) / 500 }));

    const buttons = CASES.map((c, i) => {
      const b = document.createElement("button"); b.type = "button"; picks.append(b);
      b.addEventListener("click", () => { touch(); start(i); poke(); });
      return b;
    });
    const touch = () => { touched = true; log.setAttribute("aria-live", "polite"); };
    function start(i) { current = i; fault = CASES[i].gate; marks = Array(6).fill(""); pos = 0; text = "go"; move(1); }
    function move(to) { from = pos; target = to; phase = to > pos ? "move" : "back"; timer = 0; render(); }
    function next() {                                  // 每個階段結束時決定下一步
      if (phase === "move") {
        if (target === 5) { phase = "done"; marks[5] = "done"; marks[4] = "pass"; text = "done"; }
        else if (target === 4) { phase = "wait"; marks[4] = "wait"; text = "wait"; }
        else { phase = "check"; if (marks[target] !== "fixed" && marks[target] !== "caught") marks[target] = "check"; }
      } else if (phase === "check") {
        if (fault === target) { marks[target] = "caught"; text = "found"; render(); return move(0); }
        marks[target] = marks[target] === "caught" ? "fixed" : marks[target] === "fixed" ? "fixed" : "pass";
        return move(target + 1);
      } else if (phase === "back") { phase = "fix"; marks[0] = "fix"; if (text === "found") text = "fix"; }
      else if (phase === "fix") { fault = 0; marks[0] = ""; text = "go"; return move(1); }
      timer = 0; render();
    }
    const LENGTH = { move: 0.95, back: 1.7, check: 0.75, fix: 1.3 };
    function step(dt) {
      clock += dt;
      for (const m of motes) m.p = (m.p + m.sp * dt) % 1;
      if (!(phase in LENGTH)) return;
      timer += dt;
      const k = Math.min(1, timer / LENGTH[phase]);
      if (phase === "move" || phase === "back") pos = from + (target - from) * ease(k);
      if (k >= 1) next();
    }
    function settle() { for (let i = 0; i < 40 && phase in LENGTH; i++) { if (phase === "move" || phase === "back") pos = target; next(); } }
    line.querySelector("[data-act=yes]").addEventListener("click", () => { if (phase !== "wait") return; touch(); move(5); poke(); });
    line.querySelector("[data-act=no]").addEventListener("click", () => { if (phase !== "wait") return; touch(); marks = Array(6).fill(""); text = "sent"; move(0); poke(); });
    function render() {
      buttons.forEach((b, i) => { b.textContent = pick(CASES[i].name); b.setAttribute("aria-pressed", String(i === current)); });
      stops.forEach((li, i) => { li.dataset.mark = marks[i]; li.querySelector(".state").textContent = marks[i] ? pick(STATE[marks[i]]) : ""; });
      log.textContent = pick(text === "found" ? CASES[current].found : SAY[text]);
      ask.classList.toggle("on", phase === "wait");
      ask.querySelectorAll("button").forEach((b) => { b.setAttribute("aria-disabled", String(phase !== "wait")); });
    }
    function fit(w, h) {
      W = w; H = h;
      const o = canvas.getBoundingClientRect();
      pts = stops.map((li) => { const r = li.querySelector(".dot").getBoundingClientRect(); return [r.left - o.left + r.width / 2, r.top - o.top + r.height / 2]; });
      upright = Math.abs(pts[5][1] - pts[0][1]) > Math.abs(pts[5][0] - pts[0][0]);
    }
    const at = (s, off = 0) => {
      const i = Math.max(0, Math.min(4, Math.floor(s))), f = s - i, a = pts[i], b = pts[i + 1];
      const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
      return upright ? [x + off, y] : [x, y + off];
    };
    function draw(g) {
      if (!pts.length) return;
      g.clearRect(0, 0, W, H);
      const wide = upright ? 5 : 13;
      const lane = (s, k) => { const pinch = Math.sin(Math.PI * (s % 1)) ** 2; return k * (1.2 + wide * pinch) + Math.sin(s * 5 + k * 0.9 - clock * 1.1) * 3 * pinch; };
      g.strokeStyle = ink.mid; g.lineWidth = 1;
      for (let k = -3; k <= 3; k++) {
        g.globalAlpha = 0.34 - Math.abs(k) * 0.05; g.beginPath();
        for (let i = 0; i <= 150; i++) { const s = i / 30, [x, y] = at(s, lane(Math.min(s, 4.9999), k)); i ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke();
      }
      g.fillStyle = ink.hi;
      for (const m of motes) { const s = m.p * 5, [x, y] = at(s, lane(Math.min(s, 4.9999), m.k)); g.globalAlpha = 0.65 * Math.min(1, m.p * 12, (1 - m.p) * 12); g.fillRect(x - 1, y - 1, 2, 2); }
      const R = upright ? 15 : 24;
      pts.forEach(([x, y], i) => {
        const now = Math.round(pos) === i && phase !== "move" && phase !== "back", mark = marks[i];
        g.globalAlpha = 1; g.fillStyle = ink.deep; g.strokeStyle = mark || now ? ink.hi : ink.low; g.lineWidth = mark === "wait" ? 2.5 : 1.5;
        if (mark === "caught") g.setLineDash([4, 4]);
        g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); g.stroke(); g.setLineDash([]);
        if (phase === "check" && i === target) { g.lineWidth = 3; g.beginPath(); g.arc(x, y, R + 6, -1.57, -1.57 + 6.283 * Math.min(1, timer / LENGTH.check)); g.stroke(); }
        if (mark === "wait") { const w = (clock * 0.5) % 1; g.globalAlpha = 0.6 * (1 - w); g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, R + w * 22, 0, 7); g.stroke(); }
        if (Math.abs(pos - i) > 0.12) {
          g.globalAlpha = 1; g.strokeStyle = ink.hi; g.lineWidth = 2; const u = R * 0.3; g.beginPath();
          if (mark === "pass" || mark === "fixed" || mark === "done") { g.moveTo(x - u, y); g.lineTo(x - u * 0.2, y + u * 0.8); g.lineTo(x + u * 1.1, y - u * 0.8); }
          else if (mark === "caught") { g.moveTo(x - u, y - u); g.lineTo(x + u, y + u); g.moveTo(x + u, y - u); g.lineTo(x - u, y + u); }
          g.stroke();
        }
      });
      /* 這件工作：一小塊晶片，退回時從旁邊繞回去 */
      const lift = phase === "back" ? -Math.sin(Math.PI * Math.min(1, timer / LENGTH.back)) * (upright ? 24 : 62) : 0;
      if (phase === "move" || phase === "back") for (let k = 1; k < 14; k++) {
        const s = pos + (phase === "move" ? -1 : 1) * k * 0.022; if (s < 0 || s > 5) continue;
        const [x, y] = at(s, lift); g.globalAlpha = 0.4 * (1 - k / 14); g.fillStyle = ink.hi; g.fillRect(x - 2, y - 2, 4, 4);
      }
      const [x, y] = at(pos, lift), z = upright ? 6 : 9;
      g.save(); g.translate(x, y); g.rotate(Math.PI / 4 + (phase === "fix" ? clock * 2.4 : 0)); g.globalAlpha = 1;
      g.fillStyle = ink.hi; g.fillRect(-z, -z, z * 2, z * 2); g.fillStyle = ink.deep; g.fillRect(-z + 3, -z + 3, z * 2 - 6, z * 2 - 6);
      g.fillStyle = ink.hi; g.fillRect(-z * 0.3, -z * 0.3, z * 0.6, z * 0.6); g.restore();
      g.globalAlpha = 1;
    }
    start(0);
    const poke = stage(canvas, line, { fit, step, draw, settle });
    new MutationObserver(() => { render(); poke(); }).observe(root, { attributes: true, attributeFilter: ["data-lang"] });
  }
})();
