/*
 *************************************************************************
 * Copyright (C) 2026 Futit Services S.L.
 * Licensed under the Openbravo Public License version 1.1.
 * You may obtain a copy of the License at
 * http://www.openbravo.com/legal/license.html
 ************************************************************************
 */

/*
 * Etendo Modern Skin - login page.
 *
 * Put on the login page by LoginSignInProvider next to etendo-skin-login.css, and nowhere else: it
 * is not in the kernel bundle (SkinComponentProvider does not list it) and it reads no OB global,
 * because the login page loads none. It adds what the new UI's login has and a stylesheet cannot
 * draw: real <label> elements over the fields (pseudo element text is not announced), a glyph box
 * per field, the show password toggle, the subtitle, and the version line in the footer. It also
 * puts the new UI's words on the heading, the button and the sign-in divider.
 *
 * Everything it does is additive and keyed on ids login.js already depends on, so a core change
 * that breaks it leaves the page as the stylesheet alone draws it. It submits nothing, reads no
 * field value and sends no request; login.js keeps doing all of that.
 *
 * The texts are English, as the rest of Login.html is: the page runs before there is a session, so
 * there is no language to translate them into.
 */
(function () {
  var TEXT = {
    title: 'Log In',
    subtitle: 'Enter your username and password to continue.',
    expiredTitle: 'Change Password',
    expiredSubtitle: 'Your password has expired. Enter a new one to continue.',
    submit: 'Log In',
    divider: 'Or continue with',
    version: 'Version: ',
    show: 'Show password',
    hide: 'Hide password'
  };

  // The user field's placeholder is "User Name"; the new UI's label is "Username". The password
  // fields take their label from the placeholder, which login.js rewrites to "Confirm Password"
  // when an expired password has to be replaced.
  function labelText(input) {
    return input.id === 'user' ? 'Username' : input.getAttribute('placeholder') || '';
  }

  function el(tag, className) {
    var node = document.createElement(tag);
    node.className = className;
    return node;
  }

  function dressField(input) {
    var field = el('span', 'etskin-login-field');
    var icon = el('span', 'etskin-login-icon' + (input.type === 'password' ? ' etskin-login-icon-lock' : ''));
    var label = el('label', 'etskin-login-label');
    var reveal;

    label.htmlFor = input.id;
    label.appendChild(document.createTextNode(labelText(input)));
    input.setAttribute('aria-required', 'true');
    icon.setAttribute('aria-hidden', 'true');

    input.parentNode.insertBefore(label, input);
    input.parentNode.insertBefore(field, input);
    field.appendChild(icon);
    field.appendChild(input);

    if (input.type === 'password') {
      // Out of the tab order, as in the new UI: Tab goes from the field to the button.
      reveal = el('button', 'etskin-login-reveal');
      reveal.type = 'button';
      reveal.tabIndex = -1;
      /*
       * tabIndex is not enough on this page: Core's windowKeyboard.js moves the focus itself on Tab
       * and Enter, and takes every BUTTON as focusable. Its hook for custom elements keeps the eye out
       * of that walk, so Tab goes from User Name to Password and from Password to Log In, and Enter
       * never lands on the eye (ETP-6931, LOGIN-1, LOGIN-2).
       */
      reveal.focusLogic = function (action) {
        return action === 'mustBeIgnored' || action === 'mustBeJumped';
      };
      reveal.setAttribute('aria-pressed', 'false');
      reveal.setAttribute('aria-label', TEXT.show);
      reveal.addEventListener('click', function () {
        var shown = input.type === 'password';
        input.type = shown ? 'text' : 'password';
        reveal.setAttribute('aria-pressed', shown ? 'true' : 'false');
        reveal.setAttribute('aria-label', shown ? TEXT.hide : TEXT.show);
        // Through Core when it is there: its mousedown made the eye its focused element, and Enter in
        // the field only logs in once Core knows the field has the focus again (LOGIN-3).
        if (typeof window.setWindowElementFocus === 'function') {
          window.setWindowElementFocus(input);
        } else {
          input.focus();
        }
      });
      field.appendChild(reveal);
    }

    if (window.MutationObserver) {
      new MutationObserver(function () {
        label.firstChild.nodeValue = labelText(input);
        markHidden(input);
      }).observe(input, { attributes: true, attributeFilter: ['placeholder', 'style'] });
    }
    markHidden(input);
  }

  /*
   * login.js hides a field with an inline display: none (the new password until it is needed, the
   * user name when a password has expired). The stylesheet hides the whole row with :has(), which
   * browsers before Chrome 105 and Firefox 121 do not know; the class does the same for them
   * (ETP-6931, LOGIN-9).
   */
  function markHidden(input) {
    var row = input.parentNode && input.parentNode.parentNode;
    var hidden = input.style.display === 'none';
    if (!row || row.tagName !== 'DD') {
      return;
    }
    row.className = row.className.replace(/(^|\s)etskin-login-hidden(?=\s|$)/g, '') +
      (hidden ? ' etskin-login-hidden' : '');
  }

  // An expired password hides the user name and asks for a new password: the card says so instead
  // of asking for a user name it no longer shows (ETP-6931, LOGIN-5).
  function followExpired(heading, subtitle) {
    var user = document.getElementById('user');
    function sync() {
      var expired = !!user && user.style.display === 'none';
      setText(heading, expired ? TEXT.expiredTitle : TEXT.title);
      setText(subtitle, expired ? TEXT.expiredSubtitle : TEXT.subtitle);
    }
    sync();
    if (user && window.MutationObserver) {
      new MutationObserver(sync).observe(user, { attributes: true, attributeFilter: ['style'] });
    }
  }

  function setText(node, text) {
    if (node) {
      node.textContent = text;
    }
  }

  function dress() {
    var heading = document.querySelector('#layout h1');
    var subtitle;
    var footer = document.querySelector('#layout .footer');
    var marker = document.getElementById('etskin-login');
    var version = marker && marker.getAttribute('data-version');
    var line;
    var ids = ['user', 'newPass', 'password'];
    var i;
    var input;

    if (!document.getElementById('frmFormulario')) {
      return;
    }

    for (i = 0; i < ids.length; i++) {
      input = document.getElementById(ids[i]);
      if (input) {
        dressField(input);
      }
    }

    if (heading) {
      setText(heading, TEXT.title);
      subtitle = el('p', 'etskin-login-subtitle');
      subtitle.appendChild(document.createTextNode(TEXT.subtitle));
      heading.parentNode.insertBefore(subtitle, heading.nextSibling);
      followExpired(heading, subtitle);
    }

    setText(document.getElementById('buttonOK'), TEXT.submit);
    setText(document.querySelector('#sign-in .sso-divider span'), TEXT.divider);

    if (footer && version) {
      line = el('p', 'etskin-login-version');
      line.appendChild(document.createTextNode(TEXT.version + version));
      footer.appendChild(line);
    }

    document.documentElement.className += ' etskin-login-ready';
  }

  // This script sits in #sign-in, before the footer and possibly before another provider's markup.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', dress);
  } else {
    dress();
  }
}());
