// Les petites envies du cheval. Ruby peut les combler ou les ignorer : rien de grave n'arrive.

export type Soin = 'carotte' | 'pomme' | 'foin' | 'eau' | 'brosse' | 'calin';
/** Le cheval peut aussi avoir envie de sortir. */
export type Envie = Soin | 'balade';
export const SOINS: Soin[] = ['carotte', 'pomme', 'foin', 'eau', 'brosse', 'calin'];
export const ENVIES: Envie[] = [...SOINS, 'balade'];
const REPAS: Envie[] = ['carotte', 'pomme', 'foin'];

/** Nombre d'envies par partie. Ensuite, le cheval est comblé et n'en demande plus. */
export const ENVIES_PAR_PARTIE = 6;

export class Envies {
  actuelle: Envie | null = null;
  /** Ce qu'il voudra ensuite, quoi qu'il arrive. */
  private prevues: Envie[] = [];
  private reste = ENVIES_PAR_PARTIE;
  private vues: Envie[] = [];

  constructor(private hasard: () => number = Math.random) {}

  get comble() {
    return this.reste === 0 && !this.actuelle && !this.prevues.length;
  }

  /** Choisit une nouvelle envie, différente des dernières. Rien si le cheval est comblé. */
  suivante(): Envie | null {
    if (this.actuelle) return this.actuelle;
    const prevue = this.prevues.shift();
    if (prevue) {
      this.vues.push(prevue);
      return (this.actuelle = prevue);
    }
    if (!this.reste) return null;
    const recentes = this.vues.slice(-3);
    // Jamais deux repas de suite
    const repas = REPAS.includes(recentes[recentes.length - 1]);
    const possibles = ENVIES.filter((s) => !recentes.includes(s) && !(repas && REPAS.includes(s)));
    this.actuelle = possibles[Math.floor(this.hasard() * possibles.length)];
    this.vues.push(this.actuelle);
    this.reste--;
    return this.actuelle;
  }

  /** Au retour d'une balade, le cheval a soif et il est un peu sale. */
  apresBalade() {
    this.actuelle = null;
    this.prevues = ['eau', 'brosse'];
  }

  /** Pour les vérifications : choisit l'envie au lieu de la tirer au hasard. */
  forcer(soin: Envie) {
    this.actuelle = soin;
    this.vues.push(soin);
    this.reste--;
  }

  /** Un soin vient d'être donné. Dit si c'était l'envie du moment (tous les repas se valent). */
  donner(soin: Envie): boolean {
    const e = this.actuelle;
    this.prevues = this.prevues.filter((p) => p !== soin); // déjà fait : il ne le redemandera pas
    if (!e || !(e === soin || (REPAS.includes(e) && REPAS.includes(soin)))) return false;
    this.actuelle = null;
    return true;
  }
}
