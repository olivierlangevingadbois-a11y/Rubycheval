// Les autocollants de l'album : un pour chaque « première fois ». L'ordre est celui des pages.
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
] as const satisfies Autocollant[];

export type IdAutocollant = (typeof AUTOCOLLANTS)[number]['id'];
export const autocollant = (id: string): Autocollant | undefined => AUTOCOLLANTS.find((a) => a.id === id);
