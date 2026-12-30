/*
 *************************************************************************
 * Copyright (C) 2026 Futit Services S.L.
 * Licensed under the Openbravo Public License version 1.1.
 * You may obtain a copy of the License at
 * http://www.openbravo.com/legal/license.html
 ************************************************************************
 */

/*
 * Smoke test for the skin (ETP-5937), against a running instance. check-source.mjs catches what the
 * files say; this catches a Core or module change that silently stops the skin from applying - a
 * renamed SmartClient class, a hook that is no longer called - before a release or after a Core
 * upgrade. It runs in about a minute and touches one field of one record, which it puts back.
 *
 *   1. Login: the login page links the skin's sheet and its script has dressed the card (the Java
 *      SignInProvider hook, the login.js ids it keys on); after logging in
 *      the skin is on (<html class="etskin-on">, OB.ETSkin with its tokens), and no script error is
 *      thrown while the application loads.
 *   2. The side navigation is built and its search opens Sales Order.
 *   3. Sales Order is a skinned window: .etskin-go, the Fields/Columns button, rows at the density.
 *   4. A record opens in the form, a field is edited and saved without an error, and is restored.
 *   5. The seams a Core upgrade is most likely to move: a classic report (Trial Balance) gets the
 *      classic sheet inside its iframe, and the pick and execute grid class carries the window
 *      styles and the density's row height (checked on the class, no process is opened).
 *   6. With ETSKIN_OFF_USER set: that user, who has ETMSK_Enabled = N, gets the stock look.
 *
 * Usage:
 *   node verify/smoke.mjs --playwright <path to playwright> [--base http://localhost:8080/etendo]
 *     [--channel chrome]
 * Credentials come from ETSKIN_USER / ETSKIN_PASSWORD (admin / admin by default); step 5 runs only
 * when ETSKIN_OFF_USER / ETSKIN_OFF_PASSWORD name a user with the skin turned off.
 * Exit code 0 only when every check passes.
 */

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const BASE = arg('base', 'http://localhost:8080/etendo').replace(/\/$/, '');
const USER = process.env.ETSKIN_USER || 'admin';
const PASSWORD = process.env.ETSKIN_PASSWORD || 'admin';
const OFF_USER = process.env.ETSKIN_OFF_USER;
const OFF_PASSWORD = process.env.ETSKIN_OFF_PASSWORD || '';
// Sales Order, by window id so the test reads the same in any language.
const WINDOW_ID = '143';
const SETTLE = 9000;

const { chromium } = await import(arg('playwright', 'playwright'));

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log(`   ${ok ? '  ok' : 'FAIL'}  ${name}: ${detail}`);
}

async function login(browser, user, password) {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const errors = [];
  // Uncaught script errors only: the console also carries Core's own noise (a 404 on blank.gif, the
  // unload permissions-policy notice), which says nothing about the skin. So does Core's legacy dojo,
  // which reaches into every frame and throws on the workspace's cross-origin calendar widget.
  page.on('pageerror', (e) => {
    if (!/\/web\/js\/dojo\//.test(String(e.stack))) errors.push(String(e.message).slice(0, 160));
  });
  await page.goto(`${BASE}/security/Login`, { waitUntil: 'domcontentloaded' });
  const loginSheet = await page.evaluate('!!document.querySelector(\'link[href*="etendo-skin-login.css"]\')');
  // The script dresses the card on DOMContentLoaded and marks <html> last, so the mark means every
  // id it keys on was still there.
  const loginCard = await page.waitForFunction(
    "document.documentElement.className.indexOf('etskin-login-ready') !== -1 && !!document.querySelector('label[for=\"password\"]')",
    null, { timeout: 10000 }).then(() => true, () => false);
  await page.fill('#user', user);
  await page.fill('#password', password);
  await page.click('#buttonOK');
  await page.waitForFunction('!!window.OB && !!OB.MainView', null, { timeout: 120000 });
  await page.waitForTimeout(4000);
  return { page, errors, loginSheet, loginCard };
}

// The standard view of the selected tab: its top-level OBStandardView.
const VIEW = `(function () {
  var pane = OB.MainView.TabSet.getSelectedTab().pane;
  return pane && pane.view;
})()`;

const browser = await chromium.launch({ channel: arg('channel', undefined) });
try {
  console.log('\n[LOGIN] The skin is on');
  const { page, errors, loginSheet, loginCard } = await login(browser, USER, PASSWORD);
  check('the login page links the skin sheet', loginSheet,
    loginSheet ? 'etendo-skin-login.css' : 'missing: LoginSignInProvider no longer reaches the page');
  check('the login script dressed the card', loginCard,
    loginCard ? 'labels and etskin-login-ready' : 'missing: etendo-skin-login.js did not run or a Login.html id moved');
  const on = JSON.parse(await page.evaluate(`JSON.stringify({
    root: document.documentElement.className.indexOf('etskin-on') !== -1,
    skin: !!(window.OB && OB.ETSkin && OB.ETSkin.tokens && OB.ETSkin.density)
  })`));
  check('<html> has etskin-on', on.root, on.root ? 'present' : 'missing: the skin did not apply');
  check('OB.ETSkin is defined', on.skin, on.skin ? 'tokens and density resolved' : 'missing: etendo-skin.js did not run');

  console.log('\n[NAV] The side navigation opens a window');
  const title = await page.evaluate(`(function () {
    var found = null;
    (function walk(list) {
      (list || []).forEach(function (node) {
        if (!found && node.windowId === ${JSON.stringify(WINDOW_ID)} && node.tabId) { found = node.title; }
        if (node.submenu) { walk(node.submenu); }
      });
    })(OB.Application.menu);
    return found;
  })()`);
  const panel = await page.evaluate('!!document.querySelector(".etskin-nav .etskin-nav-search-input")');
  check('the panel and its search are drawn', panel, panel ? '.etskin-nav with its search box' : 'no .etskin-nav');
  let opened = 'not tried';
  if (panel && title) {
    await page.fill('.etskin-nav-search-input', title);
    await page.waitForTimeout(700);
    opened = await page.evaluate(`(function () {
      var row = [].slice.call(document.querySelectorAll('.etskin-nav-row.etskin-nav-hit')).filter(function (r) {
        var label = r.querySelector('.etskin-nav-label');
        return label && label.textContent === ${JSON.stringify(title)};
      })[0];
      if (!row) { return 'no row'; }
      row.click();
      return 'clicked';
    })()`);
    await page.waitForTimeout(SETTLE);
  }
  const windowOpen = opened === 'clicked' && await page.evaluate(`(function () {
    var v = ${VIEW};
    return !!v && v.windowId === ${JSON.stringify(WINDOW_ID)};
  })()`);
  check(`searching "${title}" opens it`, windowOpen, `${opened}, selected tab is window ${WINDOW_ID}: ${windowOpen}`);

  console.log('\n[WINDOW] Sales Order is a skinned window');
  const win = windowOpen ? JSON.parse(await page.evaluate(`(function () {
    var v = ${VIEW};
    var members = v.toolBar.leftMembers.concat(v.toolBar.rightMembers);
    return JSON.stringify({
      go: !!(v.getHandle() && (v.getHandle().closest('.etskin-go') || v.getHandle().querySelector('.etskin-go'))),
      fields: members.some(function (b) { return b.buttonType === 'etskinFields'; }),
      row: v.viewGrid.cellHeight,
      density: OB.ETSkin.density.windowRow
    });
  })()`)) : {};
  check('the window carries etskin-go', win.go, win.go ? 'present' : 'missing: the GO window styles do not apply');
  check('the Fields/Columns button is in the toolbar', win.fields, win.fields ? 'present' : 'missing');
  check('grid rows follow the density', win.row && win.row === win.density, `${win.row}px, density ${win.density}px`);

  console.log('\n[SAVE] A record is edited and saved');
  const saved = windowOpen ? JSON.parse(await page.evaluate(`(async function () {
    var v = ${VIEW}, grid = v.viewGrid, wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var until = async function (test) { for (var i = 0; i < 60 && !test(); i++) { await wait(250); } return test(); };
    if (!await until(function () { return grid.getTotalRows() > 0; })) { return JSON.stringify({ step: 'no record in the grid' }); }
    v.editRecord(grid.getRecord(0));
    if (!await until(function () { return v.isShowingForm && v.viewForm.getField('description'); })) { return JSON.stringify({ step: 'form did not open' }); }
    await wait(2000);
    var form = v.viewForm, original = form.getValue('description') || '';
    var save = async function (value) {
      form.setValue('description', value);
      form.itemChangeActions();
      v.saveRow();
      await until(function () { return !form.hasChanges; });
      await wait(1500);
      var bar = v.messageBar;
      return { pending: !!form.hasChanges, error: !!(bar && bar.isVisible() && bar.type === isc.OBMessageBar.TYPE_ERROR) };
    };
    var edited = await save(original + ' [smoke]');
    var restored = await save(original);
    return JSON.stringify({ step: 'done', edited: edited, restored: restored, back: form.getValue('description') === original || (!form.getValue('description') && !original) });
  })()`)) : { step: 'window not open' };
  check('the edit is saved without an error', saved.edited && !saved.edited.pending && !saved.edited.error,
    saved.edited ? `pending ${saved.edited.pending}, error bar ${saved.edited.error}` : saved.step);
  check('the original value is restored', saved.restored && !saved.restored.pending && !saved.restored.error && saved.back,
    saved.restored ? `pending ${saved.restored.pending}, error bar ${saved.restored.error}, value back ${saved.back}` : saved.step);

  console.log('\n[SEAMS] The hooks a Core upgrade is most likely to move');
  // A classic report opens in a tab as an OBClassicWindow around an iframe, whose page (Menu.html) is
  // a frameset with the report in one of its frames; dressClassicFrame links the classic sheet into
  // the frame that carries the 2.50 stylesheet. AD_Process 800039 is Core's, so it holds everywhere.
  await page.evaluate(`OB.Layout.ViewManager.openView('OBClassicWindow', {
    processId: '800039', id: '800042', obManualURL: '/ad_reports/ReportTrialBalance.html',
    command: 'DEFAULT', tabTitle: 'Trial Balance'
  })`);
  let classic = false;
  for (let i = 0; i < 20 && !classic; i++) {
    await page.waitForTimeout(500);
    classic = await page.evaluate(`(function () {
      function dressed(win) {
        var d, i;
        try { d = win.document; } catch (e) { return false; }
        if (d && d.documentElement && d.documentElement.className.indexOf('etskin-on') !== -1 &&
            d.getElementById('etskin-classic')) { return true; }
        for (i = 0; i < win.frames.length; i++) { if (dressed(win.frames[i])) { return true; } }
        return false;
      }
      return [].slice.call(document.querySelectorAll('iframe')).some(function (f) { return dressed(f.contentWindow); });
    })()`);
  }
  check('a classic report gets the classic sheet', classic,
    classic ? 'a Trial Balance frame has etskin-on and #etskin-classic' : 'missing: the classic page stays stock');
  const pick = JSON.parse(await page.evaluate(`JSON.stringify({
    styled: !!(isc.OBPickAndExecuteGrid && String(isc.OBPickAndExecuteGrid.getPrototype().styleName).indexOf('etskin-go') !== -1),
    row: OB.Styles.Process.PickAndExecute.gridCellHeight,
    density: OB.ETSkin.density.windowRow
  })`));
  check('the pick and execute grid is a skinned window grid', pick.styled && pick.row === pick.density,
    `etskin-go on the class ${pick.styled}, rows ${pick.row}px, density ${pick.density}px`);

  check('no script error while working', errors.length === 0, errors.length ? errors.join(' | ') : 'none');

  console.log('\n[OFF] A user with the skin off gets the stock look');
  if (OFF_USER) {
    const off = await login(browser, OFF_USER, OFF_PASSWORD);
    const stock = await off.page.evaluate("document.documentElement.className.indexOf('etskin-on') === -1");
    check(`${OFF_USER} has no etskin-on`, stock, stock ? 'stock look' : 'the skin applied anyway');
  } else {
    console.log('   skip  ETSKIN_OFF_USER is not set');
  }
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n[smoke] ${results.length - failed.length}/${results.length} checks hold${failed.length ? ` - FAILED: ${failed.map((r) => r.name).join('; ')}` : ''}`);
process.exit(failed.length ? 1 : 0);
