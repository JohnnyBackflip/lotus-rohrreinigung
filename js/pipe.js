/* Kamerafahrt durch das Rohr. Der Scrollweg steuert die Kamera:
   0 Einstieg, 1 Verstopfung, 2 Riss, 3 Kurzliner, 4 Rückstauklappe, 5 Licht am Ende. */
(() => {
  const cv = document.getElementById('pipe'), ride = document.getElementById('leistungen');
  const arts = [...ride.querySelectorAll('article')], bars = [...document.querySelectorAll('#track li')];
  const osdM = document.getElementById('osd-m'), osdT = document.getElementById('osd-t');
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });

  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FS = `
precision highp float;
uniform vec2 R,C; uniform float T,P,Z,ZF,ZL,A;
const float ZK=52.;            // Rückstauklappe
const float ZE=66.;            // Rohrende
vec2 path(float z){ return vec2(sin(z*.10)*1.5+sin(z*.041+1.)*1.8, cos(z*.083)*.75); }
float hash(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return noise(p)*.55+noise(p*2.1+3.)*.28+noise(p*4.3+7.)*.17; }
// Ablagerung: 0 sauber, 1 stark; der Wasserstrahl räumt bis ZF auf
float grime(float z){ float g=.42+.12*sin(z*1.7)+1.25*exp(-pow((z-16.8)*.50,2.)); return g*smoothstep(ZF-.5,ZF+1.3,z)*(1.-smoothstep(24.,27.,z)); }
float level(float z){ return -.80+.10*smoothstep(ZF,ZF-3.,z)*(1.-smoothstep(27.,30.,z))+.13*smoothstep(44.,49.,z)+.12*grime(z); }
float liner(float z){ return smoothstep(ZL+.10,ZL-.10,z)*step(30.,z); }

float wall(vec3 p,vec2 q){
  float r=length(q), g=grime(p.z), k=1.;
  if(g>.01&&r>.02){ float n=sin(q.x*7.+p.z*1.9)*sin(q.y*6.-p.z*2.3)*.5+.5; float m=noise(vec3(q*2.6,p.z*1.7)); float m2=noise(vec3(q*6.,p.z*4.)); k-=g*(.10+.52*m*m+.12*n+.13*m2+.20*smoothstep(.2,-1.,q.y)); }
  k-=.045*liner(p.z)+.05*exp(-pow((p.z-ZL)*5.,2.))*step(30.5,ZL);
  return k-r;
}
float flap(vec3 p,vec2 q){
  vec3 e=vec3(q.x,q.y-.93,p.z-ZK); float c=cos(A),s=sin(A); e.yz=mat2(c,-s,s,c)*e.yz;
  float d=max(length(e.xy+vec2(0,.93))-.90,abs(e.z)-.045);
  float hinge=max(length(e.yz)-.085,abs(e.x)-.36); float col=max(abs(p.z-ZK-.16)-.07,.80-length(q)); return min(min(d,hinge),col)*.9;
}
float hose(vec3 p,vec2 q){
  vec2 o=q-vec2(.05+.10*sin(p.z*.9),-.52+.05*sin(p.z*1.3)); float e=ZF-1.5;
  float a=max(length(o)-.045,p.z-e), b=max(length(o)-.13*smoothstep(e+.55,e+.1,p.z)-.02,abs(p.z-e-.1)-.45); return min(a,b)*.8;
}
// Material: 1 Wand, 2 Wasser, 3 Klappe, 4 Schlauch
float map(vec3 p,out float m){
  vec2 q=p.xy-path(p.z); float d=wall(p,q); m=1.;
  float wv=sin(p.z*5.-T*5.)*.012+sin(q.x*9.+p.z*3.-T*3.)*.010; float w=q.y-level(p.z)-wv*.8; if(w<d){d=w;m=2.;}
  if(abs(p.z-ZK)<1.6){ float k=flap(p,q); if(k<d){d=k;m=3.;} }
  if(ZF<25.5&&p.z<ZF+.2){ float s=hose(p,q); if(s<d){d=s;m=4.;} }
  return d;
}
float crack(vec3 p,vec2 q,float c0,float a0,float len){
  float a=atan(q.y,q.x), u=(p.z-c0)/len; if(abs(u)>1.) return 0.;
  float l=a0+(noise(vec3(p.z*1.1,c0,1.))-.5)*.55+(noise(vec3(p.z*4.5,c0,4.))-.5)*.13+(noise(vec3(p.z*14.,c0,2.))-.5)*.035;
  float w=.060*(1.-u*u)*(.35+1.1*noise(vec3(p.z*3.,1.,c0))); w+=.13*exp(-pow((p.z-c0+.35)*4.5,2.))*(.6+.6*noise(vec3(q*9.,p.z*6.))); float k=smoothstep(w,w*.55,abs(a-l));
  float s=p.z-c0; float l2=l+s*.62+(noise(vec3(p.z*5.,c0,9.))-.5)*.10*s; k=max(k,smoothstep(.030,.012,abs(a-l2)/(1.2-s/len))*step(0.,s)*step(s,len*.75)); float l3=l-(s+.6)*.5; k=max(k,smoothstep(.024,.010,abs(a-l3))*step(-.6,s)*step(s,len*.3));
  return k;
}
float GD=1.;
vec3 wallCol(vec3 p,vec2 q,out float gl){
  float a=atan(q.y,q.x), g=grime(p.z), li=liner(p.z);
  float n=fbm(vec3(q*3.,p.z*1.3)), st=noise(vec3(q*7.,p.z*.6));
  vec3 clay=mix(vec3(.74,.44,.32),vec3(1.,.72,.56),n); clay*=.80+.34*st; clay=mix(clay,vec3(.52,.32,.27),smoothstep(-.45,-.85,q.y)*.6);
  float seg=floor(p.z/3.+.5); clay*=mix(.86+.26*hash(vec3(seg,2.,5.)),1.,step(90.,GD));
  float j=1.5-abs(fract(p.z/3.)-.5)*3., bl=.006+.010*min(GD,9.), jo=step(GD,90.); clay*=1.-.78*jo*smoothstep(.055+bl,.055-bl,j)+.20*jo*smoothstep(.10+bl,.10-bl,abs(j-.13)); 
  float ck=crack(p,q,28.3,2.75,2.0)+crack(p,q,37.,.4,1.7)+crack(p,q,40.5,2.2,1.9)+crack(p,q,43.5,-.35,1.4);
  clay=mix(clay,vec3(.015,.004,.02),clamp(ck,0.,1.));
  vec3 lin=vec3(.72,.53,.95)*(.93+.07*sin(p.z*22.+sin(a*6.)*.4)); lin=mix(lin,vec3(.80,.63,.97),.4+.4*n);
  vec3 gr=mix(vec3(.16,.105,.085),vec3(.78,.62,.42),pow(fbm(vec3(q*5.,p.z*3.)),2.2)*1.3);
  vec3 c=mix(clay,lin,li); float gm=smoothstep(.02,.14,g+.10*(n-.5)*step(.01,g)); c=mix(c,gr,gm);
  gl=mix(mix(.55,1.25,li),.75,gm); return c;
}
vec3 shade(vec3 p,vec3 rd,vec3 n,float m,float dist){
  vec2 q=p.xy-path(p.z); float g=.6; vec3 c; GD=dist;
  if(m<1.5) c=wallCol(p,q,g);
  else if(m<3.5){ vec3 e=vec3(q.x,q.y-.93,p.z-ZK); float cc=cos(A),s=sin(A); e.yz=mat2(cc,-s,s,cc)*e.yz; float r=length(e.xy+vec2(0,.93)); c=mix(vec3(.40,.17,.66),vec3(.70,.60,.80),smoothstep(.76,.78,r)); c*=1.-.45*smoothstep(.02,.0,abs(abs(e.x)-.3)-.012)*step(r,.76); c=mix(c,vec3(1.,.77,.32),step(length(e.yz),.10)); if(abs(p.z-ZK-.16)<.10&&length(q)>.78) c=vec3(.62,.50,.76); g=1.; }
  else { c=mix(vec3(1.,.77,.32),vec3(.9,.9,.95),step(ZF-1.95,p.z)); g=1.; }
  float df=max(dot(n,-rd),0.), at=1./(1.+dist*dist*.005);
  vec3 h=normalize(-rd+vec3(0.,.25,-.05)); float sp=pow(max(dot(n,h),0.),42.)*g;
  vec3 o=c*(.34+.62*df+.58*(1.-df))*at*vec3(1.04,.98,1.08)+vec3(1.,.93,1.)*sp*.40*at;
  // Licht vom Rohrende
  o+=c*vec3(1.,.86,1.)*1.5*smoothstep(ZE-24.,ZE,p.z)*(.35+.65*max(n.z*.5+.5,0.));
  // Schein der Linerkante
  o+=vec3(.95,.55,1.)*.85*exp(-abs(p.z-ZL)*3.2)*step(30.5,ZL)*step(ZL,48.4);
  // Messlinie der Inspektion
  float sc=Z+1.4+mod(T*2.4,8.); o=mix(o,vec3(.50,.20,.82),1.0*smoothstep(.07,.02,abs(p.z-sc))*smoothstep(1.35,1.7,P)*(1.-smoothstep(2.35,2.6,P))*(1.-smoothstep(5.,8.,sc-Z)));
  return o;
}
vec3 nrm(vec3 p,float e){ float m; vec2 k=vec2(1.,-1.); return normalize(k.xyy*map(p+k.xyy*e,m)+k.yyx*map(p+k.yyx*e,m)+k.yxy*map(p+k.yxy*e,m)+k.xxx*map(p+k.xxx*e,m)); }
void main(){
  vec2 u=(gl_FragCoord.xy-.5*R)/R.y-C;
  vec2 pc=path(Z); vec3 ro=vec3(pc+vec2(0.,.10+.012*sin(T*1.3)),Z); vec3 ta=vec3(path(Z+3.2)*.75+path(Z+7.)*.25,Z+3.2);
  vec3 f=normalize(ta-ro), r=normalize(cross(vec3(0,1,0),f)), up=cross(f,r); float roll=.05*sin(Z*.4);
  u=mat2(cos(roll),-sin(roll),sin(roll),cos(roll))*u;
  vec3 rd=normalize(f*.92+r*u.x+up*u.y);
  float t=.02,m=0.,mm,d; bool hit=false;
  for(int i=0;i<84;i++){ vec3 p=ro+rd*t; d=map(p,mm); if(d<.0018*(1.+t)){hit=true;m=mm;break;} t+=d*.82; if(p.z>ZE||t>34.) break; }
  vec3 fog=vec3(.34,.20,.40), c=fog; vec3 p=ro+rd*t;
  if(hit){
    vec3 n=nrm(p,.004+.0012*t);
    if(m>1.5&&m<2.5){
      vec2 q=p.xy-path(p.z); float ff=1./(1.+t*.35);
      vec2 wg=vec2(0.); vec3 w3=vec3(q.x*5.,p.z*1.7-T*3.2,T*.5); float e0=fbm(w3); wg.x=(fbm(w3+vec3(.35,0,0))-e0)*.62; wg.y=(fbm(w3+vec3(0,.35,0))-e0)*.75;
      wg+=vec2(cos(q.x*17.+sin(p.z*2.-T*3.)*2.),cos(p.z*8.-T*7.+sin(q.x*8.)))*.022;
      vec3 wn=normalize(vec3(-wg.x*ff,1.,-wg.y*ff)), rr=reflect(rd,wn); rr.y=sqrt(rr.y*rr.y+.012);
      float qa=dot(rr.xy,rr.xy),qb=dot(q,rr.xy),qc=dot(q,q)-1.; float t2=min((-qb+sqrt(max(qb*qb-qa*qc,0.)))/qa,14.);
      vec3 p2=vec3(q+rr.xy*t2,p.z+rr.z*t2); p2.xy*=min(1.,1./length(p2.xy)); GD=100.; float gg; vec3 rc=wallCol(p2,p2.xy,gg)*1.05/(1.+(t+t2)*(t+t2)*.005)+vec3(1.,.93,1.)*smoothstep(ZE-16.,ZE,p2.z)*.9;
      rc+=vec3(.95,.55,1.)*.35*exp(-abs(p2.z-ZL)*1.6)*step(30.5,ZL)*step(ZL,48.4);
      float fr=.16+.84*pow(1.-max(dot(wn,-rd),0.),3.); float dirt=clamp(grime(p.z)*2.+smoothstep(ZF-1.,ZF+1.,p.z)*step(p.z,26.),0.,1.);
      vec3 bed=wallCol(vec3(q.x,-.97,p.z),vec2(q.x,-.97),gg)*vec3(.55,.45,.85)*(1.-dirt*.8);
      vec3 body=mix(mix(vec3(.36,.30,.66),bed,.42),vec3(.20,.14,.12),dirt); c=mix(body*1.6/(1.+t*t*.005),rc,fr);
      vec3 h=normalize(-rd+vec3(0,.6,.2)); c+=vec3(1.,.95,1.)*pow(max(dot(wn,h),0.),140.)*1.1/(1.+t*t*.04);
      float edge=1.-smoothstep(0.,.06,sqrt(max(1.-q.y*q.y,0.))-abs(q.x)); c+=vec3(.55,.45,.7)*edge*.10/(1.+t*t*.05);
    } else c=shade(p,rd,n,m,t);
  }
  float zz=ro.z+rd.z*t;
  c=mix(c,fog,1.-exp(-max(t-4.,0.)*.036*(1.-smoothstep(ZE-26.,ZE-6.,zz))));
  c=mix(c,vec3(1.,.955,1.),clamp(smoothstep(ZE-13.,ZE-1.,zz)+step(ZE-.1,zz),0.,1.));
  // Wasserstrahl der Spüldüse
  float on=smoothstep(.35,.62,P)*(1.-smoothstep(1.52,1.74,P));
  if(on>0.&&zz>ZF-1.1){ float tz=(ZF-1.-ro.z)/rd.z; if(tz>0.){ float acc=0.; for(int i=0;i<7;i++){ float ti=tz+float(i)*.26/rd.z; if(ti>t+.15) break; vec3 pj=ro+rd*ti; vec2 q=pj.xy-path(pj.z)-vec2(.05,-.42); float s=float(i)*.26, rad=length(q); float a=atan(q.y,q.x);
      float ray=pow(noise(vec3(cos(a)*7.,sin(a)*7.,s*2.-T*13.)),2.4); acc+=ray*smoothstep(.20+s*.85,.02,abs(rad-s*.55))*(1.-s*.42); }
      c+=vec3(.95,.86,1.)*acc*on*.85; c+=vec3(.75,.5,1.)*on*.20*exp(-max(t-tz,0.)*.8)*step(tz,t); } }
  c*=1.-.05*dot(u,u)*(1.-smoothstep(4.3,4.9,P));
  c=c/(1.+c*.18)*1.12; c=pow(clamp(c,0.,1.),vec3(.76));
  c=mix(c,vec3(1.,.957,1.),smoothstep(4.55,4.98,P));
  c+=(hash(vec3(gl_FragCoord.xy,T))-.5)*.022;
  gl_FragColor=vec4(c,1.);
}`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(o)); return null; } return o; };
  let U = {};
  if (gl) {
    const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS), pr = v && f && gl.createProgram();
    if (pr) { gl.attachShader(pr, v); gl.attachShader(pr, f); gl.linkProgram(pr); }
    if (!pr || !gl.getProgramParameter(pr, gl.LINK_STATUS)) gl = null;
    else {
      gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      for (const n of ['R', 'C', 'T', 'P', 'Z', 'ZF', 'ZL', 'A']) U[n] = gl.getUniformLocation(pr, n);
    }
  }
  if (!gl) cv.style.display = 'none';

  const mix = (a, b, t) => a + (b - a) * t, cl = (t, a = 0, b = 1) => Math.min(b, Math.max(a, t)), ss = (a, b, t) => { t = cl((t - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lerpList = (l, p) => { const i = cl(Math.floor(p), 0, l.length - 2); return mix(l[i], l[i + 1], cl(p - i)); };
  const stops = [8.2, 14.4, 25.4, 34, 47.6, 60];          // Kameraposition je Kapitel
  let scale = Math.min(devicePixelRatio || 1, 1.25), shown = false, raf = 0, p = 0, goal = 0, last = 0, slow = 16, frames = 0, dirty = true, marks = [], vh = 0;

  function measure() {
    vh = cv.parentNode.clientHeight; const top = ride.getBoundingClientRect().top + scrollY, mob = innerWidth <= 900;
    marks = arts.map(a => a.offsetTop + a.parentNode.offsetTop + a.offsetHeight / 2 - vh / 2 + top + (mob ? a.offsetHeight * .1 : 0)); marks[0] = Math.min(marks[0], top);
    marks.push(top + ride.offsetHeight - vh * .62);
    if (gl) { cv.width = Math.round(cv.clientWidth * scale); cv.height = Math.round(cv.clientHeight * scale); gl.viewport(0, 0, cv.width, cv.height); }
    dirty = true; read();
  }
  function read() {
    const y = scrollY; let i = 0; while (i < marks.length - 2 && y > marks[i + 1]) i++;
    let k = cl((y - marks[i]) / (marks[i + 1] - marks[i])); if (i > 0 && i < 4) k = mix(k, ss(0, 1, k), .6);      // an jedem Kapitel kurz verweilen
    goal = cl(i + k, 0, 5); if (still) goal = Math.round(goal);
    if (shown && !raf) go();
  }
  const stage = cv.parentNode;
  function hud() {
    stage.style.setProperty('--out', (1 - ss(4.35, 4.8, p)).toFixed(3));
    const n = cl(Math.round(p), 0, 4), z = lerpList(stops, p);
    osdM.textContent = z.toFixed(1).replace('.', ',') + ' m'; osdT.textContent = arts[n].dataset.osd || 'Einstieg';
    bars.forEach((b, i) => b.style.setProperty('--f', cl(p - i + .5).toFixed(2)));
  }
  function draw(T) {
    if (!gl) return; const w = cv.width, h = cv.height, mob = innerWidth <= 900;
    gl.uniform2f(U.R, w, h); gl.uniform2f(U.C, mob ? 0 : Math.min(.32, w / h * .165), mob ? .17 : -.03); gl.uniform1f(U.T, T); gl.uniform1f(U.P, p);
    const z = lerpList(stops, p); gl.uniform1f(U.Z, z);
    gl.uniform1f(U.ZF, mix(13.3, 27.5, ss(.2, 1.8, p)));
    gl.uniform1f(U.ZL, p < 2.2 ? 30 : mix(30, 48.5, ss(2.35, 3.5, p)));
    gl.uniform1f(U.A, mix(.10, 1.42, ss(3.75, 4.45, p)) + Math.sin(T * 1.6) * .05 * (1 - ss(4.1, 4.5, p)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(n) {
    raf = 0; const dt = Math.min(n - last, 400); last = n;
    p += (goal - p) * (still ? 1 : 1 - Math.exp(-dt / 130)); if (Math.abs(goal - p) < .0004) p = goal;
    hud(); draw(still ? 2 : n / 1000 % 600); dirty = false;
    if (dt < 390 && ++frames > 16) { slow = slow * .9 + dt * .1; if (slow > 32 && scale > .42) { scale *= .8; frames = 0; slow = 16; measure(); } }
    const lame = scale <= .42 && slow > 60;             // sehr langsame Geräte: nur beim Scrollen zeichnen
    if (shown && !document.hidden && !(still && p === goal) && !(lame && p === goal)) raf = requestAnimationFrame(loop);
  }
  const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  addEventListener('scroll', read, { passive: true });
  new ResizeObserver(measure).observe(ride); addEventListener('resize', measure);
  new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (shown) { measure(); go(); } }, { rootMargin: '10% 0px' }).observe(ride);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && shown) go(); });
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; cv.style.display = 'none'; });
  measure();
})();
