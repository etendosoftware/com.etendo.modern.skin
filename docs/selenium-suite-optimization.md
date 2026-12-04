# Selenium suite: making it faster without new infrastructure

A brief for whoever picks this up (ETP-6564 follow-up). Same Selenium 3.141, same browsers, same
Jenkins job: only the suite's own code changes. Repository and setup: see
[selenium-regression.md](selenium-regression.md).

## Is it possible?

Yes. About half of the time the suite runs is spent in fixed `Thread.sleep` calls, which wait the
same however fast the application answers.

Measured on 2026-12-04, `SALdCloseSalesOrderTest`, local instance, Chrome:

| | |
| --- | --- |
| Test time | 105.6 s |
| Time in `Sleep.trySleep` | 50.6 s (48 %) in 68 calls |
| Calls by length | 29 x 1000 ms (the default `trySleep()`), 28 x 500 ms, 6 x 900 ms (`ListItem.makeRowVisible`), 1 x 1750, 1 x 400 |

In the code: 906 `Sleep.trySleep` calls, 548 of them the default 1 s, and 112 of 10 s or more
(44 x 15 s, 22 x 10 s, 12 x 20 s...). CI takes 40-60 minutes for the four smoke suites.

Estimate, to be confirmed by measuring: if most fixed sleeps return as soon as the application is
idle, a test loses 30-40 % of its time, and the smoke run goes from 40-60 to roughly 25-40 minutes.
The long sleeps (10-20 s) decide how much more.

## Progress

Step 1 is done, with two call sites that needed their own condition (2026-12-04, suite commits
`8b351f1`, `3102f74` on `feature/ETP-6564`). Steps 2 to 4 are still to do.

- `Sleep.trySleep` waits of 201 to 2000 ms now poll every 100 ms and return after two idle polls
  in a row: the document loaded and `isc.RPCManager.requestsArePending()` false. Each wait still
  lasts at least 200 ms and never longer than asked. A grid fetch is a request too, so grids need
  no check of their own. `-Dsleep.fixed=true` brings the fixed sleeps back, to compare or to roll
  back.
- Two sleeps were hiding a redraw, not a request, and failed 2 runs out of 3: the 1 s before
  clicking a list row (`ListItem.selectItem`, `SALa`) and the popup scroll in Add Payment
  (`AddPaymentProcess.scrollToBottom`, `PROc`). Both now retry until the browser accepts the click
  or scroll (2 s and 3 s at most), and pass 3 out of 3.

Measured with `verify/selenium/bench.sh`, raw rows in `verify/selenium/bench.tsv`. The four smoke
suites, run as CI does, local, Chrome 158:

| | Fixed sleeps | Idle-aware sleeps |
| --- | --- | --- |
| Without the skin, test time | 39.1 min (1 run) | 29.1 min, mean of 3 (-26 %), before the two fixes |
| Time asleep per test | | about half, or less |
| With the skin | Times from 2026-12-03 | 16-33 % less per passing test (1 run) |

Every test that passes with fixed sleeps passes with idle-aware sleeps, with and without the skin.
What fails, fails in both: `SALb`, `SALc`, `FINd`, `ADMc` (see
[selenium-regression.md](selenium-regression.md)); `PROb` is unstable in both.

Open: Chrome lost its session (*invalid session id*, chromedriver "Unable to receive message from
renderer") 4 times in 4 full runs with idle-aware sleeps, mostly in MasterData. `TestMasterDataSuite`
alone, 3 runs with fixed and 3 with idle-aware sleeps, never lost it, so the cause is not shown to
be the polling. Watch for it in CI; if it is, poll every 250 ms instead of 100 ms.

Still to do:

- Steps 2 to 4 below, measured the same way: run whole suites only to find failures, then re-run
  the failing classes alone (`run.sh`) to check a fix.
- Linux with Firefox 102 ESR before the Jenkins job.

## How

In order of payoff. Each step is independent, small, and measured before the next.

### 1. Make the default sleep return early (one place, most of the gain)

`Sleep.trySleep()` and `trySleep(ms)` for short waits (up to about 2 s) are "wait until the screen has
settled". Replace the bare `Thread.sleep` with a poll, every 100 ms, that returns when the application
is idle, never waiting longer than the original time:

- no SmartClient request in flight: `isc.RPCManager.requestsArePending()` is false;
- no grid fetching: `isFetchingData()`, which the suite already asks in `Grid.waitUntilLoaded`;
- the document and any classic popup frame are `readyState == 'complete'`.

Keep a short floor (100-200 ms) so a redraw that follows the request still lands. This changes one
method and touches 548 + call sites at once; the call sites stay as they are.

Risk: a sleep that was waiting for something other than a request (an animation, a timer, a callout
that has not started yet) now returns too early. That is what the measurement in "Method" catches.

### 2. Replace the long sleeps with the condition they wait for

The 10-20 s sleeps wait for something specific: a background process (`Costing Background process`,
`Acct Server Process`), a report, a classic popup. Each becomes a poll on that condition with the old
time as its timeout, for example the process request row reaching its status, or the popup frame
existing. Worth doing one by one, starting with the ones the smoke suites reach (grep the stack of a
smoke run for `trySleep(1[05]000)` / `trySleep(20000)`).

### 3. Lists: wait for the row, not 900 ms per row

`ListItem.makeRowVisible` sleeps 900 ms before every scroll. Since `ListItem.selectItem(String)` finds
the index in the list data (ETP-6564), the remaining cost is one 900 ms per pick; replace it with a
poll until `isc.AutoTest.getElement(<row locator>)` exists.

### 4. Implicit wait

`SeleniumSingleton` sets a 5 s implicit wait. Every lookup of an element that is not there (an
`isPresent` check, an optional popup, the fallback paths) costs the full 5 s before it fails. With the
explicit and fluent waits the suite already has, an implicit wait of 0-1 s is usually enough. Measure
how often lookups fail first (log the `NoSuchElementException`s in `RemoteWebDriverChrome` /
`RemoteWebDriverFirefox`).

### 5. Leave for later

- **Running suites in parallel.** The smoke tests share data (Customer A, Spain warehouse, the
  process requests) and some cannot run twice (MasterData), so parallel runs on one instance would
  collide. Not without isolating their data first.
- **Selenium or browser upgrades.** Out of scope by definition.

## Method

1. **Baseline.** Run each smoke suite three times, as CI does (`TestSalesSuite` and so on), with
   Sleep tracing on, and keep per test: time, pass or fail, sleep time. Tracing needs no code change:
   pass a log4j configuration that sets `com.openbravo.test.integration.selenium.Sleep` to `trace`
   (`-Dlog4j.configurationFile=...` through `JAVA_TOOL_OPTIONS`) and sum the
   `Sleep for <n> milliseconds` lines of each test's output.
2. **One step at a time**, then the same three runs. Keep a step only if every test that passed still
   passes in all three runs. Flakiness that appears is a sleep that was hiding a race: give that call
   site its own condition instead of keeping the blanket sleep.
3. **Both modes and CI.** Re-check without and with the skin (`ETMSK_Enabled`), and on Linux with
   Firefox 102 ESR before it goes to the Jenkins job.

`verify/selenium/run.sh` and `reset.sh` (ETP-6564) run single classes and reset the data between
runs; MasterData needs the reset to run twice.

## Known suite bugs to keep in mind

Not fixed and not reported yet; to raise with the suite's maintainers:

- `ProcessRequestTab.unscheduleProcess()` / `rescheduleProcess()` compare the button text with
  `"Unschedule Process"` / `"Reschedule Process"`, but WebDriver reads the stock button in upper case,
  so they never press it in Classic. Fixing the comparison makes the suite start background processes
  it has never started in CI, which changes run time and data: decide it together with this work.
- `ProcessRequest.assertProcessRescheduleSucceeded` checks the *Unschedule* popup
  (`ProcessRequest.java:128`).
