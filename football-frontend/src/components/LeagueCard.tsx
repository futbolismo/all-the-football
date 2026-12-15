import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { LeagueStandings } from '../types';
import { getZoneForPosition } from '../leagueZones';
import { ChartCard } from './ChartCard';
import { getTeamColor, getTeamPaint } from '../teamColors';
import type { LeagueMatchesResponse, TeamMatch } from '../api';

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
  const matchStripId = useId();
  const [expandedTeamId, setExpandedTeamId] = useState<number | null>(null);
  const [activeMatch, setActiveMatch] = useState<TeamMatch | number | null>(null);
  const focusedMatch = useMemo(() => {
    if (expandedTeamId === null || activeMatch === null) return null;
    return typeof activeMatch === 'number'
      ? { teamId: expandedTeamId, opponentId: activeMatch }
      : { teamId: expandedTeamId, opponentId: activeMatch.opponentId, match: activeMatch };
  }, [expandedTeamId, activeMatch]);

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
        setActiveMatch(null);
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
          focusedMatch={focusedMatch}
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
          const expanded = expandedTeamId === row.team.id;
          const chips = row.form ? row.form.split('').map((f, i) =>
            <span key={`${f}-${i}`} className={`form-chip form-chip--${f}`}>{f}</span>
          ) : [];

          return (
            <Fragment key={row.team.id}>
              <div
                className="table-row"
                data-team={row.team.name.toLowerCase()}
                data-team-id={row.team.id}
                data-team-preview={chartReady && previewTeamId === row.team.id ? 'true' : undefined}
                data-zone={zone}
                style={{ '--team-color': getTeamPaint(getTeamColor(data.league.code, row.team.name) || '#eab308', 'stripe') } as React.CSSProperties}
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
                    onClick={() => toggleTeam(row.team.id)}
                  />
                )}
                <button
                  type="button"
                  className="standings-team-select standings-team-expand"
                  aria-label={`Matches for ${row.team.name}`}
                  aria-expanded={expanded}
                  aria-controls={expanded ? matchStripId : undefined}
                  onClick={() => {
                    setActiveMatch(null);
                    setExpandedTeamId(expanded ? null : row.team.id);
                  }}
                />
              </div>
              {expanded && (
                <TeamMatchStrip id={matchStripId} teamId={row.team.id} teamName={row.team.name}
                  matchesData={matchesData} matchesError={matchesError} onMatchChange={setActiveMatch} />
              )}
            </Fragment>
          );
        })}
      </div>
    </article>
  );
}

const fixtureDateFormat = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const emptyResults: TeamMatch[] = [];

function TeamMatchStrip({ id, teamId, teamName, matchesData, matchesError, onMatchChange }: {
  id: string;
  teamId: number;
  teamName: string;
  matchesData?: LeagueMatchesResponse;
  matchesError?: string;
  onMatchChange: (match: TeamMatch | number | null) => void;
}) {
  const stripRef = useRef<HTMLUListElement>(null);
  const openingMatchRef = useRef<HTMLLIElement>(null);
  const openingScrollLeft = useRef<number | null>(null);
  const isScrollingToTappedMatch = useRef(false);
  const mouseDrag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const results = matchesData?.teamMatches[teamId] ?? emptyResults;
  const latestMatch = results.at(-1);
  const latestMatchIndex = results.length - 1;
  const [activeIndex, setActiveIndex] = useState(Math.max(0, latestMatchIndex));
  const fixtures = (matchesData?.upcomingFixtures ?? [])
    .filter(match => match.homeTeamId === teamId || match.awayTeamId === teamId);
  const firstFixture = fixtures[0];
  const firstOpponentId = firstFixture
    ? (firstFixture.homeTeamId === teamId ? firstFixture.awayTeamId : firstFixture.homeTeamId)
    : null;

  useLayoutEffect(() => {
    const strip = stripRef.current;
    const match = openingMatchRef.current;
    if (!strip) return;

    function openAtLatestMatch() {
      if (!strip || strip.clientWidth === 0) return;
      const firstMatch = strip.firstElementChild;
      if (match && firstMatch) {
        strip.scrollLeft = match.getBoundingClientRect().left - firstMatch.getBoundingClientRect().left;
      }
      openingScrollLeft.current = strip.scrollLeft;
      setActiveIndex(Math.max(0, latestMatchIndex));
      onMatchChange(latestMatch ?? firstOpponentId);
    }

    openAtLatestMatch();
    const mobile = window.matchMedia('(max-width: 760px)');
    mobile.addEventListener('change', openAtLatestMatch);
    return () => mobile.removeEventListener('change', openAtLatestMatch);
  }, [latestMatch, latestMatchIndex, firstOpponentId, onMatchChange]);

  const matches = [
    ...results.map(match => ({ ...match, result: match.points === 3 ? 'W' : match.points === 1 ? 'D' : 'L',
      score: match.home ? `${match.gf}–${match.ga}` : `${match.ga}–${match.gf}` })),
    ...fixtures.map(match => {
      const home = match.homeTeamId === teamId;
      return { ...match, home, opponentId: home ? match.awayTeamId : match.homeTeamId,
        opponentName: 'Opponent', result: null, score: fixtureDateFormat.format(new Date(match.date)) };
    }),
  ];

  function activateMatch(index: number) {
    setActiveIndex(index);
    onMatchChange(results[index] ?? matches[index].opponentId);
  }

  function tapMatch(index: number) {
    const strip = stripRef.current;
    const first = strip?.firstElementChild;
    const second = first?.nextElementSibling;
    if (strip && first && second) {
      const stride = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
      const target = index === 1 ? stride / 2 : Math.max(0, index - 1) * stride;
      const left = Math.min(target, strip.scrollWidth - strip.clientWidth);
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        strip.scrollLeft = left;
        openingScrollLeft.current = strip.scrollLeft;
      } else {
        isScrollingToTappedMatch.current = Math.abs(strip.scrollLeft - left) > 1;
        strip.scrollTo({ left, behavior: 'smooth' });
      }
    }
    activateMatch(index);
  }

  return (
    <div id={id} className="team-match-panel" aria-label={`Matches for ${teamName}`}>
      {matches.length > 0 ? (
        <ul
          ref={stripRef}
          className="team-match-strip"
          tabIndex={0}
          aria-label={`Scroll through matches for ${teamName}`}
          onPointerDown={event => {
            isScrollingToTappedMatch.current = false;
            mouseDrag.current = event.pointerType === 'mouse' && event.button === 0
              ? { x: event.clientX, left: event.currentTarget.scrollLeft, moved: false }
              : null;
          }}
          onPointerMove={event => {
            const drag = mouseDrag.current;
            if (!drag || event.pointerType !== 'mouse' || event.buttons !== 1) return;
            const distance = event.clientX - drag.x;
            if (!drag.moved && Math.abs(distance) < 5) return;
            const strip = event.currentTarget;
            if (!drag.moved) {
              drag.moved = true;
              strip.setPointerCapture(event.pointerId);
              strip.dataset.dragging = 'true';
            }
            strip.scrollLeft = drag.left - distance;
          }}
          onLostPointerCapture={event => {
            delete event.currentTarget.dataset.dragging;
          }}
          onClickCapture={event => {
            if (event.detail > 0 && mouseDrag.current?.moved) {
              event.stopPropagation();
              mouseDrag.current = null;
            }
          }}
          onWheel={() => { isScrollingToTappedMatch.current = false; }}
          onKeyDown={() => { isScrollingToTappedMatch.current = false; }}
          onScrollEnd={() => { isScrollingToTappedMatch.current = false; }}
          onScroll={event => {
            const strip = event.currentTarget;
            if (isScrollingToTappedMatch.current) return;
            if (strip.scrollLeft === openingScrollLeft.current) return;
            openingScrollLeft.current = null;
            const first = strip.firstElementChild;
            const second = first?.nextElementSibling;
            if (!first || !second) return;
            const stride = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
            if (stride <= 0) return;
            const offset = strip.scrollLeft;
            const leadingIndex = Math.round(offset / stride);
            const index = offset <= 1 ? 0
              : offset < stride - 1 ? 1
              : Math.min(matches.length - 1, leadingIndex + 1);
            activateMatch(index);
          }}
        >
          {matches.map((match, index) => {
            const opponent = matchesData?.teams.find(team => team.id === match.opponentId);
            return (
              <li
                key={`${match.date}-${match.opponentId}-${match.home}`}
                ref={index === Math.max(0, latestMatchIndex - 1) ? openingMatchRef : undefined}
                className="team-match"
                data-latest={index === latestMatchIndex ? 'true' : undefined}
                aria-current={index === activeIndex ? 'true' : undefined}
              >
                <span className="team-match-meta">
                  {match.matchday != null && `MD ${match.matchday} · `}{match.home ? 'Home' : 'Away'}
                </span>
                <span className="team-match-opponent">{opponent?.short_name || opponent?.name || match.opponentName}</span>
                <span className="team-match-score">
                  {match.result && <span className={`form-chip form-chip--${match.result}`}>{match.result}</span>}
                  {match.result ? match.score : <time dateTime={match.date}>{match.score}</time>}
                </span>
                <button
                  type="button"
                  className="team-match-select"
                  aria-label={`Highlight match against ${opponent?.name || match.opponentName}`}
                  onClick={() => tapMatch(index)}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <p>{matchesError ? 'Match data unavailable' : matchesData ? 'No matches available' : 'Loading matches…'}</p>
      )}
    </div>
  );
}
