// Les accessoires en 3D. Tout est modelé directement sur la forme du cheval (ou du poney),
// puis attaché à ses os : une selle ou un ruban suit le mouvement sans jamais traverser la peau.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { teinte as trouverTeinte, type IdAccessoire } from '../data/accessoires';
import type { Anatomie } from './anatomie';
import { ajouter, fondre, gradient, melanger, poser, type Champ, type V3 } from './forme';
import { matiere } from './matiere';
import { poids } from './mouler';
import type { Photographe } from '../studio';

type Etoffe = 'teinte' | 'couleurs' | 'crins' | 'corne' | 'verre' | 'coton' | 'arc' | 'etoiles';
export interface Morceau {
  forme: THREE.BufferGeometry;
  etoffe: Etoffe;
}

const lisse = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const norme = (v: V3): V3 => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const croix = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// --- Outils de modelage --------------------------------------------------------

/** Attache une forme aux os. `ancre` : un os, ou un point dont toute la forme suit le mouvement. */
function attacher(g: THREE.BufferGeometry, a: Anatomie, ancre?: string | V3) {
  const noms = a.os.map((o) => o.nom), peau = a.corps.filter((p) => !p.creuse);
  const pos = g.attributes.position, n = pos.count;
  const os = new Uint16Array(n * 4), w = new Float32Array(n * 4);
  const fixe = typeof ancre === 'string' ? [[noms.indexOf(ancre), 1]] : ancre && poids(peau, noms, ancre);
  for (let i = 0; i < n; i++)
    (fixe ?? poids(peau, noms, [pos.getX(i), pos.getY(i), pos.getZ(i)])).forEach(([o, x], k) => {
      os[i * 4 + k] = o;
      w[i * 4 + k] = x;
    });
  g.setAttribute('skinIndex', new THREE.BufferAttribute(os, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
  return g;
}

/** Colore une forme, en dégradé de bas en haut (selon y) si on donne deux couleurs. */
function peindre(g: THREE.BufferGeometry, bas: string, haut = bas) {
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!, p = g.attributes.position;
  const a = new THREE.Color(bas), b = new THREE.Color(haut), c = new THREE.Color(), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.copy(a).lerp(b, (p.getY(i) - min.y) / (max.y - min.y || 1)).toArray(col, i * 3);
  return g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

function fusion(liste: THREE.BufferGeometry[]) {
  const l = liste.some((g) => !g.index) ? liste.map((g) => (g.index ? g.toNonIndexed() : g)) : liste;
  l.forEach((g) => g.deleteAttribute('uv'));
  return mergeGeometries(l);
}

/** Oriente une forme faite à l'origine, face vers +z, pour la poser en `p` face à `n`. */
function placer(g: THREE.BufferGeometry, p: V3, n: V3, haut: V3 = [0, 1, 0]) {
  const x = norme(croix(haut, n)), y = croix(n, x);
  return g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...n)).setPosition(...p));
}

/** Grille de points → maillage. Les faces regardent du côté `u × v`. */
function grille(nu: number, nv: number, point: (u: number, v: number) => V3) {
  const pos: number[] = [], uv: number[] = [], ind: number[] = [];
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      pos.push(...point(i / nu, j / nv));
      uv.push(i / nu, j / nv);
      if (i === nu || j === nv) continue;
      const k = i * (nv + 1) + j;
      ind.push(k, k + nv + 1, k + nv + 2, k, k + nv + 2, k + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ind);
  g.computeVertexNormals();
  return g;
}

/** Part de loin et avance vers `centre` jusqu'à être à `ecart` de la peau. */
function approcher(champ: Champ, centre: V3, dir: V3, ecart: number, loin = 0.5): V3 {
  let r = loin;
  for (let i = 0; i < 18; i++) r -= (champ(...ajouter(centre, dir, r)) - ecart) * 0.95;
  return ajouter(centre, dir, r);
}

const partie = (a: Anatomie, ...os: string[]) => fondre(a.corps.filter((p) => !p.creuse && os.some((o) => p.os.startsWith(o))));
const champTete = (a: Anatomie) => partie(a, 'tete', 'machoire', 'cou');

/** Tissu posé sur le dos. `f` donne la position le long du dos, l'angle autour du corps et l'épaisseur. */
function nappe(a: Anatomie, nu: number, nv: number, f: (u: number, v: number) => [number, number, number]) {
  const champ = partie(a, 'corps', 'cuisse', 'bras');
  return grille(nu, nv, (u, v) => {
    const [z, angle, ecart] = f(u, v * 2 - 1);
    return approcher(champ, [0, a.yCorps, z], [Math.sin(angle), Math.cos(angle), 0], ecart);
  });
}
/** 0 sur le bord du tissu, 1 dès qu'on s'en éloigne un peu. */
const bord = (u: number, v: number, l = 0.05) => lisse(0, l, Math.min(u, 1 - u)) * lisse(0, l, (1 - Math.abs(v)) / 2);

/** Sangle qui fait le tour de la tête ou du nez. */
function sangle(champ: Champ, centre: V3, axe: V3, largeur: number, ecart: number) {
  const y = norme(croix(axe, [1, 0, 0])), profil = [[-0.5, -0.003], [-0.42, ecart], [0.42, ecart], [0.5, -0.003]];
  return grille(3, 44, (u, v) => {
    const [l, e] = profil[Math.round(u * 3)], t = -v * Math.PI * 2;
    return approcher(champ, ajouter(centre, axe, l * largeur), [Math.cos(t), y[1] * Math.sin(t), y[2] * Math.sin(t)], e, 0.42);
  });
}

/** Lanière posée le long d'un chemin sur la peau. */
function laniere(champ: Champ, chemin: V3[], largeur: number, ecart: number) {
  const c = new THREE.CatmullRomCurve3(chemin.map((p) => new THREE.Vector3(...poser(champ, p, ecart))));
  return (sens: boolean) =>
    grille(18, 3, (u, v) => {
      const p = poser(champ, c.getPoint(u).toArray() as V3, 0), n = gradient(champ, ...p);
      const travers = norme(croix(n, c.getTangent(u).toArray() as V3));
      const l = [-0.5, -0.4, 0.4, 0.5][Math.round(v * 3)] * (sens ? 1 : -1);
      return poser(champ, ajouter(p, travers, l * largeur), Math.abs(l) > 0.45 ? -0.003 : ecart);
    });
}

/** Tube dont la grosseur change le long du chemin. */
function fuseau(chemin: V3[], rayons: number[], n = 24, m = 16) {
  const c = new THREE.CatmullRomCurve3(chemin.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(c, n, 1, m), p = g.attributes.position, v = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const u = Math.floor(i / (m + 1)) / n, x = u * (rayons.length - 1), k = Math.min(Math.floor(x), rayons.length - 2);
    c.getPointAt(u, o);
    v.fromBufferAttribute(p, i).sub(o).multiplyScalar(THREE.MathUtils.lerp(rayons[k], rayons[k + 1], x - k)).add(o);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

const boule = (r: number, n = 10) => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7));

function fleur(r: number, petale: string) {
  const g = Array.from({ length: 5 }, (_, i) =>
    peindre(boule(r * 0.5, 7).scale(1, 0.84, 0.34).translate(r * 0.6, 0, 0).rotateZ(0.3 + (i * Math.PI * 2) / 5), petale));
  g.push(peindre(boule(r * 0.36, 7).scale(1, 1, 0.6).translate(0, 0, r * 0.14), '#ffcf3f'));
  return fusion(g);
}

function noeud(r: number) {
  const g: THREE.BufferGeometry[] = [boule(r * 0.26).scale(1, 1, 0.8)];
  for (const s of [1, -1]) {
    const boucle = boule(r * 0.6, 12), p = boucle.attributes.position;
    // Pincée près du nœud, large au bout
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (0.35 + 0.65 * lisse(-r * 0.6, r * 0.2, p.getX(i))));
    g.push(boucle.scale(1, 0.95, 0.42).translate(r * 0.62, 0, 0).rotateZ(0.22).rotateY(s < 0 ? Math.PI : 0));
    g.push(new THREE.CapsuleGeometry(r * 0.17, r * 0.62, 3, 8).scale(1, 1, 0.4).translate(0, -r * 0.55, -r * 0.05).rotateZ(0.42 * s));
  }
  g.forEach((x) => x.computeVertexNormals());
  return fusion(g);
}

const PETALES = ['#ffffff', '#ff9ec4', '#c8a2f0', '#8ecbf7', '#ffb26b'];

// --- Les accessoires ------------------------------------------------------------

type Fabrique = (a: Anatomie) => Morceau[];

const corne: Fabrique = (a) => {
  const t = a.t, base = poser(champTete(a), ajouter(a.crane, [0, 0.12, 0.17], t), -0.02), H = 0.4 * t, R = 0.05 * t;
  // Une pointe torsadée
  const g = grille(44, 16, (u, v) => {
    const angle = -v * Math.PI * 2, r = R * (1 - u) ** 0.85 * (1 + 0.16 * Math.sin(angle + u * 26)) + 0.001;
    return [Math.cos(angle) * r, u * H, Math.sin(angle) * r];
  });
  peindre(g, '#f2a93a', '#fff1c2');
  const uv = g.attributes.uv, col = g.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const creux = 0.8 + 0.2 * Math.sin(-uv.getY(i) * Math.PI * 2 + uv.getX(i) * 26); // sillons plus foncés
    col.setXYZ(i, col.getX(i) * creux, col.getY(i) * creux * creux, col.getZ(i) * creux * creux);
  }
  g.rotateX(0.62).translate(...base);
  return [{ forme: attacher(g, a, 'tete'), etoffe: 'corne' }];
};

const bonnet: Fabrique = (a) => {
  const t = a.t, B = (p: V3) => ajouter(ajouter(a.crane, [0, 0.2, -0.015], t), p, t);
  const sac = fuseau([B([0, -0.02, 0]), B([0.005, 0.09, -0.005]), B([0.05, 0.18, -0.02]), B([0.14, 0.21, -0.03]), B([0.21, 0.13, -0.03])], [0.122, 0.112, 0.08, 0.05, 0.026].map((r) => r * t));
  const blanc = [peindre(boule(0.052 * t, 12).translate(...B([0.217, 0.095, -0.03])), '#f3e6d8', '#ffffff')];
  for (let i = 0; i < 15; i++) {
    const x = (i / 15) * Math.PI * 2;
    blanc.push(peindre(boule(0.043 * t, 9).scale(1, 0.92, 1).translate(...B([Math.cos(x) * 0.122, 0, Math.sin(x) * 0.122])), '#f3e6d8', '#ffffff'));
  }
  return [{ forme: attacher(fusion([sac]), a, 'tete'), etoffe: 'teinte' }, { forme: attacher(fusion(blanc), a, 'tete'), etoffe: 'couleurs' }];
};

const couronne: Fabrique = (a) => {
  const t = a.t, peau = champTete(a), crins = fondre(a.crins.filter((p) => p.os === 'tete'));
  const champ: Champ = (...p) => Math.min(peau(...p), crins(...p));
  const g: THREE.BufferGeometry[] = [];
  const N = 9;
  for (let i = 0; i < N * 2 - 1; i++) {
    const x = (i / (N * 2 - 2) - 0.5) * 2.9;
    const p = poser(champ, ajouter(a.crane, [Math.sin(x) * 0.24, 0.02 + Math.cos(x) * 0.22, 0.05], t), 0.008), n = gradient(champ, ...p);
    g.push(i % 2
      ? placer(peindre(boule(0.042 * t, 8).scale(1, 0.55, 0.3).rotateZ(i), '#5fb345'), p, n)
      : placer(fleur((i % 4 ? 0.06 : 0.072) * t, PETALES[(i / 2) % 5]), ajouter(p, n, 0.008), n));
  }
  return [{ forme: attacher(fusion(g), a, 'tete'), etoffe: 'couleurs' }];
};

function coeur(r: number, forme: THREE.Shape | THREE.Path = new THREE.Shape()) {
  const X = (x: number) => x * r;
  forme.moveTo(0, X(-1));
  forme.bezierCurveTo(X(-0.55), X(-0.62), X(-1.08), X(-0.12), X(-1.02), X(0.36));
  forme.bezierCurveTo(X(-0.96), X(0.92), X(-0.24), X(1.02), 0, X(0.5));
  forme.bezierCurveTo(X(0.24), X(1.02), X(0.96), X(0.92), X(1.02), X(0.36));
  forme.bezierCurveTo(X(1.08), X(-0.12), X(0.55), X(-0.62), 0, X(-1));
  return forme;
}

const lunettes: Fabrique = (a) => {
  const t = a.t, champ = champTete(a), r = 0.098 * t, R = 0.068 * t;
  const monture: THREE.BufferGeometry[] = [], verres: THREE.BufferGeometry[] = [], dedans: V3[] = [];
  for (const s of [1, -1]) {
    const face = norme([Math.sin(0.68) * s, 0.08, Math.cos(0.68)]);
    const c = ajouter([a.oeil[0] * s, a.oeil[1] - 0.004, a.oeil[2]], face, R * 1.3), x = norme(croix([0, 1, 0], face));
    const cadre = coeur(r) as THREE.Shape;
    cadre.holes.push(coeur(r * 0.8, new THREE.Path()) as THREE.Path);
    monture.push(placer(new THREE.ExtrudeGeometry(cadre, { depth: 0.008, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 7 }), c, face));
    verres.push(placer(new THREE.ShapeGeometry(coeur(r * 0.86) as THREE.Shape, 8).translate(0, 0, 0.005), c, face));
    dedans.push(ajouter(ajouter(c, x, -s * r * 0.98), [0, 0.035, 0], t));
    // Branche, qui passe sur la tempe jusqu'à l'oreille
    const debut = ajouter(ajouter(c, x, s * r * 0.98), [0, 0.035, 0], t);
    const fin = poser(champ, ajouter(a.crane, [0.17 * s, 0.07, -0.05], t), 0.008);
    const milieu = melanger(debut, fin, 0.5);
    monture.push(fuseau([debut, champ(...milieu) < 0.012 ? poser(champ, milieu, 0.012) : milieu, fin], [0.009 * t, 0.009 * t], 10, 7));
  }
  monture.push(fuseau([dedans[0], poser(champ, ajouter(melanger(dedans[0], dedans[1], 0.5), [0, 0.03, 0.05], t), 0.022), dedans[1]], [0.01 * t, 0.01 * t], 12, 7));
  return [{ forme: attacher(fusion(monture), a, 'tete'), etoffe: 'teinte' }, { forme: attacher(fusion(verres), a, 'tete'), etoffe: 'verre' }];
};

const licol: Fabrique = (a) => {
  const t = a.t, champ = champTete(a), l = 0.042 * t, e = 0.011;
  const nez = melanger(a.crane, a.museau, 0.72), axe = norme(ajouter(a.museau, a.crane, -1));
  const bandes = [sangle(champ, nez, axe, l, e), sangle(champ, ajouter(a.crane, [0, -0.03, -0.05], t), norme([0, 0.26, 0.97]), l, e)];
  const anneaux: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) {
    const bas = ajouter(nez, [0.13 * s, -0.02, -0.005], t);
    bandes.push(laniere(champ, [bas, ajouter(a.crane, [0.15 * s, -0.115, 0.1], t), ajouter(a.crane, [0.17 * s, -0.05, -0.045], t)], l * 0.85, e)(s > 0));
    const p = poser(champ, bas, 0.014);
    anneaux.push(placer(peindre(new THREE.TorusGeometry(0.024 * t, 0.0075 * t, 8, 18), '#e0a92e', '#ffe28a'), p, gradient(champ, ...p)));
  }
  return [{ forme: attacher(fusion(bandes), a), etoffe: 'teinte' }, { forme: attacher(fusion(anneaux), a, 'tete'), etoffe: 'couleurs' }];
};

/** Points d'accroche dans la crinière, plus un sur la queue. */
function accroches(a: Anatomie, choisir: (i: number) => boolean) {
  const peau = a.champ, crins = fondre(a.crins);
  const liste: { p: V3; n: V3; ancre: V3 | string }[] = a.attaches.filter((_, i) => choisir(Math.floor(i / 2))).map(({ p, cote }) => {
    const q = poser(crins, ajouter(p, [0.06 * cote, 0, 0]), 0.006);
    const n = norme(ajouter(gradient(peau, ...p), [cote * 0.6, 0.1, 0.15]));
    return { p: q, n, ancre: p };
  });
  const y = a.yCorps, q = poser(crins, [0, y + 0.24, -0.72], 0.008);
  liste.push({ p: q, n: norme([0, 0.55, -0.83]), ancre: 'queue0' });
  return liste;
}

const rubans: Fabrique = (a) => {
  const liste = accroches(a, (i) => i % 2 === 1);
  return [{
    forme: fusion(liste.map(({ p, n, ancre }, i) => attacher(placer(noeud(i === liste.length - 1 ? 0.13 : 0.086), p, n), a, ancre))),
    etoffe: 'teinte',
  }];
};

const fleurs: Fabrique = (a) => {
  const liste = accroches(a, () => true);
  return [{
    forme: fusion(liste.map(({ p, n, ancre }, i) => attacher(placer(fleur(i === liste.length - 1 ? 0.1 : 0.052 + 0.016 * ((i * 0.618) % 1), PETALES[(i * 3) % 5]), p, n), a, ancre))),
    etoffe: 'couleurs',
  }];
};

const tapisDeSelle = (a: Anatomie) =>
  attacher(nappe(a, 18, 34, (u, v) => [-0.27 + 0.43 * u, v * 1.3, -0.005 + 0.02 * bord(u, v)]), a);

const selle: Fabrique = (a) => {
  const cuir = nappe(a, 30, 44, (u, v) => {
    const s = Math.abs(v);
    // Le siège en haut, puis les quartiers qui s'arrondissent sur les côtés
    const rond = s > 0.7 ? Math.sqrt(Math.max(0, 1 - ((s - 0.7) / 0.3) ** 2)) : 1;
    const avant = 0.11 + 0.025 * lisse(0.3, 0.7, s), arriere = -0.215 + 0.12 * lisse(0.26, 0.56, s);
    const milieu = (avant + arriere) / 2, z = milieu + (u - 0.5) * (avant - arriere) * (0.12 + 0.88 * rond);
    const siege = lisse(0.5, 0.2, s);
    const pommeau = 0.075 * Math.exp(-(((z - 0.075) / 0.036) ** 2)) * lisse(0.36, 0.04, s);
    const troussequin = 0.1 * Math.exp(-(((z + 0.17) / 0.05) ** 2)) * lisse(0.42, 0.12, s);
    return [z, v * 1.12, 0.012 + (0.024 + 0.026 * siege + pommeau + troussequin) * bord(u, v, 0.09)];
  });
  const p = cuir.attributes.position, uv = cuir.attributes.uv, col = new Float32Array(p.count * 3);
  const sombre = new THREE.Color('#8a4b28'), clair = new THREE.Color('#c67f49'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const v = uv.getY(i) * 2 - 1;
    c.copy(sombre).lerp(clair, lisse(0.46, 0.3, Math.abs(v)) * 0.85 + 0.15).multiplyScalar(0.72 + 0.28 * bord(uv.getX(i), v, 0.06)).toArray(col, i * 3);
  }
  cuir.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const reste = [cuir, peindre(nappe(a, 3, 34, (u, v) => [-0.03 + 0.07 * u, Math.PI + v * (Math.PI - 1.05), 0.016 * bord(u, 0, 0.2) - 0.002]), '#6d3a1f')];
  const champ = partie(a, 'corps', 'cuisse', 'bras');
  for (const s of [1, -1]) {
    // Étriers
    const h = approcher(champ, [0, a.yCorps, 0], [Math.sin(1.05) * s, Math.cos(1.05), 0], 0.06);
    reste.push(peindre(new THREE.CapsuleGeometry(0.013, 0.17, 3, 8).scale(0.5, 1, 1.2).translate(h[0], h[1] - 0.08, 0), '#6d3a1f'));
    const etrier = new THREE.TorusGeometry(0.056, 0.011, 8, 20, Math.PI * 1.36).rotateZ(-Math.PI * 0.18);
    const repose = new THREE.CapsuleGeometry(0.013, 0.095, 3, 8).rotateZ(Math.PI / 2).scale(1, 0.7, 1.7).translate(0, -0.03, 0);
    reste.push(peindre(fusion([etrier, repose]).rotateY(1.25 * s).translate(h[0] + 0.012 * s, h[1] - 0.232, 0), '#aeb6c0', '#eef2f6'));
  }
  return [{ forme: tapisDeSelle(a), etoffe: 'coton' }, { forme: attacher(fusion(reste), a, 'corps'), etoffe: 'couleurs' }];
};

const tapis: Fabrique = (a) => [{ forme: attacher(nappe(a, 18, 40, (u, v) => [-0.29 + 0.45 * u, v * 1.5, -0.005 + 0.024 * bord(u, v)]), a), etoffe: 'arc' }];

const couverture: Fabrique = (a) => [{ forme: attacher(nappe(a, 30, 48, (u, v) => [-0.54 + 0.72 * u, v * 1.8, -0.005 + 0.027 * bord(u, v)]), a), etoffe: 'etoiles' }];

/** Une aile, dans le repère de son épaule. `s` : 1 à gauche, -1 à droite. */
function plumes(s: number) {
  const A = new THREE.Vector3(0.42 * s, 0.82, -0.38).normalize();
  const N = new THREE.Vector3().crossVectors(A, new THREE.Vector3(0.12 * s, -0.4, -0.9)).normalize().multiplyScalar(s);
  const B = new THREE.Vector3().crossVectors(N, A).multiplyScalar(s).normalize();
  const g: THREE.BufferGeometry[] = [];
  const pastel = ['#ffb3cf', '#ffc9a3', '#fff0a3', '#b8f0c0', '#a9dcff', '#cbb8ff', '#ffb3cf'];
  const rang = (n: number, long: [number, number], large: number, bras: [number, number], de: number, a: number, ecart: number, bout: boolean) => {
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1), L = THREE.MathUtils.lerp(long[0], long[1], k), angle = THREE.MathUtils.lerp(de, a, k);
      const plume = boule(1, 9).scale(large, L / 2, 0.013), p = plume.attributes.position;
      for (let j = 0; j < p.count; j++) p.setX(j, p.getX(j) * (0.55 + 0.45 * lisse(-L / 2, L * 0.2, p.getY(j))));
      peindre(plume, '#ffffff', bout ? pastel[i % 7] : '#ffffff').translate(0, L / 2, 0);
      const dir = A.clone().multiplyScalar(Math.cos(angle)).addScaledVector(B, Math.sin(angle));
      const racine = A.clone().multiplyScalar(THREE.MathUtils.lerp(bras[0], bras[1], k)).addScaledVector(N, ecart + 0.004 * (i % 2));
      plume.computeVertexNormals();
      g.push(plume.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(dir, N), dir, N).setPosition(racine)));
    }
  };
  rang(7, [0.6, 0.36], 0.068, [0.27, 0.02], 0.05, 1.75, 0, true);
  rang(6, [0.4, 0.24], 0.06, [0.25, 0.02], 0.12, 1.65, 0.014, false);
  rang(5, [0.22, 0.15], 0.052, [0.24, 0.01], 0.2, 1.5, 0.028, false);
  g.push(peindre(new THREE.CapsuleGeometry(0.042, 0.24, 4, 10).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(A, N), A, N).setPosition(A.clone().multiplyScalar(0.12))), '#ffffff'));
  return fusion(g).scale(1.32, 1.32, 1.32);
}

/** Une tresse : des mèches qui se croisent, puis une petite touffe. Va vers le bas, à partir de l'origine. */
function natte(suivant: (p: V3, i: number) => V3, r: number) {
  const g: THREE.BufferGeometry[] = [];
  let p = suivant([0, 0, 0], 0);
  const N = 6;
  for (let i = 0; i < N; i++) {
    const s = i % 2 ? 1 : -1, k = r * (1 - 0.055 * i);
    g.push(boule(k, 7).scale(0.78, 1.32, 0.74).rotateX(0.72 * s).translate(p[0], p[1], p[2] + 0.34 * k * s));
    p = suivant(p, i + 1);
  }
  return { nattes: g, touffe: boule(r * 0.7, 7).scale(0.7, 1.35, 0.8).translate(p[0], p[1] - r * 1.05, p[2]), bout: p };
}

export const TRESSES = 5;
/** Cinq tresses de chaque côté du cou, du garrot vers la tête, dans l'ordre où Ruby les fait. */
const tresses: Fabrique = (a) => {
  const crins = fondre(a.crins), tout: Champ = (...p) => Math.min(a.champ(...p), crins(...p));
  const cheveux: THREE.BufferGeometry[] = [], noeuds: THREE.BufferGeometry[] = [], t: number[] = [];
  for (let i = 0; i < TRESSES; i++)
    for (const x of a.attaches.slice(i * 4, i * 4 + 2)) {
      const depart = poser(tout, ajouter(x.p, [0.05 * x.cote, 0.05, 0]), 0.012);
      const { nattes, touffe, bout } = natte((p, k) => (k ? poser(tout, ajouter(p, [0.012 * x.cote, -0.04, 0.004]), 0.016) : depart), 0.046);
      for (const g of [...nattes, touffe]) {
        cheveux.push(attacher(g, a, x.p));
        for (let k = g.attributes.position.count; k--; ) t.push(255 * (0.04 + (0.94 * i * 2) / 8));
      }
      noeuds.push(attacher(placer(noeud(0.056), ajouter(bout, [0.022 * x.cote, 0.004, 0]), norme([x.cote, 0.1, 0.15])), a, x.p));
    }
  const forme = fusion(cheveux), n = forme.attributes.normal;
  // Un peu d'ombre sous chaque mèche, pour que le tressage se voie
  const ombre = Uint8Array.from({ length: n.count }, (_, i) => 255 * (0.72 + 0.28 * lisse(-0.8, 0.6, n.getY(i))));
  forme.userData = { t: Uint8Array.from(t), ombre, nuance: new Uint8Array(n.count).fill(150) };
  return [{ forme, etoffe: 'crins' }, { forme: fusion(noeuds), etoffe: 'teinte' }];
};

const FABRIQUES: Record<Exclude<IdAccessoire, 'ailes'>, Fabrique> = { corne, bonnet, couronne, lunettes, licol, rubans, fleurs, tresses, selle, tapis, couverture };

// Une forme n'est calculée qu'une fois par silhouette
const faits = new Map<string, Morceau[]>();
export function formes(id: Exclude<IdAccessoire, 'ailes'>, a: Anatomie): Morceau[] {
  const cle = `${id}/${a.jambe}`;
  if (!faits.has(cle)) faits.set(cle, FABRIQUES[id](a));
  return faits.get(cle)!;
}

/** Les deux ailes : leur forme et l'endroit où elles s'attachent au corps. */
interface Aile {
  forme: THREE.BufferGeometry;
  epaule: V3;
  cote: number;
}
const ailesFaites = new Map<number, Aile[]>();
export function formesAiles(a: Anatomie): Aile[] {
  if (!ailesFaites.has(a.jambe)) {
    const champ = partie(a, 'corps', 'bras');
    ailesFaites.set(a.jambe, [1, -1].map((s) => ({ forme: plumes(s), cote: s, epaule: approcher(champ, [0, a.yCorps, 0.15], [Math.sin(0.72) * s, Math.cos(0.72), 0], -0.012) })));
  }
  return ailesFaites.get(a.jambe)!;
}

const VUES: Record<IdAccessoire, [number, number, number]> = {
  corne: [0, -0.9, 0.5], ailes: [0.1, -0.75, 0], bonnet: [0.15, -0.25, 0], couronne: [0.75, -0.3, 0], lunettes: [0.05, -0.25, 0],
  licol: [0.15, -0.95, 0], rubans: [0, 0, 0], fleurs: [0, 0, 0], tresses: [0, -1.57, 0], selle: [0.3, -0.95, 0], tapis: [0.35, -0.95, 0], couverture: [0.35, -0.95, 0],
};
/** Image de l'accessoire, dans la couleur choisie. */
export function photographierAccessoire<T>(photo: (...p: Parameters<Photographe>) => T, id: IdAccessoire, teinte: string, a: Anatomie): T {
  const o = new THREE.Group();
  if (id === 'ailes') for (const x of formesAiles(a)) o.add(new THREE.Mesh(x.forme, etoffe('couleurs', '')).translateX(x.epaule[0]));
  else if (id === 'rubans') o.add(new THREE.Mesh(noeud(0.1), etoffe('teinte', teinte)));
  else if (id === 'fleurs') PETALES.slice(0, 3).forEach((p, i) => o.add(new THREE.Mesh(fleur(0.1, p).translate([-0.09, 0.1, 0.01][i], [0.05, 0.08, -0.1][i], i * 0.03), etoffe('couleurs', ''))));
  else if (id === 'tresses') {
    const { nattes, touffe, bout } = natte((p, i) => (i ? [0, p[1] - 0.046, 0] : p), 0.052);
    o.add(new THREE.Mesh(peindre(fusion([...nattes, touffe]), '#d99a3c', '#f6c766'), etoffe('couleurs', '')));
    o.add(new THREE.Mesh(placer(noeud(0.075), [0.03, bout[1], 0], [1, 0, 0]), etoffe('teinte', teinte)));
  } else {
    const centre = new THREE.Box3();
    for (const x of formes(id, a)) {
      const m = new THREE.Mesh(x.forme, etoffe(x.etoffe, teinte));
      (m.material as THREE.Material).side = THREE.DoubleSide;
      centre.expandByObject(m);
      o.add(m);
    }
    const c = centre.getCenter(new THREE.Vector3()).negate();
    o.children.forEach((m) => m.position.copy(c));
  }
  const url = photo(o, VUES[id], id === 'corne' ? 4 : 3.2);
  o.children.forEach((m) => jeter(m as THREE.Mesh, false));
  return url;
}

/** Libère le matériau d'un accessoire. Sa forme est gardée pour la prochaine fois. */
export function jeter(m: THREE.Mesh, detacher = true) {
  if (detacher) m.removeFromParent();
  const x = m.material as THREE.MeshStandardMaterial;
  x.map?.dispose();
  x.dispose();
}

// --- Les étoffes ------------------------------------------------------------------

function tissu(l: number, h: number, dessiner: (c: CanvasRenderingContext2D) => void) {
  const k = document.createElement('canvas');
  k.width = l;
  k.height = h;
  dessiner(k.getContext('2d')!);
  const t = new THREE.CanvasTexture(k);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const encadrer = (c: CanvasRenderingContext2D, couleur: string, ep: number) => {
  c.strokeStyle = couleur;
  c.lineWidth = ep;
  c.strokeRect(ep / 2, ep / 2, c.canvas.width - ep, c.canvas.height - ep);
};
const CREME = '#fff6e4';

export function etoffe(e: Etoffe, idTeinte: string): THREE.MeshStandardMaterial {
  const { couleur } = trouverTeinte(idTeinte);
  switch (e) {
    case 'teinte': return matiere({ color: couleur, roughness: 0.62 }, 0.22);
    case 'crins':
    case 'couleurs': return matiere({ vertexColors: true, roughness: 0.6 }, 0.2);
    case 'corne': return matiere({ vertexColors: true, roughness: 0.28, emissive: '#ffcf6b', emissiveIntensity: 0.16 }, 0.5);
    case 'verre': return matiere({ color: '#2a1840', roughness: 0.08, transparent: true, opacity: 0.72 }, 0.9);
    case 'coton': return matiere({ roughness: 0.9, map: tissu(128, 256, (c) => {
      c.fillStyle = couleur;
      c.fillRect(0, 0, 128, 256);
      encadrer(c, CREME, 9);
    }) });
    case 'arc': return matiere({ roughness: 0.9, map: tissu(128, 384, (c) => {
      const bandes = ['#a57be0', '#5fb0ee', '#74cf7a', '#fbdc5c', '#fba352', '#f4697b'];
      for (let i = 0; i < 12; i++) {
        c.fillStyle = bandes[i < 6 ? 5 - i : i - 6];
        c.fillRect(0, i * 32, 128, 32);
      }
      encadrer(c, CREME, 9);
    }) });
    case 'etoiles': return matiere({ roughness: 0.92, map: tissu(256, 384, (c) => {
      c.fillStyle = couleur;
      c.fillRect(0, 0, 256, 384);
      c.fillStyle = CREME;
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 5; j++) {
          const x = 30 + j * 49 + (i % 2) * 24, y = 28 + i * 47, r = (i + j) % 2 ? 9 : 13;
          c.beginPath();
          for (let k = 0; k < 10; k++) {
            const w = (k * Math.PI) / 5 + i, q = k % 2 ? r * 0.48 : r;
            c.lineTo(x + Math.cos(w) * q, y + Math.sin(w) * q);
          }
          c.fill();
        }
      encadrer(c, CREME, 14);
    }) });
  }
}

// --- Les marques blanches de la tête -------------------------------------------------

/** L'étoile ou la liste, posée sur la peau comme un autocollant. */
export function formeMarque(id: 'etoile' | 'liste', a: Anatomie) {
  const champ = champTete(a), t = a.t, devant = norme(croix(norme(ajouter(a.museau, a.crane, -1)), [1, 0, 0]));
  const face = (u: number, x: number) => poser(champ, ajouter(ajouter(melanger(a.crane, a.museau, u), devant, 0.16 * t), [x, 0, 0]), 0.0035);
  const L = Math.hypot(...ajouter(a.museau, a.crane, -1));
  const g = id === 'liste'
    ? grille(26, 6, (u, v) => {
        const large = (0.02 + 0.012 * Math.sin(u * 5 + 0.4) + 0.028 * lisse(0.6, 0.95, u)) * t * Math.sqrt(Math.min(1, Math.min(u, 1 - u) * 9));
        return face(0.12 + u * 0.92, (1 - 2 * v) * -large);
      })
    : grille(5, 40, (u, v) => {
        const x = v * Math.PI * 2, pic = Math.abs(((v * 5) % 1) - 0.5) * 2, r = u * 0.068 * t * (0.46 + 0.54 * pic);
        return face(0.55 - (Math.cos(x) * r) / L, -Math.sin(x) * r);
      });
  return attacher(g, a, 'tete');
}
