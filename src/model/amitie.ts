// L'amitié entre Ruby et son cheval. Elle ne fait que monter.

export const POINTS = { soin: 1, envie: 3 };

/** Points nécessaires pour atteindre un niveau : 8, 24, 48, 80… */
export const seuil = (niveau: number) => 4 * niveau * (niveau + 1);

export function niveau(points: number) {
  let n = 0;
  while (points >= seuil(n + 1)) n++;
  return n;
}

/** Remplissage du cœur vers le prochain niveau, de 0 à 1. */
export function progres(points: number) {
  const n = niveau(points);
  return (points - seuil(n)) / (seuil(n + 1) - seuil(n));
}
