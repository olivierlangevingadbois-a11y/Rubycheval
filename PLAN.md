# Rubycheval : plan de développement (version 3D)

Un jeu en 3D, calme et joyeux, où Ruby (6 ans) a sa propre écurie. Elle prend soin de ses
chevaux, les personnalise et part en balade avec eux.

Pas de « game over ». Pas de publicité, pas d'achats, pas besoin de savoir lire.

---

## 1. Décisions prises

| Sujet | Décision |
|---|---|
| Appareil | La **Fire HD 10 Kids Pro** de Ruby, avec un profil **Amazon Kids** |
| Style | **3D**, chevaux « jouets » aux formes arrondies, couleurs douces |
| Dessins et modèles 3D | Faits par Claude, entièrement en code |
| Voix | Enregistrée par un parent, à partir de la liste [`PHRASES-A-ENREGISTRER.md`](PHRASES-A-ENREGISTRER.md) |
| Licornes | En apparence seulement : corne, ailes, crinière arc-en-ciel. Aucun pouvoir. |
| Besoins du cheval | **Rien ne baisse quand Ruby ne joue pas.** Le jeu reste simple et ne la retient pas. |
| Temps de jeu | Géré par les parents, donc rien dans le jeu |
| Dépôt GitHub | Public pour l'instant, à passer en **privé** avant d'y mettre les voix |
| Échéance | Aucune. On avance phase par phase, selon les tokens disponibles. |

---

## 2. Principes de design

### Pour une enfant de 6 ans

1. **Aucune lecture nécessaire.** Tout passe par des icônes et une voix. Le texte reste
   affiché en bonus, avec la police [Andika](https://software.sil.org/andika/), faite pour
   les lecteurs débutants.
2. **Jamais d'échec.** Pas de chrono, pas de défaite, pas de cheval malade.
3. **Gros boutons, gestes simples.** Les cibles tactiles font au moins 80 px. Un seul doigt
   suffit, avec un toucher ou un glissement. Pas de pincement, de double-tap ni d'appui long.
4. **Réaction immédiate.** Chaque geste donne un son et une animation. Le décor réagit aussi
   au toucher : un oiseau s'envole, le chat de l'écurie miaule.
5. **Navigation constante.** Le bouton « maison » est toujours en haut à gauche.
6. **Sécurité.** Le jeu fonctionne 100 % hors-ligne. Aucune donnée collectée, aucun lien
   vers l'extérieur.

### Pas de mécanique qui retient l'enfant

Le jeu n'a aucun des mécanismes habituels pour faire revenir les joueurs :

- **pas de baisse dans le temps.** À chaque ouverture, les chevaux sont propres et contents ;
- **pas de récompense quotidienne,** de série de jours ni de « reviens demain » ;
- **pas de notification ;**
- **pas de jauge qui stresse.** Le cheval a juste une petite **envie** (une bulle : carotte,
  brosse, balade…). Ruby peut la combler ou l'ignorer ;
- **l'amitié ne fait que monter.** Elle débloque des surprises : lieux, nouveaux
  chevaux.

### Propres à la 3D

- **La caméra se place toute seule.** Ruby ne la manipule jamais vraiment. Dans les soins,
  un glissement d'un doigt fait tourner la vue autour du cheval, mais seulement dans des
  limites douces.
- **Pas de manette virtuelle.** En balade, Ruby **touche un endroit** et le cheval y va.
- **Vue de trois quarts, au-dessus du cheval.** On voit toujours son cheval en entier, et
  personne n'a mal au cœur.

---

## 3. Contenu du jeu

### 3.1 Les écrans

| Écran | Ce qu'on y voit et ce qu'on y fait |
|---|---|
| **Accueil** | Le cheval de Ruby en 3D qui la salue, et le bouton « Appuie pour jouer » |
| **La cour** | L'écurie vue de dehors, avec un box par cheval. On touche un cheval pour s'en occuper. Un livre ouvre l'album, et l'appareil photo mène au studio. |
| **Soins** | Le cheval de près, dans sa stalle, avec la barre d'outils en bas de l'écran |
| **La sellerie** | Création et personnalisation d'un cheval, qui tourne sur un plateau |
| **La balade** | Un petit monde ouvert en 3D : le pré, puis la forêt, la plage, la montagne |
| **L'album** | Les autocollants et les photos |
| **Le studio photo** | Le cheval devant une toile peinte. Ruby choisit le décor et la pose. |
| **Coin des parents** | Volume, sauvegarde, gestion des chevaux. On l'ouvre en maintenant un cadenas, puis en répondant à une addition. |

### 3.2 Les soins (en 3D)

Ruby glisse un outil de la barre du bas vers le cheval. Le jeu repère la partie du cheval
qu'elle a touchée.

| Action | Geste et effet |
|---|---|
| Nourrir | Elle glisse une carotte, une pomme ou du foin vers la bouche. Le cheval baisse la tête et croque. |
| Abreuver | Elle glisse le seau. Le cheval boit, avec des bulles à la surface. |
| Brosser | Elle frotte le cheval avec la brosse. Les taches de poussière disparaissent une à une, avec des étincelles. |
| Laver | Elle passe l'éponge (mousse), puis le jet d'eau pour rincer. Le cheval s'ébroue. |
| Sabots | Elle touche une patte, le cheval la soulève, et le caillou tombe avec le cure-pied. |
| Câlins | Elle touche la tête. Le cheval ferme les yeux, des cœurs s'envolent et il hennit. |
| Stalle | Elle ramasse le crottin avec la pelle et met de la paille fraîche. |
| Coiffer | Elle tresse la crinière et ajoute des rubans ou des fleurs. |
| Dodo | Elle met la couverture, la nuit tombe sur l'écurie, puis le matin revient. |

### 3.3 La balade (en 3D)

- **Ruby touche le sol et le cheval y va.** Si elle ne fait rien, il broute tranquillement.
- **Trois allures** : pas, trot et galop, avec trois grosses icônes.
- **Les sauts se font tout seuls.** Le cheval saute les troncs et les ruisseaux sur son
  chemin : « Hop ! ».
- **On ramasse et on salue.** Ruby touche les objets pour les ramasser : pommes, fleurs, fers
  à cheval dorés. Elle touche les animaux pour leur dire bonjour : lapins, canards, papillons,
  faon, renard.
- **Les lieux sont reliés par des portails.** Le pré fleuri est ouvert dès le départ. La
  forêt, la plage et la montagne enneigée se débloquent avec l'amitié.
- **Au retour, le cheval est un peu sale et a soif.** Ça ramène naturellement aux soins. Les
  pommes servent à le nourrir et les fleurs à le décorer.

### 3.4 Personnalisation et plusieurs chevaux

- **Création d'un cheval** :
  - silhouette : poney ou cheval ;
  - robe : alezan, bai, noir, gris/blanc, palomino, pie ou appaloosa ;
  - couleur de la crinière et de la queue, arc-en-ciel compris ;
  - marques : liste, étoile, balzanes.
- **Nom** : Ruby choisit dans une liste illustrée, ou un parent tape le nom.
- **Accessoires** : licol, tapis, selle, couverture, bonnet, rubans, fleurs, lunettes de
  soleil, **corne de licorne**, **ailes** (pour l'apparence seulement).
- **Plusieurs chevaux** : Ruby commence avec un cheval. Un nouveau arrive à chaque palier
  d'amitié, jusqu'à 6 chevaux.
- **Plus tard** : un poulain.

### 3.5 Récompenses et petits plus

- **Album d'autocollants.** Chaque « première fois » en rapporte un (environ 30 en tout).
- **Mode photo.** Ruby prend une photo de son cheval dans le décor de son choix.
- **Spectacle.** Chaque cheval gagne un ruban, sans classement.
- **Petits plus éducatifs.** Le vrai vocabulaire (étrille, cure-pied, alezan), des
  « Le savais-tu ? » lus à voix haute, et le nom des couleurs.

---

## 4. Choix techniques

### 4.1 Les outils

| Élément | Choix | Pourquoi |
|---|---|---|
| Moteur 3D | **Three.js** | Léger, très répandu, tourne bien en WebGL sur les tablettes modestes |
| Langage et outillage | TypeScript, Vite, Vitest | Développement rapide et logique testée |
| Interface | HTML et CSS par-dessus la scène 3D | Gros boutons nets, faciles à faire |
| Installation sur la Fire | **Une application Android (APK)** créée avec Capacitor | Une vraie icône, hors-ligne, sans navigateur, ajoutable au profil Amazon Kids |
| Fabrication de l'APK | GitHub Actions, avec l'APK publié dans une « Release » | Rien à installer chez toi |
| Tests rapides | La version web, ouverte dans le navigateur Silk de la Fire | Essayer sans réinstaller |
| Sauvegarde | IndexedDB dans l'app (avec une copie dans `localStorage`), un numéro de version et des migrations | Écrite tout de suite, même si le jeu est fermé d'un coup |

*Alternative écartée : Godot.* Il est plus lourd à monter ici, et plus difficile pour Claude
de vérifier visuellement ce qu'il produit. Avec Three.js, Claude peut prendre des captures
d'écran du jeu directement dans son environnement.

### 4.2 Les modèles 3D, faits en code

Il n'y a aucun fichier 3D à dessiner. Les chevaux et les décors sont **construits par le
code**, à partir de formes simples et arrondies, dans un style jouet ou figurine.

**Le cheval** est une hiérarchie de pièces :

- corps : une capsule ;
- cou et tête : des capsules arrondies, avec un museau ;
- yeux : grands et brillants ;
- oreilles : des cônes ;
- pattes : en deux segments avec genou, plus les sabots ;
- crinière et queue : une chaîne de mèches.

Ce qui découle de cette construction :

- **Les variantes ne coûtent presque rien.** Le poney est le même cheval avec d'autres
  proportions. La robe, les marques et les accessoires sont de simples paramètres.
- **Les animations sont calculées.** Les allures (pas, trot, galop), la respiration, les
  oreilles, la queue, le clignement des yeux, le moment où il mange, le câlin : tout est
  calculé à partir de ces pièces, sans fichier d'animation.
- **Les robes à motifs** (pie, appaloosa) viennent de petites textures générées par le code.

**Le rendu** :

- matériaux à l'ombrage doux, style « toon » ;
- une ombre ronde sous chaque animal plutôt que de vraies ombres ;
- un brouillard léger au loin.

**Les décors** :

- arbres, rochers, clôtures, fleurs et grange en formes simples (low-poly) ;
- l'herbe et les fleurs dupliquées de façon efficace (instanciation).

**Packs gratuits (CC0)** : Kenney ou Quaternius peuvent compléter les décors si besoin.

### 4.3 Le budget de performance pour la Fire

La Fire HD 10 est la plus puissante de la gamme, mais elle reste modeste :

| Indicateur | Objectif |
|---|---|
| Images par seconde | ≥ 30 en jeu |
| Résolution de rendu | pixelRatio ≤ 1,5, réduit automatiquement si ça rame |
| Triangles visibles | Moins de 120 000 (environ 70 000 sans les ombres à la fin de la phase 1) |
| Appels de dessin | Moins de 100 |
| Textures | 512 px maximum |
| Ombres dynamiques | Une seule, celle du cheval, coupée si ça rame |
| Taille de l'APK | Moins de 40 Mo |

### 4.4 Son et voix

- **La voix** : les fichiers enregistrés par un parent (n'importe quel format). Claude les
  convertit, les nettoie et égalise leur volume. **Le jeu marche aussi sans voix**, grâce aux
  icônes, ce qui permet d'avancer avant les enregistrements.
- **Les bruitages** (hennissements, sabots, croquements, bulles) : banques gratuites CC0, ou
  sons générés par le code.
- **La musique** : douce, libre de droits.

### 4.5 L'architecture

```
src/
  main.ts                démarrage, boucle de rendu, changement de scène
  scenes/                Accueil, Ecurie, Soins, Balade, Sellerie, Album, CoinParents
  cheval/
    anatomie.ts          squelette et formes du cheval et du poney
    mouler.ts            modelage, fait à la fabrication du jeu et non sur la tablette
    construire.ts        assemble le cheval 3D selon ses couleurs
    animer.ts            allures, respiration, queue, oreilles, gestes
    accessoires.ts
  monde/                 terrain, arbres, grange, animaux, objets à ramasser
  ui/                    boutons, barre d'outils, bulles (HTML et CSS)
  audio/                 voix, bruitages, musique
  model/                 logique pure, sans Three.js, testée
    cheval.ts  envies.ts  amitie.ts  recompenses.ts  sauvegarde.ts
  data/                  robes, objets, lieux, autocollants, phrases
public/voix/             fichiers audio des phrases
android/                 projet Capacitor (généré)
```

```ts
interface Cheval {
  id: string;
  nom: string;
  silhouette: 'poney' | 'cheval';
  robe: 'alezan' | 'bai' | 'noir' | 'gris' | 'palomino' | 'pie' | 'appaloosa';
  criniere: string;                 // couleur, ou 'arc-en-ciel'
  marques: string[];                // 'liste', 'etoile', 'balzanes'...
  accessoires: Partial<Record<'tete' | 'dos' | 'criniere' | 'corne' | 'ailes', string>>;
  amitie: number;                   // ne fait que monter
}

interface Partie {
  version: number;
  chevaux: Cheval[];
  inventaire: Record<string, number>;  // pommes, fleurs ramassées...
  autocollants: string[];
  lieuxDebloques: string[];
  reglages: { volume: number };
}
// L'état du moment (envie, saleté…) n'est pas sauvegardé :
// chaque partie commence avec des chevaux propres et contents.
```

### 4.6 Pièges connus sur la Fire

- **Profil Amazon Kids.** Le navigateur y est très limité. L'APK se partage avec le profil
  de Ruby depuis les réglages parents d'Amazon Kids (« Ajouter du contenu »).
- **Installer un APK.** Il faut autoriser les « applications de sources inconnues » pour le
  navigateur ou le gestionnaire de fichiers. C'est une manipulation à faire une seule fois.
- **Mises à jour sans perdre la sauvegarde.** L'APK doit toujours être signé avec **la même
  clé**. La clé est
  fabriquée une seule fois par GitHub et rangée dans une « release » en brouillon nommée
  `cle-signature`, visible seulement par qui peut écrire dans le dépôt. **Ne pas la supprimer** :
  sans elle, il faudrait désinstaller le jeu et Ruby perdrait sa partie.
- **Bouton « retour » d'Android.** Il ramène à l'écurie et ne ferme jamais le jeu par
  accident.
- **Orientation.** Le jeu est verrouillé en paysage.
- **Son.** Il démarre au premier toucher, sur l'écran d'accueil.
- **Performance.** La qualité s'ajuste automatiquement : si les images par seconde chutent,
  la résolution et le nombre de fleurs diminuent.

---

## 5. Plan par étapes

Chaque phase donne une version qu'on peut essayer sur la Fire. Taille relative : **P**
(petite), **M** (moyenne), **G** (grande).

**État :** toutes les phases sont faites, de 0 à 7. Ruby peut créer ses chevaux, en prendre soin
de toutes les façons prévues, partir en balade dans quatre lieux, adopter jusqu'à six chevaux,
gagner des rubans au spectacle et remplir son album. Il reste à mesurer la fluidité sur la vraie tablette, surtout en balade.

| Phase | Contenu | Taille |
|---|---|---|
| **0. Fondations** ✅ | Projet Vite, TypeScript et Three.js. Scène 3D avec du sol et du ciel. Interface HTML. Fabrication automatique de l'APK. Mesure des images par seconde sur la Fire. | P |
| **1. Le cheval 3D** ✅ | Cheval construit en code, avec ses robes et la crinière. Animations au repos (respiration, queue, oreilles, yeux). Il hennit quand on le touche. **On valide son look avec toi** avant d'aller plus loin. | G |
| **2. Premiers soins (MVP)** ✅ | La stalle. Nourrir, abreuver, brosser, câliner. Les envies, l'amitié, la sauvegarde. Les voix du lot 1 si elles sont prêtes. | M |
| **3. Création et sellerie** ✅ | Création d'un cheval : silhouette, robe, crinière, marques, nom. Les accessoires, dont la corne et les ailes. | M |
| **4. La balade** ✅ | Le pré fleuri. Le déplacement au toucher, les trois allures, les sauts automatiques. Les objets à ramasser, les animaux. Le retour à l'écurie. | G |
| **5. L'écurie complète** ✅ | Le lavage, les sabots, le nettoyage de la stalle, la coiffure, le dodo (nuit puis matin). Le coin des parents. | M |
| **6. Plusieurs chevaux et album** ✅ | La grange avec une stalle par cheval. L'adoption par palier d'amitié, l'album d'autocollants, le mode photo. | M |
| **7a. Nouveaux lieux** ✅ | Forêt, plage et montagne enneigée en balade, avec leurs animaux | moyenne |
| **7b. Poulain** ✅ | Un bébé cheval qui suit sa maman | moyenne |
| **7c. Spectacle et mini-jeux** ✅ | Rubans, compter, couleurs | moyenne |
| **7d. Saisons** ✅ | Halloween, Noël, Pâques… en décor de l'écurie | petite |

**Version « cadeau » minimale : phases 0 à 3.** Ruby a son propre cheval en 3D, elle peut le
créer, le décorer et en prendre soin.

### Pour économiser les tokens

- **Une phase par session.** Le contexte reste court, et chaque phase se termine par un
  commit propre.
- **Tout est fait en code**, sans aller-retour pour chercher des fichiers 3D.
- **Peu de captures d'écran.** Claude en prend surtout en fin de phase, pour vérifier.
- **Tes retours, groupés.** Tu essaies chaque phase avec Ruby et tu envoies tous ses
  commentaires d'un coup (voir `IDEES-RUBY.md`).

---

## 6. Impliquer Ruby

- Avant la phase 1, elle **dessine son cheval rêvé**. Une photo du dessin guide le look 3D.
- Elle choisit les couleurs, les noms et les lieux de balade.
- Après chaque phase, une courte séance d'essai. On l'observe sans aider, et on note ce
  qu'elle essaie de toucher, ce qui la bloque et ce qu'elle réclame.
- Ses idées vont dans `IDEES-RUBY.md`.

---

### Ce que la phase 2 a précisé

- **Un objet se glisse ou se touche.** Touché, il va tout seul jusqu'au cheval. Lâché n'importe
  où, aussi. Rapporté dans la barre, il se range.
- **Les envies s'arrêtent d'elles-mêmes** après 6 par partie : le cheval est comblé. Les soins
  restent possibles, sans rien demander.
- **N'importe quel repas comble une petite faim**, même si la bulle montre une carotte.
- **L'amitié** : 1 point par soin, 3 quand il répond à une envie. Paliers à 8, 24, 48, 80 points.
- **Les voix** se déposent dans `src/voix/` avec leur code (`acc-01.mp3`). Le jeu les prend
  automatiquement ; en attendant, le texte s'affiche.

### Ce que la phase 3 a précisé

- **La création est guidée** : une question à la fois, avec une grosse flèche. Elle se lance
  tant que le cheval n'a pas de nom. Un cheval des versions précédentes garde son look et son
  amitié : le jeu lui demande seulement son nom.
- **Les noms se choisissent sur un dessin** (Étoile, Soleil, Lune, Nuage, Flocon, Éclair,
  Biscuit, Fraise), ou s'écrivent au clavier avec le crayon (14 lettres au plus).
- **Tous les accessoires sont disponibles dès le début** : rien à débloquer ni à attendre.
  Toucher un accessoire le met, le retoucher l'enlève.
- **Une seule couleur pour toute la tenue** (6 choix). La corne, les ailes, les fleurs et le
  tapis arc-en-ciel gardent les leurs.
- **La selle, la couverture et les ailes s'enlèvent toutes seules** pendant le brossage, puis
  reviennent.
- **Vérifier le jeu** : `npm test` pour la logique et les formes, puis `npm run apercu` et
  `node scripts/jouer.mjs` pour jouer automatiquement à tous les parcours.

### Ce que la phase 4 a précisé

- **Toucher le sol y envoie le cheval ; garder le doigt posé le guide** en continu. Toucher le
  ciel l'envoie loin dans cette direction. Une main montre quoi faire si Ruby hésite.
- **Il ne peut pas rester coincé** : il contourne les arbres et les rochers, et saute tout seul
  les troncs, les barres et le ruisseau. Toucher un tronc veut dire « saute-le ».
- **Cinq fers dorés sont cachés à chaque balade**, à des endroits différents, chacun signalé par
  une colonne de lumière. Le cinquième fait apparaître un arc-en-ciel. Rien n'oblige à les chercher.
- **Le cheval croque les pommes** qu'il trouve. Ramasser des fleurs a été laissé de côté : il y en
  a partout, et le jeu reste plus simple.
- **Les animaux viennent dire bonjour**, puis suivent le cheval un moment. Aucun ne s'enfuit.
- **Le retour** se fait par le bouton de l'écurie ou en touchant la grange. Le cheval a alors soif,
  puis aimerait être brossé.
- **Un seul lieu à cette étape** : le pré, avec son étang, son ruisseau et son petit bois. La forêt,
  la plage et la neige sont arrivées à la phase 7.
- **La mesure des triangles** : 130 000 à 160 000 en balade à la meilleure qualité, un peu plus que
  les 120 000 visés. Le jeu baisse la qualité tout seul si la tablette ralentit.

### Ce que la phase 5 a précisé

- **La grange passe à la phase 6.** Avec un seul cheval, ce serait une pièce de plus à traverser
  pour rien. Elle arrivera avec le deuxième cheval.
- **La barre d'outils a deux pages** : nourrir et prendre soin. Le bouton jaune passe de l'une à
  l'autre, et la bonne page s'ouvre toute seule quand le cheval demande quelque chose.
- **L'outil reste en main** jusqu'à la fin du soin, et la caméra se place d'elle-même. Après deux
  secondes d'hésitation, une main montre où toucher.
- **Rien ne peut être raté** : n'importe quelle patte cache un caillou, l'éponge devient une douche
  quand il y a assez de mousse, et chaque coup de peigne fait avancer les tresses.
- **Les tresses sont un accessoire** : elles restent, se combinent avec les rubans et les fleurs, et
  s'enlèvent à la sellerie.
- **Le dodo conclut la partie.** Après six envies comblées, le cheval a sommeil. Il dort tant que
  Ruby ne touche pas le soleil : on peut donc éteindre la tablette sur « bonne nuit ». Au matin,
  une nouvelle série d'envies commence.
- **Le coin des parents** : volume de la voix et des bruits, images par seconde, code de sauvegarde
  à copier, et remise à zéro. Le nom et le look du cheval se changent déjà dans le jeu.

### Ce que la phase 6 a précisé

- **Une cour ensoleillée plutôt qu'une grange.** On voit tous les chevaux d'un coup, chacun à la
  porte de son box de couleur avec son nom. Le bouton maison remonte toujours d'un cran : de la
  balade à la stalle, de la stalle à la cour.
- **L'adoption suit l'amitié totale** de tous les chevaux : à 8, 24, 48, 80 et 120 points. Le
  nouveau cheval attend dans la cour aussi longtemps qu'il faut. Ruby choisit tout son look et son
  nom, et elle peut revenir en arrière sans rien perdre. Un cœur qui se remplit montre où en est
  le prochain.
- **Chaque cheval a sa propre amitié et ses propres envies.** Aucun n'est triste d'attendre.
- **Trente autocollants, tous des « premières fois ».** Aucun n'expire. Ceux qui manquent se
  devinent à leur silhouette, et toucher un autocollant gagné redit sa phrase. S'il y en a
  plusieurs d'un coup, ils défilent plus vite et la phrase n'est dite qu'une fois.
- **Le studio photo** : six toiles peintes et six poses. L'appareil est aussi là pendant la balade.
  L'album garde les 40 dernières photos, sur la tablette seulement : elles ne sont pas dans le
  code de sauvegarde.
- **La sauvegarde a changé de place.** En testant les photos, on a vu que `localStorage` pouvait
  perdre les derniers moments si le jeu était fermé d'un coup. Tout est maintenant écrit
  immédiatement dans IndexedDB, et les anciennes parties sont reprises telles quelles.
- **Des chevaux allégés dans la cour** : environ trois fois moins de triangles, et des ombres
  recalculées une image sur trois.

### Ce que la phase 7 a précisé

La phase 7 se fait en étapes, chacune avec une version jouable. **Étape 7a, les nouveaux lieux :**

- **Un moteur, quatre plans.** Chaque lieu est décrit en une page (eau, chemin, obstacles, arbres,
  objets) dans `src/balade/plans.ts`, et ses couleurs dans `paysages.ts`. En ajouter un cinquième
  est rapide.
- **Mêmes repères partout.** Le départ, la maison et les gestes ne changent pas. Toucher la maison
  (grange, cabane, cabine de plage ou chalet) ramène toujours à l'écurie.
- **Les chemins s'ouvrent avec l'amitié totale** : la forêt à 16 points, la plage à 36, la montagne
  à 64. C'est entre les arrivées de chevaux, pour étaler les surprises. Un chemin ouvert le reste.
- **« Où veux-tu aller ? »** montre quatre grandes images. Un chemin fermé a un cœur qui se remplit.
  Tant qu'il n'y a que le pré, on y va directement.
- **Rien de dangereux.** Le cheval entre dans la mer jusqu'aux genoux, pas plus. L'étang de la
  montagne est gelé et porte le cheval.
- **Une deuxième page d'album** avec 12 autocollants : les trois lieux et neuf animaux.
- **Le même budget de dessin que le pré** : 130 000 à 170 000 triangles selon l'endroit. Chaque lieu
  se construit à la première visite, derrière le voile.

**Étape 7b, le poulain :**

- **Un vrai bébé, pas un cheval rétréci.** Il a son propre modèle : grandes pattes fines, dos court,
  grosse tête, crinière en brosse. Il est plus petit si sa maman est un poney.
- **Il naît la nuit.** À 30 points d'amitié en tout, le bouton du dodo brille. Au matin, un bébé est
  là, à côté du cheval qui a dormi : c'est Ruby qui choisit la maman. La surprise attend aussi
  longtemps qu'il faut.
- **Un seul poulain, toujours avec sa maman** : dans sa stalle, devant son box, en balade et au
  studio. Il n'a pas de besoins : on peut le caresser, c'est tout.
- **Ruby choisit ses couleurs et son nom**, et peut les changer plus tard avec le bouton du look. Si
  sa maman porte une corne ou des ailes, il en a aussi.
- **En balade, il refait le chemin de sa maman** (`src/balade/suiveur.ts`) : à côté d'elle quand il y
  a de la place, derrière sinon. Il saute où elle a sauté, et nage là où elle a pied.
- **Trois autocollants de plus**, et trois places libres dans l'album pour la suite.
- **Le poulain ajoute environ 10 000 triangles** en balade.

**Étape 7c, le spectacle et les mini-jeux :**

- **Un chapiteau, à partir de la cour.** Onze animaux des balades sont dans les gradins, suivent le
  cheval des yeux et applaudissent. Le poulain regarde sa maman du bord de la piste.
- **Trois numéros, ouverts dès le début**, d'environ une demi-minute à une minute :
  - **Les couleurs** : sauter la barrière de la même couleur que la pastille ; une, puis deux, puis
    trois à la suite. Les couleurs trop proches ne sont jamais ensemble.
  - **Compter** : de 2 à 9 choses, en rangées de cinq, et trois nombres au choix. Le cheval répond en
    tapant du sabot. Toucher les choses aide à les compter.
  - **Le grand spectacle** : quatre figures au choix parmi six (révérence, debout, tourner, danser,
    sauter, galoper). Rien à réussir.
- **Aucune mauvaise réponse ne se paie.** La pastille bondit, ou on compte ensemble, et Ruby rejoue.
- **Un ruban par numéro et par cheval**, sans classement. Le cheval le reçoit sur le poitrail, puis
  il reste accroché au-dessus de sa porte dans la cour. Un numéro peut se rejouer autant qu'elle veut.
- **Trois autocollants de plus** : les deux pages de l'album sont pleines (48).
- **La logique** est dans `src/model/spectacle.ts`, le déroulement dans `src/spectacle/spectacle.ts`.

**Étape 7d, les décors de saison :**

- **L'écurie se décore toute seule** selon la date de la tablette : Noël (1er décembre au 6 janvier),
  Halloween (1er octobre au 2 novembre) et Pâques (trois semaines avant, une semaine après).
- **Rien à manquer.** Un bouton dans la cour montre les quatre décors, toute l'année, dont « sans
  décor ». Le choix de Ruby passe avant le calendrier, jusqu'à la fête suivante.
- **La cour change au complet** : ciel, lumière, sol, arbres, guirlandes, et neige, feuilles ou
  pétales qui tombent. **La stalle aussi** : guirlandes, vue par la fenêtre et petit décor.
- **Deux surprises à toucher par fête** dans la cour : le sapin et le bonhomme de neige, les
  citrouilles et le fantôme, le panier d'œufs et le lapin. Halloween reste souriant.
- **Pas d'autocollant ni de récompense** liés aux fêtes.
- **Les dates** sont dans `src/model/saison.ts`, les décors dans `src/monde/fetes.ts`. Pour essayer une
  date : `?jour=2026-10-31` ; un décor : `?decor=paques`.

## 7. Essayer le jeu sur la tablette

1. Dans le **profil parent** de la Fire, ouvrir Silk et télécharger
   [`rubycheval.apk`](https://github.com/olivierlangevingadbois-a11y/Rubycheval/releases/download/essai/rubycheval.apk).
2. Ouvrir le fichier et autoriser l'installation depuis Silk quand la tablette le demande.
3. Dans les réglages d'Amazon Kids, ajouter Rubycheval au contenu du profil de Ruby.

**Mesurer la fluidité :** 5 touchers rapides dans le coin en haut à droite affichent le nombre
d'images par seconde. L'objectif est d'au moins 30.

## 8. Pour travailler sur le code

| Commande | Effet |
|---|---|
| `npm run dev` | Lance le jeu dans le navigateur |
| `npm test` | Lance les tests |
| `npm run apercu` | Fabrique une page HTML unique dans `dist-apercu/` |
| `node scripts/captures.mjs <dossier> "nom=robe=pie&angle=1"` | Prend des images du jeu |

L'APK est fabriqué par GitHub à chaque changement du code et déposé dans la Release « essai ».
