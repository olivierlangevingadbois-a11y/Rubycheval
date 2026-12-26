// La cour de l'écurie : un box par cheval, chacun avec sa porte de couleur. Les chevaux sortent
// la tête et regardent Ruby. Elle en touche un pour aller le voir.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { monterBete, type Corps } from '../balade/charger';
import { Animateur } from '../cheval/animer';
import { construireCheval, type Cheval } from '../cheval/construire';
import { Petit } from '../cheval/petit';
import type { Apparence } from '../data/robes';
import { MAX_CHEVAUX } from '../model/ecurie';
import type { IdDecor } from '../model/saison';
import type { Numero } from '../model/spectacle';
import { brouette, creerObjet } from '../soins/objets';
import { rangeeCocardes } from '../spectacle/cocarde';
import { AMBIANCES, decorerFacade, JOUR, type Decoration } from './fetes';
import { creerCiel, creerNuages, des, formeTouffe, planter, uni, type Decor } from './pre';

const PAS = 1.32, OUVERTURE = 0.98, PORTE = 0.86, HAUT = 2.12, MUR = 2.75;
const ROUGES = ['#cf5a4e', '#c8534a', '#d4634f', '#c55048'];
/** Une couleur par box : Ruby retrouve son cheval sans lire. */
export const COULEURS_BOX = ['#f58cb8', '#ffc94a', '#62b6f2', '#7fcf74', '#a988ea', '#ff9d57'];

interface Habitant { cle: string; cheval: Cheval; vie: Animateur; rubans: THREE.Group }

export interface Cour extends Decor {
  /** Installe les chevaux dans leur box, dans l'ordre. Le poulain attend devant le `box` de sa maman. */
  loger(looks: (Apparence & { rubans?: Numero[] })[], bebe: { look: Apparence; box: number } | null): void;
  /** Montre les `n` premiers box. */
  cadrer(camera: THREE.PerspectiveCamera, n: number): void;
  vivre(dt: number, regard: THREE.Vector3): void;
  /** Où afficher ce qui va avec un box : le milieu de sa porte, et le haut de son ouverture. */
  reperes(i: number): { porte: THREE.Vector3; haut: THREE.Vector3; demi: number };
  /** Installe le décor d'une fête, ou le range. */
  decorer(id: IdDecor): void;
  /** Le décor touché réagit. */
  toucher(rayon: THREE.Ray): ReturnType<Decoration['toucher']>;
  /** Le décor installé, et ce qu'on peut y toucher (pour les essais). */
  fete(): IdDecor | null;
  surprises(): Decoration['surprises'];
  /** Où est le poulain. */
  bebe(): { pieds: THREE.Vector3; tete: THREE.Vector3; demi: number };
}

export function construireCour(scene: THREE.Scene): Cour {
  const r = des(33);
  const groupe = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const tout: THREE.BufferGeometry[] = [];
  const boite = (w: number, h: number, d: number, x: number, y: number, z: number, bas: string, haut = bas, tour = 0) => {
    const g = uni(new THREE.BoxGeometry(w, h, d).rotateZ(tour).translate(x, y, z), bas, haut);
    tout.push(g);
    return g;
  };
  const X0 = -PAS / 2 - 0.55, X1 = (MAX_CHEVAUX - 0.5) * PAS + 0.55, L = X1 - X0, CX = (X0 + X1) / 2;
  const creme = '#f6e7cf', blanc = '#fffaf0';

  // La façade en planches rouges, percée d'une ouverture par box
  const dansBox = (x: number) => Math.abs(x - Math.round(x / PAS) * PAS) < OUVERTURE / 2 - 0.02 && x > -PAS / 2 && x < X1 - 0.55;
  for (let x = X0; x < X1 - 0.02; x += 0.165) {
    const c = ROUGES[Math.floor(r(0, 4))], m = x + 0.0825, z = r(-0.008, 0.008);
    if (dansBox(m)) boite(0.165, MUR - HAUT, 0.08, m, (MUR + HAUT) / 2, z, c);
    else boite(0.165, MUR, 0.08, m, MUR / 2, z, c);
  }
  // Intérieur des box, sombre et chaud
  boite(L, MUR, 0.06, CX, MUR / 2, -2.3, '#4c3022', '#6b452f');
  for (let i = 0; i <= MAX_CHEVAUX; i++) boite(0.08, 1.7, 2.2, (i - 0.5) * PAS, 0.85, -1.15, '#5b3a28', '#7a4f36');
  const socles = ['#cfc4b8', '#bfb3a7', '#d8cfc4'];
  for (let i = 0; i < MAX_CHEVAUX; i++) {
    const x = i * PAS, d = OUVERTURE / 2, c = COULEURS_BOX[i];
    // Encadrement blanc
    for (const s of [-1, 1]) boite(0.085, HAUT + 0.04, 0.13, x + s * (d + 0.02), HAUT / 2, 0.02, creme, blanc);
    boite(OUVERTURE + 0.22, 0.1, 0.15, x, HAUT + 0.03, 0.03, creme, blanc);
    // La porte basse, à la couleur du box
    for (let k = 0; k < 6; k++) boite(OUVERTURE / 6 - 0.006, PORTE, 0.05, x - d + (k + 0.5) * (OUVERTURE / 6), PORTE / 2 + 0.03, 0.05, c);
    boite(OUVERTURE, 0.085, 0.09, x, PORTE - 0.01, 0.055, creme, blanc);
    boite(OUVERTURE, 0.085, 0.09, x, 0.08, 0.055, creme, blanc);
    for (const s of [-1, 1]) boite(0.075, PORTE - 0.1, 0.085, x + s * (d - 0.045), PORTE / 2 + 0.03, 0.055, creme, blanc);
    // Pots de fleurs entre les box
    if (i) {
      const px = x - PAS / 2;
      tout.push(uni(new THREE.CylinderGeometry(0.115, 0.08, 0.2, 14).translate(px, 0.1, 0.24), '#c8693f', '#e08a56'));
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4, q = 0.035 + 0.012 * k;
        tout.push(uni(new THREE.IcosahedronGeometry(k < 5 ? 0.075 : 0.05, 1).translate(px + Math.cos(a) * q, 0.25 + 0.012 * (k % 4) * 2, 0.24 + Math.sin(a) * q), k < 5 ? '#57a94e' : ['#ff8fc0', '#fff', '#ffd34d', '#c9a3ff'][k % 4]));
      }
    }
  }
  for (let x = X0 - 0.02; x < X1; x += 0.3) boite(0.29, 0.13, 0.12, x + 0.15, 0.04, -0.01, socles[Math.floor(r(0, 3))]);
  for (const x of [X0, X1]) boite(0.16, MUR, 0.18, x, MUR / 2, 0, creme, blanc);

  // Le toit, en rangées de tuiles
  const tuiles = ['#7c8fc4', '#6f82b8', '#8a9ccf', '#7587bd'];
  for (let k = 0; k < 8; k++)
    for (let x = X0 - 0.35 + (k % 2) * 0.17; x < X1 + 0.3; x += 0.34)
      tout.push(uni(new THREE.BoxGeometry(0.33, 0.05, 0.36).rotateX(0.62).translate(x + 0.16, 2.72 + k * 0.185, 0.42 - k * 0.265), tuiles[Math.floor(r(0, 4))]));
  boite(L + 0.8, 0.13, 0.08, CX, 2.63, 0.56, creme, blanc);
  tout.push(uni(new THREE.CylinderGeometry(0.09, 0.09, L + 0.7, 10).rotateZ(Math.PI / 2).translate(CX, 4.22, -1.62), '#5f72a8', '#8a9ccf'));
  boite(L + 0.4, 1.4, 0.06, CX, 3.4, -1.8, '#6f82b8');

  // Des fanions sous le toit, quand il n'y a pas de fête
  const fanions: THREE.BufferGeometry[] = [];
  const teintes = ['#f4697b', '#fba352', '#fbdc5c', '#74cf7a', '#5fb0ee', '#a57be0'];
  for (let i = 0, x = X0; x < X1; x += 0.27, i++) {
    const f = new THREE.Shape([new THREE.Vector2(-0.1, 0), new THREE.Vector2(0.1, 0), new THREE.Vector2(0, -0.2)]);
    fanions.push(uni(new THREE.ShapeGeometry(f).translate(x + 0.13, 2.56 - 0.1 * Math.abs(Math.sin(((x - X0) * Math.PI) / (PAS * 1.5))), 0.6), teintes[i % 6]).toNonIndexed());
  }

  // Dans la cour : du foin, une clôture, et des arbres derrière
  const botte = (x: number, y: number, z: number, tour: number) => {
    const g = [uni(new THREE.BoxGeometry(0.85, 0.42, 0.5), '#d4a944', '#efcf72')];
    for (const s of [-0.24, 0.24]) g.push(uni(new THREE.BoxGeometry(0.035, 0.43, 0.51).translate(s, 0, 0), '#c25a58'));
    tout.push(mergeGeometries(g).rotateY(tour).translate(x, y, z));
  };
  botte(-1.75, 0.21, 0.55, 0.25);
  botte(-1.95, 0.63, 0.5, 0.1);
  botte(X1 + 0.75, 0.21, 0.5, -0.2);
  for (const [s, x0] of [[-1, X0 - 0.1], [1, X1 + 0.1]] as const)
    for (let k = 0; k < 7; k++) {
      const x = x0 + s * (0.5 + k * 1.1);
      boite(0.12, 0.95, 0.12, x, 0.47, -0.5, creme, blanc);
      for (const y of [0.42, 0.76]) boite(1.1, 0.09, 0.05, x + s * 0.55, y, -0.5, creme, blanc);
    }

  const batiment = new THREE.Mesh(mergeGeometries(tout.map((g) => (g.deleteAttribute('uv'), g.index ? g.toNonIndexed() : g))), mat);
  batiment.castShadow = batiment.receiveShadow = true;
  const ligneFanions = new THREE.Mesh(mergeGeometries(fanions), mat);
  const arbres = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  const planterArbres = (formes: THREE.BufferGeometry[]) => {
    arbres.geometry.dispose();
    arbres.geometry = mergeGeometries([[-3.4, -3.4, 1.25], [-5.6, -2.2, 1], [-1.1, -5.4, 1.7], [2.4, -6, 1.9], [5.4, -5.6, 1.7], [9.6, -3.2, 1.3], [11.8, -2.4, 1.05]].map(([x, z, s], i) => formes[i % formes.length].clone().scale(s, s, s).translate(x, 0, z)));
  };
  groupe.add(batiment, ligneFanions, arbres);

  // Les volets des box vides
  const volets = Array.from({ length: MAX_CHEVAUX }, (_, i) => {
    const g: THREE.BufferGeometry[] = [], h = HAUT - PORTE - 0.02, y = PORTE + 0.02 + h / 2;
    for (let k = 0; k < 6; k++) g.push(uni(new THREE.BoxGeometry(OUVERTURE / 6 - 0.006, h, 0.05).translate(-OUVERTURE / 2 + (k + 0.5) * (OUVERTURE / 6), y, 0.03), COULEURS_BOX[i]));
    for (const s of [-1, 1]) g.push(uni(new THREE.BoxGeometry(OUVERTURE, 0.08, 0.08).translate(0, y + s * (h / 2 - 0.04), 0.04), creme, blanc));
    g.push(uni(new THREE.BoxGeometry(0.075, h * 1.18, 0.07).rotateZ(0.66).translate(0, y, 0.04), creme, blanc));
    const m = new THREE.Mesh(mergeGeometries(g), mat);
    m.position.x = i * PAS;
    m.receiveShadow = true;
    groupe.add(m);
    return m;
  });

  // Le sol : du sable devant les box, de l'herbe plus loin
  const sol = new THREE.PlaneGeometry(44, 30, 88, 60).rotateX(-Math.PI / 2).translate(CX, 0, 1);
  const p = sol.attributes.position, col = new Float32Array(p.count * 3);
  sol.setAttribute('color', new THREE.BufferAttribute(col, 3));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, z < -6 ? Math.min(3, ((-6 - z) ** 2) * 0.05) * (1 + 0.4 * Math.sin(x * 0.4)) : 0);
  }
  sol.computeVertexNormals();
  const peindreSol = (t: typeof JOUR.sol) => {
    const [sable, ombre, herbe, loin] = [t.sable, t.ombre, t.herbe, t.loin].map((x) => new THREE.Color(x)), c = new THREE.Color(), d = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), bord = Math.sin(x * 0.9) * 0.3 + Math.sin(x * 2.3 + 1) * 0.12;
      const cour = THREE.MathUtils.smoothstep(z, -1.4, -0.4) * (1 - THREE.MathUtils.smoothstep(z, 2.7 + bord, 3.4 + bord)) * (1 - THREE.MathUtils.smoothstep(Math.abs(x - CX), L / 2 + 0.9, L / 2 + 1.7));
      c.copy(herbe).lerp(loin, 0.5 + 0.5 * Math.sin(x * 0.7 + z * 0.5)).lerp(d.copy(ombre).lerp(sable, 0.5 + 0.5 * Math.sin(x * 2.1 + z * 3.3)), cour).toArray(col, i * 3);
    }
    sol.attributes.color.needsUpdate = true;
  };
  const terre = new THREE.Mesh(sol, mat);
  terre.receiveShadow = true;
  groupe.add(terre);

  const q = new THREE.Quaternion(), haut = THREE.Object3D.DEFAULT_UP, lieux: THREE.Matrix4[] = [], fleurs: THREE.Matrix4[] = [];
  while (lieux.length < 420) {
    const x = r(-7, 13.5), z = r(-1.2, 6), dedans = z > -0.7 && z < 3.3 && Math.abs(x - CX) < L / 2 + 1.5;
    if (dedans || (z < 0.2 && x > X0 && x < X1)) continue;
    const s = r(0.7, 1.4), m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(haut, r(0, 6)), new THREE.Vector3(s, s, s));
    lieux.push(m);
    if (lieux.length % 5 === 0) fleurs.push(m);
  }
  const matHerbe = new THREE.MeshLambertMaterial({ vertexColors: true });
  const touffes = planter(groupe, formeTouffe(), matHerbe, lieux);
  const petale = uni(new THREE.IcosahedronGeometry(0.05, 1).scale(1, 0.6, 1).translate(0, 0.17, 0), '#ffffff');
  const boutons = planter(groupe, petale, mat, fleurs, fleurs.map((_, i) => new THREE.Color(['#ff9ec4', '#ffffff', '#ffd95a', '#c9b3ff'][i % 4])));
  const ciel = creerCiel();
  groupe.add(ciel);
  const nuages = creerNuages(r);
  groupe.add(nuages);

  const voute = new THREE.HemisphereLight(), soleil = new THREE.DirectionalLight();
  groupe.add(voute);
  soleil.position.set(CX + 4, 7, 6.5);
  soleil.target.position.set(CX, 0.6, 0);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 1024);
  Object.assign(soleil.shadow.camera, { left: -6.4, right: 6.4, top: 4, bottom: -2.8, near: 1, far: 18 });
  soleil.shadow.bias = -0.0008;
  soleil.shadow.normalBias = 0.03;
  soleil.shadow.radius = 3;
  soleil.shadow.autoUpdate = false; // les chevaux bougent à peine : une image sur trois suffit
  groupe.add(soleil, soleil.target);
  // Une lumière douce de face, pour bien voir les têtes à l'ombre du toit
  const face = new THREE.DirectionalLight('#fff4e4', 0.7);
  face.position.set(0, 1.5, 8);
  groupe.add(face);

  // Quelques objets familiers, et des canards qui se promènent
  const b = brouette();
  b.position.set(-1.5, 0, 1.25);
  b.rotation.y = 0.6;
  const seau = creerObjet('eau');
  seau.position.set(-1.25, 0, 0.75);
  groupe.add(b, seau);
  let canards: { corps: Corps; pas: number }[] = [];

  scene.add(groupe);
  let habitants: Habitant[] = [];
  let petit: Petit | null = null, clePetit = '';
  const place = new THREE.Vector3();
  let visibles = 3, temps = 0, images = 0;
  const fond = new THREE.Color(), brume = new THREE.Fog('#ffffff', 26, 60);

  // Le décor de fête : il change aussi le ciel, la lumière, le sol et les arbres
  let fete: Decoration | null = null, grand: THREE.Group | null = null, quantite = 1, avant = 0;
  let montre: IdDecor | null = null;
  const decorer = (id: IdDecor) => {
    if (id === montre) return;
    montre = id;
    fete?.liberer();
    fete = grand = null;
    const a = id === 'aucun' ? JOUR : AMBIANCES[id], { haut: h, bas: b } = ciel.material.uniforms;
    h.value.set(a.ciel[0]);
    b.value.set(a.ciel[1]);
    fond.set(a.ciel[0]);
    brume.color.set(a.brume);
    voute.color.set(a.lumiere[0]);
    voute.groundColor.set(a.lumiere[1]);
    voute.intensity = a.lumiere[2];
    soleil.color.set(a.lumiere[3]);
    soleil.intensity = a.lumiere[4];
    peindreSol(a.sol);
    planterArbres(a.arbres(des(33)));
    for (const m of touffes) m.visible = !!a.herbe;
    for (const m of boutons) m.visible = a.fleurs;
    matHerbe.color.setRGB(...(a.herbe ?? [1, 1, 1]));
    ligneFanions.visible = id === 'aucun';
    if (id === 'aucun') return;
    fete = decorerFacade(id, { boxes: Array.from({ length: MAX_CHEVAUX }, (_, i) => i * PAS), pas: PAS, x0: X0, x1: X1, linteau: HAUT + 0.03, ouverture: OUVERTURE });
    grand = fete.grand();
    fete.compagnon().position.set(-0.72, 0, 0.8);
    fete.densite(quantite);
    groupe.add(fete.groupe);
  };
  decorer('aucun');

  return {
    groupe,
    soleil,
    fond,
    brume,
    angles: [-Infinity, Infinity],
    hauteurs: [0, 1],
    avancer(t) {
      nuages.rotation.y = t * 0.006;
      fete?.vivre(Math.min(0.3, t - avant));
      avant = t;
    },
    densite(d) {
      quantite = d;
      for (const m of [...touffes, ...boutons]) m.count = Math.round(m.userData.total * d);
      fete?.densite(d);
    },
    decorer,
    toucher: (rayon) => fete?.toucher(rayon) ?? null,
    fete: () => montre,
    surprises: () => fete?.surprises ?? [],

    loger(looks, bebe) {
      const anciens = new Map(habitants.map((h) => [h.cle, h]));
      habitants = looks.map((look, i) => {
        const cle = i + JSON.stringify([look.silhouette, look.robe, look.criniere, look.marques, look.accessoires, look.teinte, look.rubans]);
        const deja = anciens.get(cle);
        if (deja) {
          anciens.delete(cle);
          return deja;
        }
        const cheval = construireCheval(look, true), a = cheval.anatomie;
        cheval.ombreLegere(true);
        // Le poney monte sur une marche, pour que sa tête dépasse de la porte
        cheval.groupe.position.set(i * PAS + 0.02, look.silhouette === 'poney' ? 0.24 : 0, 0.05 - 0.64 * a.echelle);
        cheval.groupe.rotation.y = [0.12, -0.1, 0.06][i % 3];
        groupe.add(cheval.groupe);
        const vie = new Animateur(cheval);
        // Ses rubans, accrochés au-dessus de sa porte
        const rubans = rangeeCocardes(look.rubans ?? [], 0.3, 0.29);
        rubans.position.set(i * PAS, HAUT + 0.1, 0.14);
        groupe.add(rubans);
        vie.avancer(1 + i * 1.7, new THREE.Vector3(i * PAS, 1.6, 6));
        return { cle, cheval, vie, rubans };
      });
      for (const h of anciens.values()) {
        h.cheval.groupe.removeFromParent();
        h.rubans.removeFromParent();
        h.cheval.liberer();
      }
      // Le poulain se place entre deux box, du côté où il y a de la place
      const cle = JSON.stringify(bebe?.look ?? '');
      if (cle !== clePetit) {
        petit?.liberer();
        petit = bebe && new Petit(groupe, bebe.look);
        clePetit = cle;
      }
      if (petit && bebe) {
        const cote = bebe.box + 1 < Math.max(3, looks.length) ? 1 : -1;
        place.set((bebe.box + cote / 2) * PAS, 0, 0.98);
        petit.poser(place.x, place.z, -0.16 * cote);
      }
      volets.forEach((v, i) => { v.visible = i >= habitants.length; });
      if (!canards.length)
        canards = (['canard', 'caneton', 'caneton'] as const).map((e, i) => {
          const corps = monterBete(e);
          corps.groupe.scale.setScalar(i ? 0.62 : 1);
          groupe.add(corps.groupe);
          return { corps, pas: i * 0.42 };
        });
    },

    cadrer(camera, n) {
      visibles = Math.min(MAX_CHEVAUX, Math.max(3, n));
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      // De la place à gauche pour les boutons de l'écran, et à droite pour le grand objet de la fête
      const plus = fete ? 1.15 : 0, demi = (visibles * PAS + 1.15 + plus) / 2, d = Math.max(demi / (tan * camera.aspect), 1.62 / tan);
      const x = ((visibles - 1) * PAS) / 2 - 0.36 + plus / 2;
      grand?.position.set((visibles - 0.5) * PAS + 0.46, 0, 0.85);
      camera.position.set(x, 1.75, d + 0.3);
      camera.lookAt(x, 1.24, 0);
      camera.updateMatrixWorld();
    },

    vivre(dt, regard) {
      temps += dt;
      if (images++ % 3 === 0) soleil.shadow.needsUpdate = true;
      for (const h of habitants) h.vie.avancer(dt, regard);
      petit?.vivre(dt, regard);
      // Les canards vont et viennent devant les box, en se dandinant
      const large = (visibles - 1) * PAS + 1.2, milieu = ((visibles - 1) * PAS) / 2;
      for (const { corps: { groupe: g }, pas } of canards) {
        const a = temps * 0.16 - pas / Math.max(1.6, large / 2);
        g.position.set(milieu + Math.sin(a) * (large / 2), 0.02 * Math.abs(Math.sin(temps * 7 + pas * 5)), 1.75 + Math.cos(a) * 0.4);
        g.rotation.set(0, Math.atan2(Math.cos(a) * (large / 2), -Math.sin(a) * 0.4), Math.sin(temps * 7 + pas * 5) * 0.09);
      }
    },

    reperes: (i) => ({ porte: new THREE.Vector3(i * PAS, PORTE / 2 + 0.04, 0.12), haut: new THREE.Vector3(i * PAS, HAUT, 0.12), demi: PAS / 2 }),
    bebe: () => ({ pieds: place, tete: place.clone().setY(1), demi: PAS * 0.36 }),
  };
}
