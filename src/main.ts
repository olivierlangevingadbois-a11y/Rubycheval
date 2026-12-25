import * as THREE from 'three';
import './ui/style.css';
import { activerSon, berceuse, ebrouement, hennissement, note, oiseau, plop, reussite } from './audio/bruitages';
import { auHasard, dire } from './audio/voix';
import { Balade } from './balade/balade';
import { chargerBetes } from './balade/charger';
import type { Allure } from './balade/trajet';
import { Animateur } from './cheval/animer';
import { photographierAccessoire } from './cheval/accessoires';
import { anatomie } from './cheval/anatomie';
import { chargerMoules, construireCheval, type Cheval } from './cheval/construire';
import { accessoire, type IdAccessoire } from './data/accessoires';
import type { CodePhrase } from './data/phrases';
import { robe, ROBES, type Apparence, type Silhouette } from './data/robes';
import { niveau, POINTS } from './model/amitie';
import { Envies, ENVIES, type Envie, type Soin } from './model/envies';
import { charger, sauver } from './model/sauvegarde';
import { Particules } from './monde/particules';
import { construirePre, type Decor } from './monde/pre';
import { construireSellerie } from './monde/sellerie';
import { construireStalle, type Stalle } from './monde/stalle';
import { NIVEAUX, Qualite } from './qualite';
import { photographierObjets, type NomObjet } from './soins/objets';
import { Crottins, GESTES } from './soins/gestes';
import { Soins } from './soins/soins';
import { creerStudio } from './studio';
import { installerAllures, montrerFers, montrerMain } from './ui/balade';
import { Panneau } from './ui/panneau';
import { installerParents } from './ui/parents';
import { battreCoeur, installerOutils, montrerAmitie, montrerEnvie, trouverOutil } from './ui/stalle';
import { themesLook, themesSellerie, type Changement, type Portraits } from './ui/themes';
import { Vue } from './vue';

// Options de vérification : ?q=0 (qualité fixe), ?robe=…&criniere=…&silhouette=…&angle=…&zoom=…,
// ?photos=0 (boutons sans image), ?envie=carotte (première envie), ?avance=5 (secondes d'animation),
// ?lieu=stalle|pre|sellerie|balade, ?ou=x,z,direction et ?allure=0|1|2 (en balade), ?nom=…, ?marques=liste,balzanes, ?porte=selle,bonnet&teinte=bleu,
// ?rapide (rattrape le temps perdu quand l'ordinateur de vérification est lent)
const options = new URLSearchParams(location.search);
const partie = charger();
const ami = partie.chevaux.find((c) => c.id === partie.actif)!;
if (options.has('robe')) ami.robe = robe(options.get('robe')!).id;
if (options.has('criniere')) ami.criniere = options.get('criniere')!;
if (options.has('silhouette')) ami.silhouette = options.get('silhouette') as Silhouette;
if (options.has('nom')) ami.nom = options.get('nom')!;
if (options.has('teinte')) ami.teinte = options.get('teinte')!;
if (options.has('marques')) ami.marques = options.get('marques')!.split(',');
if (options.has('porte')) ami.accessoires = options.get('porte')!.split(',').filter(accessoire);

const $ = (id: string) => document.getElementById(id)!;
const canvas = $('scene') as HTMLCanvasElement;
const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
rendu.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
const vue = new Vue(camera);
type Lieu = 'pre' | 'stalle' | 'sellerie' | 'balade';
const stalle: Stalle = construireStalle(scene);
/** Le pré de la balade s'ajoute au démarrage, une fois les animaux chargés. */
const decors = { pre: construirePre(scene), stalle, sellerie: construireSellerie(scene) } as Partial<Record<Lieu, Decor>> as Record<Lieu, Decor>;
let balade: Balade;
let lieu: Lieu = 'pre';
const particules = new Particules(scene);

// --- Le cheval -------------------------------------------------------------
let cheval: Cheval;
let vie: Animateur;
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
}
const ton = () => (ami.silhouette === 'poney' ? 1.22 : 1);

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

/** Le cheval de Ruby au pas, au trot et au galop, pour les boutons de la balade. */
function photographierAllures() {
  if (options.get('photos') === '0') return [];
  const pixels = rendu.getPixelRatio(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 80), { hauteur, echelle } = cheval.anatomie;
  const modele = new Animateur(cheval), vise = new THREE.Vector3(0, hauteur * 0.5, 0.08);
  rendu.setPixelRatio(1);
  rendu.setSize(176, 176, false);
  montrerLieu('pre');
  // Fond tout simple : seules les lumières du pré restent
  const caches = decors.pre.groupe.children.filter((o) => !(o as THREE.Light).isLight);
  for (const o of caches) o.visible = false;
  scene.background = new THREE.Color('#a9dcf5');
  const photos = [[1.25, 0.4], [3, 0.24], [5.6, 0.45]].map(([v, phase]) => {
    modele.poserAllure(v, phase);
    cam.position.set(-1.9 - 2.9 * echelle, hauteur * 0.62, 1.1);
    cam.lookAt(vise);
    rendu.render(scene, cam);
    return canvas.toDataURL('image/jpeg', 0.85);
  });
  for (const o of caches) o.visible = true;
  rendu.setPixelRatio(pixels);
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
  $('cadenas').hidden = l !== 'stalle' && $('accueil').classList.contains('parti');
}

let reglage = NIVEAUX[0];
function regler(d: Decor) {
  d.soleil.castShadow = reglage.ombres;
  d.densite(reglage.herbe);
}

function allerA(l: Lieu, ensuite?: () => void) {
  const voile = $('voile');
  if (voile.classList.contains('ferme')) return;
  voile.classList.add('ferme');
  setTimeout(() => {
    soins.vider();
    montrerMain();
    if (lieu === 'balade') balade.sortir();
    if (l === 'balade') allures.photos(photographierAllures());
    montrerLieu(l);
    taille();
    Object.assign(vue, { angle: options.has('angle') ? Number(options.get('angle')) : l === 'stalle' ? 0.82 : 0.95, haut: 0.17, vitesse: 0, pres: 0, presVoulu: 0, bas: 0, basVoulu: 0, cible: null, hautVoulu: null });
    if (!options.has('zoom')) vue.zoomVoulu = 1;
    cadrer(null);
    voile.classList.remove('ferme');
    ensuite?.();
  }, 300);
}

function taille() {
  if (lieu === 'balade') balade.taille();
  else vue.taille();
  rendu.setSize(innerWidth, innerHeight, false);
}

// --- Les soins, les envies et l'amitié ------------------------------------------
const envies = new Envies();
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
  return niveau(ami.amitie) > avant;
}

function fini(soin: Soin, point: THREE.Vector3) {
  const voulu = envies.donner(soin);
  if (soin === 'coiffer' && !ami.accessoires.includes('tresses')) {
    ami.accessoires.push('tresses');
    cheval.equiper(ami);
  }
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
  balade = new Balade({ scene, camera, particules, cheval: () => cheval, vie: () => vie, gagner: gagnerEnBalade, fers: montrerFers, rentrer: rentrerDeBalade });
  decors.balade = balade.decor;
  regler(balade.decor);
  const avant = lieu;
  montrerLieu('balade');
  rendu.compile(scene, camera);
  montrerLieu(avant);
  if (options.has('rapide')) Object.assign(window, { balade }); // pour scripts/jouer.mjs
}

function partirEnBalade() {
  if (lieu === 'balade') return;
  preparerBalade();
  note(4);
  allerA('balade', () => {
    const [x, z, cap] = (options.get('ou') ?? '').split(',').map(Number), allure = Number(options.get('allure') ?? 1) as Allure;
    balade.entrer(allure, options.has('ou') ? { x, z, cap } : undefined);
    allures.montrer(allure);
    promenade = 0;
    dire('bal-03');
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
  }, 1100);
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
function zoneTouchee(x: number, y: number) {
  rayon.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
  let mieux: { nom: string; point: THREE.Vector3; d: number } | null = null;
  const { os: liste, zones, echelle } = cheval.anatomie;
  for (const z of zones) {
    const pivot = liste.find((o) => o.nom === z.os)!.pivot;
    sphere.center.set(z.centre[0] - pivot[0], z.centre[1] - pivot[1], z.centre[2] - pivot[2]);
    cheval.os[z.os].localToWorld(sphere.center);
    sphere.radius = z.rayon * echelle;
    if (!rayon.ray.intersectSphere(sphere, impact)) continue;
    const d = impact.distanceTo(camera.position);
    if (!mieux || d < mieux.d) mieux = { nom: z.nom, point: impact.clone(), d };
  }
  return mieux;
}

function caresser(x: number, y: number) {
  const z = zoneTouchee(x, y);
  if (nuit.t >= 0) return void (z && nuit.t > 3 && dire('soi-17'));
  if (soins.occupe) return;
  if (lieu === 'stalle' && crottins.viser(rayon.ray)) {
    // Toucher un crottin suffit : la pelle arrive toute seule
    soins.prendre('stalle', x, y);
    soins.lacher(false);
    return;
  }
  if (!z) return;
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
    if (z) balade.caresser(z.point);
    else balade.appuyer(e.clientX, e.clientY);
    return;
  }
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
  if (lieu === 'stalle' || options.has('angle')) return;
  Object.assign(vue, { cible: t.angle, vitesse: 0, presVoulu: t.pres });
});
let portraits: Portraits;
const studio = creerStudio(rendu);
const photosAccessoires = new Map<string, string>();
function photoAccessoire(id: IdAccessoire) {
  if (options.get('photos') === '0') return '';
  const cle = accessoire(id)!.teinte ? `${id}/${ami.teinte}` : id;
  if (!photosAccessoires.has(cle)) photosAccessoires.set(cle, photographierAccessoire(studio, id, ami.teinte, anatomie('cheval')));
  return photosAccessoires.get(cle)!;
}

function afficherNom() {
  $('plaque').textContent = ami.nom;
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
  if (!id || !ami.accessoires.includes(id)) return;
  const { place, voix } = accessoire(id)!;
  dire(voix);
  etinceler(place === 'dos' ? [0.35, a.yCorps + 0.2, 0] : place === 'crins' ? [0.2, a.yCorps + 0.35, 0.5] : place === 'ailes' ? [0, a.yCorps + 0.7, -0.1] : [0.1, a.crane[1] + 0.15, a.crane[2]], 14);
  if (place === 'ailes' || place === 'corne') {
    vie.reagir('joie');
    reussite(false);
  }
}

/** Première partie : on crée le cheval pas à pas. S'il existe déjà, il ne lui manque que son nom. */
function creer() {
  const themes = themesLook(ami, portraits, changer, panneau);
  panneau.montrer(themes, () => {
    sauver(partie);
    dire('cre-07');
    reussite(true);
    vie.reagir('joie');
    Object.assign(vue, { presVoulu: 0 });
    etinceler([0, cheval.anatomie.hauteur, 0.6], 22);
    $('ui').dataset.lieu = '';
    setTimeout(() => allerA('stalle', () => dire('cre-08')), 2600);
  }, ami.amitie > 0 ? themes.length - 1 : 0);
}

const versStalle = () => {
  const parents = $('parents') as HTMLDialogElement;
  if (parents.open) return parents.close();
  if (panneau.guide) return panneau.avancer(-1);
  if (nuit.t >= 0) return lever();
  if (lieu === 'stalle' || !ami.nom) return;
  note(0);
  if (lieu === 'balade') return rentrerDeBalade();
  allerA('stalle', () => dire('acc-04'));
};
$('maison').onclick = versStalle;
addEventListener('retour', () => $('accueil').classList.contains('parti') && versStalle()); // bouton « retour » de la tablette
$('look').onclick = () => {
  note(2);
  panneau.montrer(themesLook(ami, portraits, changer, panneau), null, 1);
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
  await Promise.all([chargerMoules(), chargerBetes()]);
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
  for (const l of ['stalle', 'sellerie'] as const) {
    montrerLieu(l);
    rendu.render(scene, camera);
  }
  montrerLieu('pre');

  allumer = installerOutils(photosObjets, soins);
  montrerAmitie(ami.amitie);
  installerParents(partie);
  if (options.has('rapide')) Object.assign(window, { jeu: { soins, crottins, vue, envies, ami, nuit, vie: () => vie, cheval: () => cheval } }); // pour scripts/jouer.mjs

  const chargement = Math.round(performance.now() - debut);
  let avant = performance.now();
  rendu.setAnimationLoop((t) => {
    const reel = Math.max(0, (t - avant) / 1000);
    avant = t;
    const dt = Math.min(options.has('rapide') ? 0.3 : 0.05, reel);
    qualite.image(reel);
    if (lieu === 'balade') {
      cheval.montrerDos(true);
      balade.avancer(dt);
      guider(dt);
    } else {
      const { crane, echelle, hauteur } = cheval.anatomie, { plateau } = decors[lieu];
      vue.avancer(dt, hauteur, tete.set(0, crane[1], crane[2]).multiplyScalar(echelle), decors[lieu]);
      cheval.groupe.rotation.y = plateau ? -vue.angle : 0;
      plateau?.rotation.set(0, -vue.angle, 0);
      // On enlève la selle, la couverture ou les ailes le temps du brossage
      cheval.montrerDos(lieu !== 'stalle' || nuit.t >= 0 || ![soins.objet, envies.actuelle].some((x) => x === 'brosse' || x === 'laver'));
      soins.avancer(dt);
      vie.avancer(dt, camera.position);
    }
    particules.avancer(dt);
    decors[lieu].avancer(t / 1000);
    if (lieu === 'stalle' && $('accueil').classList.contains('parti')) {
      avancerNuit(dt);
      if (nuit.t < 0 && !envies.actuelle && !soins.occupe && (attente -= dt) < 0) nouvelleEnvie();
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
    const ou = nouveau ? 'pre' : ((options.get('lieu') ?? 'stalle') as Lieu);
    allerA(ou === 'balade' ? 'stalle' : ou, () => {
      if (nouveau) creer();
      else if (ou === 'pre') $('look').click();
      else if (ou === 'sellerie') $('sellerie').click();
      else if (ou === 'balade') partirEnBalade();
      afficherNom();
      $('ui').hidden = false;
      vie.reagir('hennir');
      hennissement(ton());
      dire('acc-01');
      if (nouveau) setTimeout(() => panneau.guide && dire(ami.amitie > 0 ? 'cre-06' : 'cre-01'), 2200);
    });
  };
}

// On laisse l'écran d'accueil s'afficher avant de préparer les chevaux
requestAnimationFrame(() => setTimeout(demarrer, 30));
