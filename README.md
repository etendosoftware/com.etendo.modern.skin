# Etendo Modern Skin - shell

The visual shell of Etendo Classic (OB3 / SmartClient), and nothing else: the theme runtime and its
tokens, the side navigation, the top bar, the toolbar, forms, grids, the stylesheet they share, the
fonts, and the login page. It restyles the stock UI without replacing the stock skin and without
editing core. The palette is chosen by configuration, not by editing CSS.

The visual reference is the new Etendo UI (WorkspaceUI, `workspace-ui` on `main`), chosen for
ETP-6245. Etendo GO was the earlier reference, and several measurements below still come from it;
where they do, the text says so.

> **Users and consultants:** installation, the preferences, a customer palette and the Fields /
> Columns menu are documented in the wiki:
> [Etendo Modern Skin](https://docs.etendo.software/user-guide/etendo-classic/optional-features/supported-modules/etendo-modern-skin/).
> This README is for developers. The module is in use on Etendo Classic 26.2.10.

> **Contributing:** see [DEVELOPMENT.md](DEVELOPMENT.md) for the local setup, the edit/build loop and
> the Git conventions. The backlog is the Jira epic ETP-5915.

## What is in it, and what is not

Extracted from `com.etendoerp.skin.modern` at commit `3efdd3a51ed827b38af3af97e993eaae34ed4b42`.
The shell came across; four application screens did not, and belong to modules of their own: a
workspace dashboard, a point of sale, a sales order board and a Copilot dock. Their scripts, their
stylesheet sections, their views and their menu entries are not here, and nothing here loads them.

The stylesheet was cut by what its rules select and who produces it, not by where they sat. Every
`etskin-` class left in `etendo-skin.css` is one a script of this module emits. Copilot's chip
in the top bar left with Copilot: the tray is shell, but the `copilot` role is the one an application
passes to it.

The applications build on what this module publishes, so a module that carries one of them should
depend on this one:

| Contract | What it is |
| --- | --- |
| `OB.ETSkin` | Published by `etendo-skin.js` when the skin is on. Every application script, here or in an application, stands down without it (the login script runs before there is an `OB`). |
| `OB.ETSkin.tokens` | The resolved palette. |
| `OB.ETSkin.statusBadge(value, label)` | The document status badge: each status value maps to one of five tones (`STATUS_TONES` in `etendo-skin.js`), drawn as the new UI's filled tag - grey, accent, green, yellow, red. Which status takes which tone copies the new UI's `statusConfig`. The new UI itself colours the badge from `AD_REF_LIST.EM_ETMETA_COLOR` (`com.etendoerp.metadata`), which only its template fills, for five values; reading that column here instead is an open decision. The grid uses it, and so does any screen that shows a status. |
| `OB.ETSkin.topBar` | `{ tray, chip, first, refreshTitle, fit }` - `refreshTitle()` re-reads the title beside the brand; `fit()` resizes the bar's members to the room it has; `chip(wrapper, role, active)` dresses a navigation bar button as one of the tray's icon chips, marked `etskin-tray-chip` so it keeps the round shape without the shell naming its role. A module that passes a role ships the icon for it. |
| `OB.ETSkin.countText(grid)` | The grid's record count as words ("128 records", "more than 100 records"), or `''`. Published by `etendo-skin-grid.js`; the top bar shows it beside the title. |
| `OB.ETSkin.labels`, `OB.ETSkin.navIcons`, `OB.ETSkin.trayCreateNew` | Optional overrides. Nothing here defines them; every read falls back to a default. |
| The `--sk-*` tokens and the `.etskin-on` gate | The whole palette as CSS custom properties, and the class that switches the skin on. |

## How it is put together

| Piece | What it does |
| --- | --- |
| `src/com/etendo/modern/skin/SkinComponentProvider.java` | Registers the stylesheet and the six shell scripts with the kernel resource pipeline, in that order. |
| `web/com.etendo.modern.skin/css/etendo-skin.css` | The whole application skin, authored against CSS custom properties. |
| `web/com.etendo.modern.skin/js/etendo-skin.js` | Resolves the palette per session and writes the custom properties onto `<html>`. Also overrides the SmartClient sizes that live in JS rather than CSS, and publishes `OB.ETSkin`. |
| `web/com.etendo.modern.skin/js/etendo-skin-nav.js` | Builds the left navigation panel out of `OB.Application.menu`. Stands down unless the script above ran. |
| `web/com.etendo.modern.skin/js/etendo-skin-topbar.js` | Reorders the top bar and sizes its buttons. Same rule. |
| `web/com.etendo.modern.skin/js/etendo-skin-toolbar.js` | Arranges the view toolbar as the new UI's single pill: one run of glyphs in its order, the process buttons in one Actions menu after it, and the view controls (Fields / Columns and the stock view glyphs) on the right. Buttons other modules add spill into an overflow menu once the run is full. Same rule. |
| `web/com.etendo.modern.skin/js/etendo-skin-form.js` | What a form's stylesheet cannot reach: the required marker, the link glyph, the section chevrons, the status bar title and the child panes. Also the standard windows' GO design - the Fields / Columns menu and the light frame; see [The standard windows](#the-standard-windows). Same rule. |
| `web/com.etendo.modern.skin/js/etendo-skin-grid.js` | What a grid's stylesheet cannot reach: the row height, the header alignment, the frozen pane, the status badge, and the reference cells as links to their record (the form's own `OB.Utilities.openDirectView` call). Same rule. |
| `src/com/etendo/modern/skin/LoginSignInProvider.java` | Puts the login stylesheet and script on the login page through the core's `SignInProvider` seam. |
| `web/com.etendo.modern.skin/css/etendo-skin-login.css` | The login page as the new UI's login card, loaded by the provider above. |
| `web/com.etendo.modern.skin/js/etendo-skin-login.js` | What the login card needs beyond CSS: field labels, the password toggle, the subtitle, the version line. Login page only; not in the kernel bundle. |
| `web/com.etendo.modern.skin/images/login/` | The new UI's login wash (re-encoded as JPEG) and the square Etendo mark of the card's top bar. |
| `web/com.etendo.modern.skin/fonts/` | Inter, self hosted. Two woff2 subsets, declared by both stylesheets. |
| `src-db/database/sourcedata/` | The module's identity (its row, the `ETMSK` prefix and its two dependencies), the three preferences (their *Property Configuration* entries and system-level seeds) and the `ETMSK_L_*` messages the scripts show. |
| `src-util/modulescript/.../CopySkinModernPreferences.java` | Copies `com.etendoerp.skin.modern`'s `ETSKIN_*` preferences to the `ETMSK_*` names on install or update from before 1.1.0; see [Shared configuration](#shared-configuration). |

Every rule in the application stylesheet is scoped under `.etskin-on`, a class the script adds to
the root element. Nothing is styled until the script decides the skin is on, so disabling the
preference leaves the stock appearance untouched.

### Why the palette is resolved in the browser

The generated CSS bundle is cached under a key built from the application name and the skin
version only — there is no client, organization, role or user in it (see
`StyleSheetResourceComponent#getAppNameKey`). Baking a palette into the CSS would therefore freeze
the bundle with whatever the *first* requesting user happened to have configured, and serve it to
everyone else. So the CSS ships palette-agnostic, and `etendo-skin.js` reads `OB.Properties` — which
the kernel populates from the preferences applicable to the current session — and sets the
`--sk-*` custom properties at runtime.

## Configuration

Three preferences, all set at system level by the module and overridable per client, organization,
role or user through *General Setup → Application → Preference*.

### `ETMSK_Enabled`

`Y` (default) or `N`. Opt-out, not opt-in. Set it to `N` for a client, role or user to give them
the stock appearance back. Two screens show before there is a user to resolve it against (ETP-6931):
the **login page** follows the system-level value only (`N` for the whole system gives Classic's
login), and the **boot screen** keeps the skin's look whatever the value, because the bundle that
carries it is the same for everyone (see *The boot screen*).

The skin also stands down on its own when `SKINLEG_LegacySkin` is `Y`, because `index.jsp` swaps
the entire bundle in that case.

### `ETMSK_Theme`

A JSON object. Every key is optional. With no value the skin draws the new UI's look, which is the
only look it ships (ETP-6485): there are no other presets. A customer who wants its own colours sets
the keys below, and nothing else changes.

```json
{ "ink": "#0f766e", "topbar": "#ccfbf1", "gridHeader": "#d1fae5", "link": "#0f766e" }
```

**Brand keys** - the ones a customer palette usually changes:

| Key | Default | What it paints |
| --- | --- | --- |
| `ink` | `#2a1757` | The new UI's violet: the New and Save pill, the selected window tab, the focused field's rule and text, the active status badge, drag lines, buttons of processes and popups. Its hover (`inkHover`), its soft tint behind selected rows and focused fields (`inkSoft`) and the text on it (`onInk`) are derived from it unless given. |
| `inkMuted` | `#3f4a7e` | The slate of toolbar glyphs, chips and secondary text. `inkSubtle` and `inkLine`, its lighter steps, are derived unless given. |
| `topbar` | `#cbcffe` | The header band. The window strip under it and the search field are mixed from it. |
| `gridHeader` | `#cbcff1` | The table head. Its rules (`gridHeaderLine`) are derived unless given. |
| `link` | `#004aca` | Foreign key links in the grid and in classic pages. |
| `canvasTint` | `#f5f6fa` | The ground under the windows and the widget cards. |
| `paper`, `tabActive` | `#fcfcfd`, `#fafafb` | The near-white of chips, buttons and the selected tab. |
| `primary`, `accent`, `marker`, `danger` | `#2563eb`, `#1e293b`, `#f5c518`, `#dc2626` | Widget links and focus rings, required markers, the split view's focus bar, errors. |

**Neutral keys** - there for completeness; a palette rarely needs them: `surface`, `canvas`, `text`,
`shade` (the near-black every translucent grey is mixed from), `line`, `lineSoft`, `lineGray`,
`lineStrong`, `fillSoft`, `fillMuted`, `heading`, `tabTitle`, `inkGray`, `placeholder`, the side
navigation's `navSurface`, `navBorder`, `navHighlight`, `navSearch`, `navChip`, and the document
status badges' `statusInk`, `statusNeutral`, `statusDone`, `statusWarn`, `statusBad`. Their defaults
are in the `:root` block of `etendo-skin.css`; `PALETTE_KEYS` in `etendo-skin.js` maps each key to its
custom property.

**Other keys:**

| Key | Values | Notes |
| --- | --- | --- |
| `radius` | any CSS length | Corner radius for fields, buttons and cells. |
| `density` | `compact`, `comfortable`, `spacious` | Row, field and tab bar heights. In the windows, `comfortable` is the new UI's table and form (32px rows, 28px record fields); `compact` and `spacious` move them one 4px step (28/24 and 36/32), pick and execute grids included. Grids and fields outside the windows use 30/28, 36/32 and 42/36. |
| `font` | any CSS font stack | Defaults to Inter, which the module ships, with a system fallback. |
| `preset` | `etendoNext` | Accepted for compatibility; any other name reads as `etendoNext`. |

Colours are hex values. A malformed value leaves the whole theme at its defaults rather than
half-applying. The palette also reaches the classic pages (popups and reports in an iframe):
`etendo-skin-form.js` copies the custom properties into the frame when it dresses it.

Contrast is derived, never configured: `--sk-on-primary`, `--sk-on-accent`, `--sk-on-danger` and
`--sk-on-ink` are computed from the relative luminance of the colour they sit on, so a light colour
flips its label to black without the administrator having to know that. The derived shades are a
starting point: a customer palette is checked on screen when it is set up, and any shade can be
given explicitly.

Every colour a rule paints is one of these tokens. `verify/check-source.mjs` (G5) fails on a
palette colour written into a rule, so a new rule cannot escape a customer palette.

### `ETMSK_Navigation`

`sidebar` (default) or `topbar`.

`sidebar` moves the application menu out of the *Application* dropdown in the navigation bar and
into a permanent panel down the left, the way Etendo's React skin presents it, and hides the
dropdown so the menu is not in two places. `topbar` leaves the stock navigation entirely alone —
the panel is never built and the dropdown is never touched.

Anything else is read as `topbar`, so a typo costs the panel rather than the application.

See [The navigation panel](#the-navigation-panel) for what it does and what it deliberately does
not do.

### Shared configuration

The module defines the three preferences itself: three entries in the core's *Property
Configuration* list and three system-level seeds (`ETMSK_Enabled = Y`, `ETMSK_Theme` empty, which
reads as the `etendoNext` preset, and `ETMSK_Navigation = sidebar`), all owned by `ETMSK`.
Administrators override them per client, organization, role and user; every one of those values is
a row of its own, found by the property name.

**Why `ETMSK_` and not `ETSKIN_`.** `com.etendoerp.skin.modern` defined the same settings as
`ETSKIN_Enabled`, `ETSKIN_Theme` and `ETSKIN_Navigation`. Core does not let a module own a value of
another module's list unless the value starts with one of its own DB prefixes (the
`AD_REF_LIST` trigger raises `@ListValueDBPrefix@`), and `ETSKIN` is `skin.modern`'s prefix, so the
shell cannot own those names. Renaming also leaves the two modules with no shared list value and no
shared seed: `skin.modern`'s `ETSKIN_Enabled = N` no longer switches the shell off.

**Migration.** `CopySkinModernPreferences` (`src-util/modulescript`) runs when the module is
installed or updated from a version before 1.1.0. It copies every client, organization, role and
user `ETSKIN_*` preference to the matching `ETMSK_*` name with the same value and visibility. It
copies rather than renames, so `skin.modern` keeps its own rows while it is installed, and it skips
`skin.modern`'s system-level seeds, rows inherited from a template role, and any visibility that
already has an `ETMSK_*` value. After that the two sets are independent: an `ETSKIN_*` value set
later is not picked up by the shell.

### The login page

The login page is not served by the kernel — `org.openbravo.erpCommon.security.Login` renders
`Login.html` through XmlEngine — so `SkinComponentProvider` cannot reach it. The stylesheet gets
there through the one seam the core offers: `org.openbravo.erpCommon.security.SignInProvider`, a CDI
interface whose implementations `Login` iterates, writing their HTML into the `sign-in` parameter
that `Login.xml` declares and `Login.html` anchors on a `<DIV id="sign-in">`.

`LoginSignInProvider` returns a `<link>` to `etendo-skin-login.css` and a `<script>` for
`etendo-skin-login.js`, built once and the same for every request. The only value in it is the core
version (`OBVersion`, read once per JVM), which the script prints in the footer. The seam is named
for alternative sign-in buttons, which is what it was built for; a stylesheet is not one, and that
is the compromise this takes. The alternative is editing a core template, which a core refresh
silently reverts.

**The design is the new UI's login** (`workspace-ui`, `packages/MainUI/components/Forms/Login`),
measured on the running page: a 400px white card centred on the new UI's pastel wash, a grey top bar
with the square Etendo mark, "Log In" with its subtitle, labelled fields with a user or lock glyph
and a password toggle, a black pill button, an "Or continue with" divider over square bordered
sign-in buttons, and the copyright with the version at the foot. Card, fields and button land on the
same pixels as the reference at 1440×900.

It comes in two layers:

- **The stylesheet** draws everything that the stock markup can carry: the wash, the card, the bar
  (the stock wordmark is hidden and the mark and name are pseudo elements of its `div`), the fields,
  the error box, the button, the sign-in buttons of `com.etendoerp.etendorx` (`SSOLogin`; the
  white PNG glyphs are swapped for the new UI's SVGs by the `provider=` in each link), the footer.
- **The script** adds what a stylesheet cannot: real `<label>` elements (pseudo element text is
  not announced), the glyph boxes, the show password button, the subtitle and the version line; it
  also puts the new UI's words on the heading, the button and the divider. Its rules hang from
  `.etskin-login-ready`, a class it sets on `<html>` last. If it fails or a core id is missing, the
  page keeps the stylesheet's card with the stock heading, placeholders and button text.

The script reads no `OB` global (the page loads none), submits nothing and reads no field value:
`login.js` keeps doing all of that. It follows the expired password flow, where `login.js` hides the
user field and shows the new password field: the hidden field's label goes with it, and the
password label follows the placeholder `login.js` rewrites ("Confirm Password"). The texts are
English, like the rest of `Login.html`: there is no session language yet to translate them into.

**The login theme is global and fixed.** The page runs before authentication, so there is no client,
organization, role or user to resolve `ETMSK_Enabled` or `ETMSK_Theme` against. Only the system-level
`ETMSK_Enabled` is read, on every request as Core reads `ForcedLoginURL`: with `N` the page is
Classic's (ETP-6931). Its tokens are the new UI's own values, under the new UI's
names (`--sk-login-*`), so the two logins agree.

Not carried over from the new UI: the button greyed out until both fields have a value (a browser
autofill does not always fire the events that would enable it again), and the error box below the
card with its seven second countdown (Classic shows the message inside the card until the next try).

**To withdraw it**: delete `LoginSignInProvider.java` and, if they are no longer wanted,
`etendo-skin-login.css`, `etendo-skin-login.js` and `images/login/` with it. The page returns to
stock and nothing else in the module refers to them.

**Validated on a real instance** (ETP-5921, 2026-12-21): Etendo 27.1.0 behind Apache 2.4. Both files
are served with `ETag` and `Last-Modified`, and the page looks as designed in its five states (first
load, wrong password, locked user, expired password, successful login) in Chrome and WebKit at 1920,
1440 and 1120px. The ids the Selenium suite drives (`user`, `password`, `buttonOK`) are kept. Not
covered there: the sign-in buttons of an SSO provider (that instance has none configured) and
Firefox. The integration is approved for production.

## Core changes

**None.** No file of Etendo Core is edited, included or shipped by this module. The application skin
is registered through `ComponentProvider`, and the login page is reached through `SignInProvider`.

What the skin does rely on - every Core and SmartClient function it wraps, the globals it reads, the
DOM it watches and the class names its stylesheet matches, with what breaks if each one changes - is
listed in [docs/core-contract.md](docs/core-contract.md).

## Typography

Inter is bundled rather than pulled from a CDN: an ERP is routinely installed behind a firewall,
and a webfont that fails to load is a skin that silently renders in the platform UI font. Inter 20
is a variable font, so the four weights this skin uses cost one file per subset, not four:
`latin` at 48 kB and `latin-ext` at 85 kB, the second gated behind `unicode-range` so it only
downloads for a page that needs the accented ranges.

Both stylesheets reference the files as `url(./../fonts/...)`. That form is deliberate. The
application stylesheet is served from inside the kernel's concatenated bundle, whose own URL is a
servlet and not this directory, so a relative path would resolve against the servlet; the kernel
rewrites the `./` prefix to the module web directory of the file that contained it
(`StyleSheetResourceComponent`, "repair urls"). The same string is also correct for the login
stylesheet, which is linked straight from its `css` directory.

## Layout notes

SmartClient positions every pane absolutely, with inline `left`/`top`/`width`/`height` it has
already measured. Nothing here can add a margin or a border to a pane without moving something the
framework is counting on, so the sheet-on-a-desk look is built out of things that cost no layout:

- The desk gradient is painted once, on `.OBTabSetMain`, and every pane between it and the content
  is transparent. Painting it per pane instead gives a flat slab of the strong end of the gradient
  wherever a pane happens to start.
- The sheet is not inset. It gets rounded top corners and the canvas shows through around the tab
  strip, which reads the same at a glance.
- The workspace's left column is gone with the side navigation (ETP-6451): its Recent Views and
  Recent Documents are in the panel, and its actions are a row above the widgets; Add Widget and Admin Others open their dialog as a popover over the widgets instead of inside the row. In top bar mode
  the stock column stays, styled as before.
- Both tab strips mark the selected tab the new UI's way, with a 2px underline in the ink, drawn
  as an inset shadow: every tab button carries an inline `width` and `height` SmartClient measured,
  so a border would grow it. The same reason puts the toolbar's pill on a `::before` inset inside
  the toolbar rather than on the toolbar itself.

### The navigation panel

Everything the panel needs is already in the browser. `OB.Application.menu` is the complete menu
tree for the session, emitted by core's `application-menu.js.ftl`, and
`OBApplicationMenuTree#itemClick` is already the code that turns one of its nodes into an open
view. Windows, classic windows, process definitions, reports, forms, external links and recents
each open differently, and that function is where core encodes the differences — so the script
renders the tree and delegates every click to one hidden instance of that class rather than
restating any of it. Nothing here is a server round trip, and nothing here is a copy of core logic
that would drift.

- **One canvas of HTML, not a widget tree.** SmartClient positions every canvas absolutely from
  measurements it takes itself, so this menu's 277 nodes would be 277 widgets to lay out and to
  argue with about styling. One `isc.Canvas` of markup costs a single layout pass, is scrolled by
  the browser, and can actually look like the reference. It is also the only part of this module
  whose class names are ours, so it needs no attribute matching and no specificity games.
- **`redrawOnResize: false` is load-bearing.** The open folders, the scroll position and the search
  text live in the DOM. SmartClient redraws a canvas on every resize by default, which would
  rebuild the markup from `contents` and lose all three.
- **The tab set is re-sized on the way in.** It was built for a `VLayout`, where `width: '100%'`
  meant "as wide as the parent". Inside the new `HLayout` width is the length axis, so `'100%'`
  would push it off the right edge by exactly the width of the panel; SmartClient's `'*'` — take
  what is left — is the intent. Height becomes the breadth axis and does stretch, so it goes to
  `'100%'`.
- **Clicks are handled on `document`, in the capture phase.** SmartClient stops a good deal of what
  happens inside its own canvases, and a listener bound to the canvas handle would not survive a
  redraw. The search input additionally stops `mousedown`, which is what stops SmartClient's event
  handler taking focus off it mid-keystroke.
- **The stale window class is cleared before every delegated click.** A window that is in
  development emits a generated class name of its own and records it in
  `OB.Layout.ViewManager.loadedWindowClassName`, which core never clears again; `fetchViewCallback`
  in `ob-view-manager.js` then lets that name override the view it has just fetched. The visible
  effect is that the first click on any other entry - the one that has to fetch, since the second
  finds the class already defined - opens a tab with the right title and the *last development
  window's grid* inside it. `delegateClick` sets the global back to null on the way in, which is
  strictly more correct: a fetch that really is a development window sets it again from its own
  response.
- **The panel stands down in a popup.** A popup carries its own layout, shows one process or one
  classic form and cannot navigate anywhere, so a 260px menu there is dead weight in a deliberately
  small window. Popups are recognised by all three shapes core opens them in: the `hideMenu=true`
  it appends to classic window, help and popup urls; the `PROCESS` window name
  `OB.Utilities.openProcessPopup` gives the window it opens; and the opener any `window.open` leaves
  behind, which a plain tab does not.
- **Hiding the stock dropdown is the last thing `install` does.** If any earlier step throws, the
  panel is missing but the *Application* menu is still in the navigation bar, so the user still has
  a menu.
- **Core's words first, the dictionary for the rest.** The search box's placeholder and the recents
  heading reuse core labels (`OBUIAPP_CalWidget_Filter`, `OBKMO_RecentViews`); the panel has no
  words of its own.

Filtering is two classes: one on the root, which opens every subtree so a match four levels down is
visible without expanding anything, and one on each group that contains no match, which takes it
out of the flow. Clearing the box drops both and the panel is back to whatever the user had open —
the expanded state is never thrown away.

**The side panel runs the full height**, as the new UI's does: `etendo-skin-nav.js` turns the page's
`[top bar, main view]` into a row of `[panel column, column of [top bar, main view]]`, moving core's
canvases rather than rebuilding them, and heads the panel with a 62px brand row
(`OB.ETSkin.nav.brandSlot`, class `etskinNavBrand`) where `etendo-skin-topbar.js` puts the company
and Etendo logos. Collapsed to the rail, the head narrows with it and the logos are hidden. The open / close toggle ends that head, as in the new UI: right of the logos
while open, alone at the top of the rail while closed (the panel's own head then keeps only its
filter). Opening and closing change the width in one step - animating it made SmartClient lay the
whole window out on every frame - and then slide the content column to its new place with a 180ms
CSS transform. The top bar is refitted on each collapse (`OB.ETSkin.topBar.fit`). With the
navigation in the top bar instead, none of this happens and the logos stay on the bar.

The geometry comes from Etendo GO's side navigation, the earlier reference, measured from its own
markup: 56px
collapsed (260px open, the new UI's width), 32px rows, thin 20px glyphs on the sections only, and every label starting at 52px. The
entries of a section hang from a guide line at 33px — under the section's glyph — and each deeper
level adds 16px, with a line of its own. The colours are the new UI's: a `#f7f7f9` panel with a
`#e1e7ef` edge, a `#e3e4e9` filled search field, and the open entry as a `#d9d8dd` band with 8px
corners from its guide line to 8px short of the edge, where GO used its brand yellow; a section
holding it is filled while closed and keeps a 3px start border while open. They are the
`--sk-nav-*` tokens (the `nav*` keys of `ETMSK_Theme`), kept apart from `--sk-marker`. The recent views
are the new UI's wrap of grey pills, under two discreet group titles that reuse
core labels (`OBKMO_RecentViews` and `UINAVBA_APPLICATION_MENU`). Below them, under `OBKMO_RecentDocuments`,
the records last opened in a form, the list the workspace used to show: a chip opens its record
in the form, as the workspace did, and the list follows Core's `OBUIAPP_RecentDocumentsList`. Only one section is open at a
time, as in GO: opening a section folds the one that was open, while folders inside a section keep
whatever the user left open. GO's collapsed rail opens a flyout on hover; Classic's tree is up to
four levels deep, so a tile keeps expanding the panel onto its section instead.

Collapsed, the panel becomes a 56px rail of the *top level only*. Railing every level would be four
depths of identical glyphs with no titles, which is why the first version of this hid the tree
outright; railing one level is a different thing, because the nine or so sections of an Etendo menu
are few enough to be recognised and the tile for the section containing the open view is marked, so
the rail still answers "where am I". Clicking a tile expands the panel, opens that section and
scrolls it into view; the search box expands the panel and takes focus. The choice is remembered in
`localStorage`, per browser, wrapped in try/catch because a private window throws.

A section shows a glyph of its own, in the rail and in the expanded row alike. **A folder node in
`OB.Application.menu` carries no id**: its keys are exactly `title`, `singleRecord`, `readOnly`,
`editOrDeleteOnly`, `type` and `submenu`, so there is nothing stable to key a drawing on except the
translated title. The title is matched against the words the standard sections are named with, in
English and in Spanish (`SECTION_WORDS`), and a section no word matches - a third-party module's,
say - takes the next unused glyph of a pool, so no two sections share one. Every row below a
section carries the glyph of what it opens, as the new UI does: folder, window, report, process,
form, view or link, from the node's `type`. Each tile carries the full title as its tooltip.

Real artwork drops in without a rework. If `OB.ETSkin.navIcons` exists, the renderer reads
`navIcons[title]` for each top-level node and emits that as an `<img>` in place of the glyph, in
the rail and in the expanded row alike. Populating it needs no core change: this module's own
`ComponentProvider` can register a generated `.js.ftl` resource that reads `AD_MENU` (joined to
`AD_MENU_TRL` for the session's language, which is the same text the menu itself was built from) and
emits `OB.ETSkin.navIcons = {"<title>": "data:image/png;base64,…"}`. Top-level titles are unique
within a menu, so the title is a sound key on the server side too.

Two things it deliberately does not do in this version. It does not scroll the current view into
sight or expand the folders above it on every tab switch: the mark climbs to the nearest folder on
screen instead - the section itself when it is closed - which points at the open view without
fighting a user who just collapsed that folder. And it
matches the open tab to a menu row by title, because a title is all a tab and a menu node reliably
share.

#### The menu as the AD defines it

The panel shows the session's menu tree as the Application Dictionary defines it, with the recent
views above it, as the new UI does. An earlier version regrouped it the way Etendo GO lays its
navigation out - groups and categories mapped by menu id, with their own `ETMSK_L_nav*` messages
and a server component publishing the folders' ids. ETP-6245 removed that along with GO as the
reference; it is in the git history should both lines ever be supported.

### The navigation bar

The reference puts the brand on the left and gathers everything else into a row of quiet icon
buttons on the right. Stock Etendo does the opposite - `OB.TopLayout` is `[left spacer, navbar, middle
spacer, logos]`, so the buttons lead and the logos hug the right edge - and the buttons themselves
are a row of labelled text: `Alerts (1)`, `Help`, `admin`.

Almost all of that is a stylesheet problem. Two things are not, and they are the whole of
`etendo-skin-topbar.js`:

- **Order.** The panes are absolutely positioned, so no amount of CSS reorders them. The members
  are re-ordered to `[logos, spacers, navbar]` - the *same* canvases, moved rather than rebuilt, so
  `OB.TopLayout.CompanyImageLogo` and `OB.TopLayout.OpenbravoLogo` remain the objects core handed
  out and anything holding a reference to them still works. The logo container was built to hug the
  right, so it is flipped to `left`, where it becomes the brand. With the side navigation on, the
  logos leave the bar for the head of the panel instead (see *The side panel runs the full height*).
- **Measurements.** SmartClient writes `width` and `height` inline after measuring, and it measures
  a toolstrip member by what that member *draws*. The profile button is the case in point: it is
  40px wide and still measured 59, because the hidden menu arrow keeps its slot. Each button is
  therefore sized in JS and its wrapper set to `overflow: hidden`, which is what gives the row its
  even 44px pitch.

Everything else - the glyphs, the fills, the hover and selected states - is CSS.

The bar's geometry follows Etendo GO's top bar, measured from its own markup: 62px and no rule
under it. Its colour is the new UI's header band: a pale lavender (`--sk-topbar-surface`,
`#e4e6f9`) that the window strip under it shares, so bar and strip read as one band above the
content. With the side navigation on, the bar starts beside the panel, so its title starts over the
content. The utilities are the new UI's round white chips: a 40px `--sk-surface` disc with a muted
glyph and a neutral tint under the pointer or while their menu is open; the avatar keeps its tinted
disc, and any chip another module hands to `chip()` stays round.

Two pieces are arranged rather than restyled, and neither is a control of the skin's own:

- **The search field is the stock Quick Launch.** Its wrapper leaves the tray for the middle of the
  bar, between two spacers that split what is left evenly, and becomes GO's 44px `--sk-search-fill`
  pill. It is moved, not rebuilt: `OBQuickRun` positions its flyout from the wrapper it is in when it
  opens and marks that wrapper while the flyout is open, so both follow it, and the keyboard shortcut
  is untouched. The placeholder is the launcher's own translated tooltip, written into
  `--sk-search-label` and drawn with `content: var(...)`, which survives SmartClient's redraws.
- **The title is read, not typed.** A canvas after the brand shows the open view on one line as the
  new UI does - 20px semibold - taking the menu's name for the window rather than the tab's label,
  which changes with the selected record. Beside it goes the root grid's record count in 12px while
  the grid shows (from `OB.ETSkin.countText`, refreshed from
  `updateRowCountDisplay`), or a chevron and the record's identifier while the form shows. A tab no
  menu entry opens, such as the workspace, keeps its own label and has neither. It follows the
  selected tab through the same class observer on the tab bar that the side navigation uses, and
  through a root view's `updateTabTitle`, which core calls on every switch between grid and form -
  opening the form on a record already selected leaves the tab's label, and so the observer, quiet.

Widths are fitted in JS on install and on every page resize: the title takes up to 480px, the field
up to 480 and gives way first, down to 180, and the stock spacers of the bar, which are empty, are
narrowed to nothing so that the two around the field can centre it. The room is read from the bar's
parent rather than the bar, because an overflowing bar measures wider than the page.

The labels become icons. `Alerts (1)`, `Help` and the logout image get a masked glyph and lose
their text; `admin` becomes an `AD` monogram over a tinted disc. The glyph is drawn on the wrapper rather than on the label, because a SmartClient button is a
table and the styleName lands on the label cell, its spacer cells *and* the icon slot alike - mask
"the cell" and four overlapping copies of the icon appear, which is exactly what the first attempt
looked like.

Two behaviours are preserved rather than reimplemented. The alert count is not thrown away: core
refreshes it by calling `setTitle` with a translated `Alerts (n)`, so `setTitle` is wrapped to read
the number out, hang a red dot on the button when it is above zero and move the original string to
the tooltip - which says more than the truncated label did and costs no width. And `OBQuickRun`
swaps the wrapper's whole `styleName` when a panel opens, which would drop the marker classes, so
`setStyleName` is wrapped to re-append them.

Anything the skin does not recognise - the debug menu that `com.smf.smartclient.debugtools` adds,
for one - keeps its width and gets the glyph styling as text. That menu is added *after*
`OB.Layout.initialize`, so `OB.NavBar.addMembers` is wrapped too and late arrivals are dressed on
the way in.

Copilot's button (`com.etendoerp.copilot`'s navigation bar component: a `navBarButton` with its
`AI.png` icon) is the one module button the skin recognises. It goes through `chip()` like any
round button, its word moves to the tooltip, and it shows the artwork of Copilot's toolbar button
(`web/images/copilot-toolbar.png`). Without the module there is no such button and nothing to do.

### Button states

Every button of the window toolbar and the top bar follows one state model (ETP-6447), in the new
UI's values (workspace-ui `IconButton` and the toolbar's button styles). The tokens are
`--sk-btn-*` in the last section of `etendo-skin.css`.

| State | Quiet button (every glyph, Fields, Actions, the top bar discs) | Primary button (New, Save) |
| --- | --- | --- |
| Normal | no fill, glyph `#3f4a7e` | fill `#2a1757`, glyph and word `#fcfcfd` |
| Hover | fill `#2a1757`, glyph and word `#fcfcfd` | fill `#1b0f3a`, glyph and word `#fcfcfd` |
| Active (`Down`, `Selected`) | as hover | as hover |
| Disabled | no fill, glyph at 30% of the ink | the normal look at 20% opacity |
| Focus | a 2px `#2a1757` ring outside the button | the same ring |

Each state pairs a light glyph with the dark fill, or a dark glyph with no fill, so no state can
lose its glyph. A glyph is a mask over the colour `--sk-icon-color`. Only the state model sets that
colour for a toolbar button, on the button's outer canvas, and the glyph cell inherits it.
SmartClient puts the state classes (`Over`, `Down`, `Disabled`) on that cell, whose background is
the glyph itself. The fill therefore goes on the canvas, which reads the cell's state with `:has()`,
and no state rule may paint the cell. That was the bug behind icons that vanished under the
pointer: a generic hover rule matched the glyph cell (`OBToolbarIconButton_icon_*` also starts with
`OBToolbarIconButton`) and replaced the glyph's colour with a light fill.

### The standard windows

Every standard window of Etendo Classic - every `OBStandardWindow`, whatever its module - takes the
list, form and toolbar language first taken from Etendo GO and proved on Sales Order, and now
moving to the new UI's (ETP-6245). The EMOS views are UIKit
canvases, never `OBStandardWindow`, and none of this reaches them: every rule hangs from
`etskin-go`, the class `etendo-skin-form.js` puts on a standard window's root, and no SmartClient
class or `--sk-*` token a UIKit view reads is changed.

- **The list.** 44px rows under a 40px header, with the filter row always on screen, as in Classic
  and the new UI. The GO line folded it behind a Filters button; ETP-5931 dropped the button. A list
  under a filter still shows it with the dot on the stock filter button.
- **Fields and Columns.** One toolbar button offers the form's fields while the form shows and the
  grid's columns while the list shows. Any field the user's role gets can be hidden or shown,
  required ones included, and so can a whole section - a field group, or the notes, linked items,
  attachments and audit blocks - from its own row. The menu stays open through every tick. A hidden
  field goes with `hiddenInForm` and the item's own `hide()`; it keeps its value, its callouts and
  its validation. A required field that is hidden and empty, or in error, is named in the message
  bar with an action that shows it for that record only, and Save stays disabled while it is empty,
  as Core keeps it for an empty field on screen. A save that finds a required field hidden and
  empty shows it first, so Core stops the save with its own required-field error instead of
  sending the record to the server. The native personalization button, which in this installation
  only answers with the licence notice, gives way to the menu.
- **What a tab opens on.** What Core shows. The one exception is Sales Order, which keeps the first
  selection approved in its pilot, named by `AD_Tab` id. No other window gets one: which fields and
  columns matter is chosen from the interface by the team and the users. The user's choices win and live in `localStorage`, per user, role and tab: fields
  and sections under `etskin.fields.v1.*`, columns under `etskin.columns.v1.*`. They do not follow the
  user to another browser. Reset returns the tab to its first selection.
- **Saved views (ETP-5940).** To keep columns across browsers, save a view with Classic's Manage
  Views, which stores it on the server. While a saved view is applied to the window (picked, or
  opened as the default view) it owns the columns: the Columns menu shows and changes the grid as it
  is, never applies or writes `localStorage`, and its Reset applies the saved view again (its sort
  and filter too). Saving the view stores the columns on screen. The Standard View hands the columns
  back to the choice kept in the browser. Saved views need a professional licence; without one the
  menu works per browser only. The **form fields** hidden with the Fields menu are not part of a
  saved view and stay per browser: when Core reads the form for a saved view or for its form
  personalization editor, the skin reports them as not hidden (ETP-6931).
- **Form sections.** The new UI draws each section as a white card with an icon and a chevron.
  A section's fields are rows of the form's one table, so nothing can wrap them; the section
  header becomes the card's head instead - a rounded, outlined white band with a glyph before the
  title - and the fields follow under it. The card is drawn on the slot SmartClient gives the header
  (exact height, clipped), 8px below its top, so every card has the same 8px gap and its hairline is
  never cut (ETP-6448); the hairline is `#d1d5db`, a step darker than the new UI's gray-200, so the
  cards read apart. A spacer whose fields the display logic hid on both sides (the SII section of a
  Sales Order outside Spain) goes to no height, so it no longer leaves a 20px hole between two cards.
- **Record header and the form's card.** The status bar above the form (identifier, Document Status,
  totals) floats on the window's ground with no fill or rule, as the new UI's record header does
  above its first card. The form's white sheet is drawn as that card: a `#e5e7eb` hairline ring and
  12px corners. The new UI gives every section a card holding its fields; here the fields are rows
  of the form's one table, so the sheet holds them all and each section keeps its card head inside
  it (chosen on review in ETP-5931 among four mock-ups).
- **Form and lines.** The child tab strip under a form takes the new UI's panel surface (`#f5f6fa`)
  with a hairline along its top, so the form ends where the lines begin.
- **Form fields** (decided in ETP-6282). The field takes the new UI's look: no box, a pale neutral fill
  with rounded top corners over a 2px rule, the pale violet and the ink when focused, a dotted rule and
  no fill when read-only, the danger colour when wrong. The label stays **above** the field, unlike the
  new UI's label on the left: the Application Dictionary lays every form out as a four-column grid
  (column spans, new lines, row spans), and moving the labels to the left broke that grid in a
  prototype - fields overflowed, checkboxes moved and sections lost half their width. The record
  form's fields are 28px under 12px labels, one step below the skin's 32px elsewhere and well below
  the new UI's 42px, so a section title stays larger than what it groups.
- **Notes, attachments and linked items.** The three sections at the foot of every form take the new
  UI's values. The new note is a dashed box and each note a soft card with its author bar, deleted
  with a small cross. The attachment actions are rounded chips, without the brackets Core writes
  around them (`OBLinkButtonItem.getTitle`, only inside the Attachments section). The linked items
  are two white panes, the records drawn as links. SmartClient lays these sections out with absolute
  positions, so only colour, border, radius and type change: every box keeps its size, and the
  new UI's drop zone has no counterpart - adding a file is still Core's dialog.
- **The toolbar and the frame.** The strip is one pill, as in the new UI: New (filled, indigo) and
  Save carry their word - New in the list, Save in the form - then refresh (drawn like the other glyphs: the new UI's lavender disc was dropped on review), delete,
  undo and the occasional glyphs (clone, export, print, link, email, attach) inline, then Actions,
  the process buttons as one menu in the place of the new UI's "Available Process". Fields /
  Columns sits on the right with the stock view glyphs. The record count moved to the top
  bar. The new UI's fullscreen button has no stock control behind it and is not drawn. The desk
  and the window strip take the top bar's lavender whatever the tab shows - a standard window, the
  workspace, an EMOS view or a window still loading - so the strip never changes colour between
  tabs; a standard window is one white sheet on it.
- **The child tabs.** Underlined words on a hairline, and each carries its record count once its
  grid has loaded - "Lines (13)", core's own format. Core's `updateTabTitle` already draws that
  count from `view.recordCount` while one parent record is selected, but nothing in core ever sets
  it; `etendo-skin-grid.js` sets it from `updateRowCountDisplay`. A child tab that has not been
  opened has fetched nothing and shows no count.
- **The window tabs.** The selected tab keeps its close X. Core's skin draws the selected tab's icon
  in a white variant meant for its dark selected tab, so `OBTabBarButtonMain` is told not to switch
  icons on selection: same icon, same click, same close. The workspace tab has none, as in Core.
  As in the new UI, each window tab shows a folder glyph before its name and the workspace a house,
  and the selected tab is underlined in the ink. The stylesheet tells them apart by the label's
  markup (a closable tab nests a table for its close icon), since core gives tabs no other hook. The
  workspace shows only the house: its word is not painted (`font-size: 0`) but stays in the title,
  because that title is also the document title and is saved in the URL's state.
  With no window open the workspace tab stays on the strip. The new UI shows no strip at all then,
  but SmartClient 10 has no setter for `tabBarThickness`: hiding the tab would leave an empty 44px
  band, not the new UI's tabless Home.
  Every window tab, the workspace included, has the new UI's shape: 36px tall on a 44px strip, 12px
  in from its leading edge and 4px apart, 12px top corners in every state, and at most 220px wide -
  a longer name ends in an ellipsis. The strip's layout margins and the tab's `capSize` are
  SmartClient properties, so SmartClient still sizes and places every tab.
- **Tab overflow.** When the window tabs or a window's child tabs do not fit, the strip scrolls
  sideways, as the new UI's does: the wheel and the trackpad move it, and selecting a tab still
  brings it into view. SmartClient's scroller arrows and tab menu (navy and yellow in stock) are
  turned off on `OBTabSetMain` and `OBTabSetChild`.

Grid cells in error (inline editing, ETP-6434) keep their error tint in every state: a danger
tint that deepens under the pointer and when selected, over a 2px danger rule at the cell's foot. The
stock skin's `editFailedCSSText` (inline solid red) is emptied on `OBGrid`, so the `Error` classes
decide.

The menu's words are core's labels where core has one (Fields, Columns, New, Save, Close) and this
module's `ETMSK_L_form*` messages for the rest, with the English in the script as the fallback.

### Stock icons redrawn as SVG

Core's PNG icons that were still on the main windows are redrawn as SVG masks in the ink (ETP-6449),
sharp at any pixel density: the form status bar's previous, next, maximize, restore and close; the
combo, date and search pickers; the Image field's upload and erase and its placeholder; the link to
a new tab; the grid's sort arrows; a window tab's close X. Each is matched by its file name
(`img[src$="/…/name.png"]`, listed one by one with its `_Over`, `_Down` and `_Disabled` variants), its
own pixels are moved out of its box with `object-position` and its masked background is the glyph:
the ink, `#2a1757` for `_Over` / `_Down`, 30% of the ink for `_Disabled`. Checkboxes (ETP-6435) are
the new UI's box: an outlined white square, filled with the ink and a white tick when checked.

PNGs that stay on purpose:

- `web/images/copilot-toolbar.png`: Copilot's own artwork, shipped by `com.etendoerp.copilot`.
- Core's `blank*.gif` spacers: transparent, they draw nothing.
- Any icon not in the list above keeps its stock PNG, as the convention says.

### The workspace (side navigation)

The workspace reads as the new UI's Home (ETP-6451). `etendo-skin-nav.js` wraps
`OBMyOpenbravo.createPortalLayout`, so this happens when Core builds the workspace:

- The left column's Recent Views, Recent Documents and Manage Workspace heading are hidden. The
  first two are in the side panel.
- Core's own Refresh, Add Widget and Admin Others labels become a row of quiet buttons at the
  trailing end above the widgets. Each keeps Core's action, and the dialogs Core opens appear under
  the button that opened them (320px wide).
- The widgets are the new UI's cards: `#f5f6fa`, 16px corners, a 14px semibold title. A query list
  widget's grid has no fills, muted 12px column titles, hairline rows and links in blue.

With the top bar navigation or the skin off, the stock workspace is unchanged.

### Process windows

A process definition's parameter window (a report, Create Invoices from Orders, Add Payment) takes
the new UI's buttons: a pill in sentence case, the ink for the action that runs the process and an
outline for the rest. `OBParameterWindowView.buildButtonLayout` gives every button but the main one
the base style `OBFormButtonSecondary` before it is drawn; the main one is Done, else a report's
View, else the last of the process's own buttons. In a tab the window stands on the standard
windows' gradient with its parameters on a white sheet; in a popup the head is white with the title
on the left. The window's toolbar is not rearranged (only a standard window's is), and its fields and
grid follow the form and grid rules.

The pick and execute grid inside a process (Add Payment's orders and invoices, Create Lines From, a
grid parameter in a tab) is drawn as a window's grid: the 32px rows and header, the lavender header
with its separators, the ruled 12.5px cells, the pale violet selection and, in an edited row, the
form's fields. The grid carries the window's class itself (`styleName` on `OBPickAndExecuteGrid`),
because a process in a tab has no standard window around it. Its row height is Core's style token
`OB.Styles.Process.PickAndExecute.gridCellHeight`, which Core also sizes a grid parameter by (45px
plus that height per displayed row), so the parameter shows the same number of rows, each taller.

In a parameter window the combos (Organization, General Ledger...) are drawn as one field
(ETP-6436): the control table holding the input and its arrow carries the fill, the rule and the
focus and error states, and the input inside fills its cell, so the arrow sits inside the field as in
the window forms.

### Confirmation and notice dialogs

`isc.say`, `isc.warn`, `isc.confirm` and `isc.ask` (logout, delete, discard changes, process
messages: some 70 calls in Core) all show one shared dialog, `isc.Dialog.Warn`, whose ID is
`isc_globalWarn`. It is drawn as the new UI's modal (`ConfirmModal`), keeping its title
(ETP-6556):

- **A 440px white card** with a 12px radius, a hairline border and a soft shadow; no stock edge
  images.
- **A 48px head washed in the dialog's tone**, fading into the card: yellow for a warning or a
  question (the new UI's ConfirmModal wash, `#ffeb99`), lavender for information, red for an error.
  The tone is read from the stock icon the helper picked (`Dialog/warn.png`, `ask.png`,
  `confirm.png`, `say.png`, `error.png`...), so it needs no hook. The title ("Confirm", "Delete
  Record", "Note") stays, at 15px semibold, because it is the only thing that tells a question from
  a notice.
- **The icon and the close X redrawn as SVG masks** in the tone's ink (the PNGs were blurry). The X
  is a 32px round button, 8px from the head's top and right edges (the stock one was 24×20 and
  flush right).
- **The message at 15px**, and the buttons as 36px pills sharing the width: the first (OK, Yes)
  filled, the rest outlined.

`etendo-skin.js` sets the sizes on `isc.Dialog.Warn` while it is still a plain object, before the
first helper turns it into an instance, and wraps its `showMessage` to size the buttons once they
exist (`Toolbar.makeButton` writes `height` and `width` null into every button, over any default).
Every rule is scoped to `isc_globalWarn`, so the process popups that share the `OBPopup*` classes
are not touched. With the skin off the dialog is stock.

Not carried over from the new UI: the head without a title, the message as a 21.6px heading, and
the action on the right of the cancel (Classic keeps OK and Yes first, which is also where its
keyboard focus starts).

### The grid's column menu and its editors

The menu the grid header's button opens (Sort, Configure Sort, Columns, Group by, Freeze, Add
Formula / Summary Field, Set Summary Function) and the windows it opens are raw SmartClient: a grey
panel with a gradient gutter, bevelled buttons, PNG icons and image edges (ETP-6556).

- **The button** on the header is 24px wide (`headerMenuButtonWidth`) and draws a 14px chevron in the
  ink on the header's own colour, filled lightly under the pointer.
- **Every plain `isc.Menu`** takes the toolbar menus' card (`etskin-menu`, `etskin-menuBody`, 32px
  rows, no image shadow): the column menu, its Columns and Set Summary Function submenus, and a
  row's context menu. Separators are a hairline; the icons (sort, columns, group, freeze, formula,
  the check and the submenu arrow) are SVG masks in the chip ink. Menus that name their own body
  (Core's application and personalization menus) are not touched.
- **Configure Sort, the Formula Editor and the Summary Editor** are named `etskin-editor*`
  (`formulaEditorProperties` / `summaryEditorProperties` on `OBViewGrid`, the `MultiSortDialog`
  class) and drawn as the dialogs: a white card with a 48px head and a round close X, the inner
  grids with the window grid's header and ruled cells in a framed box, the fields as the form's
  (fill, 2px rule, violet on focus), the sample as an outlined box, and every button an
  `OBFormButton` pill (the action filled, the rest outlined). The help, filter and level icons are
  SVG masks. Without the image edges these windows no longer ask for the missing
  `Window/window_*.gif`.

### Classic process popups and classic reports

The buttons backed by a classic `AD_Process` (Book / Complete, Reactivate, Void on orders; Post and
Unpost; Create from Shipment; Copy Lines...) open an `OBClassicPopup`: the SmartClient window, which
takes the white head of the process windows, around an iframe whose page is legacy HTML styled by
the 2.50 skin. The kernel bundle never reaches that page, so `etendo-skin-form.js` links
`etendo-skin-classic.css` into it, and into its frames, when it loads (a capture `load` listener, same
origin only, and only on pages that carry `Openbravo_ERP_250.css`). Inside, the process name is muted
text instead of a grey band, labels and fields are the form's (5% fill, 2px rule, violet focus,
dotted read-only), buttons are pills (the default action, or OK, in the ink, the rest outlined), a
group title reads as a section title and the message box is a flat tinted card. The page's markup and
scripts are untouched, and the stylesheet is only linked while the skin is on.

The classic reports open in a tab as an `OBClassicWindow` (Trial Balance, General Ledger Report,
Journal Entries Report and the other `ad_reports` pages): the same legacy HTML in an unnamed iframe,
which the listener recognises by its SmartClient canvas (`isc_OBClassicWindow_N`). They take the same
stylesheet. The navy frame becomes the standard windows' ground with the content on a white sheet;
the field groups, fields, multiple selection lists and Search button are the form's. The result
table (`DataGrid_*`) is the window grid: lavender header with separators, 12.5px cells in a soft rule,
no stripes, and record links in the link blue. The toolbar keeps Core's icons on the light ground;
Refresh, the one white glyph drawn for the navy band, is redrawn as the window toolbar's refresh.
Search, Print (PDF) and Excel export run as in stock.

What stays stock inside those pages: the picker and calendar icons beside a field, the +/- buttons
of the multiple selection lists, the toolbar's coloured PNG icons, the report range buttons (empty in
stock too), and any page-specific class the shared rules do not name. The page paints stock for a
moment before the link applies. Jasper output (the PDF and the Excel file) is generated by the server
and is not styled.

### Trees and calendars

- **Trees.** A tab shown as a tree (Account Tree, Organization, Product Category, any tree grid) uses
  the list's cell rules, row height and header, and the new UI's tree column: a chevron to open and
  close, a folder in the accent (filled while closed), a dot for a leaf. Core draws those as spans
  whose inline style names the stock image, so the stylesheet swaps the image by name; the click
  targets are Core's. The tree column is widened to 240px when the tree is shown, because Core copies
  the list's 100px into it. Dragging a node keeps Core's behaviour: the folder it would drop into is
  tinted and ruled in the accent, and the line between rows is a solid accent rule.
- **Calendars.** `OBCalendar`, behind the calendar views and the calendar widget, gets white cells,
  the list's lavender header, events as accent cards and a tint on today's column in the day and week
  views (SmartClient's `getDateStyle`). SmartClient 10 has no today marker in the month view, so the
  month view has none.

### The boot screen

`index.jsp` paints a screen before any of this module's JavaScript has run: a white sheet, the word
`LOADING...` in 12px Arial and a 220x16 animated GIF. It is the first thing anyone sees, so it is
restyled here — a desk gradient, the Etendo mark and a slim indeterminate bar, with the stock text
and GIF hidden.

Three things make it unlike the rest of the stylesheet:

- **It is not scoped under `.etskin-on`.** That class is added by `etendo-skin.js`, which is the last
  resource in the bundle; by the time it runs the boot screen is nearly over. So these rules apply
  unconditionally. A client, role or user with `ETMSK_Enabled = N` still sees this boot screen: the
  stylesheet is one bundle cached for every user, so nothing user specific can reach it (a known
  limitation, ETP-6931).
- **The palette tokens therefore live on `:root`, not on `.etskin-on`.** Custom properties are inert
  until something reads them, so declaring them unconditionally costs a client that has the skin
  turned off nothing at all.
- **Everything is scoped to `#OBLoadingDiv`.** `.OBLoadingPromptModalMask` and
  `.OBLoadingPromptLabel` are not only the boot markup's classes — they are also SmartClient's
  `mainLayoutStyleName` and `loadingTextStyleName` (`ob-application-styles.js`), used for the
  *in-application* loading prompt. Styling the bare classes would repaint that too. The id is also
  what supplies the specificity: `index.jsp` repeats its own copy of these rules in an inline
  `<style>` that comes *after* the kernel's stylesheet `<link>`, so an equal-specificity rule loses.

The mask gets an explicit `z-index`. Stock leaves it at the default stacking level and only lifts
the box inside it, which holds right up to the moment `OB.Layout.draw()` starts creating canvases
with six-figure z-indexes — the half-drawn application then shows through the mask that is supposed
to be covering it.

The markup is untouched: the `LOADING...` string is hardcoded English in `index.jsp`, so replacing
it through `content:` would trade an ugly translated string for an untranslatable one. It is hidden
instead, and the bar carries the meaning.

The same art shows up a second time, inside the application: opening a window, switching to a tab
whose pane has not been built, the calendar and the branding widget all call
`OB.Utilities.createLoadingLayout`, which puts a label next to
`OB.Styles.LoadingPrompt.loadingImage` — the very GIF `index.jsp` used. That is handled in the same
place, by matching the `<img>` on its file name and replacing it with a 1x1 transparent GIF through
`content:`, which empties the element while leaving a box to paint the same bar on. Replacing it
rather than hiding it matters: `visibility: hidden` would take the background with it. Doing it in
JS was the alternative, but that would mean overriding a core function
`com.smf.smartclient.boostedui` already overrides.

There the label is kept — it is `OBUIAPP_LOADING`, so unlike the boot screen's hardcoded string it
is translated, and it is the only thing on that pane a screen reader can read.

## Known differences from the design findings

`verify/check-dom.mjs` measures the running skin against the design findings F1-F13
(`verify/feedback.md`), whose thresholds were written against Etendo GO. Since ETP-6245 the reference
is the new UI, and these assertions fail on purpose. Each is listed under `known` in
`verify/criteria.json`, which reports it as KNOWN instead of FAIL.

| Finding | Assertion | Why it differs |
| --- | --- | --- |
| F1 | 15 glyphs left of the right-anchored group (max 10) | The toolbar is the new UI's single pill with its glyphs inline; only extras go to the overflow. |
| F1 | Intra-group pitch (max 36px) | The right-anchored group holds Fields / Columns, a labelled button whose pitch is its width. |
| F2 | Field height (min 32px) | The record form's fields are 28px (see *Form fields*). |
| F3 | Largest tinted region (max 15%) | The tint is the new UI's near-white panel surface `#f5f6fa` - under the form, and the grid's filter row, always on screen - not lavender; lavender is the top band only. |
| F4 | Row height (min 36px) | 32px rows, between the critique's 36px and the new UI's 28px, as dense as the form. |
| F4 | Row separator alpha (max 0.08) | An opaque `#d1d5db` hairline, a step darker than the new UI's gray-200 so it survives every background (ETP-6448). |
| F7 | Top bar 62px with a 20px title (max 56px, 16px) | The new UI's title: window and record at 20px semibold in the top bar. The status bar's 16px title is secondary. |
| F8 | Item height (min 40px) | The new UI's 32px navigation rows. |
| F8 | Distinct rail tiles | A tile carries the glyph of what it opens (folder, window, report, process), so two folders share it. |
| F9 | Section band painted | The new UI's sections are white card heads with an icon and a chevron. |
| F10 | Distinct font sizes (max 5) | The new UI's 12.5px cells and 12.8px (0.8rem) grid headers sit between 12px and 13px. |
| F11 | Gap between top-bar chips (min 6px) | The new UI's 4px (`gap: 0.25rem` in its navigation bar). |
| F13 | Login primary matches the application token | The login is the new UI's (ETP-6555): a black primary button, whatever `ETMSK_Theme` sets for the application. |
| F13 | The login panel says something | The new UI's login is one centred card; there is no side panel to fill. |

## Conventions the stylesheet follows

- **Attribute selectors over class lists.** SmartClient class names carry combinatorial state
  suffixes (`OBGridCell`, `OBGridCellSelected`, `OBGridCellOverSelectedDisabled`, …). Prefix and
  substring matching (`td[class^="OBGridCell"][class*="Selected"]`) covers the whole family and, at
  specificity 0-2-1 against the stock 0-1-0, wins regardless of concatenation order.
- **Explicit lists where a match would hide something.** The toolbar icons are the exception: they
  are masked SVG, and masking hides the stock image, so a prefix match would blank out any icon
  this module does not define — including icons added by other modules. They are listed by name, so
  an unknown icon keeps its stock PNG.
- **No parentheses inside `url()`.** The CSS pipeline rewrites `url(` one line at a time and stops
  at the first `)`, so the inline SVG data URIs contain none.
- **Conservative ES5 in the script.** It is concatenated into the global bundle and minified with
  Crockford's JSMin; one syntax error takes the application down.

## Installing

The module depends only on Core and on the *User Interface Application* module. It edits no core
file, adds no table, column, function or trigger, and its dictionary rows are its own (its identity,
its `ETMSK` prefix, its dependencies and the three preferences).

1. Copy the `com.etendo.modern.skin` folder into `modules/` of the installation.
2. `./gradlew update.database`
3. `./gradlew smartbuild` (it has a Java class, so it needs compiling) and restart Tomcat.

To remove it, take the folder out of `modules/` together with what the build produced for it
(`build/classes/com/etendo/modern/skin`, `WebContent/web/com.etendo.modern.skin` and their copies in
the deployed webapp), then `update.database`, `smartbuild` and a restart: the application returns to
the stock skin, and the module's rows leave the database with it.

**The words.** Every word the shell shows is a dictionary message: core's own label where core has
one, otherwise one of this module's `ETMSK_L_*` messages (the toolbar's Actions menu, the grid's
record count, the Fields / Columns menu and its notices). The module ships them in English only.
Core's words come translated with core's translation modules; the `ETMSK_L_*` ones need a
translation module of their own
([`com.etendo.modern.skin.es_es`](https://github.com/etendosoftware/com.etendo.modern.skin.es_es) for
Spanish), and until one is installed they read in English. A missing message falls back to the
English written beside it in the code.

**The side navigation map** (`NAV_SECTIONS` in `etendo-skin-nav.js`) names standard Etendo menu
folders by `AD_MENU_ID`, plus a few entries of the installation it was built on. An id an
installation does not have is simply absent; anything the map does not claim goes under *Other*.
