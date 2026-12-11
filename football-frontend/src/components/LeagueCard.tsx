import { useEffect, useRef, useState } from 'react';
import type { LeagueStandings, StandingRow } from '../types';
import { getZoneForPosition, type ZoneType } from '../leagueZones';
import { ChartCard } from './ChartCard';
import { getTeamColor } from '../teamColors';
import type { LeagueMatchesResponse } from '../api';

interface LeagueCardProps {
  data: LeagueStandings;
  isIntro?: boolean;
  rows: StandingRow[];
  matchesData?: LeagueMatchesResponse;
  matchesLoading?: boolean;
  matchesError?: string;
  isExpanded: boolean;
  onToggleChart: () => void;
  onLoadMatches: () => void;
}

const ZONE_ORDER: Record<ZoneType, number> = {
  'cl': 0,
  'cl-qual': 1,
  'el': 2,
  'el-qual': 3,
  'ecl': 4,
  'ecl-qual': 5,
  'mid': 6,
  'rel-playoff': 7,
  'rel-direct': 8,
};

export function LeagueCard({
  data,
  isIntro,
  rows,
  matchesData,
  matchesLoading,
  matchesError,
  isExpanded,
  onToggleChart,
  onLoadMatches
}: LeagueCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const tableBodyRef = useRef<HTMLDivElement>(null);
  const animatedRef = useRef(false);
  const scrollStartedRef = useRef(false);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [selectedTeamIds, setSelectedTeamIds] = useState<Set<number>>(() => new Set());

  const [hoveredTeamId, setHoveredTeamId] = useState<number | null>(null);
  // Undefined allows the opening preview. Null means scrolling has cleared it.
  const [scrollTeamId, setScrollTeamId] = useState<number | null>();
  const chartReady = isExpanded && Boolean(matchesData);
  const leagueLeaderId = data.standings.find(row => row.position === 1)?.team.id ?? null;
  const previewTeamId = hoveredTeamId ?? (scrollTeamId === undefined
    ? (selectedTeamIds.size === 0 ? leagueLeaderId : null)
    : scrollTeamId);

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
    if (!cardRef.current || reducedMotion) return;

    const badges = Array.from(cardRef.current.querySelectorAll<HTMLElement>('.rank-badge'));
    if (animatedRef.current) {
      badges.forEach(badge => badge.classList.add('is-lit'));
      return;
    }

    const isChampionsLeague = data.league.code === 'CL';
    if (!isChampionsLeague) {
      badges.sort((a, b) => {
        const za = ZONE_ORDER[a.dataset.zone as ZoneType] ?? 6;
        const zb = ZONE_ORDER[b.dataset.zone as ZoneType] ?? 6;
        return za - zb || Number(a.dataset.idx) - Number(b.dataset.idx);
      });
    }

    const timers = badges.map((badge, index) => window.setTimeout(() => {
      badge.classList.add('is-lit');
      if (index === badges.length - 1) animatedRef.current = true;
    }, isChampionsLeague ? Math.floor(index / 4) * 60 : index * 25));

    return () => timers.forEach(timer => window.clearTimeout(timer));
  }, [data.league.code, reducedMotion, rows]);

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
        setScrollTeamId(undefined);
        return;
      }
      if (!scrollStartedRef.current || !header) return;

      const bounds = header.getBoundingClientRect();
      const stickyTop = Number.parseFloat(window.getComputedStyle(header).top) || 0;
      const isPinned = Math.abs(bounds.top - stickyTop) <= 1;
      if (!isPinned) {
        setScrollTeamId(previous => bounds.top < stickyTop - 1 || previous !== undefined ? null : undefined);
        return;
      }

      const previewLine = bounds.bottom + 8;
      const topRow = previewLine < window.innerHeight
        ? teamRows.find(row => row.getBoundingClientRect().bottom > previewLine)
        : undefined;
      setScrollTeamId(topRow ? Number(topRow.dataset.teamId) : null);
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

  return (
    <article
      ref={cardRef}
      className={`league-card ${isIntro ? 'league-card--intro' : ''} ${isExpanded ? 'expanded' : ''}`}
      data-league={data.league.code.toLowerCase().replace(' ', '-')}
    >
      <div ref={headerRef} className="league-card-header">
        <div className="card-header-row">
          <div className="card-league-title">
            <span>{data.league.name}</span>
          </div>
          <button
            className={`chart-toggle-btn ${isExpanded ? 'expanded' : ''}`}
            onClick={() => {
              if (isExpanded) {
                clearTeams();
                setHoveredTeamId(null);
                scrollStartedRef.current = false;
                setScrollTeamId(undefined);
              }
              onToggleChart();
            }}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? 'Hide chart' : 'Show chart'}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="18" y1="20" x2="18" y2="10"></line>
              <line x1="12" y1="20" x2="12" y2="4"></line>
              <line x1="6" y1="20" x2="6" y2="14"></line>
            </svg>
            <span className="chart-btn-text">{isExpanded ? 'Hide Chart' : 'Show Chart'}</span>
            {matchesLoading && <span className="chart-btn-loading" aria-hidden="true">⟳</span>}
          </button>
        </div>

        {isExpanded && (
          <ChartCard
            league={data}
            matchesData={matchesData}
            matchesLoading={matchesLoading || false}
            matchesError={matchesError}
            onLoadMatches={onLoadMatches}
            selectedTeamIds={selectedTeamIds}
            hoveredTeamId={previewTeamId}
            onTeamHover={setHoveredTeamId}
            onTeamSelect={toggleTeam}
            onClearTeams={clearTeams}
          />
        )}

        <div className="table-header">
          <div className="col-rank"></div>
          <div className="col-team">TEAM</div>
          <div className="col-stat">W</div>
          <div className="col-stat">D</div>
          <div className="col-stat">L</div>
          <div className="col-vd">GD</div>
          <div className="col-stat">PTS</div>
          <div className="col-form">FORM</div>
        </div>
      </div>
      <div ref={tableBodyRef} className="table-body">
        {rows.map((row, idx) => {
          const zone = getZoneForPosition(data.league.code, row.position);
          const badgeClass = reducedMotion ? 'rank-badge is-lit' : 'rank-badge';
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
                  className={badgeClass}
                  data-zone={zone}
                  data-idx={idx}
                >
                  {row.position}
                </span>
              </div>
              <div className="club-cell">
                <span className="team-name">{row.team.name}</span>
              </div>
              <div className="col-stat stat-cell">{row.won}</div>
              <div className="col-stat stat-cell">{row.draw}</div>
              <div className="col-stat stat-cell">{row.lost}</div>
              <div className={`col-vd vd-cell ${row.goalDifference > 0 ? 'positive' : row.goalDifference < 0 ? 'negative' : ''}`}>{row.goalDifference > 0 ? '+' : ''}{row.goalDifference}</div>
              <div className="col-stat stat-cell pts-cell">{row.points}</div>
              <div className="form-chips">{chips}</div>
              {isExpanded && matchesData && (
                <button
                  type="button"
                  className="standings-team-select"
                  aria-label={`Highlight ${row.team.name}`}
                  aria-pressed={selectedTeamIds.has(row.team.id)}
                  style={{ '--team-color': getTeamColor(data.league.code, row.team.name) || '#eab308' } as React.CSSProperties}
                  onPointerEnter={event => {
                    if (event.pointerType === 'mouse') setHoveredTeamId(row.team.id);
                  }}
                  onPointerLeave={event => {
                    if (event.pointerType === 'mouse') setHoveredTeamId(null);
                  }}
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