/* Navigation, Lageplan, Preisrechner, Detailfenster, Formular, Karte */
{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Höhe von Vorschau-Hinweis und Kopfzeile für Sprungmarken und Startbild
  const top = $('.top'), setTop = () => document.documentElement.style.setProperty('--top', top.offsetHeight + 'px');
  setTop(); new ResizeObserver(setTop).observe(top);

  // Menü
  const burger = $('.burger'), nav = $('#nav');
  const menu = on => { nav.classList.toggle('open', on); burger.setAttribute('aria-expanded', on); };
  burger.addEventListener('click', () => menu(!nav.classList.contains('open')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { menu(false); burger.focus(); } });
  const links = $$('a', nav), secs = links.map(a => $(a.getAttribute('href')));
  const spy = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach((a, i) => a.classList.toggle('on', secs[i] === e.target)); }), { rootMargin: '-45% 0px -50% 0px' });
  secs.forEach(s => spy.observe(s));

  // Detailfenster
  $$('[data-open]').forEach(b => b.addEventListener('click', () => { const d = document.getElementById(b.dataset.open); d.showModal(); d.scrollTop = 0; }));
  $$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }));

  // Fließrichtung: helle Striche auf den Leitungen
  $$('.ln path, .flow path').forEach(p => { const c = p.cloneNode(); c.classList.add('fl'); p.after(c); });
  const plan = $('#plan'), chips = $$('.chips button');
  chips.forEach(b => b.addEventListener('click', () => { chips.forEach(c => c.setAttribute('aria-pressed', c === b)); plan.dataset.show = b.dataset.l; }));

  // Tarifwoche. Normaltarif Mo–Fr 10–21 Uhr, sonst +25 %, sonntags +50 %
  const days = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'], week = $('#week');
  const tariff = (d, h) => d === 6 ? 50 : d === 5 || h < 10 || h >= 21 ? 25 : 0;
  const parts = d => d === 6 ? [[24, 50]] : d === 5 ? [[24, 25]] : [[10, 25], [11, 0], [3, 25]];
  week.innerHTML = days.map((n, d) => `<span>${n}</span><div class="row">${parts(d).map(([w, k]) => `<i class="k${k}" style="--w:${w}" data-k="${k}"></i>`).join('')}</div>`).join('') + '<span></span><div class="hours"><span>0</span><span>6</span><span>12</span><span>18</span><span>24 Uhr</span></div>';
  const radios = $$('[name=tarif]'), pick = k => { radios.find(r => +r.value === k).checked = true; calc(); };
  week.addEventListener('click', e => { if (e.target.dataset.k) pick(+e.target.dataset.k); });

  const eur = v => v.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  const dauer = $('#dauer'), rabatt = $('#rabatt');
  function calc() {
    const h = +dauer.value, k = +radios.find(r => r.checked).value, base = Math.round(h * 15000 * (1 + k / 100)) / 100;
    const off = rabatt.checked ? Math.round(base * 10) / 100 : 0, tax = Math.round((base - off) * 19) / 100;
    dauer.style.setProperty('--v', (h - 1) / 7 * 100 + '%');
    const txt = h.toLocaleString('de-DE') + (h === 1 ? ' Stunde' : ' Stunden'); $('#dauer-out').textContent = txt; dauer.setAttribute('aria-valuetext', txt);
    $('#b-net').textContent = eur(base); $('#b-row-off').hidden = !off; $('#b-off').textContent = eur(-off); $('#b-tax').textContent = eur(tax); $('#b-sum').textContent = eur(base - off + tax);
  }
  [dauer, rabatt, ...radios].forEach(i => i.addEventListener('input', calc));

  // Aktuelle Zeit in Wiesbaden: Markierung und passender Tarif
  function clock() {
    const f = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(p => [p.type, p.value]));
    const d = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(f.weekday), h = +f.hour + f.minute / 60, k = tariff(d, h);
    $$('b', week).forEach(b => b.remove()); const m = document.createElement('b'); m.style.left = h / 24 * 100 + '%'; $$('.row', week)[d].append(m);
    const n = $('#now'); n.hidden = false; n.textContent = `Jetzt gilt: ${k === 50 ? 'Sonntagstarif' : k ? 'Nacht- und Samstagstarif' : 'Normaltarif'} (${days[d]}, ${f.hour}:${f.minute} Uhr)`;
    return k;
  }
  pick(clock()); setInterval(clock, 60000);

  // Formular: prüft die Angaben und übergibt sie ans E-Mail-Programm (die Vorschau hat keinen Server)
  const form = $('#form'), msg = { Vorname: 'Bitte gib deinen Vornamen ein.', Nachname: 'Bitte gib deinen Nachnamen ein.', 'E-Mail': 'Bitte gib deine E-Mail-Adresse ein.', Telefonnummer: 'Bitte gib deine Telefonnummer ein.', 'Straße + Hausnummer': 'Bitte gib Straße und Hausnummer ein.', 'PLZ + Ort': 'Bitte gib PLZ und Ort ein.', Nachricht: 'Bitte schreib uns kurz, worum es geht.' };
  const check = i => {
    const v = i.value.trim(), bad = !v ? msg[i.name] : i.type === 'email' && !/^\S+@\S+\.\S+$/.test(v) ? 'Diese E-Mail-Adresse ist unvollständig. Beispiel: name@beispiel.de' : '';
    let e = i.parentNode.querySelector('.err'); if (bad && !e) { e = document.createElement('p'); e.className = 'err'; e.id = i.id + '-err'; i.after(e); i.setAttribute('aria-describedby', e.id); }
    if (e) { if (bad) e.textContent = bad; else { e.remove(); i.removeAttribute('aria-describedby'); } } i.setAttribute('aria-invalid', !!bad); return !bad;
  };
  const fields = $$('input,textarea', form);
  form.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid') === 'true') check(e.target); });
  form.addEventListener('submit', e => {
    e.preventDefault(); const bad = fields.filter(i => !check(i)); if (bad.length) { bad[0].focus(); return; }
    const body = fields.map(i => `${i.name}: ${i.value.trim()}`).join('\n');
    location.href = `mailto:info@lotus-rohrreinigung.de?subject=${encodeURIComponent('Anfrage über die Website')}&body=${encodeURIComponent(body)}`;
    $('#form-note').textContent = 'Dein E-Mail-Programm sollte sich jetzt öffnen. Die Nachricht ist erst verschickt, wenn du sie dort absendest.';
  });

  // Karte erst nach Klick
  $('#map-load').addEventListener('click', () => {
    const f = document.createElement('iframe'); f.title = 'Google-Karte: Lotus-Rohrreinigung, Ringstraße 6a, 65205 Wiesbaden'; f.referrerPolicy = 'no-referrer-when-downgrade'; f.allowFullscreen = true;
    f.src = 'https://www.google.com/maps?q=' + encodeURIComponent('Lotus-Rohrreinigung, Ringstraße 6a, 65205 Wiesbaden') + '&output=embed'; $('#map').replaceChildren(f);
  });
}
