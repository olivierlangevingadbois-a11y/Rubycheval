// Les photos de l'album. Chacune a sa propre case dans le coffre de la tablette : elles ne
// ralentissent pas la sauvegarde du jeu, et ne peuvent pas l'abîmer.
import type { Coffre } from './coffre';

const CLE = 'photo-';
export const MAX_PHOTOS = 40;
export interface Photo { id: string; image: string }

/** Sans stockage (aperçu), les photos durent le temps de la partie. */
export class Photos {
  liste: Photo[] = [];

  constructor(private coffre: Coffre) {}

  async charger() {
    const anciennes = (await this.coffre.lire(CLE)).map(([id, image]) => ({ id, image }));
    this.liste = [...anciennes.filter((p) => p.image.startsWith('data:image/')), ...this.liste];
  }

  /** L'album plein, la plus vieille photo laisse sa place. */
  ajouter(image: string, maintenant = Date.now()) {
    const dernier = Number(this.liste.at(-1)?.id.slice(CLE.length)) || 0;
    const p = { id: CLE + String(Math.max(maintenant, dernier + 1)).padStart(15, '0'), image };
    while (this.liste.length >= MAX_PHOTOS) this.enlever(this.liste[0].id);
    this.coffre.ecrire(p.id, image);
    this.liste.push(p);
    return p;
  }

  enlever(id: string) {
    this.liste = this.liste.filter((p) => p.id !== id);
    this.coffre.ecrire(id, null);
  }

  vider() {
    for (const p of [...this.liste]) this.enlever(p.id);
  }
}
