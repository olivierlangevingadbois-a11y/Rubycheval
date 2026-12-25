// Les autocollants de l'album : un pour chaque « première fois ». L'ordre est celui des pages :
// trente dans la première, le reste (les autres lieux de balade, le poulain et le spectacle) dans la deuxième.
// En touchant un autocollant, Ruby réentend la phrase de ce moment-là.

import type { CodePhrase } from './phrases';

export interface Autocollant {
  id: string;
  nom: string;
  voix: CodePhrase;
}

export const AUTOCOLLANTS = [
  { id: 'carotte', nom: 'Carotte', voix: 'soi-01' },
  { id: 'pomme', nom: 'Pomme', voix: 'soi-02' },
  { id: 'foin', nom: 'Foin', voix: 'soi-03' },
  { id: 'eau', nom: "Seau d'eau", voix: 'soi-04' },
  { id: 'brosse', nom: 'Brosse', voix: 'soi-06' },
  { id: 'laver', nom: 'Éponge', voix: 'soi-09' },
  { id: 'sabots', nom: 'Cure-pied', voix: 'soi-12' },
  { id: 'stalle', nom: 'Pelle', voix: 'soi-14' },
  { id: 'coiffer', nom: 'Tresse', voix: 'soi-15' },
  { id: 'calin', nom: 'Câlin', voix: 'soi-07' },
  { id: 'dodo', nom: 'Dodo', voix: 'soi-16' },
  { id: 'corne', nom: 'Corne de licorne', voix: 'sel-04' },
  { id: 'ailes', nom: 'Ailes', voix: 'sel-05' },
  { id: 'chapeau', nom: 'Bonnet', voix: 'sel-03' },
  { id: 'lunettes', nom: 'Lunettes', voix: 'sel-03' },
  { id: 'crins', nom: 'Fleurs', voix: 'sel-03' },
  { id: 'dos', nom: 'Selle', voix: 'sel-06' },
  { id: 'balade', nom: 'Balade', voix: 'bal-19' },
  { id: 'saut', nom: 'Saut', voix: 'bal-11' },
  { id: 'fer', nom: 'Fer à cheval', voix: 'bal-13' },
  { id: 'lapin', nom: 'Lapin', voix: 'bal-14' },
  { id: 'canard', nom: 'Canard', voix: 'bal-15' },
  { id: 'papillon', nom: 'Papillon', voix: 'bal-16' },
  { id: 'renard', nom: 'Renard', voix: 'bal-17' },
  { id: 'faon', nom: 'Faon', voix: 'bal-18' },
  { id: 'arc-en-ciel', nom: 'Arc-en-ciel', voix: 'bal-21' },
  { id: 'ami', nom: 'Grande amitié', voix: 'bra-07' },
  { id: 'photo', nom: 'Photo', voix: 'rec-03' },
  { id: 'adoption', nom: 'Nouveau cheval', voix: 'rec-05' },
  { id: 'famille', nom: 'Écurie complète', voix: 'acc-03' },
  { id: 'foret', nom: 'La forêt', voix: 'bal-04' },
  { id: 'ecureuil', nom: 'Écureuil', voix: 'bal-22' },
  { id: 'herisson', nom: 'Hérisson', voix: 'bal-23' },
  { id: 'hibou', nom: 'Hibou', voix: 'bal-24' },
  { id: 'plage', nom: 'La plage', voix: 'bal-05' },
  { id: 'crabe', nom: 'Crabe', voix: 'bal-25' },
  { id: 'tortue', nom: 'Tortue', voix: 'bal-26' },
  { id: 'dauphin', nom: 'Dauphin', voix: 'bal-27' },
  { id: 'neige', nom: 'La montagne enneigée', voix: 'bal-06' },
  { id: 'manchot', nom: 'Pingouin', voix: 'bal-28' },
  { id: 'renne', nom: 'Renne', voix: 'bal-29' },
  { id: 'bonhomme', nom: 'Bonhomme de neige', voix: 'bal-30' },
  { id: 'poulain', nom: 'Poulain', voix: 'pou-02' },
  { id: 'poulain-calin', nom: 'Câlin au poulain', voix: 'pou-06' },
  { id: 'poulain-balade', nom: 'Balade avec le poulain', voix: 'pou-07' },
  { id: 'ruban-couleurs', nom: 'Le ruban des couleurs', voix: 'spe-02' },
  { id: 'ruban-compter', nom: 'Le ruban des nombres', voix: 'spe-03' },
  { id: 'ruban-figures', nom: 'Le ruban du grand spectacle', voix: 'spe-10' },
] as const satisfies Autocollant[];
/** Combien d'autocollants dans la première double page. */
export const PAGE = 30;

export type IdAutocollant = (typeof AUTOCOLLANTS)[number]['id'];
export const autocollant = (id: string): Autocollant | undefined => AUTOCOLLANTS.find((a) => a.id === id);
