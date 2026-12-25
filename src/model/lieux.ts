// Quels chemins de balade sont ouverts. Rien n'est gardé en mémoire : tout vient de l'amitié
// et des autocollants, et un chemin ouvert ne se referme jamais.

import { LIEUX, type Lieu } from '../data/lieux';
import { amitieTotale } from './ecurie';
import type { Partie } from './sauvegarde';

export const ouvert = (p: Partie, l: Lieu) => amitieTotale(p) >= l.seuil;
export const ouverts = (p: Partie) => LIEUX.filter((l) => ouvert(p, l));
/** À quel point un chemin est près de s'ouvrir, de 0 à 1. */
export const avance = (p: Partie, l: Lieu) => (l.seuil ? Math.min(1, amitieTotale(p) / l.seuil) : 1);
/** Ouvert, mais Ruby n'y est jamais allée. */
export const aDecouvrir = (p: Partie, l: Lieu) => l.id !== 'pre' && ouvert(p, l) && !p.autocollants.includes(l.id);
