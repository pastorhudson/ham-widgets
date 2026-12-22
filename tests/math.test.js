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
  near('zero-length line resets loss control', +w.box('One-way loss').value, 0, 0);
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

console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
