// L'allure de chaque lieu de balade : couleurs, lumière, arbres, plantes et objets.
// Le terrain (plans.ts) dit où vont les choses ; ici, on dit à quoi elles ressemblent.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { IdLieu } from '../data/lieux';
import { arbre, colorer, formeTouffe, uni, type des } from '../monde/pre';
import type { Terrain } from './relief';

type Hasard = ReturnType<typeof des>;
type Geo = THREE.BufferGeometry;
type Deux = [string, string];
export interface Maison { murs: Deux; cotes: Deux; toit: Deux; porte: string; lisere: string }
export interface Paysage {
  /** Haut et bas du ciel. */
  ciel: Deux;
  brume: [string, number, number];
  lumiere?: { ciel?: string; sol?: string; force?: number; soleil?: string; forceSoleil?: number };
  sol(q: THREE.Vector3, c: THREE.Color, t: Terrain): THREE.Color;
  /** Bord et milieu du chemin, puis des rives du ruisseau. */
  chemin: Deux;
  rive: Deux;
  ombre: [number, number, number];
  eau: string;
  maison: Maison;
  bois: Deux;
  mousse: Deux;
  rocher: Deux;
  barres: string[];
  cloture: Deux | null;
  arbres(r: Hasard): Record<string, Geo[]>;
  lointains(r: Hasard): Geo[];
  /** Petites plantes autour du cheval. `fleur` est blanche et prend les teintes ; `pousse` dit où elles vont. */
  brin: Geo;
  fleur: Geo;
  tige: Geo | null;
  teintes: string[];
  pousse?(x: number, z: number, fleur: boolean, t: Terrain): boolean;
  /** Plus c'est haut, plus les fleurs sont rares. */
  rare: number;
  objets: Record<string, () => Geo>;
  /** Ce qu'on voit très loin, accroché au ciel. */
  horizon?(r: Hasard): Geo;
  /** Neige ou feuilles qui tombent. */
  chute?: { n: number; teintes: string[]; taille: number; vitesse: number; vent: number; feuille?: boolean };
  roseaux: boolean;
  /** Ce que soulèvent les sabots, si ce n'est pas de la terre. */
  poussiere?: string[];
}

const nu = (g: Geo) => {
  const h = g.index ? g.toNonIndexed() : g;
  h.deleteAttribute('uv');
  return h;
};
export const fondre = (l: Geo[]) => mergeGeometries(l.map(nu));
const V = (x: number, y: number) => new THREE.Vector2(x, y);
export const boule = (r: number, x: number, y: number, z: number, bas: string, haut = bas, n = 12) => uni(new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)).translate(x, y, z), bas, haut);
export const tube = (r1: number, r2: number, h: number, x: number, y: number, z: number, bas: string, haut = bas, n = 12) => uni(new THREE.CylinderGeometry(r1, r2, h, n).translate(x, y, z), bas, haut);
/** Colorie chaque facette à part. */
export const facettes = (g: Geo, teinte: (i: number) => string) => {
  const h = nu(g), c = new THREE.Color(), col: number[] = [];
  for (let i = 0; i < h.attributes.position.count; i++) col.push(...c.set(teinte(Math.floor(i / 3))).toArray());
  h.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return h;
};
/** La même forme vue de l'intérieur. */
const envers = (g: Geo) => {
  const h = nu(g.clone()), p = h.attributes.position, c = h.attributes.color, n = h.attributes.normal;
  for (const a of [p, c, n]) for (let i = 0; a && i < a.count; i += 3) {
    const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)];
    a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1));
    a.setXYZ(i + 1, x, y, z);
  }
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return h;
};

// --- Les arbres -------------------------------------------------------------------
export function sapin(r: Hasard, n: number, neige = false) {
  const l = [tube(0.12, 0.17, 0.8, 0, 0.4, 0, '#7a4f35', '#94654a', 7)], teinte = r() < 0.5 ? ['#2f7d55', '#6cba79'] : ['#3a8a4c', '#83c46e'];
  for (const [y, w, h] of [[0.65, 1.0, 1.25], [1.35, 0.8, 1.1], [2.0, 0.56, 1.05]]) {
    const profil = [[0.02, 0], [w * 0.92, 0.02], [w, 0.12], [w * 0.55, h * 0.5], [0.05, h * 0.97], [0.001, h]].map(([x, z]) => V(x, z));
    l.push(uni(new THREE.LatheGeometry(profil, n).translate(0, y, 0), teinte[0], neige ? '#5fa37f' : teinte[1]));
    // Un manteau de neige sur chaque étage
    if (neige) l.push(uni(new THREE.LatheGeometry([[w * 0.86, 0.3], [w * 0.8, 0.36], [w * 0.52, h * 0.58], [0.05, h * 1.02], [0.001, h * 1.05]].map(([x, z]) => V(x, z)), n).translate(0, y, 0), '#dfebf7', '#ffffff'));
  }
  return fondre(l);
}
/** Les pommes sont accrochées sur le feuillage, bien réparties. */
function pommier(r: Hasard) {
  const feuillage = arbre(r), l = [feuillage], p = feuillage.attributes.position, choisies: THREE.Vector3[] = [];
  const points = Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i)).filter((v) => v.y > 1.25 && v.y < 2.7);
  for (const v of points.sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z)))
    if (choisies.length < 18 && choisies.every((c) => c.distanceTo(v) > 0.55)) choisies.push(v);
  for (const v of choisies) l.push(uni(new THREE.SphereGeometry(0.11, 7, 5).translate(v.x, v.y - 0.03, v.z), '#c92f33', '#f0504a'));
  return fondre(l);
}
function palmier(r: Hasard, n = 10) {
  const l: Geo[] = [], penche = r(0.35, 0.75), h = r(2.9, 3.5), bout = new THREE.Vector3();
  for (let i = 0; i < 6; i++) {
    const u = i / 6, x = penche * u * u, rr = 0.2 - 0.09 * u;
    l.push(tube(rr * 0.86, rr * 1.12, h / 6 + 0.03, x + 0.05 * u, h * (u + 1 / 12), 0, i % 2 ? '#a5774c' : '#94683f', '#c4935f', 8));
  }
  bout.set(penche, h, 0);
  for (let k = 0; k < 9; k++) {
    // Une feuille : un galet très plat, qui retombe au bout
    const g = new THREE.SphereGeometry(1, n, 5).scale(0.92, 0.07, 0.25).translate(0.86, 0, 0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setXYZ(i, x, p.getY(i) + 0.42 * x - 0.44 * x * x - Math.abs(p.getZ(i)) * 0.5, p.getZ(i));
    }
    g.computeVertexNormals();
    l.push(uni(g.rotateZ(k % 2 ? 0.12 : -0.08).rotateY(k * 0.698 + r(-0.15, 0.15)).translate(bout.x, bout.y, bout.z), '#2f8f55', k % 2 ? '#84cc68' : '#6abb5e'));
  }
  for (let k = 0; k < 3; k++) l.push(boule(0.12, bout.x + Math.cos(k * 2.1) * 0.17, bout.y - 0.12, Math.sin(k * 2.1) * 0.17, '#6b4630', '#8f6242', 8));
  return fondre(l);
}
const loinFeuillu = (bas: string, haut: string) => fondre([tube(0.15, 0.2, 1.4, 0, 0.7, 0, '#7a4f35', '#94654a', 5),
  ...[[0, 2.2, 0, 1.05], [0.7, 1.7, 0.2, 0.7], [-0.65, 1.75, -0.2, 0.75]].map(([x, y, z, t]) => uni(new THREE.IcosahedronGeometry(t, 1).translate(x, y, z), bas, haut))]);
export const AUTOMNE: Deux[] = [['#c9622e', '#f7ad52'], ['#d98a2b', '#ffd873'], ['#6a9a45', '#c0d870'], ['#b8463a', '#f28a5c']];

// --- Les petites plantes ------------------------------------------------------------
/** Fleur simplifiée : on en voit des centaines à la fois. */
export function formeFleurLegere(hauteur = 0.2) {
  const l: Geo[] = [], blanc = new THREE.Color('#ffffff'), jaune = new THREE.Color('#ffd24d');
  const tige = uni(new THREE.CylinderGeometry(0.008, 0.01, hauteur, 3, 1, true).translate(0, hauteur / 2, 0), '#62a946');
  for (let i = 0; i < 5; i++) l.push(colorer(new THREE.OctahedronGeometry(0.046).scale(1, 0.4, 0.72).translate(0.046, 0, 0).rotateZ(0.3).rotateY((i / 5) * Math.PI * 2).translate(0, hauteur + 0.005, 0), () => blanc));
  l.push(colorer(new THREE.OctahedronGeometry(0.036).scale(1, 0.7, 1).translate(0, hauteur + 0.02, 0), () => jaune));
  return { fleur: mergeGeometries(l), tige };
}
const champignonnet = () => ({
  fleur: fondre([uni(new THREE.SphereGeometry(0.085, 8, 4, 0, 7, 0, Math.PI / 2).scale(1, 0.85, 1).translate(0, 0.1, 0), '#d8d8d8', '#ffffff'), uni(new THREE.CircleGeometry(0.085, 8).rotateX(Math.PI / 2).translate(0, 0.1, 0), '#d8c8b8')]),
  tige: uni(new THREE.CylinderGeometry(0.026, 0.034, 0.12, 6, 1, true).translate(0, 0.05, 0), '#fff3e0'),
});
const etoileDeMer = () => fondre([0, 1, 2, 3, 4].map((k) => uni(new THREE.SphereGeometry(0.06, 6, 4).scale(1.35, 0.42, 0.62).translate(0.062, 0.02, 0).rotateY(k * 1.2566), '#e6e6e6', '#ffffff')));
const brins = (bas: string, haut: string) => uni(formeTouffe(), bas, haut);

// --- Les objets ---------------------------------------------------------------------
export const OBJETS: Record<string, () => Geo> = {
  /** Champignon géant de conte de fées. */
  champignon() {
    const pied = new THREE.LatheGeometry([[0.3, 0], [0.24, 0.3], [0.2, 0.7], [0.24, 0.95]].map(([x, y]) => V(x, y)), 14);
    const chapeau = new THREE.LatheGeometry([[0.001, 1.52], [0.3, 1.47], [0.58, 1.31], [0.76, 1.08], [0.8, 0.93], [0.74, 0.86]].reverse().map(([x, y]) => V(x, y)), 22);
    const l = [uni(pied, '#f2dfc4', '#fff8ec'), uni(chapeau, '#cf3436', '#f4625a'), uni(new THREE.CircleGeometry(0.76, 22).rotateX(Math.PI / 2).translate(0, 0.88, 0), '#f2d9b8')];
    for (const [a, h, t] of [[0.2, 0.9, 0.13], [1.5, 0.75, 0.1], [2.5, 0.95, 0.12], [3.7, 0.7, 0.12], [4.7, 0.95, 0.1], [5.6, 0.72, 0.11], [0.9, 0.3, 0.1], [3.1, 0.25, 0.12]])
      l.push(uni(new THREE.SphereGeometry(t, 10, 7).scale(1, 0.5, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * h, 1 - h * 0.55, Math.sin(a) * h).normalize())).translate(Math.cos(a) * h * 0.8, 1.5 - 0.62 * h * h, Math.sin(a) * h * 0.8), '#fff8ea'));
    return fondre(l);
  },
  /** Souche où dort le hibou. */
  souche() {
    const l = [tube(0.4, 0.5, 0.6, 0, 0.3, 0, '#7a5238', '#a17450', 14), tube(0.36, 0.36, 0.03, 0, 0.605, 0, '#ecc996'), tube(0.22, 0.22, 0.03, 0, 0.615, 0, '#d9a96e'), tube(0.1, 0.1, 0.03, 0, 0.625, 0, '#ecc996')];
    for (let k = 0; k < 5; k++) l.push(uni(new THREE.SphereGeometry(0.17, 8, 6).scale(1.6, 0.7, 0.8).translate(0.5, 0.06, 0).rotateY(k * 1.25 + 0.3), '#7a5238', '#96694a'));
    l.push(uni(new THREE.SphereGeometry(0.2, 10, 6).scale(1.5, 0.4, 1).translate(-0.3, 0.5, 0.33), '#7fae4c', '#b5d873'));
    return fondre(l);
  },
  parasol() {
    const l: Geo[] = [], toit = facettes(new THREE.ConeGeometry(1.35, 0.62, 10, 1, true), (i) => (Math.floor(i / 2) % 2 ? '#fffaf0' : '#f2668b'));
    const parasol = [tube(0.04, 0.04, 2.3, 0, 1.15, 0, '#fffaf0', '#fffaf0', 8), toit.translate(0, 2.25, 0), envers(toit), boule(0.08, 0, 2.58, 0, '#ffc93d')];
    l.push(...parasol.map((g) => nu(g).rotateZ(-0.16)));
    for (let k = 0; k < 7; k++) l.push(uni(new THREE.BoxGeometry(0.85, 0.05, 0.25).translate(0.75, 0.05, -0.75 + k * 0.25), k % 2 ? '#fffaf0' : '#56b8f5'));
    l.push(facettes(new THREE.SphereGeometry(0.27, 12, 8), (i) => ['#ff7b5a', '#fffaf0', '#ffd34d', '#fffaf0', '#56b8f5', '#fffaf0'][Math.floor(((i % 24) / 24) * 6)]).translate(-0.5, 0.26, 0.75));
    return fondre(l);
  },
  /** Château de sable, avec ses drapeaux. */
  chateau() {
    const l: Geo[] = [], bas = '#dcb873', haut = '#f6dda0';
    for (const [x, z, h] of [[-0.62, -0.5, 0.85], [0.62, -0.5, 0.85], [-0.62, 0.5, 0.7], [0.62, 0.5, 0.7], [0, -0.05, 1.3]]) {
      l.push(tube(0.2, 0.26, h, x, h / 2, z, bas, haut, 12), uni(new THREE.ConeGeometry(0.27, 0.36, 12).translate(x, h + 0.17, z), haut, '#ffedbd'), tube(0.012, 0.012, 0.32, x, h + 0.45, z, '#8a5c3e', '#8a5c3e', 5));
      l.push(uni(new THREE.BoxGeometry(0.2, 0.13, 0.02).translate(x + 0.1, h + 0.54, z), ['#f2668b', '#56b8f5', '#ffc93d'][l.length % 3]));
    }
    for (const [w, d, x, z] of [[1.1, 0.18, 0, -0.5], [1.1, 0.18, 0, 0.5], [0.18, 0.9, -0.62, 0], [0.18, 0.9, 0.62, 0]]) l.push(uni(new THREE.BoxGeometry(w, 0.42, d).translate(x, 0.21, z), bas, haut));
    for (const x of [-0.36, -0.12, 0.12, 0.36]) l.push(uni(new THREE.BoxGeometry(0.13, 0.12, 0.2).translate(x, 0.47, 0.5), haut));
    l.push(uni(new THREE.CircleGeometry(0.15, 14).translate(0, 0.16, 0.6), '#9c7540'), uni(new THREE.SphereGeometry(1, 20, 6).scale(1.12, 0.09, 1.02), bas, haut));
    // Le seau et la pelle
    l.push(tube(0.17, 0.12, 0.26, 0.98, 0.13, 0.78, '#e2453f', '#ff6a5a', 12), uni(new THREE.TorusGeometry(0.15, 0.015, 5, 14, Math.PI).translate(0.98, 0.26, 0.78), '#fffaf0'));
    return fondre(l);
  },
  barque() {
    const coque = (k: number, a: string, b: string) => facettes(new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.72 * k, 0.55 * k, 1.75 * k), (i) => (i < 72 ? a : b));
    const l = [coque(1, '#fffaf0', '#e2574c'), envers(coque(0.93, '#a9764f', '#8a5c3e'))];
    l.push(uni(new THREE.TorusGeometry(1, 0.045, 6, 26).rotateX(Math.PI / 2).scale(0.7, 1, 1.71), '#8a5c3e', '#b98a5c'));
    for (const z of [-0.6, 0.5]) l.push(uni(new THREE.BoxGeometry(1.2, 0.05, 0.3).translate(0, -0.12, z), '#c4935f'));
    for (const s of [-1, 1]) l.push(uni(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 6).rotateX(1.35).translate(0.28 * s, 0.08, 0.1), '#e8c594'));
    return fondre(l).rotateZ(0.13).translate(0, 0.46, 0);
  },
  /** Le grand sapin décoré, avec son étoile. */
  sapinNoel() {
    const g = sapin(() => 0.2, 18, true).scale(1.7, 1.75, 1.7), l = [g], teintes = ['#e8413c', '#ffc93d', '#56b8f5', '#f2668b', '#a57be0'];
    for (let i = 0; i < 34; i++) {
      // Les boules pendent au bord de chaque étage
      const etage = i < 15 ? 0 : i < 26 ? 1 : 2, n = [15, 11, 8][etage], a = (i * Math.PI * 2) / n, d = [1.0, 0.8, 0.56][etage] * 1.68, y = [0.75, 1.45, 2.1][etage] * 1.75;
      l.push(boule(0.13, Math.cos(a) * d, y - 0.02, Math.sin(a) * d, teintes[i % 5], teintes[i % 5], 10));
    }
    const e = new THREE.Shape(Array.from({ length: 10 }, (_, k) => V(Math.sin((k * Math.PI) / 5), Math.cos((k * Math.PI) / 5)).multiplyScalar(k % 2 ? 0.19 : 0.42)));
    l.push(uni(new THREE.ExtrudeGeometry(e, { depth: 0.1, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }).translate(0, 5.5, -0.05), '#ffb52e', '#ffe27a'));
    for (const [x, z, t, c, r] of [[1.2, 0.75, 0.42, '#e2574c', '#ffd34d'], [0.75, 1.25, 0.34, '#56b8f5', '#ffffff'], [1.35, 0.2, 0.3, '#7fcf74', '#f2668b']] as const)
      l.push(uni(new THREE.BoxGeometry(t, t, t).translate(x, t / 2, z), c), uni(new THREE.BoxGeometry(t * 1.03, t * 1.03, t * 0.2).translate(x, t / 2, z), r), uni(new THREE.BoxGeometry(t * 0.2, t * 1.03, t * 1.03).translate(x, t / 2, z), r));
    return fondre(l);
  },
  igloo() {
    const brique = (i: number) => ['#ffffff', '#e3eefa', '#f3f8fe', '#d7e6f6'][(Math.floor(i / 2) * 7 + Math.floor(i / 36) * 3) % 4];
    const l = [facettes(new THREE.SphereGeometry(1.75, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2), brique)];
    const tunnel = facettes(new THREE.CylinderGeometry(0.72, 0.72, 0.9, 14, 3, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), brique).translate(0, 0, 1.95);
    l.push(tunnel, uni(new THREE.TorusGeometry(0.7, 0.09, 6, 16, Math.PI).translate(0, 0, 2.4), '#ffffff'), uni(new THREE.CircleGeometry(0.7, 18, 0, Math.PI).translate(0, 0, 2.3), '#35507a', '#5f84b8'));
    return fondre(l);
  },
};

// --- L'horizon --------------------------------------------------------------------
function montagnes(r: Hasard) {
  const l: Geo[] = [];
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2 + r(-0.12, 0.12), h = r(11, 21), w = h * r(0.75, 1), c = new THREE.Color(), roche = new THREE.Color(i % 2 ? '#8fa9d2' : '#a3b9dd'), neige = new THREE.Color('#ffffff');
    const g = nu(new THREE.ConeGeometry(w, h, 9, 6)), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k), b = 1 + 0.16 * Math.sin(p.getX(k) * 1.7 + i * 3) * Math.cos(p.getZ(k) * 1.3) * +(y < h * 0.45);
      p.setXYZ(k, p.getX(k) * b, y, p.getZ(k) * b);
    }
    g.computeVertexNormals();
    colorer(g, (q) => c.copy(roche).lerp(neige, THREE.MathUtils.smoothstep(q.y / h + 0.07 * Math.sin(q.x * 2.1 + q.z * 1.4), -0.02, 0.1)));
    l.push(g.translate(Math.cos(a) * 52, h / 2 - 2.5, Math.sin(a) * 52));
  }
  return mergeGeometries(l);
}
/** Voiliers et petite île, du côté de la mer. */
function large() {
  const l: Geo[] = [], voile = (x: number, z: number, t: number, c: string) => {
    const f = (pts: number[][]) => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([u, v]) => V(u, v))));
    const g = [uni(f([[-1.3, 0], [1.3, 0], [0.9, -0.55], [-0.9, -0.55]]), '#e2574c'), uni(f([[0.08, 0.15], [0.08, 3.4], [1.35, 0.35]]), '#ffffff'), uni(f([[-0.08, 0.15], [-0.08, 2.9], [-1.05, 0.35]]), c)];
    for (const p of g) l.push(nu(p.rotateY(Math.PI).scale(t, t, t).translate(x, 0.35 * t, z)));
  };
  voile(-17, 47, 1.25, '#ffd34d');
  voile(9, 51, 0.95, '#f2668b');
  voile(26, 44, 1.05, '#8f7bf0');
  l.push(nu(uni(new THREE.SphereGeometry(6, 16, 8).scale(1.5, 0.32, 0.6).translate(-33, -0.4, 42), '#f2dba0', '#7cc46a')));
  return mergeGeometries(l);
}

const { fleur, tige } = formeFleurLegere(), petit = champignonnet();
const teinter = (x: number, z: number) => 0.5 + 0.5 * Math.sin(x * 0.42 + Math.sin(z * 0.33) * 1.6);
const T = (h: string) => new THREE.Color(h);
const [v1, v2, v3, sousBois, sable, fond] = ['#86c95a', '#a5dc6c', '#6db458', '#6fb257', '#ecd9a0', '#4fa3c4'].map(T);
const [a1, a2, a3, feuilles] = ['#95c052', '#b6cc5c', '#76a648', '#e39a45'].map(T);
const [s1, s2, mouille, clair, profond] = ['#f3dca0', '#fbecbf', '#d8bb80', '#c9efe0', '#3f9fcd'].map(T);
const [n1, n2, n3] = ['#f4f8fd', '#e2edf8', '#cfe0f1'].map(T);
/** Le tour et le fond de l'étang. */
const etang = (q: THREE.Vector3, c: THREE.Color, t: Terrain) => {
  const e = t.loinEtang(q.x, q.z);
  if (e < 1.2) c.lerp(sable, Math.min(1, (1.2 - e) * 0.9));
  if (e < -1.4) c.lerp(fond, Math.min(0.75, (-1.4 - e) * 0.4));
  return c;
};

export const PAYSAGES: Record<IdLieu, Paysage> = {
  pre: {
    ciel: ['#5db4ec', '#d8f1fb'], brume: ['#cfeaf4', 22, 62],
    sol(q, c, t) {
      c.copy(v1).lerp(v2, teinter(q.x, q.z)).lerp(v3, Math.min(1, Math.max(0, q.y * 0.22)));
      if (q.z > 9) c.lerp(sousBois, Math.min(0.6, (q.z - 9) * 0.08));
      return etang(q, c, t);
    },
    chemin: ['#dcb984', '#e8cb9b'], rive: ['#ecd9a0', '#d9c48c'], ombre: [0.12, 0.25, 0.1], eau: '#7fd0f0',
    maison: { murs: ['#c9423e', '#e0605a'], cotes: ['#b93a37', '#d8534e'], toit: ['#6f5a63', '#8d7680'], porte: '#a83431', lisere: '#fffaf0' },
    bois: ['#8a5c3e', '#9d6c4a'], mousse: ['#6fb54c', '#a4d96f'], rocher: ['#a3a0a8', '#d9d6d6'], barres: ['#f2668b', '#ffc93d', '#7f6fe0'], cloture: ['#e4d9cb', '#fffdf8'],
    arbres: (r) => ({ feuillu: [arbre(r, 1), arbre(r, 1)], sapin: [sapin(r, 11)], pommier: [pommier(r)] }),
    lointains: (r) => [loinFeuillu('#4f9e4b', '#9bd46a'), sapin(r, 6)],
    brin: formeTouffe(), fleur, tige, teintes: ['#ffffff', '#ffb3d1', '#ffe27a', '#c9b3ff', '#ff9e9e'], rare: 0.1,
    objets: {}, roseaux: true,
  },
  foret: {
    ciel: ['#62b4e0', '#fdf1d2'], brume: ['#f3ecd0', 18, 56], lumiere: { ciel: '#fff3d6', sol: '#a9a865', soleil: '#ffe9c2', forceSoleil: 2.6 },
    sol(q, c, t) {
      c.copy(a1).lerp(a2, teinter(q.x * 1.3, q.z)).lerp(a3, Math.min(1, Math.max(0, q.y * 0.25)));
      // Tapis de feuilles mortes, par plaques
      c.lerp(feuilles, 0.42 * THREE.MathUtils.smoothstep(Math.sin(q.x * 0.55 + 1) * Math.cos(q.z * 0.48) + 0.4 * Math.sin(q.x * 1.3 + q.z), 0.1, 0.9));
      return etang(q, c, t);
    },
    chemin: ['#b98a5c', '#d0a677'], rive: ['#dcc58c', '#bfa671'], ombre: [0.2, 0.17, 0.05], eau: '#79c6dd',
    maison: { murs: ['#8a5c3e', '#b07c53'], cotes: ['#7a4f35', '#9d6c49'], toit: ['#5d8a45', '#9cc266'], porte: '#6b4630', lisere: '#f6e0b2' },
    bois: ['#7a5238', '#94684a'], mousse: ['#7fae4c', '#b5d873'], rocher: ['#9a978c', '#d3d0b8'], barres: ['#ffc93d'], cloture: null,
    arbres: (r) => ({ feuillu: AUTOMNE.map((t) => arbre(r, 1, t)), sapin: [sapin(r, 11)] }),
    lointains: (r) => [loinFeuillu(...AUTOMNE[0]), loinFeuillu(...AUTOMNE[1]), sapin(r, 6)],
    brin: brins('#7f9a3c', '#d3d676'), fleur: petit.fleur, tige: petit.tige, teintes: ['#e8534a', '#f0a04b', '#c98a5c', '#ff7b5a', '#f6d9a8'], rare: 0.62,
    objets: OBJETS, roseaux: false,
    chute: { n: 90, teintes: ['#f0923c', '#ffc94f', '#d9603a', '#e8b04a'], taille: 0.2, vitesse: 0.55, vent: 0.5, feuille: true },
  },
  plage: {
    ciel: ['#3aa4e8', '#dff5ff'], brume: ['#d3eef9', 34, 96], lumiere: { sol: '#f0d9a4', force: 1.7, forceSoleil: 2.35 },
    sol(q, c, t) {
      c.copy(s1).lerp(s2, teinter(q.x, q.z * 1.4));
      const u = t.versMer(q.x, q.z);
      if (u < -14) c.lerp(v2, Math.min(0.8, (-14 - u) * 0.09)); // les dunes verdissent
      if (u > -1.5) c.lerp(mouille, Math.min(1, (u + 1.5) * 0.5));
      if (u > 1.5) c.lerp(clair, Math.min(1, (u - 1.5) * 0.5));
      if (u > 6) c.lerp(profond, Math.min(1, (u - 6) * 0.09));
      return c;
    },
    chemin: ['#eccf90', '#e4c381'], rive: ['#ecd9a0', '#d9c48c'], ombre: [0.42, 0.3, 0.12], eau: '#4cc4e6',
    maison: { murs: ['#3f9fcb', '#7bcdec'], cotes: ['#3790ba', '#66bfe2'], toit: ['#d9ae5c', '#f7dd9c'], porte: '#2b7ea6', lisere: '#fffaf0' },
    bois: ['#b39b80', '#d3bfa5'], mousse: ['#e8d9a8', '#fff3cf'], rocher: ['#b3a58f', '#e6d9c2'], barres: ['#56b8f5', '#ff8f6b', '#ffc93d'], cloture: null,
    arbres: (r) => ({ palmier: [palmier(r), palmier(r), palmier(r)] }),
    lointains: (r) => [palmier(r, 6), palmier(r, 6)],
    brin: brins('#8fae54', '#dfe49a'), fleur: etoileDeMer(), tige: null, teintes: ['#ff9468', '#ff8fb0', '#fff1dc', '#f7c46c', '#c9a6f2'], rare: 0.35,
    pousse: (x, z, f, t) => { const u = t.versMer(x, z); return f ? u > -12 && u < 0.4 : u < -13 - 2 * Math.sin(x * 0.9); },
    objets: OBJETS, roseaux: false, horizon: large, poussiere: ['#f3dca0', '#e4c381'],
  },
  neige: {
    ciel: ['#79b4ea', '#f1f8ff'], brume: ['#e5f0fa', 24, 68], lumiere: { ciel: '#e9f3ff', sol: '#d3e2f3', force: 2.05, soleil: '#fff0d8', forceSoleil: 1.8 },
    sol: (q, c) => c.copy(n1).lerp(n2, teinter(q.x, q.z)).lerp(n3, Math.min(0.8, Math.max(0, 0.25 - q.y) * 0.5)),
    chemin: ['#cfdff0', '#dbe8f5'], rive: ['#e6f0fa', '#bcd6ec'], ombre: [0.35, 0.47, 0.68], eau: '#a9ddf5',
    maison: { murs: ['#8a5c3e', '#b07c53'], cotes: ['#7a4f35', '#9d6c49'], toit: ['#dfebf7', '#ffffff'], porte: '#b8463a', lisere: '#fffaf0' },
    bois: ['#7a5a48', '#9b7660'], mousse: ['#e3eefa', '#ffffff'], rocher: ['#93a5bd', '#ffffff'], barres: ['#e2453f', '#e2453f', '#e2453f'], cloture: ['#8a6448', '#c9a98a'],
    arbres: (r) => ({ sapin: [sapin(r, 11, true), sapin(r, 11, true)] }),
    lointains: (r) => [sapin(r, 6, true)],
    brin: brins('#b9cfe6', '#ffffff'), fleur, tige, teintes: ['#c3b0ff', '#ffffff', '#9fc4ff', '#ffc2dd'], rare: 0.72,
    objets: OBJETS, roseaux: false, horizon: montagnes, poussiere: ['#ffffff', '#e6f0fa'],
    chute: { n: 420, teintes: ['#ffffff'], taille: 0.085, vitesse: 1.1, vent: 0.35 },
  },
};
