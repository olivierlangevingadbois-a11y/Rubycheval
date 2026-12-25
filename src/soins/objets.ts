// Les objets que Ruby prend dans sa main, et ceux qui servent à nettoyer la stalle.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { matiere } from '../cheval/matiere';
import type { Soin } from '../model/envies';
import type { Photographe } from '../studio';

export type NomObjet = Exclude<Soin, 'calin' | 'dodo'>;

const mat = (color: string, roughness = 0.7) => matiere({ color, roughness }, 0.18);
const maille = (g: THREE.BufferGeometry, m: THREE.Material) => {
  const o = new THREE.Mesh(g, m);
  o.castShadow = true;
  return o;
};
const profil = (points: [number, number][], n = 20) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), n);

/** La pointe est à l'origine et la carotte s'étend vers +z : elle entre dans la bouche par la pointe. */
function carotte() {
  const g = new THREE.Group();
  const corps = profil([[0.001, 0], [0.018, 0.012], [0.032, 0.06], [0.033, 0.068], [0.046, 0.14], [0.0465, 0.15], [0.058, 0.22], [0.056, 0.25], [0.035, 0.268], [0.001, 0.27]]);
  g.add(maille(corps.rotateX(Math.PI / 2), mat('#f5852a', 0.55)));
  const feuilles = [[0, 0], [0.5, 0], [-0.5, 0.1], [0.1, 0.5], [-0.1, -0.5]].map(([a, b], i) =>
    new THREE.CapsuleGeometry(0.0105, 0.11 + (i === 0 ? 0.03 : 0), 3, 7).translate(0, 0.07, 0).rotateX(Math.PI / 2 + b).rotateY(a).translate(0, 0, 0.255));
  g.add(maille(mergeGeometries(feuilles), mat('#5fb345')));
  return g;
}

function pomme() {
  const g = new THREE.Group();
  const chair = profil([[0.001, 0.012], [0.03, 0.001], [0.062, 0.018], [0.088, 0.065], [0.094, 0.108], [0.08, 0.15], [0.05, 0.172], [0.022, 0.166], [0.001, 0.15]], 24).translate(0, -0.09, 0.09);
  g.add(maille(chair, mat('#e23c3a', 0.35)));
  g.add(maille(new THREE.CapsuleGeometry(0.0065, 0.045, 3, 6).rotateZ(-0.25).translate(0.005, 0.09, 0.09), mat('#6b4630')));
  g.add(maille(new THREE.SphereGeometry(0.036, 12, 8).scale(1, 0.24, 0.55).rotateZ(0.5).translate(0.042, 0.105, 0.09), mat('#69bb4a')));
  return g;
}

function foin() {
  const g = new THREE.Group();
  const brins: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 46; i++) {
    const a = i * 2.39996, r = 0.052 * Math.sqrt(i / 46), l = 0.27 + 0.07 * ((i * 0.618) % 1);
    brins.push(new THREE.CylinderGeometry(0.0055, 0.0055, l, 4, 1, true)
      .translate(0, 0, 0)
      .rotateX(Math.PI / 2 + Math.sin(a) * 0.3)
      .rotateY(Math.cos(a) * 0.36)
      .translate(Math.cos(a) * r, Math.sin(a) * r, 0.14));
  }
  g.add(maille(mergeGeometries(brins), mat('#e8c65a')));
  g.add(maille(new THREE.TorusGeometry(0.052, 0.012, 8, 18).translate(0, 0, 0.14), mat('#e8697f')));
  return g;
}

/** Le seau est posé sur y = 0. `userData.eau` est la surface de l'eau. */
export const HAUTEUR_SEAU = 0.34;
function seau() {
  const g = new THREE.Group(), H = HAUTEUR_SEAU;
  const cuve = mat('#4f9fe0', 0.45);
  cuve.side = THREE.DoubleSide;
  g.add(maille(profil([[0.001, 0.004], [0.145, 0.004], [0.152, 0.02], [0.202, H - 0.02], [0.214, H - 0.012], [0.21, H], [0.196, H], [0.19, H - 0.03], [0.142, 0.02]], 28), cuve));
  for (const [r, y] of [[0.168, 0.09], [0.193, 0.245]]) g.add(maille(new THREE.TorusGeometry(r, 0.009, 8, 28).rotateX(Math.PI / 2).translate(0, y, 0), mat('#f7f3ea', 0.5)));
  const anse = new THREE.TorusGeometry(0.205, 0.0095, 8, 22, Math.PI);
  g.add(maille(anse.rotateX(-1.15).translate(0, H - 0.02, 0), mat('#f7f3ea', 0.5)));
  const eau = new THREE.Mesh(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), matiere({ color: '#8fd8f8', roughness: 0.12, emissive: '#2f86b8', emissiveIntensity: 0.25 }, 0.4));
  g.add(eau);
  g.userData.eau = eau;
  remplirSeau(g, 1);
  return g;
}

export function remplirSeau(s: THREE.Object3D, plein: number) {
  const eau = s.userData.eau as THREE.Object3D;
  const y = 0.1 + 0.2 * plein;
  eau.position.y = y;
  eau.scale.setScalar(0.143 + (0.05 * (y - 0.02)) / (HAUTEUR_SEAU - 0.04));
}

/** Les poils pointent vers -y, le long du manche en x. */
function brosse() {
  const g = new THREE.Group();
  g.add(maille(new THREE.CapsuleGeometry(0.052, 0.13, 6, 16).rotateZ(Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.07, 0), mat('#b9713f', 0.5)));
  g.add(maille(new THREE.TorusGeometry(0.06, 0.011, 8, 20, Math.PI).rotateY(Math.PI / 2).scale(2.2, 0.75, 1).translate(0, 0.08, 0), mat('#f2668b')));
  const poils: THREE.BufferGeometry[] = [];
  for (let i = -4; i <= 4; i++)
    for (let j = -1; j <= 1; j++)
      if (Math.abs(i) < 4 || j === 0) poils.push(new THREE.CylinderGeometry(0.012, 0.0095, 0.055, 6).translate(i * 0.0215, 0.027, j * 0.029));
  g.add(maille(mergeGeometries(poils), mat('#f6e3b8', 0.9)));
  return g;
}

/** L'éponge frotte vers -y, comme la brosse. */
function eponge() {
  const g = new THREE.Group();
  g.add(maille(new RoundedBoxGeometry(0.21, 0.075, 0.14, 4, 0.026).translate(0, 0.05, 0), mat('#ffd35c', 0.95)));
  const trous = [[-0.06, 0.03, 0.013], [0.05, 0.035, 0.01], [0.01, -0.03, 0.015], [-0.045, -0.04, 0.009], [0.075, -0.02, 0.012], [-0.085, -0.005, 0.009]];
  g.add(maille(mergeGeometries(trous.map(([x, z, r]) => new THREE.SphereGeometry(r, 9, 6).scale(1, 0.3, 1).translate(x, 0.087, z))), mat('#e3a838')));
  const bulles = [[-0.09, 0.02, 0.06, 0.036], [-0.045, 0.012, 0.075, 0.043], [0.015, 0.014, 0.075, 0.034], [0.07, 0.016, 0.07, 0.04], [0.105, 0.016, 0.02, 0.035], [-0.11, 0.014, 0, 0.032]];
  g.add(maille(mergeGeometries(bulles.map(([x, y, z, r]) => new THREE.SphereGeometry(r, 12, 8).translate(x, y, z))), mat('#ffffff', 0.3)));
  return g;
}

/** La pomme de douche : l'eau sort vers -y. `userData.jet` est la gerbe d'eau. */
export const LONGUEUR_JET = 0.42;
export function douche() {
  const g = new THREE.Group(), bleu = mat('#4f9fe0', 0.4);
  g.add(maille(profil([[0.001, 0], [0.078, 0], [0.085, 0.012], [0.05, 0.05], [0.024, 0.075], [0.001, 0.078]]), bleu));
  g.add(maille(new THREE.CylinderGeometry(0.07, 0.07, 0.006, 20).translate(0, -0.002, 0), mat('#f7f3ea', 0.4)));
  g.add(maille(new THREE.CapsuleGeometry(0.02, 0.2, 4, 10).rotateX(1.15).translate(0, 0.115, 0.115).rotateY(0.9), bleu));
  const tuyau = new THREE.CatmullRomCurve3([[0.164, 0.16, 0.13], [0.27, 0.17, 0.22], [0.42, 0.1, 0.45], [0.5, 0, 0.9], [0.54, -0.12, 1.5]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  g.add(maille(new THREE.TubeGeometry(tuyau, 24, 0.016, 8), mat('#62c27d', 0.6)));
  const jet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.13, LONGUEUR_JET, 18, 1, true).translate(0, -LONGUEUR_JET / 2, 0),
    new THREE.MeshBasicMaterial({ color: '#d3f1ff', transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
  );
  jet.visible = false;
  g.add(jet);
  g.userData.jet = jet;
  return g;
}

/** Le bout du crochet est à l'origine, le manche monte. */
function curePied() {
  const g = new THREE.Group();
  g.add(maille(new THREE.CapsuleGeometry(0.026, 0.13, 6, 14).translate(0, 0.21, 0), mat('#f2668b', 0.5)));
  for (const y of [0.15, 0.27]) g.add(maille(new THREE.TorusGeometry(0.026, 0.006, 6, 18).rotateX(Math.PI / 2).translate(0, y, 0), mat('#fff8ea')));
  const crochet = new THREE.CatmullRomCurve3([[0, 0.14, 0], [0, 0.075, 0], [0.012, 0.035, 0], [0.045, 0.02, 0], [0.066, 0.004, 0]].map(([x, y, z]) => new THREE.Vector3(x - 0.06, y, z)));
  const acier = mat('#b9c4cf', 0.3);
  g.add(maille(new THREE.TubeGeometry(crochet, 18, 0.0115, 8), acier));
  g.add(maille(new THREE.SphereGeometry(0.0125, 10, 8).translate(0.006, 0.004, 0), acier));
  g.add(maille(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 8).rotateZ(0.95).translate(-0.028, 0.13, 0), acier));
  return g;
}

/** Le creux de la pelle est à l'origine, le manche part vers le haut et l'arrière. */
function pelle() {
  const g = new THREE.Group(), rouge = mat('#e2574f', 0.45);
  const fond = new RoundedBoxGeometry(0.28, 0.025, 0.24, 3, 0.012), bord = [new RoundedBoxGeometry(0.022, 0.075, 0.24, 3, 0.01).translate(-0.135, 0.03, 0), new RoundedBoxGeometry(0.022, 0.075, 0.24, 3, 0.01).translate(0.135, 0.03, 0), new RoundedBoxGeometry(0.28, 0.09, 0.022, 3, 0.01).translate(0, 0.036, 0.115)];
  g.add(maille(mergeGeometries([fond, ...bord]).translate(0, -0.015, 0), rouge));
  g.add(maille(new THREE.CylinderGeometry(0.016, 0.018, 0.4, 10).translate(0, 0.2, 0).rotateX(0.72).translate(0, 0.02, 0.11), mat('#c98d5a')));
  g.add(maille(new THREE.CapsuleGeometry(0.02, 0.11, 4, 10).rotateZ(Math.PI / 2).translate(0, 0.4, 0).rotateX(0.72).translate(0, 0.02, 0.11), rouge));
  return g;
}

/** Les dents pointent vers -y. */
function peigne() {
  const g = new THREE.Group(), turquoise = mat('#36b7a8', 0.45);
  g.add(maille(new RoundedBoxGeometry(0.24, 0.06, 0.032, 4, 0.015).translate(0, 0.1, 0), turquoise));
  const dents = Array.from({ length: 9 }, (_, i) => new THREE.CapsuleGeometry(i % 8 ? 0.0075 : 0.011, 0.07, 3, 8).translate((i - 4) * 0.0265, 0.045, 0));
  g.add(maille(mergeGeometries(dents), turquoise));
  g.add(maille(mergeGeometries([-0.07, 0, 0.07].map((x) => new THREE.SphereGeometry(0.014, 10, 8).scale(1, 1, 0.5).translate(x, 0.102, 0.015))), mat('#ffd34d')));
  return g;
}

/** Un petit tas bien rond. */
export function crottin() {
  const boules = [[0, 0.045, 0, 0.052], [0.075, 0.04, 0.02, 0.046], [-0.07, 0.04, 0.025, 0.048], [0.02, 0.04, 0.075, 0.045], [-0.015, 0.04, -0.07, 0.046], [0.012, 0.105, 0.012, 0.044]];
  return new THREE.Group().add(maille(mergeGeometries(boules.map(([x, y, z, r], i) => new THREE.SphereGeometry(r, 12, 9).scale(1, 0.86, 1.08).rotateY(i).translate(x, y, z))), mat('#8b5a34', 0.8)));
}

/** La brouette, roue vers +x. On y dépose ce qu'on ramasse à `CUVE`. */
export const CUVE = new THREE.Vector3(0, 0.36, 0);
export function brouette() {
  const g = new THREE.Group(), vert = mat('#58b368', 0.5), bois = mat('#b97a4a');
  // Une cuve évasée : quatre côtés, ouverte sur le dessus
  const cuve = new THREE.CylinderGeometry(0.4, 0.26, 0.26, 4, 1, true).rotateY(Math.PI / 4).scale(1.05, 1, 0.8).translate(0, 0.41, 0).toNonIndexed();
  cuve.computeVertexNormals();
  vert.side = THREE.DoubleSide;
  g.add(maille(cuve, vert));
  g.add(maille(new THREE.BoxGeometry(0.39, 0.02, 0.3).translate(0, 0.285, 0), vert));
  const bras = [1, -1].map((s) => new THREE.CapsuleGeometry(0.019, 1.02, 4, 8).rotateZ(Math.PI / 2 - 0.25).translate(-0.13, 0.26, 0.16 * s));
  const pieds = [1, -1].map((s) => new THREE.CapsuleGeometry(0.018, 0.2, 4, 8).translate(-0.2, 0.125, 0.16 * s));
  g.add(maille(mergeGeometries([...bras, ...pieds]), bois));
  g.add(maille(new THREE.TorusGeometry(0.105, 0.032, 10, 22).translate(0.345, 0.137, 0), mat('#4a4550')));
  g.add(maille(mergeGeometries([new THREE.CylinderGeometry(0.075, 0.075, 0.03, 16).rotateX(Math.PI / 2).translate(0.345, 0.137, 0), new THREE.CylinderGeometry(0.014, 0.014, 0.34, 8).rotateX(Math.PI / 2).translate(0.345, 0.137, 0)]), mat('#ffd34d')));
  return g;
}

/** Le dessous d'un sabot, et le caillou coincé dedans. Le sol est vers -y. */
export function dessousDeSabot() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CircleGeometry(0.094, 26).rotateX(Math.PI / 2), mat('#7d6a62')));
  g.add(new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.011, 8, 26).rotateX(Math.PI / 2), mat('#b9c4cf', 0.35)));
  const f = new THREE.Shape([[0, 0.05], [0.042, -0.07], [0.012, -0.055], [0, -0.035], [-0.012, -0.055], [-0.042, -0.07]].map(([x, y]) => new THREE.Vector2(x, y)));
  g.add(new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.006, bevelEnabled: false }).rotateX(Math.PI / 2), mat('#d9a995')));
  const caillou = maille(new THREE.IcosahedronGeometry(0.036, 2).scale(1.15, 0.8, 0.95), mat('#9fd0ea', 0.4));
  caillou.position.set(0.006, -0.02, 0.012);
  g.add(caillou);
  g.userData.caillou = caillou;
  return g;
}

const MODELES: Record<NomObjet, () => THREE.Group> = { carotte, pomme, foin, eau: seau, brosse, laver: eponge, sabots: curePied, stalle: pelle, coiffer: peigne };
export const creerObjet = (n: NomObjet) => MODELES[n]();

const TOURS: Record<NomObjet, [number, number, number]> = { carotte: [0.5, 2.25, -0.5], pomme: [0.2, 0.3, 0], foin: [0.5, 0.95, 0.5], eau: [0.42, 0.5, 0], brosse: [0.55, 0.5, 0.25], laver: [0.6, 0.45, 0.1], sabots: [0, -0.35, -0.6], stalle: [0.25, 0.65, 0.1], coiffer: [0.1, 0.3, 0.35] };
export const photographierObjet = <T>(photo: (o: THREE.Object3D, tour: [number, number, number]) => T, n: NomObjet) => photo(creerObjet(n), TOURS[n]);
export const photographierObjets = (photo: Photographe) =>
  Object.fromEntries((Object.keys(MODELES) as NomObjet[]).map((n) => [n, photographierObjet(photo, n)])) as Record<NomObjet, string>;
