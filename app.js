/* DataCheck app: navigation, validate and results screens, event wiring. */
(function (root) {
  'use strict';
  var DC = root.DC = root.DC || {};
  var util = DC.util, V = DC.validation;
  var SCREENS = ['dashboard', 'upload', 'preview', 'validate', 'results', 'reports'];
  var TITLES = { dashboard: 'Dashboard', upload: 'Upload', preview: 'Data preview', validate: 'Validate', results: 'Results', reports: 'Reports' };
  var PAGE = 50;
  var staggered = false;
  var $ = util.byId;

  /* ---------- Running a validation ---------- */
  DC.runValidation = function (file) {
    var res = V.validate({ headers: file.headers, rows: file.rows }, {
      checks: DC.state.checks, dupCols: file.dupCols || [], file: file.name, sheet: file.sheet
    });
    res.fileId = file.id;
    DC.state.result = res;
    DC.state.currentId = file.id;
    DC.reports.record(res);
    DC.view.q = ''; DC.view.cat = 'all'; DC.view.page = 1;
    return res;
  };
  function defer(fn) { return new Promise(function (r) { setTimeout(function () { r(fn()); }, 30); }); }

  /* ---------- Navigation ---------- */
  function closeDrawer() {
    document.body.classList.remove('nav-open');
    var b = $('menuBtn'); if (b) b.setAttribute('aria-expanded', 'false');
    var s = $('scrim'); if (s) s.hidden = true;
  }
  function openDrawer() {
    document.body.classList.add('nav-open');
    $('menuBtn').setAttribute('aria-expanded', 'true');
    $('scrim').hidden = false;
    var first = document.querySelector('#nav a'); if (first) first.focus();
  }
  function go(name) {
    if (SCREENS.indexOf(name) < 0) name = 'dashboard';
    if (location.hash.replace('#', '') !== name) { location.hash = name; return; }
    show(name);
  }
  function show(name, initial) {
    SCREENS.forEach(function (s) { $('screen-' + s).hidden = s !== name; });
    document.querySelectorAll('#nav a').forEach(function (a) {
      if (a.getAttribute('data-nav') === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    $('pageTitle').textContent = TITLES[name];
    document.title = TITLES[name] + ' \u2013 DataCheck';
    renderScreen(name);
    closeDrawer();
    root.scrollTo(0, 0);
    if (name === 'dashboard' && !staggered) {
      staggered = true;
      $('screen-dashboard').classList.add('stagger-in');
      setTimeout(function () { $('screen-dashboard').classList.remove('stagger-in'); }, 1300);
    }
    if (!initial) $('main').focus({ preventScroll: true });
  }
  function renderScreen(name) {
    if (name === 'dashboard') DC.dashboard.render();
    else if (name === 'upload') { DC.files.renderTable($('upTable')); updateUploadActions(); }
    else if (name === 'preview') DC.files.renderPreview($('pvBody'));
    else if (name === 'validate') renderValidate();
    else if (name === 'results') renderResults();
    else if (name === 'reports') renderReports();
  }
  function rerender() {
    var cur = location.hash.replace('#', '') || 'dashboard';
    if (SCREENS.indexOf(cur) >= 0) renderScreen(cur);
  }
  function updateUploadActions() {
    var has = DC.state.files.length > 0;
    $('upClear').hidden = !has;
    $('upPreview').hidden = !has;
  }

  /* ---------- Validate screen ---------- */
  function renderValidate() {
    var el = $('vaBody'), f = DC.files.current();
    if (!f) {
      el.innerHTML = '<div class="empty"><div class="empty-art" aria-hidden="true"></div><h3>Choose a file to validate</h3><p>Add a file on the Upload screen or try the sample data.</p>' +
        '<button type="button" class="btn btn-primary" data-act="goto" data-to="upload">Go to upload</button></div>';
      return;
    }
    var fileOpts = DC.state.files.map(function (x) { return '<option value="' + util.esc(x.id) + '"' + (x.id === f.id ? ' selected' : '') + '>' + util.esc(x.name) + '</option>'; }).join('');
    var sheetSel = f.sheets.length > 1 ? '<label class="field"><span>Worksheet</span><select id="vaSheet" data-sheet-select>' +
      f.sheets.map(function (s) { return '<option' + (s === f.sheet ? ' selected' : '') + '>' + util.esc(s) + '</option>'; }).join('') + '</select></label>' : '';
    var checks = V.CATS.map(function (c) {
      return '<label class="switch"><input type="checkbox" data-chk="' + c.key + '" id="chk-' + c.key + '"' + (DC.state.checks[c.key] ? ' checked' : '') + '>' +
        '<span class="switch-ui" aria-hidden="true"></span><span class="switch-text"><strong>' + util.esc(c.check) + '</strong><small>' + util.esc(c.hint) + '</small></span></label>';
    }).join('');
    var dupOn = DC.state.checks.dupValue;
    var dups = f.headers.map(function (h, j) {
      return '<label class="tick"><input type="checkbox" data-dupcol="' + j + '"' + (f.dupCols.indexOf(j) >= 0 ? ' checked' : '') + (dupOn ? '' : ' disabled') + '><span>' + util.esc(h) + '</span></label>';
    }).join('');
    el.innerHTML =
      '<div class="toolbar"><label class="field"><span>File</span><select id="vaFile">' + fileOpts + '</select></label>' + sheetSel +
      '<div class="chips"><span class="chip"><strong>' + util.fmt(f.rows.length) + '</strong> rows</span><span class="chip"><strong>' + util.fmt(f.headers.length) + '</strong> columns</span></div></div>' +
      '<h3 class="section-h">Checks to run</h3><div class="switch-grid">' + checks + '</div>' +
      '<h3 class="section-h">Columns that should have unique values</h3>' +
      '<p class="muted">Tick columns such as ID or email. Untick columns that are meant to repeat, like country or plan.</p>' +
      '<div class="tick-grid" id="dupCols">' + dups + '</div>' +
      '<div class="step-actions"><button type="button" class="btn btn-primary btn-lg" id="vaRun" data-act="run">Run validation</button>' +
      '<button type="button" class="btn" data-act="goto" data-to="preview">Back to preview</button></div>';
  }

  /* ---------- Results screen ---------- */
  function filtered() {
    var res = DC.state.result, q = DC.view.q.trim().toLowerCase(), cat = DC.view.cat;
    return res.issues.filter(function (x) {
      if (cat !== 'all' && x.cat !== cat) return false;
      if (!q) return true;
      var label = V.CATS.filter(function (c) { return c.key === x.cat; })[0].label;
      return (x.row + ' ' + x.col + ' ' + label + ' ' + x.value + ' ' + x.detail).toLowerCase().indexOf(q) >= 0;
    });
  }
  function renderResults() {
    var el = $('rsBody'), res = DC.state.result;
    if (!res) {
      el.innerHTML = '<div class="empty"><div class="empty-art" aria-hidden="true"></div><h3>No results yet</h3><p>Run a validation to see every issue found in your file.</p>' +
        '<button type="button" class="btn btn-primary" data-act="goto" data-to="validate">Go to validate</button></div>';
      return;
    }
    var max = 0; V.CATS.forEach(function (c) { if (res.counts[c.key] > max) max = res.counts[c.key]; });
    var bars = V.CATS.map(function (c) {
      var off = res.checks[c.key] === false, n = res.counts[c.key], w = max ? Math.max(n ? 3 : 0, Math.round(n / max * 100)) : 0;
      return '<li class="bar-row' + (off ? ' is-off' : '') + '"><span class="bar-label">' + util.esc(c.label) + '</span><span class="bar-track"><span class="bar-fill bar-' + c.key + '" style="width:' + w + '%"></span></span><span class="bar-n num">' + (off ? 'Off' : util.fmt(n)) + '</span></li>';
    }).join('');
    var catOpts = '<option value="all">All categories</option>' + V.CATS.map(function (c) { return '<option value="' + c.key + '"' + (DC.view.cat === c.key ? ' selected' : '') + '>' + util.esc(c.label) + ' (' + util.fmt(res.counts[c.key]) + ')</option>'; }).join('');
    el.innerHTML =
      '<p class="showing">Showing the latest validation: <strong>' + util.esc(res.file) + '</strong>' + (res.sheet ? ' (' + util.esc(res.sheet) + ')' : '') + '</p>' +
      '<div class="tiles tiles-4">' +
      '<div class="tile tile-valid"><div class="tile-label">Valid records</div><div class="tile-value" id="rsValid">' + util.fmt(res.validRecords) + '</div><div class="tile-note">of ' + util.fmt(res.totalRows) + ' records</div></div>' +
      '<div class="tile tile-invalid"><div class="tile-label">Invalid records</div><div class="tile-value" id="rsInvalid">' + util.fmt(res.invalidRecords) + '</div><div class="tile-note">' + util.esc(res.cleanPct) + '% clean, ' + util.esc(res.grade) + '</div></div>' +
      '<div class="tile tile-missing"><div class="tile-label">Total issues</div><div class="tile-value" id="rsTotal">' + util.fmt(res.totalIssues) + '</div><div class="tile-note">Across all checks</div></div>' +
      '<div class="tile tile-dupes"><div class="tile-label">Duplicate records</div><div class="tile-value">' + util.fmt(res.duplicateRecords) + '</div><div class="tile-note">Repeated rows or values</div></div></div>' +
      '<section class="card"><h3>Issues by category</h3><ul class="bars">' + bars + '</ul></section>' +
      '<section class="card"><h3>Issue details</h3>' +
      '<div class="toolbar"><label class="field grow"><span>Search</span><input type="search" id="rsSearch" placeholder="Search by row, column, value or detail" value="' + util.esc(DC.view.q) + '"></label>' +
      '<label class="field"><span>Category</span><select id="rsCat">' + catOpts + '</select></label>' +
      '<button type="button" class="btn" id="rsReset" data-act="reset-filters">Reset</button>' +
      '<button type="button" class="btn btn-primary" data-act="dl-issues" id="rsDownload">Download issues CSV</button></div>' +
      '<div id="rsTable"></div><div id="rsPager" class="pager"></div></section>';
    updateTable();
  }
  function updateTable() {
    var res = DC.state.result; if (!res) return;
    var list = filtered(), pages = Math.max(1, Math.ceil(list.length / PAGE));
    if (DC.view.page > pages) DC.view.page = pages;
    if (DC.view.page < 1) DC.view.page = 1;
    var start = (DC.view.page - 1) * PAGE, slice = list.slice(start, start + PAGE);
    var t = $('rsTable'), p = $('rsPager');
    if (!res.issues.length) {
      t.innerHTML = '<div class="empty"><div class="empty-art good" aria-hidden="true"></div><h3>No issues found</h3><p>Every record passed the checks you ran. Nice work.</p></div>'; p.innerHTML = ''; return;
    }
    if (!list.length) {
      t.innerHTML = '<div class="empty"><div class="empty-art" aria-hidden="true"></div><h3>No issues match</h3><p>Try a different search or category, or reset the filters.</p></div>'; p.innerHTML = ''; return;
    }
    t.innerHTML = '<div class="table-wrap"><table class="data stack-sm" id="rsIssues"><thead><tr><th class="num">Row</th><th>Column</th><th>Issue</th><th>Value</th><th>Detail</th></tr></thead><tbody>' +
      slice.map(function (x) {
        var label = V.CATS.filter(function (c) { return c.key === x.cat; })[0].label;
        return '<tr><td data-label="Row" class="num">' + x.row + '</td><td data-label="Column">' + util.esc(x.col) + '</td><td data-label="Issue"><span class="tag tag-' + x.cat + '">' + util.esc(label) +
          '</span></td><td data-label="Value" class="val">' + (x.value === '' ? '<span class="dim">(blank)</span>' : util.esc(x.value)) + '</td><td data-label="Detail">' + util.esc(x.detail) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    p.innerHTML = '<span class="pager-info" id="rsCount">' + util.fmt(start + 1) + '\u2013' + util.fmt(start + slice.length) + ' of ' + util.fmt(list.length) + ' issues</span>' +
      '<span class="pager-btns"><button type="button" class="btn btn-small" data-act="page-prev"' + (DC.view.page <= 1 ? ' disabled' : '') + '>Previous</button>' +
      '<span class="pager-page" id="rsPage">Page ' + DC.view.page + ' of ' + pages + '</span>' +
      '<button type="button" class="btn btn-small" data-act="page-next"' + (DC.view.page >= pages ? ' disabled' : '') + '>Next</button></span>';
  }

  /* ---------- Reports screen ---------- */
  function renderReports() {
    var res = DC.state.result;
    $('rpSource').textContent = res ? 'Reports use the latest validation: ' + res.file + (res.sheet ? ' (' + res.sheet + ')' : '') + '.' : 'Run a validation to build reports from it.';
    DC.reports.renderHistory($('rpHistory'));
    $('rpClear').hidden = !DC.state.history.length;
  }

  /* ---------- Intake flows ---------- */
  function intake(fileList, source) {
    return DC.files.addFiles(fileList).then(function (added) {
      if (!added.length) return;
      if (source === 'dash') {
        return added.reduce(function (p, f) { return p.then(function () { return defer(function () { DC.runValidation(f); }); }); }, Promise.resolve()).then(function () {
          DC.ui.toast(added.length === 1 ? 'Checked ' + added[0].name + '.' : 'Checked ' + added.length + ' files. Showing the latest.', 'success');
          rerender();
        });
      }
      DC.ui.toast('Added ' + added.length + (added.length === 1 ? ' file.' : ' files.') + ' Preview it or run a validation.', 'success');
      rerender();
    });
  }
  function sampleFlow(source) {
    var f = DC.files.loadSample();
    if (source === 'dash') {
      var done = DC.ui.busy('Checking sample data\u2026');
      return defer(function () { DC.runValidation(f); }).then(function () { done(); DC.ui.toast('Checked the sample data.', 'success'); rerender(); });
    }
    DC.ui.toast('Sample data added.', 'success');
    rerender();
  }
  function runCurrent() {
    var f = DC.files.current();
    if (!f) { DC.ui.toast('Add a file first, then run validation.', 'error'); return; }
    if (!f.rows.length) { DC.ui.toast('This file has no data rows to check. Add data below the header row.', 'error'); return; }
    var done = DC.ui.busy('Running validation\u2026');
    defer(function () { DC.runValidation(f); }).then(function () { done(); go('results'); });
  }
  function newValidation() {
    DC.state.currentId = null;
    DC.state.result = null;
    DC.view.q = ''; DC.view.cat = 'all'; DC.view.page = 1;
    DC.ui.toast('Ready for a new validation. Add a file to begin.', 'info');
    if (location.hash.replace('#', '') === 'dashboard') { rerender(); } else go('dashboard');
    var b = $('dashBrowse'); if (b) b.focus();
  }

  /* ---------- Drop zones ---------- */
  function wireDrop(zoneId, inputId, source) {
    var zone = $(zoneId), input = $(inputId);
    function open() { input.click(); }
    zone.addEventListener('click', function (e) { if (e.target.closest('button')) return; open(); });
    zone.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    ['dragenter', 'dragover'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('is-over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.remove('is-over'); }); });
    zone.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files.length) intake(e.dataTransfer.files, source); });
    input.addEventListener('change', function () { var files = Array.prototype.slice.call(input.files); input.value = ''; if (files.length) intake(files, source); });
  }

  /* ---------- Events ---------- */
  function wire() {
    wireDrop('dashDrop', 'dashFile', 'dash');
    wireDrop('upDrop', 'upFile', 'up');
    // Page-level drops outside a zone should not navigate away from the app.
    ['dragover', 'drop'].forEach(function (ev) { document.addEventListener(ev, function (e) { if (!e.target.closest('.dropzone')) e.preventDefault(); }); });

    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act'), id = b.getAttribute('data-id');
      switch (act) {
        case 'goto': go(b.getAttribute('data-to')); break;
        case 'browse-dash': $('dashFile').click(); break;
        case 'browse-up': $('upFile').click(); break;
        case 'sample-dash': sampleFlow('dash'); break;
        case 'sample-up': sampleFlow('up'); break;
        case 'new': newValidation(); break;
        case 'use-file': DC.files.use(id); DC.ui.toast('Now using ' + DC.files.get(id).name + '.', 'info'); rerender(); break;
        case 'remove-file':
          var nm = DC.files.get(id).name; DC.files.remove(id);
          if (DC.state.result && DC.state.result.fileId === id) DC.state.result = null;
          DC.ui.toast('Removed ' + nm + '.', 'info'); rerender(); break;
        case 'clear-all': DC.files.clearAll(); DC.state.result = null; DC.ui.toast('Cleared all files.', 'info'); rerender(); break;
        case 'run': runCurrent(); break;
        case 'reset-filters': DC.view.q = ''; DC.view.cat = 'all'; DC.view.page = 1; renderResults(); break;
        case 'page-prev': DC.view.page--; updateTable(); break;
        case 'page-next': DC.view.page++; updateTable(); break;
        case 'dl-issues': DC.reports.downloadIssues(); break;
        case 'dl-excel': DC.reports.downloadExcel(); break;
        case 'dl-summary': DC.reports.downloadSummary(); break;
        case 'clear-history': DC.reports.clearHistory(); DC.ui.toast('History cleared.', 'info'); renderReports(); break;
      }
    });

    document.addEventListener('change', function (e) {
      var t = e.target, f = DC.files.current();
      if (t.hasAttribute('data-chk')) { DC.state.checks[t.getAttribute('data-chk')] = t.checked; if (t.getAttribute('data-chk') === 'dupValue') renderValidate(); }
      else if (t.hasAttribute('data-dupcol') && f) {
        var j = +t.getAttribute('data-dupcol'), i = f.dupCols.indexOf(j);
        if (t.checked && i < 0) f.dupCols.push(j); else if (!t.checked && i >= 0) f.dupCols.splice(i, 1);
      }
      else if (t.id === 'pvFile' || t.id === 'vaFile') { DC.files.use(t.value); rerender(); }
      else if (t.hasAttribute('data-sheet-select') && f) { if (DC.files.setSheet(f.id, t.value)) { DC.ui.toast('Switched to worksheet ' + t.value + '.', 'info'); } rerender(); }
      else if (t.id === 'pvRows') { DC.view.pvRows = +t.value; rerender(); }
      else if (t.id === 'rsCat') { DC.view.cat = t.value; DC.view.page = 1; updateTable(); }
    });
    document.addEventListener('input', function (e) {
      if (e.target.id === 'rsSearch') { DC.view.q = e.target.value; DC.view.page = 1; updateTable(); }
    });

    $('newValidation').addEventListener('click', newValidation);
    $('themeToggle').addEventListener('click', DC.theme.toggle);
    $('menuBtn').addEventListener('click', function () { document.body.classList.contains('nav-open') ? closeDrawer() : openDrawer(); });
    $('scrim').addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.body.classList.contains('nav-open')) { closeDrawer(); $('menuBtn').focus(); } });
    root.addEventListener('hashchange', function () { show(location.hash.replace('#', '') || 'dashboard'); });
  }

  function init() {
    DC.theme.init();
    wire();
    var start = location.hash.replace('#', '');
    if (SCREENS.indexOf(start) < 0) start = 'dashboard';
    show(start, true);
  }
  DC.app = { go: go, init: init };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
