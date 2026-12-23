/* Startbild: das Logo steht auf einer Wasserfläche und spiegelt sich darin.
   Eigener WebGL-Shader, keine Bibliothek. Ohne WebGL bleibt das Logo als Bild stehen. */
(() => {
  const cv = document.getElementById('water'), hero = document.getElementById('start'), spot = document.getElementById('bloom');
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const gl = cv && cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return;

  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `
precision highp float;
uniform vec2 R; uniform float T, H, B; uniform vec4 L; uniform vec4 D[10]; uniform vec3 F; uniform sampler2D S;
const vec3 VIO=vec3(.549,.263,.812), DEEP=vec3(.085,.028,.15);
// Himmel über dem Wasser, y in Bildhöhen nach unten
vec3 sky(vec2 p){
  float h=clamp((H-p.y)/H,0.,1.);
  vec3 c=mix(vec3(1.,.86,.985),vec3(1.,.965,1.),smoothstep(0.,.42,h));
  c=mix(c,vec3(1.),smoothstep(.35,1.,h));
  float d=length((p-vec2(L.x,H-.16))*vec2(.8,1.15));
  c+=vec3(.12,.07,.02)*exp(-d*d*9.);
  c=mix(c,vec3(1.,.80,.90),.34*exp(-h*13.));
  return min(c,1.);
}
vec4 logo(vec2 p){
  vec2 u=(p-vec2(L.x-L.z*.5,B+L.w*.0561-L.w))/L.zw;
  if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) return vec4(0.);
  return texture2D(S,u);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R.y;
  float asp=R.x/R.y; vec3 c;
  float w=smoothstep(-.0012,.0012,p.y-H);
  c=sky(p);
  if(w>0.){
    float dy=max(p.y-H,.0016), z=1./dy; vec2 q=vec2((p.x-L.x)*z,z);
    float fade=1./(1.+z*z*.0042);
    // ruhige Dünung
    vec2 g=vec2(0.);
    g+=vec2(.8,.6)*cos(dot(q,vec2(.8,.6))*2.1+T*1.0)*.020;
    g+=vec2(-.5,.86)*cos(dot(q,vec2(-.5,.86))*3.3+T*1.3)*.017;
    g+=vec2(.2,.98)*cos(dot(q,vec2(.2,.98))*6.1-T*1.9+sin(q.x*1.4))*.013;
    g+=vec2(-.9,.44)*cos(dot(q,vec2(-.9,.44))*9.2+T*2.4+sin(q.y*1.1)*1.3)*.008;
    // Ringe von Tropfen und Zeiger
    for(int i=0;i<10;i++){
      float a=T-D[i].z; if(D[i].w<=0.||a<0.||a>5.) continue;
      vec2 e=q-D[i].xy; float r=length(e)+.001, fr=a*1.55;
      float en=exp(-pow((r-fr*.72)/(.32+a*.34),2.))*exp(-a*.85);
      g+=e/r*cos((r-fr)*11.)*en*D[i].w*.17;
    }
    g*=fade;
    vec2 m=vec2(p.x+g.x*(.10+dy*1.1), 0.);
    float bend=g.y*(.16+dy*1.3);
    vec3 rf=sky(vec2(m.x,H-dy*.9+bend));
    float near=smoothstep(0.,.11,p.y-B);
    vec4 lr=logo(vec2(mix(p.x,m.x,.25+.75*near),2.*B-p.y+bend*(.12+.88*near)));
    float below=smoothstep(B-.001,B+.001,p.y);
    rf=mix(rf,lr.rgb,lr.a*below*.92);
    float ct=clamp(dy*1.55-g.y*1.7,0.,1.);
    float fr=mix(.05,1.,pow(1.-ct,3.6));
    vec3 body=mix(VIO*.92,DEEP,smoothstep(.02,.40,dy-g.y*.5));
    body+=VIO*.35*clamp(g.x+g.y,0.,.2)*3.;
    vec3 wc=mix(body,rf,fr);
    float sp=pow(clamp(1.-abs(g.x*2.2)-abs(g.y+.035-dy*.05)*9.,0.,1.),7.);
    wc+=vec3(1.,.93,1.)*sp*.10*smoothstep(.02,.2,dy)*exp(-abs(p.x-L.x)*1.7);
    c=mix(c,wc,w);
  }
  // fallender Tropfen
  if(F.z>0.){
    vec2 e=(p-F.xy)/F.z; e.y=e.y>0.?e.y:e.y*.62; float d=length(e);
    float k=smoothstep(1.,.82,d); vec3 dc=mix(vec3(.93,.72,1.),VIO,smoothstep(0.,.85,d)); dc+=smoothstep(.36,.1,length(e-vec2(-.3,-.25)));
    c=mix(c,min(dc,1.),k*.95);
  }
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/255.;
  gl_FragColor=vec4(c,1.);
}`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(o)); return null; } return o; };
  const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS); if (!v || !f) return;
  const pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const n of ['R', 'T', 'H', 'B', 'L', 'D', 'F', 'S']) U[n] = gl.getUniformLocation(pr, n);

  /* Logo als Textur: Blütenblätter aus dem Original, einzeln drehbar */
  const tc = document.createElement('canvas'); let K = 1; spot.append(tc);   // zugleich sichtbares Logo und Textur für die Spiegelung
  const x = tc.getContext('2d'), CX = 705, CY = 736;
  const half = [ // je Blatt: zwei Kanten als Bézierkurve, linke Seite; rechts gespiegelt
    { a: [[111, 409], [191, 683], [378, 803], [696, 739]], b: [[125, 405], [359, 360], [609, 398], [702, 733]], r: 58 },
    { a: [[336, 148], [281, 369], [291, 613], [690, 733]], b: [[339, 142], [602, 213], [812, 379], [704, 734]], r: 28 },
    { a: [[700, 61], [492, 263], [441, 484], [704, 737]], b: null, r: 0 }];
  const word = new Image(); let wordOk = false;
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : 1 - Math.pow(1 - t, 4);
  function petal(p, dir, k, a, line) {
    if (k <= 0) return;
    x.save(); x.translate(CX, CY); x.scale(dir, 1); x.rotate(p.r * (1 - k) * Math.PI / 180); const s = .35 + .65 * k; x.scale(s * (.55 + .45 * k), s); x.translate(-CX, -CY);
    const m = q => [2 * CX - q[0], q[1]], A = p.a, Q = p.b || p.a.map(m);
    x.beginPath(); x.moveTo(...A[3]); x.bezierCurveTo(...A[2], ...A[1], ...A[0]); x.lineTo(...Q[0]); x.bezierCurveTo(...Q[1], ...Q[2], ...Q[3]); x.closePath();
    x.globalAlpha = a;
    const g = x.createLinearGradient(0, 60, 0, 740); g.addColorStop(0, 'rgba(255,255,255,.62)'); g.addColorStop(1, 'rgba(255,179,255,.30)');
    if (line) { x.lineWidth = 31.5; x.lineJoin = x.lineCap = 'round'; x.strokeStyle = '#8C43CF'; x.stroke(); } else { x.fillStyle = g; x.fill(); }
    x.restore();
  }
  function paint(t) {
    x.setTransform(K, 0, 0, K, 0, 0); x.clearRect(0, 0, 1400, 945);
    // erst alle Flächen, dann bleibt die Linienzeichnung wie im Logo
    for (const line of [0, 1]) half.forEach((p, i) => { const k = ease((t - .1 - (2 - i) * .22) / 1.5), a = Math.min(1, k * 3); petal(p, 1, k, a, line); if (p.b) petal(p, -1, k, a, line); });
    if (wordOk) { x.globalAlpha = Math.max(0, Math.min(1, (t - 1.3) / .7)); x.drawImage(word, 0, 0, 1400, 945); x.globalAlpha = 1; }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc);
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);

  let w = 0, h = 0, geo = null, scale = Math.min(devicePixelRatio || 1, 1.5), shown = true, raf = 0, t0 = performance.now(), T = 0, last = 0, done = false, slow = 0, frames = 0;
  const drops = new Float32Array(40); let di = 0;
  function size() {
    const r = hero.getBoundingClientRect(), b = spot.getBoundingClientRect(), img = spot.querySelector('img').getBoundingClientRect();
    w = r.width; h = r.height; cv.width = Math.round(w * scale); cv.height = Math.round(h * scale); gl.viewport(0, 0, cv.width, cv.height);
    // Logo-Datei ist beschnitten (40 28 1326 896), die Textur zeigt die ganze Fläche 1400 x 945
    const lw = img.width * 1400 / 1326, lh = lw * 945 / 1400, base = (img.bottom - r.top - img.height * .036) / h;
    geo = { cx: (img.left - r.left + img.width * 660 / 1326) / h, lw: lw / h, lh: lh / h, base, hz: base - Math.min(.05, lh / h * .12) };
    const tw = Math.round(Math.min(lw * Math.min(devicePixelRatio || 1, 2), 1600)); if (tc.width !== tw) { tc.width = tw; tc.height = Math.round(tw * 945 / 1400); K = tw / 1400; if (done) paint(9); }
  }
  const world = (px, py) => { const dy = py / h - geo.hz; if (dy < .012) return null; const z = 1 / dy; return [(px / h - geo.cx) * z, z]; };
  function drop(px, py, amp) { const q = world(px, py); if (!q || q[1] > 34) return; drops.set([q[0], q[1], T, amp], di * 4); di = (di + 1) % 10; }
  let lx = 0, ly = 0;
  const at = e => { const r = hero.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  hero.addEventListener('pointermove', e => { const [a, b] = at(e); if (Math.hypot(a - lx, b - ly) < 46) return; lx = a; ly = b; drop(a, b, .5); }, { passive: true });
  hero.addEventListener('pointerdown', e => { const [a, b] = at(e); drop(a, b, 1.15); }, { passive: true });

  // Tropfen löst sich von einer Blattspitze
  let fall = null, nextFall = 2.6, tip = 0; const tips = [[.928, .433], [.079, .433], [.767, .157], [.24, .157]];
  function stepFall() {
    if (!fall && T > nextFall) { const q = tips[tip++ % 4], side = q[0] > .5 ? 1 : -1; fall = { x: geo.cx + (q[0] - .5) * geo.lw + side * .004, y: geo.base + geo.lh * (.0561 - 1 + q[1]) + .024, t: T, end: geo.base + .035 + (tip % 3) * .03 }; }
    if (!fall) return [0, 0, 0];
    const a = T - fall.t, grow = Math.min(a / .7, 1), u = Math.max(0, a - .7), y = fall.y + 1.25 * u * u;
    if (y >= fall.end) { drop(fall.x * h, fall.end * h, 1.25); fall = null; nextFall = T + 2.4 + (tip % 3) * .9; return [0, 0, 0]; }
    return [fall.x, y, .0085 * grow * Math.min(1, geo.lw * 1.6 + .35)];
  }
  function draw() {
    gl.uniform2f(U.R, cv.width, cv.height); gl.uniform1f(U.T, T); gl.uniform1f(U.H, geo.hz); gl.uniform1f(U.B, geo.base);
    gl.uniform4f(U.L, geo.cx, 0, geo.lw, geo.lh); gl.uniform4fv(U.D, drops); gl.uniform3f(U.F, ...(still ? [0, 0, 0] : stepFall()));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(n) {
    raf = 0; const dt = n - last; last = n; T = (n - t0) / 1000;
    if (!done) { paint(T); if (T > 2.6 && wordOk) done = true; }
    draw();
    // langsame Geräte: Auflösung senken, statt zu ruckeln
    if (dt < 400 && ++frames > 20) { slow = slow * .92 + dt * .08; if (slow > 30 && scale > .6) { scale *= .8; frames = 0; slow = 16; size(); } }
    if (shown && !document.hidden) raf = requestAnimationFrame(loop);
  }
  const go = () => { if (still) { done = true; paint(9); T = 3; draw(); } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  word.onload = () => { wordOk = true; if (still) go(); }; word.src = 'assets/logo-word.svg';
  size(); document.documentElement.classList.add('gl');
  new ResizeObserver(() => { size(); if (still) go(); }).observe(hero);
  new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (shown) go(); }).observe(hero);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && shown) go(); });
  document.fonts && document.fonts.ready.then(size);
  cv.addEventListener('webglcontextlost', () => { shown = false; document.documentElement.classList.remove('gl'); });
  go();
})();
