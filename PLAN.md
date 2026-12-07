# Rubycheval : plan de développement

Un jeu calme et joyeux où Ruby (6 ans) a sa propre écurie. Elle prend soin de ses
chevaux (nourrir, brosser, laver, câliner), les personnalise et part en balade avec eux.

Pas de « game over ». Pas de publicité, pas d'achats, pas besoin de savoir lire.

---

## 1. Principes de design pour une enfant de 6 ans

Ces règles passent avant toute fonctionnalité.

1. **Aucune lecture nécessaire.** Tout passe par des icônes et une voix. Le texte reste
   affiché en bonus, en grosses lettres, avec une police faite pour les lecteurs débutants
   ([Andika](https://software.sil.org/andika/)). Ça peut l'aider à apprendre à lire.
2. **Jamais d'échec.** Pas de chrono, pas de défaite, pas de cheval malade ou qui meurt.
   Au pire, le cheval a l'air un peu triste et une bulle montre ce qu'il veut.
3. **Pas de culpabilité.** Si Ruby ne joue pas pendant une semaine, les jauges ne descendent
   pas sous un plancher (par exemple 30 %). Le cheval l'accueille avec joie : « Tu m'as
   manqué ! ». On évite l'effet Tamagotchi stressant.
4. **Gros boutons, gestes simples.** Les cibles tactiles font au moins 80 px. Le
   glisser-déposer a des zones de dépôt larges et aimantées. Un seul tap suffit partout :
   pas de double-tap, pas d'appui long (sauf pour le coin des parents).
5. **Réaction immédiate.** Chaque geste donne un son et une animation en moins de 100 ms.
   Le décor réagit aussi au toucher : un oiseau s'envole, le chat de l'écurie miaule.
6. **Navigation constante.** Le bouton « maison » est toujours au même endroit, en haut à gauche.
7. **Sécurité.** Le jeu marche 100 % hors-ligne une fois installé. Aucune donnée collectée,
   aucun lien vers l'extérieur.
8. **Fin de session douce (option parent).** Après X minutes, le cheval bâille et va dormir :
   « À demain, Ruby ! ».
9. **Lisible pour tous.** Les jauges combinent forme et couleur, jamais la couleur seule.

---

## 2. Contenu du jeu

### 2.1 Les écrans

| Écran | Rôle |
|---|---|
| **Accueil** | Gros cheval animé et bouton « Appuie pour jouer ». Ce premier toucher sert aussi à activer le son sur iPad. |
| **L'écurie** (écran central) | Les stalles avec les chevaux. Une bulle apparaît au-dessus d'un cheval qui a besoin de quelque chose. Des portes mènent au pré (balade), à la sellerie et à l'album. |
| **Soins** | Gros plan d'un cheval, avec la barre d'outils en bas. |
| **La sellerie** | Personnalisation : robe, crinière, accessoires. |
| **La balade** | Défilement horizontal dans le lieu choisi. |
| **L'album** | Autocollants gagnés et photos des chevaux. |
| **Coin des parents** | Réglages, derrière une porte protégée. |

Esquisse de l'écran Soins :

```
┌────────────────────────────────────────────────────────────┐
│ [maison]           [faim] [soif] [propre] [coeur] [dodo]   │
│                                                            │
│                          (bulle : carotte)                 │
│                ~~~~ GROS CHEVAL ANIMÉ ~~~~                 │
│                                                            │
│────────────────────────────────────────────────────────────│
│ [carotte] [pomme] [foin] [seau] [brosse] [éponge] [rubans] │
└────────────────────────────────────────────────────────────┘
```

### 2.2 Les soins

| Action | Geste | Effet |
|---|---|---|
| Nourrir | Glisser une carotte, une pomme ou du foin vers la bouche | Faim comblée, bruit de croquement |
| Abreuver | Glisser le seau d'eau | Soif comblée |
| Brosser | Frotter le cheval avec l'étrille, puis la brosse douce | La poussière s'efface zone par zone, avec des étincelles |
| Laver | Éponge pour faire des bulles, puis tuyau pour rincer | Le cheval devient très propre et s'ébroue |
| Sabots | Toucher une patte pour la soulever, puis gratter avec le cure-pied | Un caillou tombe |
| Câlins | Toucher la tête ou le cou | Bonheur, hennissement, petits cœurs |
| Nettoyer la stalle | Mettre le crottin dans la brouette avec la pelle, étendre la paille fraîche | Bonheur (et fous rires garantis) |
| Coiffer | Tresser la crinière, ajouter rubans et fleurs | Bonheur |
| Dodo | Mettre la couverture et éteindre la lumière | Énergie, et fin de session en douceur |

### 2.3 Les besoins (jauges)

Il y a cinq besoins : **faim**, **soif**, **propreté**, **bonheur** et **énergie**.

- Ils s'affichent comme des icônes qui se remplissent, sans chiffres.
- Ils baissent lentement en temps réel, par exemple de plein à moitié en une journée.
  Le calcul se fait à l'ouverture du jeu, à partir de l'heure de la dernière visite.
- Ils ne descendent jamais sous le plancher. Le parent peut ralentir la baisse ou l'arrêter.
- **L'amitié** est un compteur caché qui monte avec chaque soin. Elle débloque de nouvelles
  réactions (le cheval vient vers Ruby, lui fait un câlin, la salue) et des récompenses.

### 2.4 La balade

- **Le lieu se choisit sur une carte illustrée.** On commence au pré fleuri. La forêt, la
  plage et la montagne enneigée se débloquent avec l'amitié ou la saison.
- **Le défilement est automatique et lent.** Ruby touche l'écran pour sauter (troncs,
  ruisseaux, flaques). Elle touche les objets pour les ramasser : pommes, fleurs, fers à
  cheval dorés, papillons.
- **Elle croise des animaux** : lapins, canards, faon, renard, autres chevaux. Elle les
  touche pour dire bonjour.
- **Trois allures** : pas, trot, galop, avec trois grosses icônes.
- **On ne peut pas rater.** Si Ruby ne saute pas, le cheval enjambe l'obstacle tranquillement.
- **Au retour, le cheval est un peu fatigué et sale.** Ça ramène naturellement aux soins.
  Les objets ramassés servent ensuite : les pommes pour nourrir, les fleurs pour décorer.

### 2.5 Personnalisation et plusieurs chevaux

- **Création d'un cheval** :
  - silhouette : poney ou cheval ;
  - robe : alezan, bai, noir, gris/blanc, palomino, pie ou appaloosa ;
  - couleur de la crinière et de la queue ;
  - marques : liste, étoile, balzanes.
- **Nom** : Ruby choisit dans une liste de noms illustrés, ou un parent tape le nom. En bonus,
  on peut enregistrer Ruby qui dit le nom, et le jeu le réutilise.
- **Accessoires** : licol, tapis de selle, selle, couverture, bonnet, rubans, fleurs,
  lunettes de soleil (pour rire).
- **Plusieurs chevaux** : Ruby commence avec un cheval. L'écurie compte 4 à 6 stalles. Un
  nouveau cheval arrive quand l'amitié atteint un palier, ou quand le parent en ajoute un.
- **Plus tard** : un poulain naît et grandit au fil des jours.

### 2.6 Récompenses

- **L'album d'autocollants.** Chaque « première fois » rapporte un autocollant : premier
  brossage, première balade à la plage, etc. On en vise une trentaine.
- **Le mode photo.** Ruby photographie son cheval dans un décor, et la photo va dans l'album.
- **Le spectacle.** Un petit concours où chaque cheval gagne un ruban, sans classement.
- **Pas de monnaie compliquée au départ.**

### 2.7 Petits plus éducatifs (discrets)

- **Le vrai vocabulaire de l'équitation** : étrille, cure-pied, licol, robe alezane.
- **Des « Le savais-tu ? » lus à voix haute** : « Les chevaux peuvent dormir debout ! »,
  « Un bébé cheval s'appelle un poulain. »
- **Les notions de base** : compter les carottes de 1 à 10, nommer les couleurs, le jour et
  la nuit, les saisons.

---

## 3. Choix techniques

### Recommandation : un jeu web installable (PWA)

- Le même code marche sur iPad, tablette Android, Chromebook et ordinateur.
- Le jeu s'installe sur l'écran d'accueil et fonctionne hors-ligne, comme une vraie app,
  sans passer par l'App Store.
- L'hébergement est gratuit sur GitHub Pages.

| Élément | Choix |
|---|---|
| Langage | TypeScript |
| Moteur 2D | [Phaser](https://phaser.io) : scènes, sprites, glisser-déposer, animations, sons |
| Outillage | Vite (développement et build), Vitest (tests), ESLint et Prettier |
| Hors-ligne | `vite-plugin-pwa` (service worker et manifest) |
| Sauvegarde | `localStorage`, avec un numéro de version pour les migrations. Les photos vont dans IndexedDB (trop lourdes pour `localStorage`). Export et import en JSON dans le coin des parents. |
| Déploiement | GitHub Actions vers GitHub Pages |
| Voix | Phrases enregistrées (idéalement par un parent), avec la synthèse vocale fr-CA du navigateur comme solution de secours |

*Alternative écartée : Godot 4.* C'est un excellent moteur, mais l'export vers iPad exige un
Mac et un compte développeur Apple. Le web est plus simple pour ce projet.

### 3.1 Architecture

```
src/
  main.ts              configuration Phaser, liste des scènes
  scenes/
    Boot.ts            écran « Appuie pour jouer » (active l'audio)
    Preload.ts         chargement des images et des sons
    Ecurie.ts          écran central
    Soins.ts
    Balade.ts
    Sellerie.ts        personnalisation
    Album.ts
    CoinParents.ts
  model/               logique pure, sans Phaser, couverte par des tests
    cheval.ts          type Cheval, création d'un cheval
    besoins.ts         baisse dans le temps, plancher, effets des soins
    sauvegarde.ts      chargement, sauvegarde, migrations
    recompenses.ts     autocollants, paliers d'amitié
  rendu/
    ChevalSprite.ts    assemble le cheval en couches
  ui/
    GrosBouton.ts  ObjetGlissable.ts  JaugeIcone.ts  Bulle.ts  Voix.ts
  data/
    objets.ts  robes.ts  lieux.ts  autocollants.ts  phrases.ts
public/assets/         images, sons, voix
tests/
```

Règle : `model/` ne dépend jamais de Phaser. On peut donc tester toute la logique du jeu
sans écran.

### 3.2 Modèle de données (esquisse)

```ts
type Besoin = 'faim' | 'soif' | 'proprete' | 'bonheur' | 'energie';
type Robe = 'alezan' | 'bai' | 'noir' | 'gris' | 'palomino' | 'pie' | 'appaloosa';

interface Cheval {
  id: string;
  nom: string;
  silhouette: 'poney' | 'cheval';
  robe: Robe;
  couleurCriniere: string;
  marques: string[];                       // 'liste', 'etoile', 'balzanes'...
  accessoires: Partial<Record<'tete' | 'dos' | 'criniere' | 'couverture', string>>;
  besoins: Record<Besoin, number>;         // 0 à 100
  amitie: number;
  derniereMiseAJour: number;               // horodatage
}

interface Partie {
  version: number;
  chevaux: Cheval[];
  inventaire: Record<string, number>;      // pommes, fleurs ramassées...
  autocollants: string[];
  reglages: {
    volume: number;
    baisseBesoins: 'arretee' | 'lente' | 'normale';
    limiteMinutes?: number;
  };
}
```

### 3.3 Le cheval en couches (la clé pour les dessins)

On ne dessine pas chaque combinaison de robe et d'accessoires. Le cheval est un empilement
de couches :

- le corps, teinté selon la robe ;
- les motifs (pie, appaloosa) ;
- les marques ;
- la crinière et la queue, teintées elles aussi ;
- les yeux ;
- les accessoires.

La tête, la queue, les oreilles, les paupières et les pattes sont des pièces séparées,
animées par des tweens Phaser : hocher la tête, balancer la queue, cligner des yeux, marcher.
Le cheval paraît vivant sans exiger des centaines de dessins.

**Une seule vue de profil suffit** pour l'écurie, les soins et la balade. C'est une grosse
simplification.

### 3.4 Dessins et sons

- **Style** : couleurs plates et douces, formes arrondies, grands yeux expressifs, comme dans
  un livre pour enfants. On dessine en vectoriel (SVG), puis on exporte en PNG ou en atlas
  pour rester net sur tablette.
- **Sources possibles** :
  - dessiner soi-même (Inkscape, Figma) ;
  - packs gratuits sous licence CC0 (Kenney.nl pour l'interface et les décors, OpenGameArt) ;
  - acheter un pack de sprites de chevaux ;
  - générer des décors par IA, en surveillant la cohérence du style.
- **Idée familiale** : Ruby dessine certains éléments (l'affiche de l'écurie, des
  autocollants, son cheval rêvé). On les numérise et on les met dans le jeu.
- **Sons** : hennissements, ébrouements, sabots, croquements, bulles, tirés de banques CC0
  (freesound.org avec le filtre CC0). Musique douce libre de droits.
- **Voix** : environ 50 à 80 phrases courtes, listées dans `data/phrases.ts`. Par exemple :
  « Ton cheval a faim ! », « Bravo ! », « On part en balade ? », « Choisis une couleur. »

### 3.5 Pièges techniques connus

- **Son bloqué sur iPad.** Safari ne joue aucun son avant un premier toucher. L'écran
  d'accueil règle ça.
- **Sauvegarde effacée.** Safari peut effacer les données d'un site non visité depuis 7
  jours, sauf s'il est installé sur l'écran d'accueil. Il faut donc installer le jeu comme
  une app et prévoir l'export de la sauvegarde.
- **Orientation.** Le jeu se joue en paysage, avec un message illustré « Tourne la
  tablette ». Le mode d'échelle FIT de Phaser s'adapte aux différentes tailles d'écran.
- **Gestes du navigateur.** Il faut bloquer le zoom au pincement, le rebond du défilement et
  le menu de l'appui long (`touch-action: none`, `user-select: none`, balise `viewport`).
- **Performance.** On regroupe les images en atlas et on limite leur taille, pour que le jeu
  tourne bien sur une vieille tablette.

---

## 4. Plan par étapes

Chaque phase se termine par une version jouable. On la fait tester à Ruby avant de passer
à la suivante.

### Phase 0 : fondations

- [ ] Créer le projet Vite, TypeScript et Phaser, avec le linter et les tests.
- [ ] Déployer automatiquement sur GitHub Pages, en PWA installable.
- [ ] Forcer le paysage, mettre à l'échelle, bloquer les gestes du navigateur.
- [ ] Faire l'écran « Appuie pour jouer » avec un premier son.
- [ ] Installer et vérifier le jeu sur la vraie tablette de Ruby.

**C'est fini quand** un cheval provisoire hennit quand on le touche, sur la tablette.

### Phase 1 : MVP « Mon premier cheval »

- [ ] Écrire `model/besoins.ts` et ses tests : baisse, plancher, effets des soins.
- [ ] Sauvegarder et charger automatiquement, avec des tests.
- [ ] Faire l'écran Soins pour un cheval (dessins provisoires) : nourrir (carotte, pomme,
      foin), donner de l'eau, brosser, câliner.
- [ ] Afficher les jauges en icônes et la bulle de besoin.
- [ ] Ajouter les sons et les voix de base.
- [ ] Animer le cheval : respiration, clignement des yeux, queue.

**C'est fini quand** Ruby s'occupe de son cheval seule, sans aide pour lire, et le retrouve
le lendemain.

**Test avec Ruby n° 1.** On l'observe sans l'aider et on note trois choses : ce qu'elle
essaie de toucher, ce qui la bloque, ce qu'elle réclame.

### Phase 2 : mon cheval à moi (personnalisation)

- [ ] Construire le cheval en couches : robes, crinière, marques.
- [ ] Faire l'écran de création (au premier lancement) et la sellerie.
- [ ] Gérer le nom : liste illustrée, ou saisie par un parent.
- [ ] Ajouter 6 à 8 accessoires.
- [ ] Finaliser les dessins du cheval (version 1).

### Phase 3 : la balade

- [ ] Faire la scène du pré fleuri, qui défile avec un effet de profondeur (parallaxe).
- [ ] Ajouter les sauts, le ramassage d'objets et les animaux à saluer.
- [ ] Ajouter les trois allures : pas, trot, galop.
- [ ] Au retour, rendre le cheval fatigué et sale pour ramener aux soins.
- [ ] Ranger les objets ramassés dans l'inventaire.

### Phase 4 : l'écurie complète

- [ ] Faire l'écran central de l'écurie, avec les stalles.
- [ ] Ajouter les autres soins : laver, sabots, nettoyer la stalle, coiffer, dodo.
- [ ] Faire suivre au jeu le jour et la nuit, selon l'heure réelle.
- [ ] Faire le coin des parents. Pour l'ouvrir, on maintient un cadenas 3 secondes, puis on
      répond à une addition (par exemple 14 + 8).
- [ ] Ajouter la fin de session douce.

### Phase 5 : plusieurs chevaux et récompenses

- [ ] Permettre d'adopter d'autres chevaux (4 à 6), chacun avec ses propres besoins.
- [ ] Ajouter les paliers d'amitié, avec leurs réactions et leurs déblocages.
- [ ] Faire l'album d'autocollants.
- [ ] Ajouter le mode photo.

### Phase 6 : extras (selon ce que Ruby aime le plus)

- [ ] Nouveaux lieux de balade : forêt, plage, neige.
- [ ] Thèmes de saison : neige et bonnet à Noël, citrouilles à l'Halloween, fleurs au
      printemps.
- [ ] Un poulain qui naît et grandit.
- [ ] Un spectacle de saut où chaque cheval gagne un ruban.
- [ ] Des mini-jeux : compter les carottes, trouver la bonne couleur.
- [ ] Un cheval magique caché.
- [ ] La voix de Ruby enregistrée pour le nom de son cheval.

> **Pour Noël :** une version qui couvre les phases 0 à 2, avec un bonnet de Noël en
> accessoire, ferait déjà un très beau cadeau. La balade (phase 3) pourrait arriver ensuite,
> comme une « mise à jour surprise ».

---

## 5. Impliquer Ruby

- Avant de commencer, lui demander de **dessiner son cheval rêvé**. Il sert de référence
  pour le style.
- Elle choisit les noms, les couleurs et les lieux de balade.
- Enregistrer ensemble les bruitages. Imiter un cheval avec la bouche, c'est du fou rire
  assuré.
- Faire des séances de test courtes (10 à 15 minutes). On l'observe sans la guider et on
  note ce qu'elle dit.
- Tenir une **boîte à idées de Ruby** (`IDEES-RUBY.md`) où l'on note toutes ses demandes.

---

## 6. Risques

| Risque | Parade |
|---|---|
| Les dessins prennent beaucoup de temps | Cheval en couches avec une seule vue de profil, dessins provisoires jusqu'à la phase 2, packs CC0 pour les décors |
| Le projet grossit trop | Une phase à la fois, chacune jouable. La phase 6 est un menu, pas une obligation. |
| Ruby trouve une partie trop difficile | Tests réguliers avec elle, des zones aimantées encore plus grandes, aucun échec possible |
| La sauvegarde se perd | Installer le jeu en app sur l'écran d'accueil, export JSON, tests sur les migrations |
| Le jeu devient une source de stress (« mon cheval a faim ! ») | Plancher sur les jauges, baisse réglable ou arrêtée, accueil toujours positif |

---

## 7. Questions ouvertes

1. **Sur quel appareil Ruby jouera-t-elle ?** iPad, tablette Android ou ordinateur ?
2. **Qui fait les dessins ?** Vous, Ruby, un pack acheté, l'IA, ou un mélange ?
3. **Quelle voix ?** Celle d'un parent enregistrée, ou la synthèse vocale ?
4. **Licornes ou chevaux magiques ?** Oui ou non ?
5. **Les besoins baissent-ils quand elle ne joue pas ?** Façon Tamagotchi doux, ou seulement
   pendant le jeu ?
6. **Faut-il une limite de temps de jeu ?**
7. **Y a-t-il une date cible ?** Noël, peut-être ?

## 8. Prochaine étape

Commencer la phase 0 : créer le squelette du projet, le mettre en ligne sur GitHub Pages et
l'essayer sur la tablette de Ruby.
