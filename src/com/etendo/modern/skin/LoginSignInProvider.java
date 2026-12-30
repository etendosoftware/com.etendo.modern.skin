/*
 *************************************************************************
 * Copyright (C) 2026 Futit Services S.L.
 * Licensed under the Openbravo Public License version 1.1.
 * You may obtain a copy of the License at
 * http://www.openbravo.com/legal/license.html
 ************************************************************************
 */

package com.etendo.modern.skin;

import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.openbravo.dal.core.OBContext;
import org.openbravo.dal.service.OBDal;
import org.openbravo.erpCommon.businessUtility.Preferences;
import org.openbravo.erpCommon.security.SignInProvider;
import org.openbravo.erpCommon.utility.OBVersion;
import org.openbravo.erpCommon.utility.PropertyException;
import org.openbravo.erpCommon.utility.PropertyNotFoundException;
import org.openbravo.model.ad.module.Module;
import org.openbravo.model.ad.system.Client;

/**
 * Puts the login stylesheet and script on the login page without touching core.
 * <p>
 * The login page is not served by the kernel: {@code org.openbravo.erpCommon.security.Login} renders
 * {@code Login.html} through XmlEngine, and that page loads two stylesheets of its own and none of
 * the application bundles. So {@code SkinComponentProvider}, which registers everything else this
 * module ships, has no way to reach it, and the only documented seam into the page is this one -
 * {@code Login} injects {@code Instance<SignInProvider>} and writes every provider's HTML into the
 * {@code sign-in} parameter, which {@code Login.xml} declares and {@code Login.html} anchors on a
 * {@code <DIV id="sign-in">}. Nothing is escaped on the way, so the markup arrives as written.
 * <p>
 * The seam is named for alternative sign-in buttons, which is what it was built for, and a
 * stylesheet is not one. It is used here because the alternative is editing a core template, which
 * a core refresh silently reverts. Two elements go through it: a link to the stylesheet, which draws
 * the new UI's login card, and a script, which adds what a stylesheet cannot (labels, the show
 * password toggle, the subtitle and the version line). Neither carries data of its own beyond the
 * core version, and neither makes a request beyond fetching its file.
 * <p>
 * Two consequences follow from where the anchor sits, and the stylesheet and script handle both. The
 * link lands in the body rather than the head, after the page's inline {@code <style>}, so it wins
 * on order rather than on specificity - and it arrives late enough that the stock page paints first.
 * And the script runs before the rest of the page is parsed, so it waits for
 * {@code DOMContentLoaded}.
 * <p>
 * The page runs before authentication, so there is no client, organization, role or user to resolve
 * {@code ETMSK_Enabled} or {@code ETMSK_Theme} against. Only the system level applies: with
 * {@code ETMSK_Enabled = N} for the whole system the page is Classic's (ETP-6931, LOGIN-6). It is read
 * on every request, as core's own {@code Login} reads {@code ForcedLoginURL}, so a change needs no
 * restart. The login theme is otherwise global and fixed, and the stylesheet says so at the top.
 * <p>
 * Both URLs carry the module version, so a browser does not keep an old login file beside a new one
 * after an upgrade (ETP-6931, LOGIN-10).
 * <p>
 * To withdraw it: delete this class. The page returns to stock and nothing else in the module refers
 * to it.
 * <p>
 * No CDI scope annotation, for the same reason as {@link SkinComponentProvider}: the package moves
 * from {@code javax} to {@code jakarta} in Etendo 27. The login servlet gets a new instance for each
 * request, so the markup is kept in a static field.
 */
public class LoginSignInProvider implements SignInProvider {

  private static final Logger log = LogManager.getLogger();

  /**
   * Relative to the login servlet at {@code /security/Login}, the same form the page's own two
   * stylesheet links already use.
   */
  static final String STYLESHEET = "../web/com.etendo.modern.skin/css/etendo-skin-login.css";

  /** Relative to the login servlet, like {@link #STYLESHEET}. */
  static final String SCRIPT = "../web/com.etendo.modern.skin/js/etendo-skin-login.js";

  /** Characters a version label may keep on its way into an attribute; anything else is dropped. */
  private static final String UNSAFE_IN_VERSION = "[^0-9A-Za-z. _-]";

  /** This module, for its version. */
  private static final String MODULE_ID = "82257866FAE7421381C9A5FC45C2D76D";

  private static volatile String html;

  /**
   * The same markup for every request, built once, unless the skin is off for the whole system. It
   * takes no argument and touches no request state, so there is nothing here for a caller to
   * influence. The values in it are the core and module versions, read once per JVM.
   */
  @Override
  public String getLoginPageSignInHTMLCode() {
    if (!enabledForSystem()) {
      return "";
    }
    String result = html;
    if (result == null) {
      result = build(coreVersion(), moduleVersion());
      html = result;
    }
    return result;
  }

  static String build(String version, String moduleVersion) {
    String safeVersion = version == null ? "" : version.replaceAll(UNSAFE_IN_VERSION, "");
    String query = moduleVersion == null || moduleVersion.isEmpty() ? ""
        : "?v=" + moduleVersion.replaceAll("[^0-9A-Za-z.]", "");
    return "<link rel=\"stylesheet\" type=\"text/css\" href=\"" + STYLESHEET + query + "\">"
        + "<script type=\"text/javascript\" id=\"etskin-login\" src=\"" + SCRIPT + query
        + "\" data-version=\"" + safeVersion + "\"></script>";
  }

  /**
   * {@code ETMSK_Enabled} at system level. A missing or unreadable preference keeps the skin, which
   * is what the module ships with.
   */
  private static boolean enabledForSystem() {
    try {
      return !"N".equals(Preferences.getPreferenceValue("ETMSK_Enabled", true, (Client) null, null,
          null, null, null));
    } catch (PropertyNotFoundException e) {
      return true;
    } catch (PropertyException | RuntimeException e) {
      log.warn("Etendo Modern Skin: could not read ETMSK_Enabled for the login page", e);
      return true;
    }
  }

  private static String moduleVersion() {
    OBContext.setAdminMode(true);
    try {
      Module module = OBDal.getInstance().get(Module.class, MODULE_ID);
      return module == null ? "" : module.getVersion();
    } catch (RuntimeException e) {
      log.warn("Etendo Modern Skin: the login files carry no version", e);
      return "";
    } finally {
      OBContext.restorePreviousMode();
    }
  }

  /**
   * The core version shown in the footer, as the new UI shows its own. A failure costs the version
   * line and nothing else: the page must render whatever happens here.
   */
  private static String coreVersion() {
    try {
      return OBVersion.getInstance().getVersionNumber();
    } catch (RuntimeException | ExceptionInInitializerError e) {
      log.warn("Etendo Modern Skin: the login page shows no version", e);
      return "";
    }
  }
}
