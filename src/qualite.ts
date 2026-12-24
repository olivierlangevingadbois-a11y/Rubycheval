// Ajuste la qualité tout seul pour que le jeu reste fluide sur la tablette.

export interface Niveau {
  pixels: number;
  ombres: boolean;
  herbe: number;
}

export const NIVEAUX: Niveau[] = [
  { pixels: 1.5, ombres: true, herbe: 1 },
  { pixels: 1.25, ombres: true, herbe: 0.6 },
  { pixels: 1, ombres: false, herbe: 0.35 },
  { pixels: 0.75, ombres: false, herbe: 0.15 },
];

export class Qualite {
  ips = 60;
  private images = 0;
  private temps = 0;
  private lents = 0;

  constructor(public niveau: number, private fixe: boolean, private appliquer: (n: Niveau) => void) {
    appliquer(NIVEAUX[niveau]);
  }

  /** À appeler à chaque image, avec la durée réelle de l'image en secondes. */
  image(dt: number) {
    if (dt > 0.5) return; // retour d'arrière-plan
    this.images++;
    this.temps += dt;
    if (this.temps < 1) return;
    this.ips = this.images / this.temps;
    this.images = this.temps = 0;
    this.lents = this.ips < 38 ? this.lents + 1 : 0;
    if (this.lents >= 3 && !this.fixe && this.niveau < NIVEAUX.length - 1) {
      this.lents = 0;
      this.appliquer(NIVEAUX[++this.niveau]);
    }
  }
}
