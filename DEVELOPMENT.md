# Developing the Modern Skin Shell

How to set up a local environment and contribute to `com.etendo.modern.skin`. What the module
does and how it is built is in the [README](README.md); this file only covers the workflow.

The current backlog is the Jira epic **ETP-5915 - Modern Skin: production readiness**.

## Prerequisites

- A local **Etendo Classic 26.x** installation (core as JAR or in source format), with PostgreSQL
  and Tomcat, that you can `update.database` and `smartbuild`. The module was last proven on
  Etendo Classic 26.2.10.
- Node.js 18+ only if you run the benchmark or the verification scripts.
- Optional: `com.etendoerp.skin.modern` (see [Preferences](#preferences)).

## Install the module in your environment

```bash
cd <etendo-root>/modules
git clone git@github.com:etendosoftware/com.etendo.modern.skin.git
cd ..
./gradlew update.database
./gradlew smartbuild          # the module has Java classes, so it needs compiling
# restart Tomcat
```

Log in and the skin is on: with no preference set it reads as `ETMSK_Enabled = Y`, the
new UI look and the side navigation.

To work on the module's dictionary rows (messages, preferences, see ETP-5920), mark it
**In Development** in *General Setup > Application > Module Management* before running
`./gradlew export.database`.

## Edit, build, check

The skin is static web resources (`web/com.etendo.modern.skin/css`, `js`, `fonts`) plus three
Java classes that register them.

1. Edit the files under `web/com.etendo.modern.skin/` (or `src/` for the Java providers).
2. `./gradlew smartbuild` copies the web resources into `WebContent` and deploys them. Restart
   Tomcat when a Java class changed.
3. Hard-reload the browser (the kernel serves the CSS and JS bundle with cache headers).
4. Check the browser console: the JS is concatenated into **one global bundle and minified with
   JSMin**. A syntax error, or an ES2015+ construct, takes the whole application down, not just
   the skin.

Rules that keep the skin from breaking Classic (details in the README, *Conventions the
stylesheet follows*):

- Every application rule is scoped under `.etskin-on`. Nothing is styled until `etendo-skin.js`
  decides the skin is on. The boot screen and the login page are the only exceptions.
- **ES5 only** in `web/**/*.js`: `var`, `function`, no arrow functions, no `let`/`const`, no
  template literals, no trailing commas in calls.
- Match SmartClient class families with attribute selectors (`[class^="OBGridCell"]`), but list
  toolbar icons explicitly: an unknown icon must keep its stock PNG.
- No parentheses inside `url()`: the CSS pipeline stops at the first `)`.
- No change to Etendo Core. If something can only be reached by editing core, raise it in the
  task first.

## Preferences

The module defines its three preferences, `ETMSK_Enabled`, `ETMSK_Theme` and `ETMSK_Navigation`
(ETP-5920): their *Property Configuration* entries and system-level seeds are in
`src-db/database/sourcedata`. To try a customer palette or the top bar, add a preference in *General Setup >
Application > Preference*, for example `ETMSK_Theme = {"ink":"#0f766e"}` or
`ETMSK_Navigation = topbar` for your user, and log in again. Why they are not called `ETSKIN_*`,
and how values from `com.etendoerp.skin.modern` are carried over, is in the README, *Shared
configuration*.

- The words the scripts show are `ETMSK_L_*` messages in this module, English only. Add a new one in
  *Application Dictionary > Messages* (module `ETMSK`, In Development) and read it with the
  script's `skinLabel(name, fallback)` (or `text(name)` in `etendo-skin-form.js`), always with an
  English fallback. Prefer a core label when core already has the word: it comes translated.
  Translations go in a translation module (`com.etendo.modern.skin.es_es`), not here: Etendo only
  imports translations from modules marked as translation modules.
- **Do not install `com.etendoerp.skin.modern` next to this module.** It ships its own copy of the
  stylesheet and the navigation scripts, so with both on the two paint over each other.
- Testing the migration script: it only runs on install or on an update from a version before
  1.1.0, and only once it is compiled. Set the module's version back to `1.0.0` in `AD_MODULE`,
  then `./gradlew compile.modulescript -Dmodule=com.etendo.modern.skin` and
  `./gradlew update.database -Dforce=true`.

Test every visual change at least with the skin **on** and with `ETMSK_Enabled = N`: off must
give the stock look back with nothing left behind.

## Checking a core upgrade

The skin relies on names inside Core and SmartClient that Core does not promise to keep, so a core
upgrade is the likeliest way for it to break without an error. Run this on every core release, and
before telling a customer they can upgrade with the skin on (ETP-5935).

1. **Read what changed in Core's UI.** In the `etendo_core` clone, between the release the skin was
   last checked on and the new one:

   ```bash
   git diff --stat <old> <new> -- 'modules_core/*/web/**/*.js' \
     'src/org/openbravo/erpCommon/security/Login.*' \
     'src/org/openbravo/erpCommon/security/SignInProvider.java' \
     'modules_core/org.openbravo.client.kernel/src' 'modules_core/*/src/**/*.ftl'
   ```

   For every changed function, class or element id, search [docs/core-contract.md](docs/core-contract.md).
   A match is a hook to look at before anything else; its last column says what breaks.
2. **Upgrade the local instance** the usual way, then `./gradlew update.database smartbuild` and
   restart Tomcat. `update.database` puts the system-level `ETMSK_*` preferences back to their seeds.
3. **Run the checks:**
   - `node verify/check-source.mjs`: the gates, including that every hook is in the contract.
   - `node verify/smoke.mjs --channel chrome`: login, side panel, a window, a save and the seams
     a core upgrade is most likely to move (see [verify/README.md](verify/README.md)). Every check
     must hold.
   - Optionally, the Selenium smoke suites with and without the skin
     ([docs/selenium-regression.md](docs/selenium-regression.md)), when the upgrade touched grids,
     forms or the toolbar.
4. **Look at it** with the skin on and with `ETMSK_Enabled = N`: workspace and boot screen, side
   panel and top bar, a grid, a form with sections, the toolbar and its Actions menu, a pick and
   execute popup, a classic report, the login page.
5. **Record the result** on the core release's task: the two versions, the changed hooks if any,
   the checks. A breakage is a Bug under the skin's epic.

Last checked: Core 26.2.10 to 26.3.2 (`develop` of 2026-12-03), on 2026-12-22. Three UI files
changed (`ob-standard-view.js`, `ob-toolbar.js`, the Add Payment grid), none of them in a hooked
function; smoke 14/14.

## Performance

The benchmark lives in `com.etendorx.workspace-ui`, `playwright-tests/perf/`:

```bash
FLAVOR=classic BASE_URL=http://localhost:8080/etendo node perf/bench.mjs
```

Compare runs with `perf/compare.mjs`. The October 2026 baselines and the current cost of the skin
(about +23% CPU on navigation with a 4x slowed CPU) are in ETP-5923.

## Branches, commits and pull requests

The repository follows the Etendo Git Police rules, checked on every pull request.

| What | Pattern | Example |
| --- | --- | --- |
| Task branch | `feature/ETP-XXXX` | `feature/ETP-5917` |
| Commit | `Feature ETP-XXXX: <imperative description>`, first line 80 chars max | `Feature ETP-5917: Style the pick and execute grid` |
| Epic branch | `epic/ETP-5915` | |
| PR title | same prefix as the branch | `Feature ETP-5917: Style process popups` |

- Branch from `develop`, open the PR against `develop` (or against `epic/ETP-5915` when the epic
  branch is in use). `main` only receives releases.
- Every PR runs **Git Police** (branch name, destination and commit format; required to merge) and
  the **Auto Reviewer** bot. Address or mark as `/false-positive` its blocking comments.
- Every PR also runs the **Source Gate** (`.github/workflows/source-gate.yml`): the scripts are ES5
  (`es-check`), still parse after the kernel's own JSMin, no stylesheet has a `(` inside `url()`, and
  every rule of `etendo-skin.css` is under `.etskin-on` (or `:root`, `@font-face`, `#OBLoadingDiv`),
  and every Core or SmartClient function the scripts wrap is named in
  [docs/core-contract.md](docs/core-contract.md) (G4: a new hook needs its row there).
  Run it locally before pushing, from the module folder inside an Etendo checkout (it compiles core's
  `JSMin.java` with `javac`):

  ```bash
  npx es-check@9.8.1 es5 'web/**/*.js'
  node verify/check-source.mjs
  ```
- The browser checks (the design findings F1-F13 measured on a running instance, and the side
  navigation) are in [verify/README.md](verify/README.md).
- Before a release, and after upgrading Core, run the smoke test against a test instance with the
  skin deployed (it edits one field of a Sales Order and restores it):

  ```bash
  node verify/smoke.mjs --playwright <path to playwright> --channel chrome
  ```
- Fill in the PR template: before/after screenshots, the `ETMSK_Theme` value and the navigation mode used.
