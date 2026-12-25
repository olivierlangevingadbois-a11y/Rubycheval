// Ce que Ruby trouve en balade : des pommes que le cheval croque, et cinq fers à cheval dorés.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { matiere } from '../cheval/matiere';
import { uni } from '../monde/pre';
import { DEPART, RAYON, ecart, type P2, type Terrain } from './relief';

export const FERS = 5, POMMES = 9;
export type Genre = 'pomme' | 'fer';
export interface Tresor { genre: Genre; x: number; z: number; /** Avancement du ramassage, de 0 à 1. */ pris: number; fini: boolean }

/** Tire les cachettes au hasard, bien réparties, toujours à un endroit où le cheval peut aller. */
export function cacher(hasard: () => number, { libre, ronds, arbres }: Terrain): Tresor[] {
  const l: Tresor[] = [];
  const loin = (x: number, z: number, d: number) => l.every((t) => ecart(x, z, t.x, t.z) > d);
  const tirer = (genre: Genre, n: number, espace: number, zone: () => P2) => {
    for (let essai = 0, k = 0; k < n && essai < 4000; essai++) {
      const [x, z] = zone(), marge = espace * (1 - essai / 5000);
      if (Math.hypot(x, z) > RAYON - 3 || !libre(x, z, 0.1) || ronds.some((c) => ecart(x, z, c.x, c.z) < c.r + 0.4) || ecart(x, z, DEPART.x, DEPART.z) < 5 || !loin(x, z, marge)) continue;
      l.push({ genre, x, z, pris: 0, fini: false });
      k++;
    }
  };
  const partout = (): P2 => {
    const a = hasard() * Math.PI * 2, d = Math.sqrt(hasard()) * (RAYON - 3);
    return [Math.sin(a) * d, Math.cos(a) * d];
  };
  tirer('fer', FERS, 15, partout);
  const pommiers = arbres.filter((a) => a.genre === 'pommier'), dessous = pommiers.length ? 5 : 0;
  tirer('pomme', dessous, 1.6, () => {
    const a = pommiers[Math.floor(hasard() * pommiers.length)], b = hasard() * 7, d = 1.8 + hasard() * 1.4;
    return [a.x + Math.sin(b) * d, a.z + Math.cos(b) * d];
  });
  tirer('pomme', POMMES - dessous, 9, partout);
  return l;
}

const TAILLE_POMME = 0.17;
function formePomme() {
  const p = [[0.001, 0.13], [0.33, 0.01], [0.68, 0.2], [0.97, 0.72], [1.0, 1.2], [0.85, 1.65], [0.53, 1.88], [0.23, 1.82], [0.001, 1.65]].map(([x, y]) => new THREE.Vector2(x * TAILLE_POMME, y * TAILLE_POMME));
  return mergeGeometries([
    uni(new THREE.LatheGeometry(p, 14), '#cf2f33', '#f0504a'),
    uni(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 5).rotateZ(-0.25).translate(0.01, 0.35, 0), '#6b4630'),
    uni(new THREE.SphereGeometry(0.065, 7, 5).scale(1, 0.24, 0.55).rotateZ(0.5).translate(0.08, 0.37, 0), '#69bb4a'),
  ]);
}
/** Un fer à cheval arrondi, ouvert vers le bas, avec ses petits trous. */
export function formeFer() {
  const pts = Array.from({ length: 13 }, (_, i) => {
    const a = -0.72 + (i / 12) * (Math.PI + 1.44);
    return new THREE.Vector3(Math.cos(a) * 0.25, Math.sin(a) * 0.29, 0);
  });
  const l: THREE.BufferGeometry[] = [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.066, 8).scale(1, 1, 0.75)];
  for (const p of [pts[0], pts[12]]) l.push(new THREE.SphereGeometry(0.083, 9, 7).scale(1, 1, 0.75).translate(p.x, p.y, 0));
  const trous = [2, 4, 8, 10].map((i) => uni(new THREE.SphereGeometry(0.022, 6, 5).translate(pts[i].x, pts[i].y, 0.046), '#a86a10'));
  trous.push(...trous.map((t) => t.clone().rotateY(Math.PI)));
  return mergeGeometries([...l.map((g) => uni(g, '#ffb41f', '#ffd95a')), ...trous]);
}
/** Colonne de lumière, pour repérer un fer de loin. */
function formeHalo() {
  const g = new THREE.CylinderGeometry(0.55, 0.34, 4.6, 14, 1, true).translate(0, 2.3, 0), p = g.attributes.position, col: number[] = [];
  for (let i = 0; i < p.count; i++) col.push(1, 0.74, 0.12, p.getY(i) < 1 ? 0.42 : 0);
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  return g;
}

export class Tresors {
  liste: Tresor[] = [];
  private terrain!: Terrain;
  private pommes;
  private fers;
  private halos;
  private M = new THREE.Matrix4();
  private Q = new THREE.Quaternion();
  private P = new THREE.Vector3();
  private E = new THREE.Vector3();

  constructor() {
    this.pommes = new THREE.InstancedMesh(formePomme(), matiere({ vertexColors: true, roughness: 0.4 }, 0.3), POMMES);
    this.fers = new THREE.InstancedMesh(formeFer(), matiere({ vertexColors: true, roughness: 0.25, metalness: 0.15, emissive: '#a35c00', emissiveIntensity: 0.4 }, 0.6), FERS);
    this.halos = new THREE.InstancedMesh(formeHalo(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }), FERS);
    this.halos.renderOrder = 4;
    for (const m of [this.pommes, this.fers, this.halos]) m.frustumCulled = false;
  }

  nouvelle(groupe: THREE.Group, terrain: Terrain) {
    groupe.add(this.pommes, this.fers, this.halos);
    this.terrain = terrain;
    this.liste = cacher(Math.random, terrain);
  }

  /** Trésor sous le doigt, ou rien. */
  viser(rayon: THREE.Ray): Tresor | null {
    let mieux: Tresor | null = null, pres = Infinity;
    for (const t of this.liste) {
      if (t.pris) continue;
      this.P.set(t.x, this.terrain.hauteur(t.x, t.z) + (t.genre === 'fer' ? 0.8 : 0.2), t.z);
      const d = rayon.origin.distanceTo(this.P);
      if (rayon.distanceToPoint(this.P) < 0.35 + d * 0.035 && d < pres) [mieux, pres] = [t, d];
    }
    return mieux;
  }

  pommePres(x: number, z: number) {
    return this.liste.some((t) => t.genre === 'pomme' && !t.pris && ecart(x, z, t.x, t.z) < 5);
  }

  /** `bouche` : où s'envole ce que l'on ramasse. */
  avancer(dt: number, temps: number, x: number, z: number, bouche: THREE.Vector3, ramasse: (t: Tresor) => void, attrape: (t: Tresor) => void) {
    let ip = 0, jf = 0;
    for (const t of this.liste) {
      const fer = t.genre === 'fer';
      if (!t.pris && ecart(x, z, t.x, t.z) < 1.15) {
        t.pris = 0.001;
        ramasse(t);
      }
      if (t.pris && t.pris < 1) {
        t.pris = Math.min(1, t.pris + dt / (fer ? 0.9 : 0.4));
        if (t.pris === 1) attrape(t);
      }
      const u = t.pris, sol = this.terrain.hauteur(t.x, t.z);
      this.P.set(t.x, sol + (fer ? 0.72 + Math.sin(temps * 2 + t.x) * 0.08 : 0), t.z);
      let taille = u === 1 ? 0 : 1;
      if (u && u < 1) {
        // Le fer monte en tournant ; la pomme file dans la bouche du cheval
        if (fer) this.P.y += Math.sin(u * Math.PI * 0.6) * 1.9;
        else this.P.lerp(bouche, u * u * (3 - 2 * u));
        taille = fer ? 1.5 * Math.min(1, (1 - u) * 3) : 1 - 0.45 * u;
      }
      this.Q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, fer ? temps * 1.6 + t.x + u * 9 : t.x * 3);
      this.M.compose(this.P, this.Q, this.E.setScalar(taille * (fer ? 1.15 : 1)));
      if (!fer) this.pommes.setMatrixAt(ip++, this.M);
      else {
        this.fers.setMatrixAt(jf, this.M);
        this.halos.setMatrixAt(jf++, this.M.compose(this.P.set(t.x, sol, t.z), this.Q, this.E.set(1 + 0.06 * Math.sin(temps * 3), 1, 1).multiplyScalar(u ? 0 : 1)));
      }
    }
    this.pommes.count = ip;
    this.fers.count = this.halos.count = jf;
    for (const m of [this.pommes, this.fers, this.halos]) m.instanceMatrix.needsUpdate = true;
  }
}
