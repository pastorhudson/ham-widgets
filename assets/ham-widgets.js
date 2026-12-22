/*!
 * Ham Widgets
 * Interactive widgets for NI3N's "Understanding the Smith Chart: A Practical NanoVNA Guide".
 * No dependencies. Every widget is a <div class="hamw" data-widget="..."> that this
 * script turns into sliders, live formulas and SVG charts.
 */
(function () {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';
  var Z0 = 50;
  var MINUS = '\u2212';
  var INF = '\u221e';
  var DISCLAIMER = 'For learning only. The math is real, but don\u2019t rely on these results for your station: confirm with your own measurements. You are responsible for your own equipment and how you operate it.';
  var COL = {
    navy: '#1b3a4b',
    blue: '#2a6db5',
    orange: '#c8782a',
    red: '#b0363f',
    teal: '#0b7a75',
    grid: '#b9bec3',
    soft: '#5d7380',
    purple: '#6a4c93'
  };

  /* ------------------------------------------------------------------ */
  /* Complex numbers and RF helpers                                      */
  /* ------------------------------------------------------------------ */
  function cx(re, im) { return { re: re, im: im || 0 }; }
  function cadd(a, b) { return cx(a.re + b.re, a.im + b.im); }
  function csub(a, b) { return cx(a.re - b.re, a.im - b.im); }
  function cmul(a, b) { return cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re); }
  function cdiv(a, b) {
    var d = b.re * b.re + b.im * b.im;
    return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
  }
  function cabs(a) { return Math.sqrt(a.re * a.re + a.im * a.im); }
  function carg(a) { return Math.atan2(a.im, a.re); }
  function cpolar(m, t) { return cx(m * Math.cos(t), m * Math.sin(t)); }

  /** Reflection coefficient of impedance Z on a line of impedance z0. */
  function gammaOf(Z, z0) {
    z0 = z0 || Z0;
    return cdiv(csub(Z, cx(z0)), cadd(Z, cx(z0)));
  }
  /** Impedance from a reflection coefficient. */
  function zOf(G, z0) {
    z0 = z0 || Z0;
    var d = csub(cx(1), G);
    if (cabs(d) < 1e-12) { return cx(Infinity, 0); }
    return cmul(cx(z0), cdiv(cadd(cx(1), G), d));
  }
  function swrOf(m) { return m >= 0.9999999 ? Infinity : (1 + m) / (1 - m); }
  function log10(v) { return Math.log(v) / Math.LN10; }

  /* ------------------------------------------------------------------ */
  /* Formatting                                                          */
  /* ------------------------------------------------------------------ */
  /** Fixed decimals, real minus sign, no "-0.00". */
  function fx(v, d) {
    if (!isFinite(v)) { return v < 0 ? MINUS + INF : INF; }
    if (d === undefined) { d = 2; }
    var s = Math.abs(v).toFixed(d);
    if (parseFloat(s) === 0) { return (0).toFixed(d); }
    return (v < 0 ? MINUS : '') + s;
  }
  /** Up to d decimals, trailing zeros removed (25, 56.25, 12.5). */
  function tr(v, d) {
    if (!isFinite(v)) { return v < 0 ? MINUS + INF : INF; }
    if (d === undefined) { d = 2; }
    var s = Math.abs(v).toFixed(d);
    if (s.indexOf('.') >= 0) { s = s.replace(/0+$/, '').replace(/\.$/, ''); }
    if (parseFloat(s) === 0) { return '0'; }
    return (v < 0 ? MINUS : '') + s;
  }
  /** "25 + j30" style complex value. */
  function zs(Z, d) {
    if (!isFinite(Z.re) || !isFinite(Z.im)) { return INF; }
    if (d === undefined) { d = 2; }
    var imTxt = tr(Math.abs(Z.im), d);
    var neg = Z.im < 0 && imTxt !== '0';
    return tr(Z.re, d) + ' ' + (neg ? MINUS : '+') + ' j' + imTxt;
  }
  function swrTxt(v, d) { return isFinite(v) ? v.toFixed(d === undefined ? 2 : d) + ':1' : INF + ':1'; }
  function dbTxt(v, d) {
    if (!isFinite(v)) { return (v < 0 ? MINUS : '') + INF + ' dB'; }
    return fx(v, d === undefined ? 2 : d) + ' dB';
  }
  function degTxt(rad, d) { return fx(rad * 180 / Math.PI, d === undefined ? 1 : d) + '\u00b0'; }
  function gammaTxt(G) { return fx(cabs(G), 3) + ' \u2220 ' + degTxt(carg(G)); }
  function henryTxt(h) {
    if (!isFinite(h)) { return INF; }
    var uh = h * 1e6;
    return uh < 0.1 ? sig(uh * 1000) + ' nH' : sig(uh) + ' \u00b5H';
  }
  function faradTxt(f) {
    if (!isFinite(f)) { return INF; }
    var pf = f * 1e12;
    if (pf >= 10000) { return sig(pf / 1e6) + ' \u00b5F'; }
    return sig(pf) + ' pF';
  }
  // Retain enough significant figures for high-Q matching calculations.
  function sig(v) { return String(+v.toPrecision(6)); }
  function cfgNum(v, d) {
    var n = parseFloat(v);
    return isFinite(n) ? n : d;
  }

  /* ------------------------------------------------------------------ */
  /* DOM helpers                                                         */
  /* ------------------------------------------------------------------ */
  var uid = 0;
  function nextId(p) { uid += 1; return 'hamw-' + p + '-' + uid; }

  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    var k;
    if (attrs) {
      for (k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k) || attrs[k] === undefined || attrs[k] === null) { continue; }
        if (k === 'text') { e.textContent = attrs[k]; } else if (k === 'cls') { e.className = attrs[k]; } else { e.setAttribute(k, attrs[k]); }
      }
    }
    if (kids) {
      kids.forEach(function (c) {
        if (c) { e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
      });
    }
    return e;
  }
  function sv(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    var k;
    for (k in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, k) || attrs[k] === undefined || attrs[k] === null) { continue; }
      if (k === 'text') { e.textContent = attrs[k]; } else { e.setAttribute(k, attrs[k]); }
    }
    if (parent) { parent.appendChild(e); }
    return e;
  }
  function empty(e) { while (e.firstChild) { e.removeChild(e.firstChild); } }

  /** Text with _{sub} and ^{sup} markup, e.g. "Z_{L} − Z_{0}". */
  function rich(str) {
    var frag = document.createDocumentFragment();
    var re = /([_^])\{([^}]*)\}/g;
    var last = 0;
    var m;
    str = String(str);
    while ((m = re.exec(str)) !== null) {
      if (m.index > last) { frag.appendChild(document.createTextNode(str.slice(last, m.index))); }
      frag.appendChild(h(m[1] === '_' ? 'sub' : 'sup', { text: m[2] }));
      last = re.lastIndex;
    }
    if (last < str.length) { frag.appendChild(document.createTextNode(str.slice(last))); }
    return frag;
  }
  function setRich(e, str) { empty(e); e.appendChild(rich(str)); }

  /* ------------------------------------------------------------------ */
  /* Controls                                                            */
  /* ------------------------------------------------------------------ */
  /**
   * A labelled range slider with a number box beside it.
   * o: label, unit, min, max, step, value, decimals, onInput(v)
   */
  function slider(o) {
    var id = nextId('s');
    var dec = o.decimals === undefined ? 2 : o.decimals;
    var min = o.min;
    var max = o.max;
    var range = h('input', { type: 'range', id: id, min: min, max: max, step: o.step });
    var box = h('input', { type: 'number', min: min, max: max, step: o.boxStep || 'any', inputmode: 'decimal' });
    var lab = h('label', { 'for': id, cls: 'hamw-label' });
    lab.appendChild(rich(o.label));
    box.setAttribute('aria-label', String(o.label).replace(/[_^]\{([^}]*)\}/g, '$1') + (o.unit ? ' (' + String(o.unit).replace(/[_^]\{([^}]*)\}/g, '$1') + ')' : ''));
    var unit = h('span', { cls: 'hamw-unit' });
    unit.appendChild(rich(o.unit || ''));
    var row = h('div', { cls: 'hamw-row' }, [
      h('div', { cls: 'hamw-rowhead' }, [lab, h('span', { cls: 'hamw-boxwrap' }, [box, unit])]),
      range
    ]);
    var value = o.value;
    function clamp(v) { return Math.min(max, Math.max(min, v)); }
    function showBox(v) { box.value = isFinite(v) ? (o.fixed ? (+v).toFixed(dec) : String(+(+v).toFixed(dec))) : ''; }
    function show(v) { range.value = v; showBox(v); }
    range.addEventListener('input', function () {
      value = +range.value;
      showBox(value);
      o.onInput(value);
    });
    box.addEventListener('input', function () {
      var v = parseFloat(box.value);
      if (!isFinite(v) || v < min || v > max) { return; }
      value = v;
      range.value = v;
      o.onInput(value);
    });
    box.addEventListener('change', function () {
      var v = parseFloat(box.value);
      if (!isFinite(v)) { showBox(value); return; }
      value = clamp(v);
      show(value);
      o.onInput(value);
    });
    value = clamp(value);
    show(value);
    return {
      el: row,
      get: function () { return value; },
      set: function (v, fire) {
        value = clamp(v);
        show(value);
        if (fire) { o.onInput(value); }
      },
      /** Show a value that may sit outside the slider (e.g. infinity) without changing limits. */
      display: function (v) {
        if (!isFinite(v)) { box.value = ''; box.placeholder = INF; range.value = v > 0 ? max : min; return; }
        box.placeholder = '';
        // The numeric readout is the true value; only the range thumb is bounded.
        value = v;
        range.value = clamp(v);
        showBox(v);
      },
      setRange: function (lo, hi, step) {
        min = lo; max = hi;
        range.min = lo; range.max = hi; box.min = lo; box.max = hi;
        if (step) { range.step = step; }
        value = clamp(value);
        show(value);
      }
    };
  }

  /** A row of small buttons. items: [{label, onClick}] */
  function chips(title, items) {
    var wrap = h('div', { cls: 'hamw-chips', role: 'group', 'aria-label': title });
    if (title) { wrap.appendChild(h('span', { cls: 'hamw-chiptitle', text: title })); }
    items.forEach(function (it) {
      var b = h('button', { type: 'button', cls: 'hamw-chip' });
      b.appendChild(rich(it.label));
      b.addEventListener('click', it.onClick);
      wrap.appendChild(b);
    });
    return wrap;
  }

  /** A labelled <select>. options: [[value, label]] */
  function select(label, options, value, onChange) {
    var id = nextId('sel');
    var sel = h('select', { id: id });
    options.forEach(function (op) {
      var o = h('option', { value: op[0], text: op[1] });
      if (String(op[0]) === String(value)) { o.selected = true; }
      sel.appendChild(o);
    });
    sel.addEventListener('change', function () { onChange(sel.value); });
    var row = h('div', { cls: 'hamw-row hamw-selectrow' }, [h('label', { 'for': id, cls: 'hamw-label', text: label }), sel]);
    return { el: row, get: function () { return sel.value; }, set: function (v) { sel.value = v; } };
  }

  /** Two or more radio choices in a segmented control. */
  function segmented(label, options, value, onChange) {
    var name = nextId('seg');
    var wrap = h('div', { cls: 'hamw-seg', role: 'radiogroup', 'aria-label': label });
    var inputs = [];
    options.forEach(function (op) {
      var id = nextId('r');
      var inp = h('input', { type: 'radio', name: name, id: id, value: op[0] });
      if (op[0] === value) { inp.checked = true; }
      inp.addEventListener('change', function () { if (inp.checked) { onChange(op[0]); } });
      inputs.push(inp);
      wrap.appendChild(inp);
      wrap.appendChild(h('label', { 'for': id, text: op[1] }));
    });
    return {
      el: wrap,
      set: function (v) { inputs.forEach(function (i) { i.checked = i.value === v; }); }
    };
  }

  /** Grid of read-outs. defs: [{key, label, wide}] */
  function readouts(defs) {
    var wrap = h('dl', { cls: 'hamw-readouts' });
    var map = {};
    defs.forEach(function (d) {
      var dt = h('dt');
      dt.appendChild(rich(d.label));
      var dd = h('dd');
      wrap.appendChild(h('div', { cls: 'hamw-ro' + (d.wide ? ' hamw-wide' : '') }, [dt, dd]));
      map[d.key] = dd;
    });
    return {
      el: wrap,
      set: function (k, v) { setRich(map[k], v); }
    };
  }

  /** The white card every widget sits in. */
  function card(root, title, intro) {
    empty(root);
    root.classList.add('hamw-ready');
    var head = h('div', { cls: 'hamw-title', role: 'heading', 'aria-level': '4', text: title });
    var figs = h('div', { cls: 'hamw-figs' });
    var panel = h('div', { cls: 'hamw-panel' });
    var note = h('p', { cls: 'hamw-note', 'aria-live': 'polite' });
    var formulas = h('div', { cls: 'hamw-formulas' });
    root.appendChild(head);
    if (intro) { root.appendChild(h('p', { cls: 'hamw-intro', text: intro })); }
    root.appendChild(h('div', { cls: 'hamw-body' }, [figs, panel]));
    root.appendChild(note);
    root.appendChild(formulas);
    root.appendChild(h('p', { cls: 'hamw-disclaimer', text: DISCLAIMER }));
    return {
      figs: figs,
      panel: panel,
      note: function (text, tone) {
        setRich(note, text || '');
        note.className = 'hamw-note' + (tone ? ' hamw-' + tone : '');
        note.style.display = text ? '' : 'none';
      },
      formulas: function (lines) {
        empty(formulas);
        lines.forEach(function (l) {
          var d = h('div', { cls: 'hamw-fline' });
          d.appendChild(rich(l));
          formulas.appendChild(d);
        });
      }
    };
  }

  /* ------------------------------------------------------------------ */
  /* Smith chart (SVG)                                                   */
  /* ------------------------------------------------------------------ */
  function SmithChart(parent, opts) {
    opts = opts || {};
    var c = 200;
    var R = 168;
    this.c = c;
    this.R = R;
    var svg = sv('svg', { viewBox: '0 0 400 400', 'class': 'hamw-smith', role: 'img', 'aria-label': opts.label || 'Smith chart' });
    this.svg = svg;
    var clipId = nextId('clip');
    var defs = sv('defs', {}, svg);
    var cp = sv('clipPath', { id: clipId }, defs);
    sv('circle', { cx: c, cy: c, r: R }, cp);

    sv('path', { d: 'M ' + (c - R) + ' ' + c + ' A ' + R + ' ' + R + ' 0 0 1 ' + (c + R) + ' ' + c + ' Z', fill: '#eef3f9' }, svg);
    sv('path', { d: 'M ' + (c - R) + ' ' + c + ' A ' + R + ' ' + R + ' 0 0 0 ' + (c + R) + ' ' + c + ' Z', fill: '#f9f5ef' }, svg);

    var grid = sv('g', { 'clip-path': 'url(#' + clipId + ')', fill: 'none', stroke: COL.grid, 'stroke-width': 0.9 }, svg);
    var vals = [0.2, 0.5, 1, 2, 5];
    vals.forEach(function (r) {
      sv('circle', { cx: c + (r / (1 + r)) * R, cy: c, r: (1 / (1 + r)) * R }, grid);
    });
    vals.forEach(function (x) {
      [x, -x].forEach(function (xx) {
        sv('circle', { cx: c + R, cy: c - (1 / xx) * R, r: Math.abs(1 / xx) * R }, grid);
      });
    });
    sv('line', { x1: c - R, y1: c, x2: c + R, y2: c, stroke: COL.navy, 'stroke-width': 1.2 }, svg);
    sv('circle', { cx: c, cy: c, r: R, fill: 'none', stroke: COL.navy, 'stroke-width': 2 }, svg);

    var labels = sv('g', { 'class': 'hamw-axislabels' }, svg);
    vals.forEach(function (r) {
      var g = (r - 1) / (r + 1);
      sv('text', { x: c + g * R + 3, y: c - 4, text: tr(r * Z0, 0), 'font-size': 10, fill: COL.soft }, labels);
    });
    vals.forEach(function (x) {
      [x, -x].forEach(function (xx) {
        var G = gammaOf(cx(0, xx * Z0));
        var a = carg(G);
        var px = c + Math.cos(a) * (R + 15);
        var py = c - Math.sin(a) * (R + 15) + 3.5;
        sv('text', { x: px, y: py, 'text-anchor': 'middle', 'font-size': 10, fill: xx > 0 ? COL.blue : COL.orange, text: (xx > 0 ? '+j' : MINUS + 'j') + tr(Math.abs(xx) * Z0, 0) }, labels);
      });
    });
    if (opts.regions !== false) {
      sv('text', { x: c, y: c - R + 22, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: COL.blue, text: 'Inductive (+jX)' }, labels);
      sv('text', { x: c, y: c + R - 12, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: COL.orange, text: 'Capacitive (' + MINUS + 'jX)' }, labels);
    }
    this.clipLayer = sv('g', { 'clip-path': 'url(#' + clipId + ')' }, svg);
    this.layer = sv('g', {}, svg);
    this.labelLayer = sv('g', {}, svg);
    parent.appendChild(h('div', { cls: 'hamw-fig' }, [svg]));
  }
  SmithChart.prototype.p = function (G) { return [this.c + G.re * this.R, this.c - G.im * this.R]; };
  SmithChart.prototype.clear = function () { empty(this.clipLayer); empty(this.layer); empty(this.labelLayer); };
  SmithChart.prototype.setLabel = function (t) { this.svg.setAttribute('aria-label', t); };
  /** Constant normalized-resistance circle. */
  SmithChart.prototype.rCircle = function (r, color, w) {
    if (!isFinite(r) || r < 0) { return; }
    sv('circle', { cx: this.c + (r / (1 + r)) * this.R, cy: this.c, r: (1 / (1 + r)) * this.R, fill: 'none', stroke: color, 'stroke-width': w || 2.2 }, this.clipLayer);
  };
  /** Constant normalized-reactance arc. */
  SmithChart.prototype.xArc = function (x, color, w) {
    if (!isFinite(x)) { return; }
    if (Math.abs(x) < 1e-4) {
      sv('line', { x1: this.c - this.R, y1: this.c, x2: this.c + this.R, y2: this.c, stroke: color, 'stroke-width': w || 2.2 }, this.clipLayer);
      return;
    }
    sv('circle', { cx: this.c + this.R, cy: this.c - (1 / x) * this.R, r: Math.abs(1 / x) * this.R, fill: 'none', stroke: color, 'stroke-width': w || 2.2 }, this.clipLayer);
  };
  /** Constant |Γ| (constant SWR) circle. */
  SmithChart.prototype.gCircle = function (m, color, dash, w) {
    if (!(m > 0.002) || m > 1.0001) { return; }
    sv('circle', { cx: this.c, cy: this.c, r: m * this.R, fill: 'none', stroke: color, 'stroke-width': w || 1.6, 'stroke-dasharray': dash || null }, this.layer);
  };
  /** Polyline through a list of Γ points, optional arrow at the end. */
  SmithChart.prototype.path = function (pts, color, w, dash, arrow) {
    var self = this;
    if (!pts.length) { return; }
    var d = pts.map(function (G, i) { var q = self.p(G); return (i ? 'L' : 'M') + q[0].toFixed(2) + ' ' + q[1].toFixed(2); }).join(' ');
    sv('path', { d: d, fill: 'none', stroke: color, 'stroke-width': w || 2.4, 'stroke-dasharray': dash || null, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, this.layer);
    if (arrow && pts.length > 1) {
      var a = this.p(pts[pts.length - 1]);
      var i = pts.length - 2;
      var b = this.p(pts[i]);
      while (i > 0 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 6) { i -= 1; b = this.p(pts[i]); }
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1) { arrowHead(this.layer, b, a, color); }
    }
  };
  SmithChart.prototype.dot = function (G, color, label, opt) {
    opt = opt || {};
    var q = this.p(G);
    sv('circle', { cx: q[0], cy: q[1], r: opt.r || 6, fill: color, stroke: '#fff', 'stroke-width': 2 }, this.layer);
    if (label) {
      var dx = opt.dx === undefined ? 10 : opt.dx;
      var dy = opt.dy === undefined ? -10 : opt.dy;
      var x = q[0] + dx;
      var anchor = opt.anchor || 'start';
      if (opt.anchor === undefined && x > 300) { anchor = 'end'; x = q[0] - dx; }
      haloText(this.labelLayer, x, q[1] + dy, label, color, anchor, opt.size || 12, opt.weight || 700);
    }
  };
  SmithChart.prototype.landmarks = function () {
    this.dot(cx(-1, 0), COL.red, null, { r: 4 });
    this.dot(cx(1, 0), COL.red, null, { r: 4 });
    this.dot(cx(0, 0), COL.teal, null, { r: 3.5 });
  };

  function arrowHead(parent, from, to, color) {
    var ang = Math.atan2(to[1] - from[1], to[0] - from[0]);
    var L = 11;
    var W = 5.5;
    var bx = to[0] - L * Math.cos(ang);
    var by = to[1] - L * Math.sin(ang);
    var p1 = [bx + W * Math.sin(ang), by - W * Math.cos(ang)];
    var p2 = [bx - W * Math.sin(ang), by + W * Math.cos(ang)];
    sv('polygon', { points: [to, p1, p2].map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '), fill: color }, parent);
  }
  function haloText(parent, x, y, text, color, anchor, size, weight) {
    sv('text', { x: x, y: y, 'text-anchor': anchor || 'start', 'font-size': size || 12, 'font-weight': weight || 700, fill: color, stroke: '#ffffff', 'stroke-width': 3.5, 'stroke-linejoin': 'round', 'paint-order': 'stroke', text: text }, parent);
  }

  /* ------------------------------------------------------------------ */
  /* Line chart (SVG)                                                    */
  /* ------------------------------------------------------------------ */
  function LineChart(parent, o) {
    this.W = 400;
    this.H = o.height || 220;
    this.m = { l: 46, r: 12, t: 14, b: 36 };
    this.o = o;
    var svg = sv('svg', { viewBox: '0 0 ' + this.W + ' ' + this.H, 'class': 'hamw-line', role: 'img', 'aria-label': o.label || 'Chart' });
    this.svg = svg;
    var clipId = nextId('lc');
    var cp = sv('clipPath', { id: clipId }, sv('defs', {}, svg));
    sv('rect', { x: this.m.l, y: this.m.t, width: this.W - this.m.l - this.m.r, height: this.H - this.m.t - this.m.b }, cp);
    this.axes = sv('g', {}, svg);
    this.data = sv('g', { 'clip-path': 'url(#' + clipId + ')' }, svg);
    this.top = sv('g', {}, svg);
    if (o.title) { /* title drawn by caller as html */ }
    parent.appendChild(h('div', { cls: 'hamw-fig' }, [
      o.title ? h('div', { cls: 'hamw-figtitle', text: o.title }) : null,
      svg
    ]));
    this.setRange(o.xmin, o.xmax, o.ymin, o.ymax, o.xticks, o.yticks);
  }
  LineChart.prototype.sx = function (v) { return this.m.l + (v - this.xmin) / (this.xmax - this.xmin) * (this.W - this.m.l - this.m.r); };
  LineChart.prototype.sy = function (v) { return this.H - this.m.b - (v - this.ymin) / (this.ymax - this.ymin) * (this.H - this.m.t - this.m.b); };
  LineChart.prototype.setRange = function (xmin, xmax, ymin, ymax, xticks, yticks) {
    var self = this;
    this.xmin = xmin; this.xmax = xmax; this.ymin = ymin; this.ymax = ymax;
    empty(this.axes);
    var o = this.o;
    var x0 = this.m.l;
    var x1 = this.W - this.m.r;
    var y0 = this.H - this.m.b;
    var y1 = this.m.t;
    (yticks || []).forEach(function (t) {
      var y = self.sy(t);
      sv('line', { x1: x0, x2: x1, y1: y, y2: y, stroke: '#e3e7ea', 'stroke-width': 1 }, self.axes);
      sv('text', { x: x0 - 5, y: y + 3.5, 'text-anchor': 'end', 'font-size': 10, fill: COL.soft, text: o.yfmt ? o.yfmt(t) : tr(t, 2) }, self.axes);
    });
    (xticks || []).forEach(function (t) {
      var x = self.sx(t);
      sv('line', { x1: x, x2: x, y1: y0, y2: y0 + 4, stroke: COL.soft, 'stroke-width': 1 }, self.axes);
      sv('text', { x: x, y: y0 + 15, 'text-anchor': 'middle', 'font-size': 10, fill: COL.soft, text: o.xfmt ? o.xfmt(t) : tr(t, 3) }, self.axes);
    });
    sv('line', { x1: x0, x2: x1, y1: y0, y2: y0, stroke: COL.navy, 'stroke-width': 1.2 }, this.axes);
    sv('line', { x1: x0, x2: x0, y1: y0, y2: y1, stroke: COL.navy, 'stroke-width': 1.2 }, this.axes);
    if (o.xlabel) { sv('text', { x: (x0 + x1) / 2, y: this.H - 4, 'text-anchor': 'middle', 'font-size': 11, fill: COL.navy, text: o.xlabel }, this.axes); }
    if (o.ylabel) { sv('text', { x: 12, y: (y0 + y1) / 2, 'text-anchor': 'middle', 'font-size': 11, fill: COL.navy, transform: 'rotate(-90 12 ' + ((y0 + y1) / 2) + ')', text: o.ylabel }, this.axes); }
  };
  LineChart.prototype.clear = function () { empty(this.data); empty(this.top); };
  LineChart.prototype.line = function (pts, color, w, dash) {
    var self = this;
    var d = pts.map(function (p, i) {
      var y = Math.max(-1e4, Math.min(1e4, self.sy(p[1])));
      return (i ? 'L' : 'M') + self.sx(p[0]).toFixed(2) + ' ' + y.toFixed(2);
    }).join(' ');
    sv('path', { d: d, fill: 'none', stroke: color, 'stroke-width': w || 2.2, 'stroke-dasharray': dash || null, 'stroke-linejoin': 'round' }, this.data);
  };
  LineChart.prototype.hline = function (y, color, dash, label) {
    sv('line', { x1: this.m.l, x2: this.W - this.m.r, y1: this.sy(y), y2: this.sy(y), stroke: color, 'stroke-width': 1.3, 'stroke-dasharray': dash || null }, this.data);
    if (!label) { return; }
    // A value above the scale keeps its label at the top edge, marked with an arrow.
    var over = y > this.ymax;
    var under = y < this.ymin;
    var ly = over ? this.m.t + 11 : under ? this.H - this.m.b - 4 : this.sy(y) - 4;
    haloText(this.top, this.W - this.m.r - 3, ly, (over ? '\u2191 ' : under ? '\u2193 ' : '') + label, color, 'end', 10, 600);
  };
  LineChart.prototype.vline = function (x, color, dash, label, labelY) {
    if (x < this.xmin || x > this.xmax) { return; }
    sv('line', { x1: this.sx(x), x2: this.sx(x), y1: this.m.t, y2: this.H - this.m.b, stroke: color, 'stroke-width': 1.3, 'stroke-dasharray': dash || null }, this.data);
    if (label) { haloText(this.top, this.sx(x) + 3, labelY === undefined ? this.m.t + 10 : labelY, label, color, 'start', 10, 600); }
  };
  LineChart.prototype.dot = function (x, y, color, label, anchor) {
    if (x < this.xmin || x > this.xmax || y < this.ymin || y > this.ymax) { return; }
    sv('circle', { cx: this.sx(x), cy: this.sy(y), r: 4.5, fill: color, stroke: '#fff', 'stroke-width': 1.5 }, this.top);
    if (label) { haloText(this.top, this.sx(x) + (anchor === 'end' ? -7 : 7), this.sy(y) - 7, label, color, anchor || 'start', 10, 700); }
  };
  LineChart.prototype.band = function (xa, xb, color) {
    var a = Math.max(this.xmin, Math.min(xa, xb));
    var b = Math.min(this.xmax, Math.max(xa, xb));
    if (b <= a) { return; }
    sv('rect', { x: this.sx(a), y: this.m.t, width: this.sx(b) - this.sx(a), height: this.H - this.m.t - this.m.b, fill: color, opacity: 0.12 }, this.data);
  };
  LineChart.prototype.legend = function (items) {
    var self = this;
    var x = this.m.l + 8;
    items.forEach(function (it) {
      sv('line', { x1: x, x2: x + 16, y1: self.m.t + 8, y2: self.m.t + 8, stroke: it[1], 'stroke-width': 2.5, 'stroke-dasharray': it[2] || null }, self.top);
      var t = haloText(self.top, x + 20, self.m.t + 12, it[0], COL.navy, 'start', 10, 600);
      x += 30 + it[0].length * 5.6;
    });
  };

  function niceTicks(lo, hi, n) {
    var span = hi - lo;
    if (!(span > 0)) { return [lo]; }
    var raw = span / (n || 5);
    var mag = Math.pow(10, Math.floor(log10(raw)));
    var f = raw / mag;
    var step = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * mag;
    var out = [];
    var t = Math.ceil(lo / step - 1e-9) * step;
    for (; t <= hi + 1e-9; t += step) { out.push(+t.toFixed(10)); }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Shared data from the article                                        */
  /* ------------------------------------------------------------------ */
  var BANDS = [
    ['160m', 1.800, 2.000, 1.840],
    ['80m', 3.500, 4.000, 3.573],
    ['40m', 7.000, 7.300, 7.074],
    ['30m', 10.100, 10.150, 10.136],
    ['20m', 14.000, 14.350, 14.074],
    ['17m', 18.068, 18.168, 18.100],
    ['15m', 21.000, 21.450, 21.074],
    ['12m', 24.890, 24.990, 24.915],
    ['10m', 28.000, 29.700, 28.074],
    ['6m', 50.000, 54.000, 50.313]
  ];
  function bandOf(name) {
    var i;
    for (i = 0; i < BANDS.length; i++) { if (BANDS[i][0] === name) { return BANDS[i]; } }
    return null;
  }

  var W = {};

  /* ------------------------------------------------------------------ */
  /* 1. Impedance explorer (lessons 1, 2, 4, 5)                          */
  /* ------------------------------------------------------------------ */
  W.explorer = function (root, cfg) {
    var st = { R: cfgNum(cfg.r, 75), X: cfgNum(cfg.x, 25) };
    var ui = card(root, cfg.title || 'Impedance explorer',
      'Move R and X to place a load on the 50 \u03a9 Smith chart. The point sits where its resistance circle and reactance arc cross.');
    var chart = new SmithChart(ui.figs, { label: 'Smith chart' });
    var sR = slider({ label: 'Resistance R', unit: '\u03a9', min: 0, max: 500, step: 0.5, value: st.R, onInput: function (v) { st.R = v; update(); } });
    var sX = slider({ label: 'Reactance X', unit: '\u03a9', min: -250, max: 250, step: 0.5, value: st.X, onInput: function (v) { st.X = v; update(); } });
    var presets = [[50, 0], [25, 0], [100, 0], [75, 25], [50, -25], [50, -30], [50, 25], [12.5, 0]];
    ui.panel.appendChild(sR.el);
    ui.panel.appendChild(sX.el);
    ui.panel.appendChild(chips('Try:', presets.map(function (p) {
      return { label: zs(cx(p[0], p[1])), onClick: function () { st.R = p[0]; st.X = p[1]; sR.set(p[0]); sX.set(p[1]); update(); } };
    })));
    var ro = readouts([
      { key: 'z', label: 'Normalized z' },
      { key: 'polar', label: '|Z| and phase \u03b8' },
      { key: 'g', label: 'Reflection \u0393' },
      { key: 'swr', label: 'SWR' },
      { key: 'rl', label: 'Return loss' },
      { key: 's11', label: 'S11 log magnitude' },
      { key: 'refl', label: 'Reflected power' },
      { key: 'ml', label: 'Mismatch loss' }
    ]);
    ui.panel.appendChild(ro.el);

    function update() {
      var R = st.R;
      var X = st.X;
      var Z = cx(R, X);
      var zn = cx(R / Z0, X / Z0);
      var G = gammaOf(Z);
      var m = cabs(G);
      var swr = swrOf(m);
      var rl = m > 0 ? -20 * log10(m) : Infinity;
      var refl = m * m;
      var ml = refl < 1 ? -10 * log10(1 - refl) : Infinity;

      chart.clear();
      chart.landmarks();
      chart.rCircle(zn.re, COL.teal, 2.2);
      chart.xArc(zn.im, zn.im >= 0 ? COL.blue : COL.orange, 2.2);
      chart.gCircle(m, COL.navy, '5 4', 1.4);
      chart.dot(G, COL.red, zs(Z) + ' \u03a9');
      chart.setLabel('Smith chart showing ' + zs(Z) + ' ohms, SWR ' + swrTxt(swr));

      ro.set('z', zs(zn, 3));
      ro.set('polar', tr(Math.sqrt(R * R + X * X), 2) + ' \u03a9 \u2220 ' + degTxt(Math.atan2(X, R)));
      ro.set('g', gammaTxt(G));
      // NanoVNA-D firmware shows SWR as infinity once |Γ| passes 0.99 (about 199:1).
      ro.set('swr', swrTxt(swr) + (isFinite(swr) && m > 0.99 ? ' (\u221e on NanoVNA-D)' : ''));
      ro.set('rl', dbTxt(rl));
      ro.set('s11', dbTxt(m > 0 ? 20 * log10(m) : -Infinity));
      ro.set('refl', fx(refl * 100, 2) + '%');
      ro.set('ml', dbTxt(ml));

      var near0 = X === 0;
      var near50 = R === Z0;
      if (R === 0 && near0) {
        ui.note('Ideal short circuit: left edge of the chart, |\u0393| = 1.', 'warn');
      } else if (near0 && near50) {
        ui.note('Matched: R = 50 \u03a9 and X = 0. SWR 1:1 at the chart center.', 'good');
      } else if (near0) {
        ui.note('Resonant (X = 0) but mismatched: R = ' + tr(R) + ' \u03a9 gives ' + swrTxt(swr) + '. Look at resistance and matching, not element length.', 'warn');
      } else if (near50) {
        ui.note('R is exactly 50 \u03a9 but X \u2260 0, so it is not a match. Cancel the reactance to reach the center.', 'warn');
      } else if (R === 0) {
        ui.note('Purely reactive load: all incident power is reflected in the ideal model.', 'warn');
      } else if (X > 0) {
        ui.note('Inductive (+jX), upper half. Near the fundamental resonance of a quarter-wave vertical this usually means the element is electrically too long.', 'blue');
      } else {
        ui.note('Capacitive (' + MINUS + 'jX), lower half. Near the fundamental resonance of a quarter-wave vertical this usually means the element is electrically too short.', 'orange');
      }

      ui.formulas([
        'z = Z / Z_{0} = (' + tr(R) + ' / 50) + j(' + tr(X) + ' / 50) = ' + zs(zn, 3),
        '\u0393 = (Z_{L} ' + MINUS + ' Z_{0}) / (Z_{L} + Z_{0}) = (' + zs(Z) + ' ' + MINUS + ' 50) / (' + zs(Z) + ' + 50) = ' + gammaTxt(G),
        'SWR = (1 + |\u0393|) / (1 ' + MINUS + ' |\u0393|) = (1 + ' + fx(m, 3) + ') / (1 ' + MINUS + ' ' + fx(m, 3) + ') = ' + swrTxt(swr),
        'Return loss = ' + MINUS + '20 log_{10}(|\u0393|) = ' + MINUS + '20 log_{10}(' + fx(m, 3) + ') = ' + dbTxt(rl)
      ]);
    }
    st.R = sR.get(); st.X = sX.get();
    update();
  };

  /* ------------------------------------------------------------------ */
  /* 2. SWR, reflection coefficient and power (lesson 5)                 */
  /* ------------------------------------------------------------------ */
  W.swr = function (root, cfg) {
    var st = { swr: Math.max(1, cfgNum(cfg.swr, 2)), p: cfgNum(cfg.power, 100) };
    var ui = card(root, cfg.title || 'SWR, return loss and reflected power',
      'Set the SWR (or the return loss your NanoVNA shows) and the incident power.');
    var chart = new SmithChart(ui.figs, { label: 'Constant SWR circles', regions: false });
    var barHolder = h('div', { cls: 'hamw-fig' });
    ui.figs.appendChild(barHolder);
    var bar = sv('svg', { viewBox: '0 0 400 96', 'class': 'hamw-bar', role: 'img', 'aria-label': 'Accepted and reflected power' });
    barHolder.appendChild(bar);

    var maxSWR = 20;
    var minRL = -20 * log10((maxSWR - 1) / (maxSWR + 1));
    var sS = slider({ label: 'SWR', unit: ':1', min: 1, max: maxSWR, step: 0.01, decimals: 6, value: st.swr, onInput: function (v) { st.swr = v; syncRL(); update(); } });
    var sRL = slider({ label: 'Return loss', unit: 'dB', min: minRL, max: 100, step: 0.01, decimals: 3, value: 9.54, onInput: function (v) {
      var m = Math.pow(10, -v / 20);
      st.swr = Math.min(maxSWR, swrOf(m));
      sS.set(st.swr);
      syncRL();
      update();
    } });
    var sP = slider({ label: 'Incident power', unit: 'W', min: 1, max: 1500, step: 1, value: st.p, decimals: 0, onInput: function (v) { st.p = v; update(); } });
    function syncRL() {
      var m = (st.swr - 1) / (st.swr + 1);
      sRL.display(m > 0 ? -20 * log10(m) : Infinity);
    }
    ui.panel.appendChild(sS.el);
    ui.panel.appendChild(sRL.el);
    ui.panel.appendChild(sP.el);
    ui.panel.appendChild(chips('Try:', [1, 1.2, 1.5, 2, 3, 5, 10].map(function (v) {
      return { label: v + ':1', onClick: function () { st.swr = v; sS.set(v); syncRL(); update(); } };
    })));
    var ro = readouts([
      { key: 'g', label: '|\u0393|' },
      { key: 's11', label: 'S11 log magnitude' },
      { key: 'pct', label: 'Reflected' },
      { key: 'refl', label: 'Reflected power' },
      { key: 'acc', label: 'Accepted power' },
      { key: 'ml', label: 'Mismatch loss' }
    ]);
    ui.panel.appendChild(ro.el);

    function drawBar(frac, p) {
      empty(bar);
      var x0 = 8;
      var w = 384;
      var accW = w * (1 - frac);
      sv('rect', { x: x0, y: 14, width: Math.max(0, accW), height: 34, fill: COL.teal, rx: 3 }, bar);
      if (frac > 0) { sv('rect', { x: x0 + accW, y: 14, width: w * frac, height: 34, fill: COL.red, rx: 3 }, bar); }
      sv('text', { x: x0, y: 70, 'font-size': 12, 'font-weight': 700, fill: COL.teal, text: 'Accepted ' + tr(p * (1 - frac), 2) + ' W' }, bar);
      sv('text', { x: x0 + w, y: 70, 'text-anchor': 'end', 'font-size': 12, 'font-weight': 700, fill: COL.red, text: 'Reflected ' + tr(p * frac, 2) + ' W' }, bar);
      sv('text', { x: x0, y: 89, 'font-size': 10.5, fill: COL.soft, text: 'Accepted power is not necessarily radiated power; losses still matter.' }, bar);
    }

    function update() {
      var swr = st.swr;
      var m = (swr - 1) / (swr + 1);
      var frac = m * m;
      var rl = m > 0 ? -20 * log10(m) : Infinity;
      var ml = -10 * log10(1 - frac);
      chart.clear();
      [1.5, 2, 3, 5].forEach(function (s) {
        var mm = (s - 1) / (s + 1);
        chart.gCircle(mm, COL.grid, '4 4', 1.3);
        var q = chart.p(cx(0, mm));
        haloText(chart.labelLayer, q[0], q[1] - 3, s + ':1', COL.soft, 'middle', 10, 600);
      });
      chart.gCircle(m, COL.red, null, 2.6);
      chart.dot(cx(0, 0), COL.teal, null, { r: 4 });
      if (m > 0.01) { haloText(chart.labelLayer, chart.c + m * chart.R * 0.707 + 4, chart.c + m * chart.R * 0.707 + 14, swrTxt(swr) + ', |\u0393| = ' + fx(m, 3), COL.red, 'start', 12, 700); }
      chart.setLabel('Constant SWR circle for ' + swrTxt(swr));
      drawBar(frac, st.p);

      ro.set('g', fx(m, 4));
      ro.set('s11', dbTxt(m > 0 ? 20 * log10(m) : -Infinity));
      ro.set('pct', fx(frac * 100, 2) + '%');
      ro.set('refl', tr(st.p * frac, 2) + ' W');
      ro.set('acc', tr(st.p * (1 - frac), 2) + ' W');
      ro.set('ml', dbTxt(ml));
      ui.note(swr === 1 ? 'A perfect match reflects nothing.' :
        'At ' + swrTxt(swr) + ' the line reflects ' + fx(frac * 100, 2) + '% of the incident power' +
        (Math.abs(swr - 2) < 0.005 ? ', not half.' : '.'));
      ui.formulas([
        '|\u0393| = (SWR ' + MINUS + ' 1) / (SWR + 1) = (' + tr(swr, 6) + ' ' + MINUS + ' 1) / (' + tr(swr, 6) + ' + 1) = ' + fx(m, 4),
        'P_{reflected} = P_{incident} \u00d7 |\u0393|^{2} = ' + tr(st.p, 0) + ' W \u00d7 ' + fx(frac, 4) + ' = ' + tr(st.p * frac, 2) + ' W',
        'Return loss = ' + MINUS + '20 log_{10}(|\u0393|) = ' + dbTxt(rl) + '   (S11 = ' + dbTxt(m > 0 ? 20 * log10(m) : -Infinity) + ')',
        'Mismatch loss = ' + MINUS + '10 log_{10}(1 ' + MINUS + ' |\u0393|^{2}) = ' + dbTxt(ml, 3),
        'On the NanoVNA, LOGMAG shows S11 = ' + dbTxt(m > 0 ? 20 * log10(m) : -Infinity) + '. NanoVNA Saver labels the same number \u201creturn loss\u201d and shows it negative unless Display settings are set to Positive.'
      ]);
    }
    st.swr = sS.get(); st.p = sP.get();
    syncRL();
    update();
  };

  /* ------------------------------------------------------------------ */
  /* 3. Element length estimate (lesson 3)                               */
  /* ------------------------------------------------------------------ */
  W.length = function (root, cfg) {
    var band = bandOf(cfg.band) || BANDS[4];
    var st = { L: cfgNum(cfg.length, 5.10), fo: cfgNum(cfg.fold, band[0] === '20m' ? 14.200 : +((band[1] + band[2]) / 2).toFixed(3)), ft: cfgNum(cfg.ftarget, band[3]) };
    var ui = card(root, cfg.title || 'Element length estimate',
      'Enter the measured resonance and the frequency you want. The estimate assumes a conventional quarter-wave vertical near its fundamental resonance.');
    var pic = sv('svg', { viewBox: '0 0 400 288', 'class': 'hamw-elem', role: 'img', 'aria-label': 'Element length before and after' });
    ui.figs.appendChild(h('div', { cls: 'hamw-fig' }, [pic]));

    function rangeFor(b) { return [+(b[1] * 0.95).toFixed(3), +(b[2] * 1.05).toFixed(3)]; }
    var rr = rangeFor(band);
    var selBand = select('Band', BANDS.map(function (b) { return [b[0], b[0] + ' (' + b[1].toFixed(3) + '\u2013' + b[2].toFixed(3) + ' MHz)']; }), band[0], function (v) {
      band = bandOf(v);
      var r2 = rangeFor(band);
      sFo.setRange(r2[0], r2[1]);
      sFt.setRange(r2[0], r2[1]);
      st.ft = band[3];
      sFt.set(st.ft);
      st.fo = sFo.get();
      if (st.fo === r2[0] || st.fo === r2[1]) { st.fo = +((band[1] + band[2]) / 2).toFixed(3); sFo.set(st.fo); }
      update();
    });
    var sL = slider({ label: 'Current length L_{old}', unit: 'm', fixed: true, min: 0.5, max: 45, step: 0.01, value: st.L, decimals: 3, onInput: function (v) { st.L = v; update(); } });
    var sFo = slider({ label: 'Measured resonance f_{old}', unit: 'MHz', fixed: true, min: rr[0], max: rr[1], step: 0.001, value: st.fo, decimals: 3, onInput: function (v) { st.fo = v; update(); } });
    var sFt = slider({ label: 'Target frequency f_{target}', unit: 'MHz', fixed: true, min: rr[0], max: rr[1], step: 0.001, value: st.ft, decimals: 3, onInput: function (v) { st.ft = v; update(); } });
    ui.panel.appendChild(selBand.el);
    ui.panel.appendChild(sL.el);
    ui.panel.appendChild(sFo.el);
    ui.panel.appendChild(sFt.el);
    function preset(b, L, fo, ft) {
      return function () {
        band = bandOf(b);
        selBand.set(b);
        var r2 = rangeFor(band);
        sFo.setRange(r2[0], r2[1]);
        sFt.setRange(r2[0], r2[1]);
        st.L = L; st.fo = fo; st.ft = ft;
        sL.set(L); sFo.set(fo); sFt.set(ft);
        update();
      };
    }
    ui.panel.appendChild(chips('Examples:', [
      { label: '14.200 \u2192 14.074', onClick: preset('20m', 5.10, 14.200, 14.074) },
      { label: '14.225 \u2192 14.074', onClick: preset('20m', 5.10, 14.225, 14.074) },
      { label: '7.040 \u2192 7.150', onClick: preset('40m', st.L, 7.040, 7.150) }
    ]));
    var ro = readouts([
      { key: 'new', label: 'Estimated L_{new}' },
      { key: 'chg', label: 'Change' },
      { key: 'pct', label: 'Change (%)' },
      { key: 'x', label: 'Reactance at target now' }
    ]);
    ui.panel.appendChild(ro.el);

    function drawPic(L, Ln) {
      empty(pic);
      var gy = 228;
      var base = 170;
      var MAG = 10;
      var ratio = Ln / L;
      var hNew = Math.max(40, Math.min(215, base * (1 + (ratio - 1) * MAG)));
      sv('line', { x1: 20, x2: 380, y1: gy, y2: gy, stroke: COL.soft, 'stroke-width': 2 }, pic);
      [[120, base, 'Now', COL.navy, L.toFixed(3) + ' m'], [280, hNew, 'Estimate', ratio >= 1 ? COL.teal : COL.red, Ln.toFixed(3) + ' m']].forEach(function (e) {
        var x = e[0];
        [-1, 1].forEach(function (s) { sv('line', { x1: x, y1: gy, x2: x + s * 34, y2: gy + 18, stroke: COL.grid, 'stroke-width': 2 }, pic); });
        sv('line', { x1: x, y1: gy, x2: x, y2: gy - Math.min(e[1], base), stroke: COL.navy, 'stroke-width': 6, 'stroke-linecap': 'round' }, pic);
        if (e[1] > base) {
          sv('line', { x1: x, y1: gy - base, x2: x, y2: gy - e[1], stroke: COL.teal, 'stroke-width': 6, 'stroke-linecap': 'round' }, pic);
        } else if (e[1] < base) {
          sv('line', { x1: x, y1: gy - e[1], x2: x, y2: gy - base, stroke: COL.red, 'stroke-width': 4, 'stroke-dasharray': '4 4' }, pic);
        }
        sv('text', { x: x, y: 20, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: COL.navy, text: e[2] }, pic);
        sv('text', { x: x, y: 262, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: e[3], text: e[4] }, pic);
      });
      sv('line', { x1: 90, x2: 310, y1: gy - base, y2: gy - base, stroke: COL.grid, 'stroke-width': 1, 'stroke-dasharray': '3 3' }, pic);
      sv('text', { x: 200, y: 284, 'text-anchor': 'middle', 'font-size': 10.5, fill: COL.soft, text: 'Tip change drawn ' + MAG + '\u00d7 larger' }, pic);
    }

    function update() {
      var L = st.L;
      var Ln = L * (st.fo / st.ft);
      var d = Ln - L;
      drawPic(L, Ln);
      ro.set('new', Ln.toFixed(3) + ' m');
      ro.set('chg', (d >= 0 ? '+' : MINUS) + tr(Math.abs(d) * 100, 2) + ' cm (' + (d >= 0 ? '+' : MINUS) + tr(Math.abs(d) / 0.0254, 2) + ' in)');
      ro.set('pct', (d >= 0 ? '+' : MINUS) + tr(Math.abs(d / L) * 100, 2) + '%');
      if (Math.abs(st.fo - st.ft) < 0.0005) {
        ro.set('x', 'j0 (resonant)');
        ui.note('Already resonant at the target. If SWR is still high, investigate resistance and matching instead of length.', 'good');
      } else if (st.ft < st.fo) {
        ro.set('x', MINUS + 'jX (capacitive)');
        ui.note('Resonance is above the target, so the element reads capacitive at ' + st.ft.toFixed(3) + ' MHz. Lengthen by about ' + tr(d * 100, 2) + ' cm.', 'orange');
      } else {
        ro.set('x', '+jX (inductive)');
        ui.note('Resonance is below the target, so the element reads inductive at ' + st.ft.toFixed(3) + ' MHz. Shorten by about ' + tr(-d * 100, 2) + ' cm.', 'blue');
      }
      ui.formulas([
        'L_{new} \u2248 L_{old} \u00d7 (f_{old} / f_{target}) = ' + L.toFixed(3) + ' m \u00d7 (' + st.fo.toFixed(3) + ' / ' + st.ft.toFixed(3) + ') = ' + Ln.toFixed(3) + ' m',
        'Treat this as a starting estimate: adjust in small steps and remeasure.'
      ]);
    }
    st.L = sL.get(); st.fo = sFo.get(); st.ft = sFt.get();
    update();
  };

  /* ------------------------------------------------------------------ */
  /* 4. Frequency sweep and 2:1 bandwidth (lesson 6)                     */
  /* ------------------------------------------------------------------ */
  // The article's illustrative 20 m sweep (MHz offset from 14.200, ohms).
  var SW_D = [-0.200, -0.126, -0.050, 0.000, 0.050, 0.100, 0.150];
  var SW_R = [32, 36, 40, 45, 50, 56, 62];
  var SW_X = [-45, -30, -15, 0, 20, 40, 65];
  var SW_F = [14.000, 14.074, 14.150, 14.200, 14.250, 14.300, 14.350];

  /** Monotone cubic (Fritsch-Carlson) interpolation through (xs, ys). */
  function monotone(xs, ys) {
    var n = xs.length;
    var dx = [];
    var dy = [];
    var ms = [];
    var i;
    for (i = 0; i < n - 1; i++) { dx.push(xs[i + 1] - xs[i]); dy.push(ys[i + 1] - ys[i]); ms.push(dy[i] / dx[i]); }
    var c1 = [ms[0]];
    for (i = 0; i < dx.length - 1; i++) {
      var m0 = ms[i];
      var m1 = ms[i + 1];
      if (m0 * m1 <= 0) { c1.push(0); } else {
        var common = dx[i] + dx[i + 1];
        c1.push(3 * common / ((common + dx[i + 1]) / m0 + (common + dx[i]) / m1));
      }
    }
    c1.push(ms[ms.length - 1]);
    var c2 = [];
    var c3 = [];
    for (i = 0; i < c1.length - 1; i++) {
      var inv = 1 / dx[i];
      var cm = c1[i] + c1[i + 1] - 2 * ms[i];
      c2.push((ms[i] - c1[i] - cm) * inv);
      c3.push(cm * inv * inv);
    }
    return function (x) {
      var j = 0;
      while (j < n - 2 && x > xs[j + 1]) { j++; }
      var d = x - xs[j];
      return ys[j] + c1[j] * d + c2[j] * d * d + c3[j] * d * d * d;
    };
  }
  var swRi = monotone(SW_D, SW_R);
  var swXi = monotone(SW_D, SW_X);
  /** Base antenna model: exact at the article's samples, smooth exponential tails outside them. */
  function sweepBase(d) {
    var R;
    var X;
    if (d > 0.15) {
      R = 62 * Math.exp(2.137 * (d - 0.15));
      X = 65 + 84.6 * (Math.exp(3.8 * d) - Math.exp(3.8 * 0.15));
    } else if (d < -0.2) {
      R = 32 * Math.exp(2.137 * (d + 0.2));
      X = -45 + 84.6 * (Math.exp(3.8 * d) - Math.exp(-3.8 * 0.2));
    } else {
      R = swRi(d);
      X = swXi(d);
    }
    return cx(R, X);
  }

  W.sweep = function (root, cfg) {
    var F1 = 14.000;
    var F2 = 14.350;
    var st = {
      f0: cfgNum(cfg.f0, 14.200),
      r0: cfgNum(cfg.r0, 45),
      sharp: cfgNum(cfg.sharpness, 1),
      limit: cfgNum(cfg.limit, 2),
      mk: cfgNum(cfg.marker, 14.074)
    };
    var ui = card(root, cfg.title || 'Reading a 20 m sweep',
      'An illustrative 20 m antenna, matching the article\u2019s sample sweep at the default settings. Move resonance, resistance and sharpness and watch the trace, SWR curve and bandwidth change.');
    var chart = new SmithChart(ui.figs, { label: 'Smith chart sweep', regions: false });
    var swrChart = new LineChart(ui.figs, { title: 'SWR versus frequency', xmin: F1, xmax: F2, ymin: 1, ymax: 5, xticks: [14.0, 14.07, 14.14, 14.21, 14.28, 14.35], yticks: [1, 2, 3, 4, 5], xfmt: function (t) { return t.toFixed(2); }, yfmt: function (t) { return t + ':1'; }, xlabel: 'Frequency (MHz)', height: 210 });
    var rxChart = new LineChart(ui.figs, { title: 'Resistance and reactance', xmin: F1, xmax: F2, ymin: -100, ymax: 100, xticks: [14.0, 14.07, 14.14, 14.21, 14.28, 14.35], yticks: [-100, -50, 0, 50, 100], xfmt: function (t) { return t.toFixed(2); }, xlabel: 'Frequency (MHz)', ylabel: '\u03a9', height: 210 });

    var sF0 = slider({ label: 'Zero-reactance frequency', unit: 'MHz', fixed: true, min: 13.95, max: 14.40, step: 0.001, value: st.f0, decimals: 3, onInput: function (v) { st.f0 = v; update(); } });
    var sR0 = slider({ label: 'Resistance at resonance', unit: '\u03a9', min: 5, max: 150, step: 0.5, value: st.r0, decimals: 1, onInput: function (v) { st.r0 = v; update(); } });
    var sSh = slider({ label: 'Sharpness (1 = article)', unit: '\u00d7', min: 0.25, max: 4, step: 0.05, value: st.sharp, decimals: 2, onInput: function (v) { st.sharp = v; update(); } });
    var sMk = slider({ label: 'Marker', unit: 'MHz', fixed: true, min: F1, max: F2, step: 0.001, value: st.mk, decimals: 3, onInput: function (v) { st.mk = v; update(); } });
    var selLim = select('SWR limit for bandwidth', [['1.5', '1.5:1'], ['2', '2:1'], ['3', '3:1']], String(st.limit), function (v) { st.limit = +v; update(); });
    [sF0.el, sR0.el, sSh.el, selLim.el, sMk.el].forEach(function (e) { ui.panel.appendChild(e); });
    ui.panel.appendChild(chips('Markers:', SW_F.map(function (f) {
      return { label: f.toFixed(3), onClick: function () { st.mk = f; sMk.set(f); update(); } };
    }).concat([{ label: 'Reset', onClick: function () {
      st.f0 = 14.2; st.r0 = 45; st.sharp = 1; st.mk = 14.074;
      sF0.set(st.f0); sR0.set(st.r0); sSh.set(st.sharp); sMk.set(st.mk); update();
    } }])));
    var ro = readouts([
      { key: 'mk', label: 'At marker', wide: true },
      { key: 'x0', label: 'Zero reactance' },
      { key: 'min', label: 'Minimum SWR' },
      { key: 'lo', label: 'Lower crossing' },
      { key: 'hi', label: 'Upper crossing' },
      { key: 'bw', label: 'Bandwidth', wide: true }
    ]);
    ui.panel.appendChild(ro.el);

    function Zat(f) {
      var d = (f - st.f0) * st.sharp;
      var b = sweepBase(d);
      return cx(Math.max(0.05, b.re * st.r0 / 45), b.im);
    }

    function update() {
      var N = 1400;
      var pts = [];
      var i;
      for (i = 0; i <= N; i++) {
        var f = F1 + (F2 - F1) * i / N;
        var Z = Zat(f);
        var G = gammaOf(Z);
        pts.push({ f: f, Z: Z, G: G, s: swrOf(cabs(G)) });
      }
      // minimum SWR and limit crossings
      var iMin = 0;
      for (i = 1; i < pts.length; i++) { if (pts[i].s < pts[iMin].s) { iMin = i; } }
      var L = st.limit;
      var lo = null;
      var hi = null;
      var interp = function (a, b) { return a.f + (L - a.s) / (b.s - a.s) * (b.f - a.f); };
      if (pts[iMin].s < L) {
        for (i = iMin; i > 0; i--) { if (pts[i - 1].s >= L) { lo = interp(pts[i], pts[i - 1]); break; } }
        for (i = iMin; i < pts.length - 1; i++) { if (pts[i + 1].s >= L) { hi = interp(pts[i], pts[i + 1]); break; } }
      }

      chart.clear();
      chart.gCircle((L - 1) / (L + 1), COL.navy, '6 4', 1.4);
      var q = chart.p(cx(0, (L - 1) / (L + 1)));
      haloText(chart.labelLayer, q[0], q[1] - 5, L + ':1 SWR', COL.navy, 'middle', 10, 600);
      chart.dot(cx(0, 0), COL.teal, null, { r: 3.5 });
      chart.path(pts.map(function (p) { return p.G; }), COL.purple, 2.6, null, true);
      SW_F.forEach(function (f, k) {
        var G = gammaOf(Zat(f));
        chart.dot(G, COL.navy, f.toFixed(3), { r: 3.5, size: 10, weight: 600, dx: k % 2 ? -8 : 8, dy: 4, anchor: k % 2 ? 'end' : 'start' });
      });
      var Zm = Zat(st.mk);
      var Gm = gammaOf(Zm);
      chart.dot(Gm, COL.red, null, { r: 6.5 });
      chart.setLabel('Smith chart sweep from 14.000 to 14.350 MHz');

      swrChart.clear();
      if (lo !== null && hi !== null) { swrChart.band(lo, hi, COL.teal); }
      swrChart.hline(L, COL.navy, '6 4', L + ':1');
      swrChart.line(pts.map(function (p) { return [p.f, Math.min(p.s, 50)]; }), COL.purple, 2.4);
      if (st.f0 >= F1 && st.f0 <= F2) { swrChart.vline(st.f0, COL.blue, '2 3', 'X = 0', 26); }
      if (lo !== null) { swrChart.dot(lo, L, COL.teal); }
      if (hi !== null) { swrChart.dot(hi, L, COL.teal); }
      swrChart.vline(st.mk, COL.red, null);
      swrChart.dot(st.mk, Math.min(swrOf(cabs(Gm)), 5), COL.red);

      var maxV = 50;
      var minV = -50;
      pts.forEach(function (p) { maxV = Math.max(maxV, p.Z.re, p.Z.im); minV = Math.min(minV, p.Z.im); });
      maxV = Math.min(400, Math.ceil(maxV / 25) * 25);
      minV = Math.max(-400, Math.floor(minV / 25) * 25);
      rxChart.setRange(F1, F2, minV, maxV, [14.0, 14.07, 14.14, 14.21, 14.28, 14.35], niceTicks(minV, maxV, 5));
      rxChart.clear();
      rxChart.hline(0, COL.soft, null);
      rxChart.line(pts.map(function (p) { return [p.f, p.Z.re]; }), COL.teal, 2.2);
      rxChart.line(pts.map(function (p) { return [p.f, p.Z.im]; }), COL.orange, 2.2);
      rxChart.vline(st.mk, COL.red, null);
      rxChart.legend([['R', COL.teal], ['X', COL.orange]]);

      ro.set('mk', st.mk.toFixed(3) + ' MHz: ' + zs(Zm, 1) + ' \u03a9, SWR ' + swrTxt(swrOf(cabs(Gm))));
      ro.set('x0', st.f0 >= F1 && st.f0 <= F2 ? st.f0.toFixed(3) + ' MHz' : 'outside sweep');
      ro.set('min', swrTxt(pts[iMin].s) + ' at ' + pts[iMin].f.toFixed(3));
      ro.set('lo', lo === null ? (pts[iMin].s < L ? 'below 14.000' : '\u2014') : lo.toFixed(3) + ' MHz');
      ro.set('hi', hi === null ? (pts[iMin].s < L ? 'above 14.350' : '\u2014') : hi.toFixed(3) + ' MHz');
      if (lo !== null && hi !== null) {
        ro.set('bw', tr((hi - lo) * 1000, 0) + ' kHz');
        ui.formulas(['BW = f_{upper} ' + MINUS + ' f_{lower} = ' + hi.toFixed(6) + ' ' + MINUS + ' ' + lo.toFixed(6) + ' \u2248 ' + (hi - lo).toFixed(6) + ' MHz (' + tr((hi - lo) * 1000, 0) + ' kHz)']);
      } else {
        ro.set('bw', pts[iMin].s < L ? 'a crossing is outside the sweep' : 'never below ' + L + ':1');
        ui.formulas(['BW = f_{upper} ' + MINUS + ' f_{lower}: needs both ' + L + ':1 crossings inside the sweep.']);
      }
      var gap = Math.abs(pts[iMin].f - st.f0) * 1000;
      if (pts[iMin].s >= L) {
        ui.note('SWR never gets down to ' + L + ':1 in this sweep. At resonance R = ' + tr(st.r0, 1) + ' \u03a9, so look at matching.', 'warn');
      } else if (gap >= 2) {
        ui.note('Minimum SWR (' + pts[iMin].f.toFixed(3) + ' MHz) is ' + tr(gap, 0) + ' kHz away from zero reactance (' + st.f0.toFixed(3) + ' MHz). Read both, not minimum SWR alone.', 'blue');
      } else {
        ui.note('The trace runs from the capacitive lower half, through resonance, into the inductive upper half.', '');
      }
    }
    st.f0 = sF0.get(); st.r0 = sR0.get(); st.sharp = sSh.get(); st.mk = sMk.get();
    st.limit = [1.5, 2, 3].indexOf(st.limit) >= 0 ? st.limit : 2; selLim.set(String(st.limit));
    update();
  };

  /* ------------------------------------------------------------------ */
  /* 5. Coax rotation and loss (lesson 7)                                */
  /* ------------------------------------------------------------------ */
  W.coax = function (root, cfg) {
    var st = {
      R: cfgNum(cfg.r, 25), X: cfgNum(cfg.x, 0),
      len: cfgNum(cfg.length, 0.125), A: cfgNum(cfg.loss, 0),
      f: cfgNum(cfg.freq, 14.074), vf: cfgNum(cfg.vf, 0.83)
    };
    var ui = card(root, cfg.title || 'Coax rotation and loss',
      'Pick a load and slide the line length. Moving toward the radio rotates the point clockwise on its SWR circle; loss pulls it toward the center.');
    var chart = new SmithChart(ui.figs, { label: 'Impedance transformation along coax' });
    var lossChart = new LineChart(ui.figs, { title: 'Shack SWR versus one-way cable loss', xmin: 0, xmax: 10, ymin: 1, ymax: 5, xticks: [0, 2, 4, 6, 8, 10], yticks: [1, 2, 3, 4, 5], yfmt: function (t) { return t + ':1'; }, xlabel: 'Matched-line loss A (dB)', height: 190 });

    var sR = slider({ label: 'Load R', unit: '\u03a9', min: 0, max: 300, step: 0.5, value: st.R, onInput: function (v) { st.R = v; update(); } });
    var sX = slider({ label: 'Load X', unit: '\u03a9', min: -200, max: 200, step: 0.5, value: st.X, onInput: function (v) { st.X = v; update(); } });
    var sLen = slider({ label: 'Electrical length l', unit: '\u03bb', min: 0, max: 1, step: 0.005, value: st.len, decimals: 4, onInput: function (v) { st.len = v; update(); } });
    var sA = slider({ label: 'One-way loss A', unit: 'dB', min: 0, max: 10, step: 0.1, value: st.A, decimals: 2, onInput: function (v) { st.A = v; update(); } });
    var sF = slider({ label: 'Frequency', unit: 'MHz', fixed: true, min: 1.8, max: 54, step: 0.001, value: st.f, decimals: 3, onInput: function (v) { st.f = v; update(); } });
    var sVF = slider({ label: 'Velocity factor VF', unit: '', min: 0.5, max: 1, step: 0.01, value: st.vf, decimals: 3, onInput: function (v) { st.vf = v; update(); } });
    [sR.el, sX.el].forEach(function (e) { ui.panel.appendChild(e); });
    ui.panel.appendChild(chips('Load:', [[25, 0], [100, 0], [200, 0], [50, -30], [36, -30]].map(function (p) {
      return { label: zs(cx(p[0], p[1])) + ' \u03a9', onClick: function () { st.R = p[0]; st.X = p[1]; sR.set(p[0]); sX.set(p[1]); update(); } };
    })));
    ui.panel.appendChild(sLen.el);
    ui.panel.appendChild(chips('Length:', [[0, '0'], [0.125, '\u215b \u03bb'], [0.25, '\u00bc \u03bb'], [0.375, '\u215c \u03bb'], [0.5, '\u00bd \u03bb']].map(function (p) {
      return { label: p[1], onClick: function () { st.len = p[0]; sLen.set(p[0]); update(); } };
    })));
    [sA.el, sF.el, sVF.el].forEach(function (e) { ui.panel.appendChild(e); });
    var ro = readouts([
      { key: 'zin', label: 'Input Z (shack)' },
      { key: 'zl', label: 'Load Z' },
      { key: 'swrs', label: 'SWR at shack' },
      { key: 'swrl', label: 'SWR at load' },
      { key: 'rot', label: 'Rotation 2\u03b2l' },
      { key: 'phys', label: 'Cable length' },
      { key: 'lam', label: '\u03bb in cable' },
      { key: 'qh', label: '\u00bc \u03bb / \u00bd \u03bb' }
    ]);
    ui.panel.appendChild(ro.el);

    function update() {
      // A zero-length cable has no attenuation. Keep the reader's loss setting
      // for when they lengthen the line again, but don't apply it now.
      var A = st.len > 0 ? st.A : 0;
      var ZL = cx(st.R, st.X);
      var GL = gammaOf(ZL);
      var mL = cabs(GL);
      var att = Math.pow(10, -A / 10);
      var steps = Math.max(2, Math.round(st.len * 240));
      var pts = [];
      var i;
      for (i = 0; i <= steps; i++) {
        var t = st.len * i / steps;
        var frac = st.len > 0 ? t / st.len : 0;
        pts.push(cmul(GL, cpolar(Math.pow(att, frac), -4 * Math.PI * t)));
      }
      var Gin = pts[pts.length - 1];
      var mIn = cabs(Gin);
      var Zin = zOf(Gin);
      var swrL = swrOf(mL);
      var swrS = swrOf(mIn);
      var lam = 299.792458 * st.vf / st.f;
      var bl = 360 * st.len;

      chart.clear();
      chart.gCircle(mL, COL.red, '5 4', 1.4);
      if (A > 0) { chart.gCircle(mIn, COL.teal, '2 3', 1.3); }
      chart.dot(cx(0, 0), COL.teal, null, { r: 3 });
      chart.path(pts, COL.purple, 2.6, null, st.len > 0.004);
      chart.dot(GL, COL.red, 'Load ' + zs(ZL, 1), { dx: 10, dy: 18 });
      if (st.len > 0.004) { chart.dot(Gin, COL.teal, 'Shack ' + zs(Zin, 1), { dx: 10, dy: -10 }); }
      chart.setLabel('Load ' + zs(ZL) + ' ohms transforms to ' + zs(Zin) + ' ohms');

      lossChart.clear();
      var top = Math.min(10, Math.max(3, isFinite(swrL) ? Math.ceil(swrL) : 10));
      lossChart.setRange(0, 10, 1, top, [0, 2, 4, 6, 8, 10], niceTicks(1, top, 4).filter(function (t) { return t >= 1; }));
      var lp = [];
      for (i = 0; i <= 100; i++) {
        var a = i / 10;
        lp.push([a, Math.min(swrOf(mL * Math.pow(10, -a / 10)), 50)]);
      }
      lossChart.line(lp, COL.teal, 2.4);
      lossChart.hline(Math.min(swrL, 50), COL.red, '5 4', 'At load ' + swrTxt(swrL));
      lossChart.dot(A, Math.min(swrS, 50), COL.teal, 'Shack ' + swrTxt(swrS), A > 6 ? 'end' : 'start');

      ro.set('zin', zs(Zin) + ' \u03a9');
      ro.set('zl', zs(ZL) + ' \u03a9');
      ro.set('swrs', swrTxt(swrS));
      ro.set('swrl', swrTxt(swrL));
      ro.set('rot', tr(2 * bl, 1) + '\u00b0 clockwise');
      ro.set('phys', tr(st.len * lam, 2) + ' m');
      ro.set('lam', tr(lam, 2) + ' m');
      ro.set('qh', tr(lam / 4, 2) + ' m / ' + tr(lam / 2, 2) + ' m');

      if (st.len === 0 && st.A > 0) {
        ui.note('With no line length there is no cable, so the ' + tr(st.A, 2) + ' dB loss setting has no effect yet.', '');
      } else if (A > 0 && mL > 0.001) {
        ui.note('Loss makes the shack SWR (' + swrTxt(swrS) + ') look better than the load SWR (' + swrTxt(swrL) + ') without improving the antenna.', 'warn');
      } else if (mL < 0.001) {
        ui.note('A matched load stays at the center whatever the line length.', 'good');
      } else {
        ui.note('A lossless 50 \u03a9 line keeps the SWR the same (' + swrTxt(swrL) + ') but changes the impedance you measure.', '');
      }
      var lines = [
        '\u03bb_{coax} = 299.792458 \u00d7 VF / f_{MHz} = 299.792458 \u00d7 ' + tr(st.vf, 3) + ' / ' + tr(st.f, 3) + ' = ' + tr(lam, 2) + ' m',
        '\u0393_{in} = \u0393_{L} \u00d7 10^{' + MINUS + 'A/10} e^{' + MINUS + 'j2\u03b2l}, \u03b2l = 360\u00b0 \u00d7 ' + tr(st.len, 4) + ' = ' + tr(bl, 1) + '\u00b0, so the point turns ' + tr(2 * bl, 1) + '\u00b0'
      ];
      if (A > 0) {
        lines.push('|\u0393_{in}| = |\u0393_{L}| \u00d7 10^{' + MINUS + 'A/10} = ' + fx(mL, 3) + ' \u00d7 10^{' + MINUS + tr(A, 2) + '/10} = ' + fx(mIn, 3));
      } else {
        var tanTxt = Math.abs(Math.cos(2 * Math.PI * st.len)) < 1e-6 ? INF : fx(Math.tan(2 * Math.PI * st.len), 3);
        lines.push('Z_{in} = Z_{0} \u00d7 (Z_{L} + jZ_{0} tan \u03b2l) / (Z_{0} + jZ_{L} tan \u03b2l), tan \u03b2l = ' + tanTxt + ', Z_{in} = ' + zs(Zin) + ' \u03a9');
      }
      ui.formulas(lines);
    }
    st.R = sR.get(); st.X = sX.get(); st.len = sLen.get(); st.A = sA.get(); st.f = sF.get(); st.vf = sVF.get();
    update();
  };

  /* ------------------------------------------------------------------ */
  /* 6. Matching components (lesson 8)                                   */
  /* ------------------------------------------------------------------ */
  function partFor(X, f) {
    // Component giving series reactance X (ohms) at f (MHz).
    var w = 2 * Math.PI * f * 1e6;
    if (Math.abs(X) < 1e-9) { return { kind: 'none', text: 'none needed' }; }
    if (X > 0) { return { kind: 'L', text: 'inductor ' + henryTxt(X / w) }; }
    return { kind: 'C', text: 'capacitor ' + faradTxt(1 / (w * -X)) };
  }
  function shuntFor(B, f) {
    // Component giving shunt susceptance B (siemens) at f (MHz).
    var w = 2 * Math.PI * f * 1e6;
    if (Math.abs(B) < 1e-12) { return { kind: 'none', text: 'none needed' }; }
    if (B > 0) { return { kind: 'C', text: 'capacitor ' + faradTxt(B / w) }; }
    return { kind: 'L', text: 'inductor ' + henryTxt(1 / (w * -B)) };
  }
  function ys(Y) {
    var imTxt = tr(Math.abs(Y.im), 4);
    return tr(Y.re, 4) + ' ' + (Y.im < 0 && imTxt !== '0' ? MINUS : '+') + ' j' + imTxt + ' S';
  }

  W.match = function (root, cfg) {
    var mode = cfg.mode === 'lnet' ? 'lnet' : 'series';
    var st = {
      f: cfgNum(cfg.freq, 14.074),
      R: cfgNum(cfg.r, mode === 'lnet' ? 25 : 50),
      X: cfgNum(cfg.x, mode === 'lnet' ? 0 : -30)
    };
    var ui = card(root, cfg.title || 'Matching components',
      'Cancel reactance with one series part, or design a two-part L-network that brings the load to 50 \u03a9.');
    var chart = new SmithChart(ui.figs, { label: 'Matching path on the Smith chart' });
    var seg = segmented('Method', [['series', 'Cancel reactance'], ['lnet', 'L-network to 50 \u03a9']], mode, function (v) { mode = v; update(); });
    var sF = slider({ label: 'Frequency', unit: 'MHz', fixed: true, min: 1.8, max: 54, step: 0.001, value: st.f, decimals: 3, onInput: function (v) { st.f = v; update(); } });
    var sR = slider({ label: 'Load R', unit: '\u03a9', min: 1, max: 300, step: 0.5, value: st.R, onInput: function (v) { st.R = v; update(); } });
    var sX = slider({ label: 'Load X', unit: '\u03a9', min: -200, max: 200, step: 0.5, value: st.X, onInput: function (v) { st.X = v; update(); } });
    ui.panel.appendChild(seg.el);
    [sF.el, sR.el, sX.el].forEach(function (e) { ui.panel.appendChild(e); });
    function ex(m, R, X) {
      return function () { mode = m; seg.set(m); st.R = R; st.X = X; st.f = 14.074; sR.set(R); sX.set(X); sF.set(st.f); update(); };
    }
    ui.panel.appendChild(chips('Examples:', [
      { label: '50 ' + MINUS + ' j30 (series)', onClick: ex('series', 50, -30) },
      { label: '50 + j40 (series)', onClick: ex('series', 50, 40) },
      { label: '25 + j0 (L-network)', onClick: ex('lnet', 25, 0) },
      { label: '50 ' + MINUS + ' j20 (quiz)', onClick: ex('series', 50, -20) }
    ]));
    var ro = readouts([
      { key: 'a', label: 'Step 1', wide: true },
      { key: 'b', label: 'Step 2', wide: true },
      { key: 'mid', label: 'After step 1', wide: true },
      { key: 'vna', label: 'Load on a NanoVNA R + L/C marker', wide: true },
      { key: 'res', label: 'Result' },
      { key: 'before', label: 'SWR before' },
      { key: 'after', label: 'SWR after' }
    ]);
    ui.panel.appendChild(ro.el);

    function seriesPath(R, X0, X1) {
      var out = [];
      var i;
      for (i = 0; i <= 60; i++) { out.push(gammaOf(cx(R, X0 + (X1 - X0) * i / 60))); }
      return out;
    }
    function shuntPath(G, B0, B1) {
      var out = [];
      var i;
      for (i = 0; i <= 60; i++) { out.push(gammaOf(cdiv(cx(1), cx(G, B0 + (B1 - B0) * i / 60)))); }
      return out;
    }

    function update() {
      var R = st.R;
      var X = st.X;
      var f = st.f;
      var w = 2 * Math.PI * f * 1e6;
      var ZL = cx(R, X);
      var swrBefore = swrOf(cabs(gammaOf(ZL)));
      chart.clear();
      chart.landmarks();
      chart.rCircle(1, COL.grid, 1);
      chart.dot(gammaOf(ZL), COL.red, 'Load ' + zs(ZL, 1), { dx: 10, dy: 18 });
      ro.set('before', swrTxt(swrBefore));
      // The NanoVNA marker shows the load's own equivalent part: L = X/\u03c9 for X \u2265 0, C = \u22121/(\u03c9X) for X < 0.
      ro.set('vna', tr(R, 3) + ' \u03a9, ' + (X < 0 ? faradTxt(-1 / (w * X)) : (X === 0 ? '0 H' : henryTxt(X / w))));
      var lines = [];
      var mid = null;
      var res;

      if (mode === 'series' || R === Z0) {
        var Xs = -X;
        var part = partFor(Xs, f);
        res = cx(R, 0);
        chart.rCircle(R / Z0, COL.teal, 1.6);
        if (Math.abs(X) > 1e-9) { chart.path(seriesPath(R, X, 0), part.kind === 'L' ? COL.blue : COL.orange, 3, null, true); }
        chart.dot(gammaOf(res), COL.teal, 'Result ' + zs(res, 1), { dx: 10, dy: -12 });
        ro.set('a', 'Series ' + part.text + (Math.abs(Xs) > 1e-9 ? ' (' + (Xs > 0 ? '+' : MINUS) + 'j' + tr(Math.abs(Xs), 2) + ' \u03a9)' : ''));
        ro.set('b', mode === 'lnet' ? 'R is already 50 \u03a9, so one series part is enough' : '\u2014');
        ro.set('mid', '\u2014');
        if (part.kind === 'L') {
          lines.push('X_{L} = 2\u03c0fL, so L = X / (2\u03c0f) = ' + tr(Xs, 2) + ' / (2\u03c0 \u00d7 ' + tr(f, 3) + ' MHz) = ' + henryTxt(Xs / w));
        } else if (part.kind === 'C') {
          lines.push('X_{C} = ' + MINUS + '1 / (2\u03c0fC), so C = 1 / (2\u03c0f|X|) = 1 / (2\u03c0 \u00d7 ' + tr(f, 3) + ' MHz \u00d7 ' + tr(-Xs, 2) + ') = ' + faradTxt(1 / (w * -Xs)));
        }
        lines.push('(' + zs(ZL) + ') + j(' + tr(Xs, 2) + ') = ' + zs(res) + ' \u03a9');
        if (R !== Z0) {
          ui.note('Canceling reactance does not fix the resistance mismatch: ' + tr(R) + ' + j0 \u03a9 is still ' + swrTxt(swrOf(cabs(gammaOf(res)))) + '. Try the L-network.', 'warn');
        } else {
          ui.note('A series part moves the point along its constant-resistance circle to the center.', 'good');
        }
      } else if (R < Z0) {
        // Series element next to the load, then a shunt element across the radio side.
        var Xt = Math.sqrt(R * Z0 - R * R);
        var Xs2 = Xt - X;
        var Zm = cx(R, Xt);
        var Ym = cdiv(cx(1), Zm);
        var Bsh = -Ym.im;
        var p1 = partFor(Xs2, f);
        var p2 = shuntFor(Bsh, f);
        mid = Zm;
        res = cx(Z0, 0);
        chart.rCircle(R / Z0, COL.grid, 1);
        if (Math.abs(Xs2) > 1e-9) { chart.path(seriesPath(R, X, Xt), p1.kind === 'L' ? COL.blue : COL.orange, 3, null, true); }
        chart.path(shuntPath(Ym.re, Ym.im, 0), p2.kind === 'C' ? COL.teal : COL.purple, 3, null, true);
        chart.dot(gammaOf(Zm), COL.navy, zs(Zm, 1), { dx: 10, dy: -8 });
        ro.set('a', 'Series ' + p1.text + ' next to the load');
        ro.set('b', 'Shunt ' + p2.text + ' across the radio side');
        ro.set('mid', zs(Zm, 2) + ' \u03a9 = ' + ys(Ym));
        lines.push('Series: R + jX_{t} with X_{t} = \u221a(R \u00d7 50 ' + MINUS + ' R^{2}) = \u221a(' + tr(R, 2) + ' \u00d7 50 ' + MINUS + ' ' + tr(R, 2) + '^{2}) = ' + tr(Xt, 2) + ' \u03a9, so add j' + tr(Xs2, 2) + ' \u03a9 (' + p1.text + ')');
        lines.push('Y = 1 / (' + zs(Zm) + ') = ' + ys(Ym) + '; shunt adds +j' + tr(Bsh, 4) + ' S (' + p2.text + '), giving ' + tr(1 / Z0, 4) + ' S = 50 \u03a9');
        ui.note('Working from the load toward the source: the series part moves along the constant-resistance circle, the shunt part along a constant-conductance circle to the center.', 'good');
      } else {
        // Shunt element across the load, then a series element toward the radio.
        var Y = cdiv(cx(1), ZL);
        var G = Y.re;
        var Bt = Math.sqrt(G / Z0 - G * G);
        var Bsh2 = Bt - Y.im;
        var Z1 = cdiv(cx(1), cx(G, Bt));
        var Xs3 = -Z1.im;
        var q1 = shuntFor(Bsh2, f);
        var q2 = partFor(Xs3, f);
        mid = Z1;
        res = cx(Z0, 0);
        if (Math.abs(Bsh2) > 1e-12) { chart.path(shuntPath(G, Y.im, Bt), q1.kind === 'C' ? COL.teal : COL.purple, 3, null, true); }
        chart.path(seriesPath(Z1.re, Z1.im, 0), q2.kind === 'L' ? COL.blue : COL.orange, 3, null, true);
        chart.dot(gammaOf(Z1), COL.navy, zs(Z1, 1), { dx: 10, dy: 16 });
        ro.set('a', 'Shunt ' + q1.text + ' across the load');
        ro.set('b', 'Series ' + q2.text + ' toward the radio');
        ro.set('mid', zs(Z1, 2) + ' \u03a9');
        lines.push('Y_{L} = 1 / (' + zs(ZL) + ') = ' + ys(Y) + '; shunt part sets B to ' + tr(Bt, 4) + ' S (' + q1.text + ')');
        lines.push('1 / (' + ys(cx(G, Bt)) + ') = ' + zs(Z1) + ' \u03a9; series j' + tr(Xs3, 2) + ' \u03a9 (' + q2.text + ') leaves 50 \u03a9');
        ui.note('For R above 50 \u03a9 the shunt part goes at the load and the series part toward the radio.', 'good');
      }
      chart.dot(cx(0, 0), COL.teal, null, { r: 4 });
      chart.setLabel('Matching path from ' + zs(ZL) + ' ohms');
      ro.set('res', zs(res) + ' \u03a9');
      ro.set('after', swrTxt(swrOf(cabs(gammaOf(res)))));
      lines.push('SWR after is the ideal unrounded result. Component tolerance, rounding, ratings and parasitics matter; remeasure the assembled network.');
      ui.formulas(lines);
    }
    st.R = sR.get(); st.X = sX.get(); st.f = sF.get();
    update();
  };

  /* ------------------------------------------------------------------ */
  /* 7. Quarter-wave transformer (lessons 7 and 8)                       */
  /* ------------------------------------------------------------------ */
  W.qwt = function (root, cfg) {
    var st = { ZL: cfgNum(cfg.load, 100), Zl: cfgNum(cfg.line, 75) };
    var ui = card(root, cfg.title || 'Quarter-wave transformer',
      'A quarter wave of line turns a resistive load into (line impedance)\u00b2 \u00f7 (load) at its input. Pick the line to land on 50 \u03a9.');
    var chart = new SmithChart(ui.figs, { label: 'Quarter-wave transformation' });
    var sL = slider({ label: 'Load Z_{L} (resistive)', unit: '\u03a9', min: 5, max: 500, step: 0.5, value: st.ZL, onInput: function (v) { st.ZL = v; update(); } });
    var sZ = slider({ label: 'Line impedance Z_{0}', unit: '\u03a9', min: 10, max: 160, step: 0.01, value: st.Zl, onInput: function (v) { st.Zl = v; update(); } });
    ui.panel.appendChild(sL.el);
    ui.panel.appendChild(sZ.el);
    ui.panel.appendChild(chips('Line:', [50, 75, 93].map(function (z) {
      return { label: z + ' \u03a9', onClick: function () { st.Zl = z; sZ.set(z); update(); } };
    }).concat([{ label: 'Ideal \u221a(50 \u00d7 Z_{L})', onClick: function () { st.Zl = +Math.sqrt(50 * st.ZL).toFixed(2); sZ.set(st.Zl); update(); } }])));
    ui.panel.appendChild(chips('Examples:', [
      { label: '100 \u03a9 with 75 \u03a9 line', onClick: function () { st.ZL = 100; st.Zl = 75; sL.set(100); sZ.set(75); update(); } },
      { label: '200 \u03a9 with 50 \u03a9 line (quiz)', onClick: function () { st.ZL = 200; st.Zl = 50; sL.set(200); sZ.set(50); update(); } }
    ]));
    var ro = readouts([
      { key: 'ideal', label: 'Ideal Z_{t} for 50 \u03a9' },
      { key: 'zin', label: 'Z_{in} with this line' },
      { key: 'swrIn', label: 'SWR at input (50 \u03a9)' },
      { key: 'swrL', label: 'SWR of load (50 \u03a9)' }
    ]);
    ui.panel.appendChild(ro.el);

    function update() {
      var ZL = st.ZL;
      var Zl = st.Zl;
      var Zt = Math.sqrt(Z0 * ZL);
      var Zin = Zl * Zl / ZL;
      var Gl = gammaOf(cx(ZL), Zl);
      var pts = [];
      var i;
      for (i = 0; i <= 120; i++) {
        var t = 0.25 * i / 120;
        pts.push(gammaOf(zOf(cmul(Gl, cpolar(1, -4 * Math.PI * t)), Zl)));
      }
      chart.clear();
      chart.landmarks();
      chart.path(pts, COL.purple, 2.6, null, true);
      chart.dot(gammaOf(cx(ZL)), COL.red, 'Load ' + tr(ZL, 2) + ' \u03a9', { dx: 8, dy: 18 });
      chart.dot(gammaOf(cx(Zin)), COL.teal, 'Input ' + tr(Zin, 2) + ' \u03a9', { dx: 8, dy: -12 });
      chart.setLabel('Quarter-wave line of ' + tr(Zl) + ' ohms transforms ' + tr(ZL) + ' to ' + tr(Zin) + ' ohms');
      var swrIn = swrOf(cabs(gammaOf(cx(Zin))));
      ro.set('ideal', tr(Zt, 2) + ' \u03a9');
      ro.set('zin', tr(Zin, 2) + ' \u03a9');
      ro.set('swrIn', swrTxt(swrIn, 3));
      ro.set('swrL', swrTxt(swrOf(cabs(gammaOf(cx(ZL)))), 3));
      ui.note(Math.abs(Zl - Zt) < 0.05 ? 'This line is the ideal transformer: the input is 50 \u03a9.' :
        (Math.abs(Zl - Z0) < 0.01 ? 'A 50 \u03a9 quarter-wave line inverts the load around 50 \u03a9.' : 'The ideal section is ' + tr(Zt, 2) + ' \u03a9; this line leaves ' + swrTxt(swrIn, 3) + '.'), Math.abs(Zl - Zt) < 0.05 ? 'good' : '');
      ui.formulas([
        'Z_{t} = \u221a(Z_{S} \u00d7 Z_{L}) = \u221a(50 \u00d7 ' + tr(ZL, 2) + ') = ' + tr(Zt, 2) + ' \u03a9',
        'Z_{in} = Z_{0}^{2} / Z_{L} = ' + tr(Zl, 2) + '^{2} / ' + tr(ZL, 2) + ' = ' + tr(Zin, 2) + ' \u03a9'
      ]);
    }
    st.ZL = sL.get(); st.Zl = sZ.get();
    update();
  };

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */
  function init(scope) {
    var nodes = (scope || document).querySelectorAll('.hamw[data-widget]:not(.hamw-ready)');
    Array.prototype.forEach.call(nodes, function (node) {
      var name = node.getAttribute('data-widget');
      var cfg = {};
      try { cfg = JSON.parse(node.getAttribute('data-config') || '{}') || {}; } catch (e) { cfg = {}; }
      if (!Object.prototype.hasOwnProperty.call(W, name)) { return; }
      try {
        W[name](node, cfg);
      } catch (err) {
        if (window.console) { window.console.error('Ham Widgets:', err); }
        node.textContent = 'This interactive chart could not load.';
      }
    });
  }

  window.HamWidgets = {
    init: init,
    math: { cx: cx, gammaOf: gammaOf, zOf: zOf, swrOf: swrOf, sweepBase: sweepBase, cabs: cabs, cmul: cmul, cpolar: cpolar, cdiv: cdiv }
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { init(); });
  } else {
    init();
  }
}());
