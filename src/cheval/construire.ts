// Assemble le cheval 3D : maillage, squelette, couleurs, yeux et petits détails.

import * as THREE from 'three';
import { accessoire, type IdAccessoire } from '../data/accessoires';
import { criniere, robe, type Apparence, type Corps, type Robe } from '../data/robes';
import { anatomie, type Anatomie } from './anatomie';
import { ajouter, distance, gradient, poser, type V3 } from './forme';
import { etoffe, formeMarque, formes, formesAiles, jeter, TRESSES } from './accessoires';
import { matiere } from './matiere';
import { FINESSE, lire } from './mouler';
import urlCheval from './moules/cheval.bin?url';
import urlPoney from './moules/poney.bin?url';
import urlChevalLoin from './moules/cheval-loin.bin?url';
import urlPoneyLoin from './moules/poney-loin.bin?url';
import urlPoulain from './moules/poulain.bin?url';
import urlPoulainLoin from './moules/poulain-loin.bin?url';

interface Moule {
  a: Anatomie;
  corps: THREE.BufferGeometry;
  crins: THREE.BufferGeometry;
}

/** « loin » : trois fois moins de triangles, pour voir toute l'écurie d'un coup. */
type Modele = Corps | `${Corps}-loin`;
const FICHIERS: Record<Modele, string> = { cheval: urlCheval, poney: urlPoney, 'cheval-loin': urlChevalLoin, 'poney-loin': urlPoneyLoin, poulain: urlPoulain, 'poulain-loin': urlPoulainLoin };
const moules = {} as Record<Modele, Moule>;

/** L'aperçu en une seule page contient les fichiers en base64, sans rien à télécharger. */
export async function lireFichier(url: string): Promise<ArrayBuffer> {
  if (!url.startsWith('data:')) return (await fetch(url)).arrayBuffer();
  return Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (x) => x.charCodeAt(0)).buffer;
}

/** Charge les formes préparées à la fabrication (voir mouler.ts pour le format). */
export async function chargerMoules() {
  await Promise.all(
    (Object.keys(FICHIERS) as Modele[]).map(async (s) => {
      const f = await lireFichier(FICHIERS[s]);
      let o = 0;
      const prendre = <T>(Type: { new (b: ArrayBuffer, o: number, n: number): T; BYTES_PER_ELEMENT: number }, n: number) => {
        const t = new Type(f, o, n);
        o += Math.ceil((n * Type.BYTES_PER_ELEMENT) / 4) * 4;
        return t;
      };
      const partie = () => {
        const [n, m] = prendre(Uint32Array, 2);
        const g = new THREE.BufferGeometry();
        const position = Float32Array.from(prendre(Int16Array, n * 3), (x) => x / FINESSE);
        g.setAttribute('position', new THREE.BufferAttribute(position, 3));
        g.setIndex(new THREE.BufferAttribute(prendre(Uint16Array, m), 1));
        g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(prendre(Int8Array, n * 3), (x) => x / 127), 3));
        g.setAttribute('skinIndex', new THREE.BufferAttribute(prendre(Uint8Array, n * 4), 4));
        g.setAttribute('skinWeight', new THREE.BufferAttribute(prendre(Uint8Array, n * 4), 4, true));
        g.userData = { ombre: prendre(Uint8Array, n), t: prendre(Uint8Array, n), nuance: prendre(Uint8Array, n) };
        return g;
      };
      moules[s] = { a: anatomie(s.replace('-loin', '') as Corps), corps: partie(), crins: partie() };
    }),
  );
}

const lisse = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const ecart = (p: V3, q: V3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

/** Petit bruit régulier, pour que les bords des taches ne soient pas trop parfaits. */
const ondule = (p: V3) => Math.sin(p[0] * 17 + p[1] * 11) * 0.5 + Math.sin(p[2] * 15 - p[1] * 13 + 1.7) * 0.5;

function peindreCorps(a: Anatomie, r: Robe, balzanes: boolean, g: THREE.BufferGeometry): Float32Array {
  const C = (h: string) => new THREE.Color(h);
  const base = C(r.corps), pattes = C(r.pattes), museau = C(r.museau), ventre = C(r.ventre);
  const tache = C(r.tache ?? r.corps), rose = C('#f2a59b'), sabot = C(r.motif === 'pie' || balzanes ? '#c8a68c' : '#54443f');
  const joue = C('#ff8d86');
  const rougeur = 0.12 + 0.36 * base.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace).l;
  const chaussette = C(r.motif === 'pie' ? r.tache! : '#fffaf2'), hautBalzane = 0.17 + 0.13 * a.jambe;
  const pos = g.attributes.position.array, nor = g.attributes.normal.array;
  const ombre = g.userData.ombre as Uint8Array;
  const col = new Float32Array(pos.length);
  const Y = a.yCorps, t = a.t, c = new THREE.Color();
  const boutNez = ajouter(a.museau, [0, -0.03, 0.09], t);
  const creux = a.corps.filter((p) => p.creuse);
  const pointJoue = poser(a.champ, ajouter(a.crane, [0.16, -0.075, 0.13], t));
  // Taches de la robe pie : quelques grandes plages, différentes de chaque côté
  const pies: [V3, number][] = [
    [[0.25, Y + 0.12, 0.3], 0.27], [[0.3, Y - 0.02, -0.34], 0.27], [[-0.3, Y + 0.05, 0.02], 0.3],
    [[-0.22, Y + 0.05, -0.55], 0.23], [[0.05, Y + 0.3, -0.12], 0.2], [[-0.16, Y + 0.35, 0.55], 0.2],
    [ajouter(a.crane, [0.12, 0.06, 0.02], t), 0.15 * t], [ajouter(a.crane, [-0.14, 0.02, 0.08], t), 0.15 * t],
    [[0.15, 0.4 * a.jambe + 0.1, -0.45], 0.13],
  ];
  // Petits pois : points répartis en spirale autour de la croupe et du corps
  const pois: [V3, number][] = [];
  for (let i = 0; i < 90; i++) {
    const v = (i + 0.5) / 90, ang = i * 2.39996;
    pois.push([[Math.cos(ang) * 0.31, Y + Math.sin(ang) * 0.31, 0.45 - v * 1.1], 0.026 + 0.018 * ((i * 0.37) % 1)]);
  }

  for (let i = 0; i < ombre.length; i++) {
    const p = lire(pos, i), n = lire(nor, i);
    c.copy(base);
    c.lerp(ventre, lisse(0.15, 0.85, -n[1]) * lisse(Y + 0.15, Y - 0.1, p[1]) * 0.8);
    c.lerp(pattes, lisse(0.2 + 0.34 * a.jambe, 0.2 + 0.1 * a.jambe, p[1]));
    if (r.motif === 'pie') {
      let d = 1;
      for (const [q, rayon] of pies) d = Math.min(d, ecart(p, q) - rayon);
      c.lerp(tache, lisse(0.012, -0.012, d + ondule(p) * 0.022));
    } else if (r.motif) {
      const clair = r.motif === 'appaloosa' ? lisse(0.08, -0.12, p[2] + ondule(p) * 0.05) * lisse(0.3, 0.5, p[1] / Y) : 0;
      if (clair) c.lerp(tache, clair);
      let d = 1;
      for (const [q, rayon] of pois) d = Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) - rayon - 0.02);
      const dans = lisse(0.012, -0.012, d);
      if (r.motif === 'appaloosa') c.lerp(clair > 0.5 ? base : tache, dans * (clair > 0.5 ? 1 : lisse(0.4, 0.0, p[2])));
      else c.lerp(tache, dans * 0.7);
    }
    if (balzanes) c.lerp(chaussette, lisse(hautBalzane + 0.012, hautBalzane - 0.012, p[1] + ondule(p) * 0.014));
    c.lerp(museau, lisse(0.2 * t, 0.1 * t, ecart(p, boutNez)));
    c.lerp(joue, rougeur * lisse(0.075 * t, 0.015 * t, ecart([Math.abs(p[0]), p[1], p[2]], pointJoue)));
    for (const q of creux) c.lerp(rose, lisse(0.016, 0.002, distance(q, ...p)) * 0.9);
    c.lerp(sabot, lisse(0.118, 0.1, p[1]));
    c.multiplyScalar(ombre[i] / 255);
    c.toArray(col, i * 3);
  }
  return col;
}

function peindreCrins(g: THREE.BufferGeometry, id: string): Float32Array {
  const teintes = criniere(id).teintes.map((h) => new THREE.Color(h));
  const { ombre, t, nuance } = g.userData as Record<string, Uint8Array>;
  const col = new Float32Array(ombre.length * 3);
  const c = new THREE.Color();
  for (let i = 0; i < ombre.length; i++) {
    const x = (t[i] / 255) * (teintes.length - 1);
    const k = Math.min(Math.floor(x), teintes.length - 1);
    c.copy(teintes[k]).lerp(teintes[Math.min(k + 1, teintes.length - 1)], x - k);
    c.multiplyScalar((ombre[i] / 255) * (0.93 + (0.14 * nuance[i]) / 255)).toArray(col, i * 3);
  }
  return col;
}

let textureOeil: THREE.Texture | undefined;
function imageOeil() {
  if (textureOeil) return textureOeil;
  const T = 128, k = document.createElement('canvas');
  k.width = k.height = T;
  const x = k.getContext('2d')!;
  const rond = (cx: number, cy: number, r: number, f: string | CanvasGradient) => {
    x.fillStyle = f;
    x.beginPath();
    x.arc(cx * T, cy * T, r * T, 0, 7);
    x.fill();
  };
  x.fillStyle = '#241512';
  x.fillRect(0, 0, T, T);
  const iris = x.createLinearGradient(0, T * 0.3, 0, T * 0.95);
  iris.addColorStop(0, '#2c1812');
  iris.addColorStop(1, '#a5622f');
  rond(0.5, 0.53, 0.4, iris);
  rond(0.5, 0.49, 0.26, '#120a09');
  rond(0.39, 0.3, 0.125, '#ffffff');
  rond(0.64, 0.66, 0.06, 'rgba(255,255,255,.85)');
  textureOeil = new THREE.CanvasTexture(k);
  textureOeil.colorSpace = THREE.SRGBColorSpace;
  return textureOeil;
}

export interface Cheval {
  groupe: THREE.Group;
  os: Record<string, THREE.Bone>;
  paupieres: THREE.Object3D[];
  /** Les ailes, si le cheval en porte. */
  ailes: THREE.Object3D[];
  anatomie: Anatomie;
  /** Robe, crinière et marques. */
  habiller(a: Apparence): void;
  /** Accessoires et leur couleur. */
  equiper(a: Apparence): void;
  /** Ne montre que les `n` premières tresses, pendant que Ruby le coiffe. */
  tresser(n: number): void;
  /** Enlève ou remet ce qui couvre le dos, pour pouvoir le brosser. */
  montrerDos(visible: boolean): void;
  /** Couvre le côté visible de poussière. `quantite` de 0 à 1. */
  salir(quantite: number): void;
  /** Brosse autour d'un point (repère du cheval). Renvoie la poussière enlevée. */
  brosser(point: V3, rayon: number): number;
  /** Part de la poussière qui reste, de 0 (propre) à 1. */
  salete(): number;
  /** Premier point du corps touché par un rayon (repère du cheval), ou rien. */
  viser(origine: THREE.Vector3, direction: THREE.Vector3): { point: V3; normale: V3 } | null;
  /** Pendant la balade, seul le corps fait de l'ombre : la tablette a déjà beaucoup à dessiner. */
  ombreLegere(oui: boolean): void;
  liberer(): void;
}

export function construireCheval(apparence: Apparence, loin = false): Cheval {
  const { silhouette, taille = 1 } = apparence;
  const modele: Modele = loin ? `${silhouette}-loin` : silhouette, m = moules[modele];
  const a = { ...m.a, echelle: m.a.echelle * taille, hauteur: m.a.hauteur * taille };
  const os: Record<string, THREE.Bone> = {};
  const liste = a.os.map((o) => {
    const b = new THREE.Bone();
    b.name = o.nom;
    const parent = a.os.find((q) => q.nom === o.parent);
    b.position.set(...(parent ? ajouter(o.pivot, parent.pivot, -1) : o.pivot));
    if (o.parent) os[o.parent].add(b);
    os[o.nom] = b;
    return b;
  });
  const groupe = new THREE.Group();
  groupe.scale.setScalar(a.echelle);
  groupe.add(os.corps);
  groupe.updateMatrixWorld(true);
  // Les os sont mesurés dans le repère du groupe, avant toute animation
  const inverses = a.os.map((o) => new THREE.Matrix4().makeTranslation(-o.pivot[0], -o.pivot[1], -o.pivot[2]));
  const squelette = new THREE.Skeleton(liste, inverses);

  const mats: THREE.Material[] = [];
  const mat = (o: THREE.MeshStandardMaterialParameters, l?: number) => {
    const x = matiere(o, l);
    mats.push(x);
    return x;
  };
  const enveloppe = (g: THREE.BufferGeometry, materiau: THREE.Material) => {
    const geo = g.clone();
    const s = new THREE.SkinnedMesh(geo, materiau);
    s.bind(squelette, new THREE.Matrix4());
    s.castShadow = s.receiveShadow = true;
    s.frustumCulled = false;
    groupe.add(s);
    return s;
  };
  const corps = enveloppe(m.corps, mat({ vertexColors: true }));
  const crins = enveloppe(m.crins, mat({ vertexColors: true, roughness: 0.6 }, 0.2));

  // Détails fixés à la tête
  const tete = a.os.find((o) => o.nom === 'tete')!.pivot;
  const fixer = (o: THREE.Object3D, p: V3) => {
    o.position.set(...ajouter(p, tete, -1));
    os.tete.add(o);
  };
  const R = 0.068 * a.t;
  const peauPaupiere = mat({ color: '#fff' });
  const sombre = mat({ color: '#2a1a18', roughness: 0.5 }, 0);
  const blancOeil = mat({ map: imageOeil(), roughness: 0.12 }, 0);
  const gOeil = new THREE.SphereGeometry(R, 24, 18);
  const uv = gOeil.attributes.uv, po = gOeil.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, po.getX(i) / (2 * R) + 0.5, po.getY(i) / (2 * R) + 0.5);
  const gPaupiere = new THREE.SphereGeometry(R * 1.1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const paupieres: THREE.Object3D[] = [];
  const trait = mat({ color: '#6d4038', roughness: 0.9 }, 0);

  for (const s of [1, -1]) {
    const oeil = new THREE.Group();
    oeil.add(new THREE.Mesh(gOeil, blancOeil));
    const paupiere = new THREE.Group();
    paupiere.add(new THREE.Mesh(gPaupiere, peauPaupiere));
    for (const [u, l] of [[0.25, 0.8], [0.62, 1], [0.98, 0.9]]) {
      // Cils, du côté extérieur de l'œil
      const cil = new THREE.Mesh(new THREE.ConeGeometry(R * 0.1, R * 0.55 * l, 6), sombre);
      const dir = new THREE.Vector3(Math.sin(u) * s, 0.12, Math.cos(u)).normalize();
      cil.position.copy(dir).multiplyScalar(R * 1.1 + R * 0.2 * l);
      cil.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      paupiere.add(cil);
    }
    paupiere.rotation.set(0, 0, -0.2 * s, 'ZXY');
    oeil.add(paupiere);
    paupieres.push(paupiere);
    fixer(oeil, [a.oeil[0] * s, a.oeil[1], a.oeil[2]]);
    oeil.rotation.set(-0.06, 0.74 * s, 0, 'YXZ');

    const narine = new THREE.Mesh(new THREE.SphereGeometry(0.02 * a.t, 12, 10), trait);
    narine.scale.set(0.75, 1.15, 0.55);
    fixer(narine, poser(a.champ, ajouter(a.museau, [0.055 * s, 0.025, 0.14], a.t), -0.004));
    narine.rotation.y = 0.5 * s;

    const bouche = new THREE.CatmullRomCurve3(
      ([[0, -0.078, 0.15], [0.045, -0.072, 0.13], [0.095, -0.052, 0.07], [0.115, -0.018, 0.015]] as V3[]).map((p) =>
        new THREE.Vector3(...ajouter(poser(a.champ, ajouter(a.museau, [p[0] * s, p[1], p[2]], a.t), 0), tete, -1)),
      ),
    );
    os.tete.add(new THREE.Mesh(new THREE.TubeGeometry(bouche, 18, 0.0062 * a.t, 6), trait));
  }

  // Poussière : une valeur par sommet, mélangée à la couleur de la robe
  const positions = m.corps.attributes.position.array;
  const N = positions.length / 3;
  const poussiere = new Float32Array(N);
  let propre: Float32Array, terre = new THREE.Color(), depart = 0;
  const peindrePoussiere = () => {
    const c = corps.geometry.attributes.color as THREE.BufferAttribute, t = c.array;
    const ombre = m.corps.userData.ombre as Uint8Array;
    for (let i = 0; i < N; i++) {
      const d = poussiere[i] * 0.85, o = ombre[i] / 255;
      t[i * 3] = propre[i * 3] * (1 - d) + terre.r * o * d;
      t[i * 3 + 1] = propre[i * 3 + 1] * (1 - d) + terre.g * o * d;
      t[i * 3 + 2] = propre[i * 3 + 2] * (1 - d) + terre.b * o * d;
    }
    c.needsUpdate = true;
  };
  const total = () => poussiere.reduce((s, x) => s + x, 0);
  const salir = (quantite: number) => {
    const Y = a.yCorps, taches: [V3, number][] = [
      [[0.28, Y + 0.12, 0.32], 0.17], [[0.31, Y - 0.05, 0.02], 0.2], [[0.27, Y + 0.14, -0.3], 0.19], [[0.17, Y + 0.3, -0.06], 0.13],
      [[0.27, Y - 0.12, -0.38], 0.14], [ajouter(a.os.find((o) => o.nom === 'cou1')!.pivot, [0.18, 0.14, 0.04]), 0.13], [[0.16, Y - 0.12, 0.52], 0.13],
      [[0.2, 0.42 * a.jambe + 0.1, 0.4], 0.12], [[0.2, 0.3 * a.jambe + 0.1, -0.44], 0.13],
    ];
    // Quelques éclaboussures autour des grandes taches
    for (let i = 0; i < 16; i++) {
      const [q, rayon] = taches[i % 9], angle = i * 2.4;
      taches.push([ajouter(q, [0, Math.cos(angle) * rayon * 1.25, Math.sin(angle) * rayon * 1.25]), 0.035 + 0.02 * ((i * 0.618) % 1)]);
    }
    for (let i = 0; i < N; i++) {
      const p = lire(positions, i);
      const bord = ondule(p) * 0.03 + Math.sin(p[1] * 41 + p[2] * 29) * Math.sin(p[2] * 47 - p[0] * 23) * 0.034;
      let d = 0;
      for (const [q, rayon] of taches) d = Math.max(d, lisse(rayon, rayon * 0.6, ecart(p, q) + bord * Math.min(1, rayon / 0.13)));
      poussiere[i] = d * quantite;
    }
    depart = total();
    peindrePoussiere();
  };
  const brosser = (q: V3, rayon: number) => {
    let enleve = 0;
    for (let i = 0; i < N; i++) {
      if (!poussiere[i]) continue;
      const force = lisse(rayon, rayon * 0.5, ecart(lire(positions, i), q)) * 0.55;
      if (!force) continue;
      const reste = poussiere[i] * (1 - force);
      enleve += poussiere[i] - reste;
      poussiere[i] = reste < 0.04 ? 0 : reste;
    }
    if (enleve) peindrePoussiere();
    return enleve;
  };
  const inverse = new THREE.Matrix4(), o = new THREE.Vector3(), dir = new THREE.Vector3();
  const viser = (origine: THREE.Vector3, direction: THREE.Vector3) => {
    inverse.copy(groupe.matrixWorld).invert();
    o.copy(origine).applyMatrix4(inverse);
    dir.copy(direction).transformDirection(inverse);
    // On avance le long du rayon, chaque fois de la distance qui nous sépare du corps
    for (let k = 0, loin = 0; k < 70 && loin < 14; k++) {
      const p: V3 = [o.x + dir.x * loin, o.y + dir.y * loin, o.z + dir.z * loin];
      const d = a.champ(...p);
      if (d < 0.006) return { point: p, normale: gradient(a.champ, ...p) };
      loin += d * 0.95;
    }
    return null;
  };

  // Marques de la tête et accessoires : des formes qui suivent les mêmes os que la peau
  const suivre = (g: THREE.BufferGeometry, materiau: THREE.Material, ombre = true) => {
    const s = new THREE.SkinnedMesh(g, materiau);
    s.bind(squelette, new THREE.Matrix4());
    s.castShadow = ombre;
    s.receiveShadow = true;
    s.frustumCulled = false;
    groupe.add(s);
    return s;
  };
  const couleurMarque = mat({ roughness: 0.8 });
  const marques = (['etoile', 'liste'] as const).map((id) => ({ id, m: suivre(formeMarque(id, a), couleurMarque, false) }));

  let tenue: { m: THREE.Mesh; dos: boolean; crins?: THREE.BufferGeometry; tresse?: boolean }[] = [], dosVisible = true;
  const habiller = (apparence: Apparence) => {
    const r = robe(apparence.robe);
    propre = peindreCorps(a, r, apparence.marques.includes('balzanes'), m.corps);
    // Terre foncée sur les chevaux clairs, poussière claire sur les chevaux foncés
    terre = new THREE.Color(new THREE.Color(r.corps).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace).l > 0.42 ? '#6b4f39' : '#c4ae90');
    corps.geometry.setAttribute('color', new THREE.BufferAttribute(propre.slice(), 3));
    if (depart) peindrePoussiere();
    crins.geometry.setAttribute('color', new THREE.BufferAttribute(peindreCrins(m.crins, apparence.criniere), 3));
    for (const x of tenue) if (x.crins) x.m.geometry.setAttribute('color', new THREE.BufferAttribute(peindreCrins(x.crins, apparence.criniere), 3));
    peauPaupiere.color.set(r.motif === 'pie' ? r.tache! : r.corps).multiplyScalar(0.92);
    // Sur un cheval déjà blanc, la marque est foncée : sinon, on ne la verrait pas
    couleurMarque.color.set(r.motif === 'pie' ? r.tache! : r.id === 'gris' ? '#98959f' : '#fffaf2');
    for (const x of marques) x.m.visible = apparence.marques.includes(x.id);
  };

  const ailes: THREE.Object3D[] = [];
  const equiper = (apparence: Apparence) => {
    tenue.forEach((x) => (jeter(x.m), x.tresse && x.m.geometry.dispose()));
    ailes.splice(0).forEach((x) => x.removeFromParent());
    tenue = apparence.accessoires.flatMap((id) => {
      const dos = ['dos', 'ailes'].includes(accessoire(id)?.place ?? '');
      if (id === 'ailes')
        return formesAiles(a).map(({ forme, epaule, cote }) => {
          const pivot = new THREE.Group(), x = new THREE.Mesh(forme, etoffe('couleurs', ''));
          x.castShadow = true;
          pivot.position.set(...ajouter(epaule, a.os[0].pivot, -1));
          pivot.userData.cote = cote;
          pivot.add(x);
          os.corps.add(pivot);
          ailes.push(pivot);
          return { m: x, dos };
        });
      if (id === 'tresses')
        return formes(id, a).map(({ forme, etoffe: e }) => {
          // Mêmes sommets, mais une couleur et un nombre de tresses propres à ce cheval
          const g = new THREE.BufferGeometry().copy(forme);
          if (e === 'crins') g.setAttribute('color', new THREE.BufferAttribute(peindreCrins(forme, apparence.criniere), 3));
          return { m: suivre(g, etoffe(e, apparence.teinte), false) as THREE.Mesh, dos, crins: e === 'crins' ? forme : undefined, tresse: true };
        });
      return formes(id as Exclude<IdAccessoire, 'ailes'>, a).map((x) => ({ m: suivre(x.forme, etoffe(x.etoffe, apparence.teinte)) as THREE.Mesh, dos }));
    });
    montrerDos(dosVisible);
  };
  const tresser = (n: number) => {
    for (const { m: { geometry: g }, tresse } of tenue) if (tresse) g.setDrawRange(0, Math.round((n / TRESSES) * (g.index ?? g.attributes.position).count));
  };
  const ombreLegere = (oui: boolean) => groupe.traverse((o) => {
    if (o === corps || !(o as THREE.Mesh).isMesh) return;
    if (oui) o.userData.ombre ??= o.castShadow;
    o.castShadow = !oui && (o.userData.ombre ?? o.castShadow);
    if (!oui) delete o.userData.ombre;
  });
  const montrerDos = (v: boolean) => {
    dosVisible = v;
    for (const x of tenue) if (x.dos) x.m.visible = v;
  };
  habiller(apparence);
  equiper(apparence);

  return {
    groupe, os, paupieres, ailes, anatomie: a, habiller, equiper, tresser, montrerDos, ombreLegere, salir, brosser, viser,
    salete: () => (depart ? total() / depart : 0),
    liberer() {
      tenue.forEach((x) => jeter(x.m));
      groupe.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      mats.forEach((x) => x.dispose());
      squelette.dispose();
    },
  };
}
