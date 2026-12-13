import { FounderId, VillainId } from './characters';

export type RoastCharacterId = FounderId | VillainId;

export interface RoastConfig {
  characterId: RoastCharacterId;
  line: string;
  accentColor: number;
}

export const ROAST_DIALOGUES: Record<RoastCharacterId, RoastConfig> = {
  mark: {
    characterId: 'mark',
    line: 'Go to Hell-Hitler!',
    accentColor: 0xff4b64,
  },
  hitler: {
    characterId: 'hitler',
    line: 'Get out of my privacy!',
    accentColor: 0x7a7a7a,
  },
  jeff: {
    characterId: 'jeff',
    line: 'Prime delivery hits faster than rockets!',
    accentColor: 0xff6b35,
  },
  kim: {
    characterId: 'kim',
    line: 'Nice yacht-meet my red button!',
    accentColor: 0xf59e0b,
  },
  mukesh: {
    characterId: 'mukesh',
    line: '10 saal ka case 10 sec me pack kardunga!',
    accentColor: 0xff3e5e,
  },
  mallya: {
    characterId: 'mallya',
    line: 'Tere bass ki nhi hai!',
    accentColor: 0xef4444,
  },
  jensen: {
    characterId: 'jensen',
    line: 'Fooled by Avengers 😂',
    accentColor: 0x76e03a,
  },
  doom: {
    characterId: 'doom',
    line: 'Fooled by a Chinese 😂',
    accentColor: 0x22c55e,
  },
  elon: {
    characterId: 'elon',
    line: 'Tel chahiye? Pehle hara ke dikha!',
    accentColor: 0xff3355,
  },
  trump: {
    characterId: 'trump',
    line: 'Subsidies chahiye? Pehle paise khila!',
    accentColor: 0xfbbf24,
  },
};

export function getRoastDialogue(characterId: RoastCharacterId): RoastConfig {
  return ROAST_DIALOGUES[characterId];
}
