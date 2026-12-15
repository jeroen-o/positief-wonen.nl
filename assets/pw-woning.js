/*
 * Positief Wonen – woninggegevens (BAG) en voorinvullen van formulieren
 *
 * 1. Voorinvullen: wat een bezoeker in een formulier invult (naam, e-mail, telefoon, adres, soort woning)
 *    wordt in sessionStorage bewaard en vult andere formulieren op de site vooraf in. sessionStorage
 *    verdwijnt zodra het tabblad sluit; de bezoeker kan het ook zelf wissen. Berichten, bijlagen en
 *    vinkjes worden nooit bewaard.
 * 2. Woninggegevens: na postcode + huisnummer zoekt het script het adres op in de Basisregistratie
 *    Adressen en Gebouwen (BAG) via PDOK (openbare overheidsdienst, geen sleutel nodig) en toont
 *    bouwjaar, woonoppervlak, gebruiksdoel, perceel en een luchtfoto met de omtrek van het pand.
 *    Lege velden (straat, woonplaats, bouwjaar, woonoppervlak) worden ingevuld.
 */
(function () {
  'use strict';

  var OPSLAG = 'pw-gegevens';
  var LOCATIESERVER = 'https://api.pdok.nl/bzk/locatieserver/search/v3_1/free';
  var BAG_WFS = 'https://service.pdok.nl/lv/bag/wfs/v2_0';
  var LUCHTFOTO = 'https://service.pdok.nl/hwh/luchtfotorgb/wms/v1_0';

  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function tekst(el) {
    if (!el) return '';
    var c = el.cloneNode(true);
    $all('.screen-reader-text, .pw-newwin, .gfield_required, .sr-only', c).forEach(function (n) { n.remove(); });
    return (c.textContent || '').replace(/\s+/g, ' ').replace(/\*/g, '').trim();
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function getal(n) { return Number(n).toLocaleString('nl-NL'); }

  // ---------- Velden herkennen ----------
  // sleutel: [patroon op label, autocomplete-waarde]
  var VELDEN = [
    ['voornaam', /^voornaam$/, 'given-name'],
    ['tussenvoegsel', /^tussenvoegsel$/, 'additional-name'],
    ['achternaam', /^achternaam$/, 'family-name'],
    ['naam', /^(naam|je naam|contactpersoon)$/, 'name'],
    ['email', /^e-?mail(adres)?$/, 'email'],
    ['telefoon', /^telefoon(nummer)?$/, 'tel'],
    ['postcode', /^postcode$/, 'postal-code'],
    ['huisnummer', /^huisnummer$/, ''],
    ['toevoeging', /^(huisnummer )?toevoeging$/, ''],
    ['straat', /^straat(naam)?$/, 'address-line1'],
    ['woonplaats', /^(woon)?plaats$/, 'address-level2'],
    ['adres', /^adres$/, 'street-address'],
    ['bouwjaar', /^bouwjaar$/, ''],
    ['woonoppervlak', /woonoppervlak/, ''],
    ['bagadres', /^opname ?adres volgens bag$/, '']
  ];
  var BEWAREN = ['voornaam', 'tussenvoegsel', 'achternaam', 'naam', 'email', 'telefoon', 'postcode', 'huisnummer', 'toevoeging', 'straat', 'woonplaats', 'soortwoning'];

  function labelVan(input) {
    var own = input.id ? document.querySelector('label[for="' + input.id + '"]') : null;
    var t = tekst(own);
    if (!t) {
      var w = input.closest('.gfield');
      t = tekst(w && (w.querySelector('.gfield_label .gform-field-label__text') || w.querySelector('.gfield_label')));
    }
    return t.toLowerCase().replace(/\s*\(\d+\)$/, '').trim();
  }
  function sleutelVan(input) {
    if (input.type === 'email' && !/partner|klant/.test(labelVan(input))) return 'email';
    var l = labelVan(input);
    for (var i = 0; i < VELDEN.length; i++) if (VELDEN[i][1].test(l)) return VELDEN[i][0];
    return null;
  }
  function velden(form) {
    var uit = {};
    $all('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=submit]):not([type=button]), textarea', form).forEach(function (el) {
      if (el.name === '_honey' || el.readOnly && !/woonoppervlak/.test(labelVan(el))) return;
      var k = sleutelVan(el);
      if (!k) return;
      (uit[k] = uit[k] || []).push(el);
    });
    return uit;
  }
  function soortWoningGroep(form) {
    return $all('.gfield', form).filter(function (w) {
      return /^soort woning$/i.test(tekst(w.querySelector('.gfield_label .gform-field-label__text') || w.querySelector('.gfield_label'))) && w.querySelector('input[type=radio]');
    })[0] || null;
  }

  // ---------- Opslag ----------
  function lees() { try { return JSON.parse(sessionStorage.getItem(OPSLAG)) || {}; } catch (e) { return {}; } }
  function schrijf(d) { try { sessionStorage.setItem(OPSLAG, JSON.stringify(d)); } catch (e) {} }
  function wis() { try { sessionStorage.removeItem(OPSLAG); } catch (e) {} }

  function zet(el, waarde) {
    if (!el || waarde == null || waarde === '') return false;
    el.value = waarde;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    if (window.jQuery) jQuery(el).trigger('change');
    return true;
  }
  function volledigeNaam(d) {
    return [d.voornaam, d.tussenvoegsel, d.achternaam].filter(Boolean).join(' ');
  }

  function voorinvullen(form) {
    var d = lees(), v = velden(form), gevuld = [];
    if (!d.naam && d.voornaam) d.naam = volledigeNaam(d);
    if (!d.voornaam && d.naam) {
      var delen = d.naam.split(' ');
      d.voornaam = delen.shift();
      d.achternaam = delen.join(' ');
    }
    // "12B" of "12-2" splitsen in huisnummer + toevoeging; "62" blijft 62
    var hn = /^(\d+)(?:\s*-\s*([a-zA-Z0-9]+)|\s*([a-zA-Z][a-zA-Z0-9]*))$/.exec(String(d.huisnummer || '').trim());
    if (hn && v.toevoeging) { d = Object.assign({}, d, { huisnummer: hn[1], toevoeging: d.toevoeging || (hn[2] || hn[3]).toUpperCase() }); }
    Object.keys(v).forEach(function (k) {
      if (BEWAREN.indexOf(k) < 0) return;
      v[k].forEach(function (el) {
        if (!el.value && d[k] && zet(el, d[k])) { el.dataset.pwVoorIngevuld = '1'; gevuld.push(el); }
      });
    });
    var g = soortWoningGroep(form);
    if (g && d.soortwoning && !g.querySelector('input:checked')) {
      var r = $all('input[type=radio]', g).filter(function (x) { return x.value.split('|')[0] === d.soortwoning; })[0];
      if (r) { r.checked = true; r.dispatchEvent(new Event('click', { bubbles: true })); if (window.jQuery) jQuery(r).trigger('click').trigger('change'); gevuld.push(r); }
    }
    if (gevuld.length) melding(form, gevuld);
  }

  function melding(form, gevuld) {
    if (form.querySelector('.pw-voorinvul')) return;
    var m = document.createElement('div');
    m.className = 'pw-voorinvul'; m.setAttribute('role', 'status');
    m.innerHTML = 'We hebben dit formulier alvast ingevuld met de gegevens die je eerder op deze site invulde. ' +
      '<button type="button" class="pw-linkknop">Gegevens wissen</button>';
    m.querySelector('button').addEventListener('click', function () {
      wis();
      gevuld.forEach(function (el) {
        if (el.type === 'radio') el.checked = false;
        else if (el.dataset.pwVoorIngevuld) { el.value = ''; el.dispatchEvent(new Event('change', { bubbles: true })); }
      });
      m.textContent = 'Je gegevens zijn gewist van dit apparaat.';
      var eerste = gevuld.filter(function (el) { return el.type !== 'radio'; })[0];
      if (eerste) eerste.focus();
    });
    var doel = form.querySelector('.gform_body, .gform-body') || form;
    doel.insertBefore(m, doel.firstChild);
  }

  function onthouden(form) {
    var t;
    function opslaan() {
      var d = lees(), v = velden(form);
      Object.keys(v).forEach(function (k) {
        if (BEWAREN.indexOf(k) < 0) return;
        var w = v[k].map(function (el) { return el.value.trim(); }).filter(Boolean)[0];
        if (w) d[k] = w;
      });
      if (d.voornaam && d.achternaam && !v.naam) d.naam = volledigeNaam(d);
      var g = soortWoningGroep(form), c = g && g.querySelector('input:checked');
      if (c) d.soortwoning = c.value.split('|')[0];
      schrijf(d);
    }
    form.addEventListener('input', function () { clearTimeout(t); t = setTimeout(opslaan, 400); });
    form.addEventListener('change', function () { clearTimeout(t); t = setTimeout(opslaan, 100); });
    form.addEventListener('keyup', function () { clearTimeout(t); t = setTimeout(opslaan, 400); });
    form.addEventListener('focusout', function () { clearTimeout(t); t = setTimeout(opslaan, 100); });
  }

  // WCAG 1.3.5: doel van invoervelden kenbaar maken
  function autocomplete(form) {
    var v = velden(form);
    VELDEN.forEach(function (def) {
      if (!def[2] || !v[def[0]]) return;
      v[def[0]].forEach(function (el) { if (!el.getAttribute('autocomplete') || el.getAttribute('autocomplete') === 'on') el.setAttribute('autocomplete', def[2]); });
    });
  }

  // ---------- BAG ----------
  var cache = {};
  function json(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  function rdPunt(wkt) { var m = /POINT\(([\d.]+) ([\d.]+)\)/.exec(wkt || ''); return m ? [parseFloat(m[1]), parseFloat(m[2])] : null; }
  function wfs(type, p, marge) {
    var b = [p[0] - marge, p[1] - marge, p[0] + marge, p[1] + marge].join(',');
    return json(BAG_WFS + '?service=WFS&version=2.0.0&request=GetFeature&typeNames=bag:' + type +
      '&outputFormat=application/json&srsName=EPSG:28992&count=20&bbox=' + b + ',EPSG:28992')
      .then(function (d) { return d.features || []; });
  }

  function zoekWoning(postcode, huisnummer, toevoeging) {
    var nr = /^(\d+)\s*-?\s*([a-zA-Z0-9]*)$/.exec(String(huisnummer).trim());
    if (!nr) return Promise.reject(new Error('huisnummer'));
    var extra = (nr[2] || toevoeging || '').replace(/[\s-]/g, '').toUpperCase();
    var pc = postcode.replace(/\s/g, '').toUpperCase();
    var sleutel = pc + '|' + nr[1] + '|' + extra;
    if (cache[sleutel]) return cache[sleutel];
    var url = LOCATIESERVER + '?fq=type:adres&fq=postcode:' + encodeURIComponent(pc) + '&fq=huisnummer:' + nr[1] + '&rows=50' +
      '&fl=weergavenaam,straatnaam,huis_nlt,huisnummer,huisletter,huisnummertoevoeging,postcode,woonplaatsnaam,gemeentenaam,buurtnaam,wijknaam,centroide_rd,adresseerbaarobject_id,gekoppeld_perceel';
    cache[sleutel] = json(url).then(function (d) {
      var docs = (d.response && d.response.docs) || [];
      if (!docs.length) throw new Error('niet gevonden');
      var exact = docs.filter(function (x) { return (x.huis_nlt || '').replace(/[\s-]/g, '').toUpperCase() === nr[1] + extra; })[0];
      var adr = exact || docs.filter(function (x) { return String(x.huis_nlt) === nr[1]; })[0] || docs[0];
      var p = rdPunt(adr.centroide_rd);
      return wfs('verblijfsobject', p, 0.5).then(function (vbos) {
        var vbo = (vbos.filter(function (f) { return f.properties.identificatie === adr.adresseerbaarobject_id; })[0] || vbos[0] || {}).properties || {};
        return wfs('pand', p, 0.5).then(function (panden) {
          var pid = String(vbo.pandidentificatie || '').split(',')[0].trim();
          var pand = panden.filter(function (f) { return f.properties.identificatie === pid; })[0] || panden[0] || null;
          return { adres: adr, vbo: vbo, pand: pand, punt: p, meerdere: !exact && docs.length > 1 };
        });
      });
    });
    cache[sleutel].catch(function () { delete cache[sleutel]; });
    return cache[sleutel];
  }

  function tip(bouwjaar) {
    if (!bouwjaar) return '';
    if (bouwjaar < 1930) return 'Woningen van vóór 1930 hebben vaak massieve muren zonder spouw. Dak- en vloerisolatie en isolatieglas leveren dan meestal het meeste op.';
    if (bouwjaar < 1975) return 'Woningen uit deze periode hebben vaak een spouwmuur zonder isolatie. Spouwmuurisolatie is dan meestal een snelle en betaalbare besparing.';
    if (bouwjaar < 1992) return 'Woningen uit deze periode zijn vaak gedeeltelijk geïsoleerd. Extra dak- of vloerisolatie en HR++-glas kunnen nog veel schelen.';
    return 'Woningen van na 1992 zijn meestal redelijk goed geïsoleerd. Kijk vooral naar een (hybride) warmtepomp en zonnepanelen.';
  }

  function luchtfoto(w) {
    var g = w.pand && w.pand.geometry, ring = g && (g.type === 'Polygon' ? g.coordinates[0] : g.type === 'MultiPolygon' ? g.coordinates[0][0] : null);
    var minx, maxx, miny, maxy;
    if (ring) {
      ring.forEach(function (c) { minx = Math.min(minx === undefined ? c[0] : minx, c[0]); maxx = Math.max(maxx === undefined ? c[0] : maxx, c[0]); miny = Math.min(miny === undefined ? c[1] : miny, c[1]); maxy = Math.max(maxy === undefined ? c[1] : maxy, c[1]); });
    } else { minx = maxx = w.punt[0]; miny = maxy = w.punt[1]; }
    var cx = (minx + maxx) / 2, cy = (miny + maxy) / 2;
    var bw = Math.max(50, (maxx - minx) * 2.4, (maxy - miny) * 2.4 / 0.75), bh = bw * 0.75;
    var bbox = [cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2];
    var src = LUCHTFOTO + '?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=Actueel_orthoHR&STYLES=&CRS=EPSG:28992&BBOX=' +
      bbox.map(function (n) { return n.toFixed(1); }).join(',') + '&WIDTH=800&HEIGHT=600&FORMAT=image/jpeg';
    var poly = ring ? '<svg class="pw-woning-omtrek" viewBox="' + bbox[0] + ' ' + (-bbox[3]) + ' ' + bw + ' ' + bh + '" preserveAspectRatio="none" aria-hidden="true" focusable="false"><polygon points="' +
      ring.map(function (c) { return c[0].toFixed(2) + ',' + (-c[1]).toFixed(2); }).join(' ') + '" vector-effect="non-scaling-stroke"/></svg>' : '';
    return '<div class="pw-woning-foto"><img src="' + src + '" width="800" height="600" alt="Luchtfoto van ' + esc(w.adres.weergavenaam) +
      (ring ? ', met de omtrek van het pand in oranje' : '') + '">' + poly + '</div>';
  }

  function kaart(w) {
    var a = w.adres, v = w.vbo, p = w.pand ? w.pand.properties : {};
    var bouwjaar = v.bouwjaar || p.bouwjaar;
    var rijen = [
      ['Adres', a.weergavenaam],
      ['Bouwjaar', bouwjaar],
      ['Woonoppervlak', v.oppervlakte ? getal(v.oppervlakte) + ' m²' : ''],
      ['Gebruiksdoel', v.gebruiksdoel],
      ['Pand', p.aantal_verblijfsobjecten ? (p.aantal_verblijfsobjecten === 1 ? '1 adres in dit pand' : getal(p.aantal_verblijfsobjecten) + ' adressen in dit pand') : ''],
      ['Buurt', [a.buurtnaam, a.gemeentenaam].filter(Boolean).join(', ')],
      ['Kadastraal perceel', (a.gekoppeld_perceel || []).join(', ')]
    ].filter(function (r) { return r[1]; });
    var t = tip(bouwjaar);
    return '<h3 class="pw-woning-kop">Jouw woning</h3>' +
      '<div class="pw-woning-grid">' + luchtfoto(w) +
      '<div><dl class="pw-woning-gegevens">' + rijen.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl>' +
      (t ? '<p class="pw-woning-tip"><strong>Tip:</strong> ' + esc(t) + '</p>' : '') +
      (w.meerdere ? '<p class="pw-woning-let">Op dit huisnummer staan meerdere adressen. Vul een toevoeging in als dit niet jouw adres is.</p>' : '') +
      '</div></div>' +
      '<p class="pw-woning-bron">Bron: Basisregistratie Adressen en Gebouwen (BAG) en luchtfoto Beeldmateriaal Nederland, via PDOK. ' +
      'Klopt er iets niet? Dat geef je door via de <a href="https://bagviewer.kadaster.nl/lvbag/bag-viewer/?objectId=' + esc(v.identificatie || a.adresseerbaarobject_id) + '" target="_blank" rel="noopener noreferrer">BAG Viewer<span class="screen-reader-text"> (opent in nieuw venster)</span></a> bij je gemeente.</p>';
  }

  function woningBlok(form, v) {
    var blok = form.querySelector('.pw-woning');
    if (blok) return blok;
    blok = document.createElement('section');
    blok.className = 'pw-woning'; blok.setAttribute('aria-live', 'polite'); blok.hidden = true;
    var laatste = ['toevoeging', 'huisnummer', 'postcode'].map(function (k) {
      return v[k] && v[k].filter(function (el) { return el.closest('.gform_page') === (v.postcode[0].closest('.gform_page')); })[0];
    }).filter(Boolean)[0];
    var w = laatste && (laatste.closest('.gfield') || laatste.parentElement);
    if (w) w.parentNode.insertBefore(blok, w.nextSibling); else form.appendChild(blok);
    return blok;
  }
  // Formulieren met een stap "Kloppen bovenstaande gegevens?" krijgen daar een (stille) kopie
  function spiegel(form, blok) {
    var plek = form.querySelector('.woningdata');
    if (!plek || plek.closest('.gform_page') === blok.closest('.gform_page')) return;
    var kopie = plek.querySelector('.pw-woning-kopie');
    if (!kopie) { kopie = document.createElement('section'); kopie.className = 'pw-woning pw-woning-kopie'; plek.appendChild(kopie); }
    kopie.innerHTML = blok.innerHTML.replace('<h3 class="pw-woning-kop">Jouw woning</h3>', '<h3 class="pw-woning-kop">Gegevens van je woning</h3>');
  }

  function vul(v, k, waarde) { (v[k] || []).forEach(function (el) { if (!el.value && waarde) zet(el, waarde); }); }

  function bag(form) {
    var v = velden(form);
    if (!v.postcode || !v.huisnummer) return;
    // Zakelijke formulieren (partner worden): adres is een bedrijfsadres, geen woning
    if ($all('label, .gfield_label', form).some(function (l) { return /^bedrijfsnaam$/i.test(tekst(l)); })) return;
    var t, laatst = '';
    function zoek() {
      var pc = (v.postcode.map(function (e) { return e.value; }).filter(Boolean)[0] || '').trim();
      var hn = (v.huisnummer.map(function (e) { return e.value; }).filter(Boolean)[0] || '').trim();
      var tv = v.toevoeging ? (v.toevoeging.map(function (e) { return e.value; }).filter(Boolean)[0] || '') : '';
      if (!/^\d{4}\s?[a-zA-Z]{2}$/.test(pc) || !/^\d+/.test(hn)) return;
      var sleutel = pc + hn + tv;
      if (sleutel === laatst) return;
      laatst = sleutel;
      var blok = woningBlok(form, v);
      blok.hidden = false;
      blok.innerHTML = '<p class="pw-woning-laden">Woninggegevens opzoeken…</p>';
      zoekWoning(pc, hn, tv).then(function (w) {
        blok.innerHTML = kaart(w);
        spiegel(form, blok);
        var a = w.adres, vb = w.vbo;
        vul(v, 'straat', a.straatnaam);
        vul(v, 'woonplaats', a.woonplaatsnaam);
        vul(v, 'adres', a.straatnaam + ' ' + a.huis_nlt);
        vul(v, 'bouwjaar', vb.bouwjaar || (w.pand && w.pand.properties.bouwjaar));
        vul(v, 'woonoppervlak', vb.oppervlakte);
        vul(v, 'bagadres', a.weergavenaam);
      }).catch(function (e) {
        blok.innerHTML = '<p class="pw-woning-let">' + (/niet gevonden|huisnummer/.test(e.message)
          ? 'We vinden dit adres niet in de BAG. Controleer je postcode en huisnummer; je kunt het formulier gewoon versturen.'
          : 'De woninggegevens zijn nu niet op te halen. Je kunt het formulier gewoon versturen.') + '</p>';
      });
    }
    var alle = v.postcode.concat(v.huisnummer, v.toevoeging || []);
    alle.forEach(function (el) {
      el.addEventListener('input', function () { clearTimeout(t); t = setTimeout(zoek, 700); });
      el.addEventListener('change', function () { clearTimeout(t); t = setTimeout(zoek, 50); });
      // Velden met invoermasker (huisnummer) zetten de waarde zelf en geven geen input/change-event
      el.addEventListener('keyup', function () { clearTimeout(t); t = setTimeout(zoek, 700); });
      el.addEventListener('blur', function () { clearTimeout(t); t = setTimeout(zoek, 50); });
    });
    zoek();
  }

  // Voor de eigen verduurzamingscheck
  window.PWWoning = { zoek: zoekWoning, kaart: kaart, lees: lees, schrijf: schrijf };

  function init() {
    $all('form[id^="gform_"]').forEach(function (form) {
      if (form.dataset.pwWoning) return;
      form.dataset.pwWoning = '1';
      autocomplete(form);
      voorinvullen(form);
      onthouden(form);
      bag(form);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 0); });
  else setTimeout(init, 0);
})();
