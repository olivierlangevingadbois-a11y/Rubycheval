// Dessine un lieu de balade : sol, eau, chemin, arbres, sauts, maison et arc-en-ciel.
// Le terrain dit où sont les choses, le paysage dit à quoi elles ressemblent.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { colorer, creerCiel, creerLumieres, creerNuages, des, planter, uni, type Decor } from '../monde/pre';
import { fondre, type Maison, type Paysage } from './paysages';
import { ALLEE, COTE, DEMI_RUISSEAU, EAU_MER, GRANGE, MAILLES, RAYON, ecart, loinDe, projeter, type P2, type Terrain } from './relief';

const HAUT = new THREE.Vector3(0, 1, 0);
const nu = (g: THREE.BufferGeometry) => {
  const h = g.index ? g.toNonIndexed() : g;
  h.deleteAttribute('uv');
  return h;
};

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
function ruban(hauteur: Terrain['hauteur'], ligne: P2[], profil: [number, string, number][], leve: number, ferme = false, r = des(3)) {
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

function construireSol(t: Terrain, p: Paysage) {
  const g = new THREE.PlaneGeometry(COTE, COTE, MAILLES, MAILLES).rotateX(-Math.PI / 2), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) q.setY(i, t.hauteur(q.getX(i) * 0.99999, q.getZ(i) * 0.99999));
  g.computeVertexNormals();
  const c = new THREE.Color();
  return colorer(g, (v) => p.sol(v, c, t));
}

function construireSauts({ sauts, rochers, hauteur }: Terrain, { barres, bois, mousse, rocher }: Paysage) {
  const l: THREE.BufferGeometry[] = [], q = new THREE.Quaternion(), dir = new THREE.Vector3();
  sauts.forEach((s, i) => {
    const long = ecart(...s.a, ...s.b), x = (s.a[0] + s.b[0]) / 2, z = (s.a[1] + s.b[1]) / 2;
    q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir.set(s.b[0] - s.a[0], 0, s.b[1] - s.a[1]).normalize());
    const mettre = (g: THREE.BufferGeometry) => l.push(nu(g.applyQuaternion(q).translate(x, hauteur(x, z), z)));
    if (s.genre === 'tronc') {
      const couche = (g: THREE.BufferGeometry) => g.rotateZ(Math.PI / 2).translate(0, 0.21, 0);
      mettre(couche(uni(new THREE.CylinderGeometry(0.24, 0.27, long, 12, 1, true), ...bois)));
      for (const e of [-1, 1]) {
        const r = e < 0 ? 0.24 : 0.27;
        mettre(couche(uni(new THREE.CylinderGeometry(r, r, 0.02, 12).translate(0, (-e * long) / 2, 0), '#e8c594')));
        mettre(couche(uni(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.035, 12).translate(0, (-e * long) / 2, 0), '#cf9f6c')));
      }
      mettre(uni(new THREE.CylinderGeometry(0.06, 0.08, 0.28, 7).rotateZ(-0.5).translate(0.5, 0.5, 0), ...bois));
      mettre(uni(new THREE.SphereGeometry(0.26, 10, 6).scale(1.4, 0.4, 0.8).translate(-0.4, 0.42, 0.02), ...mousse));
    } else {
      const teinte = barres[i % barres.length];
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
  for (const c of rochers) {
    const g = new THREE.IcosahedronGeometry(c.s, 2), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) p.setXYZ(i, ...v.fromBufferAttribute(p, i).multiplyScalar(1 + 0.09 * Math.sin(v.x * 9 + c.x) * Math.cos(v.z * 8)).toArray());
    g.computeVertexNormals();
    l.push(nu(uni(g.scale(1.2, 0.75, 1).rotateY(r(0, 6)).translate(c.x, hauteur(c.x, c.z) + c.s * 0.25, c.z), ...rocher)));
  }
  return mergeGeometries(l);
}

/** La maison du lieu : la grange rouge du pré, une cabane, un chalet… avec sa porte grande ouverte. */
function construireGrange({ hauteur }: Terrain, m: Maison) {
  const l: THREE.BufferGeometry[] = [], y0 = hauteur(GRANGE.x, GRANGE.z);
  const boite = (w: number, h: number, d: number, x: number, y: number, z: number, bas: string, haut = bas, rz = 0) => l.push(nu(uni(new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z), bas, haut)));
  const L = 4.6, P = 4.4, H = 2.5, F = 1.5;
  const mur = new THREE.Shape([[-L / 2, 0], [-0.95, 0], [-0.95, 2.1], [0.95, 2.1], [0.95, 0], [L / 2, 0], [L / 2, H], [0, H + F], [-L / 2, H]].map(([x, y]) => new THREE.Vector2(x, y)));
  l.push(nu(uni(new THREE.ExtrudeGeometry(mur, { depth: 0.12, bevelEnabled: false }).translate(0, 0, P / 2 - 0.12), ...m.murs)));
  const fond = new THREE.Shape([[-L / 2, 0], [L / 2, 0], [L / 2, H], [0, H + F], [-L / 2, H]].map(([x, y]) => new THREE.Vector2(x, y)));
  l.push(nu(uni(new THREE.ExtrudeGeometry(fond, { depth: 0.12, bevelEnabled: false }).translate(0, 0, -P / 2), ...m.murs)));
  for (const e of [-1, 1]) {
    boite(0.12, H, P, (e * L) / 2, H / 2, 0, ...m.cotes);
    const pente = Math.atan2(F, L / 2), long = Math.hypot(F, L / 2) + 0.45;
    const cx = Math.cos(pente) * (long / 2), cy = Math.sin(pente) * (long / 2);
    boite(long, 0.14, P + 0.6, e * cx, H + F + 0.08 - cy, 0, ...m.toit, -e * pente);
    // Liserés blancs, battants de porte et leurs croix
    boite(long, 0.16, 0.1, e * cx, H + F + 0.03 - cy, P / 2 + 0.32, m.lisere, m.lisere, -e * pente);
    boite(0.14, H, 0.14, (e * L) / 2, H / 2, P / 2, m.lisere);
    boite(0.14, 2.15, 0.08, e * 1.0, 1.07, P / 2 + 0.03, m.lisere);
    boite(0.92, 2.0, 0.08, e * 1.55, 1.0, P / 2 + 0.1, m.porte);
    for (const s of [-1, 1]) boite(0.1, 2.1, 0.05, e * 1.55, 1.0, P / 2 + 0.16, m.lisere, m.lisere, s * 0.42);
    for (const y of [0.06, 1.94]) boite(0.92, 0.1, 0.05, e * 1.55, y, P / 2 + 0.16, m.lisere);
  }
  boite(2.14, 0.14, 0.08, 0, 2.15, P / 2 + 0.03, m.lisere);
  boite(L - 0.2, 0.04, P - 0.2, 0, 0.03, 0, '#e2bd5c');
  boite(L - 0.3, H, 0.05, 0, H / 2, -P / 2 + 0.2, '#5d3a28', '#7c5138');
  for (const [x, y] of [[-1.3, 0.35], [-0.5, 0.35], [-0.9, 0.98]]) boite(0.76, 0.6, 0.6, x, y, -1.2, '#dcae45', '#f1cc6b');
  // Fenêtre ronde et fer à cheval porte-bonheur
  l.push(nu(uni(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 20).rotateX(Math.PI / 2).translate(0, H + 0.42, P / 2 + 0.03), m.lisere)));
  l.push(nu(uni(new THREE.TorusGeometry(0.2, 0.055, 8, 18, Math.PI * 1.45).rotateZ(-Math.PI * 1.225 - Math.PI).translate(0, H + 0.42, P / 2 + 0.09), '#ffc93d')));
  return mergeGeometries(l).rotateY(0.12).translate(GRANGE.x, y0 - 0.02, GRANGE.z);
}

/** Taille du carré d'herbe qui suit le cheval. */
const HERBE = 24;

export interface DecorBalade extends Decor {
  /** Recentre l'herbe, le ciel et la lumière autour du cheval. */
  suivre(cheval: THREE.Vector3, cap: number, camera: THREE.PerspectiveCamera): void;
  /** Fait apparaître l'arc-en-ciel dans cette direction. Sans direction, il disparaît. */
  arcEnCiel(cap: number | null): void;
}

/** Flocons ou feuilles qui tombent autour de la caméra, et reviennent par le haut. `temps` : l'horloge qui les fait bouger. */
export function creerChute({ n, teintes, taille, vitesse, vent, feuille }: NonNullable<Paysage['chute']>, temps = commun.temps, BOITE = [26, 11, 26]) {
  const r = des(12), g = new THREE.BufferGeometry(), c = new THREE.Color();
  g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => r(0, BOITE[i % 3])), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, (_, i) => c.set(teintes[i % teintes.length]).toArray()).flat(), 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTemps: temps, uOeil: { value: new THREE.Vector3() }, uTaille: { value: 1 } },
    vertexShader: `uniform float uTemps, uTaille; uniform vec3 uOeil; attribute vec3 color; varying vec4 vC; varying float vTour;
      void main() {
        vec3 b = vec3(${BOITE.map((x) => x.toFixed(1)).join(',')});
        float k = fract(position.x * 7.3), t = uTemps * (0.7 + 0.6 * k);
        vec3 p = position + vec3(sin(t * 1.3 + position.z * 3.0) * ${vent.toFixed(2)}, -t * ${vitesse.toFixed(2)}, cos(t * 1.1 + position.x * 2.0) * ${vent.toFixed(2)});
        p = mod(p - uOeil + b * 0.5, b) - b * 0.5;
        vec4 v = viewMatrix * vec4(p + uOeil, 1.0);
        gl_Position = projectionMatrix * v;
        gl_PointSize = uTaille * ${taille.toFixed(3)} * (0.7 + k) / -v.z;
        vTour = t * 2.2 + k * 6.3;
        vC = vec4(color, smoothstep(1.6, 3.2, -v.z) * smoothstep(13.0, 9.0, length(p)));
      }`,
    fragmentShader: `varying vec4 vC; varying float vTour;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        ${feuille ? 'p = vec2(p.x * cos(vTour) + p.y * sin(vTour), (p.y * cos(vTour) - p.x * sin(vTour)) * (2.0 + sin(vTour * 1.7)));' : ''}
        gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(0.5, 0.36, length(p)));
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Points(g, mat), ecran = new THREE.Vector2();
  m.frustumCulled = false;
  m.renderOrder = 5;
  m.onBeforeRender = (rendu, _s, camera) => {
    mat.uniforms.uOeil.value.setFromMatrixPosition(camera.matrixWorld);
    mat.uniforms.uTaille.value = rendu.getDrawingBufferSize(ecran).y * camera.projectionMatrix.elements[5] * 0.5;
    mat.uniformsNeedUpdate = true;
  };
  return m;
}

export function construireDecor(scene: THREE.Scene, t: Terrain, p: Paysage): DecorBalade {
  const { hauteur, etang } = t;
  const r = des(31), groupe = new THREE.Group(), ciel = new THREE.Group();
  const nuages = creerNuages(r);
  ciel.add(creerCiel(...p.ciel), nuages);
  if (p.horizon) ciel.add(new THREE.Mesh(p.horizon(r), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })));
  groupe.add(ciel);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), effacable = matiereEffacable();
  const poser = (g: THREE.BufferGeometry, m: THREE.Material, ordre = 0) => {
    const o = new THREE.Mesh(g, m);
    o.receiveShadow = true;
    o.renderOrder = ordre;
    groupe.add(o);
    return o;
  };
  poser(construireSol(t, p), mat);

  // Chemin de terre, bords de sable et ombres rondes sous les arbres : posés sur l'herbe
  const [bord, milieu] = p.chemin, [rivage, lit] = p.rive;
  const terre = (d: number): [number, string, number][] => [[-d - 0.35, bord, 0], [-d, bord, 0.9], [0, milieu, 1], [d, bord, 0.9], [d + 0.35, bord, 0]];
  const plats = [ruban(hauteur, t.chemin, terre(0.62), 0.012, true), ruban(hauteur, ALLEE, terre(0.7), 0.014)];
  const rive = DEMI_RUISSEAU + 0.22;
  for (const l of t.ruisseaux) plats.push(ruban(hauteur, l, [[-rive - 0.3, rivage, 0], [-rive, rivage, 1], [0, lit, 1], [rive, rivage, 1], [rive + 0.3, rivage, 0]], 0.018));
  const ombre = (x: number, z: number, taille: number) => {
    const pos = [x, hauteur(x, z) + 0.035, z], col = [...p.ombre, 0.42], ind: number[] = [], N = 14;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, px = x + Math.cos(a) * taille, pz = z + Math.sin(a) * taille;
      pos.push(px, hauteur(px, pz) + 0.035, pz);
      col.push(...p.ombre, 0);
      ind.push(0, ((i + 1) % N) + 1, i + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    g.setIndex(ind);
    g.computeVertexNormals();
    return g;
  };
  for (const a of t.arbres) plats.push(ombre(a.x - 0.25, a.z - 0.25, (a.genre === 'sapin' ? 1.35 : 1.75) * a.s));
  for (const c of t.rochers) plats.push(ombre(c.x, c.z, c.s * 1.6));
  for (const o of t.objets) plats.push(ombre(o.x, o.z, o.r * 1.25));
  poser(mergeGeometries(plats), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), 1);

  // L'eau, avec des reflets qui bougent ; sur la glace, ils restent en place
  let vagues: THREE.Mesh | null = null;
  const eau = new THREE.MeshLambertMaterial({ color: p.eau, transparent: true, opacity: 0.86, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  eau.onBeforeCompile = (s) => {
    s.uniforms.uTemps = etang?.glace ? { value: 3 } : commun.temps;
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
  const nappes: THREE.BufferGeometry[] = [];
  if (etang) nappes.push(plan(new THREE.CircleGeometry(etang.r + (etang.glace ? 0.2 : 1.1), 40).rotateX(-Math.PI / 2).translate(etang.x, etang.eau, etang.z)));
  // Le ruisseau s'arrête en entrant dans l'étang
  for (const l of t.ruisseaux) nappes.push(plan(ruban(hauteur, l.filter(([x, z]) => t.loinEtang(x, z) > -0.6), [[-DEMI_RUISSEAU, '#fff', 1], [DEMI_RUISSEAU, '#fff', 1]], 0.03)));
  if (t.plan.mer !== null) {
    const mer = t.plan.mer;
    nappes.push(plan(new THREE.PlaneGeometry(220, 110).rotateX(-Math.PI / 2).translate(0, EAU_MER, mer + 51)));
    // L'écume, là où l'eau s'arrête : deux lignes blanches qui vont et viennent
    const surEau = (x: number, z: number) => Math.max(hauteur(x, z), EAU_MER);
    const lignes = [0, 0.9].map((loin, k) => ruban(surEau, Array.from({ length: 90 }, (_, i): P2 => {
      const x = -54 + (i * 108) / 89;
      let z = mer - 6;
      while (hauteur(x, z) > EAU_MER && z < 40) z += 0.1;
      return [x, z + loin + 0.25 * Math.sin(i * 0.9)];
    }), [[-0.42, '#ffffff', 0], [-0.05, '#ffffff', 0.8 - k * 0.4], [0.12, '#ffffff', 0.95 - k * 0.4], [0.32, '#ffffff', 0]], 0.03));
    vagues = poser(mergeGeometries(lignes), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 }), 3);
  }
  poser(mergeGeometries(nappes.map(nu)), eau, 2);

  poser(construireSauts(t, p), mat).castShadow = false;
  poser(construireGrange(t, p.maison), effacable);
  if (t.objets.length) poser(mergeGeometries(t.objets.map((o) => p.objets[o.genre]().scale(o.s, o.s, o.s).rotateY(o.tour ?? 0).translate(o.x, hauteur(o.x, o.z) - 0.02, o.z))), effacable);

  // Roseaux et nénuphars
  if (p.roseaux && etang) {
    const berge: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 26; i++) {
      const a = 0.5 + r(0, 1.5) + (i % 2) * 2.6, d = etang.r + r(-0.5, 0.35), x = etang.x + Math.cos(a) * d, z = etang.z + Math.sin(a) * d, h = r(0.6, 1.05);
      if (Math.min(...t.ruisseaux.map((l) => loinDe(l, x, z))) < 1.6) continue;
      const y = hauteur(x, z);
      berge.push(uni(new THREE.ConeGeometry(0.028, h, 4).translate(x, y + h / 2, z), '#5a9c48', '#a8d676'));
      if (i % 3 === 0) berge.push(uni(new THREE.CapsuleGeometry(0.045, 0.14, 3, 7).translate(x + 0.05, y + h * 0.92, z), '#8a5a3a', '#a06d48'));
    }
    for (const [x, z, s] of [[-3.4, 1.6, 0.42], [-2.7, 2.3, 0.34], [-3.6, 2.6, 0.3], [2.4, -3.6, 0.4], [3.2, -3.1, 0.32]]) {
      berge.push(uni(new THREE.CylinderGeometry(s, s, 0.02, 14, 1, false, 0.3, 5.7).translate(etang.x + x, etang.eau + 0.03, etang.z + z), '#4f9e4b', '#79c26a'));
      if (s > 0.35) for (let k = 0; k < 6; k++) berge.push(uni(new THREE.SphereGeometry(0.09, 7, 5).scale(0.5, 0.4, 1).translate(0, 0.05, 0.09).rotateX(-0.5).rotateY(k * 1.047).translate(etang.x + x, etang.eau + 0.06, etang.z + z), '#ff9ec4', '#fff0f6'));
    }
    poser(fondre(berge), mat);
  }

  // Clôture tout autour
  const N = 112, RC = RAYON + 1.3, coin = (i: number) => {
    const a = (i / N) * Math.PI * 2, x = Math.cos(a) * RC, z = Math.sin(a) * RC;
    return new THREE.Vector3(x, hauteur(x, z), z);
  };
  if (p.cloture) for (let s = 0; s < 8; s++) {
    const bois: THREE.BufferGeometry[] = [];
    for (let i = (s * N) / 8; i < ((s + 1) * N) / 8; i++) {
      const a = coin(i), b = coin(i + 1), long = a.distanceTo(b);
      bois.push(new THREE.CylinderGeometry(0.06, 0.07, 1.1, 6).translate(a.x, a.y + 0.5, a.z));
      for (const y of [0.42, 0.8]) bois.push(new THREE.BoxGeometry(0.05, 0.12, long).lookAt(b.clone().sub(a)).translate((a.x + b.x) / 2, (a.y + b.y) / 2 + y, (a.z + b.z) / 2));
    }
    poser(uni(mergeGeometries(bois), ...p.cloture), mat);
  }

  // Arbres : ceux du lieu, puis une couronne de bois tout autour
  const lieux = new Map<THREE.BufferGeometry, THREE.Matrix4[]>();
  const planterUn = (g: THREE.BufferGeometry, x: number, z: number, s: number) => lieux.set(g, [...(lieux.get(g) ?? []), new THREE.Matrix4().compose(
    new THREE.Vector3(x, hauteur(x, z) - 0.05, z), new THREE.Quaternion().setFromAxisAngle(HAUT, r(0, 6)), new THREE.Vector3(s, s * r(0.95, 1.15), s))]);
  const modeles = p.arbres(r);
  t.arbres.forEach((a, i) => planterUn(modeles[a.genre][i % modeles[a.genre].length], a.x, a.z, a.s));
  const loin = p.lointains(r);
  for (let i = 0; i < 74; i++) {
    const a = i * 2.39996, d = r(37.5, 47), x = Math.cos(a) * d, z = Math.sin(a) * d;
    const genre = Math.sin(a) > r(-0.2, 1) ? loin.length - 1 : i % Math.max(1, loin.length - 1);
    if (t.versMer(x, z) < -3) planterUn(loin[genre], x, z, r(1.2, 2));
  }
  for (const [g, l] of lieux) planter(groupe, g, effacable, l);

  // Herbe et fleurs : un carré qui se déplace avec le cheval
  const { brin: brins, fleur, tige } = p;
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
    ...(tige ? [{ m: new THREE.InstancedMesh(tige, herbe, 260), n: 260, graine: 6, fleurs: true }] : []),
  ].map((s) => {
    const h = des(s.graine);
    s.m.frustumCulled = false;
    s.m.receiveShadow = true;
    groupe.add(s.m);
    return { ...s, base: Array.from({ length: s.n }, () => [h(0, HERBE), h(0, HERBE), h(0, 6), h(0.75, 1.5) * (s.fleurs ? 1.45 : 1)]), case: new Int32Array(s.n * 2).fill(1e6) };
  });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), E = new THREE.Vector3(), C = new THREE.Color();
  const { teintes } = p;
  /** Y a-t-il de l'herbe ici ? Ni sur le chemin, ni dans l'eau, ni dans la grange. */
  const pousse = (x: number, z: number, fleur: boolean) =>
    !(Math.hypot(x, z) > 45 || t.loinEtang(x, z) < 0.9 || ecart(x, z, GRANGE.x, GRANGE.z) < 3.4 || t.dansLeau(x, z) || loinDe(t.chemin, x, z) < 0.85 || loinDe(ALLEE, x, z) < 0.95 ||
      t.loinRuisseau(x, z) < 1.05 || t.sauts.some((s) => projeter(s.a, s.b, x, z).d < 0.4) || t.objets.some((o) => ecart(x, z, o.x, o.z) < o.r)) && (p.pousse?.(x, z, fleur, t) ?? true);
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
        const grand = !pousse(x, z, s.fleurs) || (s.fleurs && f < p.rare) ? 0 : taille;
        s.m.setMatrixAt(i, M.compose(V.set(x, hauteur(x, z), z), Q.setFromAxisAngle(HAUT, tour), E.setScalar(grand)));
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

  if (p.chute) groupe.add(creerChute(p.chute));

  const soleil = creerLumieres(groupe, p.lumiere);
  const versSoleil = soleil.position.clone();
  groupe.add(soleil.target);
  scene.add(groupe);

  return {
    groupe,
    soleil,
    fond: new THREE.Color(p.ciel[0]),
    brume: new THREE.Fog(...p.brume),
    angles: [-Infinity, Infinity],
    hauteurs: [0, 1],
    avancer(temps) {
      const dt = Math.min(0.3, temps - commun.temps.value);
      commun.temps.value = temps;
      nuages.rotation.y = temps * 0.006;
      vagues?.position.setZ(Math.sin(temps * 0.8) * 0.28);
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
