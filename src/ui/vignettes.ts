// Dessine les autocollants : les vrais objets du jeu, photographiés sans fond, avec un contour blanc.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { monterBete } from '../balade/charger';
import { formeFer } from '../balade/tresors';
import { photographierAccessoire } from '../cheval/accessoires';
import { Animateur } from '../cheval/animer';
import { anatomie } from '../cheval/anatomie';
import { construireCheval } from '../cheval/construire';
import { matiere } from '../cheval/matiere';
import type { IdAccessoire } from '../data/accessoires';
import type { IdAutocollant } from '../data/autocollants';
import { LIEUX } from '../data/lieux';
import type { Apparence } from '../data/robes';
import { uni } from '../monde/pre';
import { cocarde } from '../spectacle/cocarde';
import { peindreVignette } from '../monde/toiles';
import { photographierObjet, type NomObjet } from '../soins/objets';
import { COTE_DECOUPE, type Studio } from '../studio';

type Source = (d: Studio['decouper']) => HTMLCanvasElement | string;
const $ = (id: string) => document.getElementById(id)!;

const objet = (n: NomObjet): Source => (d) => photographierObjet((o, tour) => d(o, tour), n);
const porter = (id: IdAccessoire): Source => (d) => photographierAccessoire((o, tour) => d(o, tour), id, 'rose', anatomie('cheval'));
const bete = (e: Parameters<typeof monterBete>[0], tour = -0.65): Source => (d) => d(monterBete(e).groupe, [0.12, tour, 0]);
/** L'image ronde d'un lieu de balade. */
export function rondeLieu(peinture: string) {
  const k = toile(), c = k.getContext('2d')!;
  c.beginPath();
  c.arc(COTE_DECOUPE / 2, COTE_DECOUPE / 2, COTE_DECOUPE * 0.48, 0, 7);
  c.clip();
  c.drawImage(peindreVignette(peinture, COTE_DECOUPE), 0, 0);
  return k;
}
/** Pièces colorées, réunies en un seul objet. */
const pieces = (l: THREE.BufferGeometry[], options: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.Mesh(mergeGeometries(l.map((g) => (g.deleteAttribute('uv'), g.index ? g.toNonIndexed() : g))), matiere({ vertexColors: true, roughness: 0.5, ...options }));
const cylindre = (r: number, h: number, x: number, y: number, couleur: string, couche = false) => {
  const g = new THREE.CylinderGeometry(r, r, h, 14);
  return uni((couche ? g.rotateZ(Math.PI / 2) : g).translate(x, y, 0), couleur);
};

/** Un cheval entier, photographié tout seul. */
export const decouperCheval = (d: Studio['decouper'], look: Apparence) => decouperFamille(d, [{ look }], [0.06, 0.85, 0]);

/** Un ou plusieurs chevaux dans la pose voulue, avec d'autres objets s'il le faut. */
function decouperFamille(d: Studio['decouper'], famille: { look: Apparence; x?: number; z?: number; poser?: (v: Animateur) => void }[], tour: [number, number, number], ...objets: THREE.Object3D[]) {
  const tout = new THREE.Group(), regard = new THREE.Vector3(3, 1.4, 3);
  const chevaux = famille.map(({ look, x = 0, z = 0, poser }) => {
    const c = construireCheval(look, true), v = new Animateur(c);
    if (poser) poser(v);
    for (let i = 0; i < 20; i++) v.avancer(0.05, regard);
    c.groupe.position.set(x, 0, z);
    tout.add(c.groupe);
    return c;
  });
  for (const o of objets) tout.add(o);
  tout.updateMatrixWorld(true);
  const image = d(tout, tour);
  for (const c of chevaux) c.liberer();
  return image;
}
const BEBE: Apparence = { silhouette: 'poulain', robe: 'alezan', criniere: 'dore', marques: ['etoile'], accessoires: [], teinte: 'rose' };

const APPAREIL = '<rect x="8" y="28" width="84" height="56" rx="13" fill="#f2668b"/><path d="M34 29 L40 16 H60 L66 29 Z" fill="#d94873"/><rect x="8" y="46" width="84" height="16" fill="#ffb3cb"/><circle cx="50" cy="56" r="23" fill="#fff8ea"/><circle cx="50" cy="56" r="16" fill="#3a4a94"/><circle cx="50" cy="56" r="8" fill="#141b4d"/><circle cx="44" cy="50" r="4.5" fill="#fff"/><circle cx="79" cy="38" r="4.5" fill="#ffd34d"/>';
const PAPILLON = '<path d="M49 44 C40 8 4 10 8 38 C10 54 30 56 48 52 C28 56 16 68 24 82 C34 94 48 74 50 56 C52 74 66 94 76 82 C84 68 72 56 52 52 C70 56 90 54 92 38 C96 10 60 8 51 44 Z" fill="#ff8fc0"/><circle cx="26" cy="32" r="8" fill="#ffd34d"/><circle cx="74" cy="32" r="8" fill="#ffd34d"/><circle cx="34" cy="74" r="6" fill="#fff"/><circle cx="66" cy="74" r="6" fill="#fff"/><path d="M50 36 V72" stroke="#5b3524" stroke-width="8" stroke-linecap="round"/><path d="M49 34 C46 24 42 20 38 18 M51 34 C54 24 58 20 62 18" stroke="#5b3524" stroke-width="3.5" fill="none" stroke-linecap="round"/>';
const COEUR = '<path d="M50 88 C-14 46 14 2 50 30 C86 2 114 46 50 88 Z" fill="#ff5f8a"/><path d="M26 30 C18 34 16 44 20 52" stroke="#ffc2d3" stroke-width="7" fill="none" stroke-linecap="round"/>';
export const dessinAppareil = APPAREIL;

const SOURCES: Record<IdAutocollant, Source> = {
  carotte: objet('carotte'), pomme: objet('pomme'), foin: objet('foin'), eau: objet('eau'), brosse: objet('brosse'),
  laver: objet('laver'), sabots: objet('sabots'), stalle: objet('stalle'),
  coiffer: porter('tresses'), corne: porter('corne'), ailes: porter('ailes'), chapeau: porter('bonnet'), lunettes: porter('lunettes'), crins: porter('fleurs'), dos: porter('selle'),
  calin: () => COEUR,
  dodo: () => $('dodo').querySelector('svg')!.innerHTML,
  balade: () => $('balade').querySelector('svg')!.innerHTML,
  photo: () => APPAREIL,
  papillon: () => PAPILLON,
  lapin: bete('lapin'), canard: bete('canard', -0.9), renard: bete('renard'), faon: bete('faon'),
  foret: () => rondeLieu('foret'), plage: () => rondeLieu('plage'), neige: () => rondeLieu('neige'),
  ecureuil: bete('ecureuil', -0.95), herisson: bete('herisson', -0.9), hibou: bete('hibou', -0.35), crabe: bete('crabe', -0.25), tortue: bete('tortue', -0.8), dauphin: bete('dauphin', -1.15), manchot: bete('manchot', -0.45), renne: bete('renne', -0.75), bonhomme: bete('bonhomme', -0.4),
  fer: (d) => d(pieces([formeFer()], { roughness: 0.25, emissive: '#a35c00', emissiveIntensity: 0.4 }), [0, -0.45, 0.1]),
  saut(d) {
    const l = [-0.62, 0.62].flatMap((x) => [cylindre(0.07, 0.95, x, 0.475, '#fff8ea'), uni(new THREE.SphereGeometry(0.1, 14, 10).translate(x, 0.99, 0), '#ffc94a'), uni(new THREE.BoxGeometry(0.12, 0.08, 0.5).translate(x, 0.04, 0), '#fff8ea')]);
    [0.34, 0.58, 0.82].forEach((y, k) => { for (let i = 0; i < 6; i++) l.push(cylindre(0.055, 0.2, -0.5 + i * 0.2, y, (i + k) % 2 ? '#fff8ea' : ['#5fb0ee', '#f2668b', '#7fcf74'][k], true)); });
    return d(pieces(l), [0.18, -0.5, 0]);
  },
  'arc-en-ciel'(d) {
    const l = ['#f4697b', '#fba352', '#fbdc5c', '#74cf7a', '#5fb0ee', '#a57be0'].map((c, i) => uni(new THREE.TorusGeometry(0.92 - i * 0.095, 0.052, 10, 40, Math.PI), c));
    for (const s of [-1, 1]) for (const [x, y, r] of [[0.68, 0, 0.2], [0.9, -0.02, 0.16], [0.48, -0.03, 0.15], [0.74, 0.12, 0.14]]) l.push(uni(new THREE.SphereGeometry(r, 16, 12).translate(x * s, y, 0.06), '#dcebf7', '#ffffff'));
    return d(pieces(l), [0.05, -0.2, 0]);
  },
  ami(d) {
    const f = new THREE.Shape(Array.from({ length: 10 }, (_, k) => new THREE.Vector2(Math.sin((k * Math.PI) / 5), Math.cos((k * Math.PI) / 5)).multiplyScalar(k % 2 ? 0.24 : 0.46)));
    const e = uni(new THREE.ExtrudeGeometry(f, { depth: 0.1, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4 }), '#ffb52e', '#ffe27a');
    return d(pieces([e], { emissive: '#8a5200', emissiveIntensity: 0.25 }), [0, -0.3, 0.08]);
  },
  adoption: (d) => decouperCheval(d, { silhouette: 'poney', robe: 'palomino', criniere: 'rose', marques: [], accessoires: [], teinte: 'rose' }),
  poulain: (d) => decouperFamille(d, [{ look: BEBE }], [0.06, 0.7, 0]),
  'poulain-calin'(d) {
    const f = new THREE.Shape().moveTo(0, -0.2).bezierCurveTo(-0.42, 0.08, -0.22, 0.36, 0, 0.16).bezierCurveTo(0.22, 0.36, 0.42, 0.08, 0, -0.2);
    const coeur = uni(new THREE.ExtrudeGeometry(f, { depth: 0.06, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 4 }).scale(0.9, 0.9, 0.9).rotateY(-0.35).translate(-0.42, 1.02, 0.2), '#ff5f8a', '#ff8fb0');
    return decouperFamille(d, [{ look: BEBE, poser: (v) => { v.reagir('calin'); } }], [0.04, 0.35, 0], pieces([coeur]));
  },
  'poulain-balade': (d) => decouperFamille(d, [
    { look: { ...BEBE, silhouette: 'cheval', marques: [] }, x: -0.5, poser: (v) => v.poserAllure(3, 0.24) }, { look: BEBE, x: 0.45, z: 0.2, poser: (v) => v.poserAllure(3, 0.24) },
  ], [0.08, 1.05, 0]),
  'ruban-couleurs': (d) => d(cocarde('couleurs', 1), [0, -0.25, 0]),
  'ruban-compter': (d) => d(cocarde('compter', 1), [0, -0.25, 0]),
  'ruban-figures': (d) => d(cocarde('figures', 1), [0, -0.25, 0]),
  famille(d) {
    // Une cocarde de champion
    const l: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) l.push(uni(new THREE.BoxGeometry(0.2, 0.62, 0.03).translate(0, -0.42, -0.04).rotateZ(0.26 * s), '#8f7bf0'));
    for (let i = 0; i < 16; i++) l.push(uni(new THREE.SphereGeometry(0.1, 12, 8).scale(1, 1, 0.5).translate(0.32, 0, 0).rotateZ((i * Math.PI) / 8), i % 2 ? '#a988ea' : '#c3a9f5'));
    l.push(uni(new THREE.CylinderGeometry(0.29, 0.29, 0.1, 36).rotateX(Math.PI / 2).translate(0, 0, 0.03), '#fff6e4'));
    l.push(formeFer().scale(0.52, 0.52, 0.6).translate(0, -0.01, 0.1));
    return d(pieces(l), [0, -0.25, 0]);
  },
};

const MARGE = 15;
const toile = () => Object.assign(document.createElement('canvas'), { width: COTE_DECOUPE, height: COTE_DECOUPE });
const teinter = (image: CanvasImageSource, couleur: string) => {
  const k = toile(), c = k.getContext('2d')!;
  c.drawImage(image, 0, 0, COTE_DECOUPE, COTE_DECOUPE);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = couleur;
  c.fillRect(0, 0, COTE_DECOUPE, COTE_DECOUPE);
  return k;
};
/** Ajoute le contour blanc et une petite ombre, comme un vrai autocollant. */
export function detourer(image: CanvasImageSource) {
  const blanc = teinter(image, '#ffffff'), bord = toile(), b = bord.getContext('2d')!, t = COTE_DECOUPE - MARGE * 2;
  for (let k = 0; k < 28; k++) b.drawImage(blanc, MARGE + Math.cos(k * 0.2244) * 8.5, MARGE + Math.sin(k * 0.2244) * 8.5, t, t);
  const k = toile(), c = k.getContext('2d')!;
  c.shadowColor = 'rgb(91 53 36 / 0.45)';
  c.shadowBlur = 5;
  c.shadowOffsetY = 3;
  c.drawImage(bord, 0, 0);
  c.shadowColor = 'transparent';
  c.drawImage(image, MARGE, MARGE, t, t);
  return k;
}
/** La place vide d'un autocollant : son ombre pâle donne envie de le trouver. */
function silhouette(image: CanvasImageSource) {
  const k = toile(), t = COTE_DECOUPE - MARGE * 2;
  k.getContext('2d')!.drawImage(teinter(image, '#e6d2b2'), MARGE, MARGE, t, t);
  return k;
}

/** Un lieu à découvrir : son image toute pâle. */
function palir(image: CanvasImageSource) {
  const k = silhouette(image), c = k.getContext('2d')!, t = COTE_DECOUPE - MARGE * 2;
  c.globalAlpha = 0.28;
  c.drawImage(image, MARGE, MARGE, t, t);
  return k;
}

const depuisSvg = (dessin: string) =>
  new Promise<HTMLImageElement>((ok, non) => {
    const i = new Image(COTE_DECOUPE, COTE_DECOUPE);
    i.onload = () => ok(i);
    i.onerror = non;
    i.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${COTE_DECOUPE}" height="${COTE_DECOUPE}" viewBox="-4 -4 108 108">${dessin}</svg>`)}`;
  });

const faits = new Map<string, HTMLCanvasElement>();
/** L'image d'un autocollant, gagné ou encore à trouver. */
export async function vignetteAutocollant(d: Studio['decouper'], id: IdAutocollant, gagne: boolean) {
  const cle = `${id}/${gagne}`;
  if (!faits.has(cle)) {
    const s = SOURCES[id](d), image = typeof s === 'string' ? await depuisSvg(s) : s;
    faits.set(cle, gagne ? detourer(image) : LIEUX.some((l) => l.id === id) ? palir(image) : silhouette(image));
  }
  return faits.get(cle)!;
}
