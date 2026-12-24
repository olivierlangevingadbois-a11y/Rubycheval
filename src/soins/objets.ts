// Les objets que Ruby prend dans sa main : carotte, pomme, foin, seau, brosse.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { matiere } from '../cheval/construire';
import type { Soin } from '../model/envies';

export type NomObjet = Exclude<Soin, 'calin'>;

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

const MODELES: Record<NomObjet, () => THREE.Group> = { carotte, pomme, foin, eau: seau, brosse };
export const creerObjet = (n: NomObjet) => MODELES[n]();

/** Dessine chaque objet une fois, pour s'en servir comme image de bouton. */
export function photographierObjets(rendu: THREE.WebGLRenderer): Record<NomObjet, string> {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#fff8ea');
  scene.add(new THREE.HemisphereLight('#ffffff', '#e8d8c0', 2.4));
  const s = new THREE.DirectionalLight('#fff4e0', 2.4);
  s.position.set(2, 4, 3);
  scene.add(s);
  const cam = new THREE.PerspectiveCamera(20, 1, 0.01, 20);
  rendu.setPixelRatio(1);
  rendu.setSize(176, 176, false);
  const tourner: Record<NomObjet, [number, number, number]> = { carotte: [0.5, 2.25, -0.5], pomme: [0.2, 0.3, 0], foin: [0.5, 0.95, 0.5], eau: [0.42, 0.5, 0], brosse: [0.55, 0.5, 0.25] };
  return Object.fromEntries(
    (Object.keys(MODELES) as NomObjet[]).map((n) => {
      const o = creerObjet(n);
      const socle = new THREE.Group().add(o);
      o.rotation.set(...tourner[n]);
      scene.add(socle);
      const b = new THREE.Box3().setFromObject(o, true), centre = b.getCenter(new THREE.Vector3());
      const r = b.getSize(new THREE.Vector3());
      cam.position.copy(centre).add(new THREE.Vector3(0, 0, Math.max(r.x, r.y) * 3.35 + r.z / 2));
      cam.lookAt(centre);
      rendu.render(scene, cam);
      const url = rendu.domElement.toDataURL('image/jpeg', 0.88);
      scene.remove(socle);
      return [n, url];
    }),
  ) as Record<NomObjet, string>;
}
