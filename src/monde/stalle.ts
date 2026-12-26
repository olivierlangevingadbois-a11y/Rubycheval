// La stalle : un coin de grange chaleureux, avec de la paille, une fenêtre et du foin.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { IdDecor } from '../model/saison';
import { decorerStalle, type Decoration } from './fetes';
import { des, planter, uni, type Decor } from './pre';

const X = -1.9, Z = -2.2, HAUT = 4.2; // position des deux murs

/** Ce qu'on voit par la fenêtre : le ciel, l'astre, les deux collines, et les trois boules de l'arbre. */
interface Vue { ciel: [string, string]; astre: string; collines: [string, string]; arbre: [string, string, string] }
const VUES: Record<IdDecor, Vue> = {
  aucun: { ciel: ['#6fc0f0', '#dff4fc'], astre: '#fff3b8', collines: ['#8fd068', '#7cc45c'], arbre: ['#57a94e', '#4b9c48', '#69b95a'] },
  noel: { ciel: ['#86bdf0', '#eef6fd'], astre: '#fffbe6', collines: ['#ffffff', '#e2ecf8'], arbre: ['#3a8a4c', '#3a8a4c', '#3a8a4c'] },
  halloween: { ciel: ['#7a5bb5', '#ffc58a'], astre: '#ffe9a8', collines: ['#d9a24e', '#c98a3c'], arbre: ['#e8843a', '#d96f30', '#f5a650'] },
  paques: { ciel: ['#6fc3f2', '#ffeef6'], astre: '#fff3b8', collines: ['#9ade74', '#86cf66'], arbre: ['#ffb3d1', '#f79ac0', '#ffcfe1'] },
};
function vueDehors(nuit = false, id: IdDecor = 'aucun') {
  const v = VUES[id];
  const k = document.createElement('canvas');
  k.width = k.height = 256;
  const c = k.getContext('2d')!;
  const ciel = c.createLinearGradient(0, 0, 0, 180);
  ciel.addColorStop(0, nuit ? '#1b2559' : v.ciel[0]);
  ciel.addColorStop(1, nuit ? '#4c5da8' : v.ciel[1]);
  c.fillStyle = ciel;
  c.fillRect(0, 0, 256, 256);
  const rond = (x: number, y: number, r: number, f: string) => {
    c.fillStyle = f;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  };
  rond(196, 52, 24, nuit ? '#fff6cf' : v.astre);
  if (nuit) {
    rond(185, 46, 21, '#222d64'); // un croissant de lune
    for (const [x, y, r] of [[30, 34, 2.6], [66, 74, 2], [92, 26, 3], [128, 58, 2.2], [146, 20, 2.4], [228, 96, 2.6], [40, 110, 2], [104, 96, 2.4]]) rond(x, y, r, '#fffbe0');
  } else for (const [x, y, r] of [[52, 66, 17], [74, 58, 22], [98, 67, 16]]) rond(x, y, r, '#ffffff');
  if (id === 'paques' && !nuit) ['#f4697b', '#fba352', '#fbdc5c', '#74cf7a', '#5fb0ee', '#a57be0'].forEach((f, i) => {
    c.strokeStyle = f;
    c.lineWidth = 7;
    c.beginPath();
    c.arc(96, 190, 116 - i * 6.6, Math.PI, 0);
    c.stroke();
  });
  const neige = id === 'noel';
  rond(60, 330, 160, nuit ? (neige ? '#8fa6d6' : '#2f4a63') : v.collines[0]);
  rond(230, 350, 175, nuit ? (neige ? '#7c94c8' : '#263d56') : v.collines[1]);
  c.fillStyle = nuit ? '#2b2b47' : '#8a5a3c';
  c.fillRect(158, 128, 12, 60);
  if (neige) {
    // Un sapin, et des flocons
    const etage = (y: number, l: number, f: string) => {
      c.fillStyle = f;
      c.beginPath();
      c.moveTo(164, y - l * 1.25);
      c.lineTo(164 + l, y);
      c.lineTo(164 - l, y);
      c.fill();
    };
    for (const [y, l] of [[160, 40], [130, 33], [102, 25]]) {
      etage(y, l, nuit ? '#24405a' : v.arbre[0]);
      etage(y - l * 0.62, l * 0.5, nuit ? '#a9bce4' : '#ffffff');
    }
    const r = des(3);
    for (let i = 0; i < 34; i++) rond(r(0, 256), r(0, 200), r(1.6, 3.6), '#ffffff');
  } else {
    rond(164, 112, 32, nuit ? '#24405a' : v.arbre[0]);
    rond(146, 126, 20, nuit ? '#203a53' : v.arbre[1]);
    rond(184, 124, 21, nuit ? '#294763' : v.arbre[2]);
  }
  const t = new THREE.CanvasTexture(k);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface Stalle extends Decor {
  /** 0 = le jour, 1 = la nuit. */
  nuit(u: number): void;
  /** Installe le décor d'une fête, ou le range. */
  decorer(id: IdDecor): void;
  /** Le décor touché réagit. */
  toucher(rayon: THREE.Ray): ReturnType<Decoration['toucher']>;
  /** Le décor installé, et ce qu'on peut y toucher (pour les essais). */
  fete(): IdDecor;
  surprises(): Decoration['surprises'];
}

export function construireStalle(scene: THREE.Scene): Stalle {
  const r = des(21);
  const groupe = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const bois: THREE.BufferGeometry[] = [];
  const boite = (w: number, h: number, d: number, x: number, y: number, z: number, bas: string, haut = bas) =>
    bois.push(uni(new THREE.BoxGeometry(w, h, d).translate(x, y, z), bas, haut));
  const planches = ['#b97a4a', '#c48652', '#ad6f42', '#bf7f4d', '#c98d5a'];

  // Murs en planches, poutres, plinthes
  for (let i = 0; i < 22; i++) {
    const c = planches[Math.floor(r(0, 5))], d = planches[Math.floor(r(0, 5))];
    boite(0.08, HAUT, 0.435, X - 0.04 + r(-0.012, 0.012), HAUT / 2, Z + 0.22 + i * 0.45, c);
    boite(0.435, HAUT, 0.08, X + 0.22 + i * 0.45, HAUT / 2, Z - 0.04 + r(-0.012, 0.012), d);
  }
  const L = 9.9;
  for (const [y, h] of [[0.12, 0.24], [1.18, 0.16], [3.1, 0.2]]) {
    boite(0.09, h, L, X + 0.045, y, Z + L / 2, '#8a5432', '#9a6240');
    boite(L, h, 0.09, X + L / 2, y, Z + 0.045, '#8a5432', '#9a6240');
  }
  for (const [x, z] of [[X + 0.1, Z + 0.1], [X + 0.1, Z + 4.2], [X + 4.6, Z + 0.1]]) boite(0.24, HAUT, 0.24, x, HAUT / 2, z, '#7d4a2c', '#95603c');

  // Fenêtre sur le mur du fond
  const fx = 0.95, fy = 2.02, ft = 1.12;
  const vitre = new THREE.Mesh(new THREE.PlaneGeometry(ft, ft), new THREE.MeshBasicMaterial({ map: vueDehors(), fog: false }));
  vitre.position.set(fx, fy, Z + 0.03);
  groupe.add(vitre);
  const vitreNuit = new THREE.Mesh(vitre.geometry, new THREE.MeshBasicMaterial({ map: vueDehors(true), fog: false, transparent: true, opacity: 0 }));
  vitreNuit.position.set(fx, fy, Z + 0.035);
  groupe.add(vitreNuit);
  const c1 = '#efe3d0', c2 = '#fffaf0';
  for (const s of [-1, 1]) {
    boite(0.1, ft + 0.2, 0.12, fx + (s * (ft + 0.08)) / 2, fy, Z + 0.06, c1, c2);
    boite(ft + 0.2, 0.1, 0.12, fx, fy + (s * (ft + 0.08)) / 2, Z + 0.06, c1, c2);
  }
  boite(0.045, ft, 0.07, fx, fy, Z + 0.06, c1, c2);
  boite(ft, 0.045, 0.07, fx, fy, Z + 0.06, c1, c2);
  boite(ft + 0.36, 0.07, 0.24, fx, fy - ft / 2 - 0.12, Z + 0.12, c1, c2);

  // Bottes de foin, empilées sous la fenêtre
  const botte = (x: number, y: number, z: number, tour: number) => {
    const g = [uni(new THREE.BoxGeometry(0.95, 0.44, 0.52, 1, 1, 1), '#d4a944', '#efcf72')];
    for (const s of [-0.26, 0.26]) g.push(uni(new THREE.BoxGeometry(0.035, 0.455, 0.535).translate(s, 0, 0), '#c25a58'));
    for (let i = 0; i < 40; i++)
      g.push(uni(new THREE.BoxGeometry(0.012, 0.012, r(0.1, 0.2)).rotateY(r(0, 3)).rotateX(r(-0.7, 0.7)).translate(r(-0.45, 0.45), r(-0.2, 0.23), 0.26 * (r() < 0.7 ? 1 : 0.4)), '#f3d983'));
    bois.push(mergeGeometries(g).rotateY(tour).translate(x, y, z));
  };
  botte(1.65, 0.22, Z + 0.45, 0.05);
  botte(2.7, 0.22, Z + 0.5, -0.1);
  botte(2.15, 0.66, Z + 0.42, 0.12);

  // Sur le mur de gauche : une étagère à licols, un fer à cheval, un cœur
  boite(0.06, 0.14, 1.5, X + 0.1, 1.95, 1.55, '#7d4a2c', '#95603c');
  const cordes: [string, number][] = [['#e8697f', 1.05], ['#5fa8dd', 1.55], ['#f0bd5a', 2.05]];
  for (const [c, z] of cordes) {
    bois.push(uni(new THREE.CylinderGeometry(0.022, 0.022, 0.16, 8).rotateZ(Math.PI / 2).translate(X + 0.2, 1.95, z), '#e9ddca'));
    for (const [rx, ry, dz] of [[0.13, 0.3, 0], [0.1, 0.24, 0.03]])
      bois.push(uni(new THREE.TorusGeometry(1, 0.13, 7, 20).scale(rx, ry, 0.13).rotateY(Math.PI / 2).translate(X + 0.2, 1.95 - ry, z + dz), c));
  }
  bois.push(uni(new THREE.TorusGeometry(0.15, 0.034, 8, 22, Math.PI * 1.45).rotateZ(-Math.PI * 1.225 + Math.PI).scale(1, 1.15, 0.7).rotateY(Math.PI / 2).translate(X + 0.12, 2.62, 1.55), '#d9a83c', '#f6d679'));

  // Lanterne suspendue
  const lx = -0.75, lz = Z + 0.55;
  boite(0.02, 0.75, 0.02, lx, 3.35, lz, '#5b3524');
  boite(0.24, 0.05, 0.24, lx, 2.97, lz, '#5b3524');
  boite(0.24, 0.05, 0.24, lx, 2.62, lz, '#5b3524');
  const feu = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.3, 12), new THREE.MeshBasicMaterial({ color: '#ffe9a6' }));
  feu.position.set(lx, 2.8, lz);
  groupe.add(feu);
  const k = document.createElement('canvas');
  k.width = k.height = 128;
  const x = k.getContext('2d')!, rond = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  rond.addColorStop(0, 'rgb(255 214 130 / 0.85)');
  rond.addColorStop(0.35, 'rgb(255 176 80 / 0.32)');
  rond.addColorStop(1, 'rgb(255 160 60 / 0)');
  x.fillStyle = rond;
  x.fillRect(0, 0, 128, 128);
  const lueur = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
  lueur.position.set(lx, 2.8, lz + 0.2);
  lueur.scale.setScalar(2.6);
  lueur.visible = false;
  groupe.add(lueur);

  const murs = new THREE.Mesh(mergeGeometries(bois.map((g) => (g.deleteAttribute('uv'), g))), mat);
  murs.receiveShadow = true;
  groupe.add(murs);

  // Sol de paille
  const sol = new THREE.PlaneGeometry(12, 12, 40, 40).rotateX(-Math.PI / 2).translate(X + 6, 0, Z + 6);
  const p = sol.attributes.position;
  const col = new Float32Array(p.count * 3), a = new THREE.Color('#d9b263'), b = new THREE.Color('#eccf86'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) c.copy(a).lerp(b, 0.5 + 0.5 * Math.sin(p.getX(i) * 3.1 + Math.sin(p.getZ(i) * 2.3) * 2)).toArray(col, i * 3);
  sol.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const terre = new THREE.Mesh(sol, mat);
  terre.receiveShadow = true;
  groupe.add(terre);
  const brin = uni(new THREE.BoxGeometry(0.2, 0.012, 0.014), '#ffffff');
  const teintes = ['#f6dd8e', '#e5bf62', '#d2a548', '#fbe9ac'].map((h) => new THREE.Color(h));
  const lieux: THREE.Matrix4[] = [], couleurs: THREE.Color[] = [];
  const q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 1300; i++) {
    const s = r(0.6, 1.5);
    lieux.push(new THREE.Matrix4().compose(
      new THREE.Vector3(r(X + 0.1, 3.6), r(0.006, 0.03), r(Z + 0.1, 3.6)),
      q.setFromEuler(e.set(r(-0.1, 0.1), r(0, 6.3), r(-0.14, 0.14))),
      new THREE.Vector3(s, 1, 1),
    ));
    couleurs.push(teintes[i % 4]);
  }
  const paille = planter(groupe, brin, mat, lieux, couleurs);

  const ambiance = new THREE.HemisphereLight('#fff3df', '#d9a868', 2.0);
  groupe.add(ambiance);
  const soleil = new THREE.DirectionalLight('#ffe9c4', 2.1);
  soleil.position.set(4.2, 5.6, 4.4);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(1024, 1024);
  Object.assign(soleil.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.2, near: 1, far: 14 });
  soleil.shadow.bias = -0.0006;
  soleil.shadow.normalBias = 0.022;
  soleil.shadow.radius = 4;
  groupe.add(soleil);

  scene.add(groupe);
  const fond = new THREE.Color('#6b4630'), brume = new THREE.Fog('#6b4630', 30, 60);
  // Le jour, tout est doré. La nuit, la pièce devient bleue et la lanterne donne une lumière chaude.
  const teinter = (c: THREE.Color, jour: string, soir: string, u: number) => c.set(jour).lerp(new THREE.Color(soir), u);
  const nuit = (u: number) => {
    ambiance.intensity = 2 - 1.15 * u;
    teinter(ambiance.color, '#fff3df', '#8396ee', u);
    teinter(ambiance.groundColor, '#d9a868', '#4a4384', u);
    soleil.intensity = 2.1 - 1.2 * u;
    teinter(soleil.color, '#ffe9c4', '#ffb46a', u);
    teinter(fond, '#6b4630', '#1d1a36', u);
    brume.color.copy(fond);
    vitreNuit.material.opacity = u;
    lueur.material.opacity = u;
    lueur.visible = u > 0;
  };
  let fete: Decoration | null = null, montre: IdDecor = 'aucun', avant = 0;
  return {
    groupe,
    soleil,
    nuit,
    decorer(id) {
      if (id === montre) return;
      montre = id;
      fete?.liberer();
      fete = id === 'aucun' ? null : decorerStalle(id, X, Z);
      if (fete) groupe.add(fete.groupe);
      for (const [v, noir] of [[vitre, false], [vitreNuit, true]] as const) {
        v.material.map?.dispose();
        v.material.map = vueDehors(noir, id);
      }
    },
    toucher: (rayon) => fete?.toucher(rayon) ?? null,
    fete: () => montre,
    surprises: () => fete?.surprises ?? [],
    fond,
    brume,
    angles: [0.2, 1.45],
    hauteurs: [0.04, 0.4],
    avancer(t) {
      fete?.vivre(Math.min(0.3, t - avant));
      avant = t;
    },
    densite: (d) => { for (const m of paille) m.count = Math.round(m.userData.total * d); },
  };
}
