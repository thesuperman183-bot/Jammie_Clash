export type FounderId = 'mark' | 'jeff' | 'mukesh' | 'jensen' | 'elon';
export type VillainId = 'hitler' | 'kim' | 'mallya' | 'doom' | 'trump';

export interface CharacterStats {
  power: number;      // ATK
  defense: number;    // DEF
  speed: number;      // SPD
  intelligence: number;
  charisma: number;
}

export interface FounderConfig {
  id: FounderId;
  name: string;
  shortName: string;
  affiliation: string;
  motto: string;
  specialName: string;
  specialColor: string;
  specialSecondaryColor: string;
  skills: string[];
  stats: CharacterStats;
  arenaRefImage: string;
  cardRefImage: string;
  // Crop coordinates on the 941x1672 reference PNGs for crisp authentic HUD & Card portraits
  hudPortraitCrop: { sx: number; sy: number; sw: number; sh: number };
  cardPortraitCrop: { sx: number; sy: number; sw: number; sh: number };
}

export interface VillainConfig {
  id: VillainId;
  name: string;
  title: string;
  specialName: string;
  specialColor: string;
  arenaRefImage: string;
  hudPortraitCrop: { sx: number; sy: number; sw: number; sh: number };
}

export const FOUNDERS: Record<FounderId, FounderConfig> = {
  mark: {
    id: 'mark',
    name: 'Mark Zuckerberg',
    shortName: 'Mark',
    affiliation: 'TECH TITAN',
    motto: 'Builds connections. One post at a time.',
    specialName: 'Metaverse Jammie Pulse',
    specialColor: '#FF4B64',
    specialSecondaryColor: '#FFE194',
    skills: ['Social Shockwave', 'Algorithm Jab', 'Hyper-Connect'],
    stats: { power: 88, defense: 72, speed: 90, intelligence: 95, charisma: 85 },
    arenaRefImage: '/assets/aistudio/Jammie_Arena__Mark_vs_Hitler_ccbef5fb.png',
    cardRefImage: '/assets/aistudio/Jammie_Victory__Zuckerberg_Power_Card_53d68c8a.png',
    hudPortraitCrop: { sx: 22, sy: 34, sw: 162, sh: 162 },
    cardPortraitCrop: { sx: 295, sy: 410, sw: 390, sh: 410 },
  },
  jeff: {
    id: 'jeff',
    name: 'Jeff Bezos',
    shortName: 'Jeff',
    affiliation: 'BUSINESS TITAN',
    motto: 'Dream bigger. Build faster.',
    specialName: 'Prime Orbital Strike',
    specialColor: '#FF6B35',
    specialSecondaryColor: '#FFD166',
    skills: ['One-Day Barrage', 'Blue Origin Beam', 'Prime Guard'],
    stats: { power: 92, defense: 78, speed: 88, intelligence: 94, charisma: 90 },
    arenaRefImage: '/assets/aistudio/Jammie_Showdown__Bezos_vs_Kim_12a3cd52.png',
    cardRefImage: '/assets/aistudio/Jammie_Victory__Jeff_Bezos_Power_Card_ce2efe23.png',
    hudPortraitCrop: { sx: 22, sy: 34, sw: 162, sh: 162 },
    cardPortraitCrop: { sx: 295, sy: 410, sw: 390, sh: 410 },
  },
  mukesh: {
    id: 'mukesh',
    name: 'Mukesh Ambani',
    shortName: 'Mukesh',
    affiliation: 'BUSINESS TITAN',
    motto: 'Bigger dreams. Bigger deals.',
    specialName: 'Jio Giga-Wave',
    specialColor: '#FF3E5E',
    specialSecondaryColor: '#FFE66D',
    skills: ['5G Surge Blast', 'Empire Slam', 'Mega Deal Counter'],
    stats: { power: 90, defense: 80, speed: 85, intelligence: 94, charisma: 93 },
    arenaRefImage: '/assets/aistudio/Jammie_Arena__Ambani_vs_Mallya_c2b9498e.png',
    cardRefImage: '/assets/aistudio/Jammie_Victory_Power_Card__2__8dc46f36.png',
    hudPortraitCrop: { sx: 22, sy: 34, sw: 162, sh: 162 },
    cardPortraitCrop: { sx: 295, sy: 410, sw: 390, sh: 410 },
  },
  jensen: {
    id: 'jensen',
    name: 'Jensen Huang',
    shortName: 'Jensen',
    affiliation: 'TECH VISIONARY',
    motto: 'Accelerates innovation. Powering the future.',
    specialName: 'CUDA Tensor Beam',
    specialColor: '#76E03A',
    specialSecondaryColor: '#FF5468',
    skills: ['Ray-Trace Kick', 'Parallel Core Blast', 'Visionary Fury'],
    stats: { power: 96, defense: 85, speed: 90, intelligence: 95, charisma: 93 },
    arenaRefImage: '/assets/aistudio/Jammie_Clash__Jensen_vs_Dr_Doom_788f0419.png',
    cardRefImage: '/assets/aistudio/Jammie_Victory_Power_Card__3__1ba1cdd5.png',
    hudPortraitCrop: { sx: 22, sy: 34, sw: 162, sh: 162 },
    cardPortraitCrop: { sx: 295, sy: 410, sw: 390, sh: 410 },
  },
  elon: {
    id: 'elon',
    name: 'Elon Musk',
    shortName: 'Elon',
    affiliation: 'TECH TITAN',
    motto: 'Dreams big, fights bigger. A true innovator!',
    specialName: 'Starship Mega-Blast',
    specialColor: '#FF3355',
    specialSecondaryColor: '#FFF3B0',
    skills: ['Falcon Uppercut', 'Hyperloop Dash', 'Mars Plasma Wave'],
    stats: { power: 95, defense: 70, speed: 93, intelligence: 92, charisma: 90 },
    arenaRefImage: '/assets/aistudio/Jammie_Battle__Musk_vs_Trump_5b69f633.png',
    cardRefImage: '/assets/aistudio/Jammie_Victory_Power_Card__1__569b3c8b.png',
    hudPortraitCrop: { sx: 22, sy: 34, sw: 162, sh: 162 },
    cardPortraitCrop: { sx: 295, sy: 410, sw: 390, sh: 410 },
  },
};

export const VILLAINS: Record<VillainId, VillainConfig> = {
  hitler: {
    id: 'hitler',
    name: 'Hitler',
    title: 'Iron Dictator',
    specialName: 'Baton Blitz',
    specialColor: '#7A7A7A',
    arenaRefImage: '/assets/aistudio/Jammie_Arena__Mark_vs_Hitler_ccbef5fb.png',
    hudPortraitCrop: { sx: 757, sy: 34, sw: 162, sh: 162 },
  },
  kim: {
    id: 'kim',
    name: 'Kim Jong Un',
    title: 'Supreme Rival',
    specialName: 'Mini Rocket Barrage',
    specialColor: '#F59E0B',
    arenaRefImage: '/assets/aistudio/Jammie_Showdown__Bezos_vs_Kim_12a3cd52.png',
    hudPortraitCrop: { sx: 757, sy: 34, sw: 162, sh: 162 },
  },
  mallya: {
    id: 'mallya',
    name: 'Vijay Mallya',
    title: 'Runaway Tycoon',
    specialName: 'Jetstream Dash',
    specialColor: '#EF4444',
    arenaRefImage: '/assets/aistudio/Jammie_Arena__Ambani_vs_Mallya_c2b9498e.png',
    hudPortraitCrop: { sx: 757, sy: 34, sw: 162, sh: 162 },
  },
  doom: {
    id: 'doom',
    name: 'Dr Doom',
    title: 'Armored Sorcerer',
    specialName: 'Latverian Arcane Bolt',
    specialColor: '#22C55E',
    arenaRefImage: '/assets/aistudio/Jammie_Clash__Jensen_vs_Dr_Doom_788f0419.png',
    hudPortraitCrop: { sx: 757, sy: 34, sw: 162, sh: 162 },
  },
  trump: {
    id: 'trump',
    name: 'Donald Trump',
    title: 'Final Boss',
    specialName: 'Executive Tower Slam',
    specialColor: '#FBBF24',
    arenaRefImage: '/assets/aistudio/Jammie_Battle__Musk_vs_Trump_5b69f633.png',
    hudPortraitCrop: { sx: 757, sy: 34, sw: 162, sh: 162 },
  },
};

export const FOUNDER_LIST: FounderConfig[] = [
  FOUNDERS.mark,
  FOUNDERS.jeff,
  FOUNDERS.mukesh,
  FOUNDERS.jensen,
  FOUNDERS.elon,
];
