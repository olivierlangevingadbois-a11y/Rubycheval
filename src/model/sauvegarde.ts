// Sauvegarde du jeu dans la tablette. Une sauvegarde abîmée ne bloque jamais le jeu.

import { coffre } from './coffre';
import { accessoire, basculer, TEINTES } from '../data/accessoires';
import { LONGUEUR_NOM } from '../data/noms';
import { lireDecor, type ChoixDecor } from './saison';
import { lireRubans, type Numero } from './spectacle';
import { basculerMarque, CRINIERES, MARQUES, ROBES, type Apparence } from '../data/robes';

export const VERSION = 1;
const CLE = 'rubycheval';

export interface ChevalSauve extends Apparence {
  id: string;
  /** Vide tant que Ruby ne l'a pas choisi. */
  nom: string;
  /** Ne fait que monter. */
  amitie: number;
  /** Gagnés au spectacle, un par numéro. */
  rubans?: Numero[];
}

/** Le bébé, toujours avec sa maman (l'identifiant d'un cheval). */
export interface Poulain extends ChevalSauve {
  maman: string;
}

/** Réglages des parents : volumes de 0 à 1. */
export interface Reglages {
  voix: number;
  bruits: number;
}

export interface Partie {
  version: number;
  chevaux: ChevalSauve[];
  /** Le cheval dont Ruby s'occupe en ce moment. */
  actif: string;
  /** Les autocollants déjà gagnés. */
  autocollants: string[];
  reglages: Reglages;
  poulain?: Poulain;
  /** Le décor de l'écurie, si Ruby en a choisi un. */
  decor?: ChoixDecor;
}

export const nouvellePartie = (): Partie => ({
  version: VERSION,
  chevaux: [{ id: 'cheval-1', nom: '', silhouette: 'cheval', robe: 'alezan', criniere: 'dore', marques: [], accessoires: [], teinte: 'rose', amitie: 0 }],
  actif: 'cheval-1',
  autocollants: [],
  reglages: { voix: 1, bruits: 1 },
});

const volume = (x: unknown) => (typeof x === 'number' && x >= 0 && x <= 1 ? x : 1);
const mots = (x: unknown) => (Array.isArray(x) ? x.filter((m) => typeof m === 'string') : []);

function lireCheval(x: unknown): ChevalSauve | null {
  const c = x as Partial<ChevalSauve> | null;
  if (!c || typeof c !== 'object' || typeof c.id !== 'string') return null;
  return {
    ...c, // garde les champs qu'une version plus récente aurait ajoutés
    id: c.id,
    silhouette: c.silhouette === 'poney' ? 'poney' : 'cheval',
    robe: ROBES.some((r) => r.id === c.robe) ? c.robe! : ROBES[0].id,
    criniere: CRINIERES.some((r) => r.id === c.criniere) ? c.criniere! : 'dore',
    nom: typeof c.nom === 'string' ? c.nom.trim().slice(0, LONGUEUR_NOM) : '',
    // Remis un par un : deux accessoires ne peuvent pas prendre la même place
    marques: [...new Set(mots(c.marques))].filter((m) => MARQUES.some((x) => x.id === m)).reduce<string[]>(basculerMarque, []),
    accessoires: [...new Set(mots(c.accessoires))].filter(accessoire).reduce<string[]>(basculer, []),
    teinte: TEINTES.some((t) => t.id === c.teinte) ? c.teinte! : 'rose',
    amitie: Number.isFinite(c.amitie) ? Math.max(0, c.amitie!) : 0,
    rubans: lireRubans(c.rubans).length ? lireRubans(c.rubans) : undefined,
  };
}

function lirePoulain(x: unknown, chevaux: ChevalSauve[]): Poulain | undefined {
  const c = lireCheval(x), maman = (x as Partial<Poulain> | null)?.maman;
  return c ? { ...c, id: 'poulain', silhouette: 'poulain', accessoires: [], maman: (chevaux.find((m) => m.id === maman) ?? chevaux[0]).id } : undefined;
}

export function lirePartie(texte: string | null): Partie {
  try {
    const p = JSON.parse(texte ?? '') as Partial<Partie>;
    // Les futures versions ajouteront ici leurs migrations (p.version < 2, etc.)
    const chevaux = (Array.isArray(p.chevaux) ? p.chevaux : []).map(lireCheval).filter((c) => c !== null);
    if (!chevaux.length) return nouvellePartie();
    return {
      ...p,
      version: Math.max(VERSION, Number(p.version) || 0),
      chevaux,
      actif: chevaux.some((c) => c.id === p.actif) ? p.actif! : chevaux[0].id,
      autocollants: [...new Set(mots(p.autocollants))],
      poulain: lirePoulain(p.poulain, chevaux),
      decor: lireDecor(p.decor),
      reglages: { voix: volume(p.reglages?.voix), bruits: volume(p.reglages?.bruits) },
    };
  } catch {
    return nouvellePartie();
  }
}

/** La partie en un seul mot, à copier ailleurs avant de changer de tablette. */
export const coder = (p: Partie) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(p))));

/** Relit un code de sauvegarde. Rien s'il est abîmé. */
export function decoder(code: string): Partie | null {
  try {
    const texte = new TextDecoder().decode(Uint8Array.from(atob(code.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
    return JSON.parse(texte).chevaux.some(lireCheval) ? lirePartie(texte) : null;
  } catch {
    return null;
  }
}

// La partie est rangée à deux endroits : le coffre, écrit tout de suite, et localStorage, où sont
// les parties des premières versions du jeu. `rang` augmente à chaque sauvegarde.
let rang = 0;
const rangDe = (texte: string | null) => {
  try {
    return Number(JSON.parse(texte!).rang) || 0;
  } catch {
    return -1;
  }
};
export const plusRecente = (a: string | null, b: string | null) => (rangDe(b) > rangDe(a) ? b : a);

export async function charger(): Promise<Partie> {
  let locale: string | null = null;
  try {
    locale = localStorage.getItem(CLE);
  } catch {
    // stockage bloqué (aperçu)
  }
  const texte = plusRecente(locale, (await coffre.lire('partie'))[0]?.[1] ?? null);
  rang = Math.max(0, rangDe(texte));
  return lirePartie(texte);
}

export function sauver(p: Partie) {
  const texte = JSON.stringify({ ...p, rang: ++rang });
  coffre.ecrire('partie', texte);
  try {
    localStorage.setItem(CLE, texte);
  } catch {
    // Pas de stockage : le jeu continue sans sauvegarder
  }
}
