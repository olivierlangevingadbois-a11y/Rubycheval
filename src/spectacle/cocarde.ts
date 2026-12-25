// Les rubans du spectacle : une cocarde par numéro, avec son petit dessin au centre.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { matiere } from '../cheval/matiere';
import { COULEURS, NUMEROS, type Numero } from '../model/spectacle';
import { uni } from '../monde/pre';

const formes = new Map<Numero, THREE.BufferGeometry>();
let etoffe: THREE.Material;

/** Environ 90 cm de haut, tournée vers +z, centrée sur la rosette. */
export function formeCocarde(n: Numero) {
  const deja = formes.get(n);
  if (deja) return deja;
  const base = new THREE.Color(NUMEROS.find((x) => x.id === n)!.ruban), pale = `#${base.clone().lerp(new THREE.Color('#ffffff'), 0.32).getHexString()}`, vif = `#${base.getHexString()}`;
  const l: THREE.BufferGeometry[] = [], boule = (r: number, x: number, y: number, c: string) => l.push(uni(new THREE.SphereGeometry(r, 12, 8).scale(1, 1, 0.55).translate(x, y, 0.085), c));
  for (const s of [-1, 1]) l.push(uni(new THREE.BoxGeometry(0.19, 0.6, 0.03).translate(0, -0.42, -0.04).rotateZ(0.26 * s), vif, pale));
  for (let i = 0; i < 14; i++) l.push(uni(new THREE.SphereGeometry(0.11, 10, 7).scale(1, 1, 0.5).translate(0.32, 0, 0).rotateZ((i * Math.PI) / 7), i % 2 ? vif : pale));
  l.push(uni(new THREE.CylinderGeometry(0.29, 0.29, 0.1, 30).rotateX(Math.PI / 2).translate(0, 0, 0.03), '#fff6e4'));
  if (n === 'couleurs') [COULEURS.rouge, COULEURS.jaune, COULEURS.vert].forEach(({ couleur }, i) => boule(0.092, Math.sin(i * 2.094) * 0.115, Math.cos(i * 2.094) * 0.115, couleur));
  else if (n === 'compter') for (const [x, y] of [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) boule(0.056, x * 0.115, y * 0.115, vif);
  else {
    const f = new THREE.Shape(Array.from({ length: 10 }, (_, k) => new THREE.Vector2(Math.sin((k * Math.PI) / 5), Math.cos((k * Math.PI) / 5)).multiplyScalar(k % 2 ? 0.1 : 0.21)));
    l.push(uni(new THREE.ExtrudeGeometry(f, { depth: 0.03, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }).translate(0, 0, 0.09), '#f0a21e', '#ffc93d'));
  }
  const g = mergeGeometries(l.map((x) => (x.deleteAttribute('uv'), x.index ? x.toNonIndexed() : x)));
  formes.set(n, g);
  return g;
}

export function cocarde(n: Numero, taille: number) {
  etoffe ??= matiere({ vertexColors: true, roughness: 0.55 }, 0.2);
  const m = new THREE.Mesh(formeCocarde(n), etoffe);
  m.scale.setScalar(taille);
  return m;
}

/** Les rubans d'un cheval, côte à côte. */
export function rangeeCocardes(liste: readonly Numero[], taille: number, ecart = taille) {
  const g = new THREE.Group();
  liste.forEach((n, i) => {
    const c = cocarde(n, taille);
    c.position.x = (i - (liste.length - 1) / 2) * ecart;
    g.add(c);
  });
  return g;
}
