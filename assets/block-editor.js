/* Block editor side of the "Smith Chart Interactive" block. No build step needed. */
(function (wp) {
  'use strict';
  if (!wp || !wp.blocks || !wp.element) { return; }
  var el = wp.element.createElement;
  var be = wp.blockEditor || wp.editor;
  var c = wp.components;
  var __ = (wp.i18n && wp.i18n.__) || function (s) { return s; };
  var choices = window.HAMW_WIDGETS || [{ value: 'explorer', label: 'Impedance explorer' }];

  function labelFor(v) {
    var i;
    for (i = 0; i < choices.length; i++) { if (choices[i].value === v) { return choices[i].label; } }
    return v;
  }

  var icon = el('svg', { viewBox: '0 0 24 24', width: 24, height: 24, 'aria-hidden': true },
    el('circle', { cx: 12, cy: 12, r: 10, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6 }),
    el('line', { x1: 2, y1: 12, x2: 22, y2: 12, stroke: 'currentColor', strokeWidth: 1.2 }),
    el('circle', { cx: 15.5, cy: 12, r: 6.5, fill: 'none', stroke: 'currentColor', strokeWidth: 1.1 }),
    el('circle', { cx: 15, cy: 8, r: 1.8, fill: 'currentColor' })
  );

  wp.blocks.registerBlockType('ham-widgets/smith-chart', {
    apiVersion: 2,
    title: __('Smith Chart Interactive', 'ham-widgets'),
    description: __('Interactive Smith chart and RF calculators with sliders.', 'ham-widgets'),
    category: 'widgets',
    icon: icon,
    keywords: ['smith', 'swr', 'nanovna', 'coax', 'impedance'],
    supports: { html: false },
    attributes: {
      widget: { type: 'string', default: 'explorer' },
      title: { type: 'string', default: '' }
    },
    edit: function (props) {
      var a = props.attributes;
      var blockProps = be.useBlockProps ? be.useBlockProps({ className: 'hamw-editor' }) : { className: 'hamw-editor' };
      var picker = el(c.SelectControl, {
        label: __('Widget', 'ham-widgets'),
        value: a.widget,
        options: choices,
        onChange: function (v) { props.setAttributes({ widget: v }); },
        __nextHasNoMarginBottom: true
      });
      var titleBox = el(c.TextControl, {
        label: __('Title (optional)', 'ham-widgets'),
        value: a.title,
        placeholder: __('Uses the widget name when empty', 'ham-widgets'),
        onChange: function (v) { props.setAttributes({ title: v }); },
        __nextHasNoMarginBottom: true
      });
      return el('div', blockProps,
        el(be.InspectorControls, null,
          el(c.PanelBody, { title: __('Smith chart widget', 'ham-widgets') }, picker, el('div', { style: { height: 12 } }), titleBox)
        ),
        el(c.Placeholder, {
          icon: icon,
          label: __('Smith Chart Interactive', 'ham-widgets'),
          instructions: __('Readers get live sliders here. Use Preview to try it.', 'ham-widgets')
        },
        el('div', { style: { width: '100%' } },
          picker,
          el('p', { style: { margin: '10px 0 0', fontSize: '12px', opacity: 0.8 } }, labelFor(a.widget))
        ))
      );
    },
    save: function () { return null; }
  });
}(window.wp));
