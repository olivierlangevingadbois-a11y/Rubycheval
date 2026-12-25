// Le pré fleuri : ciel, collines, clôture, arbres, herbe et nuages.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const CIEL_HAUT = '#5db4ec', CIEL_BAS = '#d8f1fb';

/** Hasard toujours identique, pour que le pré soit le même à chaque partie. */
export function des(graine: number) {
  let s = graine;
  return (a = 0, b = 1) => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return a + (s / 2 ** 32) * (b - a);
  };
}

const RAYON_PLAT = 4.5;
export function hauteurSol(x: number, z: number) {
  const d = Math.hypot(x, z);
  const loin = Math.min(1, Math.max(0, (d - RAYON_PLAT) / 14));
  return loin * loin * (1.5 + 1.3 * Math.sin(x * 0.13 + 1) * Math.cos(z * 0.11) + 0.7 * Math.sin(x * 0.24 + z * 0.19));
}

export function colorer(g: THREE.BufferGeometry, f: (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color) {
  const p = g.attributes.position, n = g.attributes.normal;
  const col = new Float32Array(p.count * 3);
  const vp = new THREE.Vector3(), vn = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) f(vp.fromBufferAttribute(p, i), vn.fromBufferAttribute(n, i)).toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export const uni = (g: THREE.BufferGeometry, bas: string, haut = bas) => {
  g.computeBoundingBox();
  const b = g.boundingBox!, a = new THREE.Color(bas), h = new THREE.Color(haut), c = new THREE.Color();
  return colorer(g, (p) => c.copy(a).lerp(h, (p.y - b.min.y) / (b.max.y - b.min.y || 1)));
};

export function arbre(r: ReturnType<typeof des>, detail = 2, teintes?: [string, string]) {
  const vert = teintes ?? (r() < 0.5 ? ['#4f9e4b', '#9bd46a'] : ['#3f9358', '#86cf7e']);
  const h = r(1.1, 1.6);
  const pieces = [uni(new THREE.CylinderGeometry(0.13, 0.2, h, 8).translate(0, h / 2, 0), '#7a4f35', '#94654a')];
  for (const [x, y, z, s] of [[0, 0.75, 0, 1], [0.62, 0.35, 0.15, 0.68], [-0.6, 0.4, -0.1, 0.72], [0.05, 0.3, 0.6, 0.66], [0, 0.35, -0.6, 0.64]]) {
    const g = new THREE.IcosahedronGeometry(0.95 * s, detail);
    pieces.push(uni(g.translate(x, h + y, z), vert[0], vert[1]));
  }
  return mergeGeometries(pieces.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => (g.deleteAttribute('uv'), g)));
}

/** Place des copies d'un modèle, par secteurs, pour ne pas dessiner ce qui est hors de l'écran. */
export function planter(groupe: THREE.Group, g: THREE.BufferGeometry, mat: THREE.Material, lieux: THREE.Matrix4[], couleurs?: THREE.Color[]) {
  const secteurs = new Map<number, number[]>();
  lieux.forEach((m, i) => {
    const s = Math.floor(((Math.atan2(m.elements[14], m.elements[12]) / Math.PI + 1) / 2) * 7.999);
    secteurs.set(s, [...(secteurs.get(s) ?? []), i]);
  });
  return [...secteurs.values()].map((liste) => {
    const m = new THREE.InstancedMesh(g, mat, liste.length);
    liste.forEach((i, k) => {
      m.setMatrixAt(k, lieux[i]);
      if (couleurs) m.setColorAt(k, couleurs[i]);
    });
    m.computeBoundingSphere();
    m.receiveShadow = true;
    m.userData.total = liste.length;
    groupe.add(m);
    return m;
  });
}

export function creerCiel(haut = CIEL_HAUT, bas = CIEL_BAS) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(60, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { haut: { value: new THREE.Color(haut) }, bas: { value: new THREE.Color(bas) } },
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying float h; uniform vec3 haut, bas;
        void main(){ gl_FragColor = vec4(mix(bas, haut, smoothstep(0.0, 0.55, h)), 1.);
          #include <colorspace_fragment>
        }`,
    }),
  );
}

export function formeTouffe() {
  const brin = (w: number, h: number, x: number, z: number, pli: number) =>
    new THREE.ConeGeometry(w, h, 3, 1, true).translate(0, h / 2, 0).applyMatrix4(new THREE.Matrix4().makeShear(0, 0, pli, 0, 0, 0)).translate(x, 0, z);
  return uni(mergeGeometries([brin(0.02, 0.17, 0, 0, 0.1), brin(0.018, 0.13, 0.04, 0.02, 0.4), brin(0.018, 0.14, -0.035, 0.015, -0.4), brin(0.016, 0.11, 0.0, -0.035, -0.1)]), '#6fb54c', '#c3ec86');
}

/** La fleur est blanche, pour prendre la couleur qu'on lui donne ; la tige reste verte. */
function formeFleur() {
  const petales: THREE.BufferGeometry[] = [];
  const blanc = new THREE.Color('#ffffff'), vert = new THREE.Color('#62a946'), jaune = new THREE.Color('#ffd24d');
  const tige = colorer(new THREE.CylinderGeometry(0.007, 0.009, 0.2, 5).translate(0, 0.1, 0), () => vert);
  for (let i = 0; i < 5; i++)
    petales.push(colorer(new THREE.SphereGeometry(0.036, 6, 4).scale(1, 0.4, 0.72).translate(0.042, 0, 0).rotateZ(0.3).rotateY((i / 5) * Math.PI * 2).translate(0, 0.205, 0), () => blanc));
  petales.push(colorer(new THREE.SphereGeometry(0.027, 6, 4).scale(1, 0.7, 1).translate(0, 0.216, 0), () => jaune));
  return { fleur: mergeGeometries(petales), tige };
}

export function creerNuages(r: ReturnType<typeof des>) {
  const matNuage = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: '#8fb4c9', emissiveIntensity: 0.5 });
  const nuages = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const boules = [0, 1, 2, 3].map((k) => new THREE.IcosahedronGeometry(r(0.9, 1.5) * (k === 1 ? 1.35 : 1), 1).scale(1.25, 0.78, 1).translate((k - 1.5) * 1.45, r(0, 0.35), r(-0.4, 0.4)));
    const m = new THREE.Mesh(uni(mergeGeometries(boules), '#dcebf4', '#ffffff'), matNuage);
    const a = (i / 9) * Math.PI * 2 + r(-0.2, 0.2);
    m.position.set(Math.cos(a) * 38, r(10, 17), Math.sin(a) * 38);
    m.lookAt(0, m.position.y, 0);
    m.scale.setScalar(r(0.9, 1.5));
    nuages.add(m);
  }
  return nuages;
}

export function creerLumieres(groupe: THREE.Group, l: { ciel?: string; sol?: string; force?: number; soleil?: string; forceSoleil?: number } = {}) {
  groupe.add(new THREE.HemisphereLight(l.ciel ?? '#dff1ff', l.sol ?? '#9fc47a', l.force ?? 1.75));
  const soleil = new THREE.DirectionalLight(l.soleil ?? '#fff0d6', l.forceSoleil ?? 2.5);
  soleil.position.set(3.4, 6, 3.2);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(1024, 1024);
  Object.assign(soleil.shadow.camera, { left: -1.9, right: 1.9, top: 2.2, bottom: -1.6, near: 1, far: 14 });
  soleil.shadow.bias = -0.0006;
  soleil.shadow.normalBias = 0.022;
  soleil.shadow.radius = 4;
  groupe.add(soleil);
  return soleil;
}

export interface Decor {
  groupe: THREE.Group;
  soleil: THREE.DirectionalLight;
  /** Plateau tournant sous le cheval : la vue ne bouge plus, c'est lui qui tourne. */
  plateau?: THREE.Object3D;
  avancer(t: number): void;
  /** Quantité d'herbe et de fleurs, de 0 à 1 (baisse si la tablette rame). */
  densite(d: number): void;
  fond: THREE.Color;
  brume: THREE.Fog;
  /** Jusqu'où la vue peut tourner autour du cheval, et monter (en radians). */
  angles: [number, number];
  hauteurs: [number, number];
}

export function construirePre(scene: THREE.Scene): Decor {
  const r = des(7);
  const groupe = new THREE.Group();

  groupe.add(creerCiel());

  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });

  // Sol
  const grille = new THREE.PlaneGeometry(100, 100, 60, 60).rotateX(-Math.PI / 2);
  const gp = grille.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, hauteurSol(gp.getX(i), gp.getZ(i)));
  grille.computeVertexNormals();
  const v1 = new THREE.Color('#86c95a'), v2 = new THREE.Color('#a5dc6c'), v3 = new THREE.Color('#6db458'), c = new THREE.Color();
  colorer(grille, (p) => {
    const b = 0.5 + 0.5 * Math.sin(p.x * 0.5 + Math.sin(p.z * 0.4) * 1.5);
    return c.copy(v1).lerp(v2, b).lerp(v3, Math.min(1, Math.max(0, p.y * 0.28)));
  });
  const terrain = new THREE.Mesh(grille, mat);
  terrain.receiveShadow = true;
  groupe.add(terrain);

  // Clôture blanche en arc, derrière le cheval
  const bois: THREE.BufferGeometry[] = [];
  const N = 40, RC = 7.2;
  const pos = (i: number) => {
    const a = (i / N) * Math.PI * 2;
    const x = Math.cos(a) * RC, z = Math.sin(a) * RC;
    return new THREE.Vector3(x, hauteurSol(x, z), z);
  };
  for (let i = 0; i < N; i++) {
    const p = pos(i), q = pos(i + 1);
    bois.push(new THREE.CapsuleGeometry(0.065, 0.95, 3, 8).translate(p.x, p.y + 0.42, p.z));
    for (const y of [0.42, 0.78]) {
      const g = new THREE.BoxGeometry(0.05, 0.12, p.distanceTo(q));
      g.lookAt(q.clone().sub(p));
      bois.push(g.translate((p.x + q.x) / 2, (p.y + q.y) / 2 + y, (p.z + q.z) / 2));
    }
  }
  const cloture = new THREE.Mesh(uni(mergeGeometries(bois), '#e4d9cb', '#fffdf8'), mat);
  cloture.castShadow = false;
  groupe.add(cloture);

  // Arbres
  const modeles = [arbre(r), arbre(r), arbre(r)];
  const places: THREE.Matrix4[][] = [[], [], []];
  for (let i = 0; i < 44; i++) {
    const a = i * 2.39996 + r(-0.2, 0.2), d = r(10.5, 30), s = r(0.95, 1.7);
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    places[i % 3].push(new THREE.Matrix4().compose(
      new THREE.Vector3(x, hauteurSol(x, z) - 0.05, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r(0, 6)),
      new THREE.Vector3(s, s * r(0.9, 1.15), s),
    ));
  }
  modeles.forEach((g, i) => planter(groupe, g, mat, places[i]));

  // Herbe et fleurs (instances)
  const touffe = formeTouffe(), { fleur, tige } = formeFleur();
  const semis: THREE.InstancedMesh[] = [];
  const semer = (g: THREE.BufferGeometry, n: number, dMin: number, dMax: number, taille: [number, number], teintes?: string[]) => {
    const q = new THREE.Quaternion(), haut = new THREE.Vector3(0, 1, 0);
    const lieux: THREE.Matrix4[] = [];
    for (let i = 0; i < n; i++) {
      const a = r(0, Math.PI * 2), d = Math.sqrt(r(dMin * dMin, dMax * dMax)), s = r(...taille);
      const px = Math.cos(a) * d, pz = Math.sin(a) * d;
      lieux.push(new THREE.Matrix4().compose(new THREE.Vector3(px, hauteurSol(px, pz), pz), q.setFromAxisAngle(haut, r(0, 6)), new THREE.Vector3(s, s, s)));
    }
    const couleurs = teintes && lieux.map((_, i) => c.set(teintes[i % teintes.length]).clone());
    semis.push(...planter(groupe, g, mat, lieux, couleurs));
    return lieux;
  };
  semer(touffe, 1500, 0.7, 11, [0.7, 1.5]);
  const lieux = semer(fleur, 230, 1.15, 10, [0.75, 1.35], ['#ffffff', '#ffb3d1', '#ffe27a', '#c9b3ff', '#ff9e9e']);
  semis.push(...planter(groupe, tige, mat, lieux)); // tiges toujours vertes

  const nuages = creerNuages(r);
  groupe.add(nuages);

  const soleil = creerLumieres(groupe);

  scene.add(groupe);
  return {
    groupe,
    soleil,
    fond: new THREE.Color(CIEL_HAUT),
    brume: new THREE.Fog('#cfeaf4', 16, 46),
    angles: [-Infinity, Infinity],
    hauteurs: [0.03, 0.62],
    avancer: (t) => { nuages.rotation.y = t * 0.006; },
    densite: (d) => { for (const m of semis) m.count = Math.round(m.userData.total * d); },
  };
}
