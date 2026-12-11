const BROADCAST_ABBREVIATIONS: ReadonlyMap<string, string> = new Map([
  ['real madrid', 'RMA'],
  ['manchester united', 'MU'],
]);

export function getShortTeamName(
  name: string,
  shortName?: string | null,
  abbreviation?: string | null,
): string {
  const clubName = name.trim().toLowerCase().replace(/\s+(fc|cf)$/, '');
  return BROADCAST_ABBREVIATIONS.get(clubName)
    || abbreviation?.trim().toUpperCase()
    || shortName?.trim()
    || name;
}
