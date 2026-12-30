/* 首頁主視覺：即時 2D 流體模擬（WebGL2）。銀色流線遇到一顆晶片，分開、繞過、在後方形成渦流。
   沒有 WebGL2、沒有 GPU、或使用者要求減少動態時，保留 hero-still.webp 靜態畫面。 */
(() => {
  const hero = document.querySelector(".hero");
  const canvas = document.querySelector("#flow");
  if (!hero || !canvas) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (reduced.matches) return;
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  // 手機（尤其 iOS）可能只支援半精度浮點，兩種擴充有一種就能跑
  if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return;

  const SPEED = 0.15;           // 每秒流過畫面高度的比例
  const VERT = `#version 300 es
  out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0,1); }`;
  const HEAD = `#version 300 es
  precision highp float; precision highp sampler2D;
  in vec2 uv; out vec4 o;
  uniform vec2 res, C; uniform float A, t, dt, ang, om, H;
  vec2 rot(vec2 p){ float c=cos(ang), s=sin(ang); return vec2(c*p.x+s*p.y, -s*p.x+c*p.y); }
  float sd(vec2 p){ vec2 q=abs(rot(p-C))-H+.014; return length(max(q,0.))+min(max(q.x,q.y),0.)-.014; }
  vec2 solid(vec2 p){ p-=C; return om*vec2(-p.y,p.x); }
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  // Catmull-Rom 取樣：比線性取樣少很多數值擴散，流線才不會糊掉
  vec4 cubic(sampler2D s, vec2 u, vec2 r){
    vec2 p=u*r, c=floor(p-.5)+.5, f=p-c;
    vec2 w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f);
    vec2 w12=w1+w2, a=(c-1.)/r, b=(c+w2/w12)/r, d=(c+2.)/r;
    vec4 v=texture(s,vec2(a.x,a.y))*w0.x*w0.y+texture(s,vec2(b.x,a.y))*w12.x*w0.y+texture(s,vec2(d.x,a.y))*w3.x*w0.y
          +texture(s,vec2(a.x,b.y))*w0.x*w12.y+texture(s,vec2(b.x,b.y))*w12.x*w12.y+texture(s,vec2(d.x,b.y))*w3.x*w12.y
          +texture(s,vec2(a.x,d.y))*w0.x*w3.y+texture(s,vec2(b.x,d.y))*w12.x*w3.y+texture(s,vec2(d.x,d.y))*w3.x*w3.y;
    vec4 n0=texture(s,c/r), n1=texture(s,(c+vec2(1,0))/r), n2=texture(s,(c+vec2(0,1))/r), n3=texture(s,(c+1.)/r);
    return clamp(v, min(min(n0,n1),min(n2,n3)), max(max(n0,n1),max(n2,n3)));
  }
  `;
  const FRAG = {
    velocity: `uniform sampler2D vel; uniform vec4 ptr; uniform vec2 push;
      void main(){
        vec2 S=vec2(A,1), p=uv*S;
        vec2 m=texture(vel,uv-.5*dt*texture(vel,uv).xy/S).xy;
        vec2 v=cubic(vel,uv-dt*m/S,res).xy;
        vec2 d=p-ptr.xy; v+=push*exp(-dot(d,d)/.0045);
        if(uv.x<3./res.x) v=vec2(${SPEED},.012*sin(t*.6+uv.y*5.));
        if(uv.y<1./res.y||uv.y>1.-1./res.y) v.y=0.;
        if(sd(p)<0.) v=solid(p);
        o=vec4(v,0,1); }`,
    curl: `uniform sampler2D vel;
      void main(){ vec2 e=1./res;
        o=vec4(.5*res.y*(texture(vel,uv+vec2(e.x,0)).y-texture(vel,uv-vec2(e.x,0)).y-texture(vel,uv+vec2(0,e.y)).x+texture(vel,uv-vec2(0,e.y)).x)); }`,
    confine: `uniform sampler2D vel, crl;
      void main(){ vec2 e=1./res; float c=texture(crl,uv).x;
        vec2 g=vec2(abs(texture(crl,uv+vec2(e.x,0)).x)-abs(texture(crl,uv-vec2(e.x,0)).x),abs(texture(crl,uv+vec2(0,e.y)).x)-abs(texture(crl,uv-vec2(0,e.y)).x));
        g/=length(g)+1e-4;
        vec2 v=texture(vel,uv).xy; if(sd(uv*vec2(A,1))>.01) v+=dt*.0022*vec2(g.y,-g.x)*c;
        o=vec4(v,0,1); }`,
    diverge: `uniform sampler2D vel;
      void main(){ vec2 e=1./res;
        o=vec4(.5*res.y*(texture(vel,uv+vec2(e.x,0)).x-texture(vel,uv-vec2(e.x,0)).x+texture(vel,uv+vec2(0,e.y)).y-texture(vel,uv-vec2(0,e.y)).y)); }`,
    pressure: `uniform sampler2D prs, div;
      void main(){ vec2 e=1./res, S=vec2(A,1); float c=texture(prs,uv).x;
        #define P(k) (sd((uv+k)*S)<0.?c:texture(prs,uv+k).x)
        float s=P(vec2(e.x,0))+P(vec2(-e.x,0))+P(vec2(0,e.y))+P(vec2(0,-e.y));
        o=vec4(uv.x>1.-1.5*e.x?0.:.25*(s-texture(div,uv).x*e.y*e.y)); }`,
    project: `uniform sampler2D vel, prs;
      void main(){ vec2 e=1./res, S=vec2(A,1), p=uv*S; float c=texture(prs,uv).x;
        #define P(k) (sd((uv+k)*S)<0.?c:texture(prs,uv+k).x)
        vec2 v=texture(vel,uv).xy-.5*res.y*vec2(P(vec2(e.x,0))-P(vec2(-e.x,0)),P(vec2(0,e.y))-P(vec2(0,-e.y)));
        if(sd(p)<0.) v=solid(p);
        o=vec4(v,0,1); }`,
    ink: `uniform sampler2D vel, dye;
      void main(){ vec2 S=vec2(A,1), p=uv*S;
        vec2 m=texture(vel,uv-.5*dt*texture(vel,uv).xy/S).xy;
        float d=cubic(dye,uv-dt*m/S,res).x*(1.-dt*.018);
        if(uv.x<.006){
          float n=uv.y*58., id=floor(n), f=fract(n)-.5;
          float a=vnoise(vec2(id*7.31,t*.42)), b=step(.8,hash(vec2(id,3.7)));
          d=exp(-f*f/mix(.02,.05,b))*(.12+1.05*a*a)*(1.+.9*b);
        }
        if(sd(p)<0.) d=0.;
        o=vec4(d); }`,
    show: `uniform sampler2D vel, dye; uniform vec2 dres; uniform float px, quiet, stacked;
      float line(float d,float w){ return 1.-smoothstep(w,w+1.5*px/H,abs(d)); }
      // 晶片表面：封裝環、焊墊、區塊佈局、走線上的光脈衝
      vec3 die(vec2 q){
        float aa=1.5*px/H, r=max(abs(q.x),abs(q.y));
        float sweep=pow(.5+.5*sin(q.x*1.5-q.y*1.1+ang*7.+t*.22),6.);
        vec3 c=vec3(.018)+.05*sweep;
        c+=line(r-.93,.004)*(.16+.5*sweep);
        float side=abs(q.x)>abs(q.y)?q.y:q.x, pad=abs(fract(side*13.)-.5);
        if(r>.8&&r<.885&&abs(side)<.8) c+=(1.-smoothstep(.27,.27+13.*aa,pad))*(.1+.55*sweep);
        if(r<.74){
          vec2 g=(q+.74)/1.48; vec2 n=vec2(3.,4.), id=floor(g*n), f=fract(g*n);
          float h=hash(id+2.7);
          if(h>.62){ f.x*=2.; id.x+=.5*floor(f.x); f.x=fract(f.x); n.x*=2.; }
          else if(h<.3){ f.y*=3.; id.y+=.31*floor(f.y); f.y=fract(f.y); n.y*=3.; }
          vec2 cell=1.48/n, dd=min(f,1.-f)*cell; float e=min(dd.x,dd.y), k=hash(id+9.1);
          float inside=smoothstep(.016,.016+aa,e);
          vec2 fine=abs(fract(q*(k>.5?34.:22.))-.5);
          float tex=k>.5?smoothstep(.2,.32,fine.x):smoothstep(.12,.3,min(fine.x,fine.y));
          c+=inside*(.02+.055*k+(.05+.32*sweep)*tex*(.4+.6*k));
          c+=(1.-smoothstep(.003,.003+aa,abs(e-.016)))*(.1+.45*sweep);
          float lane=1.-smoothstep(.004,.004+2.*aa,e);
          float along=dd.x<dd.y?q.y:q.x, way=hash(floor(g*3.)+4.)*2.-1.;
          float pulse=pow(fract(along*.55*sign(way)-t*(.14+.1*abs(way))+hash(floor(q*2.))),14.);
          c+=lane*pulse*.85;
        }
        return c;
      }
      void main(){
        vec2 S=vec2(A,1), p=uv*S, e=1./dres;
        float d=texture(dye,uv).x;
        vec2 g=vec2(texture(dye,uv+vec2(e.x,0)).x-texture(dye,uv-vec2(e.x,0)).x,texture(dye,uv+vec2(0,e.y)).x-texture(dye,uv-vec2(0,e.y)).x);
        vec3 n=normalize(vec3(-g*1.9,1.)), l=normalize(vec3(-.35,.75,.62));
        float spec=pow(max(dot(n,normalize(l+vec3(0,0,1))),0.),26.);
        vec2 v=texture(vel,uv).xy; float sp=length(v)/${SPEED};
        float sh=smoothstep(.9,1.9,sp);
        vec3 bg=vec3(.030,.032,.036)*(1.1-.55*uv.y)+.035*sh;
        float ink=1.-exp(-2.1*d);
        vec3 c=bg+ink*(vec3(.50,.52,.545)*(.45+.4*max(dot(n,l),0.))+vec3(.95,.97,1.)*spec*.8)*(1.+.6*sh);
        // 文字後面壓暗：寬螢幕壓左邊，直式螢幕壓上面
        float k=stacked<.5?mix(quiet,1.,smoothstep(.40*A,.60*A,p.x)):mix(1.,quiet,smoothstep(.30,.44,uv.y)); k*=mix(.22,1.,smoothstep(.05,.13,uv.y)); c=mix(bg,c,k);
        float s=sd(p);
        c*=mix(.45,1.,smoothstep(0.,.05,s));
        vec2 q=rot(p-C)/H;
        vec3 m=die(q);
        // 斜邊受光
        vec2 en=normalize(vec2(sd(p+vec2(.002,0))-sd(p-vec2(.002,0)),sd(p+vec2(0,.002))-sd(p-vec2(0,.002)))+1e-6);
        float rim=smoothstep(-.012,-.001,s);
        m+=rim*(.1+.95*pow(max(dot(en,normalize(vec2(-.55,.83))),0.),2.5)+.25*pow(max(dot(en,vec2(.8,-.6)),0.),4.));
        c=mix(c,m,1.-smoothstep(-px,px,s));
        c*=1.-.045*step(.5,fract(gl_FragCoord.y/3.));                      // 極淡掃描線
        c+=(hash(gl_FragCoord.xy*.013+fract(t))-.5)*.022;                   // 顆粒，同時防色帶
        c*=1.-.42*smoothstep(.55,1.25,length((uv-.5)*vec2(1.15,1.)*1.55));
        o=vec4(pow(max(c,0.),vec3(.86)),1); }`,
  };

  function program(src) {
    const p = gl.createProgram();
    for (const [type, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, HEAD + src]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    const loc = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const u = gl.getActiveUniform(p, i); loc[u.name] = gl.getUniformLocation(p, u.name); }
    return { p, loc };
  }
  let prog;
  try { prog = Object.fromEntries(Object.entries(FRAG).map(([k, s]) => [k, program(s)])); }
  catch (err) { console.warn("flow: shader failed, using still image", err); return; }
  gl.bindVertexArray(gl.createVertexArray());

  const target = (w, h, inner, fmt) => {
    const tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, fmt, gl.HALF_FLOAT, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h };
  };
  const pair = (...a) => { const q = { a: target(...a), b: target(...a), swap() { [q.a, q.b] = [q.b, q.a]; } }; return q; };
  const drop = (q) => q && [q.a || q, q.b].filter(Boolean).forEach((x) => { gl.deleteTexture(x.tex); gl.deleteFramebuffer(x.fb); });

  const narrow = matchMedia("(max-width: 900px), (max-aspect-ratio: 115/100)");   // 和 styles.css 的直式版面同一條件
  let stacked = false;
  let vel, prs, dye, crl, div, A = 1.6, time = 40, scale = 1, iterations = 26;
  const chip = { x: 0, y: 0, H: 0.15, ang: 0.4, om: 0 };
  const ptr = { x: -9, y: -9, dx: 0, dy: 0 };

  function layout() {
    const w = hero.clientWidth, h = hero.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 1.5) * scale;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    A = w / h;
    stacked = narrow.matches;
    const wide = !stacked;
    chip.x = A * (wide ? (A < 1.5 ? 0.71 : 0.655) : 0.42); chip.y = wide ? 0.47 : 0.23; chip.H = wide ? 0.152 : Math.min(0.1, A * 0.19);
    [vel, prs, dye, crl, div].forEach(drop);
    const n = wide ? 200 : 260, m = Math.round(n * A);
    const dh = Math.min(1000, canvas.height), dw = Math.round(dh * A);
    vel = pair(m, n, gl.RG16F, gl.RG); prs = pair(m, n, gl.R16F, gl.RED); dye = pair(dw, dh, gl.R16F, gl.RED);
    crl = target(m, n, gl.R16F, gl.RED); div = target(m, n, gl.R16F, gl.RED);
    gl.bindFramebuffer(gl.FRAMEBUFFER, vel.a.fb); gl.clearColor(SPEED, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  function pass(name, out, inputs, dt, extra) {
    const { p, loc } = prog[name];
    const w = out ? out.w : canvas.width, h = out ? out.h : canvas.height;
    gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.fb : null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(p);
    gl.uniform2f(loc.res, w, h); gl.uniform2f(loc.C, chip.x, chip.y);
    gl.uniform1f(loc.A, A); gl.uniform1f(loc.t, time); gl.uniform1f(loc.dt, dt);
    gl.uniform1f(loc.ang, chip.ang); gl.uniform1f(loc.om, chip.om); gl.uniform1f(loc.H, chip.H);
    let i = 0;
    for (const k in inputs) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, inputs[k].tex); gl.uniform1i(loc[k], i++); }
    if (extra) extra(loc);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function step(dt) {
    time += dt;
    const next = 0.42 + 0.3 * Math.sin(time * 0.13);
    chip.om = (next - chip.ang) / dt; chip.om = Math.max(-0.2, Math.min(0.2, chip.om)); chip.ang = next;
    pass("velocity", vel.b, { vel: vel.a }, dt, (l) => { gl.uniform4f(l.ptr, ptr.x, ptr.y, 0, 0); gl.uniform2f(l.push, ptr.dx, ptr.dy); }); vel.swap();
    ptr.dx *= 0.8; ptr.dy *= 0.8;
    pass("curl", crl, { vel: vel.a }, dt);
    pass("confine", vel.b, { vel: vel.a, crl }, dt); vel.swap();
    pass("diverge", div, { vel: vel.a }, dt);
    for (let i = 0; i < iterations; i++) { pass("pressure", prs.b, { prs: prs.a, div }, dt); prs.swap(); }
    pass("project", vel.b, { vel: vel.a, prs: prs.a }, dt); vel.swap();
    pass("ink", dye.b, { vel: vel.a, dye: dye.a }, dt); dye.swap();
  }
  const draw = () => pass("show", null, { vel: vel.a, dye: dye.a }, 0, (l) => {
    gl.uniform2f(l.dres, dye.a.w, dye.a.h); gl.uniform1f(l.px, 1 / canvas.height); gl.uniform1f(l.quiet, stacked ? 0.2 : 0.17); gl.uniform1f(l.stacked, +stacked);
  });

  addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    if (e.clientY > r.bottom || !vel) return;
    const x = (e.clientX - r.left) / r.height, y = 1 - (e.clientY - r.top) / r.height;
    if (ptr.x > -5) {
      const lim = (v) => Math.max(-0.09, Math.min(0.09, v));
      ptr.dx = lim(ptr.dx + (x - ptr.x) * 0.9); ptr.dy = lim(ptr.dy + (y - ptr.y) * 0.9);
    }
    ptr.x = x; ptr.y = y;
  }, { passive: true });

  /* 先在背景跑一段讓渦流成形，再從靜態圖淡入 */
  let warm = 0, visible = true, last = 0, slow = 0, frames = 0, raf = 0;
  const WARM = 420;
  const running = () => visible && !document.hidden && !document.documentElement.hasAttribute("data-paused") && !reduced.matches;
  function tick(now) {
    raf = 0;
    if (!running()) { last = 0; return; }
    raf = requestAnimationFrame(tick);
    if (warm < WARM) {
      for (let i = 0; i < 12; i++, warm++) step(1 / 30);
      if (warm >= WARM) { draw(); hero.classList.add("live"); }
      return;
    }
    const gap = last ? now - last : 16.7; last = now;
    step(Math.min(gap, 34) / 1000);
    draw();
    // 太慢就降解析度；降兩次還是慢，就停在目前畫面
    slow += gap > 38 && gap < 400 ? 1 : 0;   // 手機省電模式固定 30 fps，不算慢
    if (++frames === 120) {
      if (slow > 70) {
        if (scale > 0.55) { scale *= 0.7; iterations = 18; layout(); warm = 0; hero.classList.remove("live"); }
        else { cancelAnimationFrame(raf); visible = false; watch.disconnect(); }
      }
      slow = frames = 0;
    }
  }
  const wake = () => { if (!raf && running()) { last = 0; raf = requestAnimationFrame(tick); } };
  const watch = new IntersectionObserver(([x]) => { visible = x.isIntersecting; wake(); });
  layout();
  gl.bindFramebuffer(gl.FRAMEBUFFER, vel.a.fb);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return;   // 保留靜態圖
  watch.observe(hero);
  document.addEventListener("visibilitychange", wake);
  document.addEventListener("motionchange", wake);
  let timer, size = `${hero.clientWidth}x${hero.clientHeight}`;
  new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => {
    const s = `${hero.clientWidth}x${hero.clientHeight}`; if (s === size) return;
    size = s; layout(); warm = 0; hero.classList.remove("live"); wake();
  }, 200); }).observe(hero);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); visible = false; hero.classList.remove("live"); });
})();

/* 深色區塊的波紋線：真的在起伏，游標經過會推開 */
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  document.querySelectorAll("canvas.lines").forEach((c) => {
    const ctx = c.getContext("2d"), host = c.parentElement;
    const m = { x: -999, y: -999, f: 0 };
    let on = false, w = 0, h = 0, t = 20, timer = 0;
    const fit = () => { const d = Math.min(devicePixelRatio || 1, 1.5); w = host.clientWidth; h = host.clientHeight; c.width = w * d; c.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); draw(); };
    function draw() {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = getComputedStyle(c).color; ctx.lineWidth = 1;
      for (let y = 9, i = 0; y < h; y += 18, i++) {
        ctx.globalAlpha = 0.1 + 0.16 * (0.5 + 0.5 * Math.sin(i * 0.21 - t * 0.25));
        ctx.beginPath();
        for (let x = 0; x <= w + 16; x += 16) {
          const dx = x - m.x, dy = y - m.y;
          const lift = m.f * 16 * Math.sign(dy || 1) * Math.exp(-(dx * dx + dy * dy) / 9000);
          const v = y + 3.4 * Math.sin(x * 0.021 + i * 0.5 - t * 0.7) + 5 * Math.sin(x * 0.0045 - i * 0.12 + t * 0.32) + lift;
          x ? ctx.lineTo(x, v) : ctx.moveTo(x, v);
        }
        ctx.stroke();
      }
    }
    const loop = () => { if (document.hidden || document.documentElement.hasAttribute("data-paused")) return; t += 1 / 30; m.f *= 0.965; draw(); };
    host.addEventListener("pointermove", (e) => { const r = host.getBoundingClientRect(); m.x = e.clientX - r.left; m.y = e.clientY - r.top; m.f = Math.min(1, m.f + 0.12); }, { passive: true });
    new ResizeObserver(fit).observe(host);
    new IntersectionObserver(([x]) => {
      on = x.isIntersecting && !still.matches; clearInterval(timer); if (on) timer = setInterval(loop, 33);
    }).observe(host);
  });
})();
