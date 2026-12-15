import { useMemo } from 'react';
import { RollingPointsChart, type FocusedMatch, type HighlightTeam } from './RollingPointsChart';
import { getTeamColor } from '../teamColors';
import type { LeagueMatchesResponse } from '../api';
import type { LeagueStandings } from '../types';

interface ChartCardProps {
  league: LeagueStandings;
  matchesData: LeagueMatchesResponse | undefined;
  matchesError?: string;
  sharedMaxPoints?: number;
  onLoadMatches: () => void;
  selectedTeamIds: ReadonlySet<number>;
  onTeamSelect: (teamId: number) => void;
  hoveredTeamId: number | null;
  focusedMatch: FocusedMatch | null;
  onTeamHover: (teamId: number | null) => void;
}

export function ChartCard({
  league,
  matchesData,
  matchesError,
  sharedMaxPoints,
  onLoadMatches,
  selectedTeamIds,
  onTeamSelect,
  hoveredTeamId,
  focusedMatch,
  onTeamHover,
}: ChartCardProps) {
  const code = league.league.code;
  const name = league.league.name;
  const matchup = useMemo((): HighlightTeam[] => {
    if (!focusedMatch) return [];
    return league.standings
      .filter(({ team }) => team.id === focusedMatch.teamId || team.id === focusedMatch.opponentId)
      .map(({ team }) => ({
        id: team.id,
        name: team.name,
        color: getTeamColor(code, team.name) || '#eab308',
      }));
  }, [league.standings, code, focusedMatch]);

  const highlightTeams = useMemo((): HighlightTeam[] =>
    league.standings
      .filter(({ team }) => selectedTeamIds.has(team.id) || team.id === hoveredTeamId)
      .map(({ team, position }) => ({
        id: team.id,
        name: team.name,
        color: getTeamColor(code, team.name) || '#eab308',
        label: `${position}. ${team.name}`,
      })),
    [league.standings, code, selectedTeamIds, hoveredTeamId],
  );

  return (
    <section className="inline-chart" aria-label={`${name} points chart`}>
      {!matchesData && (
        <div className="chart-status">
          {matchesError ? (
            <>
              <p role="alert">{matchesError}</p>
              <button type="button" className="load-btn" onClick={onLoadMatches}>
                Retry
              </button>
            </>
          ) : (
            <span className="loading-text" role="status">Loading chart…</span>
          )}
        </div>
      )}

      {matchesData && (
        <div className="chart-main">
          <RollingPointsChart
            data={matchesData}
            leagueCode={code}
            sharedMaxPoints={sharedMaxPoints}
            highlightTeams={highlightTeams}
            matchup={matchup}
            focusedMatch={focusedMatch}
            onHighlightChange={team => onTeamHover(team?.id ?? null)}
            onTeamSelect={onTeamSelect}
          />
        </div>
      )}
    </section>
  );
}
