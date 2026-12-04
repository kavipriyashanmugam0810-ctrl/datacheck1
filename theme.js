/* DataCheck core: shared state, helpers, theme, toasts, spinner. */
(function (root) {
  'use strict';
  var DC = root.DC = root.DC || {};

  DC.state = {
    files: [],
    currentId: null,
    result: null,
    history: [],
    seq: 0,
    checks: { missing: true, dupRow: true, dupValue: true, email: true, phone: true, date: true, emptyCol: true, format: true }
  };
  DC.view = { q: '', cat: 'all', page: 1, pvRows: 10 };

  var util = DC.util = {};
  util.esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };
  util.fmt = function (n) { return Number(n || 0).toLocaleString('en-US'); };
  util.bytes = function (b) {
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
    return (b / 1048576).toFixed(1) + ' MB';
  };
  util.byId = function (id) { return document.getElementById(id); };

  /* ---------- Theme ---------- */
  var KEY = 'dc-theme';
  function stored() { try { return root.localStorage.getItem(KEY); } catch (e) { return null; } }
  function preferred() {
    var s = stored();
    if (s === 'light' || s === 'dark') return s;
    return (root.matchMedia && root.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  }
  DC.theme = {
    current: function () { return document.documentElement.getAttribute('data-theme') || 'light'; },
    apply: function (t, save) {
      document.documentElement.setAttribute('data-theme', t);
      document.documentElement.style.colorScheme = t;
      if (save) { try { root.localStorage.setItem(KEY, t); } catch (e) { /* storage blocked */ } }
      var b = document.getElementById('themeToggle');
      if (b) {
        b.setAttribute('aria-label', t === 'dark' ? 'Switch to day theme' : 'Switch to dark theme');
        b.setAttribute('title', t === 'dark' ? 'Switch to day theme' : 'Switch to dark theme');
        b.setAttribute('aria-pressed', t === 'dark' ? 'true' : 'false');
      }
    },
    toggle: function () { DC.theme.apply(DC.theme.current() === 'dark' ? 'light' : 'dark', true); },
    init: function () {
      DC.theme.apply(DC.theme.current(), false);
      if (root.matchMedia) {
        var mq = root.matchMedia('(prefers-color-scheme: dark)');
        var onChange = function () { if (!stored()) DC.theme.apply(preferred(), false); };
        if (mq.addEventListener) mq.addEventListener('change', onChange);
      }
    }
  };
  if (typeof document !== 'undefined') DC.theme.apply(preferred(), false);

  /* ---------- Toasts and spinner ---------- */
  DC.ui = {
    toast: function (msg, type) {
      var host = document.getElementById('toasts');
      if (!host) return;
      var t = document.createElement('div');
      t.className = 'toast toast-' + (type || 'info');
      t.setAttribute('role', type === 'error' ? 'alert' : 'status');
      var text = document.createElement('span');
      text.textContent = msg;
      var close = document.createElement('button');
      close.type = 'button';
      close.className = 'toast-close';
      close.setAttribute('aria-label', 'Dismiss message');
      close.textContent = '\u00d7';
      close.addEventListener('click', function () { t.remove(); });
      t.appendChild(text);
      t.appendChild(close);
      host.appendChild(t);
      while (host.children.length > 4) host.removeChild(host.firstChild);
      setTimeout(function () { if (t.parentNode) t.remove(); }, type === 'error' ? 8000 : 4500);
    },
    busy: function (label) {
      var o = document.getElementById('spinner');
      var l = document.getElementById('spinnerLabel');
      if (l) l.textContent = label || 'Working\u2026';
      if (o) o.hidden = false;
      return function () { if (o) o.hidden = true; };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
