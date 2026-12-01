const fs = require('fs');
const { JSDOM } = require('jsdom');

const path = require('path');
const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(ROOT + '/index.html', 'utf8');

const dom = new JSDOM(html, { url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true });
const w = dom.window;
const d = w.document;

w.TextEncoder = require('util').TextEncoder;
w.TextDecoder = require('util').TextDecoder;
let savedBlobs = [];
w.URL.createObjectURL = (blob) => { savedBlobs.push(blob); return 'blob:fake-' + Math.random(); };
w.URL.revokeObjectURL = () => {};
w.Element.prototype.setPointerCapture = function () {};
w.Element.prototype.releasePointerCapture = function () {};
w.Element.prototype.getBoundingClientRect = function () {
  return { left: 0, top: 0, right: 1000, bottom: 600, width: 1000, height: 600, x: 0, y: 0 };
};
w.HTMLAnchorElement.prototype.click = function () {};

let pass = 0, fail = 0;
function ok(cond, label) {
  console.log((cond ? 'PASS' : 'FAIL') + ' - ' + label);
  cond ? pass++ : fail++;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function ptr(el, type, x, y, id = 1) {
  const e = new w.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
  Object.defineProperty(e, 'pointerId', { value: id });
  Object.defineProperty(e, 'pointerType', { value: 'touch' });
  el.dispatchEvent(e);
}

const setViewport = (wd, ht) => {
  Object.defineProperty(w, 'innerWidth', { value: wd, configurable: true });
  Object.defineProperty(w, 'innerHeight', { value: ht, configurable: true });
};

(async () => {
  const all = ['cards.js', 'xlsx.js', 'app.js']
    .map((f) => fs.readFileSync(ROOT + '/js/' + f, 'utf8'))
    .join('\n;\n') + '\n;window.__T = { CARDS, EXAMPLES, PICTOS, CARD_TYPES, SHORT_TITLES, displayTitle, cardByTitle, cardFaceEl, showCardModal, state, buildXlsx, buildProjectRows };';
  w.eval(all);
  const T = w.__T;
  if (!T) { console.log('FAIL - __T indisponible'); process.exit(1); }

  /* ---------- données ---------- */

  ok(T.CARDS.length === 36, '36 cartes définies');
  ok(T.CARDS.filter((c) => c.type === 'quoi').length === 11, '11 cartes Quoi');
  ok(T.CARDS.filter((c) => c.type === 'ou').length === 13, '13 cartes Où');
  ok(T.CARDS.filter((c) => c.type === 'qui').length === 12, '12 cartes Avec/Pour qui');
  ok(!T.CARDS.some((c) => c.title === 'Autre' || c.title === 'Autre idée de projet'), '"Autre" et "Autre idée de projet" supprimées');
  ok(['quoi', 'ou', 'qui'].every((t) => T.CARDS.some((c) => c.type === t && c.title === 'Joker')), 'une carte Joker dans chacune des 3 catégories');
  ['Aire de jeux', 'Parking', "Zone d'activité économique ou zone commerciale", 'Cimetière', 'Chemin'].forEach((t) =>
    ok(T.CARDS.some((c) => c.title === t && c.type === 'ou'), 'carte Où « ' + t + ' »'));
  ok(T.CARDS.some((c) => c.title === 'Salariés' && c.type === 'qui'), 'carte Qui « Salariés »');
  ok(T.CARDS.every((c) => T.PICTOS[c.title]), 'chaque carte a un pictogramme');

  /* ---------- titres courts : pas de débordement ---------- */

  const cardLong = T.cardFaceEl(T.cardByTitle("Zone d'activité économique ou zone commerciale"));
  ok(cardLong.querySelector('.card-title').textContent === "Zone d'activité commerciale", 'titre long affiché en version courte sur la carte');
  ok(cardLong.classList.contains('card-long'), 'classe card-long appliquée aux textes longs');
  const cardCourt = T.cardFaceEl(T.cardByTitle('Jouer'));
  ok(cardCourt.querySelector('.card-title').textContent === 'Jouer' && !cardCourt.classList.contains('card-long'), 'titres courts inchangés, sans classe card-long');
  ok(T.CARDS.every((c) => T.displayTitle(c.title).length <= 28), 'tous les titres affichés font 28 caractères max');
  ok(T.SHORT_TITLES["Zone d'activité économique ou zone commerciale"] !== undefined, 'les titres complets restent la clé des données (displayTitle ne modifie que l\'affichage)');
  const cssAll = fs.readFileSync(ROOT + '/css/style.css', 'utf8');
  ok(cssAll.includes('.card-long .card-title') && cssAll.includes('max-height: 3.4em') && cssAll.includes('.card.face { overflow: hidden; }'), 'CSS : texte borné à 3 lignes, débordement impossible');

  ok(T.EXAMPLES.length === 2, '2 exemples définis');
  const ex1 = T.EXAMPLES[0], ex2 = T.EXAMPLES[1];
  ok(ex1.cards.filter((c) => typeof c === 'string').length === 5 && ex1.cards.filter((c) => typeof c === 'object').length === 2, 'exemple 1 : 5 cartes + 2 photos');
  ok(ex2.cards.filter((c) => typeof c === 'string').length === 7 && ex2.cards.filter((c) => typeof c === 'object').length === 3, 'exemple 2 : 7 cartes + 3 photos');
  ok(JSON.stringify(ex1.cards.filter((c) => typeof c === 'object').map((c) => c.photo)) === JSON.stringify(['assets/photos/photo1.jpg', 'assets/photos/photo5.jpg']), 'exemple 1 : photos 1 et 5');
  ok(JSON.stringify(ex2.cards.filter((c) => typeof c === 'object').map((c) => c.photo)) === JSON.stringify(['assets/photos/photo2.jpg', 'assets/photos/photo3.jpg', 'assets/photos/photo4.jpg']), 'exemple 2 : photos 2, 3 et 4');
  ok(ex1.description.includes('via Ferrata'), "nouveau texte de l'exemple 1");
  ok(ex2.description.includes('ancienne piscine'), "nouveau texte de l'exemple 2");
  ok([1, 2, 3, 4, 5].every((n) => fs.existsSync(ROOT + '/assets/photos/photo' + n + '.jpg')), 'les 5 fichiers photos sont présents');

  /* ---------- orientation (bug corrigé) ---------- */

  ok(d.body.classList.contains('is-portrait') === false, 'paysage par défaut : overlay caché (classe is-portrait absente)');
  ok(html.includes('body.is-portrait #rotate-overlay') && html.includes('body.is-portrait-dismissed #rotate-overlay'), 'styles critiques de l\'overlay inlinés dans index.html');
  setViewport(768, 1024);
  w.dispatchEvent(new w.Event('resize'));
  ok(d.body.classList.contains('is-portrait') === true, 'portrait détecté après rotation (classe is-portrait ajoutée)');
  ok(w.getComputedStyle(d.getElementById('rotate-overlay')).display === 'flex', 'portrait : overlay visible');
  const skip = d.getElementById('rotate-skip');
  ok(skip !== null, 'bouton « Utiliser quand même » présent sur l\'overlay');
  skip.click();
  ok(d.body.classList.contains('is-portrait-dismissed') === true, '« Utiliser quand même » : overlay masqué malgré le portrait');
  ok(w.getComputedStyle(d.getElementById('rotate-overlay')).display === 'none', '« Utiliser quand même » : overlay réellement caché (display none)');
  setViewport(1024, 768);
  w.dispatchEvent(new w.Event('resize'));
  ok(d.body.classList.contains('is-portrait') === false, 'retour en paysage : overlay de nouveau caché');

  /* ---------- menu ---------- */

  ok(d.querySelector('.menu-screen') !== null, 'menu affiché');
  ok(d.querySelector('.menu-logo img') !== null, 'logo sur le menu');

  /* ---------- compatibilité navigateurs anciens ---------- */

  try {
    const acorn = require('acorn');
    for (const f of ['js/cards.js', 'js/xlsx.js', 'js/app.js']) {
      let okS = true, msg = '';
      try { acorn.parse(fs.readFileSync(ROOT + '/' + f, 'utf8'), { ecmaVersion: 2016 }); }
      catch (e) { okS = false; msg = e.message; }
      ok(okS, 'syntaxe compatible ES2016 : ' + f + (okS ? '' : ' — ' + msg));
    }
  } catch (e) { console.log('SKIP - acorn non installé, vérification de syntaxe ignorée'); }
  ok(html.includes('boot-error') && html.includes('content:') && html.includes('Fichier introuvable ou bloqué'), 'garde anti-écran blanc inline avec diagnostic (fichiers bloqués, content://, file://)');
  ok(w.__IPF_STARTED === true, 'fanion __IPF_STARTED posé au démarrage');
  const b3before = [...d.querySelectorAll('.menu-buttons .btn')].find((b) => b.textContent.includes('Découvrir les autres idées'));
  ok(b3before !== undefined, '3e option « Découvrir les autres idées » dans le menu');
  ok(b3before.disabled === true, '3e option désactivée avant toute sauvegarde');
  ok(b3before.textContent.includes("Pas encore d'idée... Proposez la vôtre !"), 'sous-titre « Pas encore d\'idée... Proposez la vôtre ! »');

  /* ---------- session ---------- */

  [...d.querySelectorAll('.menu-buttons .btn')].find((b) => b.textContent.includes('Lancer la session')).click();
  ok(d.querySelector('.step1') !== null, 'étape 1 atteinte');
  const pack = d.querySelector('.pack');
  ok(pack !== null, 'paquet scellé affiché');
  ok(d.querySelector('.pack-topline:not(.half)') !== null, 'ligne brillante de découpe');
  ok(d.querySelector('.pack-top-flap') !== null, 'partie supérieure au-dessus de la ligne');
  ok((d.querySelector('.pack-body').style.clipPath || '').includes('polygon'), 'forme booster (bords crantés)');
  ok(d.querySelector('.pack-band') !== null && d.querySelector('.pack-band.band-bottom') !== null, 'bandes du booster');
  const instr = d.querySelector('.step1 .pack-instruction');
  ok(instr !== null && instr.textContent === 'Découpez le long de la ligne pour ouvrir le paquet', "consigne en bas de l'écran d'ouverture");
  ok(d.querySelector('.pack-seal') === null && d.querySelector('.pack-hint') === null, 'ni bande hachurée ni consigne sur le paquet');

  // manipulation sans ouverture
  ptr(pack, 'pointerdown', 500, 300);
  ptr(pack, 'pointermove', 540, 300);
  ptr(pack, 'pointerup', 540, 300);
  ok(d.querySelector('.step1') !== null, 'paquet manipulé sans ouverture');

  // découpe de droite à gauche en haut du paquet
  ptr(pack, 'pointerdown', 500, 200);
  ptr(pack, 'pointermove', 400, 200);
  ptr(pack, 'pointermove', 300, 200);
  ptr(pack, 'pointerup', 300, 200);
  await sleep(800);
  ok(d.querySelector('.step23') !== null, 'étape 2 : cartes révélées');
  ok(d.querySelector('.pack.ghost') !== null, "paquet fantôme qui quitte l'écran");
  ok(d.querySelectorAll('.cards-table .card').length === 36, '36 cartes sur la table');
  ok(d.querySelectorAll('.card-picto svg').length === 36, '36 pictogrammes');
  ok(d.querySelectorAll('.group-label').length === 3, '3 libellés de groupes');
  const padZ = 14, zwZ = (1000 - padZ * 4) / 3;
  const inZone = (x, gi) => x >= padZ + gi * (zwZ + padZ) - 12 && x <= padZ + gi * (zwZ + padZ) + zwZ + 12;
  const groupedOk = ['quoi', 'ou', 'qui'].every((tp, gi) =>
    T.state.session.deck.filter((c) => c.def.type === tp).every((c) => inZone(c._x, gi)));
  ok(groupedOk, 'cartes déposées en 3 groupes par couleur');
  const orders = JSON.stringify(T.state.session.deck.map((c) => c.def.title));
  ok(!orders.startsWith('["Jouer'), "ordre aléatoire à l'intérieur des groupes");

  // bouton Retour dès la 2e étape
  const backStep2 = [...d.querySelectorAll('.session-footer .btn')].find((b) => b.textContent.includes('Retour'));
  ok(backStep2 !== undefined, 'bouton Retour présent dès la 2e étape');
  backStep2.click();
  ok(d.querySelector('.step1') !== null, 'Retour (étape 2) → étape 1');

  // re-découpe puis déplacement d'une carte
  const pack2 = d.querySelector('.pack');
  ptr(pack2, 'pointerdown', 500, 200);
  ptr(pack2, 'pointermove', 400, 200);
  ptr(pack2, 'pointermove', 300, 200);
  ptr(pack2, 'pointerup', 300, 200);
  await sleep(800);
  ok(d.querySelector('.step23') !== null, 'ré-ouverture du paquet après retour');

  const c0 = d.querySelectorAll('.cards-table .card')[0];
  ptr(c0, 'pointerdown', 100, 100);
  ptr(c0, 'pointermove', 160, 160);
  ptr(c0, 'pointerup', 160, 160);
  ok(c0.style.transform.includes('translate'), 'carte déplacée (transform appliqué)');

  // tap → aperçu
  ptr(c0, 'pointerdown', 160, 160);
  ptr(c0, 'pointerup', 160, 160);
  ok(d.querySelector('.modal-overlay .card-big') !== null, 'aperçu plein écran au tap');
  d.querySelector('.modal-overlay').click();
  ok(d.querySelector('.modal-overlay') === null, 'aperçu fermé au tap');

  // étape 3
  [...d.querySelectorAll('.session-footer .btn')].find((b) => b.textContent.includes('Choisir mes cartes')).click();
  ok(d.querySelector('.pocket.open') !== null, 'pochette ouverte');

  // pochette en bas de l'écran, aucune carte sous la bande réservée
  const cssText = fs.readFileSync(ROOT + '/css/style.css', 'utf8');
  const pocketCss = cssText.slice(cssText.indexOf('.pocket {'), cssText.indexOf('.pocket.open'));
  ok(pocketCss.includes('bottom: 84px') && pocketCss.includes('left: 0') && pocketCss.includes('right: 0') && !pocketCss.includes('top: 60px'), 'pochette positionnée en bas de l\'écran (bandeau pleine largeur)');
  const POCKET_H = 146;
  const bandTop = 600 - 34 - POCKET_H;
  const cardsAbove = T.state.session.deck.filter((c) => !c.selected && c.el)
    .every((c) => c._y + c._h <= bandTop + 8);
  ok(cardsAbove, 'pochette en bas : aucune carte ne passe sous la bande réservée');
  ok(T.state.session.deck.some((c) => !c.selected && c.el && c._y + c._h > bandTop - 60), 'les cartes restantes utilisent bien l\'espace au-dessus de la pochette');

  const dropToPocket = async (idx) => {
    const c = d.querySelectorAll('.cards-table .card')[idx];
    const st = T.state.session.deck.find((x) => x.el === c);
    const dx = 500 - (st._x + st._w / 2);
    const dy = 300 - (st._y + st._h / 2);
    ptr(c, 'pointerdown', 200, 200);
    ptr(c, 'pointermove', 200 + dx, 200 + dy);
    ptr(c, 'pointerup', 200 + dx, 200 + dy);
    await sleep(400);
  };
  await dropToPocket(0);
  await dropToPocket(1);
  await dropToPocket(2);
  ok(d.querySelector('.pocket-count').textContent.startsWith('3'), '3 cartes dans la pochette');

  d.querySelector('.mini-remove').click();
  await sleep(100);
  ok(d.querySelector('.pocket-count').textContent.startsWith('2'), "retrait d'une carte de la pochette");
  await dropToPocket(0);
  ok(d.querySelector('.pocket-count').textContent.startsWith('3'), 're-dépôt dans la pochette');
  ok(T.state.session.deck.filter((c) => !c.selected && c.el).every((c) => c._y + c._h <= (600 - 34 - 146) + 8), 're-dépôt : les cartes remontées restent au-dessus de la pochette');

  [...d.querySelectorAll('.session-footer .btn')].find((b) => b.textContent.includes('Mon choix est fait')).click();
  ok(d.querySelector('.step4') !== null, 'étape 4 : décrire son idée');
  ok(d.querySelectorAll('.thumb').length === 3, '3 vignettes en haut');

  d.querySelector('.thumb').click();
  ok(d.querySelector('.modal-overlay .card-big') !== null, "consultation d'une carte sélectionnée");
  d.querySelector('.modal-overlay').click();

  /* grand aperçu : titre complet même pour les cartes à titre court */
  T.showCardModal(T.cardByTitle('Faire du sport ou bouger'));
  const modalTitle = d.querySelector('.modal-overlay .card-big .card-title').textContent;
  ok(modalTitle === 'Faire du sport ou bouger', 'titre complet dans le grand aperçu (pas la version courte)');
  d.querySelector('.modal-overlay').click();

  const gomTitle = d.querySelector('.gommette-title');
  ok(gomTitle !== null && gomTitle.textContent.includes('posez une gommette sur la carte, numérotez-la et indiquez ici le numéro de la gommette'), 'titre exact du champ gommette');
  const gom = d.querySelector('.gommette-input');
  ok(gom !== null, 'second champ de texte (gommette) présent');

  const ta = d.querySelector('.idea-input');
  ta.value = 'Je souhaite un parcours de santé accessible près de chez moi.';
  ta.dispatchEvent(new w.Event('input', { bubbles: true }));
  gom.value = '7';
  gom.dispatchEvent(new w.Event('input', { bubbles: true }));
  ok(T.state.session.description.includes('parcours de santé'), 'texte de description enregistré');
  ok(T.state.session.gommette === '7', 'numéro de gommette enregistré');

  // Retour depuis l'étape 4 → pochette, puis retour à l'étape 4 : textes conservés
  [...d.querySelectorAll('.session-footer .btn')].find((b) => b.textContent.includes('Retour')).click();
  ok(d.querySelector('.step23') !== null && d.querySelector('.pocket.open') !== null, "Retour depuis l'étape 4 → étape 3 (pochette)");
  ok(T.state.session.deck.filter((c) => c.selected).length === 3, 'sélection conservée après retour');
  [...d.querySelectorAll('.session-footer .btn')].find((b) => b.textContent.includes('Mon choix est fait')).click();
  ok(d.querySelector('.step4') !== null, "retour à l'étape 4");
  ok(d.querySelector('.idea-input').value.includes('parcours de santé'), "description conservée en revenant à l'étape 4");
  ok(d.querySelector('.gommette-input').value === '7', "numéro de gommette conservé en revenant à l'étape 4");

  [...d.querySelectorAll('.session-footer .btn')].find((b) => b.textContent.includes('Continuer')).click();
  ok(d.querySelector('.step5') !== null, 'étape 5 : finalisation');
  ok(d.querySelectorAll('.recap-line').length >= 1, 'récapitulatif des cartes');

  const fields = d.querySelectorAll('.field');
  fields[0].value = 'Dupont';
  fields[0].dispatchEvent(new w.Event('input', { bubbles: true }));
  fields[1].value = 'Marie';
  fields[1].dispatchEvent(new w.Event('input', { bubbles: true }));
  fields[2].value = 'marie.dupont@example.fr';
  fields[2].dispatchEvent(new w.Event('input', { bubbles: true }));
  ok(T.state.session.nom === 'Dupont' && T.state.session.prenom === 'Marie' && T.state.session.email === 'marie.dupont@example.fr', 'coordonnées enregistrées');

  /* ---------- XLSX : nouveau format 2 lignes ---------- */

  const rows = T.buildProjectRows(T.state.session);
  ok(rows.length === 2, 'XLSX : 2 lignes');
  const heads = ["Date et heure d'édition", 'Nom', 'Prénom', 'Adresse mail', 'Description du projet', 'Numéro de gommette'];
  ok(heads.every((h, i) => rows[0][i].v === h), 'en-têtes exacts sur la ligne 1');
  ok(rows[0].length === 6 + T.CARDS.length, "une colonne par carte + 6 champs d'en-tête");
  ok(T.CARDS.every((c, i) => rows[0][6 + i].v === c.title), "cartes listées une par case dans l'ordre quoi → où → qui");
  ok(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/.test(rows[1][0]), 'ligne 2 : date et heure de création');
  ok(rows[1][1] === 'Dupont' && rows[1][2] === 'Marie' && rows[1][3] === 'marie.dupont@example.fr', 'ligne 2 : coordonnées');
  ok(rows[1][4] === 'Je souhaite un parcours de santé accessible près de chez moi.', 'ligne 2 : description');
  ok(rows[1][5] === '7', 'ligne 2 : numéro de gommette');
  const nSel = T.state.session.deck.filter((c) => c.selected).length;
  ok(rows[1].slice(6).filter((v) => v === 1).length === nSel && rows[1].slice(6).every((v) => v === 1 || v === ''), 'ligne 2 : « 1 » sous les cartes sélectionnées seulement');
  ok(rows[1].slice(6).some((v) => typeof v === 'number'), 'les « 1 » sont des cellules numériques');

  // sauvegarde XLSX
  [...d.querySelectorAll('.session-footer .btn')].find((b) => b.textContent.includes('Enregistrer mon projet')).click();
  const saved = savedBlobs[savedBlobs.length - 1];
  ok(saved !== undefined, 'fichier XLSX généré');
  const buf = Buffer.from(await saved.arrayBuffer());
  fs.writeFileSync('/tmp/e2e_projet.xlsx', buf);
  ok(buf.length > 2000, 'fichier XLSX non vide (' + buf.length + ' o)');

  ok(d.querySelector('.saved-screen') !== null, 'écran de confirmation');
  await sleep(3200);
  ok(d.querySelector('.menu-screen') !== null, 'retour automatique au menu');

  /* ---------- découvrir les autres idées ---------- */

  const b3after = [...d.querySelectorAll('.menu-buttons .btn')].find((b) => b.textContent.includes('Découvrir les autres idées'));
  ok(b3after !== undefined && b3after.disabled === false, '3e option activée après une sauvegarde');
  b3after.click();
  ok(d.querySelector('.examples-screen') !== null, 'écran des idées enregistrées');
  ok(d.querySelectorAll('.ideas-grid .example-item').length === 1, '1 paquet par projet enregistré');
  ok(d.querySelectorAll('.ideas-grid .example-label').length === 0, 'paquets sans titre');

  // clic sur un paquet d'idée : écran paquet scellé identique aux exemples, puis découpe
  d.querySelector('.ideas-grid .pack').click();
  await sleep(100);
  ok(d.querySelector('.example-detail') !== null, 'idée : écran paquet scellé (identique aux exemples)');
  ok(d.querySelector('.example-detail .pack-instruction').textContent === 'Découpez le long de la ligne pour ouvrir le paquet', 'idée : consigne de découpe affichée');
  [...d.querySelectorAll('.btn')].find((b) => b.textContent.includes('Retour')).click();
  ok(d.querySelector('.examples-screen') !== null, 'idée : Retour → sélection de paquets');
  d.querySelector('.ideas-grid .pack').click();
  const pi = d.querySelector('.example-detail .pack');
  ptr(pi, 'pointerdown', 500, 200);
  ptr(pi, 'pointermove', 400, 200);
  ptr(pi, 'pointermove', 300, 200);
  ptr(pi, 'pointerup', 300, 200);
  await sleep(2400);
  ok(d.querySelector('.example-open') !== null, 'idée : cartes révélées après découpe le long de la ligne');
  ok(d.querySelector('.example-desc').textContent.includes('parcours de santé'), 'description du projet affichée');
  ok(d.querySelector('.gommette-recap') !== null && d.querySelector('.gommette-recap').textContent.includes('Gommette n° 7'), 'gommette affichée si renseignée');
  ok(d.querySelector('.idea-date') !== null, "date d'enregistrement affichée");
  ok(d.querySelectorAll('.example-cards .card').length === 3, 'cartes sélectionnées disposées');
  ok(d.querySelectorAll('.example-cards .card.photo-card').length === 0, 'aucune carte photo dans le paquet des idées');
  const btnPaquets = [...d.querySelectorAll('.btn')].find((b) => b.textContent.includes('Paquets'));
  const btnMenu = [...d.querySelectorAll('.btn')].find((b) => b.textContent.includes('Menu'));
  ok(btnPaquets !== undefined && btnMenu !== undefined, 'boutons « ← Paquets » et « ⌂ Menu »');
  btnPaquets.click();
  ok(d.querySelector('.examples-screen') !== null, "retour → sélection de paquets d'idées");
  [...d.querySelectorAll('.btn')].find((b) => b.textContent.includes('Retour')).click();
  ok(d.querySelector('.menu-screen') !== null, 'retour → menu principal');

  /* ---------- exemples ---------- */

  [...d.querySelectorAll('.menu-buttons .btn')].find((b) => b.textContent.includes('Exemples')).click();
  ok(d.querySelectorAll('.examples-screen .example-item').length === 2, "2 paquets d'exemples");
  [...d.querySelectorAll('.btn')].find((b) => b.textContent.includes('Retour')).click();
  ok(d.querySelector('.menu-screen') !== null, 'retour exemples → menu');

  [...d.querySelectorAll('.menu-buttons .btn')].find((b) => b.textContent.includes('Exemples')).click();
  d.querySelectorAll('.example-item .pack')[0].click();
  ok(d.querySelector('.example-detail') !== null, "détail de l'exemple 1");
  const instrEx = d.querySelector('.example-detail .pack-instruction');
  ok(instrEx !== null && instrEx.textContent === 'Découpez le long de la ligne pour ouvrir le paquet', "consigne en bas de l'écran exemple");
  const p1 = d.querySelector('.pack');
  ptr(p1, 'pointerdown', 500, 200);
  ptr(p1, 'pointermove', 400, 200);
  ptr(p1, 'pointermove', 300, 200);
  ptr(p1, 'pointerup', 300, 200);
  await sleep(2400);
  ok(d.querySelector('.example-open') !== null, 'exemple 1 ouvert');
  ok(d.querySelector('.example-title').textContent.includes("prises d'escalade"), 'titre du projet affiché');
  ok(d.querySelector('.example-desc').textContent.includes('via Ferrata'), 'description affichée');
  ok(d.querySelectorAll('.example-cards .card').length === 7, '7 éléments (5 cartes + 2 photos) disposés');
  ok(d.querySelectorAll('.example-cards .card.photo-card').length === 2, '2 cartes photos avec contour (classe photo-card)');
  ok(d.querySelectorAll('.example-cards .card.photo-card img').length === 2, 'images des cartes photos présentes');

  // tap sur une photo → modal paysage
  const photoCard = d.querySelector('.example-cards .card.photo-card');
  ptr(photoCard, 'pointerdown', 300, 300);
  ptr(photoCard, 'pointerup', 300, 300);
  ok(d.querySelector('.modal-overlay .card-big-photo') !== null, 'modal photo plein écran (paysage)');
  d.querySelector('.modal-overlay').click();

  [...d.querySelectorAll('.btn')].find((b) => b.textContent.includes('Paquets')).click();
  ok(d.querySelector('.examples-screen') !== null, 'retour → sélection d\'exemples');
  [...d.querySelectorAll('.btn')].find((b) => b.textContent.includes('Retour')).click();
  ok(d.querySelector('.menu-screen') !== null, 'retour → menu principal');

  // exemple 2
  [...d.querySelectorAll('.menu-buttons .btn')].find((b) => b.textContent.includes('Exemples')).click();
  d.querySelectorAll('.example-item .pack')[1].click();
  const p2 = d.querySelector('.pack');
  ptr(p2, 'pointerdown', 500, 200);
  ptr(p2, 'pointermove', 400, 200);
  ptr(p2, 'pointermove', 300, 200);
  ptr(p2, 'pointerup', 300, 200);
  await sleep(2400);
  ok(d.querySelector('.example-open') !== null, 'exemple 2 ouvert');
  ok(d.querySelector('.example-desc').textContent.includes('ancienne piscine'), "description de l'exemple 2 affichée");
  ok(d.querySelectorAll('.example-cards .card').length === 10, '10 éléments (7 cartes + 3 photos) disposés');
  ok(d.querySelectorAll('.example-cards .card.photo-card').length === 3, "3 cartes photos dans l'exemple 2");

  // Fichiers d'impression (print/)
  const printDir = ROOT + '/print';
  const cardsPrint = path.join(printDir, 'impression-cartes.html');
  if (fs.existsSync(cardsPrint)) {
    const pc = fs.readFileSync(cardsPrint, 'utf8');
    ok((pc.match(/<div class="cardwrap">/g) || []).length === 53, 'impression-cartes : 53 paires face+dos (36 deck + 7 ex1 + 10 ex2)');
    ok(pc.includes('data:image/jpeg;base64,'), 'impression-cartes : photos incluses en base64');
    ok(pc.includes('data:image/png;base64,'), 'impression-cartes : logo inclus en base64');
    ok((pc.match(/<div class="back-mirror">/g) || []).length === 53, 'impression-cartes : dos présents pour collage (53)');
    ok(!pc.includes('scaleX(-1)'), 'impression-cartes : logo du dos imprimé à l’endroit (pas de miroir)');
    ok(pc.includes('#FF5A52') && pc.includes('#2E7D32') && pc.includes('#1E5AA8') && pc.includes('#ec5f9d'), 'impression-cartes : liserés des 4 couleurs de dos');
    ok(pc.includes('@page { size: A4 landscape'), 'impression-cartes : format A4 paysage');
  } else {
    ok(false, 'impression-cartes.html présent');
  }
  const anim = path.join(printDir, 'fiche-animation.html');
  if (fs.existsSync(anim)) {
    const fa = fs.readFileSync(anim, 'utf8');
    ok(fa.includes('@page { size: A4 portrait'), 'fiche-animation : format A4 portrait');
    ['Présenter le contexte', 'Ouvrir le paquet', 'Découvrir les cartes', 'Choisir sa main', 'Décrire son idée', 'Finaliser'].forEach((s) => {
      ok(fa.includes(s), 'fiche-animation : étape « ' + s + ' » présente');
    });
    ok(fa.includes('10 à 15 min'), 'fiche-animation : durée totale 10 à 15 min');
    ok(fa.includes('jeparticipe@metropole-rouen-normandie.fr'), 'fiche-animation : adresse mail de transmission');
    ok(fa.includes('fiche-projet de l\'appel à projet') && fa.includes('brochure'), 'fiche-animation : remise fiche-projet + brochure à l\'étape Finaliser');
    ok(fa.includes('fiches-projet de l\'appel à projet') && fa.includes('brochures de présentation'), 'fiche-animation : fiches-projet et brochures dans le matériel');
    ok(!fa.includes('application') && !fa.includes('rdinateur') && !fa.includes('ablette'), 'fiche-animation : plus de mention ordinateur/tablette/application');
  } else {
    ok(false, 'fiche-animation.html présente');
  }
  const joueur = path.join(printDir, 'fiche-joueur.html');
  if (fs.existsSync(joueur)) {
    const fj = fs.readFileSync(joueur, 'utf8');
    ok((fj.match(/<li><label>/g) || []).length === 36, 'fiche-joueur : les 36 cartes cochables');
    ok(fj.includes('numéro de gommette'), 'fiche-joueur : champ gommette présent');
    ok(fj.includes('Description du projet'), 'fiche-joueur : champ description présent');
    ok(fj.includes('Adresse mail'), 'fiche-joueur : coordonnées facultatives présentes');
    ok(fj.includes("N'indiquez pas de données personnelles"), 'fiche-joueur : avertissement données personnelles');
    ok(fj.indexOf('Apprendre des choses') < fj.indexOf('Jouer') && fj.indexOf('Jouer') < fj.indexOf('Se reposer'), 'fiche-joueur : cartes Quoi par ordre alphabétique');
    const quoiPos = fj.indexOf('Quoi</div>');
    const ouPos = fj.indexOf('Où</div>');
    const quiPos = fj.indexOf('Avec / Pour qui</div>');
    ok(fj.indexOf('Joker', ouPos) < quiPos && fj.indexOf('Joker', quiPos) > fj.lastIndexOf('Usagers'), 'fiche-joueur : Joker en dernière position de chaque catégorie');
    ok(!fj.includes('Découvrir les autres idées'), 'fiche-joueur : case de publication supprimée');
    ok(fj.includes('Date :') && fj.includes('Lieu :'), 'fiche-joueur : champs date et lieu en haut à droite');
  } else {
    ok(false, 'fiche-joueur.html présente');
  }

  const boite = path.join(printDir, 'boite-cartes.html');
  if (fs.existsSync(boite)) {
    const fb = fs.readFileSync(boite, 'utf8');
    ok(fb.includes('@page { size: A4 portrait'), 'boite-cartes : format A4 portrait');
    ok((fb.match(/Support d'atelier Flash/g) || []).length >= 3, 'boite-cartes : mention « Support d\'atelier Flash » (face, dos, tranches)');
    ok((fb.match(/data:image\/png;base64/g) || []).length === 3, 'boite-cartes : logo présent (en-tête, face avant, dos)');
    ok(fb.includes('#FF5A52') && fb.includes('#001E3E'), 'boite-cartes : couleurs du logo (rouge + bleu)');
    ok(fb.includes('66 × 92 × 16 mm'), 'boite-cartes : dimensions pour 36 cartes indiquées');
    ok(fb.includes('Coller ici') && fb.includes('traits pointillés'), 'boite-cartes : languette à coller + légende des plis');
  } else {
    ok(false, 'boite-cartes.html présente');
  }

  console.log('\n' + pass + ' PASS / ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
