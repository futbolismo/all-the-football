import { useEffect, useId, useRef, useMemo, useState } from 'react';
import * as d3 from 'd3';
import type { TeamMatch, LeagueMatchesResponse } from '../api';
import { getTeamColor, getLeagueColor, getTeamPaint } from '../teamColors';
import { LEAGUE_ZONES } from '../leagueZones';
import { getShortTeamName } from '../teamName';

export interface HighlightTeam {
  id: number;
  name: string;
  color: string;
  label?: string;
}

export interface FocusedMatch {
  teamId: number;
  opponentId: number;
  match?: TeamMatch;
}

interface RollingPointsChartProps {
  data: LeagueMatchesResponse | null;
  leagueCode: string;
  sharedMaxPoints?: number;
  highlightTeams?: HighlightTeam[];
  matchup: HighlightTeam[];
  focusedMatch: FocusedMatch | null;
  onHighlightChange?: (team: HighlightTeam | null) => void;
  onTeamSelect?: (teamId: number) => void;
}

const DEFAULT_TEAM_COLOR = '#444';
const MARGIN = { top: 20, right: 12, bottom: 26 };
const MATCH_MARKER_FILL = 'light-dark(#fff, #000)';

function streakLineWidth(baseWidth: number, consecutiveWins: number) {
  return baseWidth + Math.min(Math.max(0, consecutiveWins - 1), 8) * 1.25;
}

function roundedSegment(x1: number, y1: number, x2: number, y2: number, startWidth: number, endWidth: number) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  if (!length) return '';

  const normalX = (y1 - y2) / length;
  const normalY = (x2 - x1) / length;
  const startRadius = startWidth / 2;
  const endRadius = endWidth / 2;
  const edge = (x: number, y: number, radius: number) =>
    `${x + normalX * radius},${y + normalY * radius}`;

  return [
    `M ${edge(x1, y1, startRadius)}`,
    `L ${edge(x2, y2, endRadius)}`,
    `A ${endRadius},${endRadius} 0 0 0 ${edge(x2, y2, -endRadius)}`,
    `L ${edge(x1, y1, -startRadius)}`,
    `A ${startRadius},${startRadius} 0 0 0 ${edge(x1, y1, startRadius)} Z`,
  ].join(' ');
}

interface ProcessedTeam {
  id: number;
  name: string;
  shortName: string | null;
  tla: string | null;
  crest: string | null;
  matches: TeamMatch[];
  highlight: HighlightTeam | undefined;
  color: string;
  label: string;
}

export function RollingPointsChart({
  data,
  leagueCode,
  sharedMaxPoints,
  highlightTeams = [],
  matchup,
  focusedMatch,
  onHighlightChange,
  onTeamSelect,
}: RollingPointsChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const matchupGradientId = useId();
  const [dimensions, setDimensions] = useState({ width: 0, height: 0, isMobile: false });

  // Responsive dimensions via ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const mobile = window.matchMedia('(max-width: 760px)');
    const updateDimensions = () => {
      const rect = container.getBoundingClientRect();
      setDimensions({ width: rect.width, height: rect.height, isMobile: mobile.matches });
    };

    updateDimensions();
    const ro = new ResizeObserver(updateDimensions);
    ro.observe(container);
    mobile.addEventListener('change', updateDimensions);
    return () => {
      ro.disconnect();
      mobile.removeEventListener('change', updateDimensions);
    };
  }, []);

  const innerWidth = dimensions.width - MARGIN.right;

  const highlightMap = useMemo(() => {
    const map = new Map<number, HighlightTeam>();
    const teams = dimensions.isMobile && focusedMatch ? matchup : highlightTeams;
    teams.forEach((t, i) => map.set(t.id, { ...t, color: t.color || getHighlightColor(i) }));
    return map;
  }, [highlightTeams, matchup, focusedMatch, dimensions.isMobile]);

  const processedData = useMemo((): ProcessedTeam[] => {
    if (!data) return [];

    const teams = data.teams.map(team => {
      const matches = data.teamMatches[team.id] || [];
      const highlight = highlightMap.get(team.id);
      const teamColor = getTeamColor(leagueCode, team.name);
      return {
        id: team.id,
        name: team.name,
        shortName: team.short_name,
        tla: team.tla,
        crest: team.crest_url,
        matches,
        highlight,
        color: highlight?.color || teamColor || getLeagueColor(leagueCode) || DEFAULT_TEAM_COLOR,
        label: highlight?.label || team.name,
      };
    });

    return teams.sort((a, b) => {
      const aFinal = a.matches[a.matches.length - 1]?.cumulativePoints || 0;
      const bFinal = b.matches[b.matches.length - 1]?.cumulativePoints || 0;
      return bFinal - aFinal;
    });
  }, [data, leagueCode, highlightMap]);

  const maxMatchesPlayed = useMemo(
    () => d3.max(processedData, team => team.matches.length) ?? 0,
    [processedData],
  );

  const latestMatchday = useMemo(() => {
    const roundCounts = d3.rollup(
      processedData.flatMap(team => team.matches),
      matches => matches.length,
      match => match.matchday,
    );
    // Each fixture appears for both clubs. A half-played round has results
    // for at least half the teams, unlike a handful of early fixtures.
    const halfway = Math.ceil(processedData.length / 2);
    const underway = Array.from(roundCounts)
      .filter(([, count]) => count >= halfway)
      .map(([matchday]) => matchday);
    return d3.max(underway) ?? d3.min(roundCounts.keys()) ?? 0;
  }, [processedData]);

  const maxPoints = useMemo(() => {
    if (sharedMaxPoints !== undefined) return sharedMaxPoints;
    let max = 0;
    for (const team of processedData) {
      for (const m of team.matches) {
        if (m.cumulativePoints > max) max = m.cumulativePoints;
      }
    }
    return max || 100;
  }, [processedData, sharedMaxPoints]);

  const lastTick = Math.max(maxMatchesPlayed, LEAGUE_ZONES[leagueCode]?.totalMatchdays ?? 0);
  const pointsCeiling = maxPoints * 1.05;
  const winRun = Math.max(0, innerWidth) / Math.max(1, lastTick);
  const winFraction = 3 / pointsCeiling;
  const legendClearance = 8;
  const availableHeight = dimensions.height - MARGIN.bottom;
  const plotTop = Math.max(MARGIN.top, (availableHeight * winFraction + legendClearance) / (1 + winFraction));
  const innerHeight = Math.max(0, availableHeight - plotTop);
  const winRise = innerHeight * winFraction;
  const markerRadius = dimensions.isMobile ? 2 : 3;
  const markerStrokeWidth = dimensions.isMobile ? 1 : 2;
  const legendInset = 4;
  const matchNumbers = useMemo(() => d3.range(0, lastTick + 1), [lastTick]);

  // Build spatial index for fast nearest-neighbor lookup
  const spatialIndex = useMemo((): Array<{ x: number; y: number; team: ProcessedTeam; match: TeamMatch }> => {
    const points: Array<{ x: number; y: number; team: ProcessedTeam; match: TeamMatch }> = [];
    for (const team of processedData) {
      for (const [index, match] of team.matches.entries()) {
        points.push({
          x: index + 1,
          y: match.cumulativePoints,
          team,
          match,
        });
      }
    }
    return points;
  }, [processedData]);

  useEffect(() => {
    if (!svgRef.current || processedData.length === 0 || dimensions.width === 0) return;

    const container = containerRef.current;
    if (!container) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('g.chart-plot').remove();

    const g = svg.insert('g', '.hover-overlay')
      .attr('class', 'chart-plot')
      .attr('transform', `translate(0,${plotTop})`);

    // Scales
    const xScale = d3.scaleLinear()
      .domain([0, Math.max(1, lastTick)])
      .range([0, innerWidth]);

    const yScale = d3.scaleLinear()
      .domain([0, pointsCeiling])
      .range([innerHeight, 0]);

    // Grid lines for matches played
    g.append('g')
      .attr('class', 'grid')
      .selectAll('line')
      .data(matchNumbers.slice(1, -1))
      .join('line')
      .attr('x1', d => xScale(d))
      .attr('x2', d => xScale(d))
      .attr('y1', 0)
      .attr('y2', innerHeight)
      .attr('stroke', 'var(--chart-grid)')
      .attr('stroke-width', 0.5)
      .attr('stroke-opacity', matchNumber => matchNumber % 5 === 0 ? 1 : 0.35);

    const pointTicks = yScale.ticks(6);

    // Grid lines - horizontal
    g.append('g')
      .attr('class', 'grid')
      .selectAll('line')
      .data(pointTicks)
      .join('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', d => yScale(d))
      .attr('y2', d => yScale(d))
      .attr('stroke', 'var(--chart-grid)')
      .attr('stroke-width', 0.5);

    const tickLabelBaseline = 16;
    const badgeBottom = tickLabelBaseline + 6;
    let badgeBounds: { left: number; right: number } | undefined;

    if (latestMatchday > 0) {
      const latestX = xScale(latestMatchday);
      const latest = g.append('g').attr('class', 'latest-matchday');

      latest.append('line')
        .attr('x1', latestX)
        .attr('x2', latestX)
        .attr('y1', 0)
        .attr('y2', innerHeight + badgeBottom - 17)
        .attr('stroke', 'var(--matchday-marker)')
        .attr('stroke-width', 1.5);

      const badge = latest.append('g');
      const badgeBackground = badge.append('rect')
        .attr('y', -17)
        .attr('height', 17)
        .attr('rx', 3)
        .attr('fill', 'var(--matchday-marker)');
      const label = badge.append('text')
        .attr('x', 4)
        .attr('y', -5)
        .style('font', '700 10px var(--font-mono)')
        .attr('fill', 'var(--bg-page)')
        .text(`MATCHDAY ${latestMatchday}`);

      const badgeWidth = (label.node()?.getComputedTextLength() ?? 0) + 8;
      const badgeX = Math.max(0, Math.min(latestX - badgeWidth / 2, innerWidth + 3 - badgeWidth));
      badgeBackground.attr('width', badgeWidth);
      badge.attr('transform', `translate(${badgeX},${innerHeight + badgeBottom})`);
      badgeBounds = { left: badgeX, right: badgeX + badgeWidth };
    }

    // Show the full season on the matches-played axis
    const xAxisG = g.append('g')
      .attr('class', 'x-axis')
      .attr('transform', `translate(0,${innerHeight})`);

    xAxisG.selectAll('.tick')
      .data(matchNumbers.filter(matchNumber => matchNumber > 0 && (matchNumber % 5 === 0 || matchNumber === lastTick)))
      .join('g')
      .attr('class', 'tick')
      .attr('transform', d => `translate(${xScale(d)}, 0)`)
      .each(function(d) {
        const tickG = d3.select(this);
        const x = xScale(d);
        const underBadge = badgeBounds && x >= badgeBounds.left && x <= badgeBounds.right;
        tickG.append('line')
          .attr('y1', 0)
          .attr('y2', underBadge ? 4 : 6)
          .attr('stroke', 'var(--ink-muted)')
          .attr('stroke-width', 1);
        const tickLabel = tickG.append('text')
          .attr('y', tickLabelBaseline)
          .attr('text-anchor', 'middle')
          .style('font', '9px var(--font-mono)')
          .style('fill', 'var(--ink-muted)')
          .style('font-weight', '500')
          .text(d);
        const halfWidth = (tickLabel.node()?.getComputedTextLength() ?? 0) / 2;
        if (badgeBounds && x + halfWidth + 2 > badgeBounds.left && x - halfWidth - 2 < badgeBounds.right) {
          tickLabel.remove();
        }
      });

    g.append('g')
      .attr('class', 'y-axis')
      .selectAll('text')
      .data(pointTicks.filter(points => points > 0))
      .join('text')
      .attr('x', 4)
      .attr('y', points => yScale(points) - 4)
      .style('font', '500 11px var(--font-mono)')
      .attr('fill', 'var(--ink-muted)')
      .text(d3.format('d'));

    const highlightedTeams = processedData.filter(team => team.highlight);

    g.selectAll('.team-line')
      .data(processedData)
      .join('g')
      .attr('class', team => `team-line ${team.highlight ? 'highlighted' : ''}`)
      .attr('data-team-id', team => team.id)
      .style('fill', team => getTeamPaint(team.color, team.highlight ? 'label' : 'line'))
      .each(function (team) {
        const baseWidth = team.highlight ? 2.5 : 1;
        let winStreak = 0;
        const segments = team.matches.map((match, index) => {
          winStreak = match.points === 3 ? winStreak + 1 : 0;
          return roundedSegment(
            xScale(index),
            yScale(team.matches[index - 1]?.cumulativePoints ?? 0),
            xScale(index + 1),
            yScale(match.cumulativePoints),
            streakLineWidth(baseWidth, winStreak - 1),
            streakLineWidth(baseWidth, winStreak),
          );
        });

        d3.select(this).append('path').attr('d', segments.join(' '));
      })
      // Keep muted lines from painting over solid highlighted strokes.
      .filter(team => Boolean(team.highlight))
      .raise();

    g.select('.latest-matchday').raise();

    highlightedTeams.forEach(team => {
      const teamG = g.append('g').attr('class', `team-markers team-${team.id}`);

      teamG.selectAll('circle')
        .data(team.matches)
        .join('circle')
        .attr('class', 'match-marker')
        .attr('cx', (_match, index) => xScale(index + 1))
        .attr('cy', d => yScale(d.cumulativePoints))
        .attr('r', markerRadius)
        .attr('fill', MATCH_MARKER_FILL)
        .attr('stroke', getTeamPaint(team.color, 'label'))
        .attr('stroke-width', markerStrokeWidth);
    });

    // Labels for highlighted teams with collision avoidance
    const labelData = highlightedTeams.map(team => ({
      team,
      lastMatch: team.matches[team.matches.length - 1],
    })).filter(d => d.lastMatch);

    const labelsWithPos = labelData.map(d => ({
      ...d,
      x: xScale(d.team.matches.length),
      y: yScale(d.lastMatch.cumulativePoints),
      rank: parseInt(d.team.label.split('.')[0], 10) || 0,
    }));

    const LABEL_HEIGHT = 18;
    const PADDING = 2;

    labelsWithPos.sort((a, b) => a.rank - b.rank);

    for (let i = 1; i < labelsWithPos.length; i++) {
      const prev = labelsWithPos[i - 1];
      const curr = labelsWithPos[i];
      const minY = prev.y + LABEL_HEIGHT + PADDING;
      if (curr.y < minY) curr.y = minY;
    }

    for (let i = labelsWithPos.length - 2; i >= 0; i--) {
      const next = labelsWithPos[i + 1];
      const curr = labelsWithPos[i];
      const maxY = next.y - LABEL_HEIGHT - PADDING;
      if (curr.y > maxY) curr.y = maxY;
    }

    g.selectAll<SVGTextElement, (typeof labelsWithPos)[number]>('.team-label')
      .data(labelsWithPos)
      .join('text')
      .attr('class', 'team-label')
      .attr('y', d => d.y)
      .attr('dy', '0.35em')
      .style('font', '12px var(--font-display)')
      .style('fill', d => getTeamPaint(d.team.color))
      .style('font-weight', '600')
      .attr('paint-order', 'stroke')
      .attr('stroke', 'var(--bg-card)')
      .attr('stroke-width', 3)
      .attr('stroke-linejoin', 'round')
      .text(({ team, rank, lastMatch }) => {
        const shortName = getShortTeamName(team.name, team.shortName, team.tla);
        const label = rank ? `${rank}. ${shortName}` : shortName;
        return `${label} ${lastMatch.cumulativePoints}`;
      })
      .attr('x', function (d) {
        const labelWidth = this.getComputedTextLength();
        const gap = 8;
        const right = d.x + gap;
        if (right + labelWidth <= innerWidth) return right;
        return Math.max(0, d.x - gap - labelWidth);
      });

    const tooltip = d3.select(tooltipRef.current);
    const matchday = tooltip.select('.chart-tooltip-matchday');
    const venue = tooltip.select('.chart-tooltip-venue');
    const homeTeam = tooltip.select('.chart-tooltip-home');
    const awayTeam = tooltip.select('.chart-tooltip-away');
    const homeGoals = tooltip.select('.chart-tooltip-home-goals');
    const awayGoals = tooltip.select('.chart-tooltip-away-goals');
    const formChips = tooltip.select('.form-chips');
    const totalPoints = tooltip.select('.chart-tooltip-total-points');

    function showMatch(point: (typeof spatialIndex)[number]) {
      const { team, match } = point;
      matchday.text(point.x === match.matchday
        ? `Match ${point.x}`
        : `Match ${point.x} · Round ${match.matchday}`);
      venue.text(match.home ? 'Home' : 'Away');
      homeTeam.text(match.home ? team.name : match.opponentName).classed('is-tracked', match.home);
      awayTeam.text(match.home ? match.opponentName : team.name).classed('is-tracked', !match.home);
      homeGoals.text(match.home ? match.gf : match.ga);
      awayGoals.text(match.home ? match.ga : match.gf);
      const matchIndex = team.matches.indexOf(match);
      const form = team.matches.slice(Math.max(0, matchIndex - 4), matchIndex + 1)
        .map(({ points }) => points === 3 ? 'W' : points === 1 ? 'D' : 'L');
      formChips.selectAll('span')
        .data(form)
        .join('span')
        .attr('class', result => `form-chip form-chip--${result}`)
        .text(result => result);
      totalPoints.text(`${match.cumulativePoints} pts`);
      tooltip.style('--tooltip-accent', getTeamPaint(team.color)).classed('is-visible', true);
    }

    // Invisible overlay for spatial hover detection
    const overlay = svg.selectAll<SVGRectElement, null>('.hover-overlay')
      .data([null])
      .join('rect')
      .attr('class', 'hover-overlay')
      .attr('x', 0)
      .attr('y', plotTop)
      .attr('width', innerWidth)
      .attr('height', innerHeight)
      .attr('fill', 'none')
      .attr('pointer-events', dimensions.isMobile ? 'none' : 'all')
      .style('cursor', dimensions.isMobile ? 'auto' : 'crosshair');

    if (dimensions.isMobile) {
      overlay.on('mousemove mouseleave click', null);
      tooltip.classed('is-visible', false);
      if (!focusedMatch?.match) return;

      const { teamId, match } = focusedMatch;
      const activePoint = spatialIndex.find(point => point.team.id === teamId && point.match === match);
      if (!activePoint) return;

      const opponentPoint = spatialIndex.find(point => point.team.id === match.opponentId
        && point.match.opponentId === teamId && point.match.date === match.date
        && point.match.matchday === match.matchday && point.match.home !== match.home);
      const points = opponentPoint ? [activePoint, opponentPoint] : [activePoint];
      const markers = g.append('g').attr('class', 'focused-match-markers');
      if (opponentPoint) {
        const x1 = xScale(activePoint.x);
        const y1 = yScale(activePoint.y);
        const x2 = xScale(opponentPoint.x);
        const y2 = yScale(opponentPoint.y);
        markers.append('defs')
          .append('linearGradient')
          .attr('id', matchupGradientId)
          .attr('gradientUnits', 'userSpaceOnUse')
          .attr('x1', x1)
          .attr('y1', y1)
          .attr('x2', x2)
          .attr('y2', y2)
          .selectAll('stop')
          .data(points)
          .join('stop')
          .attr('offset', (_point, index) => index)
          .attr('stop-color', point => getTeamPaint(point.team.color, 'label'));
        markers.append('line')
          .attr('x1', x1)
          .attr('y1', y1)
          .attr('x2', x2)
          .attr('y2', y2)
          .attr('stroke', `url(#${matchupGradientId})`)
          .attr('stroke-width', 1.5);
      }
      markers.selectAll('circle')
        .data(points)
        .join('circle')
        .attr('cx', point => xScale(point.x))
        .attr('cy', point => yScale(point.y))
        .attr('r', 3)
        .attr('fill', '#fff')
        .attr('stroke', point => getTeamPaint(point.team.color, 'label'))
        .attr('stroke-width', 1.5);
      return;
    }

    // Spatial hover using coordinate inversion
    overlay
      .on('mousemove', (event) => {
        const [mx, my] = d3.pointer(event, g.node());

        // Invert mouse coordinates to data space
        const dataX = xScale.invert(mx);
        const dataY = yScale.invert(my);

        // Find nearest point using spatial index
        // If multiple teams at similar coords, pick the one with better rank (higher points after that many matches)
        let nearest: { x: number; y: number; team: ProcessedTeam; match: TeamMatch } | null = null;
        let minDist = Infinity;

        for (const point of spatialIndex) {
          const dx = point.x - dataX;
          const dy = (point.y - dataY) / (maxPoints * 0.05);
          const dist = dx * dx + dy * dy;

          if (dist < minDist) {
            minDist = dist;
            nearest = point;
          } else if (dist === minDist && nearest) {
            // Tie-breaker: prefer team with higher cumulative points at this matchday (better rank)
            // If points equal, prefer team with better final rank (lower rank number)
            const currPoints = point.match.cumulativePoints;
            const nearestPoints = nearest.match.cumulativePoints;

            if (currPoints > nearestPoints) {
              nearest = point;
            } else if (currPoints === nearestPoints) {
              // Extract final rank from label (e.g., "7. Juventus" -> 7)
              const currRank = parseInt(point.team.label.split('.')[0], 10) || 999;
              const nearestRank = parseInt(nearest.team.label.split('.')[0], 10) || 999;
              if (currRank < nearestRank) {
                nearest = point;
              }
            }
          }
        }

        if (nearest && minDist < 2.5) {
          const { team, match } = nearest;
          showMatch(nearest);

          g.selectAll<SVGCircleElement, TeamMatch>('.match-marker')
            .attr('stroke-width', marker => marker === match ? 2.5 : 2);
          onHighlightChange?.({ id: team.id, name: team.name, color: team.color });
        } else {
          clearHover();
        }
      })
      .on('mouseleave', clearHover)
      .on('click', (event: MouseEvent) => {
        // The overlay handles hover, so look through it to the painted line.
        const group = document.elementsFromPoint(event.clientX, event.clientY)
          .map(element => element.closest<SVGGElement>('.team-line'))
          .find(line => line && g.node()?.contains(line));

        if (group?.dataset.teamId) onTeamSelect?.(Number(group.dataset.teamId));
      });

    function clearHover() {
      g.selectAll('.match-marker')
        .attr('stroke-width', 2);
      tooltip.classed('is-visible', false);
      onHighlightChange?.(null);
    }

  }, [processedData, lastTick, latestMatchday, maxPoints, pointsCeiling, plotTop, innerWidth, innerHeight, markerRadius, markerStrokeWidth, highlightMap, onHighlightChange, onTeamSelect, matchNumbers, dimensions, spatialIndex, focusedMatch, matchupGradientId]);

  if (!data) {
    return (
      <div ref={containerRef} className="chart-container" style={{ minHeight: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="loading">Loading match data…</div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="chart-container"
      style={{ width: '100%', height: '100%', position: 'relative' }}
    >
      <svg
        ref={svgRef}
        width="100%"
        height="100%"
        viewBox={`0 0 ${dimensions.width || 600} ${dimensions.height || 400}`}
        preserveAspectRatio="none"
        style={{ display: 'block', width: '100%', height: '100%' }}
      />
      <div className="chart-streak-legend">
        <span>Consecutive wins</span>
        {[1, 3, 5].map(wins => (
          <span key={wins} className="chart-streak-example">
            <svg aria-hidden="true" width={winRun + 2 * legendInset} height={winRise + 2 * legendInset}>
              <path
                d={roundedSegment(legendInset, winRise + legendInset, winRun + legendInset, legendInset,
                  streakLineWidth(2.5, wins - 1), streakLineWidth(2.5, wins))}
                fill="currentColor"
              />
              <circle
                cx={winRun + legendInset}
                cy={legendInset}
                r={markerRadius}
                fill={MATCH_MARKER_FILL}
                stroke="currentColor"
                strokeWidth={markerStrokeWidth}
              />
            </svg>
            {wins}
          </span>
        ))}
      </div>
      <div
        ref={tooltipRef}
        className="chart-tooltip"
        style={{ top: plotTop, left: 28 }}
      >
        <div className="chart-tooltip-header">
          <span className="chart-tooltip-matchday" />
          <span className="chart-tooltip-venue" />
        </div>
        <div className="chart-tooltip-scorecard">
          <span className="chart-tooltip-team chart-tooltip-home" />
          <strong className="chart-tooltip-score chart-tooltip-home-goals" />
          <span className="chart-tooltip-team chart-tooltip-away" />
          <strong className="chart-tooltip-score chart-tooltip-away-goals" />
        </div>
        <div className="chart-tooltip-points">
          <div className="chart-tooltip-form">
            <span>Form</span>
            <div className="form-chips" />
          </div>
          <strong className="chart-tooltip-total-points" />
        </div>
      </div>
    </div>
  );
}

function getHighlightColor(index: number): string {
  const colors = ['#eab308', '#ef4444', '#22c55e', '#3b82f6', '#a855f7', '#f97316', '#ec4899', '#14b8a6'];
  return colors[index % colors.length];
}

export default RollingPointsChart;
