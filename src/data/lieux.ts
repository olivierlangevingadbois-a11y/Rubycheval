// Les lieux de balade. Le pré est ouvert dès le départ ; les autres chemins s'ouvrent avec
// l'amitié de tous les chevaux ensemble, et restent ouverts pour toujours.

import type { CodePhrase } from './phrases';

export type IdLieu = 'pre' | 'foret' | 'plage' | 'neige';
export interface Lieu {
  id: IdLieu;
  nom: string;
  voix: CodePhrase;
  /** Points d'amitié nécessaires. Entre deux arrivées de chevaux, pour alterner les surprises. */
  seuil: number;
  /** Toile peinte qui sert d'image (voir monde/toiles.ts). */
  toile: string;
}

export const LIEUX: Lieu[] = [
  { id: 'pre', nom: 'Le pré fleuri', voix: 'bal-03', seuil: 0, toile: 'fleurs' },
  { id: 'foret', nom: 'La forêt', voix: 'bal-04', seuil: 16, toile: 'foret' },
  { id: 'plage', nom: 'La plage', voix: 'bal-05', seuil: 36, toile: 'plage' },
  { id: 'neige', nom: 'La montagne enneigée', voix: 'bal-06', seuil: 64, toile: 'neige' },
];
