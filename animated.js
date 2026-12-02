/* Wonder Backgrounds: WebGL engine (BG) + shared Clay UI kit. Loaded by every page. */
const BG=(()=>{
const T=['Mesh Gradient','Flow Mesh','Burst','Spectral','Light Beam','Curtains','Edge Glow','Smoke','Silk 3D','Mercury 3D','Prismal 3D','Contour','Neon Arcs','Plasma','Aurora','Pixel Dawn','Glass Halo','Portals','Grain Glow'];
const D3=[8,9,10];
const P=[['#1a0030','#7b2ff7','#f107a3','#ffd1f0'],['#001d3d','#0077ff','#38c6f4','#e6f7ff'],['#02150f','#067d52','#2ed38c','#d4f8e6'],['#2b0a00','#c2410c','#fb923c','#ffedd5'],['#12002e','#5b21b6','#a78bfa','#f3e8ff'],['#0b0b14','#e11d48','#fb7185','#fff1f2'],['#031b1d','#0e7490','#22d3ee','#ecfeff'],['#1c1405','#a16207','#facc15','#fef9c3']];
const VS='attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}';
const FS=`precision highp float;uniform vec2 R;uniform float T,S;uniform int K;uniform vec3 A,B,C,D;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.+7.;a*=.5;}return v;}
float HT(vec2 w,float t){return n(w+n(w*1.3+t*.08)*1.4)*.7+n(w*2.1)*.3;}
vec3 nrm(vec2 w,float t){vec2 e=vec2(.035,0.);return normalize(vec3(HT(w-e,t)-HT(w+e,t),HT(w-e.yx,t)-HT(w+e.yx,t),.2));}
vec3 pal(float t){t=clamp(t,0.,1.)*3.;return t<1.?mix(A,B,t):t<2.?mix(B,C,t-1.):mix(C,D,t-2.);}
void main(){vec2 u=gl_FragCoord.xy/R,p=(gl_FragCoord.xy-.5*R)/R.y,q=p+vec2(S*.7,S*.3);float t=T,v=0.;vec3 c=vec3(0.);bool s=false;vec3 L=normalize(vec3(.5,.6,.75));
if(K==0){vec2 w=q*.6;w+=vec2(n(w*2.+t*.15),n(w*2.-t*.15+3.))*1.2;v=n(w*1.5+t*.08)*.7+n(w*3.)*.3;v=smoothstep(.15,.85,v);}
else if(K==1){v=fbm(vec2(q.x+fbm(q*1.5+t*.15),q.y+t*.1))*1.2+u.x*.3-.1;}
else if(K==2){float a=atan(p.y,p.x),r=length(p);v=.5+.5*sin(a*3.+log(r+.02)*3.-t*.6+fbm(q*2.)*3.);}
else if(K==3){float d=length((u-vec2(.5,-.1))*vec2(R.x/R.y,1.));v=.5+.5*sin(6.283*(d*1.2-t*.04+fbm(q*2.)*.25));}
else if(K==4){float x=p.x*.8+p.y*.6+fbm(q*2.+t*.1)*.4-.1*sin(t*.3);v=exp(-x*x*8.)*.85+fbm(q+t*.05)*.25;}
else if(K==5){v=u.y*1.1+fbm(vec2(q.x*4.,t*.15+q.y*.2))*.6-.3;}
else if(K==6){v=u.y*1.4-.2+(fbm(vec2(q.x*3.,t*.2))-.5)*.5;}
else if(K==7){vec2 w=q*2.;v=fbm(w+fbm(w+fbm(w+t*.1)))*1.5-.2;}
else if(K==8){vec3 N=nrm(q*.7,t);float l=dot(N,L);v=l*.85+pow(max(dot(reflect(-L,N),vec3(0.,0.,1.)),0.),24.)*.5-.1;}
else if(K==9){vec3 N=nrm(q*.75,t);v=.5+.5*sin(N.x*7.+N.y*5.+2.);v=pow(v,1.4);}
else if(K==10){vec3 N=nrm(q*.7,t);float l=dot(N,L);vec3 f=.5+.5*cos(6.283*(l*1.3+vec3(0.,.33,.67)+HT(q*.7,t)));c=mix(pal(l),f,.6);s=true;}
else if(K==11){float h=fbm(q*1.5+t*.05);float ln=1.-smoothstep(0.,.05,abs(fract(h*11.)-.5));c=pal(h*.85)+ln*.3;s=true;}
else if(K==12){float d=length(p-vec2(0.,-.55));float r=.5+.5*sin(d*16.-t*.5+fbm(q*2.)*2.);v=.1+.9*pow(r,3.)*(1.-u.y*.5);}
else if(K==13){v=.5+.5*sin(q.x*3.+t*.3+sin(q.y*3.+t*.2)*2.+fbm(q*2.)*3.);}
else if(K==14){float a=fbm(vec2(q.x*2.,t*.1));v=exp(-pow((u.y-.4-a*.4)*3.5,2.))*1.1+fbm(vec2(q.x*8.,q.y*.5+t*.1))*.15;}
else if(K==15){float g=u.y*.8+fbm(q*1.5+t*.05)*.5;vec2 f=fract(gl_FragCoord.xy/(R.y/70.))-.5;c=mix(A*.7,pal(.3+g*.7),step(length(f),g*.55+.08));s=true;}
else if(K==16){float d=length(p);float rg=exp(-pow((d-.28)*9.,2.));v=(rg*1.1+fbm(q*3.+t*.1)*.15*(1.-rg))*smoothstep(.12,.3,d);}
else if(K==17){float a=atan(p.y,p.x),d=length(p);v=pow(.5+.5*sin(d*18.-a*2.+t*.4+fbm(q*2.)*2.),2.);}
else{v=exp(-length(p-vec2(.3*sin(t*.15+q.x),.1))*2.2)+u.y*.2;c=pal(v)+(h(gl_FragCoord.xy*1.3)-.5)*.22;s=true;}
if(!s)c=pal(v);gl_FragColor=vec4(c+(h(gl_FragCoord.xy+t)-.5)*.03,1.);}`;
const rgb=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255);
function mk(cv){const g=cv.getContext('webgl',{preserveDrawingBuffer:true,antialias:false});if(!g)return null;
const sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);return o};
const pr=g.createProgram();g.attachShader(pr,sh(g.VERTEX_SHADER,VS));g.attachShader(pr,sh(g.FRAGMENT_SHADER,FS));g.linkProgram(pr);g.useProgram(pr);
g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),g.STATIC_DRAW);
const l=g.getAttribLocation(pr,'p');g.enableVertexAttribArray(l);g.vertexAttribPointer(l,2,g.FLOAT,false,0,0);
const u=n=>g.getUniformLocation(pr,n);
return(o,t)=>{g.viewport(0,0,cv.width,cv.height);g.uniform2f(u('R'),cv.width,cv.height);g.uniform1f(u('T'),t);g.uniform1f(u('S'),o.s%97);g.uniform1i(u('K'),o.k);['A','B','C','D'].forEach((n,i)=>g.uniform3fv(u(n),rgb(o.c[i])));g.drawArrays(g.TRIANGLES,0,3)}}
let X,dX;
const api={T,P,D3,
items(k){const hs=(h,s,l)=>{s/=100;l/=100;const a=s*Math.min(l,1-l),f=n=>{const q=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(q-3,9-q,1)))).toString(16).padStart(2,'0')};return'#'+f(0)+f(8)+f(4)};
const a=[];for(let i=0;i<50;i++){const r=(x=>()=>(x=Math.imul(x^x>>>15,x|1),x^=x+Math.imul(x^x>>>7,x|61),((x^x>>>14)>>>0)/4294967296))(k*977+i*131+7),h=(i*7.2+r()*30)%360,d=(r()<.5?1:-1)*(25+r()*55),lt=i%3===2,L=lt?[.3,.55,.8,.95]:[.07,.28,.52,.86],sa=60+r()*35;
a.push({n:T[k]+' '+(i+1),k,c:L.map((l,j)=>hs((h+d*j/2.2+360)%360,sa-(j==3?25:0),l*100)),s:(i*7+k*3)%97,v:1})}return a},mount(cv,o){const d=mk(cv);if(!d)return null;const red=matchMedia('(prefers-reduced-motion:reduce)').matches,t0=performance.now();let id;
const fit=()=>{const k=Math.min(devicePixelRatio||1,1.5)*.75;cv.width=cv.clientWidth*k|0||640;cv.height=cv.clientHeight*k|0||360};fit();addEventListener('resize',fit);
const draw=()=>d(o,red?5:(performance.now()-t0)/1e3*o.v),loop=()=>{draw();id=requestAnimationFrame(loop)};red?draw():loop();
return{o,cv,draw,stop:()=>cancelAnimationFrame(id)}},
snap(o,w,h,type){if(!X){X=document.createElement('canvas');dX=mk(X)}X.width=w;X.height=h;dX(o,6);return X.toDataURL(type||'image/png',.82)},
dl(o,w,h,name){const a=document.createElement('a');a.href=api.snap(o,w,h);a.download=name.replace(/ /g,'-')+'.png';a.click()},
rec(r,sec=6){const m=new MediaRecorder(r.cv.captureStream(30),{mimeType:'video/webm'}),ch=[];m.ondataavailable=e=>ch.push(e.data);m.onstop=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(ch,{type:'video/webm'}));a.download='wonder-background.webm';a.click()};m.start();setTimeout(()=>m.stop(),sec*1e3)},
hash:o=>`k=${o.k}&c=${o.c.map(c=>c.slice(1)).join(',')}&s=${o.s}&v=${o.v}`,
parse(h){const m=new URLSearchParams(h.replace('#',''));if(!m.get('c'))return null;return{k:+m.get('k')||0,c:m.get('c').split(',').map(c=>'#'+c).slice(0,4),s:+m.get('s')||0,v:+m.get('v')||1}},
code:o=>`<canvas id="bg" style="position:fixed;inset:0;width:100%;height:100%;z-index:-1"></canvas>\n<script src="animated.js"><\/script>\n<script>BG.mount(document.getElementById('bg'),${JSON.stringify(o)})<\/script>`};
return api})();

/* Shared Clay UI kit: theme, header, footer, loader */
(()=>{
const H=document.documentElement,ic=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
H.dataset.theme=localStorage.theme||'light';
const css=`:root{--cv:#F4F1FC;--cd:#ECE6FB;--sf:#FAF8FE;--ink:#2B2640;--bd:#5C5575;--mu:#6B6485;--pr:#573AFC;--pa:#4527E0;--ps:#E4DEFF;--op:#fff;--cl:rgba(255,255,255,.9);--cs:rgba(120,108,180,.5);--hl:rgba(43,38,64,.08);--s1:4px 4px 10px var(--cs),-4px -4px 10px var(--cl);--s3:10px 10px 24px var(--cs),-10px -10px 24px var(--cl)}
[data-theme=dark]{--cv:#1A1730;--cd:#15122A;--sf:#221D3C;--ink:#F1EEFB;--bd:#C7C0E0;--mu:#8E86AC;--pr:#9A7AFB;--pa:#B196FB;--ps:#2E2650;--op:#1A1730;--cl:rgba(255,255,255,.05);--cs:rgba(0,0,0,.55);--hl:rgba(255,255,255,.08)}
*{box-sizing:border-box;margin:0}html{scroll-behavior:smooth}
body{font:400 16px/1.6 Inter,system-ui,sans-serif;background:var(--cv);color:var(--bd);-webkit-font-smoothing:antialiased}
h1,h2,b{color:var(--ink);font-weight:700;line-height:1.15}h1{font-size:clamp(34px,5.5vw,60px);letter-spacing:-.03em}h2{font-size:clamp(26px,3.6vw,38px);margin-bottom:24px;letter-spacing:-.02em}em{font-style:normal;color:var(--pr)}
a{color:inherit;text-decoration:none}svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
.w{max-width:1240px;margin:auto;padding-left:32px;padding-right:32px}section{padding-top:48px;padding-bottom:48px}
header{position:sticky;top:0;z-index:50;height:76px;background:color-mix(in srgb,var(--cv) 80%,transparent);backdrop-filter:blur(14px);border-bottom:1px solid var(--hl);transition:transform .3s}header.h{transform:translateY(-100%)}
header .w{height:100%;display:flex;align-items:center;justify-content:space-between;gap:12px}
.br{display:flex;align-items:center;gap:10px}.br b{display:block;font-size:18px}.br small{display:block;font-size:12px;color:var(--mu);line-height:1.2}
.lg{width:32px;height:32px;border-radius:10px;background:var(--pr);color:var(--op);display:grid;place-items:center}.lg svg{width:20px;height:20px}
nav{display:flex;gap:10px}
.ib,.btn,.ch{border:0;cursor:pointer;color:var(--ink);background:var(--sf);box-shadow:var(--s1);font:600 14px Inter,sans-serif;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;gap:8px;transition:.2s}
.ib{height:44px;min-width:44px;padding:0 14px}.btn{height:46px;padding:0 24px;font-size:15px}.ch{height:44px;padding:0 18px}
.btn.p,.ch.on{background:var(--pr);color:var(--op)}.ib:hover,.btn:hover,.ch:hover{transform:translateY(-2px)}.ib:active,.btn:active,.ch:active{transform:scale(.95)}
.ib span{display:none}@media(min-width:1024px){.ib span{display:inline}}
.sun{display:none}[data-theme=dark] .sun{display:block}[data-theme=dark] .moon{display:none}
.card{background:var(--sf);border-radius:28px;box-shadow:var(--s3);padding:24px;overflow:hidden}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:24px}.g img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:20px;display:block;background:var(--cd)}
.rw{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:14px}.row{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}
.hero{display:grid;grid-template-columns:1.05fr 1fr;gap:48px;align-items:center;padding-top:72px}.hero p{margin-top:18px;max-width:52ch;font-size:18px}.hero img{width:100%;height:auto;display:block;border-radius:20px}
.f3{display:grid;grid-template-columns:repeat(3,1fr);gap:24px}.f3 p{margin-top:8px}.f3 svg{color:var(--pr);margin-bottom:12px}
footer{background:var(--sf);border-top:1px solid var(--hl);margin-top:48px}.fg{display:grid;grid-template-columns:1.5fr 1fr 1fr 1fr;gap:32px;padding-top:48px;padding-bottom:32px}.fg a{display:block;padding:4px 0;color:var(--bd)}.fg a:hover{color:var(--pr)}.fg b{display:block;margin-bottom:8px}.fg p{margin-top:10px;font-size:14px;max-width:34ch}
.fb{border-top:1px solid var(--hl);padding-top:18px;padding-bottom:18px;font-size:14px;color:var(--mu)}
.ed{display:grid;align-items:start;grid-template-columns:1fr 360px;gap:24px;padding-top:32px}#cv{width:100%;aspect-ratio:16/9;border-radius:20px;display:block;background:var(--cd)}
.pn{display:flex;flex-direction:column;gap:16px}.pn label{font-weight:600;color:var(--ink);font-size:14px}.chips{display:flex;flex-wrap:wrap;gap:8px}.cs{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
input[type=color]{width:100%;height:58px;border-radius:20px;border:1.5px solid var(--hl);background:var(--cd);padding:6px;cursor:pointer}input[type=range]{width:100%;accent-color:var(--pr);height:44px}
textarea{width:100%;height:120px;border-radius:20px;border:1.5px solid var(--hl);background:var(--cd);color:var(--bd);padding:14px;font:13px/1.5 ui-monospace,monospace;resize:vertical}
:focus-visible{outline:3px solid var(--pr);outline-offset:2px}
#ld{position:fixed;inset:0;z-index:99;background:var(--cv);display:grid;place-items:center;transition:opacity .4s}#ld.x{opacity:0;pointer-events:none}
.cb{width:64px;height:64px;border-radius:50%;background:var(--sf);box-shadow:var(--s3);animation:pu 1.2s infinite}@keyframes pu{50%{transform:scale(.8);box-shadow:var(--s1)}}
.sw{width:96px;height:96px;border-radius:50%;background:conic-gradient(var(--pr),var(--ps),var(--pa),var(--pr));-webkit-mask:radial-gradient(circle,transparent 28%,#000 30%);mask:radial-gradient(circle,transparent 28%,#000 30%);animation:sp 1.4s linear infinite}@keyframes sp{to{transform:rotate(1turn)}}
::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal}
@media(max-width:900px){.hero,.ed,.f3{grid-template-columns:1fr}.fg{grid-template-columns:1fr 1fr}.hero{padding-top:40px}}
@media(max-width:640px){.w{padding-left:20px;padding-right:20px}header{height:68px}.fg{grid-template-columns:1fr}}
@media(max-width:520px){.br span,.hm,.hc{display:none}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;
const st=document.createElement('style');st.textContent=css;document.head.append(st);
document.addEventListener('DOMContentLoaded',()=>{
const idx='index' in H.dataset;
document.body.insertAdjacentHTML('afterbegin',`<div id="ld">${idx?'<div class="sw"></div>':'<div class="cb"></div>'}</div>
<header><div class="w"><a class="br" href="index.html"><span class="lg">${ic('<path d="M3 15c3-6 6-6 9 0s6 6 9 0"/>')}</span><span><b>Wonder<em>Backgrounds</em></b><small>by wondermayank</small></span></a>
<nav><a class="ib hm" href="index.html" title="Home">${ic('<path d="M3 11l9-8 9 8M5 10v10h14V10"/>')}<span>Home</span></a>
<a class="ib" href="gallery.html" title="Gallery">${ic('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>')}<span>Gallery</span></a>
<a class="ib" href="editor.html" title="Editor">${ic('<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>')}<span>Editor</span></a>
<a class="ib hc" href="https://wondermayank.in/contact" title="Contact">${ic('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 7l9 6 9-6"/>')}<span>Contact</span></a>
<button class="ib" id="tg" aria-label="Toggle theme">${ic('<path class="moon" d="M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z"/>').replace('<path','<path')}<svg class="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/></svg></button></nav></div></header>`);
document.body.insertAdjacentHTML('beforeend',`<footer><div class="w fg"><div><a class="br" href="index.html"><span class="lg">${ic('<path d="M3 15c3-6 6-6 9 0s6 6 9 0"/>')}</span><b>Wonder<em>Mayank</em></b></a><p>Free project tools, vibecoding experiments and exam-prep resources for Indian students.</p></div>
<div><b>Backgrounds</b><a href="index.html">Home</a><a href="gallery.html">Gallery</a><a href="editor.html">Editor</a></div>
<div><b>Support</b><a href="https://wondermayank.in/contact">Contact</a><a href="mailto:contact@wondermayank.indevs.in">Mail</a></div>
<div><b>wondermayank</b><a href="https://wondermayank.in">Portfolio</a><a href="https://project.wondermayank.in">Useful Projects</a><a href="https://make.wondermayank.in">Vibecoding</a></div></div>
<div class="w fb">© 2026 WonderMayank. All rights reserved.</div></footer>`);
setTimeout(()=>document.getElementById('ld').classList.add('x'),idx?900:350);
let y=0;addEventListener('scroll',()=>{const n=scrollY,e=document.querySelector('header');e.classList.toggle('h',n>y&&n>120);y=n},{passive:true});
document.getElementById('tg').onclick=e=>{const f=()=>{const n=H.dataset.theme=='dark'?'light':'dark';H.dataset.theme=n;localStorage.theme=n};if(!document.startViewTransition)return f();const x=e.clientX,y2=e.clientY,r=Math.hypot(Math.max(x,innerWidth-x),Math.max(y2,innerHeight-y2));document.startViewTransition(f).ready.then(()=>H.animate({clipPath:[`circle(0 at ${x}px ${y2}px)`,`circle(${r}px at ${x}px ${y2}px)`]},{duration:500,pseudoElement:'::view-transition-new(root)'}))};
});
})();
