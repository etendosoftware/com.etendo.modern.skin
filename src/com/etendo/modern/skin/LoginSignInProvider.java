/*
 *************************************************************************
 * Copyright (C) 2026 Futit Services S.L.
 * Licensed under the Openbravo Public License version 1.1.
 * You may obtain a copy of the License at
 * http://www.openbravo.com/legal/license.html
 ************************************************************************
 */

package com.etendo.modern.skin;

import javax.enterprise.context.ApplicationScoped;

import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.openbravo.erpCommon.security.SignInProvider;
import org.openbravo.erpCommon.utility.OBVersion;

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
 * Nothing here is configurable. The page runs before authentication, so there is no client,
 * organization, role or user to resolve {@code ETMSK_Enabled} or {@code ETMSK_Theme} against, and
 * asking would mean a database read on an anonymous request. The login theme is therefore global
 * and fixed, and the stylesheet says so at the top.
 * <p>
 * To withdraw it: delete this class. The page returns to stock and nothing else in the module refers
 * to it.
 */
@ApplicationScoped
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

  private volatile String html;

  /**
   * The same markup for every request, built once. It takes no argument and touches no request
   * state, so there is nothing here for a caller to influence. The one value in it is the core
   * version, which {@link OBVersion} reads once per JVM and caches.
   */
  @Override
  public String getLoginPageSignInHTMLCode() {
    String result = html;
    if (result == null) {
      result = build(coreVersion());
      html = result;
    }
    return result;
  }

  static String build(String version) {
    String safeVersion = version == null ? "" : version.replaceAll(UNSAFE_IN_VERSION, "");
    return "<link rel=\"stylesheet\" type=\"text/css\" href=\"" + STYLESHEET + "\">"
        + "<script type=\"text/javascript\" id=\"etskin-login\" src=\"" + SCRIPT
        + "\" data-version=\"" + safeVersion + "\"></script>";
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
