// Live hours, open/closed status, special hours, menu and catering pan (Tray) prices from ServePoint's public APIs.
// Progressive enhancement: the static HTML stays as the fallback and is replaced only after a good answer.
// No cookies, no keys, no tracking. Every API string is written with textContent, never as HTML.
(function () {
  'use strict';
  var API = 'https://api.servepoint.me/api/v1/public/sites/holy-chow?days=14';
  // Public online-ordering menu items with their sizes (the catering pan price is the "Tray" size).
  var ITEMS_API = 'https://api.servepoint.me/api/v1/public/menu/items?slug=holy-chow';
  // Where Order Online goes, chosen in ServePoint (Online Ordering > Configuration > Website Ordering Link).
  var ORDER_LINK_API = 'https://api.servepoint.me/api/v1/public/sites/holy-chow/ordering-link';
  var ORDER_BASE = 'https://order.servepoint.me/holy-chow/menu'; // menu links only: the catering inquiry link never switches
  var CACHE_KEY = 'hc-sp-live-v1';
  var TRAY_CACHE_KEY = 'hc-sp-trays-v1';
  var ORDER_CACHE_KEY = 'hc-sp-order-v1';
  var CACHE_MS = 5 * 60 * 1000;
  var TIMEOUT_MS = 5000;
  var NOTICE_DAYS = 14;
  var DAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var ORDER_AHEAD = 'Order ahead online.';
  var root = document.documentElement;
  var current = null; // { t: fetchedAt, d: trimmed data }
  var menuDone = false;
  var orderLink = null; // { source: 'SERVEPOINT' | 'EXTERNAL', url }

  function str(v) { return typeof v === 'string' ? v : ''; }
  function isTime(v) { return typeof v === 'string' && /^\d{2}:\d{2}$/.test(v); }
  function isDate(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v); }

  // "19:30" -> "7:30 pm" (the site's own style)
  function fmtTime(hhmm) {
    var h = +hhmm.slice(0, 2), m = hhmm.slice(3, 5);
    return (h % 12 === 0 ? 12 : h % 12) + ':' + m + (h < 12 ? ' am' : ' pm');
  }
  function span(cls, text) { var s = document.createElement('span'); s.className = cls; s.textContent = text; return s; }
  function parseDate(d) { var p = d.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); }
  function fmtDate(d) {
    return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).format(parseDate(d));
  }
  function zonedToday(tz) {
    try {
      var p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      var g = function (t) { return p.filter(function (x) { return x.type === t; })[0].value; };
      return g('year') + '-' + g('month') + '-' + g('day');
    } catch (e) { return null; }
  }
  function addDays(d, n) { return new Date(parseDate(d).getTime() + n * 86400000).toISOString().slice(0, 10); }
  function slugify(v) { return str(v).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }

  // ---- data: keep only what the site shows (small, safe to cache) ----
  function trim(data) {
    var loc = data && data.locations && data.locations[0];
    if (!loc || !Array.isArray(loc.regularHours) || loc.regularHours.length !== 7) return null;
    var hours = [];
    for (var i = 0; i < 7; i++) {
      var h = loc.regularHours.filter(function (r) { return r && r.dayOfWeek === i; })[0];
      if (!h) return null;
      var open = h.isOpen === true && isTime(h.openTime) && isTime(h.closeTime);
      hours.push(open ? [h.openTime, h.closeTime] : null);
    }
    var today = loc.today && typeof loc.today.state === 'string' ? loc.today : null;
    var cal = today && today.calendar ? { kind: str(today.calendar.kind), title: str(today.calendar.title) } : null;
    var w = function (m) { return m && isTime(m.time) && isDate(m.date) ? { date: m.date, time: m.time, at: str(m.at) } : null; };
    return {
      tz: str(loc.timeZone) || 'America/New_York',
      phone: str(loc.contact && loc.contact.phone),
      hours: hours,
      today: today ? { date: str(today.date), state: today.state, closesAt: w(today.closesAt), nextOpen: w(today.nextOpen), cal: cal } : null,
      special: (Array.isArray(loc.specialHours) ? loc.specialHours : []).filter(function (s) { return s && isDate(s.date); }).map(function (s) {
        var open = s.isClosed !== true && isTime(s.openTime) && isTime(s.closeTime);
        return { date: s.date, closed: !open, open: open ? s.openTime : null, close: open ? s.closeTime : null, title: str(s.title) };
      }),
      menus: (Array.isArray(loc.menus) ? loc.menus : []).map(function (m) {
        return {
          name: str(m && m.name),
          groups: (m && Array.isArray(m.menuGroups) ? m.menuGroups : []).map(function (g) {
            return {
              name: str(g && g.name),
              items: (g && Array.isArray(g.items) ? g.items : []).map(function (it) {
                return { name: str(it && it.name), price: it && typeof it.price === 'string' ? it.price : null, tags: Array.isArray(it && it.tags) ? it.tags.map(str) : [] };
              }).filter(function (it) { return it.name; })
            };
          }).filter(function (g) { return g.name && g.items.length; })
        };
      })
    };
  }

  function readCache(key) {
    try {
      var c = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (c && c.d && Date.now() - c.t < CACHE_MS) return c;
    } catch (e) { /* private mode or bad JSON: fetch instead */ }
    return null;
  }

  // GET a public ServePoint answer, keep only what trimFn returns, cache it for five minutes.
  function fetchTrimmed(url, key, trimFn, force) {
    var cached = !force && readCache(key);
    if (cached) return Promise.resolve(cached);
    if (typeof fetch !== 'function') return Promise.reject(new Error('no fetch'));
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT_MS);
    return fetch(url, { signal: ctl ? ctl.signal : undefined, credentials: 'omit', headers: { Accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) {
        clearTimeout(timer);
        var d = j && j.success === true ? trimFn(j.data) : null;
        if (!d) throw new Error('unexpected response');
        var c = { t: Date.now(), d: d };
        try { sessionStorage.setItem(key, JSON.stringify(c)); } catch (e) { /* storage full or blocked */ }
        return c;
      }, function (e) { clearTimeout(timer); throw e; });
  }
  function load(force) { return fetchTrimmed(API, CACHE_KEY, trim, force); }

  // ---- hours ----
  function runs(hours) {
    var out = [];
    for (var i = 0; i < 7; i++) {
      var k = hours[i] ? hours[i].join('-') : 'closed';
      var last = out[out.length - 1];
      if (last && last.key === k) last.to = i; else out.push({ key: k, from: i, to: i, h: hours[i] });
    }
    return out;
  }
  function spanText(h) { return h ? fmtTime(h[0]) + ' – ' + fmtTime(h[1]) : 'Closed'; }
  function upcomingSpecial(d) {
    var start = zonedToday(d.tz) || (d.today && d.today.date);
    if (!start) return [];
    var end = addDays(start, NOTICE_DAYS - 1);
    return d.special.filter(function (s) { return s.date >= start && s.date <= end; }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  }

  function renderHours(d) {
    var rs = runs(d.hours), specials = upcomingSpecial(d);
    var todayDow = parseDate(zonedToday(d.tz) || '1970-01-04').getUTCDay();
    document.querySelectorAll('ul.board-hours').forEach(function (ul) {
      var frag = document.createDocumentFragment();
      rs.forEach(function (r) {
        var li = document.createElement('li'), days = [];
        for (var i = r.from; i <= r.to; i++) days.push(DAY_SHORT[i]);
        li.setAttribute('data-days', days.join(' '));
        if (todayDow >= r.from && todayDow <= r.to) li.className = 'today';
        li.appendChild(span('d', r.from === r.to ? DAY_FULL[r.from] : DAY_FULL[r.from] + ' – ' + DAY_FULL[r.to]));
        li.appendChild(span('t', spanText(r.h)));
        frag.appendChild(li);
      });
      specials.forEach(function (s) {
        var li = document.createElement('li');
        li.className = 'sp-special';
        li.appendChild(span('d', (s.title ? s.title + ' · ' : '') + fmtDate(s.date)));
        li.appendChild(span('t', s.closed ? 'Closed' : fmtTime(s.open) + ' – ' + fmtTime(s.close)));
        frag.appendChild(li);
      });
      ul.textContent = '';
      ul.appendChild(frag);
    });
    document.querySelectorAll('p.foot-hours').forEach(function (p) {
      var lines = rs.map(function (r) {
        var label = r.from === r.to ? DAY_SHORT[r.from] : DAY_SHORT[r.from] + '–' + DAY_SHORT[r.to];
        return label + ' ' + (r.h ? fmtTime(r.h[0]) + '–' + fmtTime(r.h[1]) : 'closed');
      }).concat(specials.map(function (s) {
        return fmtDate(s.date) + ' ' + (s.closed ? 'closed' : fmtTime(s.open) + '–' + fmtTime(s.close)) + (s.title ? ' (' + s.title + ')' : '');
      }));
      p.textContent = '';
      lines.forEach(function (l, i) { if (i) p.appendChild(document.createElement('br')); p.appendChild(document.createTextNode(l)); });
    });
  }

  // ---- status light ----
  function whenLabel(m, today) {
    if (m.date === today) return 'today at ' + fmtTime(m.time);
    if (m.date === addDays(today, 1)) return 'tomorrow at ' + fmtTime(m.time);
    return DAY_FULL[parseDate(m.date).getUTCDay()] + ' at ' + fmtTime(m.time);
  }
  function renderStatus(d) {
    var t = d.today;
    if (!t || ['OPEN', 'OPENS_LATER', 'CLOSED_TODAY'].indexOf(t.state) < 0) { delete root.dataset.spLive; return false; }
    var open = t.state === 'OPEN', note = '';
    var title = t.cal && t.cal.title ? t.cal.title : '';
    if (open) {
      note = (t.cal && t.cal.kind === 'special' ? 'Special hours today' + (title ? ' for ' + title : '') + '. ' : '') +
        (t.closesAt ? 'Closes ' + (t.closesAt.date === t.date ? 'at ' : 'tomorrow at ') + fmtTime(t.closesAt.time) + '.' : '');
    } else if (t.state === 'OPENS_LATER') {
      note = (t.cal && t.cal.kind === 'special' ? 'Special hours today' + (title ? ' for ' + title : '') + '. ' : '') +
        (t.nextOpen ? 'Opens ' + whenLabel(t.nextOpen, t.date) + '. ' : '') + ORDER_AHEAD;
    } else {
      note = (t.cal && t.cal.kind === 'closed' ? 'Closed today' + (title ? ' for ' + title : '') + '. ' : 'Closed right now. ') +
        (t.nextOpen ? 'Opens ' + whenLabel(t.nextOpen, t.date) + '. ' : '') + ORDER_AHEAD;
    }
    root.dataset.spLive = 'status'; // script.js stops its built-in schedule while this is set
    document.querySelectorAll('[data-status]').forEach(function (el) {
      el.dataset.state = open ? 'open' : 'closed';
      var w = el.querySelector('.st-word'), n = el.querySelector('.st-note');
      if (w) w.textContent = open ? 'Open' : 'Closed';
      if (n) n.textContent = note.trim();
    });
    return true;
  }

  // ---- phone (dashes, 301-649-5466 style) ----
  function renderPhone(d) {
    var digits = d.phone.replace(/\D/g, '');
    if (digits.length === 11 && digits.charAt(0) === '1') digits = digits.slice(1);
    if (digits.length !== 10) return;
    var dashed = digits.slice(0, 3) + '-' + digits.slice(3, 6) + '-' + digits.slice(6);
    document.querySelectorAll('a[href^="tel:"]').forEach(function (a) {
      a.setAttribute('href', 'tel:+1' + digits);
      a.textContent = a.textContent.replace(/\(?\d{3}\)?[-. ]?\d{3}[-. ]\d{4}/, dashed);
    });
  }

  // ---- menu page ----
  function cleanName(name) {
    var spicy = /🌶/.test(name); // chili pepper emoji in the item name
    var n = name;
    try { n = n.replace(/[\p{Extended_Pictographic}️‍]/gu, ''); } catch (e) { n = n.replace(/🌶️?/g, ''); }
    return { name: n.replace(/\s{2,}/g, ' ').trim(), spicy: spicy };
  }
  function renderMenu(d) {
    var box = document.querySelector('.wrap.menu');
    if (menuDone || !box) return;
    var first = box.querySelector('section.msec');
    var link = first && first.querySelector('a.group-link');
    if (!link) return;
    var base = (link.getAttribute('data-sp-href') || link.getAttribute('href')).replace(/&group=[^&]*/, '');
    var want = (base.match(/[?&]menu=([^&]+)/) || [])[1] || '';
    var menu = d.menus.filter(function (m) { return slugify(m.name) === want; })[0] || d.menus[0];
    if (!menu || !menu.groups.length) return;
    var icon = link.querySelector('svg');
    var frag = document.createDocumentFragment();
    menu.groups.forEach(function (g, gi) {
      var sec = document.createElement('section'); sec.className = 'msec';
      var h2 = document.createElement('h2'); h2.className = 'mbar';
      var a = document.createElement('a'); a.className = 'group-link';
      a.href = base + '&group=' + encodeURIComponent(slugify(g.name));
      a.rel = 'noopener'; a.target = '_blank';
      a.appendChild(span('mn', (gi < 9 ? '0' : '') + (gi + 1)));
      a.appendChild(span('mt', g.name));
      var mo = span('mo', 'Order ');
      if (icon) mo.appendChild(icon.cloneNode(true));
      a.appendChild(mo); h2.appendChild(a); sec.appendChild(h2);
      var ul = document.createElement('ul'); ul.className = 'dishes';
      g.items.forEach(function (it) {
        var c = cleanName(it.name);
        var spicy = c.spicy || it.tags.some(function (t) { return /^(spicy|hot)$/i.test(t.trim()); });
        var li = document.createElement('li'); li.className = 'lp';
        var nm = span('nm', c.name);
        if (spicy) { var hot = span('hot', ''); hot.appendChild(span('sr', 'spicy')); nm.appendChild(hot); }
        li.appendChild(nm);
        if (it.price && /^\d+(\.\d+)?$/.test(it.price)) li.appendChild(span('dp', '$' + (+it.price).toFixed(2)));
        ul.appendChild(li);
      });
      sec.appendChild(ul);
      frag.appendChild(sec);
    });
    box.querySelectorAll('section.msec').forEach(function (s) { s.parentNode.removeChild(s); });
    box.insertBefore(frag, box.firstChild);
    menuDone = true;
  }

  // ---- catering pan prices (ServePoint "Tray" sizes) ----
  // A pan on this site is a Tray size in ServePoint. Each price element names its items with
  // data-sp-tray="<Menu Group>[: <word in item name>]; ...", for example
  // data-sp-tray="Chicken; House Specials: Chicken" = every item in the Chicken Menu Group plus the
  // House Specials items whose name has the word "Chicken". The element shows one price when all the
  // matching tray prices are equal, otherwise "$min – $max". No match: the static price stays.
  function trimTrays(items) {
    if (!Array.isArray(items)) return null;
    var out = [];
    items.forEach(function (it) {
      var sizes = it && Array.isArray(it.sizes) ? it.sizes : [];
      var trays = sizes.filter(function (z) { return z && /\btray\b/i.test(str(z.sizeName)) && typeof z.price === 'number' && isFinite(z.price) && z.price > 0; });
      // Prefer a "Full Tray" when an item has more than one tray size.
      var tray = trays.filter(function (z) { return /\bfull\s+tray\b/i.test(z.sizeName); })[0] || trays[0];
      var group = it && it.menuGroup ? str(it.menuGroup.name) : '';
      if (tray && group && str(it.name)) out.push({ g: group, n: str(it.name), p: tray.price });
    });
    return out;
  }
  function norm(v) { return str(v).toLowerCase().replace(/\s+/g, ' ').trim(); }
  function wordIn(name, word) {
    var w = norm(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('(^|[^a-z])' + w + '($|[^a-z])').test(norm(name));
  }
  function trayPrices(trays, spec) {
    var prices = [];
    spec.split(';').forEach(function (part) {
      var i = part.indexOf(':');
      var group = norm(i < 0 ? part : part.slice(0, i)), word = i < 0 ? '' : part.slice(i + 1).trim();
      if (!group) return;
      trays.forEach(function (t) {
        if (norm(t.g) === group && (!word || wordIn(t.n, word))) prices.push(t.p);
      });
    });
    return prices;
  }
  function money(n) { return '$' + (Math.round(n * 100) % 100 === 0 ? String(Math.round(n)) : n.toFixed(2)); }
  function renderTrays(trays) {
    document.querySelectorAll('[data-sp-tray]').forEach(function (el) {
      var p = trayPrices(trays, el.getAttribute('data-sp-tray') || '');
      if (!p.length) return; // nothing matched: keep the static price
      var lo = Math.min.apply(null, p), hi = Math.max.apply(null, p);
      el.textContent = lo === hi ? money(lo) : money(lo) + ' – ' + money(hi);
      el.setAttribute('data-sp-live', '');
    });
  }

  // ---- order links ----
  function trimOrderLink(d) {
    if (!d || (d.source !== 'SERVEPOINT' && d.source !== 'EXTERNAL')) return null;
    var url = str(d.url);
    if (url && !/^https:\/\/[^\s"'<>]+$/.test(url)) return null;
    return { source: d.source, url: url || null };
  }
  // EXTERNAL: every ServePoint order link (menu group deep links too) goes to the chosen page.
  // SERVEPOINT: the static links stay as written, so the menu group deep links keep working.
  function renderOrderLinks() {
    if (!orderLink) return;
    var links = document.querySelectorAll('a[href^="' + ORDER_BASE + '"], a[data-sp-href]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      if (!a.hasAttribute('data-sp-href')) a.setAttribute('data-sp-href', a.getAttribute('href'));
      var external = orderLink.source === 'EXTERNAL' && orderLink.url;
      a.setAttribute('href', external ? orderLink.url : a.getAttribute('data-sp-href'));
    }
  }

  function apply(c) {
    current = c;
    var d = c.d;
    renderHours(d);
    renderStatus(d);
    renderPhone(d);
    renderMenu(d);
    renderOrderLinks();
  }

  // Each minute: refetch once the cached answer is older than five minutes or a listed opening/closing has passed.
  function tick() {
    if (!current) return;
    var t = current.d.today, now = Date.now();
    var edge = t && ((t.closesAt && Date.parse(t.closesAt.at) <= now) || (t.nextOpen && Date.parse(t.nextOpen.at) <= now));
    if (edge || now - current.t >= CACHE_MS) {
      load(true).then(apply, function () { if (edge) delete root.dataset.spLive; });
    }
  }

  load(false).then(function (c) { apply(c); setInterval(tick, 60000); }, function () { /* keep the static page */ });

  fetchTrimmed(ORDER_LINK_API, ORDER_CACHE_KEY, trimOrderLink, false)
    .then(function (c) { orderLink = c.d; renderOrderLinks(); }, function () { /* keep the static links */ });

  // Only pages with pan prices ask for the menu items with their sizes.
  if (document.querySelector('[data-sp-tray]')) {
    fetchTrimmed(ITEMS_API, TRAY_CACHE_KEY, trimTrays, false)
      .then(function (c) { renderTrays(c.d); }, function () { /* keep the static prices */ });
  }
})();
