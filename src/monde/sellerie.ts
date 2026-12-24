// La sellerie : le cheval tourne sur un plateau de carrousel, devant un mur plein d'accessoires.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { des, uni, type Decor } from './pre';

const Z = -2.7, SOL = -0.16, RAYON = 1.32;

export function construireSellerie(scene: THREE.Scene): Decor {
  const r = des(33);
  const groupe = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const tout: THREE.BufferGeometry[] = [];
  const ajout = (g: THREE.BufferGeometry, bas: string, haut = bas) => tout.push(uni(g, bas, haut));
  const boite = (w: number, h: number, d: number, x: number, y: number, z: number, bas: string, haut = bas) =>
    ajout(new THREE.BoxGeometry(w, h, d).translate(x, y, z), bas, haut);

  // Mur : boiserie crème en bas, planches bleu-vert en haut
  const planches = ['#86c5bd', '#8ccbc2', '#80beb7', '#91cfc6'];
  for (let i = 0; i < 30; i++) boite(0.42, 4, 0.08, -6.3 + i * 0.44, 2.9, Z - 0.05, planches[i % 4]);
  for (let i = 0; i < 24; i++) boite(0.52, 1.1, 0.1, -6.3 + i * 0.55, 0.4, Z, '#f3e6d0', '#fbf2e2');
  boite(13.4, 0.09, 0.2, 0, 0.98, Z + 0.06, '#d9a871', '#eac18c');
  boite(13.4, 0.2, 0.14, 0, SOL + 0.1, Z + 0.06, '#d9a871', '#eac18c');

  // Plancher
  const lattes = ['#d8a066', '#dfa96f', '#d19a61', '#e3b078'];
  for (let i = 0; i < 26; i++) boite(0.5, 0.1, 12, -6.5 + i * 0.52, SOL - 0.05, Z + 6, lattes[Math.floor(r(0, 4))]);

  // Étagère avec chapeaux et boîtes
  const etagere = (x: number, y: number, l: number) => {
    boite(l, 0.07, 0.42, x, y, Z + 0.24, '#c98f58', '#e0ab74');
    for (const s of [-1, 1]) boite(0.07, 0.24, 0.3, x + s * (l / 2 - 0.2), y - 0.14, Z + 0.18, '#b97f4b');
  };
  const chapeau = (x: number, y: number, couleur: string, ruban: string) => {
    ajout(new THREE.CylinderGeometry(0.3, 0.3, 0.025, 24).translate(x, y + 0.045, Z + 0.26), couleur);
    ajout(new THREE.SphereGeometry(0.17, 18, 12, 0, 7, 0, Math.PI / 2).scale(1, 1.15, 1).translate(x, y + 0.05, Z + 0.26), couleur);
    ajout(new THREE.CylinderGeometry(0.176, 0.176, 0.05, 20, 1, true).translate(x, y + 0.085, Z + 0.26), ruban);
  };
  etagere(-2.35, 2.35, 1.9);
  chapeau(-2.9, 2.35, '#f7e2b0', '#e2453f');
  chapeau(-2.2, 2.35, '#ffd0de', '#9a6fdc');
  for (const [dx, h, c, d] of [[0, 0.24, '#f2668b', '#fff6e4'], [0.02, 0.17, '#5fb0ee', '#fff6e4']] as const) {
    const y = 2.385 + (h === 0.24 ? 0 : 0.24);
    boite(0.36, h, 0.3, -1.65 + dx, y + h / 2, Z + 0.25, c);
    boite(0.05, h + 0.01, 0.31, -1.65 + dx, y + h / 2, Z + 0.25, d);
  }

  // Cocardes, comme celles qu'on gagne aux concours
  const cocarde = (x: number, y: number, c: string) => {
    for (const s of [-1, 1]) ajout(new THREE.BoxGeometry(0.075, 0.3, 0.012).translate(0, -0.2, 0).rotateZ(0.24 * s).translate(x, y, Z + 0.05), c);
    for (let i = 0; i < 12; i++) ajout(new THREE.SphereGeometry(0.042, 8, 6).scale(1, 1, 0.5).translate(0.125, 0, 0).rotateZ((i * Math.PI) / 6).translate(x, y, Z + 0.07), c);
    ajout(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 20).rotateX(Math.PI / 2).translate(x, y, Z + 0.08), '#fff6e4');
    ajout(new THREE.SphereGeometry(0.05, 10, 8).scale(1, 1, 0.5).translate(x, y, Z + 0.1), '#ffd34d');
  };
  cocarde(-3.75, 2.0, '#5fb0ee');
  cocarde(1.35, 2.72, '#e2453f');
  cocarde(1.95, 2.72, '#9a6fdc');
  cocarde(2.55, 2.72, '#f0b429');

  // Crochets : licols et cordes de toutes les couleurs
  boite(2.1, 0.13, 0.07, 1.95, 2.12, Z + 0.05, '#c98f58', '#e0ab74');
  ['#f2668b', '#f0b429', '#5fb0ee', '#4fb06a'].forEach((c, i) => {
    const x = 1.2 + i * 0.5;
    ajout(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 8).rotateX(Math.PI / 2).translate(x, 2.12, Z + 0.15), '#fff6e4');
    for (const [a, b, dx] of [[0.12, 0.27, 0], [0.09, 0.21, 0.03]]) ajout(new THREE.TorusGeometry(1, 0.14, 7, 20).scale(a, b, 0.12).translate(x + dx, 2.12 - b, Z + 0.14), c);
  });

  // Fanions, d'un bout à l'autre du mur
  const teintes = ['#f4697b', '#fba352', '#fbdc5c', '#74cf7a', '#5fb0ee', '#a57be0'];
  for (let i = 0; i < 26; i++) {
    const x = -5.2 + i * 0.4, y = 3.6 - 0.22 * Math.abs(Math.sin((x * Math.PI) / 3.2));
    const f = new THREE.Shape([new THREE.Vector2(-0.15, 0), new THREE.Vector2(0.15, 0), new THREE.Vector2(0, -0.32)]);
    const g = new THREE.ShapeGeometry(f).translate(x, y, Z + 0.12);
    ajout(g, teintes[i % 6]);
    boite(0.42, 0.014, 0.014, x, y, Z + 0.12, '#fff6e4');
  }

  // Coffre à jouets et bottes de pluie
  boite(1.15, 0.5, 0.55, -3.1, SOL + 0.25, Z + 0.5, '#a57be0', '#b792ea');
  boite(1.22, 0.12, 0.62, -3.1, SOL + 0.55, Z + 0.5, '#fff6e4');
  boite(0.14, 0.16, 0.04, -3.1, SOL + 0.46, Z + 0.8, '#ffd34d');
  for (const x of [2.55, 2.85]) {
    ajout(new THREE.CapsuleGeometry(0.095, 0.3, 4, 12).translate(x, SOL + 0.26, Z + 0.45), '#e2453f', '#f0635c');
    ajout(new THREE.SphereGeometry(0.105, 12, 8).scale(1, 0.75, 1.5).translate(x, SOL + 0.08, Z + 0.54), '#e2453f');
  }

  const mur = new THREE.Mesh(mergeGeometries(tout.map((g) => (g.deleteAttribute('uv'), g.index ? g.toNonIndexed() : g))), mat);
  mur.receiveShadow = true;
  groupe.add(mur);

  // Le plateau tournant, rayé comme un carrousel
  const disque: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) disque.push(uni(new THREE.CircleGeometry(RAYON - 0.1, 3, (i * Math.PI) / 8, Math.PI / 8).rotateX(-Math.PI / 2), i % 2 ? '#fff3dc' : '#f8b3c4'));
  disque.push(uni(new THREE.RingGeometry(RAYON - 0.1, RAYON, 48).rotateX(-Math.PI / 2), '#f0b95c'));
  disque.push(uni(new THREE.CylinderGeometry(RAYON, RAYON + 0.05, -SOL, 48, 1, true).translate(0, SOL / 2, 0), '#d65f80', '#f2668b'));
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    disque.push(uni(new THREE.SphereGeometry(0.035, 8, 6).translate(Math.cos(a) * (RAYON + 0.03), SOL / 2, Math.sin(a) * (RAYON + 0.03)), i % 2 ? '#fff6e4' : '#ffe08a'));
  }
  const plateau = new THREE.Mesh(mergeGeometries(disque.map((g) => (g.deleteAttribute('uv'), g))), mat);
  plateau.receiveShadow = true;
  groupe.add(plateau);

  groupe.add(new THREE.HemisphereLight('#fff8ec', '#e2b98a', 2.1));
  const soleil = new THREE.DirectionalLight('#ffeed2', 2.0);
  soleil.position.set(2.6, 5.8, 5.2);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(1024, 1024);
  Object.assign(soleil.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.2, near: 1, far: 14 });
  soleil.shadow.bias = -0.0006;
  soleil.shadow.normalBias = 0.022;
  soleil.shadow.radius = 4;
  groupe.add(soleil);

  scene.add(groupe);
  return {
    groupe,
    soleil,
    plateau,
    fond: new THREE.Color('#86c5bd'),
    brume: new THREE.Fog('#86c5bd', 30, 60),
    angles: [-Infinity, Infinity],
    hauteurs: [0.04, 0.34],
    avancer: () => {},
    densite: () => {},
  };
}
