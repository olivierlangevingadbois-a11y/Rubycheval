// Un petit coffre dans la tablette (IndexedDB). localStorage attend parfois plusieurs minutes
// avant d'écrire pour de bon ; ici, tout est gardé tout de suite, même si le jeu est fermé d'un coup.

export interface Coffre {
  /** Tout ce dont la clé commence par `debut`, dans l'ordre des clés. */
  lire(debut: string): Promise<[string, string][]>;
  /** Range une valeur, ou l'enlève si elle est vide. Sans stockage, ne fait rien. */
  ecrire(cle: string, valeur: string | null): void;
}

const NOM = 'tout';
let ouverture: Promise<IDBDatabase | null> | undefined;
const ouvrir = () =>
  (ouverture ??= new Promise((fini) => {
    try {
      const d = indexedDB.open('rubycheval', 1);
      d.onupgradeneeded = () => d.result.createObjectStore(NOM);
      d.onsuccess = () => fini(d.result);
      d.onerror = () => fini(null);
    } catch {
      fini(null); // stockage bloqué (aperçu)
    }
  }));

export const coffre: Coffre = {
  async lire(debut) {
    const lecture = ouvrir().then((db) => db && new Promise<[string, string][]>((fini) => {
      const tout: [string, string][] = [];
      const c = db.transaction(NOM).objectStore(NOM).openCursor(IDBKeyRange.bound(debut, `${debut}\uffff`));
      c.onsuccess = () => {
        if (!c.result) return fini(tout);
        tout.push([String(c.result.key), String(c.result.value)]);
        c.result.continue();
      };
      c.onerror = () => fini(tout);
    })).catch(() => null);
    // Un stockage qui ne répond pas ne doit jamais empêcher de jouer
    const patience = new Promise<null>((fini) => setTimeout(fini, 3000, null));
    return (await Promise.race([lecture, patience])) ?? [];
  },
  ecrire(cle, valeur) {
    void ouvrir().then((db) => {
      const t = db?.transaction(NOM, 'readwrite', { durability: 'strict' }).objectStore(NOM);
      if (valeur === null) t?.delete(cle);
      else t?.put(valeur, cle);
    }).catch(() => {});
  },
};
