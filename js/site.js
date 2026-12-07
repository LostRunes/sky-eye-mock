/* Landing page: fits the phone to the window, keeps the page in the app's palette, rotates the
   hero word, drives the phone from the tour as you scroll, and runs the price calculator. */
(function () {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const root = document.documentElement;
  const mobile = () => window.innerWidth <= 980;
  const STR = window.SE_STRINGS;
  const { services, palettes, courses, img, quote, inr } = SE;
  const t = (k) => STR.en[k] || k;

  /* ---------- fit the phone ---------- */
  function fit() {
    const s = mobile() ? Math.min(1, (window.innerWidth - 32) / 414) : Math.min(1, Math.max(0.55, (window.innerHeight - 76 - 110) / 868));
    root.style.setProperty('--ps', s.toFixed(3));
  }
  fit();
  window.addEventListener('resize', fit);

  /* ---------- palette: the page follows the app ---------- */
  const pop = $('#themePop');
  const lum = (hex) => {
    const c = hex.replace('#', '');
    const ch = [0, 2, 4].map((i) => parseInt(c.substr(i, 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  };
  const onColor = (hex) => ((lum(hex) + 0.05) / (lum('#15191A') + 0.05) >= 1.05 / (lum(hex) + 0.05) ? '#15191A' : '#FFFFFF');
  function paintPage(p) {
    for (const k of ['background', 'surface', 'surfaceAlt', 'ink', 'accent', 'text', 'textMuted', 'border']) root.style.setProperty('--' + k, p[k]);
    root.style.setProperty('--onInk', onColor(p.ink));
    root.style.setProperty('--tint1', p.tints[1]);
    root.style.setProperty('--onTint1', onColor(p.tints[1]));
    root.style.colorScheme = p.dark ? 'dark' : 'light';
    renderThemePop();
  }
  document.addEventListener('se:palette', (e) => paintPage(e.detail));
  paintPage(SEApp.state.pal);

  function renderThemePop() {
    const cur = SEApp.state.pal.id;
    pop.innerHTML = palettes.map((p) => `<button data-pal="${p.id}" class="${p.id === cur ? 'on' : ''}" style="--tb:${p.background};--tt:${p.text}">
      <span class="sw">${p.swatches.map((c) => `<i style="background:${c}"></i>`).join('')}</span>${t(p.name)}${p.dark ? ' · dark' : ''}</button>`).join('');
  }
  $('#themeBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    pop.hidden = !pop.hidden;
    $('#themeBtn').setAttribute('aria-expanded', String(!pop.hidden));
  });
  pop.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pal]');
    if (b) SEApp.setPalette(b.dataset.pal);
  });
  document.addEventListener('click', (e) => { if (!pop.hidden && !e.target.closest('.top-tools')) pop.hidden = true; });

  /* ---------- language ---------- */
  $$('.langs button').forEach((b) => b.addEventListener('click', () => {
    $$('.langs button').forEach((x) => x.classList.toggle('on', x === b));
    SEApp.setLang(b.dataset.lang);
  }));

  /* ---------- rotating hero word ---------- */
  const words = ['crop spraying', 'a wedding shoot', 'a land survey', 'a solar inspection', 'an FPV film', 'a light show'];
  let wi = 0;
  const word = $('#heroWord');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduced) {
    setInterval(() => {
      if (document.hidden) return;
      word.classList.add('out');
      setTimeout(() => {
        wi = (wi + 1) % words.length;
        word.textContent = words[wi];
        word.classList.remove('out');
        word.classList.add('in');
        word.offsetWidth; // restart the transition from below
        word.classList.remove('in');
      }, 380);
    }, 2600);
  }

  /* ---------- tour: scroll drives the phone ---------- */
  const callout2 = $('#callout2Text');
  const calloutText = { book: 'Total shown before you pay', pilot: 'Pilots apply in 5 minutes', explore: '9 services, real photos', profile: '5 themes · 3 languages' };
  let current = null;
  function show(step, fromScroll) {
    if (step === current && fromScroll) return;
    current = step;
    $$('.step').forEach((s) => s.classList.toggle('active', s.dataset.step === step));
    SEApp.show(step);
    callout2.textContent = calloutText[step] || 'Full price before booking';
    setRole(step === 'pilot' ? 'pilot' : 'customer', true);
  }
  if ('IntersectionObserver' in window && !mobile()) {
    const io = new IntersectionObserver((entries) => {
      const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (vis) show(vis.target.dataset.step, true);
    }, { rootMargin: '-40% 0px -40% 0px', threshold: [0, 0.5, 1] });
    $$('.step').forEach((s) => io.observe(s));
  }
  $$('[data-show]').forEach((b) => b.addEventListener('click', () => {
    show(b.dataset.show, false);
    if (mobile()) $('#demo').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }));
  $('#tryBtn').addEventListener('click', () => {
    show('home', false);
    $('#demo').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
  });
  $('#restartBtn').addEventListener('click', () => { current = 'splash'; SEApp.restart(); });

  /* ---------- customer / pilot switch ---------- */
  const seg = $('.seg');
  function setRole(role, silent) {
    $$('.seg button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.role === role)));
    const on = seg.querySelector(`[data-role="${role}"]`);
    const ind = seg.querySelector('.seg-ind');
    ind.style.left = on.offsetLeft + 'px';
    ind.style.width = on.offsetWidth + 'px';
    if (!silent) SEApp.show(role === 'pilot' ? 'pilot' : 'home');
  }
  $$('.seg button').forEach((b) => b.addEventListener('click', () => setRole(b.dataset.role)));
  requestAnimationFrame(() => setRole('customer', true));
  document.fonts && document.fonts.ready.then(() => setRole(seg.querySelector('[aria-selected="true"]').dataset.role, true));

  /* ---------- price calculator (public.fill_price) ---------- */
  const sel = $('#calcSvc'), qty = $('#calcQty'), km = $('#calcKm');
  sel.innerHTML = services.map((s) => `<option value="${s.slug}">${t('svc' + s.key)} · ${inr(s.rate)} ${t(s.unit)}</option>`).join('');
  function calc(resetQty) {
    const s = SE.bySlug[sel.value];
    if (resetQty) { qty.min = s.min; qty.max = s.max; qty.value = s.qty; }
    const n = Number(qty.value), d = Number(km.value);
    $('#calcQtyLabel').textContent = s.unitShort[0].toUpperCase() + s.unitShort.slice(1) + 's';
    $('#calcQtyOut').textContent = n;
    $('#calcKmOut').textContent = d + ' km';
    const q = quote(s.rate * n, d);
    $('#calcLines').innerHTML = `
      <div><span>Base · ${n} × ${inr(s.rate)}</span><b>${inr(q.base)}</b></div>
      <div><span>Travel · ${q.travelKm} km past the free 25 km × ₹12</span><b>${inr(q.travel)}</b></div>
      <div><span>Permit handling</span><b>${inr(q.permit)}</b></div>
      <div><span>Platform fee · 12%</span><b>${inr(q.fee)}</b></div>
      <div><span>GST · 18%</span><b>${inr(q.gst)}</b></div>
      <div class="total"><span>Total</span><b>${inr(q.total)}</b></div>`;
  }
  sel.addEventListener('change', () => calc(true));
  qty.addEventListener('input', () => calc(false));
  km.addEventListener('input', () => calc(false));
  calc(true);

  /* ---------- services gallery & courses ---------- */
  $('#svcGrid').innerHTML = services.map((s) => `<button class="svc-g" data-svc="${s.slug}">
    <img src="${img(s.img, 600, 750)}" alt="" loading="lazy"><span class="tag ${s.type}">${s.type === 'instant' ? 'Instant book' : 'Request a quote'}</span>
    <span class="txt"><b>${t('svc' + s.key)}</b><small>${t('svc' + s.key + 'Desc')}</small></span></button>`).join('');
  $('#svcGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-svc]');
    if (!b) return;
    SEApp.show('explore');
    setTimeout(() => document.querySelector(`#app [data-act="push:service:${b.dataset.svc}"]`)?.click(), 60);
    $('#demo').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
  });
  $('#courseRow').innerHTML = courses.map((c) => `<a class="course-card" href="${SE.contact.courses}" target="_blank" rel="noopener">
    <div class="im" style="background-image:url('${img(c.img, 480, 600)}')"></div><div><b>${t(c.name)}</b><small>${t(c.level)}</small></div></a>`).join('');
})();

/* Deep link: index.html#show=explore&theme=deepTeal&lang=or
   show: splash, welcome, login, home, explore, service, book, bookings, saved, profile, pilot. */
(function () {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('theme')) SEApp.setPalette(h.get('theme'));
  if (h.get('lang')) document.querySelector(`.langs [data-lang="${h.get('lang')}"]`)?.click();
  const m = [0, h.get('show')];
  if (!m[1]) return;
  const go = () => {
    const b = document.querySelector(`.step-btn[data-show="${m[1]}"]`);
    if (b) b.click();
    else SEApp.show(m[1]);
  };
  setTimeout(go, 50);
})();
