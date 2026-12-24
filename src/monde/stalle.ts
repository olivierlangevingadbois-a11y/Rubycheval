// La stalle : un coin de grange chaleureux, avec de la paille, une fenêtre et du foin.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { des, planter, uni, type Decor } from './pre';

const X = -1.9, Z = -2.2, HAUT = 4.2; // position des deux murs

function vueDehors() {
  const k = document.createElement('canvas');
  k.width = k.height = 256;
  const c = k.getContext('2d')!;
  const ciel = c.createLinearGradient(0, 0, 0, 180);
  ciel.addColorStop(0, '#6fc0f0');
  ciel.addColorStop(1, '#dff4fc');
  c.fillStyle = ciel;
  c.fillRect(0, 0, 256, 256);
  const rond = (x: number, y: number, r: number, f: string) => {
    c.fillStyle = f;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  };
  rond(196, 52, 24, '#fff3b8');
  for (const [x, y, r] of [[52, 66, 17], [74, 58, 22], [98, 67, 16]]) rond(x, y, r, '#ffffff');
  rond(60, 330, 160, '#8fd068');
  rond(230, 350, 175, '#7cc45c');
  c.fillStyle = '#8a5a3c';
  c.fillRect(158, 128, 12, 60);
  rond(164, 112, 32, '#57a94e');
  rond(146, 126, 20, '#4b9c48');
  rond(184, 124, 21, '#69b95a');
  const t = new THREE.CanvasTexture(k);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function construireStalle(scene: THREE.Scene): Decor {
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

  groupe.add(new THREE.HemisphereLight('#fff3df', '#d9a868', 2.0));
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
  return {
    groupe,
    soleil,
    fond: new THREE.Color('#6b4630'),
    brume: new THREE.Fog('#6b4630', 30, 60),
    angles: [0.2, 1.45],
    hauteurs: [0.04, 0.4],
    avancer: () => {},
    densite: (d) => { for (const m of paille) m.count = Math.round(m.userData.total * d); },
  };
}
