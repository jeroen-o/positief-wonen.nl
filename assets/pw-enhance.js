/*!
 * Positief Wonen – statische site-verbeteringen
 * - Alle formulieren worden per e-mail verstuurd naar info@positiefwonen.nl (via FormSubmit)
 * - Formulieren met meerdere stappen werken volledig in de browser
 * - Toegankelijke validatie (WCAG 2.2 AA): foutoverzicht, aria-invalid, aria-describedby, focusbeheer
 * - Kleine toegankelijkheidsverbeteringen (nieuw-venster-melding, mobiel menu)
 */
(function () {
  'use strict';

  var MAIL_TO = 'info@positiefwonen.nl';
  var ENDPOINT = 'https://formsubmit.co/ajax/' + MAIL_TO;

  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function txt(el) {
    if (!el) return '';
    var c = el.cloneNode(true);
    Array.prototype.forEach.call(c.querySelectorAll('.pw-newwin, .screen-reader-text, .sr-only, .gfield_required'), function (n) { n.remove(); });
    return (c.textContent || '').replace(/\s+/g, ' ').replace(/\*/g, '').trim();
  }

  function isVisible(el) {
    if (!el) return false;
    if (el.type === 'hidden') return false;
    var node = el;
    while (node && node !== document.body) {
      var cs = window.getComputedStyle(node);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      if (node.classList && node.classList.contains('gform_validation_container')) return false;
      node = node.parentElement;
    }
    return true;
  }

  /* ---------- Velden en labels ---------- */
  function fieldWrap(input) { return input.closest('.gfield') || input.parentElement; }

  function fieldLabel(input) {
    var wrap = fieldWrap(input);
    var main = wrap ? (wrap.querySelector('.gfield_label .gform-field-label__text') || wrap.querySelector('.gfield_label')) : null;
    var mainText = txt(main);
    var own = input.id ? document.querySelector('label[for="' + input.id + '"]') : null;
    var ownText = txt(own);
    if (input.type === 'checkbox' || input.type === 'radio') return mainText || ownText || input.name;
    if (own && wrap && own !== main && ownText && mainText && ownText !== mainText) return mainText + ' – ' + ownText;
    return ownText || mainText || input.getAttribute('aria-label') || input.placeholder || input.name;
  }

  function isRequired(input) {
    if (input.required || input.getAttribute('aria-required') === 'true') return true;
    var wrap = fieldWrap(input);
    return !!(wrap && wrap.classList.contains('gfield_contains_required') && input.type !== 'checkbox' && input.type !== 'radio' && !input.closest('.ginput_complex .ginput_right, .gfield--input-type-address .address_line_2'));
  }

  function controls(scope) {
    return $all('input, select, textarea', scope).filter(function (el) {
      return !/^(hidden|submit|button|image|reset)$/.test(el.type) && !el.disabled && el.name && el.name.indexOf('gform_') !== 0 && el.name !== 'is_submit' && isVisible(el);
    });
  }

  /* ---------- Validatie ---------- */
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function clearErrors(form) {
    $all('.pw-error', form).forEach(function (e) { e.remove(); });
    $all('[aria-invalid="true"]', form).forEach(function (e) {
      e.setAttribute('aria-invalid', 'false');
      var ids = (e.getAttribute('aria-describedby') || '').split(' ').filter(function (id) { return id.indexOf('pw-err-') !== 0; });
      if (ids.length) e.setAttribute('aria-describedby', ids.join(' ')); else e.removeAttribute('aria-describedby');
    });
    $all('.gfield_error', form).forEach(function (e) { e.classList.remove('gfield_error'); });
    var sum = form.querySelector('.pw-error-summary'); if (sum) sum.remove();
  }

  function addError(input, message, errors) {
    var wrap = fieldWrap(input);
    if (wrap.querySelector('.pw-error')) return;
    var id = 'pw-err-' + (input.id || input.name).replace(/[^\w-]/g, '_');
    var p = document.createElement('p');
    p.className = 'pw-error'; p.id = id; p.textContent = message;
    wrap.appendChild(p);
    wrap.classList.add('gfield_error');
    var group = wrap.matches('fieldset') ? $all('input', wrap) : [input];
    group.forEach(function (g) {
      g.setAttribute('aria-invalid', 'true');
      var d = g.getAttribute('aria-describedby');
      g.setAttribute('aria-describedby', (d ? d + ' ' : '') + id);
    });
    errors.push({ input: group[0], label: fieldLabel(input), message: message });
  }

  function validate(scope, form) {
    clearErrors(form);
    var errors = [];
    var seenGroups = {};
    var choiceInputs = $all('input[type=radio], input[type=checkbox]', scope).filter(function (el) { return !isVisible(el) && isVisible(fieldWrap(el)) && !el.closest('.pw-hp'); });
    controls(scope).concat(choiceInputs).forEach(function (el) {
      var label = fieldLabel(el);
      if (el.type === 'checkbox' || el.type === 'radio') {
        var wrap = fieldWrap(el);
        var key = wrap.id || el.name;
        if (seenGroups[key]) return; seenGroups[key] = true;
        if (wrap.classList.contains('gfield_contains_required')) {
          var any = $all('input[type=checkbox], input[type=radio]', wrap).some(function (c) { return c.checked; });
          if (!any) addError(el, 'Maak een keuze bij "' + label + '".', errors);
        }
        return;
      }
      var v = (el.value || '').trim();
      if (isRequired(el) && !v) { addError(el, 'Vul "' + label + '" in.', errors); return; }
      if (v && el.type === 'email' && !EMAIL_RE.test(v)) { addError(el, 'Vul een geldig e-mailadres in, bijvoorbeeld naam@voorbeeld.nl.', errors); return; }
      if (v && /postcode/i.test(label) && !/^\d{4}\s?[a-z]{2}$/i.test(v)) { addError(el, 'Vul een geldige postcode in, bijvoorbeeld 1234 AB.', errors); return; }
      if (v && el.type === 'tel' && v.replace(/[^\d]/g, '').length < 10) { addError(el, 'Vul een geldig telefoonnummer in van minimaal 10 cijfers.', errors); }
    });
    if (errors.length) {
      var sum = document.createElement('div');
      sum.className = 'pw-error-summary'; sum.setAttribute('role', 'alert'); sum.tabIndex = -1;
      var h = document.createElement('p'); h.className = 'pw-error-summary__title';
      h.textContent = errors.length === 1 ? 'Er is 1 fout in het formulier:' : 'Er zijn ' + errors.length + ' fouten in het formulier:';
      var ul = document.createElement('ul');
      errors.forEach(function (e) {
        var li = document.createElement('li'); var a = document.createElement('a');
        a.href = '#' + (e.input.id || ''); a.textContent = e.message;
        a.addEventListener('click', function (ev) { ev.preventDefault(); e.input.focus(); });
        li.appendChild(a); ul.appendChild(li);
      });
      sum.appendChild(h); sum.appendChild(ul);
      form.insertBefore(sum, form.firstChild);
      sum.focus();
    }
    return errors.length === 0;
  }

  /* ---------- Formulieren met stappen ---------- */
  function pages(form) { return $all('.gform_page', form); }
  function currentPage(form) { return pages(form).filter(function (p) { return p.style.display !== 'none'; })[0]; }

  function showPage(form, idx, moveFocus) {
    var ps = pages(form);
    ps.forEach(function (p, i) { p.style.display = i === idx ? '' : 'none'; });
    form.setAttribute('data-pw-page', idx);
    $all('.gf_step', form.closest('.gform_wrapper') || form).forEach(function (s, i) {
      s.classList.toggle('gf_step_active', i === idx);
      if (i === idx) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current');
    });
    var bar = (form.closest('.gform_wrapper') || form).querySelector('.gf_progressbar_percentage');
    if (bar && ps.length) {
      var pct = Math.round(((idx + 1) / ps.length) * 100);
      bar.style.width = pct + '%';
      var s = bar.querySelector('span'); if (s) s.textContent = pct + '%';
    }
    var title = (form.closest('.gform_wrapper') || form).querySelector('.gf_progressbar_title');
    if (title) title.textContent = 'Stap ' + (idx + 1) + ' van ' + ps.length;
    if (moveFocus === false) return;
    var page = ps[idx];
    if (page) { page.setAttribute('tabindex', '-1'); page.focus(); page.scrollIntoView({ block: 'start', behavior: 'auto' }); }
    live(form, 'Stap ' + (idx + 1) + ' van ' + ps.length);
  }

  function live(form, msg) {
    var r = form.querySelector('.pw-live');
    if (!r) { r = document.createElement('p'); r.className = 'pw-live screen-reader-text'; r.setAttribute('aria-live', 'polite'); form.appendChild(r); }
    r.textContent = ''; setTimeout(function () { r.textContent = msg; }, 50);
  }

  /* ---------- Versturen ---------- */
  function collect(form) {
    var data = {};
    $all('input, select, textarea', form).forEach(function (el) {
      if (/^(hidden|submit|button|image|reset|file)$/.test(el.type) || !el.name || el.name.indexOf('gform_') === 0 || el.name === 'is_submit') return;
      // Bij keuzes met afbeeldingen is het invoerveld zelf verborgen: kijk dan naar het veld als geheel
      if (!isVisibleIgnoringPages((el.type === 'checkbox' || el.type === 'radio') ? fieldWrap(el) : el)) return;
      var label = fieldLabel(el);
      var val;
      if (el.type === 'checkbox' || el.type === 'radio') {
        if (!el.checked) return;
        val = txt(document.querySelector('label[for="' + el.id + '"]')) || el.value;
      } else if (el.tagName === 'SELECT') {
        val = el.options[el.selectedIndex] ? el.options[el.selectedIndex].text : el.value;
      } else {
        val = (el.value || '').trim();
      }
      if (!val) return;
      if ((el.type === 'checkbox' || el.type === 'radio') && Object.prototype.hasOwnProperty.call(data, label)) { data[label] += ', ' + val; return; }
      var key = label; var n = 2;
      while (Object.prototype.hasOwnProperty.call(data, key)) { key = label + ' (' + n++ + ')'; }
      data[key] = val;
    });
    return data;
  }

  // Een veld op een (verborgen) eerdere stap telt wel mee; velden die door voorwaardelijke logica verborgen zijn niet.
  function isVisibleIgnoringPages(el) {
    var node = el;
    while (node && node !== document.body) {
      if (node.classList && (node.classList.contains('gform_page') || node.classList.contains('pbreak'))) { node = node.parentElement; continue; }
      var cs = window.getComputedStyle(node);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      if (node.classList && node.classList.contains('gform_validation_container')) return false;
      node = node.parentElement;
    }
    return true;
  }

  function formTitle(form) {
    var w = form.closest('.gform_wrapper');
    var t = w && w.querySelector('.gform_title');
    var page = document.title.split(/\s[-|–]\s/)[0].trim();
    return txt(t) || page || txt(document.querySelector('h1'));
  }

  function send(form) {
    var btn = form.querySelector('[type=submit], .gform_button');
    var data = collect(form);
    var honey = form.querySelector('input[name="_honey"]');
    if (honey && honey.value) return; // spam
    var payload = {
      _subject: 'Websiteformulier: ' + formTitle(form),
      _template: 'table',
      _captcha: 'false',
      Formulier: formTitle(form),
      Pagina: location.href
    };
    Object.keys(data).forEach(function (k) { payload[k] = data[k]; });
    var replyTo = $all('input[type=email]', form).map(function (e) { return e.value.trim(); }).filter(Boolean)[0];
    if (replyTo) payload._replyto = replyTo;

    // Met bijlage(n): gewone POST (multipart) zodat bestanden als bijlage meegaan
    var files = $all('input[type=file]', form).filter(function (f) { return f.files && f.files.length; });
    if (files.length) {
      var nf = document.createElement('form');
      nf.method = 'post'; nf.enctype = 'multipart/form-data'; nf.action = 'https://formsubmit.co/' + MAIL_TO; nf.hidden = true;
      var back = location.href.split('#')[0];
      payload._next = back + (back.indexOf('?') < 0 ? '?' : '&') + 'verzonden=1';
      Object.keys(payload).forEach(function (k) {
        var i = document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = payload[k]; nf.appendChild(i);
      });
      files.forEach(function (f) { f.name = fieldLabel(f) || 'Bijlage'; nf.appendChild(f); });
      document.body.appendChild(nf);
      if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
      HTMLFormElement.prototype.submit.call(nf);
      return;
    }
    if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.dataset.pwLabel = btn.value || btn.textContent; if (btn.value) btn.value = 'Bezig met versturen…'; else btn.textContent = 'Bezig met versturen…'; }
    live(form, 'Het formulier wordt verstuurd.');

    // Geen antwoord binnen 25 seconden: foutmelding tonen in plaats van eindeloos wachten
    Promise.race([fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload)
    }), new Promise(function (_, nee) { setTimeout(function () { nee(new Error('timeout')); }, 25000); })]).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok || String(res.j.success) === 'false') throw new Error(res.j.message || 'Versturen mislukt');
        var wrap = form.closest('.gform_wrapper') || form;
        var box = document.createElement('div');
        box.className = 'pw-confirmation'; box.setAttribute('role', 'status'); box.tabIndex = -1;
        box.innerHTML = '<p class="pw-confirmation__title">Bedankt, je bericht is verstuurd.</p><p>We hebben je gegevens ontvangen en nemen zo snel mogelijk contact met je op.</p>';
        wrap.parentNode.insertBefore(box, wrap);
        wrap.style.display = 'none';
        box.focus();
        if (window.dataLayer) window.dataLayer.push({ event: 'form_submit', form_name: payload.Formulier });
      })
      .catch(function () {
        if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); if (btn.value) btn.value = btn.dataset.pwLabel; else btn.textContent = btn.dataset.pwLabel; }
        clearErrors(form);
        var sum = document.createElement('div');
        sum.className = 'pw-error-summary'; sum.setAttribute('role', 'alert'); sum.tabIndex = -1;
        sum.innerHTML = '<p class="pw-error-summary__title">Het versturen is niet gelukt.</p><p>Probeer het later opnieuw of mail ons via <a href="mailto:' + MAIL_TO + '">' + MAIL_TO + '</a>.</p>';
        form.insertBefore(sum, form.firstChild);
        sum.focus();
      });
  }

  function setupForm(form) {
    if (form.dataset.pwReady) return;
    form.dataset.pwReady = '1';
    form.removeAttribute('target');
    form.setAttribute('action', '#');
    form.setAttribute('novalidate', '');

    // Honeypot tegen spam
    var hp = document.createElement('div');
    hp.className = 'pw-hp'; hp.setAttribute('aria-hidden', 'true');
    hp.innerHTML = '<label>Laat dit veld leeg<input type="text" name="_honey" tabindex="-1" autocomplete="off"></label>';
    form.appendChild(hp);

    var ps = pages(form);
    if (ps.length > 1) showPage(form, 0, false);

    form.addEventListener('click', function (e) {
      var b = e.target.closest('.gform_next_button, .gform_previous_button');
      if (!b || !form.contains(b)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      var idx = pages(form).indexOf(currentPage(form));
      if (b.classList.contains('gform_next_button')) {
        if (!validate(currentPage(form), form)) return;
        showPage(form, idx + 1);
      } else {
        clearErrors(form);
        showPage(form, Math.max(0, idx - 1));
      }
    }, true);

    function trySend() {
      var scope = pages(form).length > 1 ? currentPage(form) : form;
      if (!validate(scope, form)) return;
      send(form);
    }
    // Gravity Forms-handlers uitschakelen: wij valideren en versturen zelf
    $all('.gform_button, .gform_next_button, .gform_previous_button, [type=submit]', form).forEach(function (b) {
      b.removeAttribute('onclick'); b.removeAttribute('onkeypress'); b.onclick = null;
    });
    form.addEventListener('click', function (e) {
      var b = e.target.closest('[type=submit], .gform_button');
      if (!b || !form.contains(b) || b.classList.contains('gform_next_button') || b.classList.contains('gform_previous_button')) return;
      e.preventDefault(); e.stopImmediatePropagation();
      trySend();
    }, true);
    form.addEventListener('submit', function (e) {
      e.preventDefault(); e.stopImmediatePropagation();
      trySend();
    }, true);
    form.submit = trySend;

    // Voorinvullen vanuit URL (bijv. ?soortwoning=Hoekwoning)
    var params = new URLSearchParams(location.search);
    params.forEach(function (value, key) {
      $all('select, input[type=radio]', form).forEach(function (el) {
        if (!new RegExp(key.replace(/[^a-z]/gi, ''), 'i').test(fieldLabel(el).replace(/\s/g, ''))) return;
        var norm = function (v) { return String(v || '').split('|')[0].trim().toLowerCase(); };
        var want = norm(value);
        if (el.tagName === 'SELECT') {
          $all('option', el).forEach(function (o) { if (norm(o.value) === want || norm(o.text) === want) { el.value = o.value; el.dispatchEvent(new Event('change', { bubbles: true })); } });
        } else if (norm(el.value) === want && !el.checked) { el.click(); }
      });
    });
  }

  /* ---------- Algemene toegankelijkheid ---------- */
  function ownText(el) {
    var c = el.cloneNode(true);
    $all('.pw-newwin, .screen-reader-text', c).forEach(function (n) { if (!n.classList.contains('pw-newwin')) return; n.remove(); });
    return (c.textContent || '').replace(/[\uE000-\uF8FF]/g, '').replace(/\s+/g, ' ').trim();
  }

  function guessName(href) {
    return /facebook/i.test(href) ? 'Facebook' : /linkedin/i.test(href) ? 'LinkedIn' : /instagram/i.test(href) ? 'Instagram' : /youtube/i.test(href) ? 'YouTube' : /twitter|x\.com/i.test(href) ? 'X (Twitter)' : /mailto:/i.test(href) ? 'E-mail' : /tel:/i.test(href) ? 'Bellen' : /wa\.me|whatsapp/i.test(href) ? 'WhatsApp' : '';
  }

  function fieldContextLabel(el) {
    // Rekentools: lege labels -> zoek omschrijving in voorgaande velden in dezelfde rij
    var f = el.closest('.fields');
    if (f) {
      var l0 = f.querySelector('label'); if (l0 && txt(l0)) return txt(l0);
      var prev = f.previousElementSibling;
      for (var k = 0; prev && k < 4; k++, prev = prev.previousElementSibling) {
        var pt = txt(prev); if (pt && !prev.querySelector('input:not([type=hidden]), select, textarea')) return pt.slice(0, 120);
      }
    }
    var box = el.closest('.fields, .gfield, .cff-container-field, .form-group, p, li, div');
    for (var i = 0; box && i < 3; i++, box = box.parentElement.closest('.fields, .gfield, div')) {
      var l = box.querySelector('label, legend, .gfield_label');
      if (l && txt(l)) return txt(l);
    }
    return el.placeholder || el.title || el.name || '';
  }

  function a11y() {
    // Lege placeholder-links (href="#") uit de tabvolgorde
    $all('a[href]').filter(function (a) { return /(^|\/)#$/.test(a.getAttribute('href')); }).forEach(function (a) {
      if (!ownText(a) && !a.getAttribute('aria-label') && !a.querySelector('img')) { a.setAttribute('tabindex', '-1'); a.setAttribute('aria-hidden', 'true'); }
    });
    // Focusbare iconen die aria-hidden zijn: zichtbaar maken voor hulpsoftware met een naam
    $all('a[aria-hidden="true"][href], button[aria-hidden="true"]').filter(function (a) { return a.getAttribute('tabindex') !== '-1'; }).forEach(function (a) {
      a.removeAttribute('aria-hidden');
      if (!ownText(a) && !a.getAttribute('aria-label')) a.setAttribute('aria-label', a.getAttribute('title') || guessName(a.getAttribute('href') || '') || 'Link');
    });
    // Formuliervelden zonder label (o.a. rekentools)
    $all('input:not([type=hidden]):not([type=submit]):not([type=button]), select, textarea').forEach(function (el) {
      if (el.closest('.pw-hp')) return;
      var forL = el.id && document.querySelector('label[for="' + el.id + '"]');
      var hasLabel = (forL && txt(forL)) || (el.closest('label') && txt(el.closest('label'))) || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby');
      if (!hasLabel) { var n = fieldContextLabel(el); if (n) el.setAttribute('aria-label', n); }
    });
    $all('[role=listbox]:not([aria-label]):not([aria-labelledby])').forEach(function (lb) { lb.setAttribute('aria-label', fieldContextLabel(lb) || 'Keuzelijst'); });
    // Slider-afbeeldingen die links zijn
    $all('.slide-image, a.avia-slideshow-button').forEach(function (a, i) {
      if (ownText(a) || a.getAttribute('aria-label')) return;
      var img = a.querySelector('img'); var alt = img && (img.getAttribute('alt') || img.getAttribute('title'));
      a.setAttribute('aria-label', alt || ('Dia ' + ((parseInt((a.getAttribute('data-rel') || '').replace(/\D/g, ''), 10)) || (i + 1))));
    });
    // Links/knoppen zonder toegankelijke naam
    $all('a, button').forEach(function (el) {
      if (el.getAttribute('aria-hidden') === 'true' || ownText(el) || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.querySelector('img[alt]:not([alt=""])')) return;
      var t = el.getAttribute('title');
      var href = el.getAttribute('href') || '';
      var guess = t || guessName(href);
      if (el.closest('.av-burger-menu-main, .av-hamburger')) guess = 'Menu';
      if (guess) el.setAttribute('aria-label', guess);
    });
    // Mobiel menu: open/dicht doorgeven aan hulpsoftware
    $all('.av-burger-menu-main > a').forEach(function (a) {
      if (a.dataset.pwMenu) return; a.dataset.pwMenu = '1';
      a.setAttribute('role', 'button');
      a.setAttribute('aria-expanded', 'false');
      a.setAttribute('aria-label', 'Menu');
      var sync = function () {
        var open = /is-active/.test(a.className) || !!document.querySelector('.av-burger-overlay-active, .av-burger-overlay.av-burger-overlay-active') || document.documentElement.classList.contains('av-burger-overlay-active') || document.body.classList.contains('av-burger-overlay-active');
        var ov = document.querySelector('.av-burger-overlay');
        if (ov) { var cs = getComputedStyle(ov); open = open || (cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0); }
        a.setAttribute('aria-expanded', String(open));
      };
      a.addEventListener('click', function () { setTimeout(sync, 600); });
      a.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); a.click(); } });
    });
    // Escape sluit het mobiele menu
    document.addEventListener('keydown', function (e) {
      var a = document.querySelector('.av-burger-menu-main > a');
      if (e.key === 'Escape' && a && a.getAttribute('aria-expanded') === 'true') { a.click(); a.focus(); }
    });
    // Links die een nieuw venster openen
    $all('a[target=_blank]').forEach(function (a) {
      var rel = (a.getAttribute('rel') || '').split(' ');
      ['noopener', 'noreferrer'].forEach(function (r) { if (rel.indexOf(r) < 0) rel.push(r); });
      a.setAttribute('rel', rel.join(' ').trim());
      if (!a.querySelector('.pw-newwin') && !/nieuw (venster|tabblad)/i.test(a.textContent + ' ' + (a.getAttribute('aria-label') || ''))) {
        var s = document.createElement('span'); s.className = 'screen-reader-text pw-newwin'; s.textContent = ' (opent in nieuw venster)';
        a.appendChild(s);
      }
    });
    // Scroll-omlaag-pijl
    $all('.scroll-down-link').forEach(function (a) { if (!a.getAttribute('aria-label')) a.setAttribute('aria-label', 'Scroll naar de inhoud'); });
    // Witte tekst op lichte (gele) achtergrond in prijstabellen -> donkere tekst
    $all('.pricing-table li, .pricing-table td, .pricing-table th').forEach(function (el) {
      var bg = getComputedStyle(el).backgroundColor.match(/\d+/g);
      if (!bg) return;
      var lum = (0.299 * bg[0] + 0.587 * bg[1] + 0.114 * bg[2]) / 255;
      if (lum > 0.6 && /255, 255, 255/.test(getComputedStyle(el).color)) el.style.setProperty('color', '#1a1a1a', 'important');
    });
    // Links in formulierlabels (privacy/voorwaarden): nieuw tabblad i.p.v. pop-up, zodat het vinkje makkelijk aan te tikken is
    $all('.gform_wrapper label a, .cff-form label a, .fields label a').forEach(function (a) {
      a.classList.remove('mfp-iframe', 'lightbox-added'); a.setAttribute('target', '_blank');
      a.setAttribute('href', (a.getAttribute('href') || '').replace(/\?iframe=true$/, ''));
    });
    // Afbeeldingen zonder alt
    $all('img:not([alt])').forEach(function (img) { img.setAttribute('alt', ''); });
    // Iframes zonder titel
    $all('iframe:not([title])').forEach(function (f) {
      var src = f.getAttribute('src') || f.getAttribute('data-src') || '';
      f.setAttribute('title', /youtube|vimeo/i.test(src) ? 'Video' : /maps/i.test(src) ? 'Kaart' : 'Ingesloten inhoud');
    });
  }

  /* ---------- Calculated Fields Form (rekentools) ---------- */
  function setupCffForm(form) {
    if (form.dataset.pwReady) return;
    form.dataset.pwReady = '1';
    form.removeAttribute('target');
    form.setAttribute('action', '#');
    var hp = document.createElement('div');
    hp.className = 'pw-hp'; hp.setAttribute('aria-hidden', 'true');
    hp.innerHTML = '<label>Laat dit veld leeg<input type="text" name="_honey" tabindex="-1" autocomplete="off"></label>';
    form.appendChild(hp);
    // De plugin valideert zelf en roept daarna form.submit() aan: die vangen we af en versturen per e-mail.
    form.submit = function () { send(form); };
    form.addEventListener('submit', function (e) { e.preventDefault(); }, true);
  }

  // Overige formulieren die naar de (niet meer bestaande) WordPress-server posten
  function setupOtherForm(form) {
    if (form.dataset.pwReady || form.getAttribute('role') === 'search' || /search/i.test(form.className + form.id)) return;
    var m = (form.getAttribute('method') || 'get').toLowerCase();
    if (m !== 'post') return;
    setupForm(form);
  }

  function confirmationAfterRedirect() {
    if (!/[?&]verzonden=1\b/.test(location.search)) return;
    var target = document.querySelector('.gform_wrapper, form.cff-form');
    if (!target) return;
    var box = document.createElement('div');
    box.className = 'pw-confirmation'; box.setAttribute('role', 'status'); box.tabIndex = -1;
    box.innerHTML = '<p class="pw-confirmation__title">Bedankt, je bericht is verstuurd.</p><p>We hebben je gegevens ontvangen en nemen zo snel mogelijk contact met je op.</p>';
    target.parentNode.insertBefore(box, target);
    target.style.display = 'none';
    box.focus();
  }


  // Energielabel bestellen: de basisprijs hangt af van het woonoppervlak. Op de WordPress-site vult de
  // BAG-koppeling dat veld; statisch werkt die niet, dus de klant vult het zelf in.
  function setupEnergielabelPrijs() {
    var inp = document.getElementById('input_1_38');
    if (!inp || inp.dataset.pwOpp) return;
    inp.dataset.pwOpp = '1';
    var veld = document.getElementById('field_1_38');
    if (veld) { veld.classList.remove('gf_readonly'); veld.style.display = 'block'; }
    inp.readOnly = false; inp.removeAttribute('readonly');
    inp.setAttribute('inputmode', 'numeric'); inp.setAttribute('autocomplete', 'off');
    var lab = document.querySelector('#gfield_label_1_38 .gform-field-label__text');
    if (lab) lab.textContent = 'Woonoppervlak in m²';
    if (!document.getElementById('pw-opp-hint')) {
      var hint = document.createElement('div');
      hint.className = 'gfield_description'; hint.id = 'pw-opp-hint';
      hint.textContent = 'Het gebruiksoppervlak staat op je WOZ-beschikking of op wozwaardeloket.nl. De prijs van het energielabel hangt hiervan af.';
      inp.parentNode.appendChild(hint);
      inp.setAttribute('aria-describedby', ((inp.getAttribute('aria-describedby') || '') + ' pw-opp-hint').trim());
    }
    function herbereken() {
      if (window.jQuery) jQuery(inp).trigger('change');
      if (window.gformCalculateTotalPrice) try { gformCalculateTotalPrice(1); } catch (e) {}
    }
    inp.addEventListener('input', function () { clearTimeout(inp._t); inp._t = setTimeout(herbereken, 300); });
  }


  // Sticky navigatie: header blijft bovenin staan. #wrap_all heeft overflow:hidden, dus
  // position:sticky werkt niet; daarom fixed + een spacer die de ruimte vasthoudt.
  function stickyHeader() {
    var header = document.getElementById('header');
    if (!header || header.dataset.pwSticky) return;
    header.dataset.pwSticky = '1';
    var root = document.documentElement;
    // Transparante header boven de hero gaf onvoldoende contrast (groene menutekst op foto, 1.4.3):
    // de header is daarom altijd wit en de hero schuift eronder.
    var transparant = false;
    header.classList.remove('av_header_transparency');
    root.classList.remove('html_header_transparency');
    var spacer = document.createElement('div');
    spacer.className = 'pw-header-spacer'; spacer.setAttribute('aria-hidden', 'true');
    header.parentNode.insertBefore(spacer, header);
    function maat() {
      root.classList.remove('pw-sticky');
      var inFlow = getComputedStyle(header).position !== 'absolute';
      var h = header.offsetHeight;
      root.classList.add('pw-sticky');
      spacer.style.height = inFlow ? h + 'px' : '0px';
      root.style.setProperty('--pw-header-h', (header.offsetHeight || h) + 'px');
    }
    var bezig = false;
    function scroll() {
      bezig = false;
      var gescrold = (window.pageYOffset || root.scrollTop || document.body.scrollTop) > 10;
      root.classList.toggle('pw-scrolled', gescrold);
      if (transparant) {
        header.classList.toggle('av_header_transparency', !gescrold);
        root.classList.toggle('html_header_transparency', !gescrold);
      }
      root.style.setProperty('--pw-header-h', header.offsetHeight + 'px');
    }
    function opScroll() { if (!bezig) { bezig = true; requestAnimationFrame(scroll); } }
    maat(); scroll();
    window.addEventListener('scroll', opScroll, { passive: true });
    document.body.addEventListener('scroll', opScroll, { passive: true });
    window.addEventListener('resize', function () { clearTimeout(spacer._t); spacer._t = setTimeout(function () { maat(); scroll(); }, 150); });
    window.addEventListener('load', function () { maat(); scroll(); });
  }


  // Zwevende belknop niet onder de cookiebalk laten verdwijnen
  function cookieOffset() {
    var bar = document.querySelector('.avia-cookie-consent'), root = document.documentElement;
    var zichtbaar = bar && getComputedStyle(bar).display !== 'none' && getComputedStyle(bar).visibility !== 'hidden' && bar.getBoundingClientRect().height > 0 && !bar.classList.contains('cookiebar-hidden');
    root.classList.toggle('pw-cookiebar', !!zichtbaar);
    if (zichtbaar) root.style.setProperty('--pw-cookie-h', Math.round(bar.getBoundingClientRect().height) + 'px');
  }

  function init() {
    confirmationAfterRedirect();
    $all('form[id^="gform_"], .gform_wrapper form').forEach(setupForm);
    $all('form.cff-form').forEach(setupCffForm);
    setupEnergielabelPrijs();
    $all('form').forEach(setupOtherForm);
    stickyHeader();
    cookieOffset();
    document.addEventListener('click', function () { setTimeout(cookieOffset, 400); });
    window.addEventListener('resize', cookieOffset);
    a11y();
    // Plugins (rekentools, cookiebanner) bouwen later nog elementen op: opnieuw nalopen
    var t;
    new MutationObserver(function () { clearTimeout(t); t = setTimeout(function () { a11y(); cookieOffset(); }, 250); }).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('load', function () { setTimeout(a11y, 300); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
