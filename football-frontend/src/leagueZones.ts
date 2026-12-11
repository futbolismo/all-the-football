export interface LeagueZoneConfig {
  code: string;
  name: string;
  totalTeams: number;
  totalMatchdays: number; // full season matchdays
  european: {
    championsLeague: number[];      // direct CL group/league phase
    championsLeagueQual: number[];  // CL qualifying rounds
    europaLeague: number[];         // EL group/league phase
    europaLeagueQual: number[];     // EL qualifying rounds
    conferenceLeague: number[];     // Conference League
    conferenceLeagueQual: number[]; // Conference League qualifying
  };
  relegation: {
    direct: number[];      // direct relegation positions
    playoff: number[];     // relegation playoff positions
  };
}

// Maps league code (from football-data.org) to zone config
export const LEAGUE_ZONES: Record<string, LeagueZoneConfig> = {
  PL: {
    code: 'PL',
    name: 'Premier League',
    totalTeams: 20,
    totalMatchdays: 38,
    european: {
      championsLeague: [1, 2, 3, 4],
      championsLeagueQual: [],
      europaLeague: [5],
      europaLeagueQual: [],
      conferenceLeague: [],
      conferenceLeagueQual: [6], // typically 6th or 7th via cup
    },
    relegation: {
      direct: [18, 19, 20],
      playoff: [],
    },
  },
  PD: {
    code: 'PD',
    name: 'La Liga',
    totalTeams: 20,
    totalMatchdays: 38,
    european: {
      championsLeague: [1, 2, 3, 4],
      championsLeagueQual: [],
      europaLeague: [5],
      europaLeagueQual: [],
      conferenceLeague: [6],
      conferenceLeagueQual: [],
    },
    relegation: {
      direct: [18, 19, 20],
      playoff: [],
    },
  },
  SA: {
    code: 'SA',
    name: 'Serie A',
    totalTeams: 20,
    totalMatchdays: 38,
    european: {
      championsLeague: [1, 2, 3, 4],
      championsLeagueQual: [],
      europaLeague: [5],
      europaLeagueQual: [],
      conferenceLeague: [6],
      conferenceLeagueQual: [],
    },
    relegation: {
      direct: [18, 19, 20],
      playoff: [],
    },
  },
  BL1: {
    code: 'BL1',
    name: 'Bundesliga',
    totalTeams: 18,
    totalMatchdays: 34,
    european: {
      championsLeague: [1, 2, 3, 4],
      championsLeagueQual: [],
      europaLeague: [5],
      europaLeagueQual: [],
      conferenceLeague: [6],
      conferenceLeagueQual: [],
    },
    relegation: {
      direct: [17, 18],
      playoff: [16],
    },
  },
  FL1: {
    code: 'FL1',
    name: 'Ligue 1',
    totalTeams: 18,
    totalMatchdays: 34,
    european: {
      championsLeague: [1, 2, 3],      // 1-3 direct, 4 is qualifying
      championsLeagueQual: [4],
      europaLeague: [5],
      europaLeagueQual: [],
      conferenceLeague: [6],
      conferenceLeagueQual: [],
    },
    relegation: {
      direct: [17, 18],
      playoff: [16],
    },
  },
  DED: {
    code: 'DED',
    name: 'Eredivisie',
    totalTeams: 18,
    totalMatchdays: 34,
    european: {
      championsLeague: [1],            // 1 direct, 2 qualifying
      championsLeagueQual: [2],
      europaLeague: [3],
      europaLeagueQual: [],
      conferenceLeague: [4, 5, 6, 7],  // playoff for 1 spot
      conferenceLeagueQual: [],
    },
    relegation: {
      direct: [17, 18],
      playoff: [16],
    },
  },
  PPL: {
    code: 'PPL',
    name: 'Primeira Liga',
    totalTeams: 18,
    totalMatchdays: 34,
    european: {
      championsLeague: [1, 2],         // 1-2 direct, 3 qualifying
      championsLeagueQual: [3],
      europaLeague: [4],
      europaLeagueQual: [],
      conferenceLeague: [5],
      conferenceLeagueQual: [],
    },
    relegation: {
      direct: [17, 18],
      playoff: [16],
    },
  },
  CL: {
    code: 'CL',
    name: 'Champions League',
    totalTeams: 36,
    totalMatchdays: 8,
    european: {
      championsLeague: [1, 2, 3, 4, 5, 6, 7, 8], // top 8 direct to R16
      championsLeagueQual: [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24], // knockout playoff
      europaLeague: [],
      europaLeagueQual: [],
      conferenceLeague: [],
      conferenceLeagueQual: [],
    },
    relegation: {
      direct: [25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36], // eliminated
      playoff: [],
    },
  },
};

export type ZoneType =
  | 'cl'           // Champions League direct
  | 'cl-qual'      // Champions League qualifying
  | 'el'           // Europa League direct
  | 'el-qual'      // Europa League qualifying
  | 'ecl'          // Conference League direct
  | 'ecl-qual'     // Conference League qualifying
  | 'rel-direct'   // Direct relegation
  | 'rel-playoff'  // Relegation playoff
  | 'mid';         // Mid-table

export function getZoneForPosition(leagueCode: string, position: number): ZoneType {
  const config = LEAGUE_ZONES[leagueCode];
  if (!config) return 'mid';

  const { european, relegation } = config;

  if (european.championsLeague.includes(position)) return 'cl';
  if (european.championsLeagueQual.includes(position)) return 'cl-qual';
  if (european.europaLeague.includes(position)) return 'el';
  if (european.europaLeagueQual.includes(position)) return 'el-qual';
  if (european.conferenceLeague.includes(position)) return 'ecl';
  if (european.conferenceLeagueQual.includes(position)) return 'ecl-qual';
  if (relegation.direct.includes(position)) return 'rel-direct';
  if (relegation.playoff.includes(position)) return 'rel-playoff';

  return 'mid';
}

export function getZoneLabel(zone: ZoneType): string {
  const labels: Record<ZoneType, string> = {
    'cl': 'CL',
    'cl-qual': 'CL Q',
    'el': 'EL',
    'el-qual': 'EL Q',
    'ecl': 'ECL',
    'ecl-qual': 'ECL Q',
    'rel-direct': 'REL',
    'rel-playoff': 'REL PO',
    'mid': '',
  };
  return labels[zone];
}

export function getZoneColor(zone: ZoneType): string {
  const colors: Record<ZoneType, string> = {
    'cl': 'var(--zone-cl)',
    'cl-qual': 'var(--zone-cl-qual)',
    'el': 'var(--zone-el)',
    'el-qual': 'var(--zone-el-qual)',
    'ecl': 'var(--zone-ecl)',
    'ecl-qual': 'var(--zone-ecl-qual)',
    'rel-direct': 'var(--zone-rel)',
    'rel-playoff': 'var(--zone-rel-playoff)',
    'mid': 'transparent',
  };
  return colors[zone];
}