// Les petites envies du cheval. Ruby peut les combler ou les ignorer : rien de grave n'arrive.

export type Soin = 'carotte' | 'pomme' | 'foin' | 'eau' | 'brosse' | 'laver' | 'sabots' | 'stalle' | 'coiffer' | 'calin' | 'dodo';
/** Le cheval peut aussi avoir envie de sortir. */
export type Envie = Soin | 'balade';
/** Les envies tirées au hasard. Le dodo vient tout seul, quand le cheval est comblé. */
export const AU_HASARD: Envie[] = ['carotte', 'pomme', 'foin', 'eau', 'brosse', 'laver', 'sabots', 'stalle', 'coiffer', 'calin', 'balade'];
export const ENVIES: Envie[] = [...AU_HASARD, 'dodo'];
const REPAS: Envie[] = ['carotte', 'pomme', 'foin'];

/** Nombre d'envies par jour. Ensuite, le cheval est comblé : il a sommeil, puis ne demande plus rien. */
export const ENVIES_PAR_PARTIE = 6;

export class Envies {
  actuelle: Envie | null = null;
  /** Ce qu'il voudra ensuite, quoi qu'il arrive. */
  private prevues: Envie[] = [];
  private reste = ENVIES_PAR_PARTIE;
  private vues: Envie[] = [];
  private sommeil = false;
  /** Il vient d'être lavé : pas besoin de la brosse avant quelques envies. */
  private propre = 0;

  constructor(private hasard: () => number = Math.random) {}

  get comble() {
    return this.reste === 0 && !this.actuelle && !this.prevues.length;
  }

  /** Choisit une nouvelle envie, différente des dernières. `sauf` : ce qui n'a pas de sens en ce moment. */
  suivante(sauf: Envie[] = []): Envie | null {
    if (this.actuelle) return this.actuelle;
    const prevue = this.prevues.shift();
    if (prevue) {
      this.vues.push(prevue);
      return (this.actuelle = prevue);
    }
    if (!this.reste) {
      if (this.sommeil) return null;
      this.sommeil = true;
      return (this.actuelle = 'dodo');
    }
    const recentes = this.vues.slice(-3);
    // Jamais deux repas de suite
    const repas = REPAS.includes(recentes[recentes.length - 1]);
    const lave = this.propre-- > 0;
    const possibles = AU_HASARD.filter((s) => !recentes.includes(s) && !(lave && s === 'brosse') && !sauf.includes(s) && !(repas && REPAS.includes(s)));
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

  /** Le cheval a dormi : une nouvelle journée commence. */
  nouveauJour() {
    this.actuelle = null;
    this.prevues = [];
    this.reste = ENVIES_PAR_PARTIE;
    this.sommeil = false;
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
    // Déjà fait : il ne le redemandera pas (un cheval lavé n'a plus besoin d'être brossé)
    this.prevues = this.prevues.filter((p) => p !== soin && !(soin === 'laver' && p === 'brosse'));
    if (soin === 'laver') this.propre = 3;
    if (!e || !(e === soin || (REPAS.includes(e) && REPAS.includes(soin)))) return false;
    this.actuelle = null;
    return true;
  }
}
