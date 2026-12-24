import * as THREE from 'three';
import './ui/style.css';
import { activerSon, ebrouement, hennissement, note, reussite } from './audio/bruitages';
import { auHasard, dire } from './audio/voix';
import { Animateur } from './cheval/animer';
import { chargerMoules, construireCheval, type Cheval } from './cheval/construire';
import { robe, ROBES, type Silhouette } from './data/robes';
import { niveau, POINTS } from './model/amitie';
import { Envies, SOINS, type Soin } from './model/envies';
import { charger, sauver } from './model/sauvegarde';
import { Particules } from './monde/particules';
import { construirePre } from './monde/pre';
import { construireStalle } from './monde/stalle';
import { Qualite } from './qualite';
import { photographierObjets, type NomObjet } from './soins/objets';
import { Soins } from './soins/soins';
import { installerPanneau, type Portraits } from './ui/panneau';
import { battreCoeur, installerOutils, montrerAmitie, montrerEnvie } from './ui/stalle';
import { Vue } from './vue';

// Options de vérification : ?q=0 (qualité fixe), ?robe=…&criniere=…&silhouette=…&angle=…&zoom=…,
// ?photos=0 (boutons sans image), ?envie=carotte (première envie), ?avance=5 (secondes d'animation),
// ?rapide (rattrape le temps perdu quand l'ordinateur de vérification est lent)
const options = new URLSearchParams(location.search);
const partie = charger();
const ami = partie.chevaux.find((c) => c.id === partie.actif)!;
if (options.has('robe')) ami.robe = robe(options.get('robe')!).id;
if (options.has('criniere')) ami.criniere = options.get('criniere')!;
if (options.has('silhouette')) ami.silhouette = options.get('silhouette') as Silhouette;

const $ = (id: string) => document.getElementById(id)!;
const canvas = $('scene') as HTMLCanvasElement;
const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
rendu.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
const vue = new Vue(camera);
const decors = { pre: construirePre(scene), stalle: construireStalle(scene) };
type Lieu = keyof typeof decors;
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
  if (envies.actuelle === 'brosse') cheval.salir(1);
}
const ton = () => (ami.silhouette === 'poney' ? 1.22 : 1);

/** Petites photos du cheval, utilisées comme boutons. */
function photographier(): Portraits {
  const T = 176;
  rendu.setPixelRatio(1);
  rendu.setSize(T, T, false);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 80);
  const prendre = (c: Cheval, vise: THREE.Vector3, distance: number) => {
    new Animateur(c).avancer(0.01, new THREE.Vector3(3, 1.5, 3));
    cam.position.copy(vise).add(new THREE.Vector3(0.8, 0.16, 0.62).normalize().multiplyScalar(distance));
    cam.lookAt(vise);
    scene.add(c.groupe);
    rendu.render(scene, cam);
    scene.remove(c.groupe);
    return canvas.toDataURL('image/jpeg', 0.85);
  };
  const robes: Portraits['robes'] = {};
  const silhouettes = {} as Portraits['silhouettes'];
  for (const s of ['poney', 'cheval'] as const) {
    const c = construireCheval({ silhouette: s, robe: s === 'poney' ? 'palomino' : 'bai', criniere: s === 'poney' ? 'blanc' : 'noir' });
    silhouettes[s] = prendre(c, new THREE.Vector3(0, 0.86, 0.12), 5.4);
    if (s === 'cheval')
      for (const r of ROBES) {
        c.habiller(r.id, r.criniere);
        robes[r.id] = prendre(c, new THREE.Vector3(0, c.anatomie.crane[1] - 0.06, c.anatomie.crane[2] - 0.02), 2.35);
      }
    c.liberer();
  }
  return { robes, silhouettes };
}

// --- Les lieux ---------------------------------------------------------------
function montrerLieu(l: Lieu) {
  lieu = l;
  for (const [nom, d] of Object.entries(decors)) d.groupe.visible = nom === l;
  scene.fog = decors[l].brume;
  scene.background = decors[l].fond;
  $('ui').dataset.lieu = l;
}

function allerA(l: Lieu, ensuite?: () => void) {
  const voile = $('voile');
  if (voile.classList.contains('ferme')) return;
  voile.classList.add('ferme');
  setTimeout(() => {
    soins.vider();
    montrerLieu(l);
    Object.assign(vue, { angle: options.has('angle') ? Number(options.get('angle')) : l === 'stalle' ? 0.82 : 0.95, haut: 0.17, vitesse: 0 });
    voile.classList.remove('ferme');
    ensuite?.();
  }, 300);
}

// --- Les soins, les envies et l'amitié ------------------------------------------
const envies = new Envies();
/** Secondes avant la prochaine envie. */
let attente = 2.6;
let photosObjets = {} as Record<NomObjet, string>;
let allumer: (o: NomObjet | null) => void = () => {};

const DEBUT = { carotte: 'soi-01', pomme: 'soi-02', foin: 'soi-03', eau: 'soi-04', brosse: 'soi-05', calin: 'soi-07' } as const;
const DEMANDE = { carotte: 'env-01', pomme: 'env-01', foin: 'env-01', eau: 'env-02', brosse: 'env-03', calin: 'env-04' } as const;
const BRAVOS = ['soi-08', 'bra-01', 'bra-02', 'bra-03', 'bra-04', 'bra-05'] as const;

function fini(soin: Soin, point: THREE.Vector3) {
  const voulu = envies.donner(soin);
  const avant = niveau(ami.amitie);
  ami.amitie += voulu ? POINTS.envie : POINTS.soin;
  sauver(partie);
  montrerAmitie(ami.amitie);
  battreCoeur();
  particules.lancer('coeur', point, voulu ? 12 : 5);

  const plusAmis = niveau(ami.amitie) > avant;
  if (voulu || plusAmis) {
    vie.reagir('joie');
    reussite(plusAmis);
  }
  if (plusAmis) {
    particules.lancer('etoile', new THREE.Vector3(0, cheval.anatomie.hauteur, 0.6), 18);
    dire('bra-07');
  } else if (voulu) dire(envies.comble ? 'bra-06' : soin === 'brosse' ? 'soi-06' : auHasard(BRAVOS));
  else if (soin === 'brosse') dire('soi-06');
  if (voulu) {
    montrerEnvie(null, photosObjets);
    attente = 6;
  }
}

const soins = new Soins({
  scene,
  camera,
  particules,
  cheval: () => cheval,
  vie: () => vie,
  commence: (s) => dire(DEBUT[s]),
  fini,
  tenu: (o) => allumer(o),
});

function nouvelleEnvie() {
  const forcee = options.get('envie') as Soin | null;
  if (forcee && SOINS.includes(forcee)) {
    envies.forcer(forcee);
    options.delete('envie');
  }
  const e = envies.suivante();
  if (!e) return;
  montrerEnvie(e, photosObjets);
  dire(DEMANDE[e]);
  if (e === 'brosse') {
    // Un nuage de poussière cache l'arrivée des taches
    vie.reagir('ebrouer');
    ebrouement();
    cheval.salir(1);
    for (const z of [0.35, 0, -0.35]) particules.lancer('poussiere', new THREE.Vector3(0.3, cheval.anatomie.yCorps + 0.1, z), 8);
  }
}

const auDessus = new THREE.Vector3();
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
  if (!z || soins.occupe) return;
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
  if (soins.brosseEnMain) soins.bouger(e.clientX, e.clientY);
});
canvas.addEventListener('pointermove', (e) => {
  if (doigt?.id !== e.pointerId) return;
  const dx = e.clientX - doigt.x, dy = e.clientY - doigt.y;
  const dt = Math.max(8, e.timeStamp - doigt.t) / 1000;
  Object.assign(doigt, { x: e.clientX, y: e.clientY, t: e.timeStamp, parcouru: doigt.parcouru + Math.hypot(dx, dy) });
  if (soins.brosseEnMain) soins.bouger(e.clientX, e.clientY);
  else if (doigt.parcouru >= 14) vue.tourner(dx, dy, dt);
});
const lacher = (e: PointerEvent) => {
  if (doigt?.id !== e.pointerId) return;
  if (soins.brosseEnMain) soins.lacher(false);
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

const versStalle = () => {
  if (lieu === 'stalle') return;
  note(0);
  allerA('stalle', () => dire('acc-04'));
};
$('maison').onclick = versStalle;
addEventListener('retour', () => $('accueil').classList.contains('parti') && versStalle()); // bouton « retour » de la tablette
$('look').onclick = () => {
  note(2);
  allerA('pre', () => dire('cre-03'));
};
$('bulle').onclick = () => envies.actuelle && dire(DEMANDE[envies.actuelle]);

// --- Démarrage ---------------------------------------------------------------
async function demarrer() {
  const debut = performance.now();
  await chargerMoules();
  montrerLieu('pre');
  const sansPhotos = options.get('photos') === '0';
  const portraits = sansPhotos ? { robes: {}, silhouettes: { poney: '', cheval: '' } } : photographier();
  photosObjets = photographierObjets(rendu);
  installerCheval();
  for (let i = 0; i < Number(options.get('avance') ?? 0) * 20; i++) vie.avancer(0.05, new THREE.Vector3(3, 1.4, 3));

  const taille = () => {
    vue.taille();
    rendu.setSize(innerWidth, innerHeight, false);
  };
  const qFixe = options.has('q');
  const qualite = new Qualite(qFixe ? Number(options.get('q')) : 0, qFixe, (n) => {
    rendu.setPixelRatio(Math.min(devicePixelRatio, n.pixels));
    rendu.shadowMap.enabled = n.ombres;
    for (const d of Object.values(decors)) {
      d.soleil.castShadow = n.ombres;
      d.densite(n.herbe);
    }
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (m && !Array.isArray(m)) m.needsUpdate = true;
    });
    taille();
  });
  addEventListener('resize', taille);
  if (options.has('angle')) vue.angle = Number(options.get('angle'));
  if (options.has('zoom')) vue.zoom = vue.zoomVoulu = Number(options.get('zoom'));

  // On dessine la stalle une fois d'avance, pour que l'arrivée soit fluide
  montrerLieu('stalle');
  vue.placer(cheval.anatomie.hauteur);
  rendu.render(scene, camera);
  montrerLieu('pre');

  installerPanneau(ami, portraits, (theme) => {
    if (theme === 'silhouette') installerCheval();
    else {
      // Une nouvelle robe arrive avec la crinière qui va avec, sauf si Ruby a choisi une couleur vive
      if (theme === 'robe' && !['rose', 'violet', 'bleu', 'arc-en-ciel'].includes(ami.criniere)) ami.criniere = robe(ami.robe).criniere;
      cheval.habiller(ami.robe, ami.criniere);
    }
    sauver(partie);
    vie.reagir('ebrouer');
  });
  allumer = installerOutils(photosObjets, soins);
  montrerAmitie(ami.amitie);

  const chargement = Math.round(performance.now() - debut);
  let avant = performance.now();
  rendu.setAnimationLoop((t) => {
    const reel = Math.max(0, (t - avant) / 1000);
    avant = t;
    const dt = Math.min(options.has('rapide') ? 0.3 : 0.05, reel);
    qualite.image(reel);
    vue.avancer(dt, cheval.anatomie.hauteur, decors[lieu]);
    soins.avancer(dt);
    vie.avancer(dt, camera.position);
    particules.avancer(dt);
    decors[lieu].avancer(t / 1000);
    if (lieu === 'stalle' && $('accueil').classList.contains('parti')) {
      if (!envies.actuelle && !soins.occupe && (attente -= dt) < 0) nouvelleEnvie();
      placerBulle();
    }
    rendu.render(scene, camera);
    if (!mesures.hidden) {
      const i = rendu.info.render;
      mesures.textContent = `${qualite.ips.toFixed(0)} images/s · qualité ${qualite.niveau}\n${(i.triangles / 1000).toFixed(0)}k triangles · ${i.calls} appels\nchargement ${chargement} ms\n${canvas.width}×${canvas.height}`;
    }
  });

  const accueil = $('accueil') as HTMLButtonElement;
  accueil.disabled = false;
  accueil.onclick = () => {
    activerSon();
    note(4);
    accueil.disabled = true;
    if (!options.has('zoom')) vue.zoomVoulu = 1;
    accueil.classList.add('parti');
    allerA(options.get('lieu') === 'pre' ? 'pre' : 'stalle', () => {
      $('ui').hidden = false;
      vie.reagir('hennir');
      hennissement(ton());
      dire('acc-01');
    });
  };
}

// On laisse l'écran d'accueil s'afficher avant de préparer les chevaux
requestAnimationFrame(() => setTimeout(demarrer, 30));
