// Les plans des lieux de balade. La maison, le départ et la taille sont les mêmes partout :
// Ruby retrouve ses repères. Le reste change.

import type { IdLieu } from '../data/lieux';
import { creerTerrain, type P2, type Plan, type Terrain } from './relief';

/** Des barres en ligne, à enchaîner. */
const parcours = (xs: number[], z: number): [P2, P2][] => xs.map((x) => [[x, z - 1.5], [x, z + 1.5]]);
/** Entre le départ et la maison : rien ne la cache. */
const vueMaison = (x: number, z: number) => x > -11 && x < 1 && z < -13;

const PLANS: Record<IdLieu, Plan> = {
  pre: {
    id: 'pre', bosses: 1, mer: null, graine: 23,
    etang: { x: 13, z: 9, r: 6.2, eau: -0.07 },
    ruisseaux: [
      [[-46, 13], [-36, 10], [-26, 5], [-17, 7.5], [-8, 3], [0, 5.5], [9, 8]],
      [[17, 10], [25, 15], [33, 12], [46, 16]],
    ],
    chemin: [[0, -15], [8, -11], [17, -7], [24, 1], [26, 14], [19, 23], [7, 25.5], [-6, 21], [-15, 14], [-20, 6], [-21, -3], [-15, -12], [-7, -16]],
    troncs: [0.12, 0.27, 0.45, 0.58, 0.8],
    barres: parcours([-9, -3, 3], -3.9),
    arbres: ([[19, -15], [24.5, -11], [14.5, -20]] as P2[]).map(([x, z]) => ({ x, z, s: 1.05, genre: 'pommier' })),
    bois: [
      { essais: 700, x: [-29, 29], z: [12, 30], ecart: 3.8, genres: ['feuillu', 'sapin'] },
      { essais: 700, x: [-29, 29], z: [-29, 10], ecart: 6, genres: ['feuillu'] },
    ],
    // Le petit parcours et le champ de fleurs restent dégagés
    clairiere: (x, z) => x > -13 && x < 8 && z > -9 && z < 2,
    rochers: [[6.2, 13.2], [19.6, 4.2], [-24, 9.4], [-11.5, 7.6], [27.5, -5], [-26, -10]],
    objets: [],
  },
  foret: {
    id: 'foret', bosses: 1.15, mer: null, graine: 41,
    etang: { x: -15, z: 13, r: 4, eau: -0.07 },
    ruisseaux: [[[-13, 10], [-7, 5], [1, 7], [8, 2.5], [16, 5], [25, 1], [36, 4], [46, 2]]],
    chemin: [[0, -15], [-9, -9], [-19, -9], [-25, 0], [-23, 8], [-23, 18], [-14, 23], [-3, 17], [6, 14], [13, 21], [23, 18], [26, 8], [21, -4], [24, -14], [14, -20], [7, -14]],
    troncs: [0.08, 0.2, 0.36, 0.47, 0.66, 0.78, 0.9],
    barres: [],
    arbres: [],
    bois: [{ essais: 1500, x: [-30, 30], z: [-30, 30], ecart: 4.3, genres: ['feuillu', 'sapin'] }],
    clairiere: (x, z) => Math.hypot(x - 1, z + 3) < 5.5,
    rochers: [[-9, 1.5], [12, 9], [-20, 3.5], [18, 11.5], [3.5, 21.5]],
    objets: [
      { genre: 'champignon', x: 3.6, z: -1.4, s: 1.25, r: 0.95 },
      { genre: 'champignon', x: 5.2, z: -3.2, s: 0.8, r: 0.75 },
      { genre: 'champignon', x: -20, z: -14.5, s: 1.1, r: 0.9 },
      { genre: 'champignon', x: 9.5, z: 24.5, s: 1.3, r: 0.95 },
      { genre: 'souche', x: -3.6, z: -4.4, s: 1, r: 0.8 },
    ],
  },
  plage: {
    id: 'plage', bosses: 0.7, mer: 9, graine: 57, etang: null, ruisseaux: [],
    chemin: [[0, -15], [10, -13], [19, -8], [25, 0], [17, 4], [8, 3], [-2, 5], [-12, 2.5], [-22, 4], [-27, -3], [-20, -11], [-9, -11]],
    troncs: [0.14, 0.4, 0.7, 0.87],
    barres: parcours([-9, -3, 3], -3.9),
    arbres: ([[9, -7.5], [-13.5, -5.5], [16, -1.5], [-24, -14]] as P2[]).map(([x, z]) => ({ x, z, s: 1.15, genre: 'palmier' })),
    bois: [{ essais: 700, x: [-30, 30], z: [-30, -4], ecart: 5, genres: ['palmier'] }],
    clairiere: (x, z) => (x > -13 && x < 8 && z > -9) || vueMaison(x, z),
    rochers: [[-28, 5.4], [28.5, 3.5], [-17.5, -1.5], [22, -13]],
    objets: [
      { genre: 'parasol', x: 13, z: -1.6, s: 1, r: 1.2, tour: 0.4 },
      { genre: 'parasol', x: -17, z: 7, s: 1, r: 1.2, tour: -0.7 },
      { genre: 'chateau', x: 3.5, z: 0.4, s: 1, r: 1.15, tour: 0.3 },
      { genre: 'barque', x: 21, z: 7.2, s: 1, r: 1.7, tour: 1.2 },
    ],
  },
  neige: {
    id: 'neige', bosses: 1.25, mer: null, graine: 73,
    etang: { x: 11, z: 8, r: 7, eau: 0.005, glace: true },
    ruisseaux: [[[-46, 12], [-34, 15], [-25, 11], [-16, 14], [-7, 11], [-3, 18], [2, 26], [0, 36], [3, 46]]],
    chemin: [[0, -15], [9, -13], [19, -14], [26, -6], [23, 4], [24, 15], [15, 20], [5, 19.5], [-5, 8], [-14, 5], [-23, 6], [-26, -5], [-19, -13], [-8, -10]],
    troncs: [0.1, 0.3, 0.42, 0.72, 0.86],
    barres: parcours([-9, -3, 3], -3.9),
    arbres: [],
    bois: [{ essais: 1100, x: [-30, 30], z: [-30, 30], ecart: 5, genres: ['sapin'] }],
    clairiere: (x, z) => (x > -13 && x < 9 && z > -9 && z < 2) || vueMaison(x, z),
    rochers: [[-10, 14.5], [27, -13], [-28, 1], [8.5, 23.5]],
    objets: [
      { genre: 'sapinNoel', x: 15, z: -6.5, s: 1, r: 1.9 },
      { genre: 'igloo', x: -19, z: -1.5, s: 1, r: 2.2, tour: 0.9 },
    ],
  },
};

const faits = new Map<IdLieu, Terrain>();
export const terrain = (id: IdLieu) => faits.get(id) ?? faits.set(id, creerTerrain(PLANS[id])).get(id)!;
