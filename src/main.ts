import * as THREE from 'three';
import './ui/style.css';
import { activerSon, berceuse, declic, ebrouement, hennissement, note, oiseau, plop, reussite } from './audio/bruitages';
import { auHasard, dire } from './audio/voix';
import { Balade } from './balade/balade';
import { chargerBetes } from './balade/charger';
import type { Allure } from './balade/trajet';
import { Animateur } from './cheval/animer';
import { photographierAccessoire } from './cheval/accessoires';
import { anatomie } from './cheval/anatomie';
import { chargerMoules, construireCheval, type Cheval } from './cheval/construire';
import { Petit } from './cheval/petit';
import { accessoire, type IdAccessoire } from './data/accessoires';
import type { IdAutocollant } from './data/autocollants';
import { LIEUX, type IdLieu } from './data/lieux';
import type { CodePhrase } from './data/phrases';
import { robe, ROBES, type Apparence, type Silhouette } from './data/robes';
import { niveau, POINTS } from './model/amitie';
import { coffre } from './model/coffre';
import { MAX_CHEVAUX, prochain, visite, visiteur } from './model/ecurie';
import { Envies, ENVIES, type Envie, type Soin } from './model/envies';
import { choisirDecor, decorActuel, DECORS, type IdDecor } from './model/saison';
import { FIGURES, NUMEROS, recevoirRuban } from './model/spectacle';
import { aDecouvrir, avance, ouvert, ouverts } from './model/lieux';
import { Photos } from './model/photos';
import { attendu, bebeDe, lookBebe, mamanDe, naitre } from './model/poulain';
import { charger, sauver } from './model/sauvegarde';
import { construireCour, type Cour } from './monde/cour';
import { Particules } from './monde/particules';
import { construirePiste } from './monde/piste';
import { construirePre, type Decor } from './monde/pre';
import { construireSellerie } from './monde/sellerie';
import { construireStalle, type Stalle } from './monde/stalle';
import { construireStudio, peindreVignette, TOILES, vignette, type StudioPhoto } from './monde/toiles';
import { NIVEAUX, Qualite } from './qualite';
import { photographierObjets, type NomObjet } from './soins/objets';
import { Crottins, GESTES } from './soins/gestes';
import { Soins } from './soins/soins';
import { Spectacle } from './spectacle/spectacle';
import { creerStudio } from './studio';
import { Album, montrerGain } from './ui/album';
import { installerAllures, montrerFers, montrerMain } from './ui/balade';
import { cheminsOuverts, fermerChemins, montrerChemins } from './ui/chemins';
import { montrerBoxes, placerBoxes, type Box } from './ui/cour';
import { Panneau } from './ui/panneau';
import { installerParents } from './ui/parents';
import { imageDecor } from './ui/saisons';
import { battreCoeur, installerOutils, montrerAmitie, montrerEnvie, trouverOutil } from './ui/stalle';
import { passage, POSES, themesLook, themesPhoto, themesSellerie, type Changement, type Portraits } from './ui/themes';
import { decouperCheval, detourer, rondeLieu, vignetteAutocollant } from './ui/vignettes';
import { Vue } from './vue';

// Options de vérification : ?q=0 (qualité fixe), ?robe=…&criniere=…&silhouette=…&angle=…&zoom=…,
// ?photos=0 (boutons sans image), ?envie=carotte (première envie), ?avance=5 (secondes d'animation),
// ?lieu=stalle|pre|sellerie|balade|cour|photo|piste, ?numero=couleurs|compter|figures (au spectacle), ?chemin=pre|foret|plage|neige, ?ou=x,z,direction et ?allure=0|1|2 (en balade), ?nom=…, ?marques=liste,balzanes, ?porte=selle,bonnet&teinte=bleu,
// ?bebe=nom (le cheval a un poulain), ?rapide (rattrape le temps perdu quand l'ordinateur de vérification est lent)
const options = new URLSearchParams(location.search);
const partie = await charger();
/** Le cheval dont Ruby s'occupe. */
let ami = partie.chevaux.find((c) => c.id === partie.actif)!;
if (options.has('robe')) ami.robe = robe(options.get('robe')!).id;
if (options.has('criniere')) ami.criniere = options.get('criniere')!;
if (options.has('silhouette')) ami.silhouette = options.get('silhouette') as Silhouette;
if (options.has('nom')) ami.nom = options.get('nom')!;
if (options.has('teinte')) ami.teinte = options.get('teinte')!;
if (options.has('marques')) ami.marques = options.get('marques')!.split(',');
if (options.has('porte')) ami.accessoires = options.get('porte')!.split(',').filter(accessoire);
if (options.has('bebe')) naitre(partie, ami).nom = options.get('bebe')!;

const $ = (id: string) => document.getElementById(id)!;
const canvas = $('scene') as HTMLCanvasElement;
const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
rendu.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
const vue = new Vue(camera);
type Lieu = 'pre' | 'stalle' | 'sellerie' | 'balade' | 'cour' | 'photo' | 'piste';
const stalle: Stalle = construireStalle(scene);
/** Les autres lieux s'ajoutent plus tard : la cour et le pré de la balade une fois les animaux chargés, le studio à la première photo, la piste au premier spectacle. */
const decors = { pre: construirePre(scene), stalle, sellerie: construireSellerie(scene) } as Partial<Record<Lieu, Decor>> as Record<Lieu, Decor>;
let balade: Balade;
let cour: Cour;
let toiles: StudioPhoto;
let spectacle: Spectacle | null = null;
let lieu: Lieu = 'pre';
const particules = new Particules(scene);

// --- Le cheval -------------------------------------------------------------
let cheval: Cheval;
let vie: Animateur;
/** Son poulain, s'il en a un. */
let petit: Petit | null = null;
function installerCheval() {
  if (cheval) {
    scene.remove(cheval.groupe);
    cheval.liberer();
  }
  cheval = construireCheval(ami);
  vie = new Animateur(cheval);
  scene.add(cheval.groupe);
  if (envies.actuelle === 'brosse' || envies.actuelle === 'laver') cheval.salir(1);
  vie.gene = envies.actuelle === 'sabots';
  installerPetit();
}
function installerPetit() {
  petit?.liberer();
  const b = bebeDe(partie, ami);
  petit = b && new Petit(scene, lookBebe(partie, b));
  if (petit) petit.groupe.visible = AVEC_PETIT.includes(lieu);
}
/** Où le poulain accompagne sa maman. Dans la cour, il est devant son box. */
const AVEC_PETIT: Lieu[] = ['stalle', 'balade', 'photo', 'piste'];
const ton = () => ({ cheval: 1, poney: 1.22, poulain: 1.7 })[ami.silhouette];

/** Petites photos du cheval, utilisées comme boutons. */
function photographier(): Portraits {
  const T = 176;
  rendu.setPixelRatio(1);
  rendu.setSize(T, T, false);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 80);
  const prendre = (c: Cheval, vise: THREE.Vector3, distance: number, cote = 0.8) => {
    new Animateur(c).avancer(0.01, new THREE.Vector3(3 * cote, 1.5, 3));
    cam.position.copy(vise).add(new THREE.Vector3(cote, 0.16, 0.62).normalize().multiplyScalar(distance));
    cam.lookAt(vise);
    scene.add(c.groupe);
    rendu.render(scene, cam);
    scene.remove(c.groupe);
    return canvas.toDataURL('image/jpeg', 0.85);
  };
  const robes: Portraits['robes'] = {};
  const silhouettes = {} as Portraits['silhouettes'];
  const marques: Portraits['marques'] = {};
  const nu = { marques: [], accessoires: [], teinte: 'rose' };
  for (const s of ['poney', 'cheval'] as const) {
    const look: Apparence = { ...nu, silhouette: s, robe: s === 'poney' ? 'palomino' : 'bai', criniere: s === 'poney' ? 'blanc' : 'noir' };
    const c = construireCheval(look), a = c.anatomie;
    silhouettes[s] = prendre(c, new THREE.Vector3(0, 0.86, 0.12), 5.4);
    if (s === 'cheval') {
      for (const r of ROBES) {
        c.habiller({ ...look, robe: r.id, criniere: r.criniere });
        robes[r.id] = prendre(c, new THREE.Vector3(0, a.crane[1] - 0.06, a.crane[2] - 0.02), 2.35);
      }
      for (const m of ['etoile', 'liste', 'balzanes']) {
        c.habiller({ ...look, marques: [m] });
        marques[m] = m === 'balzanes' ? prendre(c, new THREE.Vector3(0, 0.34, 0.1), 2.9) : prendre(c, new THREE.Vector3(0, a.crane[1] - 0.06, a.crane[2] + 0.1), 2.1, 0.12);
      }
    }
    c.liberer();
  }
  return { robes, silhouettes, marques };
}

/** Le cheval de Ruby dans différentes poses, pour les boutons de la balade et du studio. */
function photographierPoses(poses: ((v: Animateur) => void)[]) {
  if (options.get('photos') === '0') return [];
  const pixels = rendu.getPixelRatio(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 80), { hauteur, echelle } = cheval.anatomie;
  const avant = lieu, vise = new THREE.Vector3(0, hauteur * 0.5, 0.08);
  rendu.setPixelRatio(1);
  rendu.setSize(176, 176, false);
  montrerLieu('pre');
  // Fond tout simple : seules les lumières du pré restent
  const caches = decors.pre.groupe.children.filter((o) => !(o as THREE.Light).isLight);
  for (const o of caches) o.visible = false;
  scene.background = new THREE.Color('#a9dcf5');
  decors.pre.soleil.position.x *= -1; // le soleil passe du côté de l'appareil photo
  const photos = poses.map((poser) => {
    poser(new Animateur(cheval));
    cam.position.set(-1.9 - 2.9 * echelle, hauteur * 0.62, 1.1);
    cam.lookAt(vise);
    rendu.render(scene, cam);
    return canvas.toDataURL('image/jpeg', 0.85);
  });
  for (const o of caches) o.visible = true;
  decors.pre.soleil.position.x *= -1;
  cheval.groupe.position.y = 0;
  rendu.setPixelRatio(pixels);
  montrerLieu(avant);
  taille();
  return photos;
}

// --- Les lieux ---------------------------------------------------------------
function montrerLieu(l: Lieu) {
  lieu = l;
  for (const [nom, d] of Object.entries(decors)) d.groupe.visible = nom === l;
  scene.fog = decors[l].brume;
  scene.background = decors[l].fond;
  $('ui').dataset.lieu = l;
  $('cadenas').hidden = l !== 'stalle' && l !== 'cour' && $('accueil').classList.contains('parti');
  if (cheval) cheval.groupe.visible = l !== 'cour';
  if (petit) petit.groupe.visible = AVEC_PETIT.includes(l);
}

let reglage = NIVEAUX[0];
function regler(d: Decor) {
  d.soleil.castShadow = reglage.ombres;
  d.densite(reglage.herbe);
}

/** Change de lieu. `pendant` : ce qui se prépare pendant que le voile cache tout. */
function allerA(l: Lieu, ensuite?: () => void, pendant?: () => void) {
  const voile = $('voile');
  if (voile.classList.contains('ferme')) return;
  voile.classList.add('ferme');
  setTimeout(() => {
    soins.vider();
    montrerMain();
    if (lieu === 'balade') balade.sortir();
    if (lieu === 'piste') spectacle!.sortir();
    if (lieu === 'photo') poser(POSES[0].id);
    if (ami === partie.poulain && l !== 'pre') choisirCheval(mamanDe(partie, partie.poulain));
    pendant?.();
    if (l === 'balade') allures.photos(photographierPoses(([[1.25, 0.4], [3, 0.24], [5.6, 0.45]] as const).map(([v, phase]) => (a) => a.poserAllure(v, phase))));
    if (l === 'cour') preparerCour();
    $('ui').toggleAttribute('data-guide', panneau.guide);
    montrerLieu(l);
    taille();
    Object.assign(vue, { angle: options.has('angle') ? Number(options.get('angle')) : l === 'stalle' ? 0.82 : l === 'photo' ? 0.7 : 0.95, haut: 0.17, vitesse: 0, pres: 0, presVoulu: 0, bas: 0, basVoulu: 0, cible: null, hautVoulu: null });
    placerPetit();
    if (!options.has('zoom')) vue.zoomVoulu = l === 'photo' ? 1.16 : zoomLook(); // de la place pour les sauts et les cornes
    cadrer(null);
    voile.classList.remove('ferme');
    ensuite?.();
  }, 300);
}

/** On s'approche du poulain : il est tout petit. */
const zoomLook = () => (ami.silhouette === 'poulain' ? 0.8 : 1);

function taille() {
  if (lieu === 'balade') balade.taille();
  else if (lieu === 'piste') spectacle!.taille();
  else vue.taille();
  if (lieu === 'cour') {
    cour.cadrer(camera, boxes.length);
    placerBoxes(cour, camera);
  }
  rendu.setSize(innerWidth, innerHeight, false);
}

// --- Les soins, les envies et l'amitié ------------------------------------------
// Chaque cheval a ses propres envies, le temps de la partie
const toutesEnvies = new Map<string, Envies>();
const enviesDe = (id: string) => toutesEnvies.get(id) ?? toutesEnvies.set(id, new Envies()).get(id)!;
let envies = enviesDe(ami.id);
/** Secondes avant la prochaine envie. */
let attente = 2.6;
let photosObjets = {} as Record<NomObjet, string>;
let allumer: (o: NomObjet | null) => void = () => {};

/** Dit au début du soin, quand le cheval le demande, et à la fin. */
const DEBUT = { carotte: 'soi-01', pomme: 'soi-02', foin: 'soi-03', eau: 'soi-04', brosse: 'soi-05', laver: 'soi-09', sabots: 'soi-11', stalle: 'soi-13', coiffer: 'soi-20', calin: 'soi-07', dodo: 'soi-16' } as const;
const DEMANDE = { carotte: 'env-01', pomme: 'env-01', foin: 'env-01', eau: 'env-02', brosse: 'env-03', laver: 'env-06', sabots: 'env-08', stalle: 'soi-13', coiffer: 'soi-19', calin: 'env-04', balade: 'env-05', dodo: 'env-07' } as const;
const FIN: Partial<Record<Soin, CodePhrase>> = { brosse: 'soi-06', laver: 'soi-06', sabots: 'soi-12', stalle: 'soi-14', coiffer: 'soi-15' };
const BRAVOS = ['soi-08', 'bra-01', 'bra-02', 'bra-03', 'bra-04', 'bra-05'] as const;

/** L'amitié monte. Dit si on a passé un palier. */
function gagner(points: number) {
  const avant = niveau(ami.amitie);
  ami.amitie += points;
  sauver(partie);
  montrerAmitie(ami.amitie);
  const palier = niveau(ami.amitie) > avant;
  if (palier) premier('ami');
  guetterVisite();
  return palier;
}

function fini(soin: Soin, point: THREE.Vector3) {
  const voulu = envies.donner(soin);
  if (soin === 'coiffer' && !ami.accessoires.includes('tresses')) {
    ami.accessoires.push('tresses');
    cheval.equiper(ami);
  }
  premier(soin);
  const plusAmis = gagner(voulu ? POINTS.envie : POINTS.soin);
  battreCoeur();
  particules.lancer('coeur', point, voulu ? 12 : 5);

  if (voulu || plusAmis || FIN[soin]) {
    vie.reagir('joie');
    reussite(plusAmis);
  }
  if (plusAmis) {
    particules.lancer('etoile', new THREE.Vector3(0, cheval.anatomie.hauteur, 0.6), 18);
    dire('bra-07');
  } else if (FIN[soin]) dire(FIN[soin]);
  else if (voulu) dire(envies.comble ? 'bra-06' : auHasard(BRAVOS));
  if (voulu) {
    vie.gene = false;
    montrerEnvie(null, photosObjets);
    attente = 6;
  }
}

/** Où placer la caméra pour bien voir chaque travail. */
const CADRES: Partial<Record<NomObjet, { cible?: number; hautVoulu?: number; presVoulu?: number; basVoulu?: number; zoomVoulu?: number }>> = {
  laver: { cible: 1.15, basVoulu: 0.35, zoomVoulu: 1.02 },
  sabots: { cible: 1.4, hautVoulu: 0.24, basVoulu: 1, zoomVoulu: 0.66 },
  stalle: { cible: 0.86, hautVoulu: 0.4, basVoulu: 1.2, zoomVoulu: 1.25 },
  coiffer: { cible: 1.25, hautVoulu: 0.22, presVoulu: 0.45, zoomVoulu: 0.95 },
};
function cadrer(outil: NomObjet | null) {
  const o = outil ?? (crottins.tas.length ? 'stalle' : null); // on garde les crottins bien en vue
  if (lieu !== 'stalle' || options.has('angle') || options.has('zoom')) return;
  Object.assign(vue, { cible: null, hautVoulu: o ? null : 0.17, presVoulu: 0, basVoulu: 0, zoomVoulu: 1, vitesse: 0 }, o && CADRES[o]);
}

const crottins = new Crottins(stalle.groupe);
const soins = new Soins({
  scene,
  camera,
  particules,
  cheval: () => cheval,
  vie: () => vie,
  apparence: () => ami,
  stalle: stalle.groupe,
  crottins,
  commence: (s) => dire(DEBUT[s]),
  fini,
  tenu(o) {
    allumer(o);
    cadrer(o);
    if (o) trouverOutil(o);
    $('ui').toggleAttribute('data-outil', !!o && !!GESTES[o]);
  },
});

function nouvelleEnvie() {
  const forcee = options.get('envie') as Envie | null;
  if (forcee && ENVIES.includes(forcee)) {
    envies.forcer(forcee);
    options.delete('envie');
  }
  const e = envies.suivante(ami.accessoires.includes('tresses') ? ['coiffer'] : []);
  if (!e) return;
  montrerEnvie(e, photosObjets);
  dire(DEMANDE[e]);
  vie.gene = e === 'sabots';
  if (e === 'stalle') {
    crottins.salir();
    cadrer(soins.outil);
    plop();
  }
  if (e === 'brosse' || e === 'laver') {
    // Un nuage de poussière cache l'arrivée des taches
    vie.reagir('ebrouer');
    ebrouement();
    cheval.salir(1);
    for (const z of [0.35, 0, -0.35]) particules.lancer('poussiere', new THREE.Vector3(0.3, cheval.anatomie.yCorps + 0.1, z), 8);
  }
}

// --- La balade ------------------------------------------------------------------
const allures = installerAllures((a) => {
  note(a * 2);
  balade.choisir(a);
  allures.montrer(a);
});
/** Secondes depuis le départ, pour montrer quoi faire si Ruby hésite. */
let promenade = 0;

/** Construit le grand pré, une fois l'accueil affiché, pour ne pas retarder l'ouverture du jeu. */
function preparerBalade() {
  if (balade) return;
  balade = new Balade({ scene, camera, particules, cheval: () => cheval, vie: () => vie, petit: () => petit, gagner: gagnerEnBalade, premier, fers: montrerFers, rentrer: rentrerDeBalade });
  preparerLieu('pre');
  if (options.has('rapide')) Object.assign(window, { balade }); // pour scripts/jouer.mjs
}

/** Met en place un lieu de balade. La première fois, il faut le construire. */
function preparerLieu(id: IdLieu) {
  const neuf = balade.preparer(id);
  decors.balade = balade.decor;
  regler(balade.decor);
  if (!neuf) return;
  const avant = lieu, champ = camera.fov;
  montrerLieu('balade');
  rendu.compile(scene, camera);
  montrerLieu(avant);
  camera.fov = champ;
}

const imagesLieux: Record<string, string> = {};
/** « Où veux-tu aller ? » Tant qu'il n'y a que le pré, on y va tout droit. */
function partirEnBalade() {
  if (lieu === 'balade') return;
  const chemin = options.get('chemin') as IdLieu | null;
  if (chemin || ouverts(partie).length === 1) return versBalade(chemin ?? 'pre');
  note(4);
  dire('bal-02');
  soins.ranger();
  montrerChemins(
    'Où veux-tu aller ?',
    LIEUX.map((l) => ({ ...l, image: (imagesLieux[l.id] ??= peindreVignette(l.toile, 440).toDataURL('image/jpeg', 0.85)), ouvert: ouvert(partie, l), nouveau: aDecouvrir(partie, l), plein: avance(partie, l) })),
    (c) => {
      if (c.ouvert) return versBalade(c.id);
      note(0);
      dire('bal-31');
    },
  );
}

function versBalade(id: IdLieu) {
  preparerBalade();
  note(4);
  allerA('balade', () => {
    const [x, z, cap] = (options.get('ou') ?? '').split(',').map(Number), allure = Number(options.get('allure') ?? 1) as Allure;
    balade.entrer(allure, options.has('ou') ? { x, z, cap } : undefined);
    allures.montrer(allure);
    promenade = 0;
    dire(LIEUX.find((l) => l.id === id)!.voix);
  }, () => {
    fermerChemins();
    preparerLieu(id);
  });
}

function rentrerDeBalade() {
  allerA('stalle', () => {
    const voulu = envies.donner('balade');
    envies.apresBalade();
    montrerEnvie(null, photosObjets);
    gagner(voulu ? POINTS.envie : POINTS.soin);
    battreCoeur();
    vie.gene = false;
    cheval.salir(0.4);
    attente = 4.5;
    dire('bal-19');
    premier('balade');
    if (petit) premier('poulain-balade');
    if (balade.lieu !== 'pre') premier(balade.lieu);
    guetterVisite();
  });
}

function gagnerEnBalade(points: number) {
  if (!gagner(points)) return;
  reussite(true);
  dire('bra-07');
}

function guider(dt: number) {
  const avant = promenade;
  promenade += dt;
  if (balade.touche || promenade < 2.6) return montrerMain();
  if (avant < 2.6) dire('bal-07');
  montrerMain(innerWidth * 0.72, innerHeight * 0.52);
}

// --- Le dodo ---------------------------------------------------------------------
/** `u` : à quel point il fait nuit. `t` : secondes depuis le coucher, ou -1 le jour. */
const nuit = { u: 0, t: -1 };

function coucher() {
  if (lieu !== 'stalle' || nuit.t >= 0) return;
  soins.ranger();
  nuit.t = 0;
  // Une bonne couverture, et on enlève les lunettes. Au matin, il retrouve sa tenue.
  const garde = ami.accessoires.filter((x) => !['dos', 'lunettes', 'ailes'].includes(accessoire(x)!.place));
  cheval.equiper({ ...ami, accessoires: [...garde, 'couverture'] });
  etinceler([0.35, cheval.anatomie.yCorps + 0.2, 0], 10);
  const voulu = envies.donner('dodo');
  premier('dodo');
  gagner(voulu ? POINTS.envie : POINTS.soin);
  vie.gene = false;
  montrerEnvie(null, photosObjets);
  $('ui').dataset.lieu = 'dodo';
  $('cadenas').hidden = true;
  vie.dort = true;
  Object.assign(vue, { cible: 0.8, hautVoulu: 0.14, vitesse: 0 });
  dire('soi-16');
  berceuse();
}

/** Le matin revient quand Ruby touche le soleil : elle peut aussi éteindre la tablette sur « bonne nuit ». */
function lever() {
  if (nuit.t < 0) return;
  nuit.t = -1;
  vie.dort = false;
  envies.nouveauJour();
  attente = 7;
  $('soleil').classList.remove('visible');
  $('ui').dataset.lieu = 'stalle';
  $('cadenas').hidden = false;
  oiseau();
  dire('soi-18');
  setTimeout(() => {
    cheval.equiper(ami);
    battreCoeur();
    vie.reagir('ebrouer');
    ebrouement();
    etinceler([0.35, cheval.anatomie.yCorps + 0.2, 0], 10);
    if (attendu(partie)) naissance();
  }, 1100);
}

// --- Le poulain ------------------------------------------------------------------
/** A-t-on déjà dit, depuis l'ouverture du jeu, qu'une surprise attend ? */
let annonceBebe = false;
/** Secondes avant de choisir le nom du bébé. */
let bapteme = 0;

/** Au matin, un bébé est là, à côté de sa maman. */
function naissance() {
  naitre(partie, ami);
  sauver(partie);
  installerPetit();
  placerPetit();
  bapteme = 5.5;
  reussite(true);
  dire('pou-02');
  premier('poulain');
  guetterVisite();
  petit!.vie.reagir('joie');
  particules.lancer('etoile', eclat.copy(petit!.groupe.position).setY(0.8), 26);
  particules.lancer('coeur', eclat, 8);
  setTimeout(() => hennissement(1.7), 900);
}

/** Ruby choisit les couleurs et le nom du bébé, comme pour un nouveau cheval. */
function baptiser() {
  allerA('pre', () => {
    dire('pou-03');
    vie.reagir('joie');
  }, () => {
    choisirCheval(partie.poulain!);
    panneau.montrer(themesLook(ami, portraits, changer, panneau), () => {
      sauver(partie);
      dire('pou-05');
      reussite(true);
      vie.reagir('joie');
      hennissement(ton());
      etinceler([0, 1.4, 0.4], 22);
      $('ui').dataset.lieu = '';
      setTimeout(() => allerA('stalle', () => dire('sav-02')), 2800);
    });
  });
}

/** Près de sa maman, dans la stalle ou au studio. Là, il tourne avec elle. */
function placerPetit() {
  if (!petit || lieu === 'piste') return;
  if (lieu === 'photo') {
    petit.poser(1.05, 0.25, 0.12, -vue.angle);
    petit.groupe.position.y = (pose.haut ?? 0) * 0.7;
  } else petit.poser(...placeStalle());
}
/** À côté de la croupe, plus près si la maman est petite. Pendant les soins, il recule pour ne rien cacher. */
function placeStalle(): [number, number, number] {
  if ((soins.outil && GESTES[soins.outil]) || crottins.tas.length) return [0.2, -1.55, 0.7];
  const e = cheval.anatomie.echelle;
  return [0.88 * e, -0.76 * e, 0.74];
}

function vivrePetit(dt: number) {
  if (!petit) return;
  if (lieu === 'photo') placerPetit();
  else petit.aller(dt, ...placeStalle());
  petit.vie.dort = petit.vie.couche = vie.dort;
  if (lieu === 'photo' && pose.reaction) petit.vie.reagir(pose.reaction);
  petit.vivre(dt, camera.position, lieu === 'stalle');
}

/** Un câlin au bébé, dans la stalle, au studio ou pendant une pause en balade. */
function calinerPetit(point: THREE.Vector3) {
  if (!petit!.vie.reagir('calin')) return;
  particules.lancer('coeur', point, 8);
  hennissement(1.7);
  dire('pou-06');
  premier('poulain-calin');
}
/** Le bébé, s'il est touché et que sa maman n'est pas devant. */
function petitTouche(x: number, y: number, maman: { d: number } | null) {
  const b = petit?.groupe.visible ? zoneTouchee(x, y, petit.cheval) : null;
  return b && (!maman || b.d < maman.d) ? b.point : null;
}

function avancerNuit(dt: number) {
  const but = nuit.t >= 0 ? 1 : 0;
  if (nuit.u === but && !but) return;
  nuit.u += Math.max(-dt / 1.6, Math.min(dt / 3, but - nuit.u));
  stalle.nuit(nuit.u * nuit.u * (3 - 2 * nuit.u));
  if (!but) return;
  nuit.t += dt;
  $('soleil').classList.toggle('visible', nuit.t > 6);
  cheval.os.tete.getWorldPosition(auDessus).project(camera);
  $('zzz').style.transform = `translate(${(((auDessus.x + 1) / 2) * innerWidth).toFixed(1)}px, ${(((1 - auDessus.y) / 2) * innerHeight).toFixed(1)}px)`;
}

const tete = new THREE.Vector3();
const auDessus = new THREE.Vector3();
const indice = new THREE.Vector3();
function placerBulle() {
  const a = cheval.anatomie;
  auDessus.set(0, a.hauteur * 0.98, -0.02).project(camera);
  const b = $('bulle'), t = b.offsetWidth;
  const x = Math.min(innerWidth - t, Math.max(t * 0.3, ((auDessus.x + 1) / 2) * innerWidth));
  const y = Math.max(t * 1.2, ((1 - auDessus.y) / 2) * innerHeight);
  b.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
}

// --- Toucher ----------------------------------------------------------------
const rayon = new THREE.Raycaster();
const sphere = new THREE.Sphere();
const impact = new THREE.Vector3();
function zoneTouchee(x: number, y: number, qui = cheval) {
  rayon.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
  let mieux: { nom: string; point: THREE.Vector3; d: number } | null = null;
  const { os: liste, zones, echelle } = qui.anatomie;
  for (const z of zones) {
    const pivot = liste.find((o) => o.nom === z.os)!.pivot;
    sphere.center.set(z.centre[0] - pivot[0], z.centre[1] - pivot[1], z.centre[2] - pivot[2]);
    qui.os[z.os].localToWorld(sphere.center);
    sphere.radius = z.rayon * echelle;
    if (!rayon.ray.intersectSphere(sphere, impact)) continue;
    const d = impact.distanceTo(camera.position);
    if (!mieux || d < mieux.d) mieux = { nom: z.nom, point: impact.clone(), d };
  }
  return mieux;
}

function caresser(x: number, y: number) {
  if (lieu === 'cour') return void toucherDecor(x, y);
  if (lieu === 'piste' && !spectacle!.calme) return;
  const z = zoneTouchee(x, y);
  if (nuit.t >= 0) return void (z && nuit.t > 3 && dire('soi-17'));
  if (soins.occupe) return;
  if (lieu === 'stalle' && crottins.viser(rayon.ray)) {
    // Toucher un crottin suffit : la pelle arrive toute seule
    soins.prendre('stalle', x, y);
    soins.lacher(false);
    return;
  }
  const bebe = petitTouche(x, y, z);
  if (bebe) return calinerPetit(bebe);
  if (!z) return void (lieu === 'stalle' && toucherDecor(x, y));
  const dansStalle = lieu === 'stalle';
  if (z.nom === 'tete' || z.nom === 'cou' || (z.nom === 'corps' && envies.actuelle === 'calin' && dansStalle)) {
    if (!vie.reagir('calin')) return;
    ebrouement(1);
    particules.lancer('coeur', z.point, 6);
    if (!dansStalle) return;
    dire(DEBUT.calin);
    setTimeout(() => lieu === 'stalle' && fini('calin', z.point), 1900);
  } else if (z.nom === 'corps') {
    vie.reagir('hennir');
    hennissement(ton());
    particules.lancer('coeur', z.point, 3);
  } else {
    vie.reagir('ebrouer');
    ebrouement();
  }
}

let doigt: { id: number; x: number; y: number; parcouru: number; t: number } | null = null;
canvas.addEventListener('pointerdown', (e) => {
  if (doigt) return;
  doigt = { id: e.pointerId, x: e.clientX, y: e.clientY, parcouru: 0, t: e.timeStamp };
  canvas.setPointerCapture(e.pointerId);
  vue.vitesse = 0;
  if (lieu === 'balade') {
    // À l'arrêt, toucher le cheval le caresse. Sinon, le doigt montre où aller.
    const z = balade.trajet.cible ? null : zoneTouchee(e.clientX, e.clientY);
    const bebe = balade.trajet.cible ? null : petitTouche(e.clientX, e.clientY, z);
    if (bebe) calinerPetit(bebe);
    else if (z) balade.caresser(z.point);
    else balade.appuyer(e.clientX, e.clientY);
    return;
  }
  if (lieu === 'piste') return void (spectacle!.toucher(e.clientX, e.clientY) || caresser(e.clientX, e.clientY));
  if (soins.outil) soins.bouger(e.clientX, e.clientY);
});
canvas.addEventListener('pointermove', (e) => {
  if (doigt?.id !== e.pointerId) return;
  const dx = e.clientX - doigt.x, dy = e.clientY - doigt.y;
  const dt = Math.max(8, e.timeStamp - doigt.t) / 1000;
  Object.assign(doigt, { x: e.clientX, y: e.clientY, t: e.timeStamp, parcouru: doigt.parcouru + Math.hypot(dx, dy) });
  if (lieu === 'balade') balade.glisser(e.clientX, e.clientY);
  else if (soins.outil) soins.bouger(e.clientX, e.clientY);
  else if (doigt.parcouru >= 14) vue.tourner(dx, dy, dt);
});
const lacher = (e: PointerEvent) => {
  if (doigt?.id !== e.pointerId) return;
  if (lieu === 'balade') balade.lacher();
  else if (lieu === 'piste') void 0; // tout s'est passé au toucher
  else if (soins.outil) soins.lacher(false);
  else if (e.type === 'pointerup' && doigt.parcouru < 14) caresser(e.clientX, e.clientY);
  doigt = null;
};
canvas.addEventListener('pointerup', lacher);
canvas.addEventListener('pointercancel', lacher);
document.addEventListener('contextmenu', (e) => e.preventDefault());

// Pour les parents : 5 touchers dans le coin en haut à droite affichent les mesures
const mesures = $('mesures');
let coin: number[] = [];
addEventListener('pointerdown', (e) => {
  if (e.clientX < innerWidth - 110 || e.clientY > 110) return;
  coin = [...coin.filter((t) => e.timeStamp - t < 2500), e.timeStamp];
  if (coin.length >= 5) {
    mesures.hidden = !mesures.hidden;
    coin = [];
  }
});

// --- Choisir le look et les accessoires ------------------------------------------
const panneau = new Panneau((t) => {
  if (t.id === 'bebe' || t.id === 'maman') {
    // On passe de la maman au poulain, sans changer de lieu
    choisirCheval(t.id === 'bebe' ? partie.poulain! : mamanDe(partie, partie.poulain!));
    if (!options.has('zoom')) vue.zoomVoulu = zoomLook();
    etinceler([0, cheval.anatomie.yCorps, 0.3], 12);
    return montrerLook();
  }
  if (lieu === 'stalle' || lieu === 'cour' || options.has('angle')) return;
  Object.assign(vue, { cible: t.angle, vitesse: 0, presVoulu: t.pres });
});
let portraits: Portraits;
const { photo: studio, decouper } = creerStudio(rendu);
const photosAccessoires = new Map<string, string>();
function photoAccessoire(id: IdAccessoire) {
  if (options.get('photos') === '0') return '';
  const cle = accessoire(id)!.teinte ? `${id}/${ami.teinte}` : id;
  if (!photosAccessoires.has(cle)) photosAccessoires.set(cle, photographierAccessoire(studio, id, ami.teinte, anatomie('cheval')));
  return photosAccessoires.get(cle)!;
}

function afficherNom() {
  $('plaque').textContent = ami.nom;
  const bebe = bebeDe(partie, ami)?.nom;
  if (bebe) $('plaque').append(Object.assign(document.createElement('small'), { textContent: `et ${bebe}` }));
  $('plaque').hidden = !ami.nom;
}

/** Des étoiles autour du cheval, où qu'il soit tourné. */
const eclat = new THREE.Vector3();
function etinceler(ouSurLeCheval: [number, number, number], n: number) {
  cheval.groupe.updateMatrixWorld();
  particules.lancer('etoile', cheval.groupe.localToWorld(eclat.set(...ouSurLeCheval)), n);
}

function changer(quoi: Changement, id?: string) {
  const a = cheval.anatomie;
  if (quoi === 'silhouette') installerCheval();
  else if (quoi === 'couleurs') cheval.habiller(ami);
  else if (quoi !== 'nom') cheval.equiper(ami);
  sauver(partie);
  afficherNom();
  if (quoi === 'nom') {
    vie.reagir('hennir');
    hennissement(ton());
  } else if (quoi !== 'tenue') return quoi === 'teinte' ? etinceler([0.3, a.yCorps + 0.2, 0.2], 8) : void vie.reagir('ebrouer');
  if (id === 'corne' || id === 'ailes') installerPetit(); // le bébé licorne ressemble à sa maman
  if (!id || !ami.accessoires.includes(id)) return;
  const { place, voix } = accessoire(id)!;
  dire(voix);
  if (place === 'tresses') premier('coiffer');
  else if (place !== 'licol') premier(place);
  etinceler(place === 'dos' ? [0.35, a.yCorps + 0.2, 0] : place === 'crins' ? [0.2, a.yCorps + 0.35, 0.5] : place === 'ailes' ? [0, a.yCorps + 0.7, -0.1] : [0.1, a.crane[1] + 0.15, a.crane[2]], 14);
  if (place === 'ailes' || place === 'corne') {
    vie.reagir('joie');
    reussite(false);
  }
}

/** Changer les couleurs du cheval, ou celles de son poulain. */
function montrerLook() {
  const themes = themesLook(ami, portraits, changer, panneau);
  if (ami === partie.poulain) themes.unshift(passage('maman'));
  else if (bebeDe(partie, ami)) themes.push(passage('bebe'));
  panneau.montrer(themes, null, 1);
}

/** Première partie : on crée le cheval pas à pas. S'il existe déjà, il ne lui manque que son nom. */
function creer() {
  const themes = themesLook(ami, portraits, changer, panneau), nouveau = !partie.chevaux.includes(ami);
  panneau.montrer(themes, () => {
    if (nouveau) {
      partie.chevaux.push(ami);
      partie.actif = ami.id;
      premier('adoption');
      if (partie.chevaux.length === MAX_CHEVAUX) premier('famille');
    }
    sauver(partie);
    dire('cre-07');
    reussite(true);
    vie.reagir('joie');
    Object.assign(vue, { presVoulu: 0 });
    etinceler([0, cheval.anatomie.hauteur, 0.6], 22);
    $('ui').dataset.lieu = '';
    guetterVisite();
    setTimeout(() => allerA('stalle', () => dire('cre-08')), 2600);
  }, ami.amitie > 0 ? themes.length - 1 : 0, nouveau ? () => allerVoir(partie.actif, 'cour') : null);
}

// --- La cour : tous les chevaux ----------------------------------------------------
let boxes: Box[] = [];
function preparerCour() {
  decorer();
  const attend = visite(partie), plein = prochain(partie);
  const b = partie.poulain, maman = b && mamanDe(partie, b);
  cour.loger([...partie.chevaux, ...(attend ? [visiteur(partie)] : [])], b ? { look: lookBebe(partie, b), box: partie.chevaux.indexOf(maman!) } : null);
  boxes = partie.chevaux.map((c): Box => ({ nom: c.nom, genre: 'cheval', toucher: () => allerVoir(c.id) }));
  if (attend) boxes.push({ nom: '', genre: 'visiteur', toucher: accueillir });
  else if (plein !== null) boxes.push({ nom: '', genre: 'prochain', plein, toucher: () => note(1) });
  montrerBoxes(boxes, b ? { nom: b.nom, toucher: () => allerVoir(maman!.id) } : null);
}

/** Ruby s'occupe maintenant de ce cheval. */
function choisirCheval(c: typeof ami) {
  ami = c;
  if (partie.chevaux.includes(c)) partie.actif = c.id;
  sauver(partie);
  envies = enviesDe(c.id);
  attente = 2.6;
  crottins.vider();
  if (envies.actuelle === 'stalle') crottins.salir();
  installerCheval();
  montrerEnvie(envies.actuelle, photosObjets);
  montrerAmitie(c.amitie);
  afficherNom();
}

function allerVoir(id: string, ou: 'stalle' | 'cour' = 'stalle') {
  note(4);
  const c = partie.chevaux.find((x) => x.id === id)!;
  allerA(ou, ou === 'cour' ? undefined : () => {
    vie.reagir('hennir');
    hennissement(ton());
  }, () => { if (c !== ami) choisirCheval(c); });
}

/** Un nouveau cheval est arrivé : Ruby choisit son look et son nom, comme pour le premier. */
function accueillir() {
  reussite(true);
  allerA('pre', () => {
    creer();
    vie.reagir('hennir');
    hennissement(ton());
    dire('cre-02');
  }, () => choisirCheval(visiteur(partie)));
}

function versCour() {
  note(0);
  allerA('cour', () => dire(motCour(partie.chevaux.length > 1 ? 'acc-03' : 'acc-04')));
}
/** Ce qu'on dit en arrivant dans la cour : d'abord ce qui est nouveau. */
function motCour(sinon: CodePhrase): CodePhrase {
  if (visite(partie)) return 'rec-05';
  const id = decorActuel(partie, aujourdhui());
  if (feteDite === id) return sinon;
  feteDite = id;
  return DECORS.find((d) => d.id === id)!.voix;
}

// --- Les décors de saison ------------------------------------------------------------
const aujourdhui = () => (options.has('jour') ? new Date(`${options.get('jour')}T12:00`) : new Date());
/** Le décor déjà annoncé depuis l'ouverture du jeu. */
let feteDite: IdDecor = 'aucun';
if (DECORS.some((d) => d.id === options.get('decor'))) choisirDecor(partie, options.get('decor') as IdDecor, aujourdhui());
function decorer() {
  const id = decorActuel(partie, aujourdhui());
  cour.decorer(id);
  stalle.decorer(id);
}
const imagesDecors: Partial<Record<IdDecor, string>> = {};
$('decorer').onclick = () => {
  if ($('voile').classList.contains('ferme')) return;
  note(5);
  dire('sai-01');
  const actuel = decorActuel(partie, aujourdhui());
  montrerChemins(
    "Comment veux-tu décorer l'écurie ?",
    DECORS.map((d) => ({ ...d, image: (imagesDecors[d.id] ??= imageDecor(d.id, decouper)), ouvert: true, choisi: d.id === actuel })),
    ({ id, voix }) => {
      if (id === actuel) return note(0), fermerChemins();
      note(4);
      allerA('cour', () => {
        reussite(id !== 'aucun');
        dire(voix);
      }, () => {
        fermerChemins();
        choisirDecor(partie, id, aujourdhui());
        sauver(partie);
        feteDite = id;
      });
    },
  );
};
/** Toucher le sapin, les citrouilles, le lapin… */
function toucherDecor(x: number, y: number) {
  rayon.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
  const t = (lieu === 'cour' ? cour : stalle).toucher(rayon.ray);
  if (t) particules.lancer(t.grain, t.ou, 12, t.teintes);
  return !!t;
}

// --- L'album et les photos -----------------------------------------------------------
/** Ce qui attend d'être montré : un autocollant, ou le cheval qui arrive. */
const gains: { voix: CodePhrase; image: () => Promise<HTMLCanvasElement> }[] = [];
let prochainGain = 0;
let enSerie = false;

/** La « première fois » de quelque chose : un autocollant de plus. */
function premier(id: IdAutocollant) {
  if (partie.autocollants.includes(id)) return;
  partie.autocollants.push(id);
  sauver(partie);
  if (!gains.length) prochainGain = Math.max(prochainGain, 2.2); // on laisse la phrase du moment se terminer
  gains.push({ voix: 'rec-01', image: () => vignetteAutocollant(decouper, id, true) });
}

let annonce = visite(partie), chemins = ouverts(partie).length;
/** Un cheval de plus peut-il arriver ? On le dit une seule fois, puis le bouton de la cour brille. */
function guetterVisite() {
  const la = visite(partie);
  $('maison').toggleAttribute('data-cadeau', la);
  if (la && !annonce) {
    if (!gains.length) prochainGain = Math.max(prochainGain, 2.2);
    gains.push({ voix: 'rec-05', image: async () => detourer(decouperCheval(decouper, visiteur(partie))) });
  }
  annonce = la;
  $('dodo').toggleAttribute('data-cadeau', attendu(partie));
  // Un chemin de balade de plus ?
  const n = ouverts(partie).length;
  $('balade').toggleAttribute('data-cadeau', LIEUX.some((l) => aDecouvrir(partie, l)));
  for (const { toile } of LIEUX.slice(chemins, n)) {
    if (!gains.length) prochainGain = Math.max(prochainGain, 2.2);
    gains.push({ voix: 'rec-06', image: async () => detourer(rondeLieu(toile)) });
  }
  chemins = n;
}

function montrerGains(dt: number) {
  prochainGain -= dt;
  if (prochainGain > 0 || !gains.length || panneau.guide || $('voile').classList.contains('ferme')) return;
  const { voix, image } = gains.shift()!;
  // Plusieurs d'un coup : ils défilent plus vite, et la phrase n'est dite qu'une fois
  const suite = enSerie && voix === 'rec-01';
  enSerie = gains[0]?.voix === 'rec-01';
  prochainGain = enSerie ? 1.1 : 3;
  void image().then((k) => {
    montrerGain(k);
    reussite(false);
    if (!suite) dire(voix);
  });
}

const photos = new Photos(coffre);
const album = new Album(() => partie, photos, decouper, versPhoto);

let pose = POSES[0];
function poser(id: string) {
  pose = POSES.find((p) => p.id === id)!;
  Object.assign(vie, { vitesse: 0, vol: 0, broute: false }, pose.etat);
  cheval.groupe.position.y = pose.haut ?? 0;
  if (petit) Object.assign(petit.vie, { vitesse: 0, vol: 0, broute: false }, pose.etat);
}

function versPhoto() {
  note(5);
  allerA('photo', () => dire('rec-08'), () => {
    if (!toiles) {
      toiles = construireStudio(scene);
      decors.photo = toiles;
      regler(toiles);
    }
    toiles.tendre(TOILES[0].id);
    const images = photographierPoses(POSES.map((p) => (a) => {
      Object.assign(a, p.etat);
      cheval.groupe.position.y = (p.haut ?? 0) / 3; // tout doit tenir dans le bouton
      for (let i = 0; i < 40; i++) a.avancer(0.05, new THREE.Vector3(-3, 1.3, 1));
      if (p.reaction) {
        a.reagir(p.reaction);
        for (let i = 0; i < 16; i++) a.avancer(0.05, new THREE.Vector3(-3, 1.3, 1));
      }
    }));
    panneau.montrer(themesPhoto(TOILES.map((t) => ({ ...t, image: vignettes[t.id] ??= vignette(t) })), images, (t) => toiles.tendre(t), poser));
  });
}
const vignettes: Record<string, string> = {};

// --- Le spectacle ----------------------------------------------------------------------
function versSpectacle() {
  note(6);
  let images: string[] = [];
  allerA('piste', () => {
    spectacle!.entrer(images);
    dire('spe-01');
    const n = NUMEROS.find((x) => x.id === options.get('numero'));
    if (n) spectacle!.commencer(n.id);
  }, () => {
    if (!spectacle) {
      const piste = construirePiste(scene);
      decors.piste = piste;
      regler(piste);
      spectacle = new Spectacle({
        camera, particules, piste,
        cheval: () => cheval,
        vie: () => vie,
        petit: () => petit,
        rubans: () => ami.rubans ?? [],
        gagner(n) {
          const neuf = recevoirRuban(ami, n);
          gagner(POINTS.envie);
          return neuf;
        },
        autocollant: (n) => premier(`ruban-${n}`),
      });
    }
    const devant = new THREE.Vector3(-3, 1.3, 1), jouer = (a: Animateur, n: number) => { for (let i = 0; i < n; i++) a.avancer(0.05, devant); };
    images = photographierPoses(FIGURES.map(({ id }) => (a) => {
      cheval.groupe.position.set(...((id === 'cabrer' ? [2.3, -0.12, 0] : [0, 0, 0]) as [number, number, number])); // debout, il prend plus de place
      if (id === 'galoper') return a.poserAllure(5.6, 0.45);
      jouer(a, 30);
      if (id === 'sauter') Object.assign(a, { vol: 0.42, vitesse: 3 }), jouer(a, 8);
      else if (id !== 'tourner') a.reagir(id), jouer(a, id === 'danser' ? 22 : 24);
    }));
  });
}

/** Clic ! La photo est celle que Ruby voit, sans les boutons. */
function prendrePhoto() {
  rendu.render(scene, camera);
  const k = document.createElement('canvas'), h = Math.min(canvas.height, canvas.width / 1.5), l = h * 1.5;
  k.width = 720;
  k.height = 480;
  k.getContext('2d')!.drawImage(canvas, (canvas.width - l) / 2, (canvas.height - h) / 2, l, h, 0, 0, 720, 480);
  const { image } = photos.ajouter(k.toDataURL('image/jpeg', 0.84));
  declic();
  dire('rec-03');
  $('eclair').animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
  const t = $('tirage') as HTMLImageElement;
  t.src = image;
  t.animate(
    [
      { opacity: 1, transform: 'translate(-50%, -50%) scale(0.9) rotate(-1deg)' },
      { opacity: 1, transform: 'translate(-50%, -50%) scale(1) rotate(-4deg)', offset: 0.2 },
      { opacity: 1, transform: 'translate(-50%, -50%) scale(1) rotate(-3deg)', offset: 0.72, easing: 'ease-in' },
      { opacity: 0, transform: 'translate(-50vw, -55vh) scale(0.1) rotate(-20deg)' },
    ],
    { duration: 2000 },
  );
  premier('photo');
}

/** Le bouton « maison » remonte toujours d'un cran : vers la stalle, puis vers la cour. */
const versStalle = () => {
  const parents = $('parents') as HTMLDialogElement;
  if (parents.open) return parents.close();
  if (album.ouvert) return album.reculer();
  if (panneau.guide) return panneau.avancer(-1);
  if (cheminsOuverts()) return note(0), fermerChemins();
  if (nuit.t >= 0) return lever();
  if (!ami.nom || $('ui').dataset.lieu === '') return;
  if (lieu === 'piste' && spectacle!.reculer()) return note(0);
  if (lieu === 'stalle' || lieu === 'photo' || lieu === 'piste') return versCour();
  if (lieu === 'cour') return allerVoir(ami.id);
  note(0);
  if (lieu === 'balade') return rentrerDeBalade();
  allerA('stalle', () => dire('acc-04'));
};
$('declic').onclick = prendrePhoto;
$('photographe').onclick = versPhoto;
$('spectacle').onclick = versSpectacle;
$('ouvrir-album').onclick = () => {
  note(2);
  dire('rec-02');
  album.ouvrir();
};
$('maison').onclick = versStalle;
addEventListener('retour', () => $('accueil').classList.contains('parti') && versStalle()); // bouton « retour » de la tablette
$('look').onclick = () => {
  note(2);
  montrerLook();
  allerA('pre', () => dire('cre-03'));
};
$('sellerie').onclick = () => {
  note(3);
  allerA('sellerie', () => {
    panneau.montrer(themesSellerie(ami, photoAccessoire, changer));
    dire('sel-01');
  });
};
$('balade').onclick = partirEnBalade;
$('dodo').onclick = coucher;
$('soleil').onclick = lever;
$('bulle').onclick = () => {
  if (envies.actuelle === 'balade') partirEnBalade();
  else if (envies.actuelle === 'dodo') coucher();
  else if (envies.actuelle) dire(DEMANDE[envies.actuelle]);
};

// --- Démarrage ---------------------------------------------------------------
async function demarrer() {
  const debut = performance.now();
  await Promise.all([chargerMoules(), chargerBetes(), photos.charger()]);
  cour = construireCour(scene);
  decors.cour = cour;
  montrerLieu('pre');
  const sansPhotos = options.get('photos') === '0';
  portraits = sansPhotos ? { robes: {}, silhouettes: { poney: '', cheval: '' }, marques: {} } : photographier();
  photosObjets = photographierObjets(studio);
  installerCheval();
  for (let i = 0; i < Number(options.get('avance') ?? 0) * 20; i++) vie.avancer(0.05, new THREE.Vector3(3, 1.4, 3));

  const qFixe = options.has('q');
  const qualite = new Qualite(qFixe ? Number(options.get('q')) : 0, qFixe, (n) => {
    rendu.setPixelRatio(Math.min(devicePixelRatio, n.pixels));
    rendu.shadowMap.enabled = n.ombres;
    reglage = n;
    Object.values(decors).forEach(regler);
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (m && !Array.isArray(m)) m.needsUpdate = true;
    });
    taille();
  });
  addEventListener('resize', taille);
  if (options.has('angle')) vue.angle = Number(options.get('angle'));
  if (options.has('zoom')) vue.zoom = vue.zoomVoulu = Number(options.get('zoom'));

  // On dessine les autres lieux une fois d'avance, pour que l'arrivée soit fluide
  vue.placer(cheval.anatomie.hauteur, tete);
  preparerCour();
  for (const l of ['stalle', 'sellerie', 'cour'] as const) {
    montrerLieu(l);
    rendu.render(scene, camera);
  }
  montrerLieu('pre');

  allumer = installerOutils(photosObjets, soins);
  montrerAmitie(ami.amitie);
  installerParents(partie, () => photos.vider());
  guetterVisite();
  if (options.has('rapide')) Object.assign(window, { jeu: { soins, crottins, vue, get envies() { return envies; }, get ami() { return ami; }, get petit() { return petit; }, get spectacle() { return spectacle; }, partie, nuit, album, photos, vie: () => vie, cheval: () => cheval, cour: () => cour, stalle, camera } }); // pour scripts/jouer.mjs

  const chargement = Math.round(performance.now() - debut);
  let avant = performance.now();
  rendu.setAnimationLoop((t) => {
    const reel = Math.max(0, (t - avant) / 1000);
    avant = t;
    const dt = Math.min(options.has('rapide') ? 0.3 : 0.05, reel);
    if (album.ouvert) return album.avancer(); // l'album cache tout le reste
    montrerGains(dt);
    qualite.image(reel);
    if (lieu === 'cour') cour.vivre(dt, camera.position);
    else if (lieu === 'balade') {
      cheval.montrerDos(true);
      balade.avancer(dt);
      guider(dt);
    } else if (lieu === 'piste') {
      cheval.montrerDos(true);
      spectacle!.avancer(dt);
      const ou = spectacle!.indice(indice)?.project(camera);
      if (ou) montrerMain(((ou.x + 1) / 2) * innerWidth, ((1 - ou.y) / 2) * innerHeight);
      else montrerMain();
    } else {
      const { crane, echelle, hauteur } = cheval.anatomie, { plateau } = decors[lieu];
      vue.avancer(dt, hauteur, tete.set(0, crane[1], crane[2]).multiplyScalar(echelle), decors[lieu]);
      cheval.groupe.rotation.y = plateau ? -vue.angle : 0;
      plateau?.rotation.set(0, -vue.angle, 0);
      // On enlève la selle, la couverture ou les ailes le temps du brossage
      cheval.montrerDos(lieu !== 'stalle' || nuit.t >= 0 || ![soins.objet, envies.actuelle].some((x) => x === 'brosse' || x === 'laver'));
      soins.avancer(dt);
      if (lieu === 'photo' && pose.reaction) vie.reagir(pose.reaction);
      vie.avancer(dt, camera.position);
      if (petit?.groupe.visible) vivrePetit(dt);
    }
    particules.avancer(dt);
    decors[lieu].avancer(t / 1000);
    if (lieu === 'stalle' && $('accueil').classList.contains('parti')) {
      avancerNuit(dt);
      const calme = nuit.t < 0 && !soins.occupe && !cheminsOuverts() && !gains.length && prochainGain < 0;
      if (partie.poulain && !partie.poulain.nom) {
        if (calme && (bapteme -= dt) < 0) baptiser();
      } else if (calme && attendu(partie) && !annonceBebe) {
        annonceBebe = true;
        prochainGain = 2.6;
        gains.push({ voix: 'pou-01', image: () => vignetteAutocollant(decouper, 'dodo', true) });
      } else if (calme && !envies.actuelle && (attente -= dt) < 0) nouvelleEnvie();
      placerBulle();
      const ou = soins.indice(indice)?.project(camera);
      if (ou) montrerMain(((ou.x + 1) / 2) * innerWidth, ((1 - ou.y) / 2) * innerHeight);
      else montrerMain();
    }
    rendu.render(scene, camera);
    if (!mesures.hidden) {
      const i = rendu.info.render;
      mesures.textContent = `${qualite.ips.toFixed(0)} images/s · qualité ${qualite.niveau}\n${(i.triangles / 1000).toFixed(0)}k triangles · ${i.calls} appels\nchargement ${chargement} ms\n${canvas.width}×${canvas.height}`;
    }
  });

  setTimeout(preparerBalade, 400);

  const accueil = $('accueil') as HTMLButtonElement;
  accueil.disabled = false;
  accueil.onclick = () => {
    activerSon();
    note(4);
    accueil.disabled = true;
    if (!options.has('zoom')) vue.zoomVoulu = 1;
    accueil.classList.add('parti');
    $('cadenas').hidden = true;
    // Sans nom, le cheval n'est pas fini de créer : on commence par là, dans le pré
    const nouveau = !ami.nom;
    // Avec plusieurs chevaux, on arrive dans la cour : Ruby choisit qui elle va voir
    const ou = nouveau ? 'pre' : ((options.get('lieu') ?? (partie.chevaux.length > 1 || visite(partie) ? 'cour' : 'stalle')) as Lieu);
    allerA(ou === 'balade' || ou === 'photo' || ou === 'piste' ? 'stalle' : ou, () => {
      if (nouveau) creer();
      else if (ou === 'pre') $('look').click();
      else if (ou === 'sellerie') $('sellerie').click();
      else if (ou === 'balade') partirEnBalade();
      else if (ou === 'photo') versPhoto();
      else if (ou === 'piste') versSpectacle();
      afficherNom();
      $('ui').hidden = false;
      vie.reagir('hennir');
      hennissement(ton());
      dire('acc-01');
      if (ou === 'cour') setTimeout(() => lieu === 'cour' && dire(motCour('rec-09')), 2200);
      if (nouveau) setTimeout(() => panneau.guide && dire(ami.amitie > 0 ? 'cre-06' : 'cre-01'), 2200);
    });
  };
}

// On laisse l'écran d'accueil s'afficher avant de préparer les chevaux
requestAnimationFrame(() => setTimeout(demarrer, 30));
