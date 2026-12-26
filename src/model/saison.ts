// Les décors de saison de l'écurie. Le calendrier en propose un, mais Ruby peut choisir
// n'importe lequel, n'importe quand : il n'y a rien à manquer.

import type { CodePhrase } from '../data/phrases';
import type { Partie } from './sauvegarde';

export type Fete = 'noel' | 'halloween' | 'paques';
export type IdDecor = Fete | 'aucun';
export const DECORS: { id: IdDecor; nom: string; voix: CodePhrase }[] = [
  { id: 'noel', nom: 'Noël', voix: 'sai-02' },
  { id: 'halloween', nom: 'Halloween', voix: 'sai-03' },
  { id: 'paques', nom: 'Pâques', voix: 'sai-04' },
  { id: 'aucun', nom: 'Sans décor', voix: 'sai-05' },
];

/** Le choix de Ruby. Il tient jusqu'à ce que le calendrier change de fête (`pendant`). */
export interface ChoixDecor { id: IdDecor; pendant: IdDecor }

const JOUR = 86400000;
/** Le dimanche de Pâques (calcul de Meeus), à midi pour éviter les changements d'heure. */
export function dimancheDePaques(annee: number) {
  const a = annee % 19, b = Math.floor(annee / 100), c = annee % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return new Date(annee, Math.floor(n / 31) - 1, (n % 31) + 1, 12);
}

/** Ce que dit le calendrier. */
export function feteDuJour(d: Date): IdDecor {
  const mois = d.getMonth() + 1, jour = d.getDate();
  if (mois === 12 || (mois === 1 && jour <= 6)) return 'noel';
  if (mois === 10 || (mois === 11 && jour <= 2)) return 'halloween';
  const ecart = Math.round((new Date(d.getFullYear(), d.getMonth(), jour, 12).getTime() - dimancheDePaques(d.getFullYear()).getTime()) / JOUR);
  return ecart >= -21 && ecart <= 7 ? 'paques' : 'aucun';
}

export function decorActuel(p: Partie, d: Date): IdDecor {
  const fete = feteDuJour(d);
  return p.decor?.pendant === fete ? p.decor.id : fete;
}

export function choisirDecor(p: Partie, id: IdDecor, d: Date) {
  p.decor = { id, pendant: feteDuJour(d) };
}

export function lireDecor(x: unknown): ChoixDecor | undefined {
  const c = x as Partial<ChoixDecor> | null | undefined, connu = (i: unknown) => DECORS.some((f) => f.id === i);
  return c && connu(c.id) && connu(c.pendant) ? { id: c.id!, pendant: c.pendant! } : undefined;
}
