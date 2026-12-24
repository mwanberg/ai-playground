/* The light demo: a cut-down copy of the tree page's own drawing code, with switches for the details that matter. */
{
const $ = (id) => document.getElementById(id), cv = $('lamp'), L = window.LIGHTS, W = 864, H = 1152;
const VS = `#version 300 es
in vec2 q;out vec2 v;void main(){v=vec2(q.x,1.-q.y);gl_Position=vec4(q*2.-1.,0,1);}`;
const FS = `#version 300 es
precision highp float;in vec2 v;out vec4 o;
uniform sampler2D tPhoto,tNoB,tNight,tMap,tWide,tCore;uniform float uAvg,uStar,uMoon,uMode,uTop;uniform vec4 uF;uniform vec3 uPtr;
vec3 lin(vec3 c){return uF.w>.5?c*c*(c*.305306+.682171)+c*.012523:c;}
vec3 warm(float r){return uF.y>.5?mix(vec3(1.,.44,.13),vec3(1.),smoothstep(0.,.92,r)):vec3(1.);}
vec3 amber(float t){t=clamp(t,0.,1.)*3.;vec3 a=vec3(.05,.043,.04),b=vec3(.48,.2,.08),c=vec3(.94,.56,.2),d=vec3(1.,.89,.74);return t<1.?mix(a,b,t):t<2.?mix(b,c,t-1.):mix(c,d,t-2.);}
void main(){
  vec2 p=v*vec2(864.,1152.);vec3 A=lin(texture(tPhoto,v).rgb),N=lin(texture(tNoB,v).rgb),ni=lin(texture(tNight,v).rgb);vec3 m=texture(tMap,v).rgb;
  vec4 wd=texture(tWide,v),cr=texture(tCore,v);float e=uF.z>.5?.22:0.;
  float R=(wd.r+e*uAvg)/max(wd.g+e,1e-5);R=min(R,3.);float T=cr.r/max(cr.g,.05);
  float sd=length((p-vec2(415.,98.))*vec2(1.,1.05)),sm=(1.-smoothstep(56.,185.,sd))*(1.-smoothstep(140.,190.,p.y));R=mix(R,uStar,sm);
  if(uMode>1.5){o=vec4(amber(R/1.35),1.);return;}
  if(uMode>.5){o=vec4(amber(wd.r/uTop),1.);return;}
  float M=m.r*(1.-step(p.y,150.))*uF.x;vec3 body=mix(A,N,M*.9);
  vec3 lit=body*R*warm(R)+A*M*T*warm(T)*1.05;lit+=vec3(1.,.66,.32)*cr.r*(uF.w>.5?.030:.045)*step(150.,p.y);
  float pd=length(p-uPtr.xy),pg=exp(-pd*pd/(2.*78.*78.))*uPtr.z;
  vec3 col=lit+ni*(uF.w>.5?uMoon:pow(uMoon,.4545)*.8)+ni*vec3(1.5,.86,.40)*pg*.4;
  col=mix(col,.78+.22*tanh((col-.78)/.22),step(.78,col));if(uF.w>.5)col=pow(max(col,0.),vec3(1./2.2));o=vec4(col,1.);}`;
const VQ = `#version 300 es
in vec2 q;in vec4 a;out vec2 u;out float g;out float s;uniform float uR;
void main(){u=q*2.-1.;g=a.z*a.w;s=a.w;vec2 p=a.xy+u*uR;gl_Position=vec4(p.x/432.-1.,p.y/576.-1.,0,1);}`; // drawn upside down, so it reads the right way up
const FQ = `#version 300 es
precision highp float;in vec2 u;in float g;in float s;out vec4 o;void main(){float k=exp(-dot(u,u)*4.5)-.0111;if(k<=0.)discard;o=vec4(g*k,s*k,0,1);}`;
const bulbs = L.bulbs.map(([x, y, s, k]) => ({ x, y, s, k, up: k === 2 ? Math.random() * .1 : (1085 - y) / 940, r: Math.random() * .07, half: Math.random() < .5 ? 1 : 0, I: 0 }));
const st = { c: .46, d: 1, h: 0, mode: 0, f: [1, 1, 1, 1], px: 0, py: 0, p: 0, to: 0 };
const cl = (x) => Math.max(0, Math.min(1, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
let gl, main, blob, wide, core, vq, vb, arr, asked = 0;

function init(im) {
  gl = cv.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: false }); if (!gl) return false;
  const half = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); if (!half) return false;
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.bindAttribLocation(p, 0, 'q'); gl.bindAttribLocation(p, 1, 'a'); gl.linkProgram(p); return { p, u: (n) => gl.getUniformLocation(p, n) }; };
  main = prog(VS, FS); blob = prog(VQ, FQ); gl.useProgram(main.p);
  const wrap = () => { for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); };
  im.forEach(([n, i], k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); wrap(); gl.uniform1i(main.u(n), k); });
  const target = (w, h, k, n) => { gl.activeTexture(gl.TEXTURE0 + k); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); wrap(); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.uniform1i(main.u(n), k); return { f, w, h }; };
  wide = target(108, 144, 4, 'tWide'); core = target(432, 576, 5, 'tCore');
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  vq = gl.createVertexArray(); gl.bindVertexArray(vq); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); arr = new Float32Array(bulbs.length * 4); vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, arr.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1); gl.bindVertexArray(null);
  return true;
}
function draw() {
  const c = st.c * 1.16; let sum = 0;
  for (const b of bulbs) { let I = ss(0, .09, c - b.up - b.r); if (st.p > .01) { const d = (b.x - st.px) ** 2 + (b.y - st.py) ** 2; I += Math.exp(-d / 5200) * .95 * st.p; } I *= st.d * (1 - st.h * b.half); b.I = I; sum += I; }
  const pass = (t, R, weight) => { bulbs.forEach((b, i) => arr.set([b.x, b.y, b.I, weight ? .35 + .5 * b.s : 1], i * 4)); gl.bufferSubData(gl.ARRAY_BUFFER, 0, arr); gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, t.w, t.h); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(blob.u('uR'), R); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, bulbs.length); };
  gl.useProgram(blob.p); gl.bindVertexArray(vq); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 1); pass(wide, 96, true); pass(core, 15, false); gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.bindVertexArray(null); gl.useProgram(main.p); const u = main.u, f = (n, v) => gl.uniform1f(u(n), v);
  f('uAvg', sum / bulbs.length); f('uStar', ss(.95, 1, st.c) * 1.05 * st.d); f('uMoon', .15 * (1 - .66 * st.c)); f('uMode', st.mode); f('uTop', 7.5); gl.uniform4f(u('uF'), ...st.f); gl.uniform3f(u('uPtr'), st.px, st.py, st.p); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
const step = () => { asked = 0; const d = st.to - st.p; st.p = Math.abs(d) < .01 ? st.to : st.p + d * .16; draw(); if (st.p !== st.to) paint(); };
const show = () => { $('climbv').textContent = Math.round(st.c * 100) + '%'; $('dimv').textContent = Math.round(st.d * 100) + '%'; };
const paint = () => { show(); if (gl && !asked) asked = requestAnimationFrame(step); };

const load = (n, s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok([n, i]); i.onerror = no; i.src = s; });
Promise.all([load('tPhoto', L.photo), load('tNoB', L.nob), load('tNight', L.night), load('tMap', L.map)]).then((im) => {
  if (!init(im)) throw new Error('no webgl2'); draw();
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; window.lampOff('The browser stopped this drawing. It should come back by itself.'); }); cv.addEventListener('webglcontextrestored', () => { window.lampOff(''); init(im); setView(st.mode); paint(); });
}).catch((e) => { gl = null; console.warn('The light demo needs WebGL 2:', e && e.message); window.lampOff('This browser can’t run the demo, which needs WebGL 2, so here is a still picture.'); });

const climb = $('climb'), dim = $('dim'), set = (v) => { st.c = v; climb.value = v * 100; paint(); };
// Each view has a line saying what it shows, and the two light views have a color key
const VIEWS = [['The picture, as the page draws it.'], ['How much light reaches each spot now.', 'none', 'most'], ['Light now, as a share of the light in the photo. One even color means every spot has the same share.', 'none', '135%']];
const setView = (i) => { st.mode = i; [0, 1, 2].forEach((k) => $('v' + k).setAttribute('aria-pressed', k === i)); const [note, a, b] = VIEWS[i]; $('viewnote').textContent = note; $('scale').hidden = !i; $('scale0').textContent = a || ''; $('scale1').textContent = b || ''; paint(); };
let before = null; // the lighting to go back to when every step is on again
climb.addEventListener('input', () => { cancelAnimationFrame(anim); st.h = 0; st.c = climb.value / 100; paint(); });
dim.addEventListener('input', () => { cancelAnimationFrame(anim); st.d = dim.value / 100; paint(); });
// where each switched-off detail shows best: how far lit, how bright, and whether half the bulbs are out
const SPOT = [[1, 1, 1], [1, .3, 0], [.46, 1, 0], [1, .3, 0]], glide = (c, d, h) => { cancelAnimationFrame(anim); const a = st.c, b = st.d, e = st.h, t0 = performance.now(), go = (t) => { const u = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : ss(0, 1, (t - t0) / 700); st.d = b + (d - b) * u; st.h = e + (h - e) * u; dim.value = st.d * 100; set(a + (c - a) * u); if (u < 1) anim = requestAnimationFrame(go); }; anim = requestAnimationFrame(go); };
let anim = 0; $('play').addEventListener('click', () => { cancelAnimationFrame(anim); st.d = 1; st.h = 0; dim.value = 100; if (matchMedia('(prefers-reduced-motion:reduce)').matches) return set(1); const t0 = performance.now(), go = (t) => { const u = cl((t - t0) / 4200); set(u); if (u < 1) anim = requestAnimationFrame(go); }; anim = requestAnimationFrame(go); });
[0, 1, 2].forEach((i) => $('v' + i).addEventListener('click', () => setView(i)));
[0, 1, 2, 3].forEach((i) => $('f' + i).addEventListener('change', () => { if (st.mode) setView(0); before ??= [st.c, st.d, st.h]; st.f[i] = $('f' + i).checked ? 1 : 0; if (!st.f[i]) glide(...SPOT[i]); else if (st.f.every(Boolean)) { glide(...before); before = null; } else paint(); }));
const hand = (e) => { const r = cv.getBoundingClientRect(); st.px = (e.clientX - r.left) / r.width * W; st.py = (e.clientY - r.top) / r.height * H; st.to = 1; paint(); }, off = () => { st.to = 0; paint(); };
cv.addEventListener('pointerdown', hand); cv.addEventListener('pointermove', hand); for (const n of ['pointerleave', 'pointercancel', 'pointerup']) cv.addEventListener(n, (e) => { if (n !== 'pointerup' || e.pointerType !== 'mouse') off(); });
window.lamp = { st, draw }; if (!$('lampset').disabled) setView(0);
}
