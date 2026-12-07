/* Sky Eye phone app (mock). Mirrors the Flutter screens: splash, welcome, sign-in, the five tabs
   (Home, Explore, Bookings, Saved, Profile), service pages, pilot registration and the booking flow
   (with dummy crews and bookings). Strings come from the app's ARB files. */
(function () {
  const app = document.getElementById('app');
  const layers = app.querySelector('.layers');
  const sheetHost = app.querySelector('.overlay');
  const toastEl = app.querySelector('.toast');
  const STR = window.SE_STRINGS;
  const { services, bySlug, crews, crewsFor, quote, inr, img, palettes, courses, contact } = SE;
  const reduced = SEDrone.reduced;

  const S = {
    lang: 'en',
    pal: palettes[0],
    welcomeSeen: false,
    user: null,
    stack: [{ name: 'splash' }],
    tab: 'home',
    explore: { type: 'all', mode: 'any', q: '' },
    bookingsTab: 'upcoming',
    saved: { services: [...SE.saved.services], crews: [...SE.saved.crews] },
    bookings: SE.bookings.map((b) => ({ ...b })),
    pilot: { draft: null, step: 0, sent: false },
    book: null,
    afterLogin: null,
    listeners: [],
  };

  /* ---------- helpers ---------- */
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const t = (k, params) => {
    let s = (STR[S.lang] && STR[S.lang][k]) || STR.en[k] || k;
    if (params) for (const [p, v] of Object.entries(params)) s = s.replace(`{${p}}`, v);
    return esc(s);
  };
  const ic = (n, cls = '') => `<span class="ms ${cls}" aria-hidden="true">${n}</span>`;
  const svcName = (s) => t('svc' + s.key);
  const svcDesc = (s) => t('svc' + s.key + 'Desc');
  const lum = (hex) => {
    const c = hex.replace('#', '');
    const ch = [0, 2, 4].map((i) => parseInt(c.substr(i, 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  };
  // SkyPalette.onColor: whichever of near-black or white reads better.
  const onColor = (hex) => {
    const l = lum(hex);
    return (l + 0.05) / (lum('#15191A') + 0.05) >= 1.05 / (l + 0.05) ? '#15191A' : '#FFFFFF';
  };
  const top = () => S.stack[S.stack.length - 1];
  const crewById = (id) => crews.find((c) => c.id === id);
  const modeKeys = {
    droneOnly: { title: 'rentDrone', tag: 'modeDroneTag', desc: 'modeDroneDesc', note: 'modeDroneNote', icon: 'flight' },
    pilotOnly: { title: 'findPilot', tag: 'modePilotTag', desc: 'modePilotDesc', note: 'modePilotNote', icon: 'badge' },
    dronePlusPilot: { title: 'getBoth', tag: 'modeBothTag', desc: 'modeBothDesc', note: 'modeBothNote', icon: 'handshake' },
  };
  const modes = Object.keys(modeKeys);

  function applyPalette() {
    const p = S.pal;
    const st = app.style;
    for (const k of ['background', 'surface', 'surfaceAlt', 'ink', 'accent', 'text', 'textMuted', 'border', 'navCircle']) st.setProperty('--' + k, p[k]);
    st.setProperty('--onInk', onColor(p.ink));
    st.setProperty('--onNav', onColor(p.navCircle));
    p.tints.forEach((c, i) => {
      st.setProperty('--tint' + i, c);
      st.setProperty('--onTint' + i, onColor(c));
    });
    app.dataset.dark = p.dark ? '1' : '0';
    document.dispatchEvent(new CustomEvent('se:palette', { detail: p }));
  }

  /* ---------- shared pieces ---------- */
  const pill = (label, { icon, selected, act, attrs = '' } = {}) =>
    `<button class="pill${selected ? ' on' : ''}" ${act ? `data-act="${act}"` : ''} ${attrs}>${icon ? ic(icon) : ''}<span>${label}</span></button>`;
  const circleBtn = (icon, { act, label, filled, dot, cls = '' } = {}) =>
    `<button class="cbtn${filled ? ' filled' : ''} ${cls}" data-act="${act}" aria-label="${label}">${ic(icon)}${dot ? '<i class="dot"></i>' : ''}</button>`;
  const netImg = (url, icon, cls = '') =>
    `<div class="netimg ${cls}">${ic(icon, 'ph')}<img src="${url}" alt="" loading="lazy" onload="this.classList.add('ok')" onerror="this.remove()"></div>`;
  const badge = (s) => `<span class="badge ${s.type}">${ic(s.type === 'instant' ? 'bolt' : 'request_quote')}${t(s.type === 'instant' ? 'quickInstant' : 'quickQuote')}</span>`;
  const sectionHeader = (title, action, act) =>
    `<div class="sechead"><h3>${title}</h3>${action ? `<button class="link" data-act="${act}">${action}</button>` : ''}</div>`;
  const backBtn = (onImage) => `<button class="cbtn back${onImage ? ' onimg' : ''}" data-act="back" aria-label="${t('back')}">${ic('arrow_back')}</button>`;
  const logo = (color, h = 26) => `<span class="logo-img" style="--c:${color};height:${h}px;width:${(h * 986) / 512}px"></span>`;

  function pilotBanner() {
    let title = t('pilotBannerTitle'), body = t('pilotBannerBody'), btn = t('pilotBannerButton'), act = 'push:pilotIntro';
    if (S.pilot.sent) {
      title = t('pilotSentTitle');
      body = t('pilotPending');
      btn = '';
    } else if (S.pilot.draft) {
      btn = t('pilotContinue');
      act = 'push:pilotForm';
    }
    return `<div class="pilot-banner">
      <div class="pb-ic">${ic(S.pilot.sent ? 'schedule' : 'badge')}</div>
      <div class="pb-copy"><b>${title}</b><p>${body}</p>${btn ? `<button class="btn ink sm" data-act="${act}">${btn} ${ic('arrow_forward')}</button>` : ''}</div>
    </div>`;
  }

  function trustCard() {
    return `<div class="trust"><svg class="waves" viewBox="0 0 300 160" preserveAspectRatio="none" aria-hidden="true">${[0, 1, 2, 3].map((k) => `<path d="M75 ${24 + k * 80 * 0.5} C150 ${-40 + k * 144} 216 ${152 - k * 64} 315 ${16 + k * 96 * 0.6}"/>`).join('')}</svg>
      <div><b>${t('trustTitle')}</b><p>${t('trustBody')}</p></div><span class="trust-ic">${ic('verified_user')}</span></div>`;
  }

  function serviceTile(s) {
    return `<button class="svc-tile" data-act="push:service:${s.slug}">${netImg(img(s.img, 360, 480), s.icon)}<span class="shade"></span>
      <span class="st-ic">${ic(s.icon)}</span><b>${svcName(s)}</b></button>`;
  }

  function serviceCard(s) {
    return `<button class="svc-card" data-act="push:service:${s.slug}">
      <div class="sc-photo">${netImg(img(s.img, 800, 450), s.icon)}${badge(s)}</div>
      <div class="sc-body"><b>${svcName(s)}</b><p>${svcDesc(s)}</p>
      <span class="sc-unit">${ic(s.icon)}${t(s.unit)} · <em>from ${inr(s.rate)}</em></span></div>
    </button>`;
  }

  function navBar() {
    const items = [
      ['home', 'home', 'tabHome'],
      ['explore', 'explore', 'tabExplore'],
      ['bookings', 'event_note', 'tabBookings'],
      ['saved', 'favorite', 'tabSaved'],
      ['profile', 'person', 'tabProfile'],
    ];
    const idx = items.findIndex((i) => i[0] === S.tab);
    return `<nav class="navbar" style="--i:${idx}" aria-label="Tabs">
      <svg class="nb-bar" viewBox="0 0 358 64" preserveAspectRatio="none" aria-hidden="true"><path d="${notchPath(idx)}"/></svg>
      <span class="nb-bubble">${ic(items[idx][1], 'fill')}</span>
      ${items.map(([id, icon, label], i) => `<button class="nb-slot${i === idx ? ' on' : ''}" data-act="tab:${id}" aria-label="${t(label)}" aria-current="${i === idx}">${ic(icon)}</button>`).join('')}
    </nav>`;
  }

  // Bar with a bowl cut out under the selected slot (as in NotchNavBar).
  function notchPath(idx) {
    const W = 358, H = 64, r = 20, side = 30;
    const slot = (W - side * 2) / 5;
    const cx = side + slot * (idx + 0.5);
    const R = 33;
    return `M0 ${r} Q0 0 ${r} 0 L${cx - R - 10} 0 C${cx - R - 2} 0 ${cx - R} 3 ${cx - R + 2} 8
      A${R} ${R} 0 0 0 ${cx + R - 2} 8 C${cx + R} 3 ${cx + R + 2} 0 ${cx + R + 10} 0
      L${W - r} 0 Q${W} 0 ${W} ${r} L${W} ${H - r} Q${W} ${H} ${W - r} ${H} L${r} ${H} Q0 ${H} 0 ${H - r} Z`;
  }

  /* ---------- screens ---------- */
  const screens = {};

  screens.splash = () => `<div class="screen splash" data-act="skipSplash">
      <canvas class="sky"></canvas><canvas class="drone"></canvas>
      <div class="brand">${logo('#111416', 30)}<h1>${t('appTitle').toUpperCase()}</h1><p>${t('splashTagline')}</p></div>
      <div class="fade"></div></div>`;

  screens.welcome = (r) => {
    const k = r.page || 0;
    const p = S.pal;
    const bg = [p.tints[1], p.tints[2], p.surfaceAlt][k];
    const fg = onColor(bg);
    const titles = ['welcome1', 'welcome2', 'welcome3'];
    const art = k === 0 ? '<canvas class="hover-drone welcome-drone"></canvas>' : `<div class="w-art">${ic(k === 1 ? 'verified_user' : 'receipt_long')}</div>`;
    return `<div class="screen welcome" style="--bg:${bg};--fg:${fg}">
      <div class="w-top">${[0, 1, 2].map((i) => `<i class="${i === k ? 'on' : ''}"></i>`).join('')}
        <button class="link" data-act="finishWelcome:home" style="visibility:${k === 2 ? 'hidden' : 'visible'}">${t('welcomeSkip')}</button></div>
      <div class="w-page"><h1>${t(titles[k] + 'Title')}</h1><p>${t(titles[k] + 'Body')}</p><div class="w-artbox">${art}</div></div>
      <button class="btn ink block" data-act="${k === 2 ? 'finishWelcome:login' : 'welcomeNext'}">${t(k === 2 ? 'welcomeLogin' : 'welcomeContinue')}</button>
      <button class="link w-guest" data-act="finishWelcome:home" style="visibility:${k === 2 ? 'visible' : 'hidden'}">${t('welcomeGuest')}</button>
    </div>`;
  };

  screens.login = (r) => `<div class="screen page login"><div class="scroll pad">
      <div class="row">${S.stack.length > 1 ? backBtn() : ''}<span class="grow"></span><button class="link" data-act="loginSkip">${t('loginSkip')}</button></div>
      <div class="login-logo">${logo(S.pal.dark ? '#fff' : '#000', 34)}</div>
      <h1 class="big">${t('loginTitle')}</h1><p class="muted">${t('authSubtitle')}</p>
      <button class="btn outline block" data-act="demoSignIn:google"><span class="g">G</span>${t('authGoogle')}</button>
      <button class="btn outline block" data-act="demoSignIn:email">${ic('mail')}${t('authEmail')}</button>
      <div class="or"><span>${t('authOrPhone')}</span></div>
      ${r.code
        ? `<label class="field"><span>${t('loginCodeLabel')}</span><input inputmode="numeric" maxlength="6" value="" placeholder="123456" data-input="otp"></label>
           <p class="muted small">${t('loginCodeSent', { phone: '+91 ' + esc(r.phone || '98610 12345') })} · <em>demo: any 6 digits</em></p>
           <button class="btn ink block" data-act="verifyOtp">${t('loginVerify')}</button>
           <button class="link center" data-act="changeNumber">${t('loginChangeNumber')}</button>`
        : `<label class="field"><span>${t('loginPhoneLabel')}</span><div class="phone-in"><b>+91</b><input inputmode="numeric" maxlength="10" placeholder="98610 12345" data-input="phone"></div></label>
           <button class="btn ink block" data-act="sendCode">${t('loginSendCode')}</button>`}
    </div></div>`;

  screens.home = () => {
    const p = S.pal;
    const name = S.user ? esc(S.user.name.split(' ')[0]) + '!' : t('homeGuest');
    return `<div class="screen tab home"><div class="scroll pad nav-room">
      <div class="row hdr">${logo(p.dark ? '#fff' : '#000', 26)}<span class="grow"></span>
        ${circleBtn('notifications', { act: 'toast:comingSoon', label: t('notifications'), dot: true })}
        ${circleBtn('palette', { act: 'themeSheet', label: t('themeTitle'), filled: true })}</div>
      <h1 class="greet"><span class="light">${t('homeHello')}</span> <b>${name}</b></h1>
      <p class="muted lead">${t('homeSubtitle')}</p>
      <button class="search fake" data-act="tab:explore">${ic('search')}<span>${t('searchHint')}</span><span class="tune">${ic('tune')}</span></button>
      <div class="hscroll pills">${pill(t('cityBhubaneswar'), { icon: 'place', selected: true, act: 'tab:explore' })}
        ${pill(t('quickInstant'), { icon: 'bolt', act: 'exploreType:instant' })}${pill(t('quickQuote'), { icon: 'request_quote', act: 'exploreType:quote' })}</div>
      ${sectionHeader(t('homeHeadline'))}
      ${modes.map((m, i) => modeCard(m, i)).join('')}
      ${sectionHeader(t('servicesTitle'), t('seeAll'), 'tab:explore')}
      <div class="hscroll tiles">${services.map(serviceTile).join('')}</div>
      ${pilotBanner()}
      ${trustCard()}
    </div></div>`;
  };

  function modeCard(m, i) {
    const k = modeKeys[m];
    return `<button class="mode-card" style="--bg:var(--tint${i});--fg:var(--onTint${i})" data-act="exploreMode:${m}">
      <span class="mc-note">${ic('verified')}${t(k.note)}</span>
      <span class="mc-tab"><span class="mc-chip">${ic(k.icon)}${t(k.tag)}</span></span>
      <span class="mc-body"><span><b>${t(k.title)}</b><small>${t(k.desc)}</small></span><span class="mc-go">${ic('north_east')}</span></span>
    </button>`;
  }

  screens.explore = () => {
    const e = S.explore;
    const q = e.q.trim().toLowerCase();
    const list = services.filter((s) => (e.type === 'all' || s.type === e.type) && (!q || (svcName(s) + ' ' + svcDesc(s) + ' ' + s.slug).toLowerCase().includes(q)));
    return `<div class="screen tab explore"><div class="scroll pad nav-room">
      <h1 class="big">${t('tabExplore')}</h1><p class="muted">${t('exploreSubtitle')}</p>
      <label class="search">${ic('search')}<input type="search" placeholder="${t('exploreSearchHint')}" value="${esc(e.q)}" data-input="exploreQ">${e.q ? `<button class="clear" data-act="clearQ" aria-label="Clear">${ic('close')}</button>` : ''}</label>
      <div class="hscroll pills">${pill(t('filterAll'), { selected: e.type === 'all', act: 'exploreType:all' })}
        ${pill(t('quickInstant'), { icon: 'bolt', selected: e.type === 'instant', act: 'exploreType:instant' })}
        ${pill(t('quickQuote'), { icon: 'request_quote', selected: e.type === 'quote', act: 'exploreType:quote' })}</div>
      <p class="label">${t('howTitle')}</p>
      <div class="hscroll pills">${pill(t('modeAny'), { selected: e.mode === 'any', act: 'exploreMode:any:stay' })}
        ${modes.map((m) => pill(t(modeKeys[m].tag), { icon: modeKeys[m].icon, selected: e.mode === m, act: `exploreMode:${m}:stay` })).join('')}</div>
      ${sectionHeader(t('servicesTitle') + ` <small>${list.length}</small>`)}
      <div class="results">${list.length ? list.map(serviceCard).join('') : `<div class="empty">${ic('search_off')}<p>${t('exploreNoResults', { query: esc(e.q) })}</p></div>`}</div>
      ${pilotBanner()}
    </div></div>`;
  };

  screens.service = (r) => {
    const s = bySlug[r.slug];
    const mode = r.mode || (S.explore.mode !== 'any' ? S.explore.mode : 'dronePlusPilot');
    r.mode = mode;
    const saved = S.saved.services.includes(s.slug);
    const inc = [['flight', 'incDrone'], ['badge', 'incPilot'], ['verified_user', 'incSafety'], ['task_alt', 'incResult']];
    const steps = ['step1', s.type === 'instant' ? 'step2Instant' : 'step2Quote', 'step3', 'step4'];
    return `<div class="screen page service"><div class="scroll">
      <div class="hero-photo">${netImg(img(s.img, 1000, 700), s.icon)}<span class="shade"></span>
        <div class="hp-btns">${backBtn(true)}<button class="cbtn onimg${saved ? ' saved' : ''}" data-act="toggleSave:${s.slug}" aria-label="${t('save')}">${ic('favorite', saved ? 'fill' : '')}</button></div></div>
      <div class="pad sheet-top">
        <div class="row gap">${badge(s)}<span class="unit">${ic(s.icon)}${t(s.unit)}</span></div>
        <h1 class="big">${svcName(s)}</h1><p class="muted">${svcDesc(s)}</p>
        <div class="from"><span>Standard price <em class="demo-tag">dummy rate</em></span><b>${inr(s.rate)} <small>${t(s.unit)}</small></b></div>
        <h3 class="h3">${t('howTitle')}</h3>
        ${modes.map((m) => `<button class="mode-opt${m === mode ? ' on' : ''}" data-act="pickMode:${m}">${ic(m === mode ? 'radio_button_checked' : 'radio_button_unchecked', 'radio')}
          <span><b>${t(modeKeys[m].tag)}</b><small>${t(modeKeys[m].desc)}</small></span>${ic(modeKeys[m].icon)}</button>`).join('')}
        <h3 class="h3">${t('includedTitle')}</h3>
        <div class="inc">${inc.map(([i, k]) => `<div>${ic(i)}<b>${t(k + 'Title')}</b><small>${t(k + 'Body')}</small></div>`).join('')}</div>
        <h3 class="h3">${t('stepsTitle')}</h3>
        <ol class="steps">${steps.map((k, i) => `<li><span>${i + 1}</span><p>${t(k)}</p></li>`).join('')}</ol>
        <div class="note">${ic('info')}<p>${t('permitNote')}</p></div>
      </div></div>
      <div class="bottom-bar"><button class="btn ink block" data-act="startBooking:${s.slug}">${ic(s.type === 'instant' ? 'bolt' : 'request_quote')}${t(s.type === 'instant' ? 'bookNow' : 'quickQuote')}</button></div>
    </div>`;
  };

  /* Booking flow with dummy crews. The app books real, verified crews from Supabase; with none listed
     yet it offers Call / WhatsApp instead. Online payment (Razorpay) isn't in the app yet. */
  screens.book = () => {
    const b = S.book;
    const s = bySlug[b.slug];
    const list = crewsFor(s.slug);
    const crew = crewById(b.crew) || list[0];
    b.crew = crew.id;
    const base = s.rate * b.qty;
    const q = quote(base, crew.km);
    const instant = s.type === 'instant';
    const days = ['Mon 15', 'Tue 16', 'Wed 17', 'Thu 18', 'Fri 19'];
    const times = ['6:30 AM', '9:00 AM', '4:00 PM'];
    return `<div class="screen page book"><div class="scroll pad has-bottom">
      <div class="row">${backBtn()}<span class="grow"></span><span class="demo-tag big">dummy crews</span></div>
      <h1 class="big">${instant ? t('bookNow') : t('quickQuote')}</h1>
      <p class="muted">${svcName(s)} · ${t(modeKeys[b.mode].tag)}</p>
      <h3 class="h3">Choose a verified crew</h3>
      ${list.map((c) => `<button class="crew${c.id === crew.id ? ' on' : ''}" data-act="pickCrew:${c.id}">
        <span class="avatar">${c.initials}</span>
        <span class="cr-main"><b>${c.name}</b><small>${ic('star', 'fill')} ${c.rating} · ${c.jobs} jobs · ${c.km} km away</small>
        <span class="chips"><i>${ic('verified')} RPC · ${c.rpc}</i><i>${ic('flight')} UIN · ${c.drone}</i></span></span>
        ${ic(c.id === crew.id ? 'radio_button_checked' : 'radio_button_unchecked', 'radio')}</button>`).join('')}
      <h3 class="h3">When</h3>
      <div class="hscroll pills">${days.map((d) => pill(d, { selected: b.day === d, act: `pickDay:${d}` })).join('')}</div>
      <div class="hscroll pills">${times.map((d) => pill(d, { icon: 'schedule', selected: b.time === d, act: `pickTime:${d}` })).join('')}</div>
      <h3 class="h3">Where</h3>
      <div class="where">${ic('place')}<span><b>${esc(b.where)}</b><small>Job site · ${crew.km} km from the crew</small></span></div>
      <h3 class="h3">How much</h3>
      <div class="stepper"><span><b>${b.qty}</b> ${s.unitShort}${b.qty === 1 ? '' : 's'}</span>
        <button class="cbtn" data-act="qty:-1" aria-label="Less">${ic('remove')}</button><button class="cbtn" data-act="qty:1" aria-label="More">${ic('add')}</button></div>
      <h3 class="h3">${instant ? 'Price breakdown' : 'Estimate (the crew sends the final quote)'}</h3>
      <div class="breakdown">
        <div><span>${svcName(s)} · ${b.qty} × ${inr(s.rate)}</span><b>${inr(q.base)}</b></div>
        <div><span>Travel · ${q.travelKm} km beyond 25 km free</span><b>${inr(q.travel)}</b></div>
        <div><span>Permit handling (Digital Sky)</span><b>${inr(q.permit)}</b></div>
        <div><span>Platform fee · 12%</span><b>${inr(q.fee)}</b></div>
        <div><span>GST · 18%</span><b>${inr(q.gst)}</b></div>
        <div class="total"><span>Total</span><b>${inr(q.total)}</b></div>
        <p class="muted small">${ic('lock')} Your payment is held until the job is done.</p>
      </div>
      <div class="note">${ic('info')}<p>${t('permitNote')}</p></div>
    </div>
    <div class="bottom-bar"><button class="btn ink block" data-act="confirmBooking">${instant ? `${t('bookConfirm')} · ${inr(q.total)}` : t('bookSendRequest')}</button></div></div>`;
  };

  const statusInfo = {
    confirmed: ['Confirmed', 'check_circle', 'ok'],
    quote: ['Waiting for quote', 'hourglass_top', 'wait'],
    done: ['Completed', 'task_alt', 'done'],
  };

  screens.bookings = () => {
    const up = S.bookings.filter((b) => b.status !== 'done');
    const past = S.bookings.filter((b) => b.status === 'done');
    const list = S.bookingsTab === 'upcoming' ? up : past;
    return `<div class="screen tab bookings"><div class="scroll pad nav-room">
      <h1 class="big">${t('tabBookings')}</h1><p class="muted">Your jobs, from request to result. <span class="demo-tag">dummy data</span></p>
      <div class="seg2">${pill('Upcoming · ' + up.length, { selected: S.bookingsTab === 'upcoming', act: 'bookingsTab:upcoming' })}${pill('Past · ' + past.length, { selected: S.bookingsTab === 'past', act: 'bookingsTab:past' })}</div>
      ${list.map(bookingCard).join('') || `<div class="empty">${ic('event_note')}<p>Nothing here yet.</p></div>`}
      ${trustCard()}
    </div></div>`;
  };

  function bookingCard(b) {
    const s = bySlug[b.slug], c = crewById(b.crew);
    const [label, icon, cls] = statusInfo[b.status];
    const q = quote(s.rate * b.qty, b.km);
    return `<button class="bk-card" data-act="push:booking:${b.id}">
      ${netImg(img(s.img, 240, 240), s.icon, 'thumb')}
      <span class="bk-main"><span class="status ${cls}">${ic(icon)}${label}</span><b>${svcName(s)}</b>
      <small>${ic('schedule')}${b.when}</small><small>${ic('place')}${esc(b.where)}</small>
      <small>${ic('badge')}${c.name} · ${b.status === 'quote' ? 'est. ' : ''}${inr(q.total)}</small></span></button>`;
  }

  screens.booking = (r) => {
    const b = S.bookings.find((x) => x.id === r.id);
    const s = bySlug[b.slug], c = crewById(b.crew);
    const q = quote(s.rate * b.qty, b.km);
    const [label, icon, cls] = statusInfo[b.status];
    const reached = { quote: 1, confirmed: 3, done: 6 }[b.status];
    const tl = ['Requested', b.status === 'quote' ? 'Quote from the crew' : 'Paid · money held', 'Crew confirmed', 'Airspace zone and Digital Sky permission checked', 'Flying', 'Done · result delivered, crew paid'];
    return `<div class="screen page booking-detail"><div class="scroll pad">
      <div class="row">${backBtn()}<span class="grow"></span><span class="demo-tag">dummy booking ${b.id}</span></div>
      <span class="status ${cls}">${ic(icon)}${label}</span>
      <h1 class="big">${svcName(s)}</h1><p class="muted">${b.when}<br>${esc(b.where)}</p>
      <div class="crew on static"><span class="avatar">${c.initials}</span><span class="cr-main"><b>${c.name}</b>
        <small>${ic('star', 'fill')} ${c.rating} · ${c.langs}</small><span class="chips"><i>${ic('verified')} RPC verified</i><i>${ic('flight')} ${c.drone}</i></span></span></div>
      <div class="row gap"><button class="btn outline grow" data-act="toast:Demo: this would call the crew">${ic('call')}${t('callUs')}</button><button class="btn outline grow" data-act="toast:Demo: this would open chat">${ic('chat')}Chat</button></div>
      <h3 class="h3">Progress</h3>
      <ol class="timeline">${tl.map((x, i) => `<li class="${i < reached ? 'done' : i === reached ? 'now' : ''}"><i></i><p>${x}</p></li>`).join('')}</ol>
      <h3 class="h3">${b.status === 'quote' ? 'Estimate' : 'Price'}</h3>
      <div class="breakdown"><div><span>${svcName(s)} · ${b.qty} ${s.unitShort}${b.qty === 1 ? '' : 's'}</span><b>${inr(q.base)}</b></div>
        <div><span>Travel</span><b>${inr(q.travel)}</b></div><div><span>Permit handling</span><b>${inr(q.permit)}</b></div>
        <div><span>Platform fee + GST</span><b>${inr(q.fee + q.gst)}</b></div><div class="total"><span>Total</span><b>${inr(q.total)}</b></div></div>
      ${b.status === 'done' ? `<div class="rated">${'★'.repeat(b.rating)} <span>You rated this job</span></div>` : `<div class="note">${ic('info')}<p>${t('permitNote')}</p></div>`}
    </div></div>`;
  };

  screens.saved = () => {
    const sv = S.saved.services.map((x) => bySlug[x]);
    const cr = S.saved.crews.map(crewById);
    return `<div class="screen tab saved"><div class="scroll pad nav-room">
      <h1 class="big">${t('tabSaved')}</h1><p class="muted">Services and crews you liked. <span class="demo-tag">dummy data</span></p>
      ${sectionHeader(t('servicesTitle'))}
      ${sv.length ? `<div class="hscroll tiles">${sv.map(serviceTile).join('')}</div>` : `<div class="empty">${ic('favorite')}<p>${t('saveNeedsSignIn')}</p></div>`}
      ${sectionHeader('Crews')}
      ${cr.map((c) => `<div class="crew static"><span class="avatar">${c.initials}</span><span class="cr-main"><b>${c.name}</b>
        <small>${ic('star', 'fill')} ${c.rating} · ${c.jobs} jobs · ${c.km} km away</small><span class="chips">${c.services.slice(0, 2).map((x) => `<i>${svcName(bySlug[x])}</i>`).join('')}</span></span>${ic('favorite', 'fill heart')}</div>`).join('')}
    </div></div>`;
  };

  screens.profile = () => {
    const u = S.user;
    return `<div class="screen tab profile"><div class="scroll pad nav-room">
      <h1 class="big">${t('tabProfile')}</h1>
      <div class="guest-card">${u ? `<span class="avatar lg">${esc(u.name.split(' ').map((w) => w[0]).join(''))}</span><div><b>${esc(u.name)}</b><p>${esc(u.phone)}${S.pilot.sent ? ' · Pilot (pending)' : ''}</p></div>`
        : `${ic('person', 'big-ic')}<div><b>${t('profileGuest')}</b><p>${t('profileGuestBody')}</p><button class="btn ink sm" data-act="push:login">${t('signIn')}</button></div>`}</div>
      ${pilotBanner()}
      <h3 class="h3">${t('themeTitle')}</h3><p class="muted small">${t('themeSubtitle')}</p>
      ${themeGrid()}
      <h3 class="h3">${t('languageTitle')}</h3>
      <div class="lang-list">${[['en', 'English'], ['hi', 'हिन्दी'], ['or', 'ଓଡ଼ିଆ']].map(([l, n]) => `<button class="lang${S.lang === l ? ' on' : ''}" data-act="lang:${l}">${n}${ic(S.lang === l ? 'radio_button_checked' : 'radio_button_unchecked', 'radio')}</button>`).join('')}</div>
      ${u ? `<button class="btn outline block" data-act="signOut">${ic('logout')}Sign out</button>` : ''}
      <p class="muted small center">Sky Eye mock · v1.0 preview</p>
    </div></div>`;
  };

  function themeGrid() {
    return `<div class="themes">${palettes.map((p) => `<button class="theme${S.pal.id === p.id ? ' on' : ''}" data-act="palette:${p.id}" style="--tb:${p.background};--tt:${p.text}">
      <span class="sw">${p.swatches.map((c) => `<i style="background:${c}"></i>`).join('')}</span><span class="tn">${t(p.name)}</span>${S.pal.id === p.id ? ic('check_circle', 'fill') : ''}</button>`).join('')}</div>`;
  }

  screens.pilotIntro = () => `<div class="screen page pilot-intro"><div class="scroll has-bottom">
      <div class="pi-head">${backBtn()}<canvas class="hover-drone pilot-drone"></canvas><h1 class="big">${t('pilotIntroTitle')}</h1><p>${t('pilotIntroBody')}</p></div>
      <div class="pad">
        <ul class="perks">${['pilotPerk1', 'pilotPerk2', 'pilotPerk3', 'pilotPerk4'].map((k, i) => `<li>${ic(['place', 'schedule', 'lock', 'workspace_premium'][i])}<span>${t(k)}</span></li>`).join('')}</ul>
        <h3 class="h3">${t('pilotNeedTitle')}</h3>
        <ul class="need">${['pilotNeed1', 'pilotNeed2', 'pilotNeed3'].map((k, i) => `<li>${ic(['badge', 'smartphone', 'schedule'][i])}<span>${t(k)}</span></li>`).join('')}</ul>
        <h3 class="h3">${t('stepsTitle')}</h3>
        <ol class="steps">${['pilotStep1', 'pilotStep2', 'pilotStep3'].map((k, i) => `<li><span>${i + 1}</span><p>${t(k)}</p></li>`).join('')}</ol>
        <div class="courses"><b>${t('pilotNoRpcTitle')}</b><p>${t('pilotNoRpcBody')}</p>
          <div class="hscroll">${courses.map((c) => `<div class="course">${netImg(img(c.img, 400, 280), 'school')}<b>${t(c.name)}</b><small>${t(c.level)}</small></div>`).join('')}</div>
          <a class="btn outline sm" href="${contact.courses}" target="_blank" rel="noopener">${t('pilotCoursesButton')} ${ic('open_in_new')}</a></div>
      </div></div>
      <div class="bottom-bar"><button class="btn ink block" data-act="push:pilotForm">${t(S.pilot.draft ? 'welcomeContinue' : 'pilotStart')}</button></div></div>`;

  function draft() {
    if (!S.pilot.draft) {
      S.pilot.draft = { name: S.user ? S.user.name : '', phone: '', city: 'cityBhubaneswar', langs: ['or'], years: '', hours: '', rpc: '', valid: '', rpto: '', classes: ['classSmall'], services: [], radius: 40, ownDrone: false, bio: '', consent: false };
    }
    return S.pilot.draft;
  }

  screens.pilotForm = () => {
    const d = draft();
    const step = S.pilot.step;
    const titles = ['pilotSectionAbout', 'pilotSectionLicence', 'pilotSectionWork', 'pilotSectionReview'];
    const field = (key, label, attrs = '') => `<label class="field"><span>${label}</span><input value="${esc(d[key])}" data-draft="${key}" ${attrs}></label>`;
    const multi = (key, opts, labelFn) => `<div class="wrap">${opts.map((o) => pill(labelFn(o), { selected: d[key].includes(o), act: `toggleDraft:${key}:${o}` })).join('')}</div>`;
    let body = '';
    if (step === 0) {
      body = `${field('name', t('fieldName'), 'placeholder="Your full name"')}
        <label class="field"><span>${t('loginPhoneLabel')}</span><div class="phone-in"><b>+91</b><input inputmode="numeric" maxlength="10" value="${esc(d.phone)}" data-draft="phone" placeholder="98610 12345"></div></label>
        <p class="label">${t('fieldCity')}</p><div class="wrap">${['cityBhubaneswar', 'cityCuttack', 'cityRourkela', 'cityOther'].map((c) => pill(t(c), { selected: d.city === c, act: `setDraft:city:${c}` })).join('')}</div>
        <p class="label">${t('fieldLanguages')}</p>${multi('langs', ['or', 'hi', 'en'], (l) => ({ or: 'ଓଡ଼ିଆ', hi: 'हिन्दी', en: 'English' })[l])}
        ${field('years', t('fieldExperience'), 'inputmode="numeric" placeholder="3"')}${field('hours', t('fieldFlightHours'), 'inputmode="numeric" placeholder="250"')}`;
    } else if (step === 1) {
      body = `${field('rpc', t('fieldRpcNumber'), 'placeholder="DGCA-RPC-000000"')}${field('valid', t('fieldRpcValid'), 'type="date"')}${field('rpto', t('fieldRpto'), 'placeholder="e.g. a DGCA-approved RPTO"')}
        <p class="label">${t('fieldClasses')}</p>${multi('classes', ['classNano', 'classMicro', 'classSmall', 'classMedium', 'classLarge'], (c) => t(c))}`;
    } else if (step === 2) {
      body = `<p class="label">${t('fieldServices')}</p>${multi('services', services.map((s) => s.slug), (x) => svcName(bySlug[x]))}
        <p class="label">${t('fieldRadius', { km: d.radius })}</p><input type="range" min="5" max="200" step="5" value="${d.radius}" data-draft="radius" class="range">
        <button class="switch-row" data-act="toggleOwn"><span><b>${t('fieldOwnDrone')}</b><small>${t('fieldOwnDroneHint')}</small></span><i class="switch${d.ownDrone ? ' on' : ''}"></i></button>
        <label class="field"><span>${t('fieldBio')}</span><textarea rows="3" data-draft="bio" placeholder="Weddings, farm spraying, mapping…">${esc(d.bio)}</textarea></label>`;
    } else {
      const rows = (pairs) => pairs.map(([k, v]) => `<div><span>${k}</span><b>${v || '—'}</b></div>`).join('');
      body = `<div class="review"><div class="rv-head"><b>${t('pilotSectionAbout')}</b><button class="link" data-act="pilotStep:0">${t('edit')}</button></div>
          ${rows([[t('fieldName'), esc(d.name)], [t('loginPhoneLabel'), d.phone ? '+91 ' + esc(d.phone) : ''], [t('fieldCity'), t(d.city)], [t('fieldExperience'), esc(d.years)]])}</div>
        <div class="review"><div class="rv-head"><b>${t('pilotSectionLicence')}</b><button class="link" data-act="pilotStep:1">${t('edit')}</button></div>
          ${rows([[t('fieldRpcNumber'), esc(d.rpc)], [t('fieldRpcValid'), esc(d.valid)], [t('fieldClasses'), d.classes.map((c) => t(c)).join(', ')]])}</div>
        <div class="review"><div class="rv-head"><b>${t('pilotSectionWork')}</b><button class="link" data-act="pilotStep:2">${t('edit')}</button></div>
          ${rows([[t('fieldServices'), d.services.map((x) => svcName(bySlug[x])).join(', ')], ['Radius', d.radius + ' km'], [t('fieldOwnDrone'), d.ownDrone ? 'Yes' : 'No']])}</div>
        <button class="check-row" data-act="toggleConsent">${ic(d.consent ? 'check_box' : 'check_box_outline_blank', d.consent ? 'fill' : '')}<span>${t('fieldConsent')}</span></button>`;
    }
    return `<div class="screen page pilot-form"><div class="scroll pad has-bottom">
      <div class="row">${backBtn()}<b class="grow center">${t('pilotFormTitle')}</b><span style="width:44px"></span></div>
      <div class="progress"><i style="width:${((step + 1) / 4) * 100}%"></i></div>
      <p class="muted small">${t('pilotStepOf', { step: step + 1, total: 4 })}</p>
      <h1 class="big">${t(titles[step])}</h1>
      ${body}
      <p class="muted small">${ic('save')} Saved on this phone as you type.</p>
    </div><div class="bottom-bar"><button class="btn ink block" data-act="pilotNext">${t(step === 3 ? 'submitApplication' : 'next')}</button></div></div>`;
  };

  screens.pilotSent = () => `<div class="screen page pilot-sent"><div class="scroll pad center-col">
      <div class="sent-ic">${ic('task_alt')}</div><h1 class="big">${t('pilotSentTitle')}</h1><p class="muted">${t('pilotSentBody')}</p>
      <div class="review left"><div class="rv-head"><b>What happens next</b><span class="demo-tag">preview</span></div>
        <div><span>${ic('check_circle', 'fill ok')} Application</span><b>Sent</b></div>
        <div><span>${ic('hourglass_top')} RPC and ID check</span><b>Sky Eye team</b></div>
        <div><span>${ic('upload_file')} Upload RPC scan and ID</span><b>Next step</b></div>
        <div><span>${ic('rocket_launch')} Go live and get booked</span><b>After checks</b></div></div>
      <button class="btn ink block" data-act="pilotDone">${t('done')}</button></div></div>`;

  /* ---------- sheets & toasts ---------- */
  function sheet(html) {
    sheetHost.innerHTML = `<div class="scrim" data-act="closeSheet"></div><div class="sheet" role="dialog"><i class="grab"></i>${html}</div>`;
    sheetHost.hidden = false;
    requestAnimationFrame(() => sheetHost.classList.add('open'));
  }
  function closeSheet() {
    sheetHost.classList.remove('open');
    setTimeout(() => { sheetHost.hidden = true; sheetHost.innerHTML = ''; }, 260);
  }
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.classList.remove('show'); setTimeout(() => (toastEl.hidden = true), 250); }, 2400);
  }

  /* ---------- navigation & rendering ---------- */
  let splashRun = 0;
  function render(transition = 'none') {
    const r = top();
    app.classList.toggle('on-splash', r.name === 'splash');
    app.classList.toggle('on-photo', r.name === 'service');
    app.classList.toggle('on-welcome', r.name === 'welcome');
    if (r.name === 'welcome') app.style.setProperty('--welcomeFg', onColor([S.pal.tints[1], S.pal.tints[2], S.pal.surfaceAlt][r.page || 0]));
    const html = r.name === 'shell' ? screens[S.tab]() + navBar() : screens[r.name](r);
    const old = layers.lastElementChild;
    const keepScroll = transition === 'none' && old && old.dataset.key === key(r) ? old.querySelector('.scroll')?.scrollTop : null;
    const focusSel = document.activeElement && app.contains(document.activeElement) ? document.activeElement.getAttribute('data-input') || document.activeElement.getAttribute('data-draft') : null;
    const el = document.createElement('div');
    el.className = 'layer';
    el.dataset.key = key(r);
    el.innerHTML = html;
    layers.appendChild(el);
    if (keepScroll != null) el.querySelector('.scroll').scrollTop = keepScroll;
    if (focusSel) {
      const f = el.querySelector(`[data-input="${focusSel}"],[data-draft="${focusSel}"]`);
      if (f) { f.focus(); if (f.setSelectionRange && f.type !== 'range' && f.type !== 'date') f.setSelectionRange(f.value.length, f.value.length); }
    }
    const done = () => { while (layers.children.length > 1) layers.firstElementChild.remove(); };
    if (transition === 'push' && !reduced) {
      el.animate([{ transform: 'translateX(100%)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished.then(done);
      old && old.animate([{ transform: 'none' }, { transform: 'translateX(-25%)', opacity: 0.6 }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    } else if (transition === 'pop' && old && !reduced) {
      layers.insertBefore(el, old);
      el.animate([{ transform: 'translateX(-25%)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
      old.animate([{ transform: 'none' }, { transform: 'translateX(100%)' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished.then(() => old.remove());
    } else if (transition === 'fade' && !reduced) {
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 }).finished.then(done);
    } else done();
    el.querySelectorAll('canvas.hover-drone').forEach((c) => SEDrone.hover(c, { yaw: c.classList.contains('pilot-drone') ? -0.3 : 0.3 }));
    if (r.name === 'splash') runSplash(el);
    if (r.name === 'shell') {
      const nb = el.querySelector('.navbar');
      if (nb && transition === 'tab') nb.classList.add('hop');
    }
    S.listeners.forEach((f) => f(r, S));
  }
  const key = (r) => (r.name === 'shell' ? 'shell:' + S.tab : r.name + ':' + (r.slug || r.id || ''));

  function push(r) { S.stack.push(r); render('push'); }
  function pop() {
    if (S.stack.length > 1) { S.stack.pop(); render('pop'); }
  }
  function goShell(tab) {
    if (tab) S.tab = tab;
    S.stack = [{ name: 'shell' }];
    render('fade');
  }

  /* ---------- splash (port of _Flight in splash_screen.dart) ---------- */
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const iv = (v, a, b) => clamp01((v - a) / (b - a));
  const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const easeOut = (x) => 1 - (1 - x) * (1 - x);
  const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
  const easeIn = (x) => x * x;
  function flight(v, W, H) {
    const seconds = v * 4.6;
    const p = iv(v, 0, 0.42);
    const x = p * p * p * (p * (p * 6 - 15) + 10);
    const velocity = 30 * p * p * (p - 1) * (p - 1);
    const accel = 60 * p * (2 * p - 1) * (p - 1);
    let dx = -0.45 + 0.95 * x;
    let dy = 0.74 - 0.34 * x - 0.08 * Math.sin(Math.PI * p);
    const scale = 0.38 + 0.62 * easeOut(p);
    let roll = (-0.38 * accel) / 5.77;
    let pitch = (-0.16 * velocity) / 1.875;
    let yaw = -0.95 * (1 - easeInOut(iv(v, 0.04, 0.5)));
    const hover = iv(v, 0.36, 0.5) * (1 - iv(v, 0.62, 0.7));
    dy += Math.sin(seconds * 2 * Math.PI * 0.7) * 0.006 * hover;
    roll += Math.sin(seconds * 2 * Math.PI * 0.45) * 0.03 * hover;
    yaw += Math.sin(seconds * 2 * Math.PI * 0.3) * 0.04 * hover;
    const a = iv(v, 0.66, 1);
    const rush = a * a * a;
    dx += (0.5 - dx) * easeInOut(a);
    dy += (0.47 - dy) * easeInOut(a);
    pitch -= 0.22 * easeOut(iv(v, 0.62, 0.8));
    return {
      seconds, x: dx * W, y: dy * H, scale, roll, pitch, yaw, camDist: 395 - (395 - 38) * rush, travel: x + rush * 0.8,
      brand: easeOutCubic(iv(v, 0.4, 0.54)) * (1 - iv(v, 0.64, 0.74)),
      tagline: iv(v, 0.48, 0.6) * (1 - iv(v, 0.64, 0.74)),
      fade: easeIn(iv(v, 0.95, 1)),
    };
  }

  function runSplash(el) {
    const run = ++splashRun;
    const skyCv = el.querySelector('canvas.sky'), droneCv = el.querySelector('canvas.drone');
    const brand = el.querySelector('.brand'), tag = brand.querySelector('p'), fade = el.querySelector('.fade');
    const sky = SESky.create(skyCv);
    if (!sky) skyCv.classList.add('fallback');
    const start = performance.now();
    const dur = 4600;
    function frame(now) {
      if (run !== splashRun || !el.isConnected) return;
      const v = reduced ? 0.55 : Math.min(1, (now - start) / dur);
      const W = el.clientWidth, H = el.clientHeight;
      const f = flight(v, W, H);
      if (sky) sky.draw(f.seconds, f.travel, S.pal.dark);
      const dw = Math.min(W, 460), dh = dw * 0.62;
      droneCv.style.cssText = `left:${f.x - dw / 2}px;top:${f.y - dh / 2}px;width:${dw}px;height:${dh}px`;
      const { ctx, w, h } = SEDrone.fit(droneCv);
      SEDrone.draw(ctx, w, h, { camYaw: f.yaw, camPitch: 0.2, zoom: 1.25 * f.scale, time: f.seconds, rotorAngle: f.seconds * 34, roll: f.roll, pitch: f.pitch, camDist: f.camDist });
      brand.style.top = H * 0.4 + dh * 0.42 + 'px';
      brand.style.opacity = f.brand;
      brand.style.transform = `translateY(${24 * (1 - f.brand)}px)`;
      tag.style.opacity = f.tagline;
      fade.style.opacity = f.fade;
      if (reduced) { setTimeout(() => run === splashRun && leaveSplash(), 1200); return; }
      if (v < 1) requestAnimationFrame(frame);
      else leaveSplash();
    }
    requestAnimationFrame(frame);
  }
  function leaveSplash() {
    splashRun++;
    if (top().name !== 'splash') return;
    if (S.welcomeSeen) goShell('home');
    else { S.stack = [{ name: 'welcome', page: 0 }]; render('fade'); }
  }

  /* ---------- actions ---------- */
  function startBooking(slug) {
    const s = bySlug[slug];
    const r = top();
    S.book = { slug, mode: r.mode || 'dronePlusPilot', crew: crewsFor(slug)[0].id, qty: s.qty, day: 'Tue 16', time: '9:00 AM', where: slug === 'agriculture' ? 'Paddy field, Jatni, Khordha' : 'Patia, Bhubaneswar' };
    push({ name: 'book' });
  }

  function confirmBooking() {
    if (!S.user) {
      S.afterLogin = 'confirmBooking';
      toast('Sign in to book. Browsing stays open to guests.');
      push({ name: 'login' });
      return;
    }
    const b = S.book, s = bySlug[b.slug], c = crewById(b.crew);
    const id = 'SE-' + (24900 + S.bookings.length);
    S.bookings.unshift({ id, slug: b.slug, crew: b.crew, when: `${b.day} Dec · ${b.time}`, where: b.where, qty: b.qty, km: c.km, status: s.type === 'instant' ? 'confirmed' : 'quote', mode: b.mode });
    S.bookingsTab = 'upcoming';
    goShell('bookings');
    sheet(`<div class="sheet-ic">${ic(s.type === 'instant' ? 'check_circle' : 'hourglass_top', 'fill')}</div>
      <h2>${s.type === 'instant' ? 'Booking confirmed' : 'Quote requested'}</h2>
      <p class="muted">${s.type === 'instant' ? `${c.name} will fly ${svcName(s).toLowerCase()} on ${b.day} Dec. Your payment is held until the job is done.` : `${c.name} and other verified crews will send a quote. You pay only after you accept one.`}</p>
      <p class="muted small">${t('permitNote')}</p>
      <button class="btn ink block" data-act="closeSheet">${t('done')}</button>`);
  }

  function signIn(how) {
    S.user = { name: 'Ananya Mishra', phone: '+91 98610 12345', how };
    const next = S.afterLogin;
    S.afterLogin = null;
    toast('Signed in (demo)');
    if (S.stack.length > 1) {
      S.stack.pop();
      if (next === 'confirmBooking') { confirmBooking(); return; }
      if (next === 'pilotSend') { render('pop'); sendPilot(); return; }
      render('pop');
    } else goShell('home');
  }

  function sendPilot() {
    if (!S.user) {
      sheet(`<h2>${t('pilotSavedTitle')}</h2><p class="muted">${t('pilotSavedBody')}</p>
        <div class="row gap"><button class="btn outline grow" data-act="closeSheet">${t('later')}</button><button class="btn ink grow" data-act="pilotSignIn">${t('signIn')}</button></div>`);
      return;
    }
    S.pilot.sent = true;
    S.stack[S.stack.length - 1] = { name: 'pilotSent' };
    render('fade');
  }

  function validStep() {
    const d = draft(), st = S.pilot.step;
    const miss = [];
    if (st === 0) { if (!d.name.trim()) miss.push(t('fieldName')); if (!/^[6-9]\d{9}$/.test(d.phone.replace(/\s/g, ''))) miss.push(t('loginPhoneLabel')); if (!d.langs.length) miss.push(t('fieldLanguages')); }
    if (st === 1) { if (!d.rpc.trim()) miss.push(t('fieldRpcNumber')); if (!d.valid || new Date(d.valid) <= new Date()) miss.push(t('fieldRpcValid')); if (!d.classes.length) miss.push(t('fieldClasses')); }
    if (st === 2 && !d.services.length) miss.push(t('fieldServices'));
    if (st === 3 && !d.consent) { toast(STR[S.lang].errConsent || STR.en.errConsent); return false; }
    if (miss.length) { toast('Check: ' + miss.join(', ').replace(/&amp;/g, '&')); return false; }
    return true;
  }

  const actions = {
    back: () => {
      const r = top();
      if (r.name === 'pilotForm' && S.pilot.step > 0) { S.pilot.step--; render(); return; }
      pop();
    },
    skipSplash: () => leaveSplash(),
    welcomeNext: () => { top().page++; render('fade'); },
    finishWelcome: (where) => {
      S.welcomeSeen = true;
      if (where === 'login') { S.stack = [{ name: 'shell' }, { name: 'login' }]; render('fade'); }
      else goShell('home');
    },
    loginSkip: () => (S.stack.length > 1 ? pop() : goShell('home')),
    demoSignIn: (how) => signIn(how),
    sendCode: () => {
      const v = (app.querySelector('[data-input="phone"]')?.value || '').replace(/\s/g, '');
      if (v && !/^[6-9]\d{9}$/.test(v)) { toast(STR[S.lang].loginPhoneInvalid); return; }
      Object.assign(top(), { code: true, phone: v ? v.slice(0, 5) + ' ' + v.slice(5) : '98610 12345' });
      render();
    },
    changeNumber: () => { top().code = false; render(); },
    verifyOtp: () => signIn('phone'),
    signOut: () => { S.user = null; toast('Signed out'); render(); },
    tab: (id) => {
      if (top().name !== 'shell') { S.tab = id; S.stack = [{ name: 'shell' }]; render('pop'); return; }
      if (S.tab === id) { layers.lastElementChild.querySelector('.scroll')?.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      S.tab = id;
      render('tab');
    },
    push: (name, arg) => {
      if (name === 'service') push({ name, slug: arg });
      else if (name === 'booking') push({ name, id: arg });
      else if (name === 'pilotForm') { draft(); if (top().name === 'pilotIntro') { S.stack.pop(); } push({ name }); }
      else push({ name });
    },
    exploreType: (v) => {
      const wasExplore = top().name === 'shell' && S.tab === 'explore';
      S.explore.type = v;
      S.tab = 'explore';
      S.stack = [{ name: 'shell' }];
      render(wasExplore ? 'none' : 'tab');
    },
    exploreMode: (m, stay) => { S.explore.mode = m; S.tab = 'explore'; render(stay ? 'none' : 'tab'); },
    clearQ: () => { S.explore.q = ''; render(); },
    pickMode: (m) => { top().mode = m; render(); },
    toggleSave: (slug) => {
      const i = S.saved.services.indexOf(slug);
      if (!S.user && i < 0) { toast(STR[S.lang].saveNeedsSignIn + ' (demo saves anyway)'); }
      i >= 0 ? S.saved.services.splice(i, 1) : S.saved.services.push(slug);
      render();
    },
    startBooking,
    pickCrew: (id) => { S.book.crew = id; render(); },
    pickDay: (d) => { S.book.day = d; render(); },
    pickTime: (d) => { S.book.time = d; render(); },
    qty: (n) => { const s = bySlug[S.book.slug]; S.book.qty = Math.min(s.max, Math.max(s.min, S.book.qty + Number(n))); render(); },
    confirmBooking,
    bookingsTab: (v) => { S.bookingsTab = v; render(); },
    themeSheet: () => sheet(`<h2>${t('themeTitle')}</h2><p class="muted">${t('themeSubtitle')}</p>${themeGrid()}`),
    palette: (id) => {
      S.pal = palettes.find((p) => p.id === id) || S.pal;
      applyPalette();
      render();
      if (!sheetHost.hidden) sheetHost.querySelector('.sheet').innerHTML = `<i class="grab"></i><h2>${t('themeTitle')}</h2><p class="muted">${t('themeSubtitle')}</p>${themeGrid()}`;
    },
    lang: (l) => { S.lang = l; app.lang = l; render(); },
    closeSheet,
    toast: (...m) => toast(m.join(':') === 'comingSoon' ? STR[S.lang].comingSoon : m.join(':')),
    setDraft: (k, v) => { draft()[k] = v; render(); },
    toggleDraft: (k, v) => { const a = draft()[k]; const i = a.indexOf(v); i >= 0 ? a.splice(i, 1) : a.push(v); render(); },
    toggleOwn: () => { draft().ownDrone = !draft().ownDrone; render(); },
    toggleConsent: () => { draft().consent = !draft().consent; render(); },
    pilotStep: (n) => { S.pilot.step = Number(n); render(); },
    pilotNext: () => {
      if (!validStep()) return;
      if (S.pilot.step < 3) { S.pilot.step++; render(); layers.lastElementChild.querySelector('.scroll').scrollTop = 0; }
      else sendPilot();
    },
    pilotSignIn: () => { closeSheet(); S.afterLogin = 'pilotSend'; push({ name: 'login' }); },
    pilotDone: () => goShell('profile'),
  };

  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || !app.contains(b)) return;
    const [name, ...args] = b.dataset.act.split(':');
    if (name !== 'skipSplash' || top().name === 'splash') {
      e.preventDefault();
      actions[name] && actions[name](...args);
    }
  });
  app.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.input === 'exploreQ') { S.explore.q = el.value; render(); }
    if (el.dataset.draft) {
      const d = draft();
      d[el.dataset.draft] = el.type === 'range' ? Number(el.value) : el.value;
      if (el.type === 'range') {
        const lbl = el.previousElementSibling;
        if (lbl) lbl.innerHTML = t('fieldRadius', { km: el.value });
      }
    }
  });

  /* ---------- public API for the landing page ---------- */
  window.SEApp = {
    show(where) {
      closeSheet();
      splashRun++;
      const shell = (tab) => { S.tab = tab; S.stack = [{ name: 'shell' }]; };
      switch (where) {
        case 'splash': S.stack = [{ name: 'splash' }]; render('fade'); return;
        case 'welcome': S.stack = [{ name: 'welcome', page: 0 }]; render('fade'); return;
        case 'login': shell('home'); S.stack.push({ name: 'login' }); render('fade'); return;
        case 'home': case 'explore': case 'bookings': case 'saved': case 'profile': shell(where); render('fade'); return;
        case 'service': shell('explore'); S.stack.push({ name: 'service', slug: 'agriculture' }); render('fade'); return;
        case 'book': shell('explore'); S.stack.push({ name: 'service', slug: 'agriculture' }); startBookingSilently('agriculture'); return;
        case 'pilot': shell('profile'); S.stack.push(S.pilot.sent ? { name: 'pilotSent' } : { name: 'pilotIntro' }); render('fade'); return;
      }
    },
    restart() {
      S.welcomeSeen = false;
      S.stack = [{ name: 'splash' }];
      render('fade');
    },
    setPalette(id) { actions.palette(id); },
    setLang(l) { actions.lang(l); },
    get state() { return S; },
    onChange(f) { S.listeners.push(f); },
  };
  function startBookingSilently(slug) {
    const s = bySlug[slug];
    S.book = { slug, mode: 'dronePlusPilot', crew: crewsFor(slug)[0].id, qty: s.qty, day: 'Tue 16', time: '9:00 AM', where: 'Paddy field, Jatni, Khordha' };
    S.stack.push({ name: 'book' });
    render('fade');
  }

  applyPalette();
  render();
})();
