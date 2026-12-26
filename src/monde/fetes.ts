// Les décors de fête de l'écurie : Noël, Halloween et Pâques. Tout est joyeux, rien ne fait peur.
// Chaque fête a un grand objet et un petit compagnon, qui sautent et chantent quand on les touche.

import * as THREE from 'three';
import { grelots, hou, petitCri, plop } from '../audio/bruitages';
import { monterBete } from '../balade/charger';
import { creerChute } from '../balade/decor';
import { AUTOMNE, boule, facettes, fondre, OBJETS, sapin, tube } from '../balade/paysages';
import type { Fete } from '../model/saison';
import type { NomParticule } from './particules';
import { arbre, colorer, des, uni } from './pre';

type Geo = THREE.BufferGeometry;
type Deux = [string, string];

/** Les couleurs du dehors, pour la cour et pour la fenêtre de la stalle. */
export interface Ambiance {
  ciel: Deux;
  brume: string;
  /** Lumière du ciel, du sol, leur force, puis le soleil et sa force. */
  lumiere: [string, string, number, string, number];
  sol: { ombre: string; sable: string; herbe: string; loin: string };
  /** Teinte de l'herbe (rien : cachée sous la neige). */
  herbe: [number, number, number] | null;
  fleurs: boolean;
  arbres(r: ReturnType<typeof des>): Geo[];
}
export const JOUR: Ambiance = {
  ciel: ['#5db4ec', '#d8f1fb'], brume: '#cfeaf4', lumiere: ['#e6f3ff', '#d8bf8c', 1.9, '#fff0d6', 2.4],
  sol: { ombre: '#e0c288', sable: '#eed7a4', herbe: '#8fce63', loin: '#b9e08a' }, herbe: [1, 1, 1], fleurs: true,
  arbres: (r) => [arbre(r, 1), arbre(r, 1), arbre(r, 1)],
};
export const AMBIANCES: Record<Fete, Ambiance> = {
  noel: {
    ciel: ['#7fb3e8', '#eef5fd'], brume: '#e6f0fa', lumiere: ['#eaf3ff', '#cfdcf0', 1.85, '#fff1dc', 2.2],
    sol: { ombre: '#d5e2f2', sable: '#eef4fb', herbe: '#ffffff', loin: '#e3edf9' }, herbe: null, fleurs: false,
    arbres: (r) => [sapin(r, 11, true), sapin(r, 11, true), sapin(r, 11, true)],
  },
  halloween: {
    ciel: ['#7a5bb5', '#ffc58a'], brume: '#f7c39a', lumiere: ['#ffeadb', '#d0a596', 1.95, '#ffcb96', 2.2],
    sol: { ombre: '#d3a873', sable: '#e6c08a', herbe: '#c99a48', loin: '#dcb865' }, herbe: [1.75, 0.92, 0.5], fleurs: false,
    arbres: (r) => [0, 1, 3].map((i) => arbre(r, 1, AUTOMNE[i])),
  },
  paques: {
    ciel: ['#6fc3f2', '#ffeef6'], brume: '#e9f1f6', lumiere: ['#f0f6ff', '#dcc79c', 1.95, '#fff0da', 2.4],
    sol: { ombre: '#e0c288', sable: '#eed7a4', herbe: '#8ed66a', loin: '#bdeb95' }, herbe: [1, 1.05, 0.95], fleurs: true,
    arbres: (r) => ([['#f08cb6', '#ffd9e8'], ['#f7a8c8', '#fff0f6'], ['#c79be8', '#f0dcff']] as Deux[]).map((t) => arbre(r, 1, t)),
  },
};

// --- Les petites pièces -----------------------------------------------------------------
const VIF = ['#e8413c', '#ffc93d', '#4fa8f0', '#f2668b', '#5cc46a'];
const PASTEL = ['#ff9ec4', '#ffd95a', '#8fd0f7', '#b99bf0', '#93dc94', '#ffb27a'];
const forme = (points: number[][]) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const plaque = (s: THREE.Shape, e: number, couleur: string, haut = couleur) => uni(new THREE.ExtrudeGeometry(s, { depth: e, bevelEnabled: false }), couleur, haut);

/** Une citrouille à côtes, et son sourire lumineux collé dessus. `t` : son rayon. */
function citrouille(t: number, visage = true) {
  const cote = (a: number) => 0.9 + 0.1 * Math.abs(Math.cos(4 * a)), H = 0.78;
  const g = new THREE.SphereGeometry(1, visage ? 32 : 16, visage ? 14 : 8), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), k = cote(Math.atan2(x, z));
    p.setXYZ(i, x * k, p.getY(i) * H, z * k);
  }
  g.computeVertexNormals();
  const creux = new THREE.Color('#d9601a'), bosse = new THREE.Color('#ff9a35'), c = new THREE.Color();
  colorer(g, (q) => c.copy(creux).lerp(bosse, THREE.MathUtils.clamp((cote(Math.atan2(q.x, q.z)) - 0.9) * 8 + 0.12 + q.y * 0.35, 0, 1)));
  const corps = fondre([g, tube(0.07, 0.13, 0.32, 0, H + 0.08, 0, '#5f7a35', '#8fae52', 7)]).scale(t, t, t).translate(0, H * t, 0);
  if (!visage) return { corps, feu: null };
  // Chaque point du visage est posé sur la peau de la citrouille
  const coller = (f: Geo) => {
    const q = f.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i), y = q.getY(i), rayon = Math.sqrt(1 - (y / H) ** 2);
      let z = rayon;
      for (let k = 0; k < 4; k++) z = Math.sqrt(Math.max(0, (rayon * cote(Math.atan2(x, z))) ** 2 - x * x));
      q.setXYZ(i, x, y, z + 0.035);
    }
    return f;
  };
  const sourire = new THREE.PlaneGeometry(1, 1, 16, 2), s = sourire.attributes.position;
  for (let i = 0; i < s.count; i++) {
    const u = s.getX(i) * 2, v = s.getY(i) + 0.5, b = 1 - u * u;
    s.setXY(i, u * 0.5, -0.1 - b * (0.36 - 0.2 * v));
  }
  const oeil = (x: number) => new THREE.CircleGeometry(0.135, 14).scale(0.85, 1.15, 1).translate(x, 0.2, 0);
  const feu = fondre([sourire, oeil(-0.31), oeil(0.31), new THREE.CircleGeometry(0.07, 3).rotateZ(Math.PI / 2).translate(0, 0.02, 0)].map((f) => uni(coller(f), '#ffc53d', '#fff0a0'))).scale(t, t, t).translate(0, H * t, 0);
  return { corps, feu };
}

/** Un petit fantôme souriant, haut comme `t`. `fin` : vu de près. */
function fantome(t: number, fin = false) {
  const profil = [[0.36, 0], [0.31, 0.2], [0.28, 0.42], [0.27, 0.62], [0.235, 0.78], [0.16, 0.91], [0.07, 0.98], [0.001, 1]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(profil, fin ? 30 : 18), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), bas = Math.max(0, 1 - y / 0.42), a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + 0.12 * bas * Math.cos(6 * a);
    p.setXYZ(i, p.getX(i) * k, y + 0.05 * bas * Math.cos(6 * a), p.getZ(i) * k);
  }
  g.computeVertexNormals();
  const l = [uni(g, '#d5dcf5', '#ffffff')];
  const [n, m] = fin ? [12, 8] : [6, 5];
  for (const s of [-1, 1]) {
    l.push(uni(new THREE.SphereGeometry(0.09, n, m).scale(1.3, 0.8, 0.8).rotateZ(0.6 * s).translate(0.33 * s, 0.5, 0.05), '#e4e9fb', '#ffffff'));
    l.push(uni(new THREE.SphereGeometry(0.045, n, m).scale(0.85, 1.35, 0.5).translate(0.095 * s, 0.73, 0.225), '#2b2440'));
    if (fin) l.push(boule(0.014, 0.095 * s + 0.012, 0.76, 0.25, '#ffffff', '#ffffff', 6));
    l.push(uni(new THREE.SphereGeometry(0.036, n, 4).scale(1.2, 0.7, 0.3).translate(0.165 * s, 0.645, 0.212), '#ffb3cb'));
  }
  l.push(uni(new THREE.TorusGeometry(0.045, 0.011, fin ? 6 : 3, fin ? 12 : 6, Math.PI).rotateZ(Math.PI).translate(0, 0.665, 0.262), '#2b2440'));
  return fondre(l).scale(t, t, t);
}

function chauveSouris(t: number, fin = false) {
  const aile = [[0, 0.1], [0.12, 0.16], [0.3, 0.3], [0.55, 0.26], [0.72, 0.06], [0.52, 0.08], [0.42, -0.08], [0.28, 0.02], [0.16, -0.14], [0, -0.04]];
  const l = [plaque(forme([...aile, ...aile.map(([x, y]) => [-x, y]).reverse()]), 0.03, '#6b4bab', '#8a68cc')];
  l.push(uni(new THREE.SphereGeometry(0.16, fin ? 12 : 8, fin ? 8 : 5).scale(1, 1.15, 0.7).translate(0, 0.06, 0.03), '#5a3f96', '#7a59bd'));
  for (const s of [-1, 1]) l.push(uni(new THREE.ConeGeometry(0.055, 0.13, 6).translate(0.085 * s, 0.25, 0.02), '#7a59bd'), boule(0.042, 0.062 * s, 0.11, 0.115, '#ffffff', '#ffffff', fin ? 8 : 5), boule(0.02, 0.062 * s, 0.11, 0.152, '#241a3d', '#241a3d', fin ? 6 : 4));
  return fondre(l).scale(t, t, t);
}

/** Un œuf peint, debout. Le motif change avec `i`. */
function oeuf(t: number, i: number, fin = false) {
  const g = new THREE.SphereGeometry(1, fin ? 16 : 11, fin ? 14 : 12), p = g.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const y = p.getY(k), f = 1 - 0.17 * y;
    p.setXYZ(k, p.getX(k) * f, y * 1.3, p.getZ(k) * f);
  }
  g.computeVertexNormals();
  const fond = new THREE.Color(PASTEL[i % 6]), deux = new THREE.Color(i % 3 === 1 ? PASTEL[(i + 2) % 6] : '#ffffff');
  colorer(g, (q) => (i % 3 === 2 ? fond : Math.abs(q.y - 0.1) < 0.24 || Math.abs(Math.abs(q.y - 0.1) - 0.72) < 0.12 ? deux : fond));
  const l: Geo[] = [g];
  if (i % 3 === 2) for (let k = 0; k < 14; k++) {
    // Des pois blancs, bien répartis
    const y = 0.86 - (k / 13) * 1.6, a = k * 2.4, r = Math.sqrt(Math.max(0, 1 - y * y));
    l.push(uni(new THREE.IcosahedronGeometry(0.17, fin ? 1 : 0).translate(Math.cos(a) * r * (1 - 0.17 * y) * 0.9, y * 1.3 * 0.94, Math.sin(a) * r * (1 - 0.17 * y) * 0.9), '#ffffff'));
  }
  return fondre(l).scale(t, t, t).translate(0, 1.3 * t, 0);
}

function fleur(t: number, couleur: string) {
  const l = [boule(0.17, 0, 0, 0.08, '#ffc93d', '#ffe27a', 7)];
  for (let i = 0; i < 5; i++) l.push(uni(new THREE.SphereGeometry(0.24, 7, 4).scale(1, 0.82, 0.4).translate(0.28, 0, 0).rotateZ(i * 1.2566 + 0.3), couleur));
  return fondre(l).scale(t, t, t);
}

function noeud(t: number, couleur: string, clair: string) {
  const l = [boule(0.13, 0, 0, 0.06, couleur, clair, 10)];
  for (const s of [-1, 1]) l.push(
    uni(new THREE.SphereGeometry(0.26, 12, 8).scale(1, 0.72, 0.42).translate(0.29 * s, 0.05, 0).rotateZ(0.2 * s), couleur, clair),
    plaque(forme([[-0.08, 0], [0.08, 0], [0.13, -0.5], [0, -0.42], [-0.13, -0.5]]), 0.04, couleur, clair).rotateZ(0.42 * s),
  );
  return fondre(l).scale(t, t, t);
}

/** Une canne en sucre, plantée au sol. */
function canne(t: number) {
  const c = new THREE.CatmullRomCurve3([[0, 0], [0, 0.35], [0, 0.72], [0.06, 0.9], [0.2, 0.98], [0.34, 0.9], [0.38, 0.74]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  return facettes(new THREE.TubeGeometry(c, 28, 0.065, 8), (i) => (Math.floor(i / 32) % 2 ? '#ffffff' : '#e8413c')).scale(t, t, t);
}

function couronne(t: number) {
  const l: Geo[] = [], r = des(9);
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2, d = 0.8 + r(-0.09, 0.09);
    l.push(uni(new THREE.IcosahedronGeometry(r(0.2, 0.27), 0).rotateX(r(0, 3)).translate(Math.cos(a) * d, Math.sin(a) * d, r(-0.03, 0.09)), '#2c7a4d', i % 3 ? '#4fa766' : '#6cc07e'));
  }
  for (let i = 0; i < 7; i++) l.push(boule(0.105, Math.cos(i * 0.898 + 2.1) * 0.82, Math.sin(i * 0.898 + 2.1) * 0.82, 0.27, VIF[(i * 2) % 5], VIF[(i * 2) % 5], 8));
  return fondre([...l, noeud(1.05, '#d8342f', '#ff6a5e').translate(0, -0.74, 0.3)]).scale(t, t, t);
}

function chapeauSorciere(t: number) {
  const l = [uni(new THREE.CylinderGeometry(0.62, 0.68, 0.06, 22), '#4a3580', '#5f479c'), tube(0.35, 0.37, 0.14, 0, 0.1, 0, '#ff9a35', '#ffb85c', 18)];
  l.push(uni(new THREE.ConeGeometry(0.36, 0.95, 18, 5).translate(0, 0.5, 0).applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0.16, 0, 0, 0)), '#4a3580', '#7a5fc0'));
  return fondre(l).scale(t, t, t);
}

/** Un panier d'osier plein d'œufs, avec son ruban. */
function panier(t: number, n = 9) {
  const profil = [[0.001, 0], [0.62, 0], [0.8, 0.26], [0.9, 0.55], [0.82, 0.55], [0.7, 0.3], [0.001, 0.3]].map(([x, y]) => new THREE.Vector2(x, y));
  const l: Geo[] = [facettes(new THREE.LatheGeometry(profil, 26), (i) => ['#c98f4e', '#dda866', '#b97f42'][(Math.floor(i / 2) * 5 + Math.floor(i / 12)) % 3])];
  l.push(uni(new THREE.TorusGeometry(0.88, 0.07, 7, 28).rotateX(Math.PI / 2).translate(0, 0.55, 0), '#b97f42', '#e0ae6e'));
  l.push(uni(new THREE.TorusGeometry(0.86, 0.055, 7, 24, Math.PI).scale(1, 1.05, 1).translate(0, 0.55, 0), '#b97f42', '#e0ae6e'));
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + 0.4, d = i < 1 ? 0 : i < 4 ? 0.36 : 0.58;
    l.push(oeuf(0.25, i, true).rotateX(0.3 * Math.sin(a)).rotateZ(-0.3 * Math.cos(a)).translate(Math.cos(a) * d, i < 1 ? 0.5 : i < 4 ? 0.4 : 0.3, Math.sin(a) * d));
  }
  l.push(noeud(0.55, '#f27fae', '#ffb3d1').translate(0, 0.5, 0.95));
  return fondre(l).scale(t, t, t);
}

// --- Les guirlandes ------------------------------------------------------------------------
interface Pieces { fixe: Geo[]; feux: [Geo[], Geo[]] }
/** Une guirlande le long de x, de 0 à `long`, accrochée `arcs` + 1 fois. Elle pend de `creux`. */
function guirlande(id: Fete, long: number, arcs: number, creux: number, t = 1): Pieces {
  const l: Geo[] = [], feux: Pieces['feux'] = [[], []], r = des(5);
  const y = (x: number) => -creux * Math.abs(Math.sin((x / long) * arcs * Math.PI));
  const pose = (pas: number, f: (x: number, i: number) => void) => { const n = Math.round(long / pas); for (let i = 0; i < n; i++) f((i + 0.5) * (long / n), i); };
  if (id === 'noel') {
    pose(0.052 * t, (x) => l.push(uni(new THREE.IcosahedronGeometry(r(0.036, 0.052) * t, 0).rotateX(r(0, 3)).rotateY(r(0, 3)).translate(x, y(x) + r(-0.012, 0.012), r(-0.01, 0.015)), '#2c7a4d', '#5fb374')));
    pose(0.17 * t, (x, i) => feux[i % 2].push(boule(0.033 * t, x, y(x) - 0.05 * t, 0.035 * t, VIF[i % 5], VIF[i % 5], 8)));
    return { fixe: l, feux };
  }
  const corde = new THREE.CatmullRomCurve3(Array.from({ length: arcs * 8 + 1 }, (_, i) => new THREE.Vector3((i / (arcs * 8)) * long, y((i / (arcs * 8)) * long), 0)));
  l.push(uni(new THREE.TubeGeometry(corde, arcs * 14, 0.008 * t, 4), id === 'paques' ? '#6cb858' : '#5a3f86'));
  pose((id === 'paques' ? 0.2 : 0.27) * t, (x, i) => {
    if (id === 'paques') return void l.push(i % 2 ? oeuf(0.05 * t, i >> 1).translate(x, y(x) - 0.135 * t, 0.01) : fleur(0.15 * t, ['#ffffff', '#ffb3d1', '#e0ccff'][(i >> 1) % 3]).translate(x, y(x) - 0.02 * t, 0.02));
    if (i % 3 === 0) l.push(citrouille(0.072 * t, false).corps.translate(x, y(x) - 0.13 * t, 0));
    else if (i % 3 === 1) l.push(chauveSouris(0.17 * t).translate(x, y(x) - 0.045 * t, 0.01));
    else l.push(fantome(0.17 * t).translate(x, y(x) - 0.17 * t, 0));
  });
  return { fixe: l, feux };
}

// --- L'assemblage -----------------------------------------------------------------------------
export interface Surprise { o: THREE.Object3D; hauteur: number; rayon: number; grain: NomParticule; teintes?: string[]; son(): void }

/** Un décor de fête installé dans un lieu. */
export class Decoration {
  groupe = new THREE.Group();
  /** Le grand objet et son compagnon : à placer selon l'écran. */
  surprises: Surprise[] = [];
  private mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  private feux = [0, 1].map(() => new THREE.MeshBasicMaterial({ vertexColors: true }));
  private neige: ReturnType<typeof creerChute> | null = null;
  private temps = { value: 0 };
  private sauts = new Map<THREE.Object3D, number>();
  private fete = 0;

  constructor(readonly id: Fete) {}

  /** Fond les pièces ensemble : une seule forme à dessiner, et une par groupe de lumières. */
  poser(vers: THREE.Object3D, { fixe, feux }: { fixe: Geo[]; feux?: Geo[][] }, ombre = true) {
    if (fixe.length) {
      const m = new THREE.Mesh(fondre(fixe), this.mat);
      m.castShadow = ombre;
      m.receiveShadow = true;
      vers.add(m);
    }
    feux?.forEach((l, i) => l.length && vers.add(new THREE.Mesh(fondre(l), this.feux[i])));
  }

  /** Le grand objet de la fête, pour une hauteur d'environ 1,7 (sapin) ou 1 (les autres). */
  grand(taille = 1) {
    const g = new THREE.Group(), feux: Geo[][] = [[], []];
    if (this.id === 'noel') {
      const k = 0.31 * taille;
      for (let i = 0; i < 26; i++) {
        const etage = i < 11 ? 0 : i < 19 ? 1 : 2, n = [11, 8, 7][etage], a = (i * Math.PI * 2) / n + 0.3, d = [1.42, 1.12, 0.72][etage], y = [2.05, 3.25, 4.4][etage];
        feux[i % 2].push(boule(0.1, Math.cos(a) * d, y - 0.12 * Math.cos(i * 2), Math.sin(a) * d, ['#ffe27a', '#ff8d7a', '#9fe0ff'][i % 3], '#fffbe0', 8));
      }
      for (const l of feux) for (const f of l) f.scale(k, k, k);
      this.poser(g, { fixe: [OBJETS.sapinNoel().scale(k, k, k)], feux });
      this.surprises.push({ o: g, hauteur: 1.8 * taille, rayon: 0.75 * taille, grain: 'etoile', son: grelots });
    } else if (this.id === 'halloween') {
      const a = citrouille(0.4 * taille), b = citrouille(0.24 * taille), c = citrouille(0.17 * taille);
      const mettre = (f: Geo, x: number, z: number, tour: number) => f.rotateY(tour).translate(x * taille, 0, z * taille);
      this.poser(g, {
        fixe: [a.corps, chapeauSorciere(0.52 * taille).rotateZ(-0.12).translate(0.03 * taille, 0.62 * taille, 0), mettre(b.corps, -0.5, 0.26, -0.3), mettre(c.corps, 0.36, 0.42, 0.35)],
        feux: [[a.feu!, mettre(c.feu!, 0.36, 0.42, 0.35)], [mettre(b.feu!, -0.5, 0.26, -0.3)]],
      });
      this.surprises.push({ o: g, hauteur: 1.1 * taille, rayon: 0.6 * taille, grain: 'confetti', teintes: ['#ff9a35', '#8a68cc', '#ffd34d'], son: hou });
    } else {
      this.poser(g, { fixe: [panier(0.5 * taille), oeuf(0.13 * taille, 1, true).rotateZ(1.2).translate(-0.45 * taille, 0.1 * taille, 0.42 * taille), oeuf(0.12 * taille, 5, true).rotateZ(-1.3).translate(0.5 * taille, 0.1 * taille, 0.36 * taille)] });
      this.surprises.push({ o: g, hauteur: 0.9 * taille, rayon: 0.6 * taille, grain: 'confetti', teintes: PASTEL, son: plop });
    }
    this.groupe.add(g);
    return g;
  }

  /** Le petit compagnon : bonhomme de neige, fantôme ou lapin. */
  compagnon() {
    const g = new THREE.Group();
    if (this.id === 'halloween') {
      this.poser(g, { fixe: [fantome(0.62, true)] });
      this.surprises.push({ o: g, hauteur: 0.7, rayon: 0.42, grain: 'etoile', son: hou });
    } else {
      const corps = monterBete(this.id === 'noel' ? 'bonhomme' : 'lapin').groupe, b = new THREE.Box3().setFromObject(corps);
      corps.scale.setScalar((this.id === 'noel' ? 0.82 : 0.56) / (b.max.y - b.min.y));
      corps.traverse((o) => { o.castShadow = true; });
      g.add(corps);
      this.surprises.push({ o: g, hauteur: 0.7, rayon: 0.42, grain: this.id === 'noel' ? 'etoile' : 'coeur', son: this.id === 'noel' ? grelots : () => petitCri(1.2) });
    }
    this.groupe.add(g);
    return g;
  }

  /** Neige, feuilles ou pétales qui tombent. */
  chute() {
    this.neige = creerChute({
      noel: { n: 460, teintes: ['#ffffff'], taille: 0.075, vitesse: 0.8, vent: 0.3 },
      halloween: { n: 110, teintes: ['#f0923c', '#ffc94f', '#d9603a'], taille: 0.17, vitesse: 0.5, vent: 0.5, feuille: true },
      paques: { n: 140, teintes: ['#ffc2da', '#ffffff', '#ffdcea'], taille: 0.13, vitesse: 0.42, vent: 0.5, feuille: true },
    }[this.id], this.temps, [12, 6, 15]);
    this.groupe.add(this.neige);
  }

  densite(d: number) { this.neige?.geometry.setDrawRange(0, Math.round(this.neige.geometry.attributes.position.count * d)); }

  vivre(dt: number) {
    const t = (this.temps.value += dt);
    this.fete = Math.max(0, this.fete - dt);
    // Les lumières s'allument chacune leur tour, plus vite quand on touche le sapin
    this.feux.forEach((m, i) => m.color.setScalar(0.76 + 0.24 * Math.sin(t * (this.fete ? 13 : 2.2) + i * Math.PI)));
    for (const { o } of this.surprises) {
      const s = this.sauts.get(o);
      const flotte = this.id === 'halloween' && o === this.surprises[1]?.o ? 0.14 + 0.06 * Math.sin(t * 1.7) : 0;
      if (s === undefined) {
        if (flotte) o.position.y = (o.userData.sol ?? 0) + flotte;
        continue;
      }
      // Deux petits bonds, de moins en moins hauts
      const u = s + dt / 1.1, h = u < 0.6 ? Math.sin((u / 0.6) * Math.PI) * 0.26 : Math.sin(((u - 0.6) / 0.4) * Math.PI) * 0.1, k = u < 1 ? 0.07 * Math.sin(u * 5 * Math.PI) * (1 - u) : 0;
      o.position.y = (o.userData.sol ?? 0) + flotte + (u < 1 ? h : 0);
      o.scale.set(1 - k, 1 + k, 1 - k);
      if (u < 1) this.sauts.set(o, u);
      else this.sauts.delete(o);
    }
  }

  /** L'objet touché saute et chante. Donne l'endroit où lancer les étoiles. */
  toucher(rayon: THREE.Ray) {
    const c = new THREE.Vector3(), s = new THREE.Sphere();
    for (const x of this.surprises) {
      x.o.getWorldPosition(c);
      c.y += x.hauteur / 2;
      if (!rayon.intersectsSphere(s.set(c, x.rayon))) continue;
      if (this.sauts.has(x.o)) return null;
      this.sauts.set(x.o, 0);
      this.fete = 2.6;
      x.son();
      return { ou: c.clone().setY(c.y + x.hauteur * 0.3), grain: x.grain, teintes: x.teintes };
    }
    return null;
  }

  liberer() {
    this.groupe.removeFromParent();
    this.groupe.traverse((o) => { const m = o as THREE.Mesh; if (m.material === this.mat || this.feux.includes(m.material as THREE.MeshBasicMaterial) || m === (this.neige as unknown)) m.geometry.dispose(); });
    for (const m of [this.mat, ...this.feux, this.neige?.material]) m?.dispose();
  }
}

/** La façade de l'écurie. `boxes` : le milieu de chaque porte ; `x0` et `x1` : les bouts du mur. */
export function decorerFacade(id: Fete, f: { boxes: number[]; pas: number; x0: number; x1: number; linteau: number; ouverture: number }) {
  const d = new Decoration(id), { pas, x0, x1 } = f, l: Geo[] = [], r = des(17), milieux = [...f.boxes.map((x) => x - pas / 2), f.boxes[f.boxes.length - 1] + pas / 2];
  const g = guirlande(id, (f.boxes.length + 0.001) * pas, f.boxes.length, 0.12, 1.12);
  for (const x of [...g.fixe, ...g.feux.flat()]) x.translate(milieux[0], id === 'noel' ? 2.55 : 2.56, 0.62);
  l.push(...g.fixe);
  milieux.forEach((x, i) => {
    const bout = i === 0 || i === milieux.length - 1;
    if (id === 'noel') {
      l.push(couronne(0.2).translate(x + (i ? 0 : -0.16), 1.55, 0.16));
      if (!bout) l.push(canne(0.52).rotateY(i % 2 ? 0 : Math.PI).translate(x + (i % 2 ? 0.17 : -0.17), 0, 0.42));
    } else if (id === 'halloween') {
      l.push((i % 2 ? chauveSouris(0.34, true) : fantome(0.4, true).translate(0, -0.2, 0)).translate(x + (i ? 0 : -0.16), 1.56, 0.13));
      if (!bout) {
        const c = citrouille(i % 2 ? 0.17 : 0.13), y = i % 2 ? 0.25 : -0.2;
        l.push(c.corps.rotateY(y).translate(x + (i % 2 ? 0.2 : -0.18), 0, 0.5));
        g.feux[i % 2].push(c.feu!.rotateY(y).translate(x + (i % 2 ? 0.2 : -0.18), 0, 0.5));
      }
    } else {
      l.push(noeud(0.26, PASTEL[(i * 2) % 6], '#ffffff').translate(x + (i ? 0 : -0.16), 1.6, 0.14));
      if (!bout) for (let k = 0; k < 3; k++) l.push(oeuf(0.066 + 0.01 * k, i * 3 + k).rotateZ(r(-0.3, 0.3)).translate(x + [-0.2, 0.19, 0.02][k], 0, [0.42, 0.46, 0.56][k]));
    }
  });
  if (id === 'noel') {
    // La neige : sur le toit, sur les portes, sur la clôture
    const blanc = (g: Geo) => l.push(uni(g, '#eef4fc', '#ffffff')), L = x1 - x0;
    blanc(new THREE.BoxGeometry(L + 0.86, 0.09, 2.5).rotateX(0.62).translate((x0 + x1) / 2, 3.53, -0.54));
    blanc(new THREE.CylinderGeometry(0.15, 0.15, L + 0.8, 10).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, 4.24, -1.6));
    for (let x = x0 - 0.38; x < x1 + 0.38; x += 0.27) {
      const t = r(0.12, 0.19);
      blanc(new THREE.SphereGeometry(t, 9, 6).scale(1.35, 0.62, 0.7).translate(x, 2.79 - t * 0.3, 0.5));
      if (r() < 0.5) l.push(uni(new THREE.ConeGeometry(0.02, r(0.09, 0.2), 5).rotateX(Math.PI).translate(x + 0.08, 2.56, 0.6), '#eaf6ff', '#a9d4f5'));
    }
    for (const x of f.boxes) blanc(new THREE.CapsuleGeometry(0.05, f.ouverture + 0.16, 3, 8).rotateZ(Math.PI / 2).scale(1, 0.8, 1.35).translate(x, f.linteau + 0.09, 0.05));
    for (const s of [-1, 1]) for (let k = 0; k < 7; k++) blanc(new THREE.CapsuleGeometry(0.045, 0.95, 3, 6).rotateZ(Math.PI / 2).scale(1, 0.7, 1.1).translate((s < 0 ? x0 - 0.1 : x1 + 0.1) + s * (1.05 + k * 1.1), 0.83, -0.5));
  }
  d.poser(d.groupe, { fixe: l, feux: g.feux }, false); // les ombres de si petites choses coûtent trop cher
  d.chute();
  return d;
}

/** Un coin de la stalle : une guirlande sur les deux murs, et un objet sous la fenêtre. */
export function decorerStalle(id: Fete, X: number, Z: number) {
  const d = new Decoration(id), l: Geo[] = [], feux: Pieces['feux'] = [[], []];
  const accrocher = (long: number, arcs: number, placer: (g: Geo) => Geo) => {
    const g = guirlande(id, long, arcs, 0.16, 0.95);
    l.push(...g.fixe.map(placer));
    g.feux.forEach((f, i) => feux[i].push(...f.map(placer)));
  };
  accrocher(3.1, 3, (g) => g.rotateY(Math.PI / 2).translate(X + 0.12, 2.42, Z + 3.4));
  accrocher(1.86, 2, (g) => g.translate(X + 0.32, 2.42, Z + 0.1));
  accrocher(1.36, 1, (g) => g.translate(0.27, 1.4, Z + 0.26));
  const mur = (g: Geo, z: number, y: number) => l.push(g.rotateY(Math.PI / 2).translate(X + 0.12, y, z));
  if (id === 'noel') mur(couronne(0.27), -0.35, 1.72);
  else if (id === 'halloween') mur(chauveSouris(0.5, true), -0.35, 1.7);
  else mur(noeud(0.42, '#b99bf0', '#e6d6ff'), -0.35, 1.78);
  const grand = d.grand(id === 'noel' ? 0.72 : 0.62);
  grand.position.set(0.5, 0, Z + 0.62);
  grand.rotation.y = 0.35;
  // Un dernier petit objet sur les bottes de foin
  if (id === 'noel') for (const [x, t, c, ruban] of [[1.95, 0.26, '#4fa8f0', '#ffffff'], [2.32, 0.2, '#f2668b', '#ffd34d']] as const)
    l.push(uni(new THREE.BoxGeometry(t, t, t).translate(x, 0.89 + t / 2, Z + 0.42), c), uni(new THREE.BoxGeometry(t * 1.03, t * 1.03, t * 0.2).translate(x, 0.89 + t / 2, Z + 0.42), ruban), noeud(t * 0.8, ruban, ruban).translate(x, 0.89 + t * 1.1, Z + 0.42));
  else if (id === 'halloween') {
    const c = citrouille(0.2);
    for (const [g, vers] of [[c.corps, l], [c.feu!, feux[1]]] as const) vers.push(g.rotateY(0.3).translate(2.1, 0.89, Z + 0.42));
  } else for (let k = 0; k < 3; k++) l.push(oeuf(0.085, k + 3).translate(1.9 + k * 0.21, 0.89, Z + 0.42 + (k % 2) * 0.08));
  d.poser(d.groupe, { fixe: l, feux }, false);
  return d;
}
