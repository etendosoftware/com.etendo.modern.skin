# Selenium regression: Classic with and without the skin

ETP-6564. The goal is a guarantee that whatever works in Etendo Classic keeps working with
`com.etendo.modern.skin` on, using the existing Classic Selenium suite instead of writing a new one.

Status: smoke suites at parity. On Linux with Firefox, as CI runs them, 17 of 17 with the skin and
without it, after suite changes 8 to 10 (see [Linux with Firefox](#linux-with-firefox)). On macOS with
Chrome, at parity with the skin on, off and not installed (see
[Whole suites, as CI runs them](#whole-suites-as-ci-runs-them)). Last update: 2026-12-29.

## Approach

Same build, same data, two runs of each test: **Modern Skin Enabled** (`ETMSK_Enabled`) set to `N`
and set to `Y`. A third run, without the module installed, checks that the suite's changes for the
skin keep the stock path where there is no skin at all (2026-12-28).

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
| Guide | Confluence: *Como ejecutar los tests de Selenium en Etendo* (ERP space, page 2987360276); its macOS notes and its link here were added on 2026-12-28 |
| Stack | Java, JUnit 4, Selenium 3.141.59 (2018), Gradle 7 |
| CI | Jenkins nightly `selenium-tests-etendo-core`, Linux, Firefox 102.10 ESR, about 40-60 minutes |
| Smoke suites | `TestSalesSuite`, `TestProcurementSuite`, `TestMasterDataSuite`, `TestFinancialSuite` |

Run one test class at a time while investigating:

```bash
./gradlew test --tests "com.openbravo.test.integration.erp.testsuites.smoke.sales.SALaOrderToInvoiceTest"
```

Results land in `build/test-results/test/*.xml` and `build/reports/tests/test/index.html`.

## Local setup on macOS (what it took)

The Confluence guide was written for Linux. On macOS (Apple silicon) these were needed (steps 1 to 5
are also in the guide since 2026-12-28):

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

Smoke suite `TestProcurementSuite`, same setup.

| Test | Without skin | With skin | Reading |
| --- | --- | --- | --- |
| `PROaOrderToInvoiceTest` | Pass (257 s) | Pass (269 s) | Parity |
| `PRObOrderAndPaymentToInvoiceTest` | Pass (240 s) | Pass (257 s) | Parity |
| `PROcPurchaseInvoiceAddPaymentTest` | Pass (110 s) | Pass (124 s) | Parity |
| `PROdRequisitionToOrderTest` | Pass (75 s) | Pass (77 s) | Parity |
| `PROeOrderToLandedCostTest` | Pass, twice | Fail, twice, at two different points | Open, see Pending |

Smoke suite `TestMasterDataSuite`. Its tests create master data with fixed names (a user, a price
list, payment terms...), so a second run fails on duplicates. Each mode starts from the same data:
the database is reset between runs (see [Re-running](#re-running)).

| Test | Without skin | With skin | Reading |
| --- | --- | --- | --- |
| `ADMaSetupUserAndRoleTest` | Pass (166 s) | Pass, Fail | Unstable with the skin: the *User/Contact* list, see below |
| `ADMbSetupProductTest` | Pass (250 s) | Fail, Pass | Unstable with the skin: the *Warehouse* list, see below |
| `ADMcSetupBusinessPartnerTest` | Fail | Fail | Not the skin: *Could not find Sequence for: EM_Etgo_Identifier* (an Etendo GO column of the local install) |

Smoke suite `TestFinancialSuite`.

| Test | Without skin | With skin | Reading |
| --- | --- | --- | --- |
| `FINaPaymentProposalTest` | Pass | Pass | Parity |
| `FINbInvoiceToPaymentTest` | Pass, Pass | Fail, Pass | Unstable; passes with the skin |
| `FINcFinancialAccountAddTransactionTest` | Pass, Pass | Fail, Pass | Unstable; passes with the skin |
| `FINdFinancialAccountAddPaymentTest` | Fail | Fail | Not the skin: same timeout in both modes |
| `FINeManualReconciliationTest` | Fail, Pass | Pass, Fail (browser session lost) | Unstable in both modes |

Several tests fail now and then in both modes with *element not interactable* or a field that is not
there yet: Chrome 158 with Selenium 3.141 is not the combination CI runs. A test counts as a skin
regression only when it fails with the skin and passes without it **repeatedly**.

### Re-run after all the fixes

Every test that failed with the skin at least once, each mode from a reset database
(2026-12-03, 15:00-16:00).

| Test | Without skin | With skin |
| --- | --- | --- |
| `SALaOrderToInvoiceTest` | Pass | Pass |
| `PROeOrderToLandedCostTest` | Pass | Pass |
| `ADMaSetupUserAndRoleTest` | Pass | Pass |
| `ADMbSetupProductTest` | Pass | Pass |
| `FINbInvoiceToPaymentTest` | Pass | Pass |
| `FINcFinancialAccountAddTransactionTest` | Pass | Pass |
| `FINeManualReconciliationTest` | Pass | Pass |

With the six suite changes and the four skin fixes, no smoke test fails with the skin that passes
without it. What still fails, fails in both modes: `SALb`, `SALc`, `FINd` (the suite or the
environment) and `ADMc` (an Etendo GO sequence missing in the local install).

### Whole suites, as CI runs them

The four smoke suites run whole (`TestSalesSuite` and so on), one suite after the other from a reset
database, with every suite change, Chrome on macOS. One run of each.

| Mode | Date | Time | Result |
| --- | --- | --- | --- |
| Skin on | 2026-12-17 | 30.3 min | Every test that passes without the skin passes with it. `FINb` and `PROb` failed at the Add Payment popup, the same point as `SALb`; alone, `FINb` passed 3 of 3 and `PROb` 2 of 3, as unstable as before |
| Module not installed, before change 7 | 2026-12-28 | 32.3 min | 13 of 17 pass |
| Module not installed, with change 7 | 2026-12-28 | 34.3 min | 14 of 17 pass |

Without the module, no test fails because the skin is missing:

- `ADMc` fails in both runs (the Etendo GO sequence of the local install).
- `FINd` fails in both runs and `SALb` in the first one, at Add Payment: the same failures as with
  the module installed and `ETMSK_Enabled = N`.
- `SALa` (first run: the storage bin left empty in the classic *Create from Shipment* popup) and
  `PROe` (second run: browser session lost) passed when run again alone, 2 of 2 and 1 of 1.

Change 7 costs nothing measurable: the two minutes between the runs are `ADMa`, whose idle waits took
149 s more in the second run (a busy instance; change 7 does not touch the waits). In the 11 other
tests that pass in both runs, 1353.8 s and 1343.9 s.

The instance without the module was a copy of the database (`createdb -T etendo_26
etendo_26_noskin`) with the module removed as Module Management removes it: both module folders
moved out of `modules/`, `AD_MODULE.STATUS = 'U'` for both modules, then `./gradlew update.database
smartbuild`. Delete the module's compiled classes in `build/classes/com/etendo/modern` and
`WebContent/web/com.etendo.modern.skin` by hand: the build leaves them, and Weld still finds
`SkinComponentProvider` and loads the skin. Check in the browser that `OB.ETSkin` is undefined and the
login page is Classic's.

### Linux with Firefox

The four smoke suites whole, as CI runs them: Linux, Firefox 102.10 ESR, geckodriver 0.35 (the
repository's), one pass per mode (2026-12-28, run and reported by a suite maintainer). Core `main`
26.3.3 (`6508dd89`), skin `b1a3d51` and suite `abda9ed`, both on `feature/ETP-6564`: before ETP-6931
and before suite change 7. A freshly installed database for each mode; both modes ran at the same time
on the same machine, each with its own database, Tomcat and virtual display, so times can differ from
Jenkins.

| | Without skin | With skin |
| --- | --- | --- |
| Tests passed | 17 of 17 | 15 of 17 |
| Time | 19.9 min | Not comparable: the two failing tests stop early |

| Test | Without skin | With skin | Reading |
| --- | --- | --- | --- |
| `PROaOrderToInvoiceTest` | Pass (also when repeated) | Fail, every run (8 of 8) | **The skin's wider table, then Firefox.** `ElementClickInterceptedException` at `goodsreceipt.CreateLinesFromPopUp.createLinesFrom:158`: *`buttonAttributeSetInstance` is not clickable at point (889,185) because another element `<html class=" etskin-on">` obscures it*. See below |
| `SALcGenerateInvoiceTest` | Pass (139 s, one run) | Pass 7 of 8, failed once at the date field | **The suite.** `ElementNotInteractableException` (*not reachable by keyboard*) at the Sales Order *Order Date*, and slower: 242-247 s when it passes. See below |
| `SALbAddSalesInvoicePaymentTest`, `FINdFinancialAccountAddPaymentTest` | Pass | Pass | Their failures on macOS are macOS/Chrome's |
| `ADMcSetupBusinessPartnerTest` | Pass | Pass | No Etendo GO in this install, so no missing sequence |
| `PRObOrderAndPaymentToInvoiceTest` | Pass | Pass | One pass per mode |

**Why `PROa` fails.** The classic *Create Lines From* popup of Goods Receipt is 900 px wide in the
suite's 1600×900 window. Its result table is wider in both modes: 909 px without the skin, so the
*Attribute* button (886-906 px) still shows at the right edge; 1028 px with the skin, so the button
(1006-1026 px) is behind the horizontal scroll. The skin's cells are wider by its 8 px side padding
(Core's is 2 px) and its larger header font; the inputs are the same width. No padding or font size
that keeps the skin's look makes the table fit: Core's fixed inputs (110 + 110 + 286 px, plus
*Attribute*) already take about 650 px, and even 2 px padding with a 12 px font leaves 929 px.

So the click needs a scroll. Chrome scrolls the popup's pane and clicks the button. geckodriver
computes the same point (889,185 after scrolling, as Chrome's centre 888,185), but Firefox finds the
page's `<html>` there instead of the button. Why Firefox hit-tests that point differently was not
found: Firefox cannot be launched on this macOS, and the classic stylesheet has no `pointer-events`,
clipping or transform that would explain it. It only happens when the driver has to scroll the pane:
without the skin no scroll is needed, so it never shows. A user can scroll and click as in Classic.
Suite change 8 scrolls the button into view with JavaScript before clicking, as the suite already does
in `TextItem` and `CreateShipmentsFromOrdersWindow`. Checked on macOS with Chrome, skin on and off;
Firefox on this macOS cannot be launched, so the Linux re-run confirms it.

**Why `SALc` fails now and then, and is slower with the skin.** Both are the suite's, and both
reproduce on macOS with Chrome.

- *The date field.* Choosing *Transaction Document* starts a callout that holds the form; the suite
  types the *Order Date* 40 ms later. The field is enabled for SmartClient, but the browser refuses
  keys until the callout ends. `OBForm.fill` retried only on a `JavascriptException`, so the first
  refusal failed the test. It failed this way on macOS in both modes on 2026-12-03 as well. Suite
  change 9.
- *The time.* To build some log lines, the suite reads the field's text with a 10 second wait for its
  element. A field that is not drawn, like the ones the skin's Fields menu hides on Sales Order
  (*Order Reference*...), cost 10 seconds per line: 15 waits in one `SALc` run with the skin, about
  the 100 seconds it takes longer on Linux. Suite change 10.

With both changes `SALc` passes on macOS with the skin on (543 s) and off (523 s), with no wait timing
out (15 before). The six 10-15 s and six 64 s pauses left appear in both modes: they are this macOS's,
since `SALc` takes 139 s on Linux.

Neither failure points at the suite's new waits: each test was repeated alone with the skin, 3 times
with the new waits and 3 times with `-Dsleep.fixed=true`. The *Process Request* suite bugs (below)
were not touched.

**Re-run after suite changes 8 to 10** (2026-12-29, same Linux setup, suite `bb63260`, reported by
the suite maintainer): **17 of 17 without the skin and 17 of 17 with it.** `PROa` and `SALc` were then
run 6 times each with the skin and passed every time. "Without the skin" here is the module installed
with `ETMSK_Enabled = N`; the run without the module installed is the macOS one above. The skin
version of this re-run was not stated.

Turning the skin off by SQL (`run.sh`) works only while the module is in development: a trigger
rejects the change of `ETMSK_Enabled` otherwise. The maintainer set the module in development in both
installs.

## Re-running

Two scripts used for these runs, in `verify/selenium/` (local paths: the suite in
`~/Dev/Work/etendo_selenium_tests`, Tomcat 8.5 in `~/Downloads`, database `etendo_26`; adjust them).
The raw results of 2026-12-03 are in `verify/selenium/results-2026-12-03.tsv`.

- `run.sh <N|Y> <package> <TestClass>...` sets `ETMSK_Enabled`, runs each class alone, closes the
  browsers the suite leaves open, and appends one line per test to `results.tsv`.
- `reset.sh mark [timestamp]` records a point in time; `reset.sh` deletes every row created after it,
  in every table, with business triggers disabled and foreign keys on (several passes), stopping
  Tomcat meanwhile. The skin preferences are older than any mark and stay. Take a `pg_dump` before
  the first reset.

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
| 5 | List items found by walking the drawn rows of an open list, one index at a time with a fixed wait; a list draws only the rows it can show and the skin's rows are taller, so `ADMa`, `ADMb` and once `SALa` failed now and then | The index is found in the list's data (`getCellValue`, as drawn), then that row is scrolled into view and clicked; the old walk stays as a fallback (`ListItem.selectItem(String)`) |
| 6 | The text of a process button as the stock strip draws it: **upper case**, by the toolbar stylesheet | Change 4 returns the title in upper case too. Without it the suite pressed *Unschedule* and *Reschedule* on *Process Request* with the skin, which it never does in Classic (see below), started background processes and slowed every test after it |
| 7 | Changes 3 and 4 ask the browser before each row action and each button read whether the grid has the edit-link column or the button is out of the toolbar: one more `executeScript` each, also without the skin | `SeleniumSingleton.isModernSkinOff()` asks once per login whether `OB.ETSkin` exists (only once `OB.MainView` does) and keeps the answer; with the skin off, `OBGrid.hasEditLinkColumn` and `Button.isOutOfLayout` return the stock answer without a browser call. It logs `Etendo Modern Skin is on/off in this session` once per login |
| 8 | Clicking the *Attribute* button of the Goods Receipt *Create Lines From* popup where it is: behind the popup's horizontal scroll with the skin, which Firefox reports as obscured by `<html>` | The button is scrolled into view (`scrollIntoView`, centred) before the click (`goodsreceipt.CreateLinesFromPopUp.createLinesFrom`, `954fe73`) |
| 9 | Typing into a field while a callout started by the previous field still holds the form (`SALc`, *Order Date* after *Transaction Document*): Chrome says *element not interactable*, Firefox *not reachable by keyboard* | `OBForm.fill` retries the value for 6 s on any `WebDriverException`, not only a `JavascriptException`; the field is cleared before each try (`3b71194`) |
| 10 | Log lines that read the field's text waited up to 10 s for an element that is not drawn: fields the skin's Fields menu hides, collapsed sections | The text for a log line is read once, without waiting (`Canvas.getTextForLog`); `getText()` is unchanged (`bb63260`) |

Each change keeps the old behaviour when the grid, list or button is the stock one; every test that
passes without the skin still does.

Found on the way, not fixed: `ProcessRequestTab.unscheduleProcess()` and `rescheduleProcess()`
compare the button text with `"Unschedule Process"` / `"Reschedule Process"`, but WebDriver reads
the stock button in upper case, so in Classic they never press the button and the
`assert...Succeeded` that follows never runs. That assertion is wrong as well:
`ProcessRequest.assertProcessRescheduleSucceeded` checks the *Unschedule* popup
(`ProcessRequest.java:128`).

## Pending

- [x] `TestProcurementSuite`: without and with the skin.
- [x] `TestMasterDataSuite`, `TestFinancialSuite`: without and with the skin.
- [x] Lists that failed now and then only with the skin: suite change 5.
- [x] `PROeOrderToLandedCostTest` and the slow logins after it with the skin: suite change 6.
- [x] Re-run every test that failed with the skin, from a reset database.
- [x] Run the four smoke suites whole, as CI does (`TestSalesSuite` and so on): with the skin
      (2026-12-17) and without the module (2026-12-28).
- [x] Without the module installed: the suite keeps the stock path and skips the skin's checks
      (suite change 7).
- [x] `SALb`, `SALc`, `FINd`: check on Linux with Firefox, as in CI. `SALb` and `FINd` pass in both
      modes; `SALc` passes without the skin and 7 of 8 with it (2026-12-28).
- [x] `PROa` with the skin on Linux with Firefox: suite change 8 (`954fe73`). Passed 6 of 6 on Linux
      (2026-12-29).
- [x] `SALc` with the skin on Linux: suite changes 9 and 10 (`3b71194`, `bb63260`). Passed 6 of 6 on
      Linux (2026-12-29).
- [x] Re-run on Linux with Firefox with suite changes 7 to 10: 17 of 17 in both modes (2026-12-29).
- [ ] GUI suites (Grid, Form, StandardView, MainTabSet, NavigationBar): differences are expected
      where the skin changes the screen on purpose; classify each one. Not part of ETP-6564.
- [ ] A parity check of what the user can reach: toolbar buttons, Actions entries and menu entries,
      with and without the skin. Not part of ETP-6564.
- [x] Pipeline: proposal in ETP-6564 (2026-12-28). The nightly stays without the module; a separate
      weekly and on-demand job runs the smoke suites with the skin, read against the nightly of the
      same core commit; the two swap when the skin becomes the default. It needs the suite's pull
      request merged and ETP-5732 solved or set apart first.
- [x] Pull request of the suite changes to `etendo_selenium_tests` (#22), approved by its maintainers
      (2026-12-28 on `abda9ed`; 2026-12-29 on `bb63260`, with suite changes 7 to 10).
