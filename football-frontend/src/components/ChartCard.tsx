import { useMemo } from 'react';
import { RollingPointsChart, type HighlightTeam } from './RollingPointsChart';
import { getTeamColor } from '../teamColors';
import type { LeagueMatchesResponse } from '../api';
import type { LeagueStandings } from '../types';

interface ChartCardProps {
  league: LeagueStandings;
  matchesData: LeagueMatchesResponse | undefined;
  matchesLoading: boolean;
  matchesError?: string;
  onLoadMatches: () => void;
  selectedTeamIds: ReadonlySet<number>;
  onTeamSelect: (teamId: number) => void;
  onClearTeams: () => void;
  hoveredTeamId: number | null;
  onTeamHover: (teamId: number | null) => void;
}

export function ChartCard({
  league,
  matchesData,
  matchesLoading,
  matchesError,
  onLoadMatches,
  selectedTeamIds,
  onTeamSelect,
  onClearTeams,
  hoveredTeamId,
  onTeamHover,
}: ChartCardProps) {
  const code = league.league.code;
  const name = league.league.name;

  // All teams from standings (already sorted by position)
  const allTeams = useMemo(() =>
    league.standings.map(s => ({
      id: s.team.id,
      name: s.team.name,
      shortName: s.team.shortName,
      position: s.position,
      points: s.points,
    }))
  , [league.standings]);

  // Build highlightTeams for the chart
  const highlightTeams = useMemo((): HighlightTeam[] => {
    // Combine clicked teams + hovered team (if not already selected)
    const selectedIds = Array.from(selectedTeamIds);
    const idsToHighlight = [...selectedIds];

    // Add hovered team if it's not already selected
    if (hoveredTeamId !== null && !selectedTeamIds.has(hoveredTeamId)) {
      idsToHighlight.push(hoveredTeamId);
    }

    return idsToHighlight.map(teamId => {
      const team = allTeams.find(t => t.id === teamId);
      if (!team) return null;

      const teamColor = getTeamColor(code, team.name) || '#eab308';
      return {
        id: team.id,
        name: team.name,
        color: teamColor,
        label: `${team.position}. ${team.name}`,
      };
    }).filter(Boolean) as HighlightTeam[];
  }, [allTeams, code, selectedTeamIds, hoveredTeamId]);

  return (
    <section className="inline-chart" aria-label={`${name} points chart`}>
      {!matchesData && (
        <div className="chart-status">
          {matchesError && <p role="alert">{matchesError}</p>}
          {matchesLoading ? (
            <span className="loading-text" role="status">Loading…</span>
          ) : (
            <button type="button" className="load-btn" onClick={onLoadMatches}>
              {matchesError ? 'Retry' : 'Load Data'}
            </button>
          )}
        </div>
      )}

      {matchesData && (
        <div className="chart-layout">
          <div className="chart-main">
            <RollingPointsChart
              data={matchesData}
              leagueCode={code}
              highlightTeams={highlightTeams}
              onHighlightChange={team => onTeamHover(team?.id ?? null)}
              onTeamSelect={onTeamSelect}
            />
          </div>

          <aside className="chart-sidebar">
            <div className="sidebar-teams">
              {allTeams.map(team => {
                const teamColor = getTeamColor(code, team.name) || '#eab308';
                const isSelected = selectedTeamIds.has(team.id);
                const isHovered = hoveredTeamId === team.id;
                const isActive = isSelected || isHovered;

                return (
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    key={team.id}
                    className={isActive ? 'team-list-item active' : 'team-list-item'}
                    style={{ '--team-color': teamColor } as React.CSSProperties}
                    onClick={() => onTeamSelect(team.id)}
                    onMouseEnter={() => onTeamHover(team.id)}
                    onMouseLeave={() => onTeamHover(null)}
                  >
                    <span className="team-position">{team.position}.</span>
                    <span className="team-name">{team.name}</span>
                    <span className="team-points">{team.points} pts</span>
                  </button>
                );
              })}
            </div>
            <div className="sidebar-clear">
              <span role="status">{selectedTeamIds.size} selected</span>
              <button
                type="button"
                className="clear-all"
                disabled={selectedTeamIds.size === 0}
                onClick={onClearTeams}
              >
                Clear all
              </button>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}