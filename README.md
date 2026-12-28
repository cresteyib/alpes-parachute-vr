# Alpes Parachute VR — Meta Quest 3 (WebXR)

Expérience de parachutisme en réalité virtuelle (WebXR / Three.js) entièrement située au-dessus des **Alpes françaises**, conçue pour fonctionner directement dans le navigateur du **Meta Quest 3** (et également jouable sur PC).

## Accès direct (GitHub Pages)

- **Lien pour Meta Quest 3** : https://cresteyib.github.io/alpes-parachute-vr/
- Ouvre simplement ce lien dans **Meta Quest Browser**, puis clique sur **« ENTRER EN VR — Meta Quest 3 »**.

## Caractéristiques

### Environnement alpin 3D
- Sommets enneigés générés par bruit multifractal à crêtes (*ridged fBm*), falaises granitiques abruptes et vallées glaciaires.
- **Lac d'Émeraude** (shader Fresnel dynamique avec reflets du soleil) et rivière alpine sinueuse.
- Forêt de **2 400 sapins/épicéas** instanciés (seulement 2 appels de rendu pour maintenir 72–90 FPS sur Quest 3).
- Nuages volumétriques dérivant avec le vent (avec brume de traversée stéréo).
- 4 ambiances météo : **Grand Soleil**, **Brume de Vallée**, **Vent de Sommet**, **Crépuscule Doré**.
- Zones d'atterrissage balisées avec cible haute visibilité, **manche à air dynamique** et **fumigène orange** visible depuis 2 000 m, chalets savoyards et ponton sur le lac.

### Avion & parachute réalistes
- Bimoteur turbopropulseur avec cabine ouverte, hélices tournantes, voyant de saut (rouge → vert) et **porte coulissante interactive**.
- Voile **9 caissons ram-air** entièrement visible et animée : ouverture en 3 phases (extracteur → suspentes → gonflage), déformation du bord de fuite au freinage, poignées jaunes interactives et poignée rouge d'ouverture.
- Audio procédural Web Audio : moteur bimoteur étouffé porte fermée / vif porte ouverte, souffle du vent proportionnel à la vitesse, claquement d'ouverture, alerte d'altitude et accord d'atterrissage.

### 4 modes de jeu
1. **Saut Libre** — Chute libre et pilotage sans contrainte.
2. **Défi de Précision** — Vise le centre exact de la cible DZ (score sur distance et douceur de l'arrondi).
3. **Course Aérienne** — 8 portails descendants contre **5 parachutistes IA** (Chloé, Lucas, Camille, Théo, Manon).
4. **Mode Exploration** — Finesse accrue et **6 courants thermiques ascendants** pour planer longtemps le long des falaises.

### 3 zones d'atterrissage (DZ)
- **Lac d'Émeraude** (Facile) — Prairie au bord du lac.
- **Clairière des Sapins** (Moyen) — Alpage encerclé d'épicéas.
- **Col des Aigles** (Expert) — Terrasse en altitude au-dessus des falaises.

## Commandes

### Meta Quest 3 (Touch Plus)
| Situation | Action |
| --- | --- |
| Dans l'avion | Saisis la poignée jaune (Grip/Gâchette) ou appuie sur **A** pour ouvrir la porte, puis avance / pousse le stick / **A** pour sauter. |
| En chute libre | Incline les mains ou le stick gauche pour glisser. Saisis la poignée rouge ventrale ou appuie sur **B** / gâchette droite pour ouvrir la voile. |
| Sous voile | Tire les poignées jaunes (ou gâchettes gauche/droite) pour tourner et freiner (arrondi). |
| Altimètre poignet | Lève le poignet gauche pour lire altitude, vitesse, boussole DZ et alerte sécurité. |
| Menu spatial VR | Bouton **X** gauche (changer mode, DZ, météo, vignette confort ou rejouer). |

### PC (Clavier + Souris)
- **Souris** (clic ou glisser) : regarder librement à 360° (lève les yeux pour voir la voile).
- **E** : ouvrir la porte de l'avion.
- **Espace** : sauter dans le vide / ouvrir le parachute.
- **Z/W, S, Q/A, D** : diriger en chute libre et piloter sous voile.
- **Maj** ou **S** : freiner / arrondi d'atterrissage.
- **M** ou **Échap** : menu · **R** : rejouer immédiatement.
