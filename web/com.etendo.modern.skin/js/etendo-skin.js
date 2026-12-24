/*
 *************************************************************************
 * Copyright (C) 2026 Futit Services S.L.
 * Licensed under the Openbravo Public License version 1.1.
 * You may obtain a copy of the License at
 * http://www.openbravo.com/legal/license.html
 ************************************************************************
 */

/*
 * Etendo Modern Skin - runtime theming.
 *
 * This file is concatenated into the global OB3 script bundle, minified with Crockford's JSMin
 * (see JSCompressor.java) and served as a single <script>. A syntax error here takes the whole
 * application down, so the code below sticks to conservative ES5: no let/const, no arrow
 * functions, no template literals, no trailing commas.
 *
 * The stylesheet bundle is cached globally, not per client, so the palette cannot be baked into
 * the CSS. Instead the CSS is authored against custom properties and this script resolves them
 * per session from OB.Properties, which the kernel populates from the AD preferences applicable
 * to the current client, organization, role and user.
 */

(function () {
  'use strict';

  var ROOT_CLASS = 'etskin-on';
  var VAR_PREFIX = '--sk-';

  // ---------------------------------------------------------------- presets

  // One look, the new UI line (ETP-6485): etendoNext is the only preset, kept by name so a saved
  // {"preset": "etendoNext"} still reads, and any other name falls back to it. A customer palette is
  // not a preset of its own but the keys of the ETMSK_Theme preference over this one (PALETTE_KEYS).
  var PRESETS = {
    etendoNext: {
      primary: '#2563eb',
      accent: '#1e293b',
      marker: '#f5c518',
      danger: '#dc2626',
      surface: '#ffffff',
      canvas: '#c6d3ff',
      canvasTint: '#f5f6fa',
      text: '#101828',
      radius: '8px',
      density: 'comfortable'
    }
  };

  /*
   * The rest of the palette: ETMSK_Theme key -> custom property (without --sk-). Their defaults are
   * the new UI's, in the :root block of etendo-skin.css, so they are only written when a preference
   * sets them. The brand keys come first; ink and inkMuted also carry the shades derived from them
   * (deriveShades) unless those are given too.
   */
  var PALETTE_KEYS = {
    ink: 'go-ink',
    inkHover: 'go-ink-hover',
    inkSoft: 'ink-soft',
    onInk: 'on-ink',
    inkText: 'ink-text',
    inkMuted: 'chip-ink',
    inkSubtle: 'ink-subtle',
    inkLine: 'ink-line',
    topbar: 'topbar-surface',
    tabActive: 'tab-active',
    tabActiveLine: 'tab-active-line',
    paper: 'chip-surface',
    gridHeader: 'grid-header',
    gridHeaderLine: 'grid-header-line',
    link: 'link',
    navSurface: 'nav-surface',
    navBorder: 'nav-border',
    navHighlight: 'nav-highlight',
    navSearch: 'nav-search',
    navChip: 'nav-chip',
    shade: 'shade',
    line: 'line',
    lineSoft: 'line-soft',
    lineGray: 'line-gray',
    lineStrong: 'line-strong',
    fillSoft: 'fill-soft',
    fillMuted: 'fill-muted',
    heading: 'heading',
    tabTitle: 'tab-title',
    inkGray: 'ink-gray',
    placeholder: 'placeholder',
    statusInk: 'status-ink',
    statusNeutral: 'status-neutral',
    statusDone: 'status-done',
    statusWarn: 'status-warn',
    statusBad: 'status-bad'
  };

  /*
   * cellHeight and fieldHeight size the grids and fields outside the standard windows (selectors,
   * popups, widgets). The windows draw the new UI's denser table and form (ETP-6245): windowRow for
   * their grids, trees and pick and execute grids, formField for the record form. comfortable is
   * the new UI as measured; compact and spacious move both one 4px step (ETP-6486).
   */
  var DENSITIES = {
    compact: { cellHeight: 30, fieldHeight: 28, tabBar: 38, windowRow: 28, formField: 24 },
    comfortable: { cellHeight: 36, fieldHeight: 32, tabBar: 44, windowRow: 32, formField: 28 },
    spacious: { cellHeight: 42, fieldHeight: 36, tabBar: 48, windowRow: 36, formField: 32 }
  };

  var DEFAULT_FONT =
    '"Inter", "Inter var", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

  // ------------------------------------------------------------ preferences

  function properties() {
    return (typeof OB !== 'undefined' && OB && OB.Properties) || {};
  }

  function preference(name) {
    var props = properties();
    return Object.prototype.hasOwnProperty.call(props, name) ? props[name] : null;
  }

  function isEnabled() {
    // The stock 3.0 skin and the Legacy skin are mutually exclusive; index.jsp swaps the whole
    // bundle when Legacy is on, so staying out of the way is the only sane behaviour.
    if (preference('SKINLEG_LegacySkin') === 'Y') {
      return false;
    }
    // Opt-out rather than opt-in: the module ships with ETMSK_Enabled = Y at system level.
    return preference('ETMSK_Enabled') !== 'N';
  }

  // PropertiesComponent parses values that look like JSON into real objects, but falls back to the
  // raw string when the admin saved something malformed. Tolerate both.
  function themeOverrides() {
    var raw = preference('ETMSK_Theme');
    if (!raw) {
      return {};
    }
    if (typeof raw === 'object') {
      return raw;
    }
    try {
      var parsed = JSON.parse(String(raw));
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  /*
   * A colour the browser cannot parse is kept by a custom property all the same and only fails where
   * it is used: a typo in ink left the New and Save pills transparent under white text. As the README
   * promises, one bad colour leaves the whole theme at its defaults (ETP-6931, SHELL-2). A key is a
   * colour when the shipped palette gives it a hex value, or when it is one of the PALETTE_KEYS.
   */
  function validOverrides(overrides) {
    var defaults = PRESETS.etendoNext;
    var key, value;
    if (typeof CSS === 'undefined' || !CSS.supports) {
      return overrides;
    }
    for (key in overrides) {
      if (Object.prototype.hasOwnProperty.call(overrides, key)) {
        value = overrides[key];
        if (value && ((typeof defaults[key] === 'string' && defaults[key].charAt(0) === '#') ||
            Object.prototype.hasOwnProperty.call(PALETTE_KEYS, key)) &&
            (typeof value !== 'string' || !CSS.supports('color', value))) {
          if (typeof console !== 'undefined' && console.warn) {
            console.warn('Etendo Modern Skin: ETMSK_Theme ignored, "' + key + '" is not a colour', value);
          }
          return {};
        }
      }
    }
    return overrides;
  }

  function resolveTokens() {
    var overrides = validOverrides(themeOverrides());
    var preset = PRESETS[overrides.preset] || PRESETS.etendoNext;
    var tokens = {};
    var key;

    for (key in preset) {
      if (Object.prototype.hasOwnProperty.call(preset, key)) {
        tokens[key] = preset[key];
      }
    }
    for (key in overrides) {
      if (Object.prototype.hasOwnProperty.call(overrides, key) && key !== 'preset') {
        if (overrides[key]) {
          tokens[key] = overrides[key];
        }
      }
    }

    if (!tokens.font) {
      tokens.font = DEFAULT_FONT;
    }
    if (!DENSITIES[tokens.density]) {
      tokens.density = 'comfortable';
    }
    return tokens;
  }

  // ----------------------------------------------------------------- colour

  // Contrast is derived, never configured: an admin who picks a light primary should not have to
  // know that the label on top of it has to flip to black.
  function parseHex(value) {
    var hex = String(value || '').replace('#', '');
    if (hex.length === 3) {
      hex = hex.charAt(0) + hex.charAt(0) + hex.charAt(1) + hex.charAt(1) + hex.charAt(2) + hex.charAt(2);
    }
    if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
      return null;
    }
    return [
      parseInt(hex.substring(0, 2), 16),
      parseInt(hex.substring(2, 4), 16),
      parseInt(hex.substring(4, 6), 16)
    ];
  }

  function relativeLuminance(rgb) {
    var channels = [];
    var i, c;
    for (i = 0; i < 3; i++) {
      c = rgb[i] / 255;
      channels.push(c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    }
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  }

  // The two inks the skin will ever lay on a filled surface.
  var ON_LIGHT = '#ffffff';
  var ON_DARK = '#101322';
  var ON_DARK_LUMINANCE = relativeLuminance(parseHex(ON_DARK));

  // WCAG 2.x contrast, the companion of relativeLuminance above: (Lhigh + 0.05) / (Llow + 0.05).
  function contrastRatio(a, b) {
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }

  /*
   * Which of the two inks reads better on `color`, decided by comparing the two ratios rather than
   * by testing the luminance against a constant. The crossover between them is not a round number -
   * for this pair it is 0.19445790777781974, and it moves the moment either ink changes - so a
   * literal threshold is an approximation that is wrong on one side of itself and rots in silence
   * when the palette is edited. Comparing costs three multiplications and cannot drift.
   *
   * This picks the better of the two inks; it does not promise WCAG AA. Between luminance 0.183333
   * and 0.206113 neither one reaches 4.5:1 against the fill - at the crossover both sit at 4.295:1
   * - so a fill landing in that band fails AA whatever this returns. No colour of the shipped
   * palette is in it; a customer palette is checked when it is set up.
   */
  function readableOn(color) {
    var rgb = parseHex(color);
    if (!rgb) {
      return ON_LIGHT;
    }
    var luminance = relativeLuminance(rgb);
    return contrastRatio(luminance, ON_DARK_LUMINANCE) > contrastRatio(luminance, 1)
      ? ON_DARK
      : ON_LIGHT;
  }

  // `weight` of `b` over `a`, in sRGB like the stylesheet's color-mix. Null when either is not a hex.
  function mix(a, b, weight) {
    var x = parseHex(a);
    var y = parseHex(b);
    var out = '#';
    var i, c;
    if (!x || !y) {
      return null;
    }
    for (i = 0; i < 3; i++) {
      c = Math.round(x[i] * (1 - weight) + y[i] * weight).toString(16);
      out += c.length === 1 ? '0' + c : c;
    }
    return out;
  }

  // A brand colour is also a text colour (the ink on a focused field, the primary in the avatar):
  // a light one is darkened in 10% steps of its own hue until it reads at 4.5:1 on white.
  function readableText(ink) {
    var step, candidate, rgb;
    for (step = 0; step <= 10; step++) {
      candidate = step ? mix(ink, '#000000', step / 10) : ink;
      rgb = parseHex(candidate);
      if (!rgb || contrastRatio(relativeLuminance(rgb), 1) >= 4.5) {
        return candidate;
      }
    }
    return candidate;
  }

  /*
   * A customer who changes one brand colour should not have to work out its shades. The weights
   * reproduce the new UI's own pairs: #1b0f3a is #2a1757 with 35% black, #ece8f6 is about 9% of it
   * on white, and the slate ramp lightens #3f4a7e by 30% and 50%. A shade given explicitly wins.
   */
  function deriveShades(tokens) {
    if (tokens.ink) {
      tokens.inkHover = tokens.inkHover || mix(tokens.ink, '#000000', 0.35);
      tokens.inkSoft = tokens.inkSoft || mix(tokens.ink, '#ffffff', 0.91);
      tokens.onInk = tokens.onInk || readableOn(tokens.ink);
      tokens.inkText = tokens.inkText || readableText(tokens.ink);
    }
    if (tokens.inkMuted) {
      tokens.inkSubtle = tokens.inkSubtle || mix(tokens.inkMuted, '#ffffff', 0.3);
      tokens.inkLine = tokens.inkLine || mix(tokens.inkMuted, '#ffffff', 0.5);
    }
    if (tokens.gridHeader) {
      tokens.gridHeaderLine = tokens.gridHeaderLine || mix(tokens.gridHeader, '#00030d', 0.1);
    }
  }

  // ------------------------------------------------------------------ apply

  function applyTokens(tokens) {
    var root = document.documentElement;
    var style = root.style;
    var density = DENSITIES[tokens.density];
    var key;

    function set(name, value) {
      if (value !== null && value !== undefined && value !== '') {
        style.setProperty(VAR_PREFIX + name, String(value));
      }
    }

    set('primary', tokens.primary);
    set('accent', tokens.accent);
    set('danger', tokens.danger);
    set('marker', tokens.marker);
    set('surface', tokens.surface);
    set('canvas', tokens.canvas);
    set('canvas-tint', tokens.canvasTint);
    set('text', tokens.text);
    set('radius', tokens.radius);
    set('font', tokens.font);

    deriveShades(tokens);
    for (key in PALETTE_KEYS) {
      if (Object.prototype.hasOwnProperty.call(PALETTE_KEYS, key)) {
        set(PALETTE_KEYS[key], tokens[key]);
      }
    }

    // Glyphs on the ink-filled pill and tray discs are the near-white paper by default; on a
    // customer ink they take whichever ink reads on it.
    if (tokens.ink) {
      set('btn-ink-hover', tokens.onInk);
    }

    set('on-primary', readableOn(tokens.primary));
    set('primary-text', readableText(tokens.primary));
    set('on-accent', readableOn(tokens.accent));
    set('on-danger', readableOn(tokens.danger));

    // Sizes are mirrored into CSS so that padding and line-height track the JS row heights.
    set('cell-height', density.cellHeight + 'px');
    set('field-height', density.fieldHeight + 'px');
    set('tabbar-height', density.tabBar + 'px');
    set('form-field-height', density.formField + 'px');

    if (root.className.indexOf(ROOT_CLASS) === -1) {
      root.className = root.className ? root.className + ' ' + ROOT_CLASS : ROOT_CLASS;
    }
  }

  // --------------------------------------------------------- status badges

  /*
   * A document status read as a coloured badge rather than as a word in a column of words, which
   * is how the React client shows it. Two things make that safe to do generically.
   *
   * The first is that this applies to the document status and to nothing else. Ten columns in the
   * dictionary are named Document Status and they use two references between them, whose values
   * overlap almost entirely - the map below is the union of both. Twenty-two further columns are
   * named merely Status, over ten unrelated references: a period is O, C or P, an alert is a
   * different set again, and colouring those from this map would state something false in a
   * confident colour. So the grid asks for a badge by property name, and that name is
   * documentStatus.
   *
   * The second is that a tone is not a colour. Five tones, one rule each, and the same five for
   * every screen that shows a status through statusBadge - a status that is blue on one of them
   * cannot be green in the grid behind it. Which value takes which tone follows the new UI's
   * statusConfig (workspace-ui MainUI/utils/columnsConstants.tsx) one for one: success is done,
   * warning is warn, error is bad, primary is active and draft is neutral. Anything the map does
   * not know is neutral, as the new UI's default is draft, because an unknown status must read as
   * unknown and not as fine.
   *
   * The new UI paints the badge from AD_REF_LIST.EM_ETMETA_COLOR (com.etendoerp.metadata) and falls
   * back to grey; reading that column here instead, and completing it in the metadata template, is
   * a decision left open - see the README.
   */
  var STATUS_TONES = {
    // success: accepted, closed, booked, posted, closed - order created.
    'AP': 'done', 'CL': 'done', 'CO': 'done', 'PO': 'done', 'CA': 'done',
    // warning: under way, modified, printed, processing, under evaluation.
    'IP': 'warn', 'CH': 'warn', 'PR': 'warn', 'XX': 'warn', 'UE': 'warn', 'ME': 'warn', 'AE': 'warn',
    // error: not accepted, voided, accounting or transfer error, inactive, rejected, not confirmed,
    // not paid.
    'NA': 'bad', 'VO': 'bad', 'PE': 'bad', 'TE': 'bad', 'IN': 'bad', 'CJ': 'bad', 'NC': 'bad',
    'WP': 'bad',
    // primary: transferred, re-opened.
    'TR': 'active', 'RE': 'active',
    // draft: draft, temporal, unknown.
    'DR': 'neutral', 'TMP': 'neutral', 'TEMP': 'neutral', '??': 'neutral'
  };


  function escaped(value) {
    return String(value === null || value === undefined ? '' : value)
      .split('&').join('&amp;')
      .split('<').join('&lt;')
      .split('>').join('&gt;')
      .split('"').join('&quot;');
  }

  /*
   * The label is plain text and is escaped here, so a caller never has to think about it and can
   * never hand markup through by accident. Callers pass the value's own translated name - the one
   * out of the field's value map or off the record - not a rendered cell.
   */
  function statusBadge(value, label) {
    var key = value === null || value === undefined ? '' : String(value);
    var tone = STATUS_TONES[key] || 'neutral';
    return '<span class="etskin-status etskin-status-' + tone + '" title="' + escaped(label) +
      '">' + escaped(label) + '</span>';
  }

  // ------------------------------------------------------ SmartClient sizes

  // A large part of the stock look lives in JS class properties rather than CSS: row heights,
  // field heights and the custom scrollbar images. None of that responds to a class on <html>,
  // so it has to be overridden here. This runs before OB.Layout.draw(), because the kernel
  // registers its session properties as a dynamic resource and every static resource after it is
  // emitted inside the $LAB .wait() callback.
  var TEXT_ITEMS = [
    'OBTextItem',
    'OBFKFilterTextItem',
    'OBEncryptedItem',
    'OBClientClassCanvasItem',
    'OBSpinnerItem',
    'OBNumberItem',
    'OBTimeItem',
    'OBDateItem',
    'OBDateTimeItem'
  ];

  var PICKER_ITEMS = ['OBListItem', 'OBFKItem', 'OBYesNoItem', 'OBSearchItem', 'OBLinkItem'];

  function addProperties(className, props) {
    if (typeof isc === 'undefined' || !isc || !isc[className] || !isc[className].addProperties) {
      return;
    }
    try {
      isc[className].addProperties(props);
    } catch (e) {
      // A single unknown class must not cost us the rest of the skin.
    }
  }

  function changeDefaults(className, property, props) {
    if (typeof isc === 'undefined' || !isc || !isc[className] || !isc[className].changeDefaults) {
      return;
    }
    try {
      isc[className].changeDefaults(property, props);
    } catch (e) {
      // Same rule as addProperties.
    }
  }

  /*
   * With native scrollbars ListGrid.updateSorter draws the corner sort button twice: setVisibility
   * already draws it (the grid is drawn), then the explicit draw() finds it no longer undrawn and
   * SmartClient logs a warning whose stack trace throws (TypeError reading '$123y') - dozens of
   * console errors per window. Core keeps that button on purpose (showSortArrow both, issue 17362),
   * so the draw is made idempotent instead of the button removed.
   */
  function guardSorterDraw() {
    var proto = isc.ListGrid && isc.ListGrid.getPrototype && isc.ListGrid.getPrototype();
    var original = proto && proto.updateSorter;
    if (!original || original.etskinGuarded) {
      return;
    }
    proto.updateSorter = function () {
      var sorter = this.sorter;
      var draw;
      if (sorter && !sorter.etskinDrawGuarded) {
        sorter.etskinDrawGuarded = true;
        draw = sorter.draw;
        sorter.draw = function () {
          return this.getDrawnState() !== isc.Canvas.UNDRAWN ? this : draw.apply(this, arguments);
        };
      }
      return original.apply(this, arguments);
    };
    proto.updateSorter.etskinGuarded = true;
  }

  /*
   * The tab strips scroll sideways, as the new UI's do, instead of showing SmartClient's scroller
   * and tab menu (turned off in applySmartClient). The strip keeps its stock overflow: hidden, and
   * selecting a tab still scrolls it into view, so only the wheel and the trackpad are added: either
   * axis moves a strip that is wider than its box. The browser fires the scroll event SmartClient
   * listens to, so its own scroll position stays in step.
   */
  function scrollTabStripsOnWheel() {
    document.addEventListener('wheel', function (event) {
      var node = event.target;
      // Ctrl + wheel and a pinch are the browser's zoom (ETP-6931, SHELL-5).
      if (event.ctrlKey) {
        return;
      }
      var delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      while (node && node.nodeType === 1) {
        if (/(^| )OBTabBar(Main|Child)( |$)/.test(node.className)) {
          if (node.scrollWidth > node.clientWidth && delta) {
            node.scrollLeft += delta;
            event.preventDefault();
          }
          return;
        }
        node = node.parentNode;
      }
    }, { passive: false });
  }

  /*
   * The confirmation and notice dialogs (ETP-6556). isc.say, isc.warn, isc.confirm and isc.ask all
   * show one shared dialog, isc.Dialog.Warn (ID isc_globalWarn), which is a plain object of
   * properties until the first of them turns it into an instance. Sized here, before that happens,
   * as the new UI's modal: 440px wide, a 48px head, 24px of room around the message and the
   * buttons, 36px pill buttons sharing the width. The look is etendo-skin.css's, scoped to
   * isc_globalWarn, so the process popups that share the OBPopup classes are not touched.
   *
   * The buttons have to be sized after they are built: Toolbar.makeButton writes height and width
   * null into every button it makes, over any default. So showMessage, the one entry point of the
   * four helpers, is wrapped to size them once they exist. The first is the action (OK, Yes) and
   * keeps the filled pill; the rest take the outline (OBFormButtonSecondary, as in the process
   * windows).
   */
  var DIALOG = { width: 440, head: 48, close: 32, margin: 24, gap: 8, button: 36, icon: 24 };

  function sizeDialogButtons(dialog) {
    var toolbar = dialog && dialog.toolbar;
    var buttons = toolbar && toolbar.getMembers ? toolbar.getMembers() : [];
    var room = DIALOG.width - 2 * DIALOG.margin;
    var each = buttons.length ? Math.floor((room - DIALOG.gap * (buttons.length - 1)) / buttons.length) : 0;
    var i;
    var button;

    for (i = 0; i < buttons.length; i++) {
      button = buttons[i];
      if (button.setAutoFit) {
        button.setAutoFit(false);
      }
      // The share is a minimum: a label longer than it ("Clone with children") widens its own button
      // instead of being clipped (ETP-6931, SHELL-4).
      if (button.setOverflow) {
        button.setOverflow('visible');
      }
      button.setWidth(each);
      button.setHeight(DIALOG.button);
      if (button.setBaseStyle) {
        button.setBaseStyle(i === 0 ? 'OBFormButton' : 'OBFormButtonSecondary');
      }
    }
  }

  function dressDialogs() {
    var warn = isc.Dialog && isc.Dialog.Warn;
    var show = warn && warn.showMessage;

    if (!show || show.etskinDressed) {
      return;
    }

    // Only while it is still the plain object: an instance already built keeps its children.
    if (!warn.getID) {
      isc.addProperties(warn, {
        width: DIALOG.width,
        showHeaderIcon: false,
        // The stock edge table and header image sit behind the card and show square at its
        // rounded corners.
        showEdges: false,
        showHeaderBackground: false,
        // The stock body insets everything by 15px (5px below); the room is the stack's and the
        // toolbar's margins instead, so the width adds up.
        bodyDefaults: isc.addProperties({}, isc.Dialog.getInstanceProperty('bodyDefaults'), {
          layoutTopMargin: 0,
          layoutLeftMargin: 0,
          layoutRightMargin: 0,
          layoutBottomMargin: 0
        }),
        // The close X is a square in the head, as far from its right edge as from its top: the
        // stock one is 24x20 and flush right.
        headerDefaults: isc.addProperties({}, isc.Dialog.getInstanceProperty('headerDefaults'), {
          height: DIALOG.head,
          // Less the card's 1px border, which SmartClient does not count in the width.
          layoutRightMargin: (DIALOG.head - DIALOG.close) / 2 - 1
        }),
        closeButtonDefaults: isc.addProperties({}, isc.Dialog.getInstanceProperty('closeButtonDefaults'), {
          width: DIALOG.close,
          height: DIALOG.close
        }),
        messageStackDefaults: {
          height: 1,
          layoutMargin: DIALOG.margin,
          layoutTopMargin: DIALOG.margin - 4,
          layoutBottomMargin: DIALOG.gap,
          membersMargin: 12
        },
        messageIconDefaults: { width: DIALOG.icon, height: DIALOG.icon },
        messageLabelProperties: { width: DIALOG.width - 2 * DIALOG.margin - DIALOG.icon - 12 },
        toolbarProperties: {
          width: '100%',
          height: DIALOG.button + DIALOG.gap + DIALOG.margin,
          layoutMargin: DIALOG.margin,
          layoutTopMargin: DIALOG.gap,
          membersMargin: DIALOG.gap
        }
      });
    }

    warn.showMessage = function () {
      var result = show.apply(this, arguments);
      sizeDialogButtons(this);
      return result;
    };
    warn.showMessage.etskinDressed = true;
  }

  /*
   * The windows the grid's column menu opens (ETP-6556): Configure Sort (isc.MultiSortDialog) and
   * the Formula and Summary editors (a plain isc.Window around a FormulaBuilder or SummaryBuilder,
   * built by Canvas.editFormulaField / editSummaryField with the grid's formulaEditorProperties /
   * summaryEditorProperties). They are raw SmartClient: the generic window, header and body styles,
   * bevelled IButtons, image edges. Each is given the skin's own names (etskin-editor*) so the
   * stylesheet can draw them as the dialogs are drawn without touching any other isc.Window, the
   * head of the dialogs (48px, a round close X 8px in), and the skin's pill buttons (OBFormButton,
   * the first action filled and the rest outlined).
   */
  function editorWindow(extra) {
    return isc.addProperties({
      styleName: 'etskin-editor',
      headerStyle: 'etskin-editorHeader',
      bodyStyle: 'etskin-editorBody',
      showEdges: false,
      showShadow: false,
      showHeaderBackground: false,
      showHeaderIcon: false,
      headerDefaults: isc.addProperties({}, isc.Window.getInstanceProperty('headerDefaults'), {
        height: DIALOG.head,
        layoutLeftMargin: 12,
        layoutRightMargin: (DIALOG.head - DIALOG.close) / 2 - 1
      }),
      closeButtonDefaults: isc.addProperties({}, isc.Window.getInstanceProperty('closeButtonDefaults'), {
        width: DIALOG.close,
        height: DIALOG.close
      })
    }, extra);
  }

  function pill(secondary, extra) {
    return isc.addProperties({
      _constructor: 'OBFormButton',
      baseStyle: secondary ? 'OBFormButtonSecondary' : 'OBFormButton',
      height: DIALOG.button,
      autoFit: true
    }, extra);
  }

  function dressFieldEditors() {
    var builders = ['FormulaBuilder', 'SummaryBuilder'];
    var i;

    if (!isc.Window || !isc.Window.getInstanceProperty) {
      return;
    }

    addProperties('OBViewGrid', {
      formulaEditorProperties: editorWindow({ width: 480, bodyDefaults: { layoutMargin: 20 } }),
      summaryEditorProperties: editorWindow({ width: 480, bodyDefaults: { layoutMargin: 20 } })
    });

    for (i = 0; i < builders.length; i++) {
      changeDefaults(builders[i], 'buttonLayoutDefaults', { height: DIALOG.button, membersMargin: DIALOG.gap });
      changeDefaults(builders[i], 'saveButtonDefaults', pill(false));
      changeDefaults(builders[i], 'saveAddAnotherButtonDefaults', pill(true, { extraSpace: 0 }));
      changeDefaults(builders[i], 'testButtonDefaults', pill(true, { extraSpace: 0 }));
      changeDefaults(builders[i], 'cancelButtonDefaults', pill(true, { extraSpace: 0 }));
    }

    addProperties('MultiSortDialog', editorWindow({ width: 560, height: 320 }));
    changeDefaults('MultiSortDialog', 'mainLayoutDefaults', { layoutMargin: 20, membersMargin: 12 });
    changeDefaults('MultiSortDialog', 'bottomLayoutDefaults', { height: DIALOG.button, membersMargin: DIALOG.gap });
    changeDefaults('MultiSortDialog', 'applyButtonDefaults', pill(false));
    changeDefaults('MultiSortDialog', 'cancelButtonDefaults', pill(true));
    changeDefaults('MultiSortPanel', 'topLayoutDefaults', { height: 32, membersMargin: DIALOG.gap, extraSpace: 12 });
    changeDefaults('MultiSortPanel', 'addLevelButtonDefaults', pill(true, { height: 32 }));
    changeDefaults('MultiSortPanel', 'deleteLevelButtonDefaults', pill(true, { height: 32 }));
    changeDefaults('MultiSortPanel', 'copyLevelButtonDefaults', pill(true, { height: 32 }));
    changeDefaults('MultiSortPanel', 'levelUpButtonDefaults', { height: 32, width: 32 });
    changeDefaults('MultiSortPanel', 'levelDownButtonDefaults', { height: 32, width: 32 });
  }

  function applySmartClient(tokens) {
    var density = DENSITIES[tokens.density];
    var i;

    if (typeof isc === 'undefined' || !isc) {
      return;
    }

    // Default/smartclient/load_skin.js turns custom scrollbars on in its useCSS3 === false branch,
    // which is the branch Etendo takes. Those are PNG-drawn scrollbars and they are the single
    // most dated element on screen. Native ones also scroll better.
    addProperties('Canvas', { showCustomScrollbars: false });
    guardSorterDraw();

    // The stock skin paints a field that failed validation with inline CSS - solid red fill and red
    // rules - which outranks every class and turned the cell into a red block under the pointer.
    // Without it the cell keeps its Error class, which the stylesheet tints in every state.
    // Only the window grids: they mark the cell with the Error class instead. A pick and execute grid
    // (Add Payment, Create Lines From) does not, and lost its only mark of a wrong cell (ETP-6931,
    // SHELL-1).
    addProperties('OBViewGrid', { editFailedCSSText: '' });
    // A pick and execute grid has only this inline style to mark a wrong cell: the window grids'
    // error tint instead of the stock solid red block, with a danger rule under it.
    addProperties('OBPickAndExecuteGrid', {
      editFailedCSSText: 'background-color: color-mix(in srgb, var(--sk-danger) 12%, var(--sk-surface));' +
        'box-shadow: inset 0 -2px 0 var(--sk-danger);'
    });

    addProperties('OBViewGrid', {
      cellHeight: density.cellHeight,
      recordComponentHeight: density.cellHeight - 7,
      // The column menu button: 24px instead of the stock 17, room for the 14px chevron the
      // stylesheet draws (ETP-6556).
      headerMenuButtonWidth: 24
    });

    // SmartClient 10 has no marker for today. getDateStyle is its documented seam for a date's
    // cells (day and week views; the month view never asks), and Core leaves it returning null.
    // ponytail: the returned name replaces the state styles, so today's column shows no
    // drag-selection tint; compose with the stock name if that is ever missed.
    addProperties('OBCalendar', {
      getDateStyle: function (date) {
        return date && date.toDateString() === new Date().toDateString() ? 'etskin-cal-today' : null;
      }
    });

    addProperties('OBTabSetMain', {
      tabBarThickness: density.tabBar,
      showTabScroller: false,
      showTabPicker: false
    });
    addProperties('OBTabSetChild', { showTabScroller: false, showTabPicker: false });
    scrollTabStripsOnWheel();

    // The new UI's window strip: tabs 8px shorter than the strip and sitting on its floor, 12px in
    // from its leading edge, 4px apart. Layout margins, so SmartClient sizes the tabs itself.
    addProperties('OBTabBarMain', { layoutTopMargin: 8, layoutStartMargin: 12, membersMargin: 4 });

    // The close X of a window tab is the tab's own icon, and its click is Core's close. The stock
    // skin gives the selected tab a white variant of it (_Selected) for its dark selected tab; on
    // this skin's white selected tab that X vanished the moment the tab was chosen. The selected
    // tab now draws the same dark X as the others - still the same icon, the same click, the same
    // close. The hover variant stays, and the workspace tab still has no X because Core makes it
    // unclosable.
    addProperties('OBTabBarButtonMain', { showSelectedIcon: false, capSize: 0 });

    for (i = 0; i < TEXT_ITEMS.length; i++) {
      addProperties(TEXT_ITEMS[i], { height: density.fieldHeight });
    }

    for (i = 0; i < PICKER_ITEMS.length; i++) {
      addProperties(PICKER_ITEMS[i], {
        height: density.fieldHeight,
        pickerIconWidth: density.fieldHeight,
        pickerIconHeight: density.fieldHeight,
        pickListCellHeight: density.fieldHeight
      });
    }

    addProperties('OBFormButton', { height: density.fieldHeight + 4 });

    // The filter row is a one-row RecordEditor whose height the stock skin pins at 22px through
    // filterEditorDefaults, while the filter items above are now fieldHeight tall. The row clipped
    // them at the top, arrows and date icons included. It is given room for a field and 2px on
    // either side, which is what etendo-skin.css insets the fields by.
    changeDefaults('OBGrid', 'filterEditorDefaults', { height: density.fieldHeight + 4 });
    changeDefaults('OBTreeGrid', 'filterEditorDefaults', { height: density.fieldHeight + 4 });

    // Every plain SmartClient menu - the grid's column menu and its submenus, a row's context menu -
    // takes the toolbar menus' card (etendo-skin.css, toolbar menus) instead of the stock grey panel
    // with its gradient gutter and image shadow (ETP-6556). Subclasses that name their own body
    // (Core's application and personalization menus) keep it.
    addProperties('Menu', {
      styleName: 'etskin-menu',
      bodyStyleName: 'etskin-menuBody',
      iconBodyStyleName: 'etskin-menuBody',
      showShadow: false,
      cellHeight: 32
    });

    try {
      dressDialogs();
      dressFieldEditors();
    } catch (e) {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('Etendo Modern Skin could not dress the dialogs', e);
      }
    }
  }

  // ----------------------------------------------------------------- labels

  /*
   * OB.ETSkin.labels is where every skinLabel(name, fallback) of the skin looks before falling back
   * to the English written next to the call. It is filled from the application dictionary: the
   * kernel's I18NComponent sends the client every AD_MESSAGE of a module other than core, already in
   * the session language, as OB.I18N.labels. A skin word is a message named <DB prefix>_L_<name>, so
   * a translation module translates it like any other message, and a language without one keeps the
   * English base text. The messages are this module's, ETMSK_L_<name>, English base with a Spanish
   * translation in its sourcedata.
   *
   * Read on first use, not here: this script can run before the labels arrive. Until they do, the
   * getter answers an empty object and every caller keeps its fallback; once they are there, the
   * map is built once and kept.
   */
  var LABEL_PREFIX = 'ETMSK_L_';

  function defineLabels(target) {
    var cache = null;
    Object.defineProperty(target, 'labels', {
      enumerable: true,
      configurable: true,
      get: function () {
        var source = OB.I18N && OB.I18N.labels;
        var out = {};
        var key;
        if (cache) {
          return cache;
        }
        if (!source) {
          return out;
        }
        for (key in source) {
          if (Object.prototype.hasOwnProperty.call(source, key)) {
            if (key.indexOf(LABEL_PREFIX) === 0 && source[key]) {
              out[key.substring(LABEL_PREFIX.length)] = String(source[key]);
            }
          }
        }
        cache = out;
        return cache;
      }
    });
  }

  // ------------------------------------------------------------------- main

  try {
    if (isEnabled()) {
      var tokens = resolveTokens();
      applyTokens(tokens);
      applySmartClient(tokens);
      if (typeof OB !== 'undefined' && OB) {
        OB.ETSkin = { tokens: tokens, density: DENSITIES[tokens.density], statusBadge: statusBadge };
        defineLabels(OB.ETSkin);
      }
    }
  } catch (e) {
    // Never let theming break the application.
    if (typeof console !== 'undefined' && console.warn) {
      console.warn('Etendo Modern Skin could not be applied', e);
    }
  }
})();
