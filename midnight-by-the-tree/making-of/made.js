/* Everything on the page that moves or plays, except the light demo (see lamp.js). */
{
const $ = (id) => document.getElementById(id), D = window.MADE, all = (q, r = document) => [...r.querySelectorAll(q)];

/* ---------- the picture, in four stages. Later layers fade in over earlier ones */
const CAPS = ['“Christmas Tree” by William Warby, from Unsplash, taken in a bright room.',
  'Google Gemini made the room dark, at Marlene’s request.',
  'Gemini then added the star. This is the picture Marlene gave Claude.',
  'The finished page. Each light has its own brightness, so the tree can start dark, light up from the bottom, and cast its glow into the room.'];
const hero = $('start'), layers = all('.layer');
// The later pictures load when someone reaches for the buttons, and fade in once they are ready
const pictures = layers.map((l) => l.querySelector('img')), fetchPictures = () => pictures.forEach((p) => { if (p.dataset.src) { p.src = p.dataset.src; delete p.dataset.src; } });
for (const e of ['pointerenter', 'focusin']) document.querySelector('.wire').addEventListener(e, fetchPictures, { once: true });
let chosen = 0;
const stage = async (n) => { fetchPictures(); chosen = n; await pictures[n].decode().catch(() => {}); if (chosen !== n) return; hero.dataset.s = n; layers.forEach((l, i) => l.classList.toggle('on', i <= n)); for (let i = 0; i < 4; i++) { $('st' + i).setAttribute('aria-pressed', i === n); $('st' + i).classList.toggle('lit', i <= n); } $('cap').textContent = CAPS[n]; };
for (let i = 0; i < 4; i++) $('st' + i).addEventListener('click', () => stage(i));
// The picture is drawn behind the whole header, at the height where the layout has left room for it
new ResizeObserver(() => hero.style.setProperty('--t', hero.querySelector('.slot').offsetTop + 'px')).observe(hero);

const size = (el) => [el.clientWidth || 300, el.clientHeight || 100];
const drawn = []; // each chart is drawn at its real width, so its lettering stays readable
const chart = (id, f) => { const el = $(id), go = () => { const [w, h] = size(el); el.setAttribute('viewBox', `0 0 ${w} ${h}`); f(el, w, h); }; go(); const o = new ResizeObserver(go); o.observe(el); drawn.push(o); };

/* ---------- the string of lights: two twisted wires, and glass bulbs that light as the story goes on */
const DEFS = `<defs>
<linearGradient id="sock"><stop offset="0" stop-color="#07170e"/><stop offset=".24" stop-color="#3f7d59"/><stop offset=".42" stop-color="#1c4530"/><stop offset=".8" stop-color="#0d2518"/><stop offset="1" stop-color="#25543a"/></linearGradient>
<linearGradient id="glass"><stop offset="0" stop-color="#8d7a5c" stop-opacity=".95"/><stop offset=".22" stop-color="#d9ccb0" stop-opacity=".55"/><stop offset=".55" stop-color="#b8a788" stop-opacity=".42"/><stop offset="1" stop-color="#5e4e38" stop-opacity=".95"/></linearGradient>
<radialGradient id="hot" cx=".5" cy=".5" r=".62"><stop offset="0" stop-color="#fffdf2"/><stop offset=".34" stop-color="#fff0c0"/><stop offset=".66" stop-color="#ffc964"/><stop offset="1" stop-color="#e8892a"/></radialGradient>
<radialGradient id="aura"><stop offset="0" stop-color="#ffd58a" stop-opacity=".85"/><stop offset=".2" stop-color="#ffbf62" stop-opacity=".46"/><stop offset=".5" stop-color="#ff9f3c" stop-opacity=".15"/><stop offset="1" stop-color="#ff8c28" stop-opacity="0"/></radialGradient>
<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.6"/></filter></defs>`;
const GLASS = 'M-4.8 14C-5.2 19-10.2 22.5-10.2 31C-10.2 39.5-4.6 46.5 0 50.5C4.6 46.5 10.2 39.5 10.2 31C10.2 22.5 5.2 19 4.8 14Z';
const bulb = (x, y, tilt, i) => `<g class="b${i}" transform="translate(${x} ${y})"><circle class="lit halo-out" cx="0" cy="30" r="62" fill="url(#aura)"/><g transform="rotate(${tilt})">
<path class="glass" d="${GLASS}" fill="url(#glass)" stroke="#4b3d2a" stroke-opacity=".55" stroke-width=".8"/><path d="M-2.2 14L-2.8 27M2.2 14L2.8 27" stroke="#4d4436" stroke-width=".7" opacity=".8"/><path d="M-2.8 27C-4.4 33-1.6 35 0 30.5C1.6 35 4.4 33 2.8 27" fill="none" stroke="#5d5140" stroke-width=".8"/>
<g class="lit"><path d="${GLASS}" fill="url(#hot)"/><path d="M-2.8 27C-4.4 33-1.6 35 0 30.5C1.6 35 4.4 33 2.8 27" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".9"/></g>
<path d="M-6.9 25.5C-8.4 29.5-7.8 35-5.6 39.2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".72"/><path d="M7.6 27C8.4 31 7.4 36.500 5 40.500" fill="none" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".38"/><ellipse cx="-3.3" cy="18.6" rx="1" ry="1.7" fill="#fff" opacity=".6"/>
<path d="M-5.6-2.500Q0-4.600 5.6-2.500L6.300 12.600Q0 15.800-6.300 12.600Z" fill="url(#sock)"/><path d="M-6.100 9.600Q0 12.600 6.100 9.600M-6 6.900Q0 9.800 6 6.900" fill="none" stroke="#04100a" stroke-opacity=".65" stroke-width=".8"/><path d="M-6.300 12.600Q0 15.800 6.300 12.600" fill="none" stroke="#6da585" stroke-opacity=".7" stroke-width=".7"/></g></g>`;
chart('string', (el, w, h) => { // the line is measured from the buttons, so every bulb hangs over its own label
  const left = el.getBoundingClientRect().left, at = [0, 1, 2, 3].map((i) => { const r = $('st' + i).getBoundingClientRect(); return r.left + r.width / 2 - left; }), wide = w > 500, ends = wide ? [Math.max(4, at[0] - 62), Math.min(w - 4, at[3] + 62)] : [-6, w + 6];
  const Y = [17, 15, 18, 14], T = [-4, 3, -2, 5], P = [[ends[0], 5], ...at.map((x, i) => [x, Y[i]]), [ends[1], 3]], line = [];
  P.slice(1).forEach(([x1, y1], k) => { const [x0, y0] = P[k], n = Math.ceil((x1 - x0) / 1.5), sag = k && k < 4 ? 11 + (k * 5) % 4 : 5; for (let i = k ? 1 : 0; i <= n; i++) { const u = i / n; line.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + sag * 4 * u * (1 - u)]); } });
  let s = 0; const twist = line.map(([x, y], i) => { const [px, py] = line[Math.max(0, i - 1)], [qx, qy] = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(qx - px, qy - py) || 1; if (i) s += Math.hypot(x - px, y - py); const a = Math.sin(s / 11 * Math.PI * 2) * 1.55; return [x, y, -(qy - py) / l * a, (qx - px) / l * a, Math.cos(s / 11 * Math.PI * 2) > 0]; });
  const d = (k, dx = 0) => twist.map(([x, y, a, b], i) => (i ? 'L' : 'M') + (x + a * k + dx).toFixed(1) + ' ' + (y + b * k + dx).toFixed(1)).join(''), over = twist.reduce((o, [x, y, a, b, f], i) => o + (f ? (i && twist[i - 1][4] ? 'L' : 'M') + (x - a).toFixed(1) + ' ' + (y - b).toFixed(1) : ''), '');
  const strand = (p, c, hi) => `<path d="${p}" fill="none" stroke="${c}" stroke-width="2.3" stroke-linecap="round"/><path d="${p}" transform="translate(-.35 -.5)" fill="none" stroke="${hi}" stroke-width=".6" opacity=".85"/>`;
  const pin = ([x, y]) => `<circle cx="${x + 1.6}" cy="${y + 2.4}" r="3.6" fill="#000" opacity=".22"/><circle cx="${x}" cy="${y}" r="3.3" fill="#b98a3a"/><circle cx="${x - .9}" cy="${y - 1}" r="1.2" fill="#ffeeb5"/>`;
  el.innerHTML = DEFS + `<g class="cast" filter="url(#soft)" opacity=".34" transform="translate(5 8)"><path d="${d(0)}" fill="none" stroke="#1b120b" stroke-width="3.4"/>${at.map((x, i) => `<path transform="translate(${x} ${Y[i]}) rotate(${T[i]})" d="M-6-3H6V13Q10 22 10 31Q8 43 0 50Q-8 43-10 31Q-10 22-6 13Z" fill="#1b120b" opacity=".75"/>`).join('')}</g>` + strand(d(-1), '#183a28', '#6d9f83') + strand(d(1), '#1f4a33', '#85b79a') + strand(over, '#183a28', '#6d9f83') + (wide ? pin(P[0]) + pin(P[5]) : '') + at.map((x, i) => bulb(x, Y[i], T[i], i)).join('');
});

/* ---------- things that wait until they are close to the screen */
const near = (el, f) => { const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: '1400px' }); o.observe(el); };
near($('cam'), () => $('cam').classList.add('near'));

/* ---------- the light demo. Without it, a still picture and a line saying why */
window.lampOff = (why) => { $('lamp').hidden = !!why; $('lampset').disabled = !!why; $('scale').hidden = true; $('lampstill')?.remove(); if (!why) return; $('lamp').insertAdjacentHTML('afterend', '<img id="lampstill" src="images/stage-4.jpg" width="864" height="1152" alt="The tree, lit partway up">'); $('viewnote').textContent = why; };
const script = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.body.append(s); });
near($('lamp'), () => script('lights.js').then(() => script('lamp.js')).catch(() => window.lampOff('This demo couldn’t be loaded, so here is a still picture.')));

/* ---------- sounds. Each loads when it is first played */
const path = (n) => 'sound/' + n + '.mp3', player = new Audio();
let now = null, tick = 0;
for (const p of all('[data-pair]')) { // two pictures of sound, each with its play button
  const [a, b] = p.dataset.pair.split(','), l = p.dataset.l.split('|');
  p.innerHTML = [a, b].map((n, i) => `<div><div class="see" data-for="${n}"><img src="images/see-${n}.jpg" width="760" height="300" loading="lazy" alt="Picture of the sound: ${l[i].toLowerCase()}"><i></i></div><button class="ring" data-s="${n}"><b>${l[i]}<span class="vh">, ${p.dataset.n}</span></b></button></div>`).join('');
}
const rings = all('.ring');
rings.forEach((b) => b.setAttribute('aria-pressed', 'false'));
const says = document.createElement('p'); says.className = 'vh'; says.setAttribute('role', 'status'); document.body.append(says);
player.addEventListener('error', () => { if (!now) return; const text = 'This clip couldn’t be loaded.'; rings.filter((b) => b.dataset.s === now && b.classList.contains('on')).forEach((b) => { if (!b.querySelector('.bad')) b.insertAdjacentHTML('beforeend', '<span class="s bad">' + text + '</span>'); }); says.textContent = text; stop(); });
const heads = () => all(`.see[data-for="${now}"] i`);
const stop = () => { player.pause(); cancelAnimationFrame(tick); heads().forEach((i) => i.style.opacity = 0); rings.forEach((b) => { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); }); now = null; };
const follow = () => { const u = player.duration ? player.currentTime / player.duration : 0; heads().forEach((i) => { i.style.opacity = .9; i.style.left = u * 100 + '%'; }); tick = requestAnimationFrame(follow); };
rings.forEach((b) => b.addEventListener('click', () => {
  const n = b.dataset.s, same = now === n; stop(); if (same) return;
  $('film').pause(); now = n; says.textContent = ''; player.src = path(n); player.play().catch(() => { if (now === n && !player.error) stop(); });
  rings.filter((x) => x.dataset.s === n).forEach((x) => { x.classList.add('on'); x.setAttribute('aria-pressed', 'true'); }); follow();
}));
player.addEventListener('ended', stop);

/* ---------- one bauble, as numbers and as a shape */
$('nums').textContent = D.first.map((v) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(3)).join(' ');
chart('wave', (el, w, h) => { const n = D.wave.length; el.innerHTML = `<polyline fill="none" stroke="#ffcf85" stroke-width="1.6" points="${D.wave.map((v, i) => `${(i / (n - 1) * w).toFixed(1)},${(h / 2 - v * h * .47).toFixed(1)}`).join(' ')}"/>`; });

/* ---------- the camera. Outlines were solved ahead of time for each horizon; the present is drawn here */
const poly = (p, c, shut) => { const s = (shut ? [...p, p[0]] : p).map((q) => q.join()).join(' '); return `<polyline class="halo" points="${s}"/><polyline class="${c}" points="${s}"/>`; };
function present(f, yh) { // a box standing at one spot on the carpet, turned a little, seen from eye height 1
  const gx = 402, gy = 1115, yaw = .42, unit = .242 * (1115 - 790) / (gy - yh), eye = 1 / unit, Z = f / (gy - yh) * eye, ex = -(gx - 432) / f * Z, c = Math.cos(yaw), s = Math.sin(yaw);
  const at = (x, y, z) => { const X = x * c - z * s, t = Z - (x * s + z * c); return [(432 + f * (X - ex) / t).toFixed(1), (yh - f * (y - eye) / t).toFixed(1)]; };
  const V = [[-.64, -.5], [.64, -.5], [.64, .5], [-.64, .5]], lo = V.map(([x, z]) => at(x, 0, z)), hi = V.map(([x, z]) => at(x, .86, z));
  return poly(hi, 'or', 1) + poly([lo[3], lo[2], lo[1]], 'or') + [1, 2, 3].map((i) => poly([lo[i], hi[i]], 'or')).join('');
}
function camera() {
  const yh = +$('hor').value, [, f, miss, deg, m, fr, r] = D.fits.find((x) => x[0] === yh), [Lb, Fb, Rb, Lt, Ft, Rt] = m;
  $('cam').innerHTML = poly([Lb, Fb, Rb], 'bl') + poly([Lt, Ft, Rt], 'bl') + poly([Lb, Lt], 'bl') + poly([Fb, Ft], 'bl') + poly([Rb, Rt], 'bl') + poly(fr, 'bl', 1) + poly(r, 'bl') + present(f, yh) + D.pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#fff" stroke="#1a130d" stroke-width="1"/>`).join('');
  $('horv').textContent = yh; $('r1').textContent = miss.toFixed(1) + ' px'; $('r2').textContent = deg + '°'; $('hor').setAttribute('aria-valuetext', `${yh} pixels: ${miss.toFixed(1)} pixels from the measured corners, ${deg} degrees wide`); line();
}
let line = () => {};
chart('miss', (el, w, h) => {
  const X = (y) => 26 + (y - 580) / 280 * (w - 40), Y = (v) => h - 30 - v / 2.1 * (h - 44);
  const base = [0, 1, 2].map((v) => `<line x1="26" x2="${w}" y1="${Y(v)}" y2="${Y(v)}" stroke="#3d342b"/><text x="16" y="${Y(v) + 5}" text-anchor="end">${v}</text>`).join('') + [600, 700, 800].map((v) => `<text x="${X(v)}" y="${h - 8}" text-anchor="middle">${v}</text>`).join('') + `<polyline fill="none" stroke="#6db4ff" stroke-width="2.5" points="${D.fits.map((r) => X(r[0]) + ',' + Y(r[2])).join(' ')}"/>`;
  line = () => { const r = D.fits.find((x) => x[0] === +$('hor').value); el.innerHTML = base + `<circle cx="${X(r[0])}" cy="${Y(r[2])}" r="8" fill="#d8323a" stroke="#0d0b0a" stroke-width="2"/>`; }; line();
});
$('hor').addEventListener('input', camera); camera();

/* ---------- the church bell's overtones on the notes of D major */
chart('tune', (el, w, h) => {
  const lo = 225, hi = 1080, X = (f) => 14 + Math.log(f / lo) / Math.log(hi / lo) * (w - 34), N = [['B', 246.94], ['C#', 277.18], ['D', 293.66], ['E', 329.63], ['F#', 369.99], ['G', 392], ['A', 440]], notes = [...N, ...N.map(([n, f]) => [n, f * 2]), ['B', 987.77]], H = (h - 20) / 2;
  el.innerHTML = D.bell.map((T, k) => { const top = 30 + k * (H + 6), bot = top + H - 58; return `<text class="hi" x="0" y="${top - 12}">${k ? 'After tuning' : 'Before tuning: D sharp and a sharp B in red'}</text>` + notes.map(([n, f]) => `<line x1="${X(f)}" x2="${X(f)}" y1="${top}" y2="${bot}" stroke="#40513f"/>` + (w > 480 || !/[#G]/.test(n) || T.some(([q]) => Math.abs(Math.log2(f / q)) < .02) && n !== 'C#' ? `<text x="${X(f)}" y="${bot + 18}" text-anchor="middle">${n}</text>` : '')).join('') + T.map(([f, v]) => { const bad = !k && notes.every(([, q]) => Math.abs(Math.log2(f / q)) > .02), y = bot - v * (bot - top); return `<line x1="${X(f)}" x2="${X(f)}" y1="${bot}" y2="${y}" stroke="${bad ? '#ff7a5c' : '#d9cbb8'}" stroke-width="4"/><circle cx="${X(f)}" cy="${y}" r="6" fill="${bad ? '#ff7a5c' : '#d9cbb8'}"/>`; }).join(''); }).join('');
});

/* ---------- the surprise: film and score share one clock */
const film = $('film'), cues = all('#cues button'), END = 37.5; let head = () => {};
film.addEventListener('error', () => { $('load').textContent = 'The film couldn’t be loaded.'; cues.forEach((b) => b.disabled = true); });
let wanted = null; // a moment chosen before the film has loaded
film.addEventListener('loadedmetadata', () => { $('load').textContent = '37 seconds, with sound'; if (wanted !== null) film.currentTime = wanted; wanted = null; mark(); });
const seek = (t) => { if (film.error) return; if (film.readyState) { film.currentTime = t; mark(); } else { wanted = t; $('load').textContent = 'Loading the film…'; } film.play().catch(() => {}); };
cues.forEach((b) => b.addEventListener('click', () => seek(+b.dataset.t)));
chart('score', (el, w, h) => {
  const x0 = 2, X = (t) => x0 + t / END * (w - 4), s = [], row = (y, t) => s.push(`<text class="hi" x="${x0}" y="${y}">${t}</text>`);
  row(14, 'Tree lights'); const Y = (v) => 86 - v / 1.35 * 60; s.push(`<polygon fill="#a4602a" points="${X(0)},86 ${D.curve.map(([t, v]) => X(t).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')} ${X(37.4)},86"/>`);
  row(108, 'Notes, higher is up. Rings are the star'); s.push(`<rect x="0" y="116" width="${w}" height="112" rx="6" fill="#1a1512"/>`); const M = (m) => 220 - (m - 60) / 40 * 96;
  s.push(D.notes.map(([t, m, v]) => `<circle cx="${X(t).toFixed(1)}" cy="${M(m).toFixed(1)}" r="${(2 + v * 4).toFixed(1)}" fill="#ffcf85"/>`).join(''), [81, 86, 90, 93, 98].map((m, i) => `<circle cx="${X(12.5 + i * .1)}" cy="${M(m)}" r="3" fill="none" stroke="#ffcf85" stroke-width="1.6"/>`).join(''));
  const bar = (a, b, y, t, c) => s.push(`<rect x="${X(a)}" y="${y}" width="${X(b) - X(a)}" height="22" rx="4" fill="${c}"/>` + (t ? `<text class="hi" x="${(X(a) + X(b)) / 2}" y="${y + 16}" text-anchor="middle">${t}</text>` : ''));
  bar(.7, 7.4, 254, '', '#8a3a34'); bar(14.9, 21.4, 254, '', '#8a3a34'); bar(6.1, 8, 340, '', '#5d7482'); bar(28.4, 31.8, 340, '', '#5d7482'); bar(9.3, 17.7, 386, '', '#8a765c');
  row(248, 'Sleigh bells, near and then far'); row(294, 'Church bell'); row(334, 'Wind'); row(380, 'A soft held chord');
  s.push([16.5, 20.9, 25.3].map((t) => `<circle cx="${X(t)}" cy="306" r="6" fill="#d9cbb8"/>`).join(''), [0, 10, 20, 30].map((t) => `<text x="${X(t)}" y="428" text-anchor="${t ? 'middle' : 'start'}">${t} s</text>`).join(''));
  el.innerHTML = s.join('') + `<line id="ph" y1="18" y2="410" stroke="#fff" stroke-width="2" x1="0" x2="0"/>`;
  head = () => { const l = $('ph'), x = X(Math.min(END, film.currentTime || 0)); l.setAttribute('x1', x); l.setAttribute('x2', x); l.style.opacity = film.currentTime ? 1 : 0; }; head();
  el.onclick = (e) => { const r = el.getBoundingClientRect(); seek(Math.max(0, Math.min(37, (e.clientX - r.left) / r.width * END))); };
});
const mark = () => { head(); let on = null; if (film.currentTime > 0) for (const b of cues) if (film.currentTime >= +b.dataset.t - .05) on = b; cues.forEach((b) => { b.classList.toggle('on', b === on); b === on ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); }); };
let run = 0; const loop = () => { mark(); run = requestAnimationFrame(loop); };
film.addEventListener('play', () => { stop(); cancelAnimationFrame(run); loop(); }); film.addEventListener('pause', () => { cancelAnimationFrame(run); mark(); }); film.addEventListener('seeked', mark);

/* ---------- the menu marks the section being read, and keeps it in view on a narrow screen */
const links = new Map(all('nav a').map((a) => [$(a.hash.slice(1)), a])), bar = document.querySelector('nav div');
{ const o = new IntersectionObserver((e) => e.forEach(({ target, isIntersecting }) => { const a = links.get(target); if (!isIntersecting) return a.removeAttribute('aria-current'); a.setAttribute('aria-current', 'true'); bar.scrollLeft = a.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2; }), { rootMargin: '-30% 0px -69% 0px' }); links.forEach((a, s) => o.observe(s)); }
}
