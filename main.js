(() => {
  const root = document.documentElement;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  /* ---------- 法規地圖：[代碼, 列, 欄, 英文, 中文] ---------- */
  const PLACES = `YT 0 1 Yukon|育空;NT 0 2 Northwest Territories|西北地區;NU 0 3 Nunavut|努納武特;NB 0 11 New Brunswick|新布藍茲維;NL 0 12 Newfoundland and Labrador|紐芬蘭與拉布拉多;AK 1 0 Alaska|阿拉斯加;BC 1 1 British Columbia|卑詩;AB 1 2 Alberta|亞伯達;SK 1 3 Saskatchewan|薩斯喀徹溫;MB 1 4 Manitoba|曼尼托巴;ON 1 7 Ontario|安大略;QC 1 9 Quebec|魁北克;ME 1 11 Maine|緬因;PE 1 12 Prince Edward Island|愛德華王子島;VT 2 10 Vermont|佛蒙特;NH 2 11 New Hampshire|新罕布夏;NS 2 12 Nova Scotia|新斯科細亞;WA 3 1 Washington|華盛頓州;ID 3 2 Idaho|愛達荷;MT 3 3 Montana|蒙大拿;ND 3 4 North Dakota|北達科他;MN 3 5 Minnesota|明尼蘇達;IL 3 6 Illinois|伊利諾;WI 3 7 Wisconsin|威斯康辛;MI 3 8 Michigan|密西根;NY 3 9 New York|紐約;RI 3 10 Rhode Island|羅德島;MA 3 11 Massachusetts|麻薩諸塞;OR 4 1 Oregon|奧勒岡;NV 4 2 Nevada|內華達;WY 4 3 Wyoming|懷俄明;SD 4 4 South Dakota|南達科他;IA 4 5 Iowa|愛荷華;IN 4 6 Indiana|印第安納;OH 4 7 Ohio|俄亥俄;PA 4 8 Pennsylvania|賓夕法尼亞;NJ 4 9 New Jersey|紐澤西;CT 4 10 Connecticut|康乃狄克;CA 5 1 California|加州;UT 5 2 Utah|猶他;CO 5 3 Colorado|科羅拉多;NE 5 4 Nebraska|內布拉斯加;MO 5 5 Missouri|密蘇里;KY 5 6 Kentucky|肯塔基;WV 5 7 West Virginia|西維吉尼亞;VA 5 8 Virginia|維吉尼亞;MD 5 9 Maryland|馬里蘭;DE 5 10 Delaware|德拉瓦;AZ 6 2 Arizona|亞利桑那;NM 6 3 New Mexico|新墨西哥;KS 6 4 Kansas|堪薩斯;AR 6 5 Arkansas|阿肯色;TN 6 6 Tennessee|田納西;NC 6 7 North Carolina|北卡羅來納;SC 6 8 South Carolina|南卡羅來納;DC 6 9 District of Columbia|哥倫比亞特區;OK 7 4 Oklahoma|奧克拉荷馬;LA 7 5 Louisiana|路易斯安那;MS 7 6 Mississippi|密西西比;AL 7 7 Alabama|阿拉巴馬;GA 7 8 Georgia|喬治亞;HI 8 0 Hawaii|夏威夷;TX 8 4 Texas|德州;FL 8 9 Florida|佛羅里達;MX 9 3 Mexico|墨西哥`
    .split(";").map((s) => { const m = s.match(/^(\w\w) (\d+) (\d+) (.+)\|(.+)$/); return { code: m[1], r: +m[2], c: +m[3], en: m[4], zh: m[5] }; });

  // 示意分配：47 格一手、18 格二手，總數為真，位置為示意（固定的雜湊順序）
  const SECONDARY = 18;
  const rank = PLACES.map((p, i) => [((i * 37 + 11) * 7919) % 997, i]).sort((a, b) => a[0] - b[0]);
  const second = new Set(rank.slice(0, SECONDARY).map((x) => x[1]));

  const TEXT = {
    en: { title: "Ning Chen, technology and geopolitics research", hint: "Pick a tile.", rec: "Each record holds the legal status, the statute, its effective date, an official link and a confidence rating." },
    zh: { title: "Ning Chen，科技與地緣政治研究", hint: "點一格看看。", rec: "每筆紀錄包含法律狀態、法條、生效日、官方連結與信心等級。" },
  };

  const box = $(".tiles");
  const tiles = PLACES.map((p, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = p.code;
    b.className = second.has(i) ? "secondary" : "primary";
    b.style.gridArea = `${p.r + 1} / ${p.c + 1}`;
    b.tabIndex = i ? -1 : 0;
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => select(i));
    box.append(b);
    return b;
  });
  let current = -1;
  let lang = "en";

  function describe() {
    $("#rec-name").textContent = current < 0 ? TEXT[lang].hint : PLACES[current][lang] + (lang === "zh" ? "。" : ".");
    $("#rec-text").textContent = TEXT[lang].rec;
  }
  function focusable(i) { tiles.forEach((b, n) => { b.tabIndex = n === i ? 0 : -1; }); }
  function select(i) {
    current = i;
    tiles.forEach((b, n) => b.setAttribute("aria-pressed", String(n === i)));
    focusable(i);
    describe();
  }
  // 手機格子小，手指橫向滑過就能逐格選
  box.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "touch") return;
    const i = tiles.indexOf(document.elementFromPoint(e.clientX, e.clientY));
    if (i >= 0 && i !== current) select(i);
  }, { passive: true });
  box.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    const from = PLACES[tiles.indexOf(document.activeElement)];
    if (!step || !from) return;
    e.preventDefault();
    // 往該方向找最近的一格，偏離軸線的距離加重
    let best = -1, score = Infinity;
    PLACES.forEach((p, i) => {
      const dr = p.r - from.r, dc = p.c - from.c;
      const along = dr * step[0] + dc * step[1];
      if (along <= 0) return;
      const s = along + 3 * Math.abs(step[0] ? dc : dr);
      if (s < score) { score = s; best = i; }
    });
    if (best >= 0) { focusable(best); tiles[best].focus(); }
  });
  $$("[data-tier]").forEach((f) => f.addEventListener("click", () => {
    const on = f.getAttribute("aria-pressed") !== "true";
    $$("[data-tier]").forEach((x) => x.setAttribute("aria-pressed", String(x === f && on)));
    tiles.forEach((b) => b.classList.toggle("dim", on && !b.classList.contains(f.dataset.tier)));
  }));

  /* ---------- 中英切換：英文在 HTML，中文在 data-zh ---------- */
  $$("[data-zh]").forEach((el) => { el.dataset.en = el.textContent; });
  $$("[data-zh-aria]").forEach((el) => { el.dataset.enAria = el.getAttribute("aria-label"); });
  const LABEL = { en: ["Pause motion", "Play motion"], zh: ["暫停動態", "播放動態"] };
  function label() { $("#motion").textContent = LABEL[lang][+root.hasAttribute("data-paused")]; }
  // 中文字型只在切到中文時下載，英文讀者不用多等
  let zhFont = false;
  function loadZhFont() {
    if (zhFont) return;
    zhFont = true;
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500&display=swap";
    document.head.append(l);
  }
  function setLang(next) {
    if (next === "zh") loadZhFont();
    lang = next;
    root.dataset.lang = next;
    root.lang = next === "zh" ? "zh-Hant" : "en";
    document.title = TEXT[next].title;
    $$("[data-zh]").forEach((el) => { el.textContent = el.dataset[next]; });
    $$("[data-zh-aria]").forEach((el) => el.setAttribute("aria-label", next === "zh" ? el.dataset.zhAria : el.dataset.enAria));
    tiles.forEach((b, i) => b.setAttribute("aria-label", PLACES[i][next]));
    $$("[data-set]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.set === next)));
    describe();
    label();
  }
  const motion = $("#motion");
  motion.addEventListener("click", () => { root.toggleAttribute("data-paused"); label(); document.dispatchEvent(new Event("motionchange")); });
  $$("[data-set]").forEach((b) => b.addEventListener("click", () => {
    setLang(b.dataset.set);
    try { localStorage.setItem("ning-lang-v3", lang); } catch {}
  }));
  let saved = "en";
  try { saved = localStorage.getItem("ning-lang-v3") === "zh" ? "zh" : "en"; } catch {}
  setLang(saved);

  /* ---------- 液體玻璃：邊緣像凸透鏡一樣折射背景 ----------
     只有 Chromium 支援 backdrop-filter: url()，其他瀏覽器維持 CSS 的模糊版。 */
  const chromium = !!window.chrome || !!navigator.userAgentData;
  if (!chromium || !CSS.supports("backdrop-filter", "url(#x)")) return;
  if (matchMedia("(prefers-reduced-transparency: reduce)").matches) return;
  const LENS = { nav: { bezel: 16, scale: 34, blur: 5 }, btn: { bezel: 16, scale: 38, blur: 1.2 }, panel: { bezel: 38, scale: 92, blur: 3 } };
  const NS = "http://www.w3.org/2000/svg";

  function displacement(w, h, r, bezel) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
      const px = x + .5 - w / 2, py = y + .5 - h / 2;
      const qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0), len = Math.hypot(ox, oy);
      const depth = r - len - Math.min(Math.max(qx, qy), 0);   // 離邊緣多深
      let nx = 0, ny = 0;
      if (len > 0) { nx = ox / len; ny = oy / len; } else if (qx > qy) nx = 1; else ny = 1;
      const t = Math.min(1, Math.max(0, 1 - depth / bezel));
      const m = 1 - Math.sqrt(1 - t * t);                       // 圓弧斜邊：越靠邊越彎
      d[k] = 128 - Math.sign(px) * nx * m * 127;
      d[k + 1] = 128 - Math.sign(py) * ny * m * 127;
      d[k + 2] = 128; d[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL();
  }
  const node = (name, attrs) => { const n = document.createElementNS(NS, name); for (const a in attrs) n.setAttribute(a, attrs[a]); return n; };
  let serial = 0;
  function lens(el) {
    const id = `lens-${++serial}`;   // 每次換新 id，否則 Chromium 會沿用舊尺寸的濾鏡
    const o = LENS[el.dataset.lens], w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h) return;
    const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
    const f = node("filter", { id, x: -w, y: -h, width: w * 3, height: h * 3, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" });
    f.append(
      node("feGaussianBlur", { in: "SourceGraphic", stdDeviation: o.blur, result: "soft" }),
      node("feImage", { href: displacement(w, h, r, Math.min(o.bezel, h / 2)), x: 0, y: 0, width: w, height: h, preserveAspectRatio: "none", result: "edge" }),
      node("feFlood", { "flood-color": "rgb(128,128,128)", result: "flat" }),   // 位移圖以外的範圍保持不動
      node("feComposite", { in: "edge", in2: "flat", operator: "over", result: "map" }),
      node("feDisplacementMap", { in: "soft", in2: "map", scale: o.scale, xChannelSelector: "R", yChannelSelector: "G", result: "bent" }),
    );
    $("#lenses").append(f);
    el.style.backdropFilter = `url(#${id})`;
    if (el.lensNode) el.lensNode.remove();
    el.lensNode = f;
  }
  $$("[data-lens]").forEach((el) => {
    let timer;
    const run = () => lens(el);
    run();
    new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(run, 120); }).observe(el);
  });
})();
