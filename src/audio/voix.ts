// La voix du jeu. Les fichiers déposés dans src/voix/ (acc-01.mp3, etc.) sont pris
// automatiquement. Sans fichier, la phrase s'affiche seulement à l'écran.

import { PHRASES, type CodePhrase } from '../data/phrases';

const fichiers = Object.fromEntries(
  Object.entries(import.meta.glob('../voix/*.{mp3,m4a,ogg,wav}', { eager: true, query: '?url', import: 'default' })).map(
    ([chemin, url]) => [chemin.split('/').pop()!.split('.')[0], url as string],
  ),
);

let enCours: HTMLAudioElement | null = null;
let efface = 0;
let volume = 1;

/** Réglage des parents, de 0 à 1. */
export const reglerVoix = (v: number) => { volume = v; };

/** Dit une phrase, et l'affiche en grosses lettres. */
export function dire(code: CodePhrase) {
  const legende = document.getElementById('legende')!;
  legende.textContent = PHRASES[code].replace(/ ([!?])/g, '\u00a0$1'); // jamais de « ! » seul à la ligne
  legende.classList.add('visible');
  clearTimeout(efface);
  efface = window.setTimeout(() => legende.classList.remove('visible'), 3200);

  enCours?.pause();
  enCours = null;
  if (!fichiers[code]) return;
  enCours = new Audio(fichiers[code]);
  enCours.volume = volume;
  enCours.play().catch(() => {});
}

export const auHasard = <T>(liste: readonly T[]): T => liste[Math.floor(Math.random() * liste.length)];

document.addEventListener('visibilitychange', () => document.hidden && enCours?.pause());
