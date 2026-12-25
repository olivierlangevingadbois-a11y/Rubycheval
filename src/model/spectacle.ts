// Le spectacle : trois numéros, et un ruban pour chacun. Rien n'est perdu ni raté, et il n'y a
// pas de classement : une réponse à côté est juste une occasion de recommencer.

import type { CodePhrase } from '../data/phrases';
import type { ChevalSauve } from './sauvegarde';

export const NUMEROS = [
  { id: 'couleurs', nom: 'Les barrières de couleur', ruban: '#3f97e0' },
  { id: 'compter', nom: 'Le cheval qui compte', ruban: '#e2453f' },
  { id: 'figures', nom: 'Le grand spectacle', ruban: '#f0b429' },
] as const satisfies { id: string; nom: string; ruban: string }[];
export type Numero = (typeof NUMEROS)[number]['id'];

export const lireRubans = (x: unknown): Numero[] => NUMEROS.map((n) => n.id).filter((id) => Array.isArray(x) && x.includes(id));
export const aRuban = (c: ChevalSauve, n: Numero) => !!c.rubans?.includes(n);
/** Le cheval reçoit ce ruban. Faux s'il l'avait déjà. */
export function recevoirRuban(c: ChevalSauve, n: Numero) {
  if (aRuban(c, n)) return false;
  c.rubans = lireRubans([...(c.rubans ?? []), n]);
  return true;
}

export type Hasard = () => number;
const entre = (r: Hasard, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
export function melanger<T>(l: readonly T[], r: Hasard): T[] {
  const m = [...l];
  for (let i = m.length - 1; i > 0; i--) {
    const j = entre(r, 0, i);
    [m[i], m[j]] = [m[j], m[i]];
  }
  return m;
}

/** Combien de tours dans un numéro. */
export const TOURS = 3;

// --- Les couleurs --------------------------------------------------------------
export interface Couleur { nom: string; couleur: string; voix: CodePhrase }
export const COULEURS = {
  rouge: { nom: 'rouge', couleur: '#e2362f', voix: 'col-09' },
  bleu: { nom: 'bleu', couleur: '#2f8fe6', voix: 'col-07' },
  jaune: { nom: 'jaune', couleur: '#ffd21f', voix: 'col-11' },
  vert: { nom: 'vert', couleur: '#3fae52', voix: 'col-10' },
  rose: { nom: 'rose', couleur: '#ff86b8', voix: 'col-05' },
  violet: { nom: 'violet', couleur: '#8a55d6', voix: 'col-06' },
} as const satisfies Record<string, Couleur>;
export type NomCouleur = keyof typeof COULEURS;
/** Trois couleurs toujours bien différentes : jamais le rose à côté du rouge, ni le bleu à côté du violet. */
export const TRIOS: NomCouleur[][] = [
  ['rouge', 'bleu', 'jaune'], ['vert', 'rose', 'bleu'], ['violet', 'jaune', 'vert'], ['rouge', 'jaune', 'violet'], ['bleu', 'jaune', 'rose'], ['vert', 'violet', 'rouge'],
];
/** Les barrières, de gauche à droite, et celles à sauter dans l'ordre : une, puis deux, puis trois. */
export function tirerCouleurs(tour: number, r: Hasard, avant?: NomCouleur[]) {
  const possibles = TRIOS.filter((t) => t !== avant), trio = possibles[entre(r, 0, possibles.length - 1)];
  return { trio, barrieres: melanger(trio, r), suite: melanger(trio, r).slice(0, tour + 1) };
}

// --- Compter -------------------------------------------------------------------
export const NOMBRE_MAX = 10;
const FOURCHETTES = [[2, 4], [4, 6], [6, 9]] as const;
export const OBJETS = ['carotte', 'pomme', 'fer'] as const;
/** Combien d'objets, et trois réponses voisines, de la plus petite à la plus grande. */
export function tirerCompte(tour: number, r: Hasard, avant = 0) {
  const [a, b] = FOURCHETTES[Math.min(tour, TOURS - 1)];
  let nombre = entre(r, a, b);
  if (nombre === avant) nombre = nombre < b ? nombre + 1 : a;
  // La bonne réponse est au début, au milieu ou à la fin
  const debut = Math.min(NOMBRE_MAX - 2, Math.max(1, nombre - entre(r, 0, 2)));
  return { nombre, objet: OBJETS[tour % OBJETS.length], choix: [debut, debut + 1, debut + 2] };
}
export const voixNombre = (n: number) => `nb-${String(n).padStart(2, '0')}` as CodePhrase;

// --- Les figures -----------------------------------------------------------------
export const FIGURES = [
  { id: 'reverence', nom: 'La révérence', voix: 'spe-06' },
  { id: 'cabrer', nom: 'Debout', voix: 'spe-07' },
  { id: 'tourner', nom: 'Tourner', voix: 'spe-08' },
  { id: 'danser', nom: 'Danser', voix: 'spe-09' },
  { id: 'sauter', nom: 'Sauter', voix: 'bal-11' },
  { id: 'galoper', nom: 'Galoper', voix: 'bal-10' },
] as const satisfies { id: string; nom: string; voix: CodePhrase }[];
export type Figure = (typeof FIGURES)[number]['id'];
/** Après autant de figures, au choix, c'est le grand final. */
export const PROGRAMME = 4;
