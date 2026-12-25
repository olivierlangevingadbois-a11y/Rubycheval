// Dessine le grand pré de la balade : sol, eau, chemin, arbres, sauts, grange et arc-en-ciel.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { arbre, colorer, creerCiel, creerLumieres, creerNuages, des, formeTouffe, planter, uni, type Decor } from '../monde/pre';
import {
  ALLEE, ARBRES, CHEMIN, COTE, DEMI_RUISSEAU, ETANG, GRANGE, MAILLES, RAYON, ROCHERS, RUISSEAUX, SAUTS, dansLeau, ecart, hauteur, loinDe, projeter, type P2,
} from './relief';

const HAUT = new THREE.Vector3(0, 1, 0);
const nu = (g: THREE.BufferGeometry) => {
  const h = g.index ? g.toNonIndexed() : g;
  h.deleteAttribute('uv');
  return h;
};
const fondre = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map(nu));

/** Uniformes partagés : l'heure, la position du cheval vue par la caméra, et le centre de l'herbe. */
const commun = { temps: { value: 0 }, cheval: { value: new THREE.Vector3(0, 0, -6) }, centre: { value: new THREE.Vector2() } };

/** Matière des arbres et de la grange : ils s'effacent quand ils cachent le cheval. */
function matiereEffacable() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uCheval = commun.cheval;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vVue;').replace('#include <project_vertex>', '#include <project_vertex>\nvVue = mvPosition.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vVue;\nuniform vec3 uCheval;').replace(
      '#include <clipping_planes_fragment>',
      `float loin = length(uCheval);
       vec3 axe = uCheval / loin;
       float le = dot(vVue, axe);
       float visible = max(smoothstep(1.0, 1.9, length(vVue - axe * le)), smoothstep(loin - 1.0, loin - 0.3, le));
       visible = min(visible, smoothstep(1.8, 4.2, length(vVue)));
       if (visible < 1.0) {
         float trame = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584))));
         if (visible < trame) discard;
       }`,
    );
  };
  return m;
}

/** Bande qui suit le sol le long d'une ligne : [écart au centre, couleur, opacité] pour chaque bord. */
function ruban(ligne: P2[], profil: [number, string, number][], leve: number, ferme = false, r = des(3)) {
  const pos: number[] = [], col: number[] = [], ind: number[] = [], c = new THREE.Color(), n = profil.length;
  ligne.forEach(([x, z], i) => {
    const a = ligne[i ? i - 1 : ferme ? ligne.length - 2 : 0], b = ligne[i < ligne.length - 1 ? i + 1 : ferme ? 1 : i];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    const k = i === ligne.length - 1 && ferme ? 1 : 1 + 0.16 * Math.sin(i * 1.7) + r(-0.05, 0.05);
    for (const [d, teinte, alpha] of profil) {
      const px = x + nx * d * (ferme && !i ? 1 : k), pz = z + nz * d * (ferme && !i ? 1 : k);
      pos.push(px, hauteur(px, pz) + leve, pz);
      col.push(...c.set(teinte).toArray(), alpha);
    }
    if (i) for (let j = 1; j < n; j++) {
      const q = i * n + j;
      ind.push(q - n - 1, q - n, q - 1, q - n, q, q - 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(ind);
  g.computeVertexNormals();
  return g;
}

function construireSol() {
  const g = new THREE.PlaneGeometry(COTE, COTE, MAILLES, MAILLES).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, hauteur(p.getX(i) * 0.99999, p.getZ(i) * 0.99999));
  g.computeVertexNormals();
  const [v1, v2, v3, foret, sable, fond] = ['#86c95a', '#a5dc6c', '#6db458', '#6fb257', '#ecd9a0', '#4fa3c4'].map((x) => new THREE.Color(x)), c = new THREE.Color();
  return colorer(g, (q) => {
    const b = 0.5 + 0.5 * Math.sin(q.x * 0.42 + Math.sin(q.z * 0.33) * 1.6);
    c.copy(v1).lerp(v2, b).lerp(v3, Math.min(1, Math.max(0, q.y * 0.22)));
    if (q.z > 9) c.lerp(foret, Math.min(0.6, (q.z - 9) * 0.08));
    const e = ecart(q.x, q.z, ETANG.x, ETANG.z) - ETANG.r;
    if (e < 1.2) c.lerp(sable, Math.min(1, (1.2 - e) * 0.9));
    if (e < -1.4) c.lerp(fond, Math.min(0.75, (-1.4 - e) * 0.4));
    return c;
  });
}

function construireSauts() {
  const l: THREE.BufferGeometry[] = [], q = new THREE.Quaternion(), dir = new THREE.Vector3();
  const barres = ['#f2668b', '#ffc93d', '#7f6fe0'];
  SAUTS.forEach((s, i) => {
    const long = ecart(...s.a, ...s.b), x = (s.a[0] + s.b[0]) / 2, z = (s.a[1] + s.b[1]) / 2;
    q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir.set(s.b[0] - s.a[0], 0, s.b[1] - s.a[1]).normalize());
    const mettre = (g: THREE.BufferGeometry) => l.push(nu(g.applyQuaternion(q).translate(x, hauteur(x, z), z)));
    if (s.genre === 'tronc') {
      const couche = (g: THREE.BufferGeometry) => g.rotateZ(Math.PI / 2).translate(0, 0.21, 0);
      mettre(couche(uni(new THREE.CylinderGeometry(0.24, 0.27, long, 12, 1, true), '#8a5c3e', '#9d6c4a')));
      for (const e of [-1, 1]) {
        const r = e < 0 ? 0.24 : 0.27;
        mettre(couche(uni(new THREE.CylinderGeometry(r, r, 0.02, 12).translate(0, (-e * long) / 2, 0), '#e8c594')));
        mettre(couche(uni(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.035, 12).translate(0, (-e * long) / 2, 0), '#cf9f6c')));
      }
      mettre(uni(new THREE.CylinderGeometry(0.06, 0.08, 0.28, 7).rotateZ(-0.5).translate(0.5, 0.5, 0), '#8a5c3e', '#a9764f'));
      mettre(uni(new THREE.SphereGeometry(0.26, 10, 6).scale(1.4, 0.4, 0.8).translate(-0.4, 0.42, 0.02), '#6fb54c', '#a4d96f'));
    } else {
      const teinte = barres[i % 3];
      for (const e of [-1, 1]) {
        mettre(uni(new THREE.CylinderGeometry(0.075, 0.085, 0.95, 10).translate((e * long) / 2, 0.47, 0), '#fffdf6'));
        mettre(uni(new THREE.SphereGeometry(0.11, 10, 8).translate((e * long) / 2, 1.0, 0), teinte));
      }
      for (const y of [0.24, 0.5])
        for (let k = 0; k < 6; k++)
          mettre(uni(new THREE.CylinderGeometry(0.055, 0.055, long / 6, 9, 1, true).rotateZ(Math.PI / 2).translate(((k + 0.5) / 6 - 0.5) * long, y, 0), (k + (y > 0.3 ? 1 : 0)) % 2 ? '#fffdf6' : teinte));
    }
  });
  const r = des(9);
  for (const c of ROCHERS) {
    const g = new THREE.IcosahedronGeometry(c.s, 2), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...v.fromBufferAttribute(p, i).multiplyScalar(1 + 0.09 * Math.sin(v.x * 9 + c.x) * Math.cos(v.z * 8)).toArray());
    g.computeVertexNormals();
    l.push(nu(uni(g.scale(1.2, 0.75, 1).rotateY(r(0, 6)).translate(c.x, hauteur(c.x, c.z) + c.s * 0.25, c.z), '#a3a0a8', '#d9d6d6')));
  }
  return mergeGeometries(l);
}

/** La grange rouge, avec sa porte grande ouverte. */
function construireGrange() {
  const l: THREE.BufferGeometry[] = [], y0 = hauteur(GRANGE.x, GRANGE.z);
  const boite = (w: number, h: number, d: number, x: number, y: number, z: number, bas: string, haut = bas, rz = 0) => l.push(nu(uni(new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z), bas, haut)));
  const L = 4.6, P = 4.4, H = 2.5, F = 1.5;
  const mur = new THREE.Shape([[-L / 2, 0], [-0.95, 0], [-0.95, 2.1], [0.95, 2.1], [0.95, 0], [L / 2, 0], [L / 2, H], [0, H + F], [-L / 2, H]].map(([x, y]) => new THREE.Vector2(x, y)));
  l.push(nu(uni(new THREE.ExtrudeGeometry(mur, { depth: 0.12, bevelEnabled: false }).translate(0, 0, P / 2 - 0.12), '#c9423e', '#e0605a')));
  const fond = new THREE.Shape([[-L / 2, 0], [L / 2, 0], [L / 2, H], [0, H + F], [-L / 2, H]].map(([x, y]) => new THREE.Vector2(x, y)));
  l.push(nu(uni(new THREE.ExtrudeGeometry(fond, { depth: 0.12, bevelEnabled: false }).translate(0, 0, -P / 2), '#c9423e', '#e0605a')));
  for (const e of [-1, 1]) {
    boite(0.12, H, P, (e * L) / 2, H / 2, 0, '#b93a37', '#d8534e');
    const pente = Math.atan2(F, L / 2), long = Math.hypot(F, L / 2) + 0.45;
    const cx = Math.cos(pente) * (long / 2), cy = Math.sin(pente) * (long / 2);
    boite(long, 0.14, P + 0.6, e * cx, H + F + 0.08 - cy, 0, '#6f5a63', '#8d7680', -e * pente);
    // Liserés blancs, battants de porte et leurs croix
    boite(long, 0.16, 0.1, e * cx, H + F + 0.03 - cy, P / 2 + 0.32, '#fffaf0', '#fffaf0', -e * pente);
    boite(0.14, H, 0.14, (e * L) / 2, H / 2, P / 2, '#fffaf0');
    boite(0.14, 2.15, 0.08, e * 1.0, 1.07, P / 2 + 0.03, '#fffaf0');
    boite(0.92, 2.0, 0.08, e * 1.55, 1.0, P / 2 + 0.1, '#a83431');
    for (const s of [-1, 1]) boite(0.1, 2.1, 0.05, e * 1.55, 1.0, P / 2 + 0.16, '#fffaf0', '#fffaf0', s * 0.42);
    for (const y of [0.06, 1.94]) boite(0.92, 0.1, 0.05, e * 1.55, y, P / 2 + 0.16, '#fffaf0');
  }
  boite(2.14, 0.14, 0.08, 0, 2.15, P / 2 + 0.03, '#fffaf0');
  boite(L - 0.2, 0.04, P - 0.2, 0, 0.03, 0, '#e2bd5c');
  boite(L - 0.3, H, 0.05, 0, H / 2, -P / 2 + 0.2, '#5d3a28', '#7c5138');
  for (const [x, y] of [[-1.3, 0.35], [-0.5, 0.35], [-0.9, 0.98]]) boite(0.76, 0.6, 0.6, x, y, -1.2, '#dcae45', '#f1cc6b');
  // Fenêtre ronde et fer à cheval porte-bonheur
  l.push(nu(uni(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 20).rotateX(Math.PI / 2).translate(0, H + 0.42, P / 2 + 0.03), '#fffaf0')));
  l.push(nu(uni(new THREE.TorusGeometry(0.2, 0.055, 8, 18, Math.PI * 1.45).rotateZ(-Math.PI * 1.225 - Math.PI).translate(0, H + 0.42, P / 2 + 0.09), '#ffc93d')));
  return mergeGeometries(l).rotateY(0.12).translate(GRANGE.x, y0 - 0.02, GRANGE.z);
}

function sapin(r: ReturnType<typeof des>, n: number) {
  const l = [uni(new THREE.CylinderGeometry(0.12, 0.17, 0.8, 7).translate(0, 0.4, 0), '#7a4f35', '#94654a')], teinte = r() < 0.5 ? ['#2f7d55', '#6cba79'] : ['#3a8a4c', '#83c46e'];
  for (const [y, w, h] of [[0.65, 1.0, 1.25], [1.35, 0.8, 1.1], [2.0, 0.56, 1.05]]) {
    const profil = [[0.02, 0], [w * 0.92, 0.02], [w, 0.12], [w * 0.55, h * 0.5], [0.05, h * 0.97], [0.001, h]].map(([x, z]) => new THREE.Vector2(x, z));
    l.push(uni(new THREE.LatheGeometry(profil, n).translate(0, y, 0), teinte[0], teinte[1]));
  }
  return fondre(l);
}
/** Les pommes sont accrochées sur le feuillage, bien réparties. */
function pommier(r: ReturnType<typeof des>) {
  const feuillage = arbre(r), l = [feuillage], p = feuillage.attributes.position, choisies: THREE.Vector3[] = [];
  const points = Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i)).filter((v) => v.y > 1.25 && v.y < 2.7);
  for (const v of points.sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z)))
    if (choisies.length < 18 && choisies.every((c) => c.distanceTo(v) > 0.55)) choisies.push(v);
  for (const v of choisies) l.push(uni(new THREE.SphereGeometry(0.11, 7, 5).translate(v.x, v.y - 0.03, v.z), '#c92f33', '#f0504a'));
  return fondre(l);
}

/** Taille du carré d'herbe qui suit le cheval. */
const HERBE = 24;

export interface DecorBalade extends Decor {
  /** Recentre l'herbe, le ciel et la lumière autour du cheval. */
  suivre(cheval: THREE.Vector3, cap: number, camera: THREE.PerspectiveCamera): void;
  /** Fait apparaître l'arc-en-ciel dans cette direction. Sans direction, il disparaît. */
  arcEnCiel(cap: number | null): void;
}

export function construirePreBalade(scene: THREE.Scene): DecorBalade {
  const r = des(31), groupe = new THREE.Group(), ciel = new THREE.Group();
  const nuages = creerNuages(r);
  ciel.add(creerCiel(), nuages);
  groupe.add(ciel);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), effacable = matiereEffacable();
  const poser = (g: THREE.BufferGeometry, m: THREE.Material, ordre = 0) => {
    const o = new THREE.Mesh(g, m);
    o.receiveShadow = true;
    o.renderOrder = ordre;
    groupe.add(o);
    return o;
  };
  poser(construireSol(), mat);

  // Chemin de terre, bords de sable et ombres rondes sous les arbres : posés sur l'herbe
  const terre = (d: number): [number, string, number][] => [[-d - 0.35, '#d9b583', 0], [-d, '#dcb984', 0.9], [0, '#e8cb9b', 1], [d, '#dcb984', 0.9], [d + 0.35, '#d9b583', 0]];
  const plats = [ruban(CHEMIN, terre(0.62), 0.012, true), ruban(ALLEE, terre(0.7), 0.014)];
  const rive = DEMI_RUISSEAU + 0.22;
  for (const l of RUISSEAUX) plats.push(ruban(l, [[-rive - 0.3, '#e3cf96', 0], [-rive, '#ecd9a0', 1], [0, '#d9c48c', 1], [rive, '#ecd9a0', 1], [rive + 0.3, '#e3cf96', 0]], 0.018));
  const ombre = (x: number, z: number, taille: number) => {
    const pos = [x, hauteur(x, z) + 0.035, z], col = [0.12, 0.25, 0.1, 0.42], ind: number[] = [], N = 14;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, px = x + Math.cos(a) * taille, pz = z + Math.sin(a) * taille;
      pos.push(px, hauteur(px, pz) + 0.035, pz);
      col.push(0.12, 0.25, 0.1, 0);
      ind.push(0, ((i + 1) % N) + 1, i + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    g.setIndex(ind);
    g.computeVertexNormals();
    return g;
  };
  for (const a of ARBRES) plats.push(ombre(a.x - 0.25, a.z - 0.25, (a.genre === 'sapin' ? 1.35 : 1.75) * a.s));
  for (const c of ROCHERS) plats.push(ombre(c.x, c.z, c.s * 1.6));
  poser(mergeGeometries(plats), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), 1);

  // L'eau, avec des reflets qui bougent
  const eau = new THREE.MeshLambertMaterial({ color: '#7fd0f0', transparent: true, opacity: 0.86, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  eau.onBeforeCompile = (s) => {
    s.uniforms.uTemps = commun.temps;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSol;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSol = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSol;\nuniform float uTemps;').replace(
      '#include <color_fragment>',
      `#include <color_fragment>
       vec2 o = vSol * 2.1 + vec2(uTemps * 0.5, uTemps * 0.3);
       float onde = sin(o.x + 1.4 * sin(o.y * 0.8 + uTemps * 0.4)) * sin(o.y * 1.3 + 1.2 * sin(o.x * 0.7 - uTemps * 0.5));
       diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), smoothstep(0.72, 0.9, onde) * 0.75);
       diffuseColor.rgb *= 0.94 + 0.1 * onde;`,
    );
  };
  const plan = (g: THREE.BufferGeometry) => { g.deleteAttribute('uv'); g.deleteAttribute('color'); return g; };
  const disque = plan(new THREE.CircleGeometry(ETANG.r + 1.1, 40).rotateX(-Math.PI / 2).translate(ETANG.x, ETANG.eau, ETANG.z));
  // Le ruisseau s'arrête en entrant dans l'étang
  const filets = RUISSEAUX.map((l) => plan(ruban(l.filter(([x, z]) => ecart(x, z, ETANG.x, ETANG.z) > ETANG.r - 0.6), [[-DEMI_RUISSEAU, '#fff', 1], [DEMI_RUISSEAU, '#fff', 1]], 0.03)));
  poser(mergeGeometries([disque, ...filets]), eau, 2);

  poser(construireSauts(), mat).castShadow = false;
  poser(construireGrange(), effacable);

  // Roseaux et nénuphars
  const berge: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) {
    const a = 0.5 + r(0, 1.5) + (i % 2) * 2.6, d = ETANG.r + r(-0.5, 0.35), x = ETANG.x + Math.cos(a) * d, z = ETANG.z + Math.sin(a) * d, h = r(0.6, 1.05);
    if (Math.min(...RUISSEAUX.map((l) => loinDe(l, x, z))) < 1.6) continue;
    const y = hauteur(x, z);
    berge.push(uni(new THREE.ConeGeometry(0.028, h, 4).translate(x, y + h / 2, z), '#5a9c48', '#a8d676'));
    if (i % 3 === 0) berge.push(uni(new THREE.CapsuleGeometry(0.045, 0.14, 3, 7).translate(x + 0.05, y + h * 0.92, z), '#8a5a3a', '#a06d48'));
  }
  for (const [x, z, s] of [[-3.4, 1.6, 0.42], [-2.7, 2.3, 0.34], [-3.6, 2.6, 0.3], [2.4, -3.6, 0.4], [3.2, -3.1, 0.32]]) {
    berge.push(uni(new THREE.CylinderGeometry(s, s, 0.02, 14, 1, false, 0.3, 5.7).translate(ETANG.x + x, ETANG.eau + 0.03, ETANG.z + z), '#4f9e4b', '#79c26a'));
    if (s > 0.35) for (let k = 0; k < 6; k++) berge.push(uni(new THREE.SphereGeometry(0.09, 7, 5).scale(0.5, 0.4, 1).translate(0, 0.05, 0.09).rotateX(-0.5).rotateY(k * 1.047).translate(ETANG.x + x, ETANG.eau + 0.06, ETANG.z + z), '#ff9ec4', '#fff0f6'));
  }
  poser(fondre(berge), mat);

  // Clôture blanche tout autour
  const N = 112, RC = RAYON + 1.3, coin = (i: number) => {
    const a = (i / N) * Math.PI * 2, x = Math.cos(a) * RC, z = Math.sin(a) * RC;
    return new THREE.Vector3(x, hauteur(x, z), z);
  };
  for (let s = 0; s < 8; s++) {
    const bois: THREE.BufferGeometry[] = [];
    for (let i = (s * N) / 8; i < ((s + 1) * N) / 8; i++) {
      const p = coin(i), q = coin(i + 1), long = p.distanceTo(q);
      bois.push(new THREE.CylinderGeometry(0.06, 0.07, 1.1, 6).translate(p.x, p.y + 0.5, p.z));
      for (const y of [0.42, 0.8]) bois.push(new THREE.BoxGeometry(0.05, 0.12, long).lookAt(q.clone().sub(p)).translate((p.x + q.x) / 2, (p.y + q.y) / 2 + y, (p.z + q.z) / 2));
    }
    poser(uni(mergeGeometries(bois), '#e4d9cb', '#fffdf8'), mat);
  }

  // Arbres : ceux du pré, puis une couronne de bois derrière la clôture
  const lieux = new Map<THREE.BufferGeometry, THREE.Matrix4[]>();
  const planterUn = (g: THREE.BufferGeometry, x: number, z: number, s: number) => lieux.set(g, [...(lieux.get(g) ?? []), new THREE.Matrix4().compose(
    new THREE.Vector3(x, hauteur(x, z) - 0.05, z), new THREE.Quaternion().setFromAxisAngle(HAUT, r(0, 6)), new THREE.Vector3(s, s * r(0.95, 1.15), s))]);
  const modeles = { feuillu: [arbre(r, 1), arbre(r, 1)], sapin: [sapin(r, 11)], pommier: [pommier(r)] };
  ARBRES.forEach((a, i) => planterUn(modeles[a.genre][i % modeles[a.genre].length], a.x, a.z, a.s));
  const loin = [fondre([uni(new THREE.CylinderGeometry(0.15, 0.2, 1.4, 5).translate(0, 0.7, 0), '#7a4f35', '#94654a'),
    ...[[0, 2.2, 0, 1.05], [0.7, 1.7, 0.2, 0.7], [-0.65, 1.75, -0.2, 0.75]].map(([x, y, z, t]) => uni(new THREE.IcosahedronGeometry(t, 1).translate(x, y, z), '#4f9e4b', '#9bd46a'))]), sapin(r, 6)];
  for (let i = 0; i < 74; i++) {
    const a = i * 2.39996, d = r(37.5, 47);
    planterUn(loin[+(Math.sin(a) > r(-0.2, 1))], Math.cos(a) * d, Math.sin(a) * d, r(1.2, 2));
  }
  for (const [g, l] of lieux) planter(groupe, g, effacable, l);

  // Herbe et fleurs : un carré qui se déplace avec le cheval
  const { fleur, tige } = formeFleurLegere();
  const brins = formeTouffe();
  // Éclairée comme le sol, l'herbe s'y fond mieux
  brins.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(brins.attributes.position.count).fill([0, 1, 0]).flat(), 3));
  const herbe = new THREE.MeshLambertMaterial({ vertexColors: true });
  herbe.onBeforeCompile = (s) => {
    s.uniforms.uCentre = commun.centre;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uCentre;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       #ifdef USE_INSTANCING
         transformed *= smoothstep(${(HERBE / 2).toFixed(1)}, ${(HERBE / 2 - 3).toFixed(1)}, distance(instanceMatrix[3].xz, uCentre));
       #endif`,
    );
  };
  const semis = [
    { m: new THREE.InstancedMesh(brins, herbe, 780), n: 780, graine: 5, fleurs: false },
    { m: new THREE.InstancedMesh(fleur, herbe, 260), n: 260, graine: 6, fleurs: true },
    { m: new THREE.InstancedMesh(tige, herbe, 260), n: 260, graine: 6, fleurs: true },
  ].map((s) => {
    const h = des(s.graine);
    s.m.frustumCulled = false;
    s.m.receiveShadow = true;
    groupe.add(s.m);
    return { ...s, base: Array.from({ length: s.n }, () => [h(0, HERBE), h(0, HERBE), h(0, 6), h(0.75, 1.5) * (s.fleurs ? 1.45 : 1)]), case: new Int32Array(s.n * 2).fill(1e6) };
  });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), E = new THREE.Vector3(), C = new THREE.Color();
  const teintes = ['#ffffff', '#ffb3d1', '#ffe27a', '#c9b3ff', '#ff9e9e'];
  /** Y a-t-il de l'herbe ici ? Ni sur le chemin, ni dans l'eau, ni dans la grange. */
  const pousse = (x: number, z: number) =>
    !(Math.hypot(x, z) > 45 || ecart(x, z, ETANG.x, ETANG.z) < ETANG.r + 0.9 || ecart(x, z, GRANGE.x, GRANGE.z) < 3.4 || dansLeau(x, z) ||
      loinDe(CHEMIN, x, z) < 0.85 || loinDe(ALLEE, x, z) < 0.95 || RUISSEAUX.some((l) => loinDe(l, x, z) < 1.05) || SAUTS.some((s) => projeter(s.a, s.b, x, z).d < 0.4));
  /** Les fleurs poussent en taches de couleur. */
  const champ = (x: number, z: number) => Math.sin(x * 0.31 + 2) * Math.cos(z * 0.27) + 0.6 * Math.sin(x * 0.7 + z * 0.5);
  const semer = (cx: number, cz: number) => {
    for (const s of semis) {
      let change = 0;
      for (let i = 0; i < s.n; i++) {
        const [bx, bz, tour, taille] = s.base[i];
        const kx = Math.round((cx - bx) / HERBE), kz = Math.round((cz - bz) / HERBE);
        if (s.case[i * 2] === kx && s.case[i * 2 + 1] === kz) continue;
        s.case[i * 2] = kx;
        s.case[i * 2 + 1] = kz;
        const x = bx + kx * HERBE, z = bz + kz * HERBE, f = champ(x, z);
        const t = !pousse(x, z) || (s.fleurs && f < 0.1) ? 0 : taille;
        s.m.setMatrixAt(i, M.compose(V.set(x, hauteur(x, z), z), Q.setFromAxisAngle(HAUT, tour), E.setScalar(t)));
        if (s.fleurs) s.m.setColorAt(i, C.set(s.m.geometry === tige ? '#ffffff' : teintes[Math.floor((x * 0.11 + z * 0.07 + i * 0.13 + 40) % teintes.length)]));
        change++;
      }
      if (!change) continue;
      s.m.instanceMatrix.needsUpdate = true;
      if (s.m.instanceColor) s.m.instanceColor.needsUpdate = true;
    }
  };

  // L'arc-en-ciel : sept bandes, accrochées au ciel
  const arc = new THREE.RingGeometry(30, 37, 56, 7, 0, Math.PI), ac: number[] = [];
  const bandes = ['#b48cf2', '#7c8df5', '#62c3f7', '#7fdc83', '#ffe566', '#ffb057', '#ff7a7a'];
  const plate = arc.toNonIndexed(), pp = plate.attributes.position;
  for (let i = 0; i < pp.count; i += 3) {
    const rayon = (Math.hypot(pp.getX(i), pp.getY(i)) + Math.hypot(pp.getX(i + 1), pp.getY(i + 1)) + Math.hypot(pp.getX(i + 2), pp.getY(i + 2))) / 3;
    for (let k = 0; k < 3; k++) ac.push(...C.set(bandes[Math.min(6, Math.floor(rayon - 30))]).toArray());
  }
  plate.setAttribute('color', new THREE.Float32BufferAttribute(ac, 3));
  const matArc = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, fog: false, depthWrite: false, side: THREE.DoubleSide });
  const arcEnCiel = new THREE.Mesh(plate, matArc);
  arcEnCiel.visible = false;
  ciel.add(arcEnCiel);

  const soleil = creerLumieres(groupe);
  const versSoleil = soleil.position.clone();
  groupe.add(soleil.target);
  scene.add(groupe);

  return {
    groupe,
    soleil,
    fond: new THREE.Color('#5db4ec'),
    brume: new THREE.Fog('#cfeaf4', 22, 62),
    angles: [-Infinity, Infinity],
    hauteurs: [0, 1],
    avancer(t) {
      const dt = Math.min(0.3, t - commun.temps.value);
      commun.temps.value = t;
      nuages.rotation.y = t * 0.006;
      if (arcEnCiel.visible && matArc.opacity < 0.62) matArc.opacity += dt * 0.35;
    },
    densite(d) { for (const s of semis) s.m.count = Math.round(s.n * d); },
    suivre(p, cap, camera) {
      ciel.position.set(p.x, 0, p.z);
      soleil.position.copy(p).add(versSoleil);
      soleil.target.position.copy(p);
      const cx = p.x + Math.sin(cap) * 5, cz = p.z + Math.cos(cap) * 5;
      commun.centre.value.set(cx, cz);
      semer(cx, cz);
      camera.updateMatrixWorld();
      commun.cheval.value.set(p.x, p.y + 0.95, p.z).applyMatrix4(camera.matrixWorldInverse);
    },
    arcEnCiel(cap) {
      arcEnCiel.visible = cap !== null;
      matArc.opacity = 0;
      if (cap === null) return;
      arcEnCiel.position.set(Math.sin(cap) * 48, -6, Math.cos(cap) * 48);
      arcEnCiel.scale.set(1, 0.6, 1);
      arcEnCiel.rotation.y = cap + Math.PI;
    },
  };
}

/** Fleur simplifiée : on en voit des centaines à la fois. */
function formeFleurLegere() {
  const l: THREE.BufferGeometry[] = [], blanc = new THREE.Color('#ffffff'), jaune = new THREE.Color('#ffd24d');
  const tige = uni(new THREE.CylinderGeometry(0.008, 0.01, 0.2, 3, 1, true).translate(0, 0.1, 0), '#62a946');
  for (let i = 0; i < 5; i++) l.push(colorer(new THREE.OctahedronGeometry(0.046).scale(1, 0.4, 0.72).translate(0.046, 0, 0).rotateZ(0.3).rotateY((i / 5) * Math.PI * 2).translate(0, 0.205, 0), () => blanc));
  l.push(colorer(new THREE.OctahedronGeometry(0.036).scale(1, 0.7, 1).translate(0, 0.22, 0), () => jaune));
  return { fleur: mergeGeometries(l), tige };
}
