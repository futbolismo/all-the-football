import { useEffect, useRef, useState } from 'react';
import type { LeagueStandings } from '../types';
import { getZoneForPosition } from '../leagueZones';
import { ChartCard } from './ChartCard';
import { getTeamColor, getTeamPaint } from '../teamColors';
import type { LeagueMatchesResponse } from '../api';

interface LeagueCardProps {
  data: LeagueStandings;
  isIntro?: boolean;
  matchesData?: LeagueMatchesResponse;
  matchesError?: string;
  sharedMaxPoints?: number;
  onLoadMatches: () => void;
}

export function LeagueCard({
  data,
  isIntro,
  matchesData,
  matchesError,
  sharedMaxPoints,
  onLoadMatches
}: LeagueCardProps) {
  const rows = data.standings;
  const headerRef = useRef<HTMLDivElement>(null);
  const tableBodyRef = useRef<HTMLDivElement>(null);
  const scrollStartedRef = useRef(false);

  const [selectedTeamIds, setSelectedTeamIds] = useState<Set<number>>(() => new Set());

  const [hoveredTeamId, setHoveredTeamId] = useState<number | null>(null);
  const [scrollTeamId, setScrollTeamId] = useState<number | null>(null);
  const chartReady = Boolean(matchesData);
  const leagueLeaderId = data.standings.find(row => row.position === 1)?.team.id ?? null;
  const previewTeamId = hoveredTeamId ?? scrollTeamId
    ?? (selectedTeamIds.size === 0 ? leagueLeaderId : null);

  const toggleTeam = (teamId: number) => {
    setHoveredTeamId(null);
    setSelectedTeamIds(previous => {
      const next = new Set(previous);
      if (next.has(teamId)) next.delete(teamId);
      else next.add(teamId);
      return next;
    });
  };

  const clearTeams = () => setSelectedTeamIds(new Set());

  useEffect(() => {
    const header = headerRef.current;
    const table = tableBodyRef.current;
    if (!chartReady || !header || !table) return;

    const mobile = window.matchMedia('(max-width: 760px)');
    const teamRows = Array.from(table.querySelectorAll<HTMLElement>('[data-team-id]'));
    let frame = 0;
    let lastScrollY = window.scrollY;

    function updatePreview() {
      frame = 0;
      if (!mobile.matches) {
        scrollStartedRef.current = false;
        setScrollTeamId(null);
        return;
      }
      if (!scrollStartedRef.current || !header) return;

      const bounds = header.getBoundingClientRect();
      const stickyTop = Number.parseFloat(window.getComputedStyle(header).top) || 0;
      const isPinned = Math.abs(bounds.top - stickyTop) <= 1;
      if (!isPinned) {
        setScrollTeamId(null);
        return;
      }

      const previewLine = bounds.bottom + 8;
      const topRowIndex = teamRows.findIndex(row => {
        const rowBounds = row.getBoundingClientRect();
        return rowBounds.bottom > previewLine && rowBounds.top < window.innerHeight;
      });
      if (topRowIndex === -1 || previewLine >= window.innerHeight) {
        setScrollTeamId(null);
        return;
      }

      const nextRow = teamRows[topRowIndex + 1];
      const previewRow = nextRow && nextRow.getBoundingClientRect().top < window.innerHeight
        ? nextRow
        : teamRows[topRowIndex];
      setScrollTeamId(Number(previewRow.dataset.teamId));
    }

    function schedulePreview() {
      if (!frame) frame = requestAnimationFrame(updatePreview);
    }

    function handleScroll() {
      const currentScrollY = window.scrollY;
      if (mobile.matches && currentScrollY !== lastScrollY) {
        scrollStartedRef.current = true;
        schedulePreview();
      }
      lastScrollY = currentScrollY;
    }

    const observer = new ResizeObserver(schedulePreview);
    observer.observe(header);
    observer.observe(table);
    window.addEventListener('scroll', handleScroll, { passive: true });
    mobile.addEventListener('change', schedulePreview);
    schedulePreview();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', handleScroll);
      mobile.removeEventListener('change', schedulePreview);
    };
  }, [chartReady, rows]);

  const tableHeader = (
    <div className="table-header">
      <div className="col-rank"></div>
      <div className="col-team">TEAM</div>
      <div className="col-stat" title="Matches played">MP</div>
      <div className="col-stat">W</div>
      <div className="col-stat">D</div>
      <div className="col-stat">L</div>
      <div className="col-vd">GD</div>
      <div className="col-stat">PTS</div>
      <div className="col-form">FORM</div>
    </div>
  );

  return (
    <article
      className={isIntro ? 'league-card league-card--intro' : 'league-card'}
      data-league={data.league.code.toLowerCase().replace(' ', '-')}
    >
      <div ref={headerRef} className="league-card-header">
        <div className="card-header-row">
          <div className="card-league-title">
            <span>{data.league.name}</span>
          </div>
          {chartReady && (
            <div className="chart-selection" data-empty={selectedTeamIds.size === 0}>
              <span role="status">{selectedTeamIds.size} selected</span>
              <button
                type="button"
                className="clear-all"
                disabled={selectedTeamIds.size === 0}
                onClick={clearTeams}
              >
                Clear all
              </button>
            </div>
          )}
        </div>

        <ChartCard
          league={data}
          matchesData={matchesData}
          sharedMaxPoints={sharedMaxPoints}
          matchesError={matchesError}
          onLoadMatches={onLoadMatches}
          selectedTeamIds={selectedTeamIds}
          hoveredTeamId={previewTeamId}
          onTeamHover={setHoveredTeamId}
          onTeamSelect={toggleTeam}
        />

        {tableHeader}
      </div>
      <div
        ref={tableBodyRef}
        className="table-body"
        onPointerOver={event => {
          if (!chartReady || event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
          const row = event.target.closest<HTMLElement>('.table-row[data-team-id]');
          const teamId = row?.dataset.teamId;
          setHoveredTeamId(teamId === undefined ? null : Number(teamId));
        }}
        onPointerLeave={event => {
          if (event.pointerType === 'mouse') setHoveredTeamId(null);
        }}
      >
        {tableHeader}
        {rows.map(row => {
          const zone = getZoneForPosition(data.league.code, row.position);
          const chips = row.form ? row.form.split('').map((f, i) =>
            <span key={`${f}-${i}`} className={`form-chip form-chip--${f}`}>{f}</span>
          ) : [];

          return (
            <div
              key={row.team.id}
              className="table-row"
              data-team={row.team.name.toLowerCase()}
              data-team-id={row.team.id}
              data-team-preview={chartReady && previewTeamId === row.team.id ? 'true' : undefined}
              data-zone={zone}
            >
              <div className="col-rank">
                <span
                  className="rank-badge"
                  data-zone={zone}
                >
                  {row.position}
                </span>
              </div>
              <div className="club-cell">
                <span className="team-name">{row.team.name}</span>
              </div>
              <div className="col-stat stat-cell">{row.played}</div>
              <div className="col-stat stat-cell">{row.won}</div>
              <div className="col-stat stat-cell">{row.draw}</div>
              <div className="col-stat stat-cell">{row.lost}</div>
              <div className={`col-vd vd-cell ${row.goalDifference > 0 ? 'positive' : row.goalDifference < 0 ? 'negative' : ''}`}>{row.goalDifference > 0 ? '+' : ''}{row.goalDifference}</div>
              <div className="col-stat stat-cell pts-cell">{row.points}</div>
              <div className="form-chips">{chips}</div>
              {chartReady && (
                <button
                  type="button"
                  className="standings-team-select"
                  aria-label={`Highlight ${row.team.name}`}
                  aria-pressed={selectedTeamIds.has(row.team.id)}
                  style={{ '--team-color': getTeamPaint(getTeamColor(data.league.code, row.team.name) || '#eab308', 'stripe') } as React.CSSProperties}
                  onClick={() => toggleTeam(row.team.id)}
                />
              )}
            </div>
          );
        })}
      </div>
    </article>
  );
}
