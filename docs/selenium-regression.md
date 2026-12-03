# Selenium regression: Classic with and without the skin

ETP-6564. The goal is a guarantee that whatever works in Etendo Classic keeps working with
`com.etendo.modern.skin` on, using the existing Classic Selenium suite instead of writing a new one.

Status: in progress. Last update: 2026-12-03.

## Approach

Same build, same data, two runs of each test: **Modern Skin Enabled** (`ETMSK_Enabled`) set to `N`
and set to `Y`.

- Passes without the skin and fails with it: a skin regression. It is fixed in the skin, or, when
  the skin changed the screen on purpose, the suite is taught the new screen.
- Fails in both runs: a problem of the suite, the data or the environment, not of the skin. It is
  recorded and looked at separately.

The suite drives SmartClient mostly through its JavaScript API (`OB.TestRegistry`, `executeScript`),
so it checks the application logic: saving, callouts, processes, grids. It does not prove that a user
can reach every function from the skin's screen (Actions menu, side panel); that needs a separate
parity check.

## The suite

| | |
| --- | --- |
| Repository | `git@bitbucket.org:koodu_software/etendo_selenium_tests.git` (Bitbucket, not GitHub), `master` |
| Guide | Confluence: *Como ejecutar los tests de Selenium en Etendo* (ERP space, page 2987360276) |
| Stack | Java, JUnit 4, Selenium 3.141.59 (2018), Gradle 7 |
| CI | Jenkins nightly `selenium-tests-etendo-core`, Linux, Firefox 102.10 ESR, about 40-60 minutes |
| Smoke suites | `TestSalesSuite`, `TestProcurementSuite`, `TestMasterDataSuite`, `TestFinancialSuite` |

Run one test class at a time while investigating:

```bash
./gradlew test --tests "com.openbravo.test.integration.erp.testsuites.smoke.sales.SALaOrderToInvoiceTest"
```

Results land in `build/test-results/test/*.xml` and `build/reports/tests/test/index.html`.

## Local setup on macOS (what it took)

The Confluence guide is written for Linux. On macOS (Apple silicon) these were needed:

1. **Instance.** `test.environment=true` in `config/Openbravo.properties` and in the deployed
   `WebContent/WEB-INF/Openbravo.properties`, then restart Tomcat. The user `QAAdmin` exists in the
   *QA Testing* client but is inactive: `UPDATE ad_user SET isactive='Y' WHERE username='QAAdmin';`.
2. **Suite config.** `config/setupPiSmoke.sh` creates `config/test.properties`; set `bbdd.sid` to
   the local database and `selenium.browser=chrome`.
3. **Browser: Chrome, not Firefox.** Firefox launched by geckodriver shows *Profile Missing* on this
   macOS (102 ESR and 128 ESR alike, with the profile in `$TMPDIR` or in the home directory), while
   Firefox started by hand with a profile in the home directory works. Not solved; Chrome works.
4. **chromedriver.** The repository ships a Linux x86-64 `chromedriver` at its root, which is where
   the suite looks for it. Replace it locally (do not commit) with the mac-arm64 build matching the
   installed Chrome, from Chrome for Testing. Copy with `rm` first: overwriting a signed binary in
   place gets it killed by macOS on launch.
5. **Core up to date.** An outdated core fails `SALa` for a reason that is not the skin: ETP-2261
   (2025-09-25) made the Business Partner callout overwrite the chosen document type, and the
   *QA Testing* data has no default sales order type, so the order became a *Credit Order*. Fixed in
   core by `c3a9bded` (Issue #1175, ETP-5746). Jenkins became unstable the same day ETP-2261 landed.
6. **`update.database` resets the skin preference.** `ETMSK_Enabled` is module data, so every
   `update.database` sets it back to `Y`. Set it to `N` again before a run without the skin.

## Results

Smoke suite `TestSalesSuite`, Chrome 158, core `develop` as of 2026-12-03, one test at a time.

| Test | Without skin | With skin | Reading |
| --- | --- | --- | --- |
| `SALaOrderToInvoiceTest` | Pass (247 s) | Pass (281 s) | Parity, after the fixes below |
| `SALbAddSalesInvoicePaymentTest` | Fail | Fail | Not the skin: a parameter the test sets is missing in the Add Payment popup (`AddPaymentProcess.setParameterValue:203`) |
| `SALcGenerateInvoiceTest` | Fail | Fail | Not the skin: a date field Chrome reports as not interactable (`DateItem`, test line 148) |
| `SALdCloseSalesOrderTest` | Pass | Pass (108 s) | Parity |

`TestProcurementSuite`, `TestMasterDataSuite` and `TestFinancialSuite`: not run yet.

## Differences found and fixed

### In the skin

| # | What failed with the skin | Cause | Fix |
| --- | --- | --- | --- |
| 1 | Login: *Wrong user name, expected QAAdmin, got QA* | The avatar replaced the profile button's title with the initials | The initials are drawn by `getTitleHTML`; `getTitle()` keeps the user name (`etendo-skin-topbar.js`, `makeAvatar`) |
| 2 | Every window opened from the menu: timeout waiting for the Application menu button | The side panel hid the stock Application menu button with `hide()` | The button is collapsed to 1px, transparent, with `setWidth` and `hide` pinned: its menu still opens and the suite finds it drawn and visible (`etendo-skin-nav.js`, `hideApplicationMenuButton`) |
| 3 | Expanding a form section such as *More Information* | The stock section icon was `display: none` and WebDriver does not click what it cannot see | The icon sits nearly transparent over the chevron and stays clickable; the screen looks the same (`etendo-skin.css`) |
| 4 | *Unschedule Process* ran where Classic would not show it | A process button taken off the strip started as visible until the display-logic refresh reached it | It starts hidden until a refresh says otherwise, as the Actions menu already assumed (`etendo-skin-toolbar.js`, `detach`) |

Fix 4 is a real skin bug, not a test artefact: any code asking `isVisible()` in that window got a
different answer than in Classic.

### In the suite (the skin changed the screen on purpose)

| # | What the suite depended on | Change |
| --- | --- | --- |
| 1 | Chrome's save-password and leaked-password bubbles block the run on recent Chrome | Prefs and switches that turn them off (`SeleniumSingleton.getChromeCapabilities`) |
| 2 | The record count read from the edit-link column's filter cell, a column the skin does not build (`editGrid: false`) | The count is computed as `OBViewGrid.updateRowCountDisplay` computes it (`OBGrid.getRowCount`) |
| 3 | Open, edit, save and cancel through the edit-link column's buttons, and edit-mode checks through their visibility | When the grid has no edit-link column, the same core calls the buttons make (`editRecord`, `startEditing`, `endEditing`, `cancelEditing`) and `getEditRow()` for the checks (`OBGrid`) |
| 4 | Process buttons read and clicked on the toolbar, where the skin no longer draws them | A button that exists but is not drawn is read from its title and run with `action()`, as the Actions menu runs it (`Button.getText`, `Button.click`) |

Each change keeps the old behaviour when the grid or the button is the stock one, and `SALa` still
passes without the skin.

## Pending

- [ ] `TestProcurementSuite`, `TestMasterDataSuite`, `TestFinancialSuite`: without and with the skin.
- [ ] `SALb` and `SALc`: check whether they pass on Linux with Firefox, as in CI (ask the suite's
      maintainers). They fail the same way without the skin, so they do not block the skin.
- [ ] The Business Partner selector once failed to click its first row with the skin
      (*element not interactable*) and passed on the next run. Watch for it.
- [ ] GUI suites (Grid, Form, StandardView, MainTabSet, NavigationBar): differences are expected
      where the skin changes the screen on purpose; classify each one.
- [ ] A parity check of what the user can reach: toolbar buttons, Actions entries and menu entries,
      with and without the skin.
- [ ] Pipeline: a separate nightly or on-demand job with the skin on, rather than doubling the
      current 40-60 minute run.
- [ ] Pull request of the suite changes to `etendo_selenium_tests`, reviewed by its maintainers.
