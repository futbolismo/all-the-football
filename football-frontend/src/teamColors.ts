import { interpolateRgb, rgb } from 'd3';

// Team colors data
const teamsColorData = {
  "premier_league": {
    "league_name": "Premier League",
    "league_color": "#38003C",
    "teams": {
      "arsenal": { "name": "Arsenal", "primary": "#EF0107", "secondary": "#063672" },
      "aston_villa": { "name": "Aston Villa", "primary": "#670E36", "secondary": "#95BFE5" },
      "bournemouth": { "name": "AFC Bournemouth", "primary": "#DA291C", "secondary": "#1E1E1E" },
      "brentford": { "name": "Brentford", "primary": "#E30613", "secondary": "#FBB800" },
      "brighton": { "name": "Brighton & Hove Albion", "primary": "#0057B8", "secondary": "#FFCD00" },
      "chelsea": { "name": "Chelsea", "primary": "#034694", "secondary": "#DBA111" },
      "coventry_city": { "name": "Coventry City", "primary": "#59B3E6", "secondary": "#1D2951" },
      "crystal_palace": { "name": "Crystal Palace", "primary": "#1B458F", "secondary": "#C4122E" },
      "everton": { "name": "Everton", "primary": "#003399", "secondary": "#272727" },
      "fulham": { "name": "Fulham", "primary": "#262626", "secondary": "#CC0000" },
      "hull_city": { "name": "Hull City", "primary": "#F5971D", "secondary": "#1E1E1E" },
      "ipswich_town": { "name": "Ipswich Town", "primary": "#0044A9", "secondary": "#D1191A" },
      "leeds_united": { "name": "Leeds United", "primary": "#FFCD00", "secondary": "#1D428A" },
      "liverpool": { "name": "Liverpool", "primary": "#C8102E", "secondary": "#00B2A9" },
      "man_city": { "name": "Manchester City", "primary": "#6CABDD", "secondary": "#1C2C5B" },
      "man_united": { "name": "Manchester United", "primary": "#B81D24", "secondary": "#FBE122" },
      "newcastle": { "name": "Newcastle United", "primary": "#241F20", "secondary": "#41B6E6" },
      "nottingham_forest": { "name": "Nottingham Forest", "primary": "#DD0000", "secondary": "#333333" },
      "sunderland": { "name": "Sunderland", "primary": "#EB172B", "secondary": "#211E1F" },
      "tottenham": { "name": "Tottenham Hotspur", "primary": "#132257", "secondary": "#7A869A" }
    }
  },
  "serie_a": {
    "league_name": "Serie A",
    "league_color": "#008FD7",
    "teams": {
      "ac_milan": { "name": "AC Milan", "primary": "#FB090B", "secondary": "#1E1E1E" },
      "atalanta": { "name": "Atalanta", "primary": "#1E71B8", "secondary": "#1C1C1C" },
      "bologna": { "name": "Bologna", "primary": "#1A2F48", "secondary": "#A21C26" },
      "cagliari": { "name": "Cagliari", "primary": "#002350", "secondary": "#A50021" },
      "como": { "name": "Como", "primary": "#0055A5", "secondary": "#4DA6FF" },
      "fiorentina": { "name": "Fiorentina", "primary": "#482E92", "secondary": "#C8A951" },
      "frosinone": { "name": "Frosinone", "primary": "#E5B800", "secondary": "#0054A6" },
      "genoa": { "name": "Genoa", "primary": "#AD1919", "secondary": "#002B49" },
      "inter": { "name": "Inter Milan", "primary": "#010E80", "secondary": "#008FD7" },
      "juventus": { "name": "Juventus", "primary": "#222222", "secondary": "#D4AF37" },
      "lazio": { "name": "Lazio", "primary": "#87D8F7", "secondary": "#153057" },
      "lecce": { "name": "Lecce", "primary": "#E2001A", "secondary": "#FFCC00" },
      "monza": { "name": "Monza", "primary": "#E30613", "secondary": "#6E6E6E" },
      "napoli": { "name": "Napoli", "primary": "#12A0D7", "secondary": "#003C82" },
      "parma": { "name": "Parma", "primary": "#F2C700", "secondary": "#003399" },
      "roma": { "name": "AS Roma", "primary": "#8E1F2F", "secondary": "#F0BC42" },
      "sassuolo": { "name": "Sassuolo", "primary": "#00A752", "secondary": "#1E1E1E" },
      "torino": { "name": "Torino", "primary": "#8A1E03", "secondary": "#5C5C5C" },
      "udinese": { "name": "Udinese", "primary": "#333333", "secondary": "#C8A951" },
      "venezia": { "name": "Venezia", "primary": "#FF6A13", "secondary": "#007A53" }
    }
  },
  "la_liga": {
    "league_name": "La Liga",
    "league_color": "#FF4B44",
    "teams": {
      "alaves": { "name": "Deportivo Alavés", "primary": "#00529F", "secondary": "#2B2B2B" },
      "athletic_club": { "name": "Athletic Club", "primary": "#EE2523", "secondary": "#1E1E1E" },
      "atletico_madrid": { "name": "Atlético Madrid", "primary": "#CB3524", "secondary": "#272E61" },
      "barcelona": { "name": "FC Barcelona", "primary": "#A50044", "secondary": "#004D98" },
      "celta_vigo": { "name": "Celta Vigo", "primary": "#8AC3EE", "secondary": "#E52521" },
      "deportivo": { "name": "Deportivo La Coruña", "primary": "#004B93", "secondary": "#5C6670" },
      "elche": { "name": "Elche CF", "primary": "#00853F", "secondary": "#C5A059" },
      "espanyol": { "name": "RCD Espanyol", "primary": "#007FC8", "secondary": "#F5A800" },
      "getafe": { "name": "Getafe CF", "primary": "#005999", "secondary": "#D12229" },
      "las_palmas": { "name": "UD Las Palmas", "primary": "#E5B800", "secondary": "#00529F" },
      "levante": { "name": "Levante UD", "primary": "#004B87", "secondary": "#B41928" },
      "malaga": { "name": "Málaga CF", "primary": "#0072CE", "secondary": "#002B5C" },
      "osasuna": { "name": "CA Osasuna", "primary": "#D91A21", "secondary": "#0A1C3E" },
      "racing_santander": { "name": "Racing Santander", "primary": "#008C45", "secondary": "#1E1E1E" },
      "rayo_vallecano": { "name": "Rayo Vallecano", "primary": "#E53027", "secondary": "#3A3A3A" },
      "real_betis": { "name": "Real Betis", "primary": "#0BB363", "secondary": "#C5A059" },
      "real_madrid": { "name": "Real Madrid", "primary": "#FEBE10", "secondary": "#00529F" },
      "real_sociedad": { "name": "Real Sociedad", "primary": "#0067B1", "secondary": "#2B2B2B" },
      "sevilla": { "name": "Sevilla FC", "primary": "#D4021D", "secondary": "#333333" },
      "valencia": { "name": "Valencia CF", "primary": "#FF6600", "secondary": "#1E1E1E" },
      "villarreal": { "name": "Villarreal CF", "primary": "#E5C100", "secondary": "#005187" }
    }
  },
  "bundesliga": {
    "league_name": "Bundesliga",
    "league_color": "#D20515",
    "teams": {
      "augsburg": { "name": "FC Augsburg", "primary": "#BA3733", "secondary": "#006B3F" },
      "bayer_leverkusen": { "name": "Bayer 04 Leverkusen", "primary": "#E32221", "secondary": "#1E1E1E" },
      "bayern_munich": { "name": "FC Bayern München", "primary": "#DC052D", "secondary": "#0066B2" },
      "borussia_dortmund": { "name": "Borussia Dortmund", "primary": "#E5C700", "secondary": "#1E1E1E" },
      "eintracht_frankfurt": { "name": "Eintracht Frankfurt", "primary": "#E1000F", "secondary": "#231F20" },
      "elversberg": { "name": "SV Elversberg", "primary": "#1E1E1E", "secondary": "#4B6478" },
      "freiburg": { "name": "SC Freiburg", "primary": "#D1181F", "secondary": "#231F20" },
      "hamburger_sv": { "name": "Hamburger SV", "primary": "#005CA9", "secondary": "#1E1E1E" },
      "hoffenheim": { "name": "TSG Hoffenheim", "primary": "#1961B5", "secondary": "#5998D6" },
      "koln": { "name": "1. FC Köln", "primary": "#ED1C24", "secondary": "#4A4A4A" },
      "mainz": { "name": "1. FSV Mainz 05", "primary": "#C3141E", "secondary": "#6E6E6E" },
      "monchengladbach": { "name": "Borussia Mönchengladbach", "primary": "#009944", "secondary": "#222222" },
      "paderborn": { "name": "SC Paderborn 07", "primary": "#005CA9", "secondary": "#1E1E1E" },
      "rb_leipzig": { "name": "RB Leipzig", "primary": "#DD0741", "secondary": "#001F47" },
      "schalke": { "name": "FC Schalke 04", "primary": "#004D9D", "secondary": "#5C6670" },
      "stuttgart": { "name": "VfB Stuttgart", "primary": "#E32219", "secondary": "#333333" },
      "union_berlin": { "name": "1. FC Union Berlin", "primary": "#EB1923", "secondary": "#F2C700" },
      "werder_bremen": { "name": "SV Werder Bremen", "primary": "#1D9053", "secondary": "#E87722" }
    }
  },
  "ligue_1": {
    "league_name": "Ligue 1",
    "league_color": "#091C3E",
    "teams": {
      "angers": { "name": "Angers SCO", "primary": "#222222", "secondary": "#B4975A" },
      "auxerre": { "name": "AJ Auxerre", "primary": "#0055A5", "secondary": "#6699CC" },
      "brest": { "name": "Stade Brestois 29", "primary": "#E30613", "secondary": "#4A4A4A" },
      "le_havre": { "name": "Le Havre AC", "primary": "#74B9E7", "secondary": "#1C2E52" },
      "le_mans": { "name": "Le Mans FC", "primary": "#D71920", "secondary": "#F2B705" },
      "lens": { "name": "RC Lens", "primary": "#EC1C24", "secondary": "#F2C700" },
      "lille": { "name": "LOSC Lille", "primary": "#E01E13", "secondary": "#1B253A" },
      "lorient": { "name": "FC Lorient", "primary": "#F47920", "secondary": "#1E1E1E" },
      "lyon": { "name": "Olympique Lyonnais", "primary": "#004494", "secondary": "#DA291C" },
      "marseille": { "name": "Olympique de Marseille", "primary": "#2FAEE0", "secondary": "#C5A059" },
      "monaco": { "name": "AS Monaco", "primary": "#E51B22", "secondary": "#B4975A" },
      "nice": { "name": "OGC Nice", "primary": "#CC0000", "secondary": "#1E1E1E" },
      "paris_fc": { "name": "Paris FC", "primary": "#1C2B59", "secondary": "#00A3E0" },
      "psg": { "name": "Paris Saint-Germain", "primary": "#004170", "secondary": "#DA291C" },
      "rennes": { "name": "Stade Rennais", "primary": "#E4002B", "secondary": "#1E1E1E" },
      "strasbourg": { "name": "RC Strasbourg Alsace", "primary": "#009EE0", "secondary": "#1B2A4A" },
      "toulouse": { "name": "Toulouse FC", "primary": "#582C83", "secondary": "#8C68B2" },
      "troyes": { "name": "ESTAC Troyes", "primary": "#0055A4", "secondary": "#C5A059" }
    }
  },
  "primeira_liga": {
    "league_name": "Primeira Liga",
    "league_color": "#00843D",
    "teams": {
      "academico_viseu": { "name": "Académico de Viseu", "primary": "#262626", "secondary": "#C8A951" },
      "alverca": { "name": "FC Alverca", "primary": "#004B93", "secondary": "#D12229" },
      "arouca": { "name": "FC Arouca", "primary": "#E5B800", "secondary": "#004B87" },
      "benfica": { "name": "SL Benfica", "primary": "#E83030", "secondary": "#1E1E1E" },
      "braga": { "name": "SC Braga", "primary": "#C8102E", "secondary": "#4A4A4A" },
      "casa_pia": { "name": "Casa Pia AC", "primary": "#222222", "secondary": "#6E6E6E" },
      "estoril": { "name": "Estoril Praia", "primary": "#F2C700", "secondary": "#004B93" },
      "estrela_amadora": { "name": "Estrela da Amadora", "primary": "#D71920", "secondary": "#00853F" },
      "famalicao": { "name": "FC Famalicão", "primary": "#004B93", "secondary": "#5C6670" },
      "gil_vicente": { "name": "Gil Vicente", "primary": "#D71920", "secondary": "#003366" },
      "maritimo": { "name": "CS Marítimo", "primary": "#007A3D", "secondary": "#D71920" },
      "moreirense": { "name": "Moreirense", "primary": "#00843D", "secondary": "#262626" },
      "nacional": { "name": "CD Nacional", "primary": "#222222", "secondary": "#5C6670" },
      "porto": { "name": "FC Porto", "primary": "#00428C", "secondary": "#4A90E2" },
      "rio_ave": { "name": "Rio Ave", "primary": "#00843D", "secondary": "#4A4A4A" },
      "santa_clara": { "name": "CD Santa Clara", "primary": "#D71920", "secondary": "#4A4A4A" },
      "sporting_cp": { "name": "Sporting CP", "primary": "#008057", "secondary": "#222222" },
      "vitoria_guimaraes": { "name": "Vitória de Guimarães", "primary": "#262626", "secondary": "#8C8C8C" }
    }
  },
  "eredivisie": {
    "league_name": "Eredivisie",
    "league_color": "#F36C21",
    "teams": {
      "ado_den_haag": { "name": "ADO Den Haag", "primary": "#00853F", "secondary": "#F2C700" },
      "ajax": { "name": "AFC Ajax", "primary": "#D2122E", "secondary": "#333333" },
      "az_alkmaar": { "name": "AZ Alkmaar", "primary": "#DB0029", "secondary": "#262626" },
      "cambuur": { "name": "SC Cambuur", "primary": "#E5B800", "secondary": "#00529F" },
      "excelsior": { "name": "Excelsior Rotterdam", "primary": "#222222", "secondary": "#D71920" },
      "feyenoord": { "name": "Feyenoord", "primary": "#E30613", "secondary": "#1E1E1E" },
      "fortuna_sittard": { "name": "Fortuna Sittard", "primary": "#E5B800", "secondary": "#00843D" },
      "go_ahead_eagles": { "name": "Go Ahead Eagles", "primary": "#D71920", "secondary": "#F2C700" },
      "groningen": { "name": "FC Groningen", "primary": "#00853F", "secondary": "#4A4A4A" },
      "heerenveen": { "name": "SC Heerenveen", "primary": "#0055A4", "secondary": "#4DA6FF" },
      "nec_nijmegen": { "name": "NEC Nijmegen", "primary": "#E30613", "secondary": "#00853F" },
      "pec_zwolle": { "name": "PEC Zwolle", "primary": "#005CA9", "secondary": "#5C6670" },
      "psv": { "name": "PSV Eindhoven", "primary": "#ED1C24", "secondary": "#1E1E1E" },
      "sparta_rotterdam": { "name": "Sparta Rotterdam", "primary": "#D71920", "secondary": "#222222" },
      "telstar": { "name": "SC Telstar", "primary": "#333333", "secondary": "#0055A4" },
      "twente": { "name": "FC Twente", "primary": "#E30613", "secondary": "#5C6670" },
      "utrecht": { "name": "FC Utrecht", "primary": "#E30613", "secondary": "#4A4A4A" },
      "willem_ii": { "name": "Willem II", "primary": "#D71920", "secondary": "#004B93" }
    }
  }
} as const;

type TeamColorInfo = { name: string; primary: string; secondary: string };
type LeagueTeams = Record<string, TeamColorInfo>;
type LeagueData = { league_name: string; league_color: string; teams: LeagueTeams };

const LEAGUE_KEY_MAP: Record<string, keyof typeof teamsColorData> = {
  'PL': 'premier_league',
  'PD': 'la_liga',
  'SA': 'serie_a',
  'BL1': 'bundesliga',
  'FL1': 'ligue_1',
  'DED': 'eredivisie',
  'PPL': 'primeira_liga',
  'CL': 'premier_league',
};

const TEAM_NAME_NORMALIZATION: Record<string, string> = {
  'man_city': 'man_city',
  'manchester_city': 'man_city',
  'manchester_city_fc': 'man_city',
  'man_united': 'man_united',
  'manchester_united': 'man_united',
  'manchester_united_fc': 'man_united',
  'newcastle_united': 'newcastle',
  'newcastle_united_fc': 'newcastle',
  'nottingham_forest': 'nottingham_forest',
  'nottingham_forest_fc': 'nottingham_forest',
  'tottenham_hotspur': 'tottenham',
  'tottenham_hotspur_fc': 'tottenham',
  'west_ham_united': 'west_ham',
  'west_ham_united_fc': 'west_ham',
  'wolverhampton_wanderers': 'wolves',
  'wolverhampton_wanderers_fc': 'wolves',
  'brighton_hove_albion': 'brighton',
  'brighton_hove_albion_fc': 'brighton',
  'afc_bournemouth': 'bournemouth',
  'afc_bournemouth_fc': 'bournemouth',
  'sheffield_united': 'sheffield_united',
  'sheffield_united_fc': 'sheffield_united',
  'luton_town': 'luton',
  'luton_town_fc': 'luton',
  'burnley': 'burnley',
  'burnley_fc': 'burnley',
  'fulham': 'fulham',
  'fulham_fc': 'fulham',
  'crystal_palace': 'crystal_palace',
  'crystal_palace_fc': 'crystal_palace',
  'brentford': 'brentford',
  'brentford_fc': 'brentford',
  'everton': 'everton',
  'everton_fc': 'everton',
  'arsenal': 'arsenal',
  'arsenal_fc': 'arsenal',
  'aston_villa': 'aston_villa',
  'aston_villa_fc': 'aston_villa',
  'liverpool': 'liverpool',
  'liverpool_fc': 'liverpool',
  'chelsea': 'chelsea',
  'chelsea_fc': 'chelsea',
  'inter_milan': 'inter',
  'inter_milan_fc': 'inter',
  'ac_milan': 'ac_milan',
  'ac_milan_fc': 'ac_milan',
  'juventus': 'juventus',
  'juventus_fc': 'juventus',
  'napoli': 'napoli',
  'napoli_fc': 'napoli',
  'roma': 'roma',
  'roma_fc': 'roma',
  'lazio': 'lazio',
  'lazio_fc': 'lazio',
  'atalanta': 'atalanta',
  'atalanta_fc': 'atalanta',
  'fiorentina': 'fiorentina',
  'fiorentina_fc': 'fiorentina',
  'bologna': 'bologna',
  'bologna_fc': 'bologna',
  'torino': 'torino',
  'torino_fc': 'torino',
  'udinese': 'udinese',
  'udinese_fc': 'udinese',
  'sassuolo': 'sassuolo',
  'sassuolo_fc': 'sassuolo',
  'genoa': 'genoa',
  'genoa_fc': 'genoa',
  'cagliari': 'cagliari',
  'cagliari_fc': 'cagliari',
  'lecce': 'lecce',
  'lecce_fc': 'lecce',
  'monza': 'monza',
  'monza_fc': 'monza',
  'empoli': 'empoli',
  'empoli_fc': 'empoli',
  'salernitana': 'salernitana',
  'salernitana_fc': 'salernitana',
  'verona': 'verona',
  'verona_fc': 'verona',
  'frosinone': 'frosinone',
  'frosinone_fc': 'frosinone',
  'parma': 'parma',
  'parma_fc': 'parma',
  'como': 'como',
  'como_fc': 'como',
  'venezia': 'venezia',
  'venezia_fc': 'venezia',
  'real_madrid': 'real_madrid',
  'real_madrid_fc': 'real_madrid',
  'fc_barcelona': 'barcelona',
  'barcelona': 'barcelona',
  'barcelona_fc': 'barcelona',
  'atletico_madrid': 'atletico_madrid',
  'atletico_madrid_fc': 'atletico_madrid',
  'athletic_club': 'athletic_club',
  'athletic_club_fc': 'athletic_club',
  'real_betis': 'real_betis',
  'real_betis_fc': 'real_betis',
  'villarreal': 'villarreal',
  'villarreal_fc': 'villarreal',
  'valencia': 'valencia',
  'valencia_fc': 'valencia',
  'sevilla': 'sevilla',
  'sevilla_fc': 'sevilla',
  'real_sociedad': 'real_sociedad',
  'real_sociedad_fc': 'real_sociedad',
  'osasuna': 'osasuna',
  'osasuna_fc': 'osasuna',
  'getafe': 'getafe',
  'getafe_fc': 'getafe',
  'celta_vigo': 'celta_vigo',
  'celta_vigo_fc': 'celta_vigo',
  'rayo_vallecano': 'rayo_vallecano',
  'rayo_vallecano_fc': 'rayo_vallecano',
  'mallorca': 'mallorca',
  'mallorca_fc': 'mallorca',
  'las_palmas': 'las_palmas',
  'las_palmas_fc': 'las_palmas',
  'girona': 'girona',
  'girona_fc': 'girona',
  'alaves': 'alaves',
  'alaves_fc': 'alaves',
  'espanyol': 'espanyol',
  'espanyol_fc': 'espanyol',
  'bayern_munich': 'bayern_munich',
  'bayern_münchen': 'bayern_munich',
  'bayern_munich_fc': 'bayern_munich',
  'borussia_dortmund': 'borussia_dortmund',
  'borussia_dortmund_fc': 'borussia_dortmund',
  'rb_leipzig': 'rb_leipzig',
  'rb_leipzig_fc': 'rb_leipzig',
  'bayer_leverkusen': 'bayer_leverkusen',
  'bayer_leverkusen_fc': 'bayer_leverkusen',
  'eintracht_frankfurt': 'eintracht_frankfurt',
  'eintracht_frankfurt_fc': 'eintracht_frankfurt',
  'freiburg': 'freiburg',
  'freiburg_fc': 'freiburg',
  'wolfsburg': 'wolfsburg',
  'wolfsburg_fc': 'wolfsburg',
  'mainz': 'mainz',
  'mainz_fc': 'mainz',
  'hoffenheim': 'hoffenheim',
  'hoffenheim_fc': 'hoffenheim',
  'koln': 'koln',
  'köln': 'koln',
  'koln_fc': 'koln',
  'union_berlin': 'union_berlin',
  'union_berlin_fc': 'union_berlin',
  'bochum': 'bochum',
  'bochum_fc': 'bochum',
  'augsburg': 'augsburg',
  'augsburg_fc': 'augsburg',
  'stuttgart': 'stuttgart',
  'stuttgart_fc': 'stuttgart',
  'werder_bremen': 'werder_bremen',
  'werder_bremen_fc': 'werder_bremen',
  'darmstadt': 'darmstadt',
  'darmstadt_fc': 'darmstadt',
  'heidenheim': 'heidenheim',
  'heidenheim_fc': 'heidenheim',
  'psg': 'psg',
  'paris_saint_germain': 'psg',
  'paris_saint_germain_fc': 'psg',
  'marseille': 'marseille',
  'marseille_fc': 'marseille',
  'lyon': 'lyon',
  'lyon_fc': 'lyon',
  'monaco': 'monaco',
  'monaco_fc': 'monaco',
  'lille': 'lille',
  'lille_fc': 'lille',
  'rennes': 'rennes',
  'rennes_fc': 'rennes',
  'lens': 'lens',
  'lens_fc': 'lens',
  'nice': 'nice',
  'nice_fc': 'nice',
  'reims': 'reims',
  'reims_fc': 'reims',
  'montpellier': 'montpellier',
  'montpellier_fc': 'montpellier',
  'toulouse': 'toulouse',
  'toulouse_fc': 'toulouse',
  'brest': 'brest',
  'brest_fc': 'brest',
  'strasbourg': 'strasbourg',
  'strasbourg_fc': 'strasbourg',
  'nantes': 'nantes',
  'nantes_fc': 'nantes',
  'lorient': 'lorient',
  'lorient_fc': 'lorient',
  'metz': 'metz',
  'metz_fc': 'metz',
  'le_havre': 'le_havre',
  'le_havre_fc': 'le_havre',
  'benfica': 'benfica',
  'benfica_fc': 'benfica',
  'porto': 'porto',
  'porto_fc': 'porto',
  'sporting_cp': 'sporting_cp',
  'sporting_cp_fc': 'sporting_cp',
  'braga': 'braga',
  'braga_fc': 'braga',
  'guimaraes': 'vitoria_guimaraes',
  'vitoria_guimaraes': 'vitoria_guimaraes',
  'vitoria_guimaraes_fc': 'vitoria_guimaraes',
  'ajax': 'ajax',
  'ajax_fc': 'ajax',
  'psv': 'psv',
  'psv_fc': 'psv',
  'feyenoord': 'feyenoord',
  'feyenoord_fc': 'feyenoord',
  'twente': 'twente',
  'twente_fc': 'twente',
  'az_alkmaar': 'az_alkmaar',
  'az_alkmaar_fc': 'az_alkmaar',
  'utrecht': 'utrecht',
  'utrecht_fc': 'utrecht',
  'sparta_rotterdam': 'sparta_rotterdam',
  'sparta_rotterdam_fc': 'sparta_rotterdam',
  'nec_nijmegen': 'nec_nijmegen',
  'nec_nijmegen_fc': 'nec_nijmegen',
  'groningen': 'groningen',
  'groningen_fc': 'groningen',
  'heerenveen': 'heerenveen',
  'heerenveen_fc': 'heerenveen',
  'zwolle': 'pec_zwolle',
  'zwolle_fc': 'pec_zwolle',
  'heracles': 'heracles',
  'heracles_fc': 'heracles',
  'almere_city': 'almere_city',
  'almere_city_fc': 'almere_city',
  'willem_ii': 'willem_ii',
  'willem_ii_fc': 'willem_ii',
  'excelsior': 'excelsior',
  'excelsior_fc': 'excelsior',
  'volendam': 'volendam',
  'volendam_fc': 'volendam',
};

function normalizeTeamName(name: string): string {
  return name.toLowerCase()
    // Remove common football club suffixes
    .replace(/\b(fc|cf|ac|as|sc|afc|bk|ifk|fk|sk|ik|gk|bfk)\b/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

export function getTeamColor(leagueCode: string, teamName: string): string | null {
  const leagueKey = LEAGUE_KEY_MAP[leagueCode];
  if (!leagueKey) return null;

  const leagueData = teamsColorData[leagueKey] as LeagueData | undefined;
  if (!leagueData) return null;

  const normalized = normalizeTeamName(teamName);
  const directKey = TEAM_NAME_NORMALIZATION[normalized] || normalized;

  const teamData = leagueData.teams[directKey];
  if (teamData) {
    return teamData.primary;
  }

  // Try partial match
  for (const [, team] of Object.entries(leagueData.teams)) {
    const teamNorm = normalizeTeamName(team.name);
    if (teamNorm.includes(normalized) || normalized.includes(teamNorm)) {
      return team.primary;
    }
  }

  return null;
}

export function getTeamSecondaryColor(leagueCode: string, teamName: string): string | null {
  const leagueKey = LEAGUE_KEY_MAP[leagueCode];
  if (!leagueKey) return null;

  const leagueData = teamsColorData[leagueKey] as LeagueData | undefined;
  if (!leagueData) return null;

  const normalized = normalizeTeamName(teamName);
  const directKey = TEAM_NAME_NORMALIZATION[normalized] || normalized;

  const teamData = leagueData.teams[directKey];
  if (teamData) {
    return teamData.secondary;
  }

  for (const [, team] of Object.entries(leagueData.teams)) {
    const teamNorm = normalizeTeamName(team.name);
    if (teamNorm.includes(normalized) || normalized.includes(teamNorm)) {
      return team.secondary;
    }
  }

  return null;
}

export function getLeagueColor(leagueCode: string): string | null {
  const leagueKey = LEAGUE_KEY_MAP[leagueCode];
  if (!leagueKey) return null;
  return teamsColorData[leagueKey]?.league_color || null;
}
type TeamPaint = 'label' | 'line' | 'stripe';
const teamPaintCache = new Map<string, string>();

function luminance(color: string) {
  const { r, g, b } = rgb(color);
  const [red, green, blue] = [r, g, b].map(channel => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function adjustContrast(color: string, background: string, toward: string, minimum: number) {
  const backdrop = luminance(background);
  const contrast = (value: string) => {
    const foreground = luminance(value);
    return (Math.max(foreground, backdrop) + 0.05) / (Math.min(foreground, backdrop) + 0.05);
  };
  if (contrast(color) >= minimum) return color;

  const mix = interpolateRgb(color, toward);
  let low = 0;
  let high = 1;
  for (let step = 0; step < 10; step++) {
    const midpoint = (low + high) / 2;
    if (contrast(mix(midpoint)) >= minimum) high = midpoint;
    else low = midpoint;
  }
  return mix(high);
}

export function getTeamPaint(color: string, usage: TeamPaint = 'label'): string {
  const key = `${usage}:${color}`;
  const cached = teamPaintCache.get(key);
  if (cached) return cached;

  const minimum = usage === 'label' ? 4.65 : 3.15;
  // Stripes also sit on the selected and preview row backgrounds.
  const lightBackground = usage === 'stripe' ? '#e2e2e2' : '#fff';
  const darkBackground = usage === 'stripe' ? '#3c3c3c' : '#000';
  const lightColor = usage === 'line' ? interpolateRgb(color, lightBackground)(0.6) : color;
  const darkColor = usage === 'line' ? interpolateRgb(color, darkBackground)(0.6) : color;
  const light = adjustContrast(lightColor, lightBackground, '#000', minimum);
  const dark = adjustContrast(darkColor, darkBackground, '#fff', minimum);
  const paint = `light-dark(${light}, ${dark})`;
  teamPaintCache.set(key, paint);
  return paint;
}
