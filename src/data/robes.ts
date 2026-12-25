// Couleurs des chevaux. Les codes « voix » renvoient à PHRASES-A-ENREGISTRER.md.

import type { CodePhrase } from './phrases';

/** Ce que Ruby peut choisir. */
export type Silhouette = 'cheval' | 'poney';
/** Toutes les formes de corps : le poulain vient tout seul, on ne le choisit pas. */
export type Corps = Silhouette | 'poulain';
export type Motif = 'pie' | 'appaloosa' | 'pommele';

export interface Robe {
  id: string;
  nom: string;
  voix: CodePhrase;
  corps: string;
  /** Bas des pattes. */
  pattes: string;
  museau: string;
  ventre: string;
  criniere: string;
  motif?: Motif;
  tache?: string;
}

export const ROBES: Robe[] = [
  { id: 'alezan', nom: 'Alezan', voix: 'rob-01', corps: '#c4692f', pattes: '#a95424', museau: '#e0a27c', ventre: '#d98a52', criniere: 'dore' },
  { id: 'bai', nom: 'Bai', voix: 'rob-02', corps: '#8a4f2b', pattes: '#33231d', museau: '#4a3027', ventre: '#a56a41', criniere: 'noir' },
  { id: 'noir', nom: 'Noir', voix: 'rob-03', corps: '#3d383f', pattes: '#2b272d', museau: '#5a5058', ventre: '#4a444c', criniere: 'noir' },
  { id: 'gris', nom: 'Gris', voix: 'rob-04', corps: '#dedcdc', pattes: '#a9a7ac', museau: '#b9a9ab', ventre: '#f2f0ee', criniere: 'blanc', motif: 'pommele', tache: '#c0bfc4' },
  { id: 'palomino', nom: 'Palomino', voix: 'rob-05', corps: '#e3b05a', pattes: '#edc987', museau: '#d6a08a', ventre: '#f2d59a', criniere: 'blanc' },
  { id: 'pie', nom: 'Pie', voix: 'rob-06', corps: '#f7f1ea', pattes: '#f7f1ea', museau: '#e8b7ab', ventre: '#fffaf4', criniere: 'brun', motif: 'pie', tache: '#94542f' },
  { id: 'appaloosa', nom: 'Appaloosa', voix: 'rob-07', corps: '#a9714b', pattes: '#7d4e33', museau: '#d8a592', ventre: '#c08a64', criniere: 'brun', motif: 'appaloosa', tache: '#fbf5ee' },
];

export interface CouleurCriniere {
  id: string;
  nom: string;
  voix: CodePhrase;
  /** Une couleur, ou plusieurs pour un dégradé le long de la crinière. */
  teintes: string[];
}

export const CRINIERES: CouleurCriniere[] = [
  { id: 'noir', nom: 'Noir', voix: 'col-01', teintes: ['#2d2730'] },
  { id: 'brun', nom: 'Brun', voix: 'col-02', teintes: ['#6b3d24'] },
  { id: 'blanc', nom: 'Blanc', voix: 'col-03', teintes: ['#fbf4e6'] },
  { id: 'dore', nom: 'Doré', voix: 'col-04', teintes: ['#f0bd5a'] },
  { id: 'rose', nom: 'Rose', voix: 'col-05', teintes: ['#f58cb8'] },
  { id: 'violet', nom: 'Violet', voix: 'col-06', teintes: ['#a57be0'] },
  { id: 'bleu', nom: 'Bleu', voix: 'col-07', teintes: ['#5fb0ee'] },
  { id: 'arc-en-ciel', nom: 'Arc-en-ciel', voix: 'col-08', teintes: ['#f4697b', '#fba352', '#fbdc5c', '#74cf7a', '#5fb0ee', '#a57be0'] },
];

/** Marques blanches. L'étoile et la liste se remplacent ; les balzanes s'ajoutent. */
export const MARQUES = [
  { id: 'etoile', nom: 'Étoile sur le front' },
  { id: 'liste', nom: 'Liste sur le nez' },
  { id: 'balzanes', nom: 'Chaussettes blanches' },
] as const;
export function basculerMarque(marques: string[], id: string): string[] {
  if (marques.includes(id)) return marques.filter((m) => m !== id);
  return [...marques.filter((m) => (m === 'balzanes') !== (id === 'balzanes')), id];
}

export interface Apparence {
  silhouette: Corps;
  robe: string;
  criniere: string;
  marques: string[];
  accessoires: string[];
  /** Couleur des accessoires. */
  teinte: string;
  /** Le bébé d'un poney est plus petit que celui d'un grand cheval. */
  taille?: number;
}

export const robe = (id: string) => ROBES.find((r) => r.id === id) ?? ROBES[0];
export const criniere = (id: string) => CRINIERES.find((c) => c.id === id) ?? CRINIERES[0];
