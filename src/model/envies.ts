// Les petites envies du cheval. Ruby peut les combler ou les ignorer : rien de grave n'arrive.

export type Soin = 'carotte' | 'pomme' | 'foin' | 'eau' | 'brosse' | 'calin';
export const SOINS: Soin[] = ['carotte', 'pomme', 'foin', 'eau', 'brosse', 'calin'];
const REPAS: Soin[] = ['carotte', 'pomme', 'foin'];

/** Nombre d'envies par partie. Ensuite, le cheval est comblé et n'en demande plus. */
export const ENVIES_PAR_PARTIE = 6;

export class Envies {
  actuelle: Soin | null = null;
  private reste = ENVIES_PAR_PARTIE;
  private vues: Soin[] = [];

  constructor(private hasard: () => number = Math.random) {}

  get comble() {
    return this.reste === 0 && !this.actuelle;
  }

  /** Choisit une nouvelle envie, différente des dernières. Rien si le cheval est comblé. */
  suivante(): Soin | null {
    if (this.actuelle || !this.reste) return this.actuelle;
    const recentes = this.vues.slice(-3);
    // Jamais deux repas de suite
    const repas = REPAS.includes(recentes[recentes.length - 1]);
    const possibles = SOINS.filter((s) => !recentes.includes(s) && !(repas && REPAS.includes(s)));
    this.actuelle = possibles[Math.floor(this.hasard() * possibles.length)];
    this.vues.push(this.actuelle);
    this.reste--;
    return this.actuelle;
  }

  /** Pour les vérifications : choisit l'envie au lieu de la tirer au hasard. */
  forcer(soin: Soin) {
    this.actuelle = soin;
    this.vues.push(soin);
    this.reste--;
  }

  /** Un soin vient d'être donné. Dit si c'était l'envie du moment (tous les repas se valent). */
  donner(soin: Soin): boolean {
    const e = this.actuelle;
    if (!e || !(e === soin || (REPAS.includes(e) && REPAS.includes(soin)))) return false;
    this.actuelle = null;
    return true;
  }
}
