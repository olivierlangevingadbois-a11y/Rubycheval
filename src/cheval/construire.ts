// Assemble le cheval 3D : maillage, squelette, couleurs, yeux et petits détails.

import * as THREE from 'three';
import { criniere, robe, type Apparence, type Robe, type Silhouette } from '../data/robes';
import { anatomie, type Anatomie } from './anatomie';
import { ajouter, distance, fondre, mailler, poser, type Champ, type Maillage, type Piece, type V3 } from './forme';

interface Moule {
  a: Anatomie;
  corps: THREE.BufferGeometry;
  crins: THREE.BufferGeometry;
  /** Position de chaque sommet des crins le long de la mèche (pour les dégradés). */
  tCrins: Float32Array;
  nuanceCrins: Float32Array;
}

const moules = new Map<Silhouette, Moule>();

/** Les formes ne sont calculées qu'une fois par silhouette, puis partagées. */
export function moule(s: Silhouette): Moule {
  let m = moules.get(s);
  if (m) return m;
  const a = anatomie(s);
  const crins = fondre(a.crins);
  const tout: Champ = (x, y, z) => Math.min(a.champ(x, y, z), crins(x, y, z));
  const H = a.crane[1] + 0.42;
  const corpsM = mailler(a.champ, [-0.42, -0.06, -0.78], [0.42, H, 1.35], 0.023);
  const crinsM = mailler(crins, [-0.4, 0.1, -1.1], [0.4, H, 1.2], 0.018);
  const noms = a.os.map((o) => o.nom);

  // Les crins du cou suivent exactement la peau : mêmes poids que le corps.
  const peau = a.corps.filter((p) => !p.creuse);
  const queue = a.crins.filter((p) => p.os.startsWith('queue'));
  const tCrins = new Float32Array(crinsM.positions.length / 3);
  const nuance = new Float32Array(tCrins.length);
  for (let i = 0; i < tCrins.length; i++) {
    const p = lire(crinsM.positions, i);
    let dMin = 1e3;
    a.crins.forEach((q, n) => {
      const d = distance(q, ...p);
      if (d < dMin) {
        dMin = d;
        tCrins[i] = q.t;
        nuance[i] = 0.93 + 0.14 * ((n * 0.618) % 1);
      }
    });
  }
  m = {
    a,
    corps: geometrie(corpsM, tout, (p) => poids(peau, noms, p)),
    crins: geometrie(crinsM, tout, (p) => poids(p[2] < -0.5 ? queue : peau, noms, p)),
    tCrins,
    nuanceCrins: nuance,
  };
  moules.set(s, m);
  return m;
}

const lire = (t: ArrayLike<number>, i: number): V3 => [t[i * 3], t[i * 3 + 1], t[i * 3 + 2]];

/** De quels os dépend un point, et dans quelle proportion (4 os au plus). */
export function poids(pieces: Piece[], noms: string[], p: V3): [number, number][] {
  const d = pieces.map((q) => distance(q, ...p));
  const min = Math.min(...d);
  const somme = new Map<number, number>();
  pieces.forEach((q, i) => {
    const w = Math.exp(-(d[i] - min) / 0.03) - 0.05; // les pièces éloignées ne comptent pas
    if (w <= 0) return;
    const o = noms.indexOf(q.os);
    somme.set(o, Math.max(somme.get(o) ?? 0, w));
  });
  const tri = [...somme].sort((x, y) => y[1] - x[1]).slice(0, 4);
  const total = tri.reduce((s, x) => s + x[1], 0);
  return tri.map(([o, w]) => [o, w / total]);
}

function geometrie(m: Maillage, tout: Champ, attache: (p: V3) => [number, number][]): THREE.BufferGeometry {
  const n = m.positions.length / 3;
  const os = new Uint16Array(n * 4);
  const w = new Float32Array(n * 4);
  const ombre = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = lire(m.positions, i);
    const nor = lire(m.normales, i);
    attache(p).forEach(([o, poids], k) => {
      os[i * 4 + k] = o;
      w[i * 4 + k] = poids;
    });
    // Ombre douce dans les creux, calculée une fois pour toutes
    let occ = 0;
    for (let k = 1; k <= 4; k++) {
      const h = 0.035 * k;
      occ += Math.max(0, h - tout(...ajouter(p, nor, h))) / 2 ** k / h;
    }
    ombre[i] = 1 - 0.55 * Math.min(1, occ);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.normales, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(os, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
  g.setIndex(new THREE.BufferAttribute(m.indices, 1));
  g.userData.ombre = ombre;
  return g;
}

/** Matériau doux, avec un léger lisere clair sur les bords (effet velours). */
export function matiere(options: THREE.MeshStandardMaterialParameters, lisere = 0.28) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0, ...options });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float bord = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
       outgoingLight += bord * ${lisere.toFixed(2)} * (diffuseColor.rgb * 0.6 + vec3(0.32, 0.34, 0.4));
       #include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => 'velours' + lisere;
  return m;
}

const lisse = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const ecart = (p: V3, q: V3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

/** Petit bruit régulier, pour que les bords des taches ne soient pas trop parfaits. */
const ondule = (p: V3) => Math.sin(p[0] * 17 + p[1] * 11) * 0.5 + Math.sin(p[2] * 15 - p[1] * 13 + 1.7) * 0.5;

function peindreCorps(a: Anatomie, r: Robe, g: THREE.BufferGeometry): Float32Array {
  const C = (h: string) => new THREE.Color(h);
  const base = C(r.corps), pattes = C(r.pattes), museau = C(r.museau), ventre = C(r.ventre);
  const tache = C(r.tache ?? r.corps), rose = C('#f2a59b'), sabot = C(r.motif === 'pie' ? '#c8a68c' : '#54443f');
  const joue = C('#ff8d86');
  const rougeur = 0.12 + 0.36 * base.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace).l;
  const pos = g.attributes.position.array, nor = g.attributes.normal.array;
  const ombre = g.userData.ombre as Float32Array;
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
    c.lerp(museau, lisse(0.2 * t, 0.1 * t, ecart(p, boutNez)));
    c.lerp(joue, rougeur * lisse(0.075 * t, 0.015 * t, ecart([Math.abs(p[0]), p[1], p[2]], pointJoue)));
    for (const q of creux) c.lerp(rose, lisse(0.016, 0.002, distance(q, ...p)) * 0.9);
    c.lerp(sabot, lisse(0.118, 0.1, p[1]));
    c.multiplyScalar(ombre[i]);
    c.toArray(col, i * 3);
  }
  return col;
}

function peindreCrins(m: Moule, id: string): Float32Array {
  const teintes = criniere(id).teintes.map((h) => new THREE.Color(h));
  const ombre = m.crins.userData.ombre as Float32Array;
  const col = new Float32Array(ombre.length * 3);
  const c = new THREE.Color();
  for (let i = 0; i < ombre.length; i++) {
    const x = m.tCrins[i] * (teintes.length - 1);
    const k = Math.min(Math.floor(x), teintes.length - 1);
    c.copy(teintes[k]).lerp(teintes[Math.min(k + 1, teintes.length - 1)], x - k);
    c.multiplyScalar(ombre[i] * m.nuanceCrins[i]).toArray(col, i * 3);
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
  anatomie: Anatomie;
  habiller(robeId: string, criniereId: string): void;
  liberer(): void;
}

export function construireCheval(apparence: Apparence): Cheval {
  const m = moule(apparence.silhouette);
  const { a } = m;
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

  const habiller = (robeId: string, criniereId: string) => {
    const r = robe(robeId);
    corps.geometry.setAttribute('color', new THREE.BufferAttribute(peindreCorps(a, r, m.corps), 3));
    crins.geometry.setAttribute('color', new THREE.BufferAttribute(peindreCrins(m, criniereId), 3));
    peauPaupiere.color.set(r.motif === 'pie' ? r.tache! : r.corps).multiplyScalar(0.92);
  };
  habiller(apparence.robe, apparence.criniere);

  return {
    groupe, os, paupieres, anatomie: a, habiller,
    liberer() {
      groupe.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      mats.forEach((x) => x.dispose());
      squelette.dispose();
    },
  };
}
