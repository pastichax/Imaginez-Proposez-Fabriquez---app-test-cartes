# Imaginez, Proposez, Fabriquez — app d'atelier cartes

Application web tactile (téléphone et tablette, format **paysage**) d'aide à l'animation
d'ateliers rapides avec un citoyen : le participant ouvre un paquet de cartes scellé,
découvre les cartes, choisit sa main, décrit son idée et finalise un projet exporté
en fichier XLSX.

## Lancer l'application

Aucune dépendance ni build : servir le dossier et ouvrir la page dans un navigateur.

```bash
# au choix :
python3 -m http.server 8080
npx serve .
```

Puis ouvrir `http://<adresse>:8080` sur la tablette/le téléphone (ou sur PC :
l'application fonctionne aussi à la souris — glisser pour découper ou déplacer
les cartes, molette/pression pour le reste).
Astuce : « Ajouter à l'écran d'accueil » pour un usage plein écran comme une app.

L'application fonctionne entièrement hors ligne (aucun CDN, génération XLSX locale).
Le mode paysage est imposé : un message invite à tourner l'appareil en mode portrait
(détection fiable par JavaScript, mise à jour à chaque rotation), avec un bouton
« Utiliser quand même » en filet de sécurité.

**Compatibilité** : le code JavaScript est vérifié compatible ES2016 (Chrome 53+,
Safari 11+ environ) pour ne pas laisser les smartphones anciens sur un écran blanc.
Si un problème survient malgré tout, un bandeau d'erreur lisible s'affiche au lieu
d'une page vide (y compris si `index.html` est ouvert sans son dossier `css/`/`js/`/`assets/`).
Un test vérifie la compatibilité de syntaxe à chaque exécution (parseur acorn ES2016).

## Menu principal

- **Exemples** — paquets de projets témoin, à ouvrir et découvrir.
- **Lancer la session** — parcours en 5 étapes décrit ci-dessous.
- **Découvrir les autres idées** — paquets correspondant aux projets enregistrés
  précédemment sur l'appareil (stockage local). Tant qu'aucun projet n'a été
  enregistré, le bouton est désactivé avec le sous-titre
  « Pas encore d'idée... Proposez la vôtre ! ». Les paquets n'ont pas de titre ;
  comme pour les exemples, on clique sur le paquet puis on le découpe le long de
  la ligne : les cartes sélectionnées par le joueur (celles marquées « 1 » dans
  le XLSX — jamais de cartes photos) jaillissent du paquet, avec la description
  du projet, la gommette éventuelle et la date. Boutons « ← Paquets » (retour à
  la sélection) et « ⌂ Menu ».

## Déroulé d'une session (5 étapes)

Un bouton « ← Retour » permet de revenir à l'étape précédente à partir de la
2e étape ; les textes saisis sont conservés quand on revient en arrière puis
avance à nouveau.

1. **Ouvrir le paquet** — paquet « booster » 3D à bords crantés (foil, bandes, logo) ;
   manipulation libre au doigt, puis découpe le long de la ligne brillante (dans les
   deux sens) : la partie découpée s'écarte progressivement, puis la partie supérieure
   s'envole et les cartes jaillissent vers le haut tandis que le paquet quitte l'écran.
   Consigne rappelée en bas de l'écran : « Découpez le long de la ligne pour ouvrir
   le paquet ».
2. **Découvrir les cartes** — les cartes se déposent en trois groupes selon leur
   couleur : « Quoi » (dos rouge), « Où » (dos vert), « Avec / Pour qui » (dos bleu) ;
   l'ordre à l'intérieur de chaque groupe est aléatoire. Déplacement au glisser,
   zoom à deux doigts, tap pour agrandir.
3. **Choisir sa main** — la pochette s'ouvre en bandeau en bas de l'écran (les
   cartes se rangent au-dessus, elle ne recouvre rien) ; on y dépose les cartes
   voulues (autant que souhaité, défilement horizontal) et on peut les en retirer.
   Bouton « Mon choix est fait ».
4. **Décrire son idée** — les cartes choisies en vignettes en haut (tap pour
   consulter), champ texte clavier en dessous, puis un second champ petit pour le
   numéro de gommette : « Si vous avez en tête un endroit précis, posez une gommette
   sur la carte, numérotez-la et indiquez ici le numéro de la gommette ».
5. **Finaliser** — nom, prénom, adresse mail (facultatifs), puis « Enregistrer mon
   projet » : génération d'un fichier XLSX téléchargé sur l'appareil, puis retour au menu.

## Les 36 cartes

- **Quoi (11)** : Jouer, Jardiner, Profiter du paysage, Se poser et discuter,
  Faire du sport ou bouger, Se reposer, Exposer des oeuvres d'art,
  Se souvenir ou apprendre l'histoire, Protéger la nature, Apprendre des choses, Joker.
- **Où (13)** : Pied d'immeuble, Parc urbain, Espace naturel, Jardin partagé, Friche,
  Place, Trottoir ou bord de route, Joker, Aire de jeux, Parking,
  Zone d'activité économique ou zone commerciale, Cimetière, Chemin.
- **Avec / Pour qui (12)** : Association, Riverains, Commerçants, Entreprises,
  Usagers d'un lieu ou d'un équipement, Commune ou métropole, Autre acteur public,
  Jeunes, Personnes âgées, Personnes isolées, Salariés, Joker.

Chaque carte a un pictogramme SVG coloré correspondant à son titre. Les titres
longs (ex. « Zone d'activité économique ou zone commerciale ») s'affichent en
**version courte** sur la face des cartes (texte borné à 3 lignes, pictogramme
adapté) ; le titre complet reste utilisé dans les données et le fichier XLSX,
et s'affiche dans le grand aperçu au tap.

## Exemples

Le menu « Exemples » propose 2 paquets scellés :

1. **Des prises d'escalade sur un bord de route** (via ferrata sur un mur soutenant
   une route) — 5 cartes + 2 photos.
2. **Un parc sur le terrain d'une ancienne piscine** — 7 cartes + 3 photos.

Les **cartes photos** (format paysage, contour rose, sans texte) n'apparaissent que
dans les paquets des exemples ; un tap les affiche en grand.

On sélectionne un paquet, on le découpe le long de la ligne brillante : les cartes
sortent dans un ordre aléatoire et se disposent à l'écran, avec le titre du projet
en haut et sa description dans un encadré à côté. Boutons de retour vers la
sélection, puis vers le menu principal.

## Fichier XLSX généré

Deux lignes :

- **Ligne 1 (en-têtes)** : Date et heure d'édition · Nom · Prénom · Adresse mail ·
  Description du projet · Numéro de gommette · puis toutes les cartes, une par case,
  dans l'ordre quoi → où → avec/pour qui.
- **Ligne 2 (données)** : date et heure de création du fichier, données saisies par
  le joueur, puis `1` sous chaque carte sélectionnée (cases vides sinon).

En parallèle, chaque projet enregistré est mémorisé localement (localStorage) et
devient consultable via « Découvrir les autres idées ».

## Structure

```
index.html            Page unique
css/style.css         Styles (paysage, tactile, paquet 3D, pochette, cartes photos)
js/cards.js           Données des 36 cartes, pictogrammes SVG, 2 exemples + photos
js/xlsx.js            Générateur XLSX autonome (ZIP + Office Open XML, sans dépendance)
js/app.js             Navigation, gestes (glisser, pincer, découpe), écrans
assets/logo.png       Logo « Imaginez / Proposez / Fabriquez »
assets/photos/        Photos des exemples (cartes photo paysage, contour rose)
print/                Fichiers d'impression A4 (voir ci-dessous)
test/e2e.test.js      Test fonctionnel headless (jsdom)
```

## Version cartes à jouer physiques (dossier `print/`)

Trois fichiers HTML autonomes (aucune dépendance, images incluses), à ouvrir dans un
navigateur et à imprimer :

- **`impression-cartes.html`** — les 53 cartes en format cartes à jouer (63,5 × 88,9 mm,
  format poker) : le deck complet (36 cartes) + les decks des deux exemples (cartes photos
  incluses). Chaque carte est imprimée avec son dos juste à sa droite : dos avec logo
  (imprimé à l'endroit) et liseré de la couleur de catégorie (rouge Quoi, vert Où, bleu
  Avec/Pour qui, rose pour les photos). Imprimer en A4 paysage, échelle 100 %, recto
  simple, avec « graphiques d'arrière-plan » activés ; découper puis coller chaque face
  avec son dos.
- **`boite-cartes.html`** — patron de boîte à rabats (tuck box, A4 portrait, 1 page) pour
  ranger le deck complet : à imprimer, découper, plier et coller. Face avant et dos aux
  couleurs du logo (rouge #FF5A52, bleu #001E3E) avec mention « Support d'atelier Flash »,
  tranches rouges, rabats bleus. Boîte finie : 66 × 92 × 16 mm. Légende traits pleins
  (découpe) / pointillés (plis) + étapes de montage.
- **`fiche-animation.html`** — fiche explicative A4 (1 page) pour animer l'atelier en
  version cartes physiques : matériel, déroulé des 5 étapes (10 à 15 min), conseils
  d'animation, transmission des fiches après l'atelier (scan/photo →
  jeparticipe@metropole-rouen-normandie.fr).
- **`fiche-joueur.html`** — fiche à compléter par le joueur (A4, 1 page) : champs date et
  lieu, les 36 cartes à cocher par famille (ordre alphabétique, Joker en dernier), titre
  de l'idée, champ gommette, description, coordonnées facultatives avec cases de
  consentement.

## Tests

Un test fonctionnel headless (jsdom) couvre le parcours complet : données des cartes
et des exemples, détection d'orientation, menu (3e option désactivée/activée),
session (5 étapes, découpe du paquet, glisser/déposer dans la pochette, retour,
persistance des textes), contenu du XLSX (2 lignes), idées enregistrées et exemples
(photos incluses).

```bash
npm i jsdom && node test/e2e.test.js   # depuis la racine du projet
```
