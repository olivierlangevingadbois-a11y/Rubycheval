import * as THREE from 'three';
import './ui/style.css';
import { activerSon, ebrouement, hennissement, note } from './audio/bruitages';
import { Animateur } from './cheval/animer';
import { chargerMoules, construireCheval, type Cheval } from './cheval/construire';
import { robe, ROBES, type Apparence, type Silhouette } from './data/robes';
import { Coeurs } from './monde/coeurs';
import { construirePre } from './monde/pre';
import { Qualite } from './qualite';
import { installerPanneau, type Portraits } from './ui/panneau';

// Options de vérification : ?q=0 (qualité fixe), ?robe=…&criniere=…&silhouette=…&angle=…, ?photos=0 (boutons sans image)
const options = new URLSearchParams(location.search);
const etat: Apparence = {
  silhouette: (options.get('silhouette') as Silhouette) ?? 'cheval',
  robe: options.get('robe') ?? 'alezan',
  criniere: options.get('criniere') ?? 'dore',
};

const canvas = document.getElementById('scene') as HTMLCanvasElement;
const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
rendu.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
const decor = construirePre(scene);
const coeurs = new Coeurs(scene);

// --- Le cheval -------------------------------------------------------------
let cheval: Cheval;
let vie: Animateur;
function installerCheval() {
  if (cheval) {
    scene.remove(cheval.groupe);
    cheval.liberer();
  }
  cheval = construireCheval(etat);
  vie = new Animateur(cheval);
  scene.add(cheval.groupe);
}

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

// --- La caméra tourne autour du cheval --------------------------------------
const vue = { angle: options.has('angle') ? Number(options.get('angle')) : 0.95, haut: 0.17, vitesse: 0, zoom: Number(options.get('zoom') ?? 1.25) };
let joue = false;
function placerCamera(dt: number) {
  vue.angle += vue.vitesse * dt;
  vue.vitesse *= Math.exp(-dt * 4);
  if (!options.has('zoom')) vue.zoom += ((joue ? 1 : 1.12) - vue.zoom) * (1 - Math.exp(-dt * 2.5));
  const h = cheval.anatomie.hauteur;
  const d = (2.35 + h * 1.72) * vue.zoom;
  const vise = new THREE.Vector3(0, h * (options.has('zoom') ? 0.78 : 0.42), 0.12);
  camera.position.set(
    Math.sin(vue.angle) * Math.cos(vue.haut) * d,
    vise.y + Math.sin(vue.haut) * d,
    Math.cos(vue.angle) * Math.cos(vue.haut) * d,
  );
  camera.lookAt(vise);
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
  if (!z) return;
  if (z.nom === 'tete' || z.nom === 'cou') {
    vie.reagir('calin');
    ebrouement(1);
    coeurs.lancer(z.point, 9);
  } else if (z.nom === 'corps') {
    vie.reagir('hennir');
    hennissement(etat.silhouette === 'poney' ? 1.22 : 1);
    coeurs.lancer(z.point, 3);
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
});
canvas.addEventListener('pointermove', (e) => {
  if (doigt?.id !== e.pointerId) return;
  const dx = e.clientX - doigt.x, dy = e.clientY - doigt.y;
  const dt = Math.max(8, e.timeStamp - doigt.t) / 1000;
  Object.assign(doigt, { x: e.clientX, y: e.clientY, t: e.timeStamp, parcouru: doigt.parcouru + Math.hypot(dx, dy) });
  if (doigt.parcouru < 14) return;
  const tour = (-dx / Math.min(innerWidth, 1100)) * 4.2;
  vue.angle += tour;
  vue.vitesse = Math.max(-4, Math.min(4, tour / dt));
  vue.haut = Math.max(0.03, Math.min(0.62, vue.haut + dy * 0.0016));
});
const lacher = (e: PointerEvent) => {
  if (doigt?.id !== e.pointerId) return;
  if (e.type === 'pointerup' && doigt.parcouru < 14) caresser(e.clientX, e.clientY);
  doigt = null;
};
canvas.addEventListener('pointerup', lacher);
canvas.addEventListener('pointercancel', lacher);
document.addEventListener('contextmenu', (e) => e.preventDefault());

// Pour les parents : 5 touchers dans le coin en haut à droite affichent les mesures
const mesures = document.getElementById('mesures')!;
let coin: number[] = [];
addEventListener('pointerdown', (e) => {
  if (e.clientX < innerWidth - 110 || e.clientY > 110) return;
  coin = [...coin.filter((t) => e.timeStamp - t < 2500), e.timeStamp];
  if (coin.length >= 5) {
    mesures.hidden = !mesures.hidden;
    coin = [];
  }
});

// --- Démarrage ---------------------------------------------------------------
async function demarrer() {
  const debut = performance.now();
  await chargerMoules();
  const portraits = options.get('photos') === '0' ? { robes: {}, silhouettes: { poney: '', cheval: '' } } : photographier();
  installerCheval();

  for (let i = 0; i < Number(options.get('avance') ?? 0) * 20; i++) vie.avancer(0.05, new THREE.Vector3(Math.sin(vue.angle) * 5, 1, Math.cos(vue.angle) * 5));

  const qFixe = options.has('q');
  const taille = () => {
    camera.aspect = innerWidth / innerHeight;
    // Écran étroit : on élargit le champ de vision pour garder le cheval en entier
    const etroit = Math.max(1, 1.2 / camera.aspect);
    camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(16)) * etroit));
    camera.updateProjectionMatrix();
    rendu.setSize(innerWidth, innerHeight, false);
  };
  const qualite = new Qualite(qFixe ? Number(options.get('q')) : 0, qFixe, (n) => {
    rendu.setPixelRatio(Math.min(devicePixelRatio, n.pixels));
    rendu.shadowMap.enabled = decor.soleil.castShadow = n.ombres;
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (m && !Array.isArray(m)) m.needsUpdate = true;
    });
    decor.densite(n.herbe);
    taille();
  });
  addEventListener('resize', taille);

  installerPanneau(etat, portraits, (theme) => {
    if (theme === 'silhouette') installerCheval();
    else {
      // Une nouvelle robe arrive avec la crinière qui va avec, sauf si Ruby a choisi une couleur vive
      if (theme === 'robe' && !['rose', 'violet', 'bleu', 'arc-en-ciel'].includes(etat.criniere)) etat.criniere = robe(etat.robe).criniere;
      cheval.habiller(etat.robe, etat.criniere);
    }
    vie.reagir('ebrouer');
  });

  const chargement = Math.round(performance.now() - debut);
  let avant = performance.now();
  rendu.setAnimationLoop((t) => {
    const reel = Math.max(0, (t - avant) / 1000);
    avant = t;
    const dt = Math.min(0.05, reel);
    qualite.image(reel);
    placerCamera(dt);
    vie.avancer(dt, camera.position);
    coeurs.avancer(dt);
    decor.avancer(t / 1000);
    rendu.render(scene, camera);
    if (!mesures.hidden) {
      const i = rendu.info.render;
      mesures.textContent = `${qualite.ips.toFixed(0)} images/s · qualité ${qualite.niveau}\n${(i.triangles / 1000).toFixed(0)}k triangles · ${i.calls} appels\nchargement ${chargement} ms\n${canvas.width}×${canvas.height}`;
    }
  });

  const accueil = document.getElementById('accueil') as HTMLButtonElement;
  accueil.disabled = false;
  accueil.onclick = () => {
    joue = true;
    activerSon();
    note(4);
    accueil.classList.add('parti');
    accueil.disabled = true;
    document.getElementById('ui')!.hidden = false;
    vie.reagir('hennir');
    hennissement(etat.silhouette === 'poney' ? 1.22 : 1);
  };
}

// On laisse l'écran d'accueil s'afficher avant de modeler les chevaux
requestAnimationFrame(() => setTimeout(demarrer, 30));
