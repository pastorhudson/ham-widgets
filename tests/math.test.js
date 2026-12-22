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
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
