'use strict';

/* ============================================================
   Imaginez, Proposez, Fabriquez — app d'atelier citoyen
   Navigation : menu → exemples / session (5 étapes)
   ============================================================ */

const app = document.getElementById('app');

const STEP_LABELS = ['Ouvrir', 'Découvrir', 'Choisir', 'Décrire', 'Finaliser'];

const state = {
  session: null,
  exampleIndex: null,
};

/* ---------- utilitaires ---------- */

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function clearScreen() {
  app.innerHTML = '';
}

function cardFaceEl(def) {
  const c = el('div', 'card face');
  c.style.setProperty('--type-color', CARD_TYPES[def.type].backColor);
  const title = displayTitle(def.title);
  if (title.length > 18) c.classList.add('card-long');
  c.innerHTML = `<div class="card-picto">${cardSvg(def, 64)}</div><div class="card-title">${title}</div>`;
  return c;
}

function photoCardEl(src) {
  const c = el('div', 'card photo-card');
  c.innerHTML = `<img src="${src}" alt="Photo du projet">`;
  return c;
}

function cardBackEl(def) {
  const c = el('div', 'card back');
  c.style.setProperty('--type-color', CARD_TYPES[def.type].backColor);
  c.innerHTML = `<div class="back-type">${CARD_TYPES[def.type].label}</div><div class="back-logo"><img src="assets/logo.png" alt=""></div>`;
  return c;
}

function miniCardEl(def, withRemove) {
  const m = el('div', 'mini-card');
  m.style.setProperty('--type-color', CARD_TYPES[def.type].backColor);
  m.innerHTML = `${cardSvg(def, 22)}<span>${displayTitle(def.title)}</span>` + (withRemove ? '<button class="mini-remove" aria-label="Retirer">×</button>' : '');
  return m;
}

function showCardModal(def) {
  const overlay = el('div', 'modal-overlay');
  const card = cardFaceEl(def);
  card.classList.add('card-big');
  /* titre complet dans le grand aperçu (les cartes utilisent le titre court) */
  const t = card.querySelector('.card-title');
  if (t) t.textContent = def.title;
  card.classList.remove('card-long');
  overlay.appendChild(card);
  overlay.appendChild(el('div', 'modal-hint', 'Touchez la carte pour fermer'));
  overlay.addEventListener('click', () => overlay.remove());
  document.body.appendChild(overlay);
}

function showPhotoModal(src) {
  const overlay = el('div', 'modal-overlay');
  const card = photoCardEl(src);
  card.classList.add('card-big-photo');
  overlay.appendChild(card);
  overlay.appendChild(el('div', 'modal-hint', 'Touchez la carte pour fermer'));
  overlay.addEventListener('click', () => overlay.remove());
  document.body.appendChild(overlay);
}

function stepsHeader(current) {
  const header = el('div', 'steps-header');
  const home = el('button', 'btn-home', '⌂<span> Menu</span>');
  home.addEventListener('click', () => {
    if (confirm("Quitter la session et revenir au menu ?")) renderMenu();
  });
  header.appendChild(home);
  const steps = el('div', 'steps-track');
  STEP_LABELS.forEach((label, i) => {
    const s = el('div', 'step' + (i + 1 === current ? ' current' : i + 1 < current ? ' done' : ''));
    s.innerHTML = `<span class="step-dot">${i + 1 < current ? '✓' : i + 1}</span><span class="step-label">${label}</span>`;
    steps.appendChild(s);
  });
  header.appendChild(steps);
  return header;
}

/* ---------- gestes : carte (glisser + pincer à deux doigts) ---------- */

function attachCardGestures(node, st, onTap, onMove, onDrop) {
  const pointers = new Map();
  let startX = 0, startY = 0, baseX = 0, baseY = 0, moved = false;
  let pinchBase = 0, pinchBaseScale = 1, pinchMid = null;

  node.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    node.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    node.style.zIndex = String(++cardZ);
    if (pointers.size === 1) {
      startX = e.clientX; startY = e.clientY;
      baseX = st._x; baseY = st._y;
      moved = false;
    } else if (pointers.size === 2) {
      const pts = [...pointers.values()];
      pinchBase = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchBaseScale = st._scale;
      pinchMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
    }
  });

  node.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      const dx = e.clientX - startX, dy = e.clientY - startY;
      if (Math.hypot(dx, dy) > 6) moved = true;
      if (moved) {
        st._x = baseX + dx;
        st._y = baseY + dy;
        applyCardTransform(st);
        if (onMove) onMove();
      }
    } else if (pointers.size === 2) {
      moved = true;
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      st._scale = clamp(pinchBaseScale * (dist / (pinchBase || 1)), 0.7, 2.6);
      st._x += mid.x - pinchMid.x;
      st._y += mid.y - pinchMid.y;
      pinchMid = mid;
      applyCardTransform(st);
      if (onMove) onMove();
    }
  });

  const up = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      if (!moved && onTap) onTap();
      if (onDrop) onDrop();
    } else if (pointers.size === 1) {
      const [p] = pointers.values();
      startX = p.x; startY = p.y;
      baseX = st._x; baseY = st._y;
      moved = true;
    }
  };
  node.addEventListener('pointerup', up);
  node.addEventListener('pointercancel', up);
}

let cardZ = 10;

function applyCardTransform(st) {
  const node = st.el || st;
  node.style.transform =
    `translate(${st._x}px, ${st._y}px) rotate(${st._rot}deg) scale(${st._scale})`;
}

/* ---------- gestes : paquet (manipuler + découper la ligne brillante, dans les deux sens) ---------- */

function attachPack(pack, onOpen) {
  let pid = null, sx = 0, sy = 0, cutting = false, canCut = false, progress = 0, done = false, fromRight = true;
  const line = pack.querySelector('.pack-topline:not(.half)');
  const left = pack.querySelector('.half-left');
  const right = pack.querySelector('.half-right');
  const spark = pack.querySelector('.pack-spark');
  const flap = pack.querySelector('.pack-top-flap');

  const applyCut = (p) => {
    line.style.opacity = p > 0 ? '0' : '1';
    if (p <= 0 || p >= 1) {
      left.style.opacity = '0';
      right.style.opacity = '0';
      spark.style.opacity = '0';
      if (p <= 0) flap.style.transform = '';
      return;
    }
    const cutX = fromRight ? (1 - p) * 100 : p * 100;
    const lift = -p * 11;
    flap.style.transformOrigin = fromRight ? '0% 50%' : '100% 50%';
    flap.style.transform = `translateY(${lift}px) rotate(${(fromRight ? -1 : 1) * p * 1.5}deg)`;
    left.style.opacity = '1';
    right.style.opacity = '1';
    spark.style.opacity = '1';
    left.style.clipPath = `inset(0 ${100 - cutX}% 0 0)`;
    right.style.clipPath = `inset(0 0 0 ${cutX}%)`;
    left.style.transform = fromRight ? 'translate(0, 0)' : `translate(${-p * 4}px, ${lift - 1}px)`;
    right.style.transform = fromRight ? `translate(${p * 4}px, ${lift - 1}px)` : 'translate(0, 0)';
    spark.style.left = `calc(${cutX}% - 5px)`;
  };

  pack.addEventListener('pointerdown', (e) => {
    if (pid !== null || done) return;
    pid = e.pointerId;
    pack.setPointerCapture(pid);
    sx = e.clientX; sy = e.clientY;
    const rect = pack.getBoundingClientRect();
    canCut = e.clientY - rect.top < rect.height * 0.35;
    cutting = false;
    pack.classList.remove('snap-back');
  });

  pack.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid || done) return;
    const dx = e.clientX - sx;
    const dy = sy - e.clientY;
    if (!cutting && canCut && Math.abs(dx) > 8) {
      cutting = true;
      fromRight = dx < 0;
    }
    if (!cutting) {
      pack.style.transform =
        `perspective(900px) rotateY(${clamp(dx * 0.35, -32, 32)}deg) rotateX(${clamp(-dy * 0.3, -16, 16)}deg)`;
    } else {
      progress = clamp(Math.abs(dx) / (pack.offsetWidth * 1.15), 0, 1);
      applyCut(progress);
      if (progress >= 1) {
        done = true;
        pid = null;
        applyCut(1);
        flap.style.transition = 'transform .45s ease-in, opacity .45s ease-in';
        flap.style.transform = `translate(${fromRight ? 95 : -95}px, -20px) rotate(${fromRight ? 15 : -15}deg)`;
        flap.style.opacity = '0';
        const info = { fromRight };
        setTimeout(() => onOpen(info), 480);
      }
    }
  });

  const up = (e) => {
    if (e.pointerId !== pid) return;
    pid = null;
    if (cutting && !done) {
      cutting = false; progress = 0;
      pack.classList.add('snap-back');
      applyCut(0);
      pack.style.transform = '';
      setTimeout(() => pack.classList.remove('snap-back'), 350);
    }
  };
  pack.addEventListener('pointerup', up);
  pack.addEventListener('pointercancel', up);
}

/* forme « booster » : bords crantés haut et bas (clip-path) */
function zigzagClipFull(teeth) {
  const tw = 100 / teeth;
  const pts = [];
  for (let i = 0; i < teeth; i++) {
    pts.push(`${(i * tw).toFixed(2)}% 2%`);
    pts.push(`${((i + 0.5) * tw).toFixed(2)}% 0%`);
  }
  pts.push('100% 2%');
  pts.push('100% 98%');
  for (let i = teeth; i > 0; i--) {
    pts.push(`${((i - 0.5) * tw).toFixed(2)}% 100%`);
    pts.push(`${((i - 1) * tw).toFixed(2)}% 98%`);
  }
  return `polygon(${pts.join(',')})`;
}

function zigzagClipTop(teeth) {
  const tw = 100 / teeth;
  const pts = [];
  for (let i = 0; i < teeth; i++) {
    pts.push(`${(i * tw).toFixed(2)}% 36%`);
    pts.push(`${((i + 0.5) * tw).toFixed(2)}% 0%`);
  }
  pts.push('100% 36%');
  pts.push('100% 100%');
  pts.push('0% 100%');
  return `polygon(${pts.join(',')})`;
}

const BOOSTER_CLIP = zigzagClipFull(12);
const BOOSTER_FLAP_CLIP = zigzagClipTop(12);

function packEl(variant) {
  const p = el('div', 'pack' + (variant ? ' pack-' + variant : ''));
  p.innerHTML = `
    <div class="pack-body">
      <div class="pack-band"></div>
      <img class="pack-logo" src="assets/logo.png" alt="Imaginez, Proposez, Fabriquez">
      <div class="pack-band band-bottom"></div>
      <div class="pack-shine"></div>
    </div>
    <div class="pack-top-flap"></div>
    <div class="pack-topline"></div>
    <div class="pack-topline half half-left"></div>
    <div class="pack-topline half half-right"></div>
    <div class="pack-spark"></div>`;
  p.querySelector('.pack-body').style.clipPath = BOOSTER_CLIP;
  p.querySelector('.pack-top-flap').style.clipPath = BOOSTER_FLAP_CLIP;
  return p;
}

/* paquet fantôme : quitte l'écran pendant que les cartes se disposent */
function ghostPackEl(origin, screenRect) {
  const g = el('div', 'pack ghost');
  g.innerHTML = '<div class="pack-body"></div>';
  g.querySelector('.pack-body').style.clipPath = BOOSTER_CLIP;
  g.style.left = (origin.rect.left - screenRect.left) + 'px';
  g.style.top = (origin.rect.top - screenRect.top) + 'px';
  g.style.width = origin.rect.width + 'px';
  g.style.setProperty('--exit-x', (origin.fromRight ? 40 : -40) + 'px');
  return g;
}

/* jaillissement spectaculaire : sortie par le haut du paquet puis répartition */
function burstTo(node, from, to, i, rot) {
  const t0 = `translate(${from.x}px, ${from.y}px) rotate(${((i * 41) % 50) - 25}deg) scale(0.25)`;
  const scatterX = ((i * 31) % 110) - 55;
  const up = 100 + ((i * 53) % 140);
  const tB = `translate(${from.x + scatterX}px, ${Math.max(8, from.y - up)}px) rotate(${((i * 23) % 44) - 22}deg) scale(1)`;
  const t1 = `translate(${to.x}px, ${to.y}px) rotate(${rot}deg) scale(1)`;
  node.style.opacity = '0';
  node.style.transform = t0;
  if (typeof node.animate !== 'function') {
    node.style.opacity = '1';
    node.style.transform = t1;
    return;
  }
  const anim = node.animate(
    [
      { transform: t0, opacity: 0 },
      { transform: tB, opacity: 1, offset: 0.45 },
      { transform: t1, opacity: 1 },
    ],
    { duration: 950 + i * 20, delay: i * 24, easing: 'cubic-bezier(.25,.7,.3,1.06)', fill: 'backwards' }
  );
  anim.onfinish = () => {
    node.style.opacity = '1';
    node.style.transform = t1;
  };
}

/* ============================================================
   ÉCRAN : MENU
   ============================================================ */

const SAVED_KEY = 'ipf_projets';

function getSavedProjects() {
  try { return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'); } catch (e) { return []; }
}

function saveProjectRecord(rec) {
  const all = getSavedProjects();
  all.push(rec);
  try { localStorage.setItem(SAVED_KEY, JSON.stringify(all)); } catch (e) {}
}

function renderMenu() {
  state.session = null;
  state.exampleIndex = null;
  clearScreen();
  const s = el('div', 'screen menu-screen');
  s.appendChild(el('div', 'menu-bg-cards'));

  const logoWrap = el('div', 'menu-logo');
  logoWrap.innerHTML = '<img src="assets/logo.png" alt="Imaginez, Proposez, Fabriquez">';
  s.appendChild(logoWrap);

  s.appendChild(el('p', 'menu-sub', 'Atelier cartes — exprimez votre idée d\'aménagement'));

  const btns = el('div', 'menu-buttons');
  const b1 = el('button', 'btn btn-primary', '<span class="btn-ico">🃏</span> Exemples');
  b1.addEventListener('click', renderExamples);
  const b2 = el('button', 'btn btn-accent', '<span class="btn-ico">✨</span> Lancer la session');
  b2.addEventListener('click', startSession);
  const savedCount = getSavedProjects().length;
  const b3 = el('button', 'btn btn-secondary');
  if (savedCount === 0) {
    b3.disabled = true;
    b3.title = 'Pas encore d\'idée... Proposez la vôtre !';
    b3.innerHTML = '<span class="btn-ico">📖</span> Découvrir les autres idées<br><small>Pas encore d\'idée... Proposez la vôtre !</small>';
  } else {
    b3.innerHTML = '<span class="btn-ico">📖</span> Découvrir les autres idées';
    b3.addEventListener('click', renderIdeas);
  }
  btns.append(b1, b2, b3);
  s.appendChild(btns);

  app.appendChild(s);
}

/* ============================================================
   SESSION
   ============================================================ */

function startSession() {
  const deck = shuffle(CARDS).map((def) => ({
    def,
    selected: false,
    _x: 0, _y: 0, _rot: 0, _scale: 1,
  }));
  state.session = { step: 1, deck, description: '', gommette: '', nom: '', prenom: '', email: '' };
  renderStep1();
}

function setStep(n) {
  state.session.step = n;
}

/* ----- étape 1 : ouvrir le paquet ----- */

function renderStep1() {
  setStep(1);
  clearScreen();
  const s = el('div', 'screen session-screen step1');

  s.appendChild(stepsHeader(1));

  const stage = el('div', 'pack-stage');
  const pack = packEl();
  stage.appendChild(pack);
  s.appendChild(stage);

  s.appendChild(el('div', 'pack-instruction', 'Découpez le long de la ligne pour ouvrir le paquet'));

  app.appendChild(s);

  attachPack(pack, (info) => {
    const pr = pack.getBoundingClientRect();
    renderTable('discover', { x: pr.left + pr.width / 2, y: pr.top + pr.height * 0.1, rect: pr, fromRight: info.fromRight });
  });
}

/* ----- étapes 2 & 3 : table de cartes (+ pochette) ----- */

function renderTable(mode, origin) {
  setStep(mode === 'choose' ? 3 : 2);
  clearScreen();
  const sess = state.session;
  const s = el('div', 'screen session-screen step23');

  s.appendChild(stepsHeader(mode === 'choose' ? 3 : 2));

  const table = el('div', 'cards-table');
  s.appendChild(table);

  const footer = el('div', 'session-footer');
  const backBtn = el('button', 'btn btn-ghost', '← Retour');
  backBtn.addEventListener('click', () => {
    if (state.session.step === 3) renderTable('discover');
    else renderStep1();
  });
  const actionBtn = el('button', 'btn btn-accent', mode === 'choose' ? 'Mon choix est fait' : 'Choisir mes cartes');
  if (mode === 'choose') actionBtn.classList.add('pulse');
  footer.append(backBtn, actionBtn);
  s.appendChild(footer);

  app.appendChild(s);

  if (origin && origin.rect) {
    const ghost = ghostPackEl(origin, s.getBoundingClientRect());
    s.appendChild(ghost);
    setTimeout(() => ghost.remove(), 2000);
  }

  const rect = table.getBoundingClientRect();

  /* trois groupes par couleur de dos, ordre aléatoire à l'intérieur */
  const groupDefs = [
    { type: 'quoi', label: 'Quoi' },
    { type: 'ou', label: 'Où' },
    { type: 'qui', label: 'Avec / Pour qui' },
  ];
  const pad = 14;
  const zw = (rect.width - pad * 4) / 3;
  /* la pochette est un bandeau en bas de l'écran : quand elle est ouverte
     (étape 3), on réserve sa bande pour qu'elle ne recouvre aucune carte */
  const POCKET_H = 146;
  const th = rect.height - 34 - (mode === 'choose' ? POCKET_H : 0);

  /* Object.assign plutôt que décomposition d'objet (...g) : la décomposition
     d'objet (ES2018) provoque une SyntaxError sur les navigateurs mobiles
     anciens, qui rejetaient tout le script → écran blanc */
  const groups = groupDefs.map((g) => Object.assign({}, g, {
    cards: origin
      ? shuffle(sess.deck.filter((c) => c.def.type === g.type))
      : sess.deck.filter((c) => c.def.type === g.type),
  }));

  function bestCardSize(nCards, thArg) {
    const thV = thArg == null ? th : thArg;
    let best = 55;
    for (let c = 1; c <= nCards; c++) {
      const r = Math.ceil(nCards / c);
      const cw = Math.min(zw / c - 10, thV / (1.45 * r) - 12);
      if (cw > best) best = cw;
    }
    return best;
  }
  const cardW = clamp(Math.min(...groups.map((g) => bestCardSize(g.cards.length))), 55, 120);
  const cardH = cardW * 1.45;

  groups.forEach((g, gi) => {
    const zoneX = pad + gi * (zw + pad);
    const label = el('div', 'group-label', g.label);
    label.style.left = zoneX + 'px';
    label.style.width = zw + 'px';
    label.style.color = CARD_TYPES[g.type].backColor;
    table.appendChild(label);

    const nCards = g.cards.length;
    const rowsFit = Math.max(1, Math.floor(th / (cardH + 12)));
    const cols = Math.max(1, Math.ceil(nCards / rowsFit));
    const gridW = cols * (cardW + 8) - 8;
    const offsetX = zoneX + (zw - gridW) / 2;

    g.cards.forEach((card, i) => {
      if (mode === 'choose' && card.selected) return;
      const col = i % cols, row = Math.floor(i / cols);
      const jitterX = ((i * 37) % 13) - 6;
      const jitterY = ((i * 53) % 11) - 5;
      card._rot = ((i * 29) % 11) - 5;
      card._scale = 1;
      card._w = cardW; card._h = cardH;
      card._x = offsetX + col * (cardW + 8) + jitterX;
      card._y = 26 + row * (cardH + 12) + jitterY;

      const elCard = cardFaceEl(card.def);
      elCard.style.width = cardW + 'px';
      elCard.style.height = cardH + 'px';
      elCard.style.position = 'absolute';
      elCard.style.left = '0';
      elCard.style.top = '0';
      elCard.style.touchAction = 'none';
      table.appendChild(elCard);
      card.el = elCard;

      attachCardHandlers(card, elCard);

      if (origin) {
        const from = { x: origin.x - rect.left - cardW / 2, y: origin.y - rect.top - cardH / 2 };
        burstTo(elCard, from, { x: card._x, y: card._y }, i, card._rot);
      } else {
        applyCardTransform(card);
      }
    });
  });

  /* pochette (étape 3) : bandeau en bas de l'écran */
  const pocket = el('div', 'pocket');
  pocket.innerHTML = `
    <div class="pocket-inner">
      <div class="pocket-flap"></div>
      <div class="pocket-head">
        <div class="pocket-title">Ma pochette</div>
        <div class="pocket-count">0 carte</div>
      </div>
      <div class="pocket-stack"></div>
    </div>`;
  s.appendChild(pocket);

  function updateCount() {
    const count = sess.deck.filter((c) => c.selected).length;
    pocket.querySelector('.pocket-count').textContent = count + (count > 1 ? ' cartes' : ' carte');
  }

  function isOverPocket(card) {
    const pr = pocket.getBoundingClientRect();
    const cx = card._x + card._w / 2;
    const cy = card._y + card._h / 2;
    return cx > pr.left && cx < pr.right && cy > pr.top && cy < pr.bottom;
  }

  function selectCard(card) {
    if (card.selected || !card.el) return;
    card.selected = true;
    const pr = pocket.getBoundingClientRect();
    card.el.style.transition = 'transform .28s ease-in, opacity .28s';
    card.el.style.transform = `translate(${pr.left + pr.width / 2 - card._w / 2}px, ${pr.top + pr.height * 0.45 - card._h / 2}px) rotate(0deg) scale(0.2)`;
    card.el.style.opacity = '0';
    setTimeout(() => {
      card.el.remove();
      card.el = null;
      rebuildPocketStack();
      updateCount();
    }, 260);
    updateCount();
  }

  function unselectCard(card) {
    if (card.el) return;
    card.selected = false;
    rebuildPocketStack();
    updateCount();
    card._scale = 1;
    const free = findFreeSpot(card);
    card._x = free.x; card._y = free.y;
    mountCardOnTable(card);
    applyCardTransform(card);
  }

  function rebuildPocketStack() {
    const stack = pocket.querySelector('.pocket-stack');
    stack.innerHTML = '';
    sess.deck.filter((c) => c.selected).forEach((c) => {
      const mini = miniCardEl(c.def, true);
      mini.querySelector('.mini-remove').addEventListener('click', (ev) => {
        ev.stopPropagation();
        unselectCard(c);
      });
      stack.appendChild(mini);
    });
  }

  function mountCardOnTable(card) {
    const elCard = cardFaceEl(card.def);
    elCard.style.width = card._w + 'px';
    elCard.style.height = card._h + 'px';
    elCard.style.position = 'absolute';
    elCard.style.touchAction = 'none';
    table.appendChild(elCard);
    card.el = elCard;
    attachCardHandlers(card, elCard);
  }

  function attachCardHandlers(card, elCard) {
    attachCardGestures(
      elCard,
      card,
      () => showCardModal(card.def),
      () => {
        if (state.session.step === 3) pocket.classList.toggle('over', isOverPocket(card));
      },
      () => {
        pocket.classList.remove('over');
        if (state.session.step === 3 && isOverPocket(card)) selectCard(card);
      }
    );
  }

  function findFreeSpot(card) {
    const gi = groupDefs.findIndex((g) => g.type === card.def.type);
    const zoneX = pad + Math.max(0, gi) * (zw + pad);
    return { x: zoneX + zw / 2 - card._w / 2, y: th / 2 - card._h / 2 };
  }

  /* à l'ouverture de la pochette : re-ranger les cartes restantes au-dessus
     de la bande réservée (tailles recalculées, transition douce) */
  function relayoutAbovePocket() {
    const thOpen = rect.height - 34 - POCKET_H;
    const remainingGroups = groups.map((g) => Object.assign({}, g, {
      cards: g.cards.filter((c) => !c.selected && c.el),
    }));
    const w2 = clamp(Math.min(...remainingGroups.map((g) => bestCardSize(g.cards.length, thOpen))), 55, 120);
    const h2 = w2 * 1.45;
    remainingGroups.forEach((g, gi) => {
      const zoneX = pad + gi * (zw + pad);
      const nCards = g.cards.length;
      if (!nCards) return;
      const rowsFit = Math.max(1, Math.floor(thOpen / (h2 + 12)));
      const cols = Math.max(1, Math.ceil(nCards / rowsFit));
      const gridW = cols * (w2 + 8) - 8;
      const offsetX = zoneX + (zw - gridW) / 2;
      g.cards.forEach((card, i) => {
        const col = i % cols, row = Math.floor(i / cols);
        card._w = w2; card._h = h2;
        card._rot = ((i * 29) % 11) - 5;
        card._x = offsetX + col * (w2 + 8) + (((i * 37) % 13) - 6);
        card._y = 26 + row * (h2 + 12) + (((i * 53) % 11) - 5);
        if (card.el) {
          card.el.style.transition = 'transform .35s ease, width .35s ease, height .35s ease';
          card.el.style.width = w2 + 'px';
          card.el.style.height = h2 + 'px';
          applyCardTransform(card);
          setTimeout(() => { if (card.el) card.el.style.transition = ''; }, 400);
        }
      });
    });
  }

  actionBtn.addEventListener('click', () => {
    if (state.session.step === 2) {
      setStep(3);
      pocket.classList.add('open');
      sess.deck.filter((c) => c.selected && c.el).forEach((c) => {
        c.el.remove();
        c.el = null;
      });
      rebuildPocketStack();
      updateCount();
      relayoutAbovePocket();
      actionBtn.textContent = 'Mon choix est fait';
      actionBtn.classList.add('pulse');
      updateStepHeader(s, 3);
    } else {
      const count = sess.deck.filter((c) => c.selected).length;
      if (count === 0) {
        actionBtn.classList.add('shake');
        setTimeout(() => actionBtn.classList.remove('shake'), 500);
        return;
      }
      renderStep4();
    }
  });

  updateCount();
  if (mode === 'choose') pocket.classList.add('open');
}

function updateStepHeader(screenEl, current) {
  const old = screenEl.querySelector('.steps-header');
  if (old) old.replaceWith(stepsHeader(current));
}

/* ----- étape 4 : décrire son idée ----- */

function renderStep4() {
  setStep(4);
  clearScreen();
  const sess = state.session;
  const s = el('div', 'screen session-screen step4');
  s.appendChild(stepsHeader(4));

  const sel = sess.deck.filter((c) => c.selected);

  const strip = el('div', 'selected-strip');
  sel.forEach((card) => {
    const t = el('button', 'thumb');
    t.style.setProperty('--type-color', CARD_TYPES[card.def.type].backColor);
    t.innerHTML = `${cardSvg(card.def, 34)}<span>${displayTitle(card.def.title)}</span>`;
    t.addEventListener('click', () => showCardModal(card.def));
    strip.appendChild(t);
  });
  s.appendChild(strip);

  s.appendChild(el('div', 'step4-title', 'Décrivez votre idée'));

  const ta = el('textarea', 'idea-input');
  ta.placeholder = 'Expliquez votre projet : que souhaitez-vous ? où ? avec et pour qui ?…';
  ta.value = sess.description;
  ta.addEventListener('input', () => { sess.description = ta.value; });
  s.appendChild(ta);

  s.appendChild(el('div', 'gommette-title', 'Si vous avez en tête un endroit précis, posez une gommette sur la carte, numérotez-la et indiquez ici le numéro de la gommette'));
  const gom = el('input', 'gommette-input');
  gom.placeholder = 'N° de gommette';
  gom.value = sess.gommette || '';
  gom.addEventListener('input', () => { sess.gommette = gom.value; });
  s.appendChild(gom);

  const footer = el('div', 'session-footer');
  const back = el('button', 'btn btn-ghost', '← Retour');
  back.addEventListener('click', () => renderTable('choose'));
  const btn = el('button', 'btn btn-accent', 'Continuer');
  btn.addEventListener('click', () => renderStep5());
  footer.append(back, btn);
  s.appendChild(footer);

  app.appendChild(s);
}

/* ----- étape 5 : finaliser ----- */

function renderStep5() {
  setStep(5);
  clearScreen();
  const sess = state.session;
  const s = el('div', 'screen session-screen step5');
  s.appendChild(stepsHeader(5));

  const sel = sess.deck.filter((c) => c.selected);

  const recap = el('div', 'recap');
  recap.appendChild(el('h2', '', 'Récapitulatif de votre choix'));
  ['quoi', 'ou', 'qui'].forEach((t) => {
    const cards = sel.filter((c) => c.def.type === t);
    if (cards.length) {
      const line = el('div', 'recap-line');
      line.innerHTML = `<span class="recap-type" style="background:${CARD_TYPES[t].backColor}">${CARD_TYPES[t].label}</span> ${cards.map((c) => c.def.title).join(' · ')}`;
      recap.appendChild(line);
    }
  });
  const descLine = el('div', 'recap-desc', sess.description ? '« ' + sess.description + ' »' : '<em>Aucune description saisie</em>');
  recap.appendChild(descLine);
  s.appendChild(recap);

  const form = el('div', 'final-form');
  form.appendChild(el('p', 'form-note', 'Renseignez vos coordonnées si vous le souhaitez (facultatif) :'));
  const row = el('div', 'form-row');
  const nom = el('input', 'field'); nom.placeholder = 'Nom'; nom.value = sess.nom;
  const prenom = el('input', 'field'); prenom.placeholder = 'Prénom'; prenom.value = sess.prenom;
  row.append(nom, prenom);
  const email = el('input', 'field field-wide'); email.type = 'email'; email.placeholder = 'Adresse mail'; email.value = sess.email;
  nom.addEventListener('input', () => sess.nom = nom.value);
  prenom.addEventListener('input', () => sess.prenom = prenom.value);
  email.addEventListener('input', () => sess.email = email.value);
  form.append(row, email);
  s.appendChild(form);

  const footer = el('div', 'session-footer');
  const back = el('button', 'btn btn-ghost', '← Retour');
  back.addEventListener('click', () => renderStep4());
  const save = el('button', 'btn btn-accent', '💾 Enregistrer mon projet');
  save.addEventListener('click', () => {
    try {
      const d = new Date();
      const pad = (x) => String(x).padStart(2, '0');
      const fname = `projet_atelier_${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}.xlsx`;
      const blob = buildXlsx(buildProjectRows(sess));
      saveProjectRecord({
        date: d.toISOString(),
        dateLabel: d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }),
        nom: sess.nom, prenom: sess.prenom, email: sess.email,
        description: sess.description, gommette: sess.gommette || '',
        selected: sess.deck.filter((c) => c.selected).map((c) => c.def.title),
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = fname;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showSavedScreen();
    } catch (err) {
      alert("Une erreur est survenue lors de la génération du fichier : " + err.message);
    }
  });
  footer.append(back, save);
  s.appendChild(footer);

  app.appendChild(s);
}

function showSavedScreen() {
  clearScreen();
  const s = el('div', 'screen saved-screen');
  s.innerHTML = `
    <div class="saved-card">
      <div class="saved-check">✔</div>
      <h1>Projet enregistré !</h1>
      <p>Le fichier XLSX a été généré et téléchargé sur l'appareil.</p>
      <p class="saved-sub">Merci d'avoir participé à l'atelier.</p>
    </div>`;
  app.appendChild(s);
  setTimeout(renderMenu, 3000);
}

/* ============================================================
   ÉCRANS : EXEMPLES
   ============================================================ */

function renderExamples() {
  state.exampleIndex = null;
  clearScreen();
  const s = el('div', 'screen examples-screen');

  const header = el('div', 'examples-header');
  const back = el('button', 'btn btn-ghost', '← Retour');
  back.addEventListener('click', renderMenu);
  header.append(back, el('h1', '', 'Choisissez un paquet d\'exemples'));
  s.appendChild(header);

  const grid = el('div', 'examples-grid');
  EXAMPLES.forEach((ex, i) => {
    const item = el('div', 'example-item');
    const p = packEl('small');
    p.addEventListener('click', () => renderExampleDetail(i));
    const lbl = el('div', 'example-label', ex.label);
    item.append(p, lbl);
    grid.appendChild(item);
  });
  s.appendChild(grid);
  app.appendChild(s);
}

/* écran « paquet scellé » commun : titre, paquet, consigne, découpe → onOpen */
function packDetailScreen(opts) {
  clearScreen();
  const s = el('div', 'screen example-detail');

  const header = el('div', 'examples-header');
  const back = el('button', 'btn btn-ghost', '← Retour');
  back.addEventListener('click', opts.onBack);
  header.append(back, el('h1', '', opts.title));
  s.appendChild(header);

  const stage = el('div', 'pack-stage pack-stage-example');
  const pack = packEl('example');
  stage.appendChild(pack);
  s.appendChild(stage);

  s.appendChild(el('div', 'pack-instruction', 'Découpez le long de la ligne pour ouvrir le paquet'));

  app.appendChild(s);
  attachPack(pack, (info) => {
    const pr = pack.getBoundingClientRect();
    opts.onOpen({ x: pr.left + pr.width / 2, y: pr.top + pr.height * 0.1, rect: pr, fromRight: info.fromRight });
  });
}

function renderExampleDetail(index) {
  state.exampleIndex = index;
  const ex = EXAMPLES[index];
  packDetailScreen({
    title: ex.label + ' — paquet scellé',
    onBack: renderExamples,
    onOpen: (origin) => openExample(index, origin),
  });
}

/* ouverture d'un paquet de projet (exemple ou idée enregistrée) : cartes + description */
function openCardsScreen(opts) {
  clearScreen();
  const s = el('div', 'screen example-open');

  const header = el('div', 'examples-header');
  const backSel = el('button', 'btn btn-ghost', '← Paquets');
  backSel.addEventListener('click', opts.onBackToSelection);
  header.append(backSel);
  if (opts.onBackToMenu) {
    const backMenu = el('button', 'btn btn-ghost', '⌂ Menu');
    backMenu.addEventListener('click', opts.onBackToMenu);
    header.appendChild(backMenu);
  }
  s.appendChild(header);

  if (opts.title) s.appendChild(el('h1', 'example-title', opts.title));

  const body = el('div', 'example-body');
  const cardsArea = el('div', 'example-cards');
  const desc = el('div', 'example-desc');
  desc.innerHTML = opts.descHtml;
  body.append(cardsArea, desc);
  s.appendChild(body);
  app.appendChild(s);

  if (opts.origin && opts.origin.rect) {
    const ghost = ghostPackEl(opts.origin, s.getBoundingClientRect());
    s.appendChild(ghost);
    setTimeout(() => ghost.remove(), 2000);
  }

  const items = shuffle(opts.cards.slice());
  const rect = cardsArea.getBoundingClientRect();
  const areaW = rect.width, areaH = rect.height;
  const gap = 10;

  /* taille de base : répartition en lignes qui tient dans la zone */
  let cardW = 130;
  const layoutRows = (cw) => {
    const ch = cw * 1.45;
    const rowsList = [];
    let cur = null;
    for (const it of items) {
      const isPhoto = it && typeof it === 'object' && !!it.photo;
      const w = isPhoto ? ch : cw;
      const h = isPhoto ? cw : ch;
      if (!cur || cur.w + gap + w > areaW) { cur = { cells: [], w: 0, h: 0 }; rowsList.push(cur); }
      cur.cells.push({ it, isPhoto, w, h });
      cur.w += (cur.cells.length > 1 ? gap : 0) + w;
      cur.h = Math.max(cur.h, h);
    }
    return rowsList;
  };
  const totalH = (rowsList) => rowsList.reduce((s2, r) => s2 + r.h, 0) + gap * (rowsList.length - 1);
  while (cardW > 55 && totalH(layoutRows(cardW)) > areaH - 8) cardW -= 6;
  const ch = cardW * 1.45;

  let yy = Math.max(4, (areaH - totalH(layoutRows(cardW))) / 2);
  let idx = 0;
  for (const r of layoutRows(cardW)) {
    let xx = Math.max(0, (areaW - r.w) / 2);
    for (const cell of r.cells) {
      const rot = ((idx * 31) % 9) - 4;
      const def = cell.isPhoto ? null : (typeof cell.it === 'string' ? cardByTitle(cell.it) : cell.it);
      const c = cell.isPhoto ? photoCardEl(cell.it.photo) : cardFaceEl(def);
      c.style.width = cell.w + 'px';
      c.style.height = cell.h + 'px';
      c.style.position = 'absolute';
      c.style.left = '0'; c.style.top = '0';
      c._x = xx; c._y = yy + (r.h - cell.h) / 2; c._rot = rot; c._scale = 1;
      cardsArea.appendChild(c);
      if (cell.isPhoto) attachCardGestures(c, c, () => showPhotoModal(cell.it.photo));
      else attachCardGestures(c, c, () => showCardModal(def));
      const from = opts.origin
        ? { x: opts.origin.x - rect.left - cell.w / 2, y: opts.origin.y - rect.top - cell.h / 2 }
        : { x: areaW / 2, y: areaH * 0.2 };
      burstTo(c, from, { x: c._x, y: c._y }, idx, rot);
      xx += cell.w + gap;
      idx++;
    }
    yy += r.h + gap;
  }
}

function openExample(index, origin) {
  const ex = EXAMPLES[index];
  openCardsScreen({
    cards: ex.cards,
    title: ex.title,
    descHtml: `<div class="example-desc-title">Le projet</div><p>${ex.description}</p>`,
    origin,
    onBackToSelection: renderExamples,
  });
}

/* ============================================================
   ÉCRAN : DÉCOUVRIR LES AUTRES IDÉES
   ============================================================ */

function renderIdeas() {
  clearScreen();
  const saved = getSavedProjects();
  const s = el('div', 'screen examples-screen');

  const header = el('div', 'examples-header');
  const back = el('button', 'btn btn-ghost', '← Retour');
  back.addEventListener('click', renderMenu);
  header.append(back, el('h1', '', 'Les idées des autres participants'));
  s.appendChild(header);

  const grid = el('div', 'examples-grid ideas-grid');
  saved.forEach((p, i) => {
    const item = el('div', 'example-item');
    const pk = packEl('small');
    pk.addEventListener('click', () => packDetailScreen({
      title: 'Paquet scellé',
      onBack: renderIdeas,
      onOpen: (origin) => openSavedProject(i, origin),
    }));
    item.appendChild(pk);
    grid.appendChild(item);
  });
  s.appendChild(grid);
  app.appendChild(s);
}

function openSavedProject(index, origin) {
  const p = getSavedProjects()[index];
  if (!p) { renderIdeas(); return; }
  openCardsScreen({
    cards: (p.selected || []).map(cardByTitle).filter(Boolean),
    descHtml:
      `<div class="example-desc-title">Le projet</div>` +
      `<p>${p.description || '<em>Aucune description saisie</em>'}</p>` +
      (p.gommette ? `<p class="gommette-recap">📍 Gommette n° ${p.gommette}</p>` : '') +
      (p.dateLabel ? `<p class="idea-date">Enregistré le ${p.dateLabel}</p>` : ''),
    origin,
    onBackToSelection: renderIdeas,
    onBackToMenu: renderMenu,
  });
}

/* ---------- orientation : paysage obligatoire ----------
   Détection en JavaScript (dimensions réelles du viewport) plutôt que le
   media query CSS (orientation:) : sur plusieurs navigateurs mobiles
   (WebView, Samsung Internet, zoom « site desktop »...) le media query
   reste bloqué en portrait même après rotation de l'appareil. */

function updateOrientation() {
  const portrait = window.innerHeight > window.innerWidth;
  document.body.classList.toggle('is-portrait', portrait);
}

window.addEventListener('resize', updateOrientation);
window.addEventListener('orientationchange', () => {
  updateOrientation();
  /* certains navigateurs signalent des dimensions périmées juste après
     l'événement : on re-vérifie après un court délai */
  setTimeout(updateOrientation, 80);
  setTimeout(updateOrientation, 400);
});
try {
  window.matchMedia('(orientation: portrait)').addEventListener('change', updateOrientation);
} catch (e) { /* ancien navigateur : resize suffit */ }

/* filet de sécurité : l'utilisateur peut forcer l'accès même si la détection
   se trompe (visionneuse HTML verrouillée en portrait, rotation auto coupée...) */
const rotateSkip = document.getElementById('rotate-skip');
if (rotateSkip) {
  rotateSkip.addEventListener('click', () => {
    document.body.classList.add('is-portrait-dismissed');
  });
}

/* ---------- démarrage ---------- */

try {
  updateOrientation();
  renderMenu();
} catch (err) {
  /* message visible au lieu d'un écran blanc silencieux */
  if (window.showBootError) {
    window.showBootError("Erreur au démarrage de l'application : " + err.message);
  }
  throw err;
}
/* fanion lu par la garde anti-écran blanc de index.html */
window.__IPF_STARTED = true;
