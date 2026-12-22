// Checks the widget math against the worked numbers in NI3N's article.
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../assets/ham-widgets.js'), 'utf8');
global.window = {};
global.document = { readyState: 'complete', querySelectorAll: () => [] };
eval(src);
const M = window.HamWidgets.math;
let fails = 0;
function near(name, got, want, tol) {
  const ok = Math.abs(got - want) <= tol;
  if (!ok) fails++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + ': ' + got.toFixed(4) + ' (want ' + want + ')');
}
const swrZ = (R, X) => M.swrOf(M.cabs(M.gammaOf(M.cx(R, X))));
near('SWR 25+j0', swrZ(25, 0), 2.00, 0.005);
near('SWR 100+j0', swrZ(100, 0), 2.00, 0.005);
near('SWR 50-j30', swrZ(50, -30), 1.81, 0.005);
near('SWR 45+j0', swrZ(45, 0), 1.11, 0.005);
near('SWR 36-j30', swrZ(36, -30), 2.14, 0.005);
near('SWR 32-j45', swrZ(32, -45), 3.15, 0.005);
near('SWR 62+j65', swrZ(62, 65), 3.09, 0.005);
near('SWR 12.5', swrZ(12.5, 0), 4.0, 0.005);
// Table lesson 5
[[1.2, 20.83, 0.83], [1.5, 13.98, 4.00], [2, 9.54, 11.11], [3, 6.02, 25.00], [5, 3.52, 44.44], [10, 1.74, 66.94]].forEach(([s, rl, pct]) => {
  const m = (s - 1) / (s + 1);
  near('RL at ' + s, -20 * Math.log10(m), rl, 0.005);
  near('refl% at ' + s, m * m * 100, pct, 0.005);
});
near('S11 -20 dB -> SWR', M.swrOf(0.1), 1.22, 0.005);
// Lesson 3
near('Lnew 5.10 14.2->14.074', 5.10 * 14.2 / 14.074, 5.146, 0.0005);
near('delta cm', (5.10 * 14.2 / 14.074 - 5.10) * 100, 4.57, 0.005);
near('delta cm 14.225', (5.10 * 14.225 / 14.074 - 5.10) * 100, 5.47, 0.005);
// Lesson 7 coax table
function zin(R, X, l, A) {
  const G = M.gammaOf(M.cx(R, X));
  return M.zOf(M.cmul(G, M.cpolar(Math.pow(10, -(A || 0) / 10), -4 * Math.PI * l)));
}
[[0.125, 40, 30], [0.25, 100, 0], [0.375, 40, -30], [0.5, 25, 0]].forEach(([l, r, x]) => {
  const z = zin(25, 0, l);
  near('Zin re at ' + l, z.re, r, 0.01);
  near('Zin im at ' + l, z.im, x, 0.01);
});
near('lambda coax', 299.792458 * 0.83 / 14.074, 17.68, 0.005);
near('quarter wave 200 on 50', zin(200, 0, 0.25).re, 12.5, 0.01);
// Lesson 8
const w = 2 * Math.PI * 14.074e6;
near('L for +j30 (uH)', 30 / w * 1e6, 0.339, 0.0005);
near('C for -j40 (pF)', 1 / (w * 40) * 1e12, 283, 0.5);
const Xt = Math.sqrt(25 * 50 - 25 * 25);
near('L-net series L (uH)', Xt / w * 1e6, 0.283, 0.0005);
const Ym = M.cdiv(M.cx(1), M.cx(25, Xt));
near('L-net Y re', Ym.re, 0.02, 1e-6);
near('L-net Y im', Ym.im, -0.02, 1e-6);
near('L-net shunt C (pF)', -Ym.im / w * 1e12, 226, 0.5);
near('QWT ideal', Math.sqrt(50 * 100), 70.71, 0.005);
near('QWT 75 on 100', 75 * 75 / 100, 56.25, 1e-9);
near('QWT SWR', swrZ(56.25, 0), 1.125, 0.0005);
// Sweep model hits the article's samples exactly
[[-0.2, 32, -45], [-0.126, 36, -30], [-0.05, 40, -15], [0, 45, 0], [0.05, 50, 20], [0.1, 56, 40], [0.15, 62, 65]].forEach(([d, r, x]) => {
  const z = M.sweepBase(d);
  near('sweep R at ' + d, z.re, r, 1e-6);
  near('sweep X at ' + d, z.im, x, 1e-6);
});
// R > 50 L-network lands on 50 ohms
(function () {
  const ZL = M.cx(150, 40);
  const Y = M.cdiv(M.cx(1), ZL);
  const G = Y.re;
  const Bt = Math.sqrt(G / 50 - G * G);
  const Z1 = M.cdiv(M.cx(1), M.cx(G, Bt));
  near('high-R L-net real part', Z1.re, 50, 1e-9);
})();

// Exercise production widget controls and rendered formulas, not copies of the
// equations. Minimal DOM shim keeps these tests dependency-free.
class Element {
  constructor(tag) {
    this.tag = tag; this.children = []; this.attrs = {}; this.style = {};
    this.classList = { add() {} }; this.events = {}; this.value = ''; this._text = '';
  }
  appendChild(child) { this.children.push(child); return child; }
  get firstChild() { return this.children[0]; }
  removeChild(child) { this.children.splice(this.children.indexOf(child), 1); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k]; }
  addEventListener(k, f) { this.events[k] = f; }
  set textContent(t) { this._text = String(t); this.children = []; }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(''); }
}
document.createElement = t => new Element(t);
document.createElementNS = (_, t) => new Element(t);
document.createDocumentFragment = () => new Element('fragment');
document.createTextNode = t => { const e = new Element('#text'); e.textContent = t; return e; };

function assertCase(name, ok, detail = '') {
  if (!ok) fails++;
  console.log((ok ? 'ok   ' : 'FAIL ') + name + (detail ? ': ' + detail : ''));
}
function render(widget, cfg = {}) {
  const root = new Element('div');
  root.setAttribute('data-widget', widget);
  root.setAttribute('data-config', JSON.stringify(cfg));
  window.HamWidgets.init({ querySelectorAll: () => [root] });
  function flatten(e) { return [e].concat(...e.children.map(flatten)); }
  const all = () => flatten(root);
  const box = label => all().find(e => e.tag === 'input' && e.attrs.type === 'number' &&
    e.attrs['aria-label'].startsWith(label));
  const set = (label, value) => {
    const e = box(label); e.value = String(value); e.events.input();
  };
  const read = label => {
    const dt = all().find(e => e.tag === 'div' && e.children[0]?.tag === 'dt' &&
      e.children[0].textContent === label);
    if (!dt) throw new Error('Missing readout: ' + label);
    return dt.children[1].textContent;
  };
  const click = label => all().find(e => e.tag === 'button' && e.textContent === label).events.click();
  return { root, box, set, read, click };
}

{
  // 0.9 dB is within the revised 20:1 SWR range.
  const w = render('swr');
  w.set('Return loss', 0.9);
  near('return loss 0.9 dB synchronizes SWR', +w.box('SWR').value, 19.319243, 0.000001);
  assertCase('S11 matches selected return loss', w.read('S11 log magnitude') === '−0.90 dB');
  w.set('SWR', 1.001);
  near('SWR 1.001 retains return loss', +w.box('Return loss').value, 66.025, 0.002);
  assertCase('1.001 is not called a perfect match', !w.root.textContent.includes('A perfect match reflects nothing'));
  w.click('1:1');
  assertCase('perfect match return loss infinity', w.box('Return loss').placeholder === '∞');
}
{
  const w = render('qwt', { load: 500 });
  w.click('Ideal √(50 × ZL)');
  near('QWT ideal slider accommodates 500 ohm load', +w.box('Line impedance').value, 158.11, 0.001);
  near('QWT ideal input', parseFloat(w.read('Zin with this line')), 50, 0.01);
  w.set('Line impedance', 150);
  near('QWT 150 ohm line with 500 ohm load', parseFloat(w.read('Zin with this line')), 45, 0.001);
}
{
  const w = render('coax', { length: 0, loss: 3 });
  near('zero-length line keeps the reader\'s loss setting', +w.box('One-way loss').value, 3, 0);
  assertCase('zero-length line says the loss has no effect yet', w.root.textContent.includes('has no effect yet'));
  assertCase('zero-length line keeps load impedance', w.read('Input Z (shack)') === '25 + j0 Ω');
  assertCase('no false loss claim for zero-length line', !w.root.textContent.includes('Loss makes the shack SWR'));
  w.set('Electrical length', 0.125);
  w.set('One-way loss', 3);
  assertCase('lossy line transforms correctly', w.read('Input Z (shack)') === '47.28 + j16.25 Ω');
}
{
  const w = render('length', { band: '40m' });
  near('40m default resonance in selected band', +w.box('Measured resonance').value, 7.15, 0.001);
  near('40m readout uses visible values', parseFloat(w.read('Estimated Lnew')), 5.1 * 7.15 / 7.074, 0.0005);
  const out = render('explorer', { r: 900, x: 250 });
  near('shortcode resistance clamps in UI', +out.box('Resistance R').value, 500, 0);
  assertCase('shortcode resistance clamps in calculation', out.read('Normalized z') === '10 + j5');
}
{
  const w = render('match', { mode: 'lnet', r: 1, x: 200, freq: 54 });
  const c1 = parseFloat(w.read('Step 1').match(/capacitor ([0-9.]+)/)[1]) * 1e-12;
  const c2 = parseFloat(w.read('Step 2').match(/capacitor ([0-9.]+)/)[1]) * 1e-12;
  const omega = 2 * Math.PI * 54e6;
  const ym = M.cdiv(M.cx(1), M.cx(1, 200 - 1 / (omega * c1)));
  const zin = M.cdiv(M.cx(1), M.cx(ym.re, ym.im + omega * c2));
  near('rounded high-Q component values still match', swrZ(zin.re, zin.im), 1, 0.005);
  assertCase('matching labels ideal unrounded result', w.root.textContent.includes('ideal unrounded result'));
}
{
  const w = render('sweep');
  assertCase('sweep formula uses higher precision and approximate equality',
    w.root.textContent.includes('14.292') && w.root.textContent.includes('14.088') && w.root.textContent.includes('≈'));
  const nearMatch = render('explorer', { r: 50, x: 0.2 });
  assertCase('nonzero X not exact match', !nearMatch.root.textContent.includes('Matched: R = 50'));
  const reactive = render('explorer', { r: 0, x: 0.2 });
  assertCase('pure reactance not short circuit', reactive.root.textContent.includes('Purely reactive load'));
}

// Recheck, Dec 22: loss returns when the line gets length again; NanoVNA display conventions.
{
  const w = render('coax', { length: 0, loss: 3 });
  w.set('Electrical length', 0.125);
  assertCase('loss applies again once the line has length', w.read('Input Z (shack)') === '47.28 + j16.25 Ω');
  const short = render('coax', { r: 0, x: 0, length: 0.25 });
  assertCase('short circuit through a quarter wave reads as open', short.read('Input Z (shack)') === '∞ Ω' && short.read('SWR at shack') === '∞:1');
  assertCase('no NaN for a short through the line', !/NaN/.test(short.root.textContent));
}
{
  // NanoVNA-D shows SWR above 199:1 (|Γ| > 0.99) as infinity.
  const w = render('explorer', { r: 0.5, x: 50 });
  assertCase('explorer flags NanoVNA-D infinity above 199:1', w.read('SWR').includes('∞ on NanoVNA-D'));
  const ok = render('explorer', { r: 25, x: 0 });
  assertCase('no NanoVNA-D flag at 2:1', ok.read('SWR') === '2.00:1');
}
{
  // NanoVNA R + L/C marker: L = X/ω for X >= 0, C = -1/(ωX) for X < 0 (same as firmware plot.c).
  const w = render('match', { mode: 'series', r: 50, x: 30, freq: 14.074 });
  assertCase('NanoVNA marker shows 0.339 µH for +j30 at 14.074 MHz', /^50 Ω, 0\.339\d* µH$/.test(w.read('Load on a NanoVNA R + L/C marker')));
  const c = render('match', { mode: 'series', r: 50, x: -40, freq: 14.074 });
  assertCase('NanoVNA marker shows about 283 pF for -j40 at 14.074 MHz', /^50 Ω, 282\.7\d* pF$/.test(c.read('Load on a NanoVNA R + L/C marker')));
  const s = render('swr', { swr: 2 });
  assertCase('SWR widget explains NanoVNA Saver return loss sign', s.root.textContent.includes('NanoVNA Saver labels the same number'));
}

// Every widget carries the disclaimer (Ron, Dec 22).
for (const wid of ['explorer', 'swr', 'length', 'sweep', 'coax', 'match', 'qwt']) {
  const w = render(wid);
  assertCase('disclaimer on ' + wid, w.root.textContent.includes('responsible for your own equipment'));
}

// ===== Independent recheck (Dec 22) =====
// Each widget's displayed numbers against independent formulas, including edge cases.
const cadd = (a, b) => M.cx(a.re + b.re, a.im + b.im);
M.cadd = cadd;
let checks = 0;
function expect(name, ok, detail) { checks++; if (!ok) { fails++; console.log('FAIL ' + name + ' ' + (detail || '')); } }
const C = M.cx;
// 1. explorer readouts vs independent formulas on a grid including edges
for (const R of [0, 0.5, 1, 12.5, 25, 49.5, 50, 50.5, 75, 100, 250, 500]) for (const X of [-250, -30, -0.5, 0, 0.5, 25, 250]) {
  const w = render('explorer', { r: R, x: X });
  const num = (R - 50) ** 2 + X * X, den = (R + 50) ** 2 + X * X;
  const m = Math.sqrt(num / den);
  const swr = m >= 0.9999999 ? Infinity : (1 + m) / (1 - m);
  const got = w.read('SWR');
  const want = isFinite(swr) ? swr.toFixed(2) + ':1' : '∞:1';
  expect(`explorer SWR R=${R} X=${X}`, got.startsWith(want), got + ' vs ' + want);
  const rl = w.read('Return loss');
  const wantRl = m > 0 ? (-20 * Math.log10(m)) : Infinity;
  expect(`explorer RL R=${R} X=${X}`, isFinite(wantRl) ? Math.abs(parseFloat(rl.replace('−','-')) - wantRl) < 0.006 : rl.startsWith('∞'), rl);
  expect(`explorer no NaN R=${R} X=${X}`, !/NaN|undefined/.test(w.root.textContent));
}
// 2. coax: rotation model vs textbook lossy-line formula Zin = Z0 (ZL + Z0 tanh(γl)) / (Z0 + ZL tanh(γl))
function ctanh(z) { // tanh of complex
  const e2 = M.cpolar(Math.exp(2 * z.re), 2 * z.im);
  return M.cdiv(M.cx(e2.re - 1, e2.im), M.cx(e2.re + 1, e2.im));
}
for (const [R, X] of [[25, 0], [100, 0], [200, 0], [50, -30], [36, -30], [10, 80], [300, -150]]) for (const len of [0.01, 0.125, 0.2, 0.25, 0.3333, 0.5, 0.77, 1]) for (const A of [0, 0.5, 3, 10]) {
  const w = render('coax', { r: R, x: X, length: len, loss: A });
  const alphaL = A / (20 * Math.log10(Math.E)); // nepers one way
  const gl = M.cx(alphaL, 2 * Math.PI * len);
  const t = ctanh(gl);
  const ZL = M.cx(R, X);
  const Zin = M.cmul(M.cx(50), M.cdiv(M.cadd(ZL, M.cmul(M.cx(50), t)), M.cadd(M.cx(50), M.cmul(ZL, t))));
  const txt = w.read('Input Z (shack)').replace(/−/g, '-').replace(' Ω', '');
  const mm = txt.match(/^(-?[\d.]+) ([+-]) j([\d.]+)$/);
  if (!mm) { expect(`coax parse ${R},${X},${len},${A}`, false, txt); continue; }
  const re = +mm[1], im = (mm[2] === '-' ? -1 : 1) * +mm[3];
  expect(`coax Zin R=${R} X=${X} l=${len} A=${A}`, Math.abs(re - Zin.re) < 0.006 * Math.max(1, Math.abs(Zin.re)) && Math.abs(im - Zin.im) < 0.006 * Math.max(1, Math.abs(Zin.im)), txt + ' vs ' + Zin.re.toFixed(3) + ',' + Zin.im.toFixed(3));
}
// 3. matching: parse displayed parts and rebuild the network (series mode and L-network, both sides of 50)
function parsePart(t) {
  const m = t.match(/(inductor|capacitor) ([0-9.e+-]+) (nH|µH|pF|µF)/);
  if (!m) return null;
  const k = { nH: 1e-9, 'µH': 1e-6, pF: 1e-12, 'µF': 1e-6 }[m[3]];
  return { kind: m[1], v: +m[2] * k };
}
for (const f of [1.8, 7.074, 14.074, 54]) for (const [R, X] of [[1, 0], [1, 200], [10, -150], [25, 0], [49.5, 30], [50, -30], [50, 40], [50.5, -10], [75, 25], [150, 40], [300, -200], [300, 200]]) {
  const w0 = 2 * Math.PI * f * 1e6;
  const ser = render('match', { mode: 'series', r: R, x: X, freq: f });
  const p = parsePart(ser.read('Step 1'));
  let Z = M.cx(R, X);
  if (p) Z = M.cadd(Z, M.cx(0, p.kind === 'inductor' ? w0 * p.v : -1 / (w0 * p.v)));
  expect(`series cancel f=${f} R=${R} X=${X}`, Math.abs(Z.im) < 0.01 * Math.max(1, Math.abs(X)) && Math.abs(Z.re - R) < 1e-9, JSON.stringify(Z));
  const ln = render('match', { mode: 'lnet', r: R, x: X, freq: f });
  const a = parsePart(ln.read('Step 1')), b = parsePart(ln.read('Step 2'));
  let Zr = M.cx(R, X);
  const s1 = ln.read('Step 1');
  const addSeries = (Z, q) => q ? M.cadd(Z, M.cx(0, q.kind === 'inductor' ? w0 * q.v : -1 / (w0 * q.v))) : Z;
  const addShunt = (Z, q) => { if (!q) return Z; const Y = M.cdiv(M.cx(1), Z); const B = q.kind === 'capacitor' ? w0 * q.v : -1 / (w0 * q.v); return M.cdiv(M.cx(1), M.cx(Y.re, Y.im + B)); };
  if (R === 50) Zr = addSeries(Zr, a);
  else if (s1.startsWith('Series')) Zr = addShunt(addSeries(Zr, a), b);
  else Zr = addSeries(addShunt(Zr, a), b);
  const swr = swrZ(Zr.re, Zr.im);
  expect(`L-network f=${f} R=${R} X=${X}`, swr < 1.01, 'SWR ' + swr.toFixed(4) + ' ' + s1 + ' / ' + ln.read('Step 2'));
  expect(`match no NaN f=${f} R=${R} X=${X}`, !/NaN|undefined/.test(ln.root.textContent + ser.root.textContent));
}
// 4. quarter-wave: compare to Z0^2/ZL
for (const ZL of [5, 12.5, 50, 100, 200, 500]) for (const Zl of [10, 50, 75, 93, 160]) {
  const w = render('qwt', { load: ZL, line: Zl });
  expect(`qwt ${ZL} on ${Zl}`, Math.abs(parseFloat(w.read('Zin with this line')) - Zl * Zl / ZL) < 0.006, w.read('Zin with this line'));
}
// 5. sweep crossings: compare interpolated crossings with bisection on the same model
{
  for (const [f0, r0, sh, lim] of [[14.2, 45, 1, 2], [14.15, 30, 2, 2], [14.25, 60, 0.5, 1.5], [14.2, 45, 4, 3], [14.33, 45, 1, 2], [14.0, 12.5, 1, 2]]) {
    const w = render('sweep', { f0: f0, r0: r0, sharpness: sh, limit: lim });
    const Zat = f => { const b = M.sweepBase((f - f0) * sh); return M.cx(Math.max(0.05, b.re * r0 / 45), b.im); };
    const s = f => { const z = Zat(f); return swrZ(z.re, z.im); };
    // find min on fine grid
    let fm = 14, sm = Infinity; for (let f = 14; f <= 14.35; f += 0.00001) { const v = s(f); if (v < sm) { sm = v; fm = f; } }
    const bis = (a, b) => { for (let i = 0; i < 80; i++) { const m = (a + b) / 2; ((s(a) - lim) * (s(m) - lim) <= 0) ? (b = m) : (a = m); } return (a + b) / 2; };
    const lo = s(14) >= lim && sm < lim ? bis(14, fm) : null;
    const hi = s(14.35) >= lim && sm < lim ? bis(fm, 14.35) : null;
    const tl = w.read('Lower crossing'), th = w.read('Upper crossing');
    const okLo = lo === null ? !/MHz/.test(tl) : Math.abs(parseFloat(tl) - lo) < 0.0006;
    const okHi = hi === null ? !/MHz/.test(th) : Math.abs(parseFloat(th) - hi) < 0.0006;
    expect(`sweep crossings ${f0}/${r0}/${sh}/${lim}`, okLo && okHi, tl + ' ' + th + ' vs ' + lo + ' ' + hi);
    if (lo && hi) {
      const fl = w.root.textContent.match(/= ([\d.]+) − ([\d.]+) ≈/);
      const errHz = fl ? Math.max(Math.abs(+fl[1] - hi), Math.abs(+fl[2] - lo)) * 1e6 : NaN;
      expect(`sweep formula endpoints within 5 Hz ${f0}/${r0}/${sh}/${lim}`, errHz < 5, errHz.toFixed(1) + ' Hz');
    }
    expect(`sweep no NaN ${f0}`, !/NaN|undefined/.test(w.root.textContent));
  }
}
// 6. length widget
for (const [L, fo, ft, band] of [[5.1, 14.2, 14.074, '20m'], [5.1, 14.225, 14.074, '20m'], [10.2, 7.04, 7.15, '40m'], [40, 1.9, 1.84, '160m'], [1.4, 51, 50.313, '6m']]) {
  const w = render('length', { length: L, fold: fo, ftarget: ft, band: band });
  expect(`length ${L} ${fo}->${ft}`, Math.abs(parseFloat(w.read('Estimated Lnew')) - L * fo / ft) < 0.0006, w.read('Estimated Lnew'));
}
// 7. SWR widget power split
for (const swr of [1, 1.2, 1.5, 2, 3, 5, 10, 20]) for (const p of [1, 100, 1500]) {
  const w = render('swr', { swr: swr, power: p });
  const m = (swr - 1) / (swr + 1);
  expect(`swr ${swr} @${p}`, Math.abs(parseFloat(w.read('Reflected power')) - p * m * m) < 0.006 && Math.abs(parseFloat(w.read('Accepted power')) - p * (1 - m * m)) < 0.006, w.read('Reflected power'));
}
console.log('independent recheck: ' + checks + ' checks');

console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
