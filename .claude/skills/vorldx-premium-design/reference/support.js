/*
 * Local preview runtime for the Midnight Glass reference artboards (*.dc.html).
 *
 * The reference files were authored for the VorldX design canvas, whose runtime only exists inside
 * the canvas. This small viewer lets them open straight from disk in any modern browser.
 * It supports exactly what the reference files use:
 *   - {{ dotted.lookup }} holes in text and attributes
 *   - <sc-for list as> and <sc-if value> blocks (rendered as display:contents wrappers)
 *   - on* event handlers, ref callbacks and boolean attributes
 *   - prop defaults from data-props, setState / forceUpdate, componentDidMount / componentWillUnmount
 * Re-renders patch the existing DOM in place, so running animations and typed input survive updates.
 *
 * Viewer only: never ship this in the product. The authoritative rendering is the design canvas.
 */
(function () {
  'use strict';

  var HTML_NS = 'http://www.w3.org/1999/xhtml';
  var HOLE = /\{\{\s*([^}]*?)\s*\}\}/g;
  var PURE_HOLE = /^\s*\{\{\s*([^}]*?)\s*\}\}\s*$/;
  var BOOLEAN_ATTRS = { disabled: 1, checked: 1, hidden: 1, readonly: 1, required: 1, selected: 1, autofocus: 1, open: 1, multiple: 1 };

  var bootStyle = document.createElement('style');
  bootStyle.textContent = 'x-dc{display:none}x-dc[data-ready]{display:contents}sc-for,sc-if{display:contents}';
  document.head.appendChild(bootStyle);

  /* ---------- holes ---------- */
  function lookup(expr, scope) {
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (expr === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
    var parts = expr.split('.');
    var value = scope[parts[0]];
    for (var i = 1; i < parts.length && value != null; i++) value = value[parts[i]];
    return value;
  }

  function interpolate(text, scope) {
    return text.replace(HOLE, function (_, expr) {
      var value = lookup(expr.trim(), scope);
      return value == null ? '' : String(value);
    });
  }

  /* ---------- template -> virtual nodes ---------- */
  function buildChildren(node, scope, out) {
    for (var i = 0; i < node.childNodes.length; i++) build(node.childNodes[i], scope, out);
  }

  function build(node, scope, out) {
    if (node.nodeType === 3) {
      var text = node.nodeValue;
      out.push({ text: text.indexOf('{{') >= 0 ? interpolate(text, scope) : text });
      return;
    }
    if (node.nodeType !== 1) return;

    var tag = node.localName;
    var vnode = { tag: tag, ns: node.namespaceURI, attrs: {}, events: {}, ref: null, children: [] };

    if (tag === 'sc-for') {
      var list = lookup((PURE_HOLE.exec(node.getAttribute('list') || '') || [])[1] || '', scope) || [];
      var alias = node.getAttribute('as') || 'item';
      for (var index = 0; index < list.length; index++) {
        var itemScope = Object.create(scope);
        itemScope[alias] = list[index];
        itemScope.$index = index;
        buildChildren(node, itemScope, vnode.children);
      }
      out.push(vnode);
      return;
    }
    if (tag === 'sc-if') {
      var condition = lookup((PURE_HOLE.exec(node.getAttribute('value') || '') || [])[1] || '', scope);
      if (condition) buildChildren(node, scope, vnode.children);
      out.push(vnode);
      return;
    }

    for (var a = 0; a < node.attributes.length; a++) {
      var name = node.attributes[a].name;
      var raw = node.attributes[a].value;
      if (name.indexOf('hint-') === 0) continue;
      var pure = PURE_HOLE.exec(raw);
      if (!pure) {
        vnode.attrs[name] = raw.indexOf('{{') >= 0 ? interpolate(raw, scope) : raw;
        continue;
      }
      var value = lookup(pure[1].trim(), scope);
      if (name.length > 2 && name.indexOf('on') === 0) {
        if (typeof value === 'function') vnode.events[name.slice(2).toLowerCase()] = value;
        continue;
      }
      if (name === 'ref') {
        if (typeof value === 'function') vnode.ref = value;
        continue;
      }
      if (value == null) continue;
      if (BOOLEAN_ATTRS[name]) {
        if (value === true || value === '') vnode.attrs[name] = '';
        continue;
      }
      vnode.attrs[name] = String(value);
    }
    buildChildren(node, scope, vnode.children);
    out.push(vnode);
  }

  /* ---------- virtual nodes -> DOM (create + in-place patch) ---------- */
  var pendingRefs = [];

  function bindEvents(el, events) {
    el.__dcEvents = events;
    if (!el.__dcBound) el.__dcBound = {};
    Object.keys(events).forEach(function (type) {
      if (el.__dcBound[type]) return;
      el.__dcBound[type] = true;
      el.addEventListener(type, function (event) {
        var handler = el.__dcEvents && el.__dcEvents[type];
        if (handler) handler(event);
      });
    });
  }

  function syncAttributes(el, attrs) {
    for (var i = el.attributes.length - 1; i >= 0; i--) {
      var name = el.attributes[i].name;
      if (!(name in attrs)) el.removeAttribute(name);
    }
    Object.keys(attrs).forEach(function (name) {
      if (el.getAttribute(name) !== attrs[name]) el.setAttribute(name, attrs[name]);
    });
  }

  function trackRef(el, ref) {
    if (ref && el.__dcRef !== ref) {
      el.__dcRef = ref;
      pendingRefs.push([ref, el]);
    }
  }

  function create(vnode) {
    if (!vnode.tag) return document.createTextNode(vnode.text);
    var el = vnode.ns && vnode.ns !== HTML_NS ? document.createElementNS(vnode.ns, vnode.tag) : document.createElement(vnode.tag);
    syncAttributes(el, vnode.attrs);
    bindEvents(el, vnode.events);
    vnode.children.forEach(function (child) { el.appendChild(create(child)); });
    trackRef(el, vnode.ref);
    return el;
  }

  function sameKind(dom, vnode) {
    if (!vnode.tag) return dom.nodeType === 3;
    return dom.nodeType === 1 && dom.localName === vnode.tag && (dom.namespaceURI || HTML_NS) === (vnode.ns || HTML_NS);
  }

  function patchChildren(parent, vnodes) {
    var existing = Array.prototype.slice.call(parent.childNodes);
    var i = 0;
    for (; i < vnodes.length; i++) {
      var vnode = vnodes[i];
      var dom = existing[i];
      if (!dom) {
        parent.appendChild(create(vnode));
      } else if (!sameKind(dom, vnode)) {
        parent.replaceChild(create(vnode), dom);
      } else if (!vnode.tag) {
        if (dom.nodeValue !== vnode.text) dom.nodeValue = vnode.text;
      } else {
        syncAttributes(dom, vnode.attrs);
        bindEvents(dom, vnode.events);
        patchChildren(dom, vnode.children);
        trackRef(dom, vnode.ref);
      }
    }
    for (var j = existing.length - 1; j >= i; j--) parent.removeChild(existing[j]);
  }

  /* ---------- component base ---------- */
  var app = null;

  function scheduleRender(callback) {
    if (!app) return;
    if (callback) app.callbacks.push(callback);
    if (app.scheduled) return;
    app.scheduled = true;
    Promise.resolve().then(render);
  }

  function DCLogic(props) {
    this.props = props || {};
    this.state = {};
  }
  DCLogic.prototype.setState = function (partial, callback) {
    var next = typeof partial === 'function' ? partial(this.state, this.props) : partial;
    if (next) this.state = Object.assign({}, this.state, next);
    scheduleRender(callback);
  };
  DCLogic.prototype.forceUpdate = function (callback) { scheduleRender(callback); };

  function render() {
    app.scheduled = false;
    try {
      var vnodes = [];
      buildChildren(app.template.content, app.instance.renderVals(), vnodes);
      patchChildren(app.host, vnodes);
    } catch (error) {
      console.error('[preview runtime] render failed:', error);
    }
    var refs = pendingRefs.splice(0);
    refs.forEach(function (pair) { pair[0](pair[1]); });
    var callbacks = app.callbacks.splice(0);
    callbacks.forEach(function (cb) { cb(); });
  }

  function start() {
    var host = document.querySelector('x-dc');
    var script = document.querySelector('script[data-dc-script]');
    if (!host || !script) return;

    var helmet = host.querySelector('helmet');
    if (helmet) {
      Array.prototype.slice.call(helmet.children).forEach(function (child) { document.head.appendChild(child); });
      helmet.parentNode.removeChild(helmet);
    }
    var template = document.createElement('template');
    template.innerHTML = host.innerHTML;
    host.innerHTML = '';

    var props = {};
    try {
      var defs = JSON.parse(script.getAttribute('data-props') || '{}');
      Object.keys(defs).forEach(function (key) {
        if (key.charAt(0) !== '$' && defs[key] && 'default' in defs[key]) props[key] = defs[key].default;
      });
    } catch (error) {
      console.warn('[preview runtime] could not read data-props:', error);
    }

    var Component = new Function('DCLogic', script.textContent + '\n;return Component;')(DCLogic);
    var instance = new Component(props);
    instance.props = props;
    app = { host: host, template: template, instance: instance, scheduled: false, callbacks: [] };

    render();
    host.setAttribute('data-ready', '');
    if (typeof instance.componentDidMount === 'function') instance.componentDidMount();
    window.addEventListener('pagehide', function () {
      if (typeof instance.componentWillUnmount === 'function') instance.componentWillUnmount();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
