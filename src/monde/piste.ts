// La piste du spectacle : un rond de sable, un grand chapiteau, et des gradins pleins d'animaux
// qui applaudissent.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Espece } from '../balade/betes';
import { monterBete, type Corps } from '../balade/charger';
import { arbre, creerCiel, creerNuages, des, uni, type Decor } from './pre';

/** Demi-largeur et demi-profondeur du sable. */
export const SABLE = { x: 6.1, z: 4.1 };
/** Où sont les trois barrières, de gauche à droite, et leur demi-longueur. */
export const PLACES = [-2.65, 0, 2.65], DEMI_BARRE = 0.92;

export interface Barre {
  groupe: THREE.Group;
  /** Change de couleur. */
  teindre(couleur: string): void;
}
export interface Piste extends Decor {
  barres: Barre[];
  /** Les gradins s'animent : `t` en secondes de spectacle, `x` là où est le cheval. */
  vivre(dt: number, x: number): void;
  /** Le public saute de joie pendant quelques secondes. */
  acclamer(duree: number): void;
}

/** Qui est assis où : espèce, taille, position sur le banc. */
const BAS: [Espece, number][] = [['ecureuil', 1.75], ['lapin', 1.5], ['herisson', 1.85], ['canard', 1.7], ['tortue', 1.9], ['lapinBlanc', 1.5]];
const HAUT: [Espece, number][] = [['manchot', 1.9], ['renard', 1.35], ['hibou', 1.65], ['faon', 1.15], ['crabe', 1.7]];

export function construirePiste(scene: THREE.Scene): Piste {
  const r = des(71), groupe = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const tout: THREE.BufferGeometry[] = [];
  const boite = (w: number, h: number, d: number, x: number, y: number, z: number, bas: string, haut = bas) => tout.push(uni(new THREE.BoxGeometry(w, h, d).translate(x, y, z), bas, haut));
  const rouge = '#e8504f', creme = '#fff3dc';

  // Le chapiteau : un mur et un toit rayés, avec un feston et un drapeau
  const chapiteau = (x: number, z: number, R: number, mur: number, toit: number, c1: string, c2: string, n: number) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, da = (Math.PI * 2) / n, c = i % 2 ? c1 : c2;
      tout.push(uni(new THREE.CylinderGeometry(R, R * 1.03, mur, 2, 1, true, a, da).translate(x, mur / 2, z), c));
      tout.push(uni(new THREE.CylinderGeometry(R * 0.05, R * 1.14, toit, 2, 3, true, a, da).translate(x, mur + toit / 2 - 0.05, z), c));
      for (const u of [0.25, 0.75]) {
        const f = a + da * u, bord = R * 1.135;
        tout.push(uni(new THREE.CircleGeometry(bord * Math.sin(da / 4) * 1.02, 10, Math.PI, Math.PI).rotateY(f).translate(x + Math.sin(f) * bord, mur - 0.03, z + Math.cos(f) * bord), c));
      }
    }
    tout.push(uni(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6).translate(x, mur + toit + 0.4, z), creme));
    tout.push(uni(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0.6), new THREE.Vector2(1.1, 0.3), new THREE.Vector2(0, 0)])).translate(x + 0.05, mur + toit + 0.4, z), '#ffd34d'));
  };
  chapiteau(0, -12.4, 5.2, 3, 3.1, rouge, creme, 20);
  chapiteau(-10.6, -9.4, 2.3, 1.7, 1.7, '#5fb0ee', creme, 14);
  chapiteau(10.6, -9.4, 2.3, 1.7, 1.7, '#9a7be6', creme, 14);

  // Les gradins : deux bancs de bois, et une barrière de fanions derrière
  const bois = ['#d9a066', '#e0ab72', '#d2985f'];
  for (const [y, z, p, l] of [[0.5, -5.35, 0.85, 9.6], [1.1, -6.3, 1.05, 9.6]] as const) {
    for (let k = 0; k < 3; k++) boite(l, 0.09, p / 3 - 0.02, 0, y - 0.045, z + (k - 1) * (p / 3), bois[k]);
    for (let i = 0; i < 16; i++) boite(l / 16, y - 0.09, 0.05, -l / 2 + (i + 0.5) * (l / 16), (y - 0.09) / 2, z + p / 2 - 0.04, i % 2 ? rouge : creme);
  }
  for (const s of [-1, 1]) boite(0.12, 2.5, 0.12, s * 4.95, 1.25, -6.3, '#c98f58', creme);

  // Le bord de la piste, ouvert du côté de Ruby
  const N = 44;
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * Math.PI * 2;
    if (Math.cos(a) > 0.62) continue;
    const x = Math.sin(a) * SABLE.x, z = Math.cos(a) * SABLE.z;
    const long = (Math.PI * 2 * Math.hypot(Math.cos(a) * SABLE.x, Math.sin(a) * SABLE.z)) / N + 0.03;
    tout.push(uni(new THREE.BoxGeometry(long, 0.3, 0.2).translate(0, 0.15, 0).rotateY(-Math.atan2(-Math.sin(a) * SABLE.z, Math.cos(a) * SABLE.x)).translate(x, 0, z), i % 2 ? rouge : creme));
  }

  // Des guirlandes de fanions, entre des mâts
  const teintes = ['#f4697b', '#fba352', '#fbdc5c', '#74cf7a', '#5fb0ee', '#a57be0'];
  const mats: [number, number, number][] = [[-7.6, 3.5, -3], [-4.95, 3.9, -6.9], [0, 4.5, -7.2], [4.95, 3.9, -6.9], [7.6, 3.5, -3]];
  for (const [x, y, z] of mats) if (x) tout.push(uni(new THREE.CylinderGeometry(0.06, 0.08, y, 8).translate(x, y / 2, z), creme), uni(new THREE.SphereGeometry(0.13, 10, 8).translate(x, y + 0.05, z), '#ffd34d'));
  for (let i = 1; i < mats.length; i++) {
    const [x0, y0, z0] = mats[i - 1], [x1, y1, z1] = mats[i], n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.42);
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n, f = new THREE.Shape([new THREE.Vector2(-0.17, 0), new THREE.Vector2(0.17, 0), new THREE.Vector2(0, -0.34)]);
      tout.push(uni(new THREE.ShapeGeometry(f).rotateY(-Math.atan2(z1 - z0, x1 - x0)).translate(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - Math.sin(Math.PI * u) * 0.55, z0 + (z1 - z0) * u), teintes[(k + i) % 6]));
    }
  }
  // Des ballons de chaque côté
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const x = s * (6.3 + 0.3 * Math.sin(i * 2.1)), y = 1.7 + 0.32 * i * 0.6 + 0.2 * Math.cos(i * 2.6), z = -4.2 + 0.32 * Math.cos(i * 2.1);
      tout.push(uni(new THREE.SphereGeometry(0.25, 14, 10).scale(1, 1.18, 1).translate(x, y, z), teintes[(i * 5 + (s > 0 ? 2 : 0)) % 6]));
      const l = Math.hypot(x - s * 6.3, y, z + 4.2);
      tout.push(uni(new THREE.CylinderGeometry(0.012, 0.012, l, 4).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x - s * 6.3, y, z + 4.2).normalize())).translate(s * 6.3, 0, -4.2), creme));
    }
  for (const [x, z, s] of [[-14, -14, 1.7], [-7.4, -15, 1.9], [7.6, -15.5, 1.8], [14.5, -13, 1.7], [-15, -5, 1.4], [15.5, -4.5, 1.4], [-18, -10, 1.8], [19, -9, 1.8]]) tout.push(arbre(r, 1).scale(s, s, s).translate(x, 0, z));

  const batiment = new THREE.Mesh(mergeGeometries(tout.map((g) => (g.deleteAttribute('uv'), g.index ? g.toNonIndexed() : g))), mat);
  batiment.receiveShadow = true;
  (mat as THREE.Material).side = THREE.DoubleSide;
  groupe.add(batiment);

  // Le sol : du sable râtelé en rond, de l'herbe autour
  const sol = new THREE.PlaneGeometry(56, 40, 112, 80).rotateX(-Math.PI / 2).translate(0, 0, -4), p = sol.attributes.position, col = new Float32Array(p.count * 3);
  const sable = new THREE.Color('#f3dca6'), sombre = new THREE.Color('#e6c98d'), herbe = new THREE.Color('#8fce63'), loin = new THREE.Color('#b0de7e'), c = new THREE.Color(), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x / SABLE.x, z / SABLE.z);
    k.copy(sombre).lerp(sable, 0.6 + 0.4 * Math.sin(d * 26));
    c.copy(herbe).lerp(loin, 0.5 + 0.5 * Math.sin(x * 0.7 + z * 0.5)).lerp(k, 1 - THREE.MathUtils.smoothstep(d, 0.99, 1.07)).toArray(col, i * 3);
  }
  sol.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const terre = new THREE.Mesh(sol, mat);
  terre.receiveShadow = true;
  groupe.add(terre, creerCiel());
  const nuages = creerNuages(r);
  groupe.add(nuages);

  groupe.add(new THREE.HemisphereLight('#e6f3ff', '#dcc08c', 1.9));
  const soleil = new THREE.DirectionalLight('#fff0d6', 2.3);
  soleil.position.set(4.5, 8, 6);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(1024, 1024);
  Object.assign(soleil.shadow.camera, { left: -6.5, right: 6.5, top: 4.6, bottom: -4.2, near: 1, far: 20 });
  soleil.shadow.bias = -0.0008;
  soleil.shadow.normalBias = 0.035;
  soleil.shadow.radius = 3;
  groupe.add(soleil);

  // Les barrières : des poteaux blancs et deux perches d'une seule couleur, faciles à reconnaître
  const blancs = mergeGeometries([-1, 1].flatMap((e) => [
    uni(new THREE.CylinderGeometry(0.08, 0.09, 1, 12).translate(e * DEMI_BARRE, 0.5, 0), '#fffdf6'), uni(new THREE.BoxGeometry(0.14, 0.07, 0.6).translate(e * DEMI_BARRE, 0.035, 0), '#fffdf6'),
  ]).map((g) => (g.deleteAttribute('uv'), g.toNonIndexed())));
  const perche = (y: number) => new THREE.CylinderGeometry(0.085, 0.085, DEMI_BARRE * 2, 14).rotateZ(Math.PI / 2).translate(0, y, 0);
  const colores = mergeGeometries([perche(0.24), perche(0.52), ...[-1, 1].map((e) => new THREE.SphereGeometry(0.16, 16, 12).translate(e * DEMI_BARRE, 1.08, 0))]);
  const barres = PLACES.map((x): Barre => {
    const g = new THREE.Group(), m = new THREE.MeshLambertMaterial();
    for (const o of [new THREE.Mesh(blancs, mat), new THREE.Mesh(colores, m)]) {
      o.castShadow = true;
      g.add(o);
    }
    g.position.x = x;
    groupe.add(g);
    return { groupe: g, teindre: (couleur) => m.color.set(couleur) };
  });

  // Le public
  const spectateurs = [[BAS, 0.5, -5.35], [HAUT, 1.1, -6.3]].flatMap(([liste, y, z]) => (liste as typeof BAS).map(([espece, taille], i, l) => {
    const corps: Corps = monterBete(espece), x = (i - (l.length - 1) / 2) * (9 / l.length) + r(-0.15, 0.15);
    corps.groupe.scale.setScalar(taille);
    corps.groupe.position.set(x, y as number, z as number);
    groupe.add(corps.groupe);
    return { corps, x, y: y as number, phase: r(0, 6), vif: r(6.5, 9), regard: 0 };
  }));
  let joie = 0, temps = 0;

  scene.add(groupe);
  return {
    groupe,
    soleil,
    fond: new THREE.Color('#5db4ec'),
    brume: new THREE.Fog('#cfeaf4', 30, 70),
    angles: [-Infinity, Infinity],
    hauteurs: [0, 1],
    barres,
    avancer: (t) => { nuages.rotation.y = t * 0.006; },
    densite: () => {},
    acclamer: (d) => { joie = Math.max(joie, d); },
    vivre(dt, x) {
      temps += dt;
      joie -= dt;
      const fort = Math.min(1, Math.max(0, joie) * 2);
      for (const s of spectateurs) {
        const { groupe: g, parties } = s.corps, t = temps + s.phase;
        // Tous suivent le cheval des yeux
        s.regard += (Math.atan2(x - s.x, 6) - s.regard) * (1 - Math.exp(-dt * 4));
        g.position.y = s.y + Math.abs(Math.sin(t * s.vif)) * 0.3 * fort;
        g.rotation.set(0, s.regard * 0.6, Math.sin(t * (1.4 + 5 * fort)) * (0.03 + 0.09 * fort));
        parties.tete?.rotation.set(Math.sin(t * 1.1) * 0.06, s.regard * 0.4, 0);
        if (parties.queue) parties.queue.rotation.set(0.15, Math.sin(t * (2 + 7 * fort)) * 0.4, 0);
        for (const [n, sens] of [['aileG', 1], ['aileD', -1]] as const) if (parties[n]) parties[n].rotation.z = sens * (0.35 + fort * (0.8 + Math.sin(t * 15) * 0.5));
        for (const [n, sens] of [['pinceG', 1], ['pinceD', -1]] as const) if (parties[n]) parties[n].rotation.x = -fort * (1.2 + Math.sin(t * 13 * sens) * 0.6);
      }
    },
  };
}
