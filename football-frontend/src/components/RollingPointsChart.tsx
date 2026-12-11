import { useEffect, useRef, useMemo, useState } from 'react';
import * as d3 from 'd3';
import type { TeamMatch, LeagueMatchesResponse } from '../api';
import { getTeamColor, getLeagueColor } from '../teamColors';
import { LEAGUE_ZONES } from '../leagueZones';
import { getShortTeamName } from '../teamName';

export interface HighlightTeam {
  id: number;
  name: string;
  color: string;
  label?: string;
}

interface RollingPointsChartProps {
  data: LeagueMatchesResponse | null;
  leagueCode: string;
  highlightTeams?: HighlightTeam[];
  onHighlightChange?: (team: HighlightTeam | null) => void;
  onTeamSelect?: (teamId: number) => void;
}

const DEFAULT_TEAM_COLOR = '#444';
const MARGIN = { top: 20, right: 12, bottom: 40, left: 28 };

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
  highlightTeams = [],
  onHighlightChange,
  onTeamSelect,
}: RollingPointsChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0, compactLabels: false });

  // Responsive dimensions via ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const mobile = window.matchMedia('(max-width: 760px)');
    const updateDimensions = () => {
      const rect = container.getBoundingClientRect();
      setDimensions({ width: rect.width, height: rect.height, compactLabels: mobile.matches });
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

  const innerWidth = dimensions.width - MARGIN.left - MARGIN.right;
  const innerHeight = dimensions.height - MARGIN.top - MARGIN.bottom;

  const highlightMap = useMemo(() => {
    const map = new Map<number, HighlightTeam>();
    highlightTeams.forEach((t, i) => map.set(t.id, { ...t, color: t.color || getHighlightColor(i) }));
    return map;
  }, [highlightTeams]);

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

  const maxPoints = useMemo(() => {
    let max = 0;
    for (const team of processedData) {
      for (const m of team.matches) {
        if (m.cumulativePoints > max) max = m.cumulativePoints;
      }
    }
    return max || 100;
  }, [processedData]);

  const lastTick = Math.max(maxMatchesPlayed, LEAGUE_ZONES[leagueCode]?.totalMatchdays ?? 0);
  const matchNumbers = useMemo(() => d3.range(1, lastTick + 1), [lastTick]);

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
      .attr('transform', `translate(${MARGIN.left},${MARGIN.top})`);

    // Scales
    const xScale = d3.scaleLinear()
      .domain([1, Math.max(2, lastTick)])
      .range([0, innerWidth]);

    const yScale = d3.scaleLinear()
      .domain([0, maxPoints * 1.05])
      .range([innerHeight, 0]);

    // Grid lines for matches played
    g.append('g')
      .attr('class', 'grid')
      .selectAll('line')
      .data(matchNumbers)
      .join('line')
      .attr('x1', d => xScale(d))
      .attr('x2', d => xScale(d))
      .attr('y1', 0)
      .attr('y2', innerHeight)
      .attr('stroke', 'var(--rule-card)')
      .attr('stroke-width', 0.5)
      .attr('stroke-dasharray', '2,2');

    // Grid lines - horizontal
    g.append('g')
      .attr('class', 'grid')
      .selectAll('line')
      .data(yScale.ticks(6))
      .join('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', d => yScale(d))
      .attr('y2', d => yScale(d))
      .attr('stroke', 'var(--rule-card)')
      .attr('stroke-width', 0.5)
      .attr('stroke-dasharray', '2,2');

    // Show the full season on the matches-played axis
    const xAxisG = g.append('g')
      .attr('class', 'x-axis')
      .attr('transform', `translate(0,${innerHeight})`);

    xAxisG.selectAll('.tick')
      .data(matchNumbers.filter(matchNumber => matchNumber % 5 === 0))
      .join('g')
      .attr('class', 'tick')
      .attr('transform', d => `translate(${xScale(d)}, 0)`)
      .each(function(d) {
        const tickG = d3.select(this);
        tickG.append('line')
          .attr('y1', 0)
          .attr('y2', 6)
          .attr('stroke', 'var(--rule-card)')
          .attr('stroke-width', 1);
        tickG.append('text')
          .attr('y', 16)
          .attr('text-anchor', 'middle')
          .style('font', '9px var(--font-mono)')
          .style('fill', 'var(--ink-muted)')
          .style('font-weight', '500')
          .text(d);
      });

    // Y-axis
    const yAxis = d3.axisLeft(yScale)
      .ticks(6)
      .tickFormat(d3.format('d'))
      .tickSize(-innerWidth)
      .tickPadding(8);

    g.append('g')
      .attr('class', 'y-axis')
      .call(yAxis)
      .selectAll('text')
      .style('font', '11px var(--font-mono)')
      .style('fill', 'var(--ink-muted)')
      .style('font-weight', '500');

    g.select('.y-axis .domain').remove();
    g.select('.y-axis').selectAll('line').attr('stroke', 'var(--rule-card)');

    // Axis labels
    g.append('text')
      .attr('class', 'axis-label')
      .attr('x', innerWidth)
      .attr('y', innerHeight + 32)
      .attr('text-anchor', 'end')
      .style('font', '11px var(--font-mono)')
      .style('fill', 'var(--ink-muted)')
      .style('text-transform', 'uppercase')
      .style('letter-spacing', '0.5px')
      .text('Matchday →');

    const highlightedTeams = processedData.filter(team => team.highlight);

    // A segment takes the streak of the result it ends at.
    g.selectAll('.team-line')
      .data(processedData)
      .join('g')
      .attr('class', team => `team-line ${team.highlight ? 'highlighted' : ''}`)
      .attr('data-team-id', team => team.id)
      .attr('stroke', team => team.color)
      .attr('stroke-linecap', 'round')
      .attr('opacity', team => team.highlight ? 1 : 0.35)
      .each(function (team) {
        const baseWidth = team.highlight ? 2.5 : 1;
        let winStreak = 0;
        const segments = team.matches.map((match, index) => {
          winStreak = match.points === 3 ? winStreak + 1 : 0;
          const extraWins = Math.max(0, winStreak - 1);
          return {
            x1: xScale(Math.max(1, index)),
            y1: yScale(team.matches[index - 1]?.cumulativePoints ?? match.cumulativePoints),
            x2: xScale(index + 1),
            y2: yScale(match.cumulativePoints),
            width: baseWidth + Math.min(extraWins, 8) * 1.25,
          };
        });

        d3.select(this).selectAll('line')
          .data(segments.length === 1 ? segments : segments.slice(1))
          .join('line')
          .attr('x1', segment => segment.x1)
          .attr('y1', segment => segment.y1)
          .attr('x2', segment => segment.x2)
          .attr('y2', segment => segment.y2)
          .attr('stroke-width', segment => segment.width);
      })
      // Keep muted lines from painting over solid highlighted strokes.
      .filter(team => Boolean(team.highlight))
      .raise();

    if (!dimensions.compactLabels) {
      highlightedTeams.forEach(team => {
        const teamG = g.append('g').attr('class', `team-markers team-${team.id}`);

        teamG.selectAll('circle')
          .data(team.matches)
          .join('circle')
          .attr('class', 'match-marker')
          .attr('cx', (_match, index) => xScale(index + 1))
          .attr('cy', d => yScale(d.cumulativePoints))
          .attr('r', 3)
          .attr('fill', team.color)
          .attr('stroke', 'var(--bg-page)')
          .attr('stroke-width', 2);
      });
    }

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
      .style('fill', d => d.team.color)
      .style('font-weight', '600')
      .attr('paint-order', 'stroke')
      .attr('stroke', 'var(--bg-card)')
      .attr('stroke-width', 3)
      .attr('stroke-linejoin', 'round')
      .text(({ team, rank, lastMatch }) => {
        const shortName = getShortTeamName(team.name, team.shortName, team.tla);
        const label = dimensions.compactLabels && rank ? `${rank}. ${shortName}` : team.label;
        return `${label} ${lastMatch.cumulativePoints}`;
      })
      .attr('x', function (d) {
        const labelWidth = this.getComputedTextLength();
        const gap = 8;
        const right = d.x + gap;
        if (right + labelWidth <= innerWidth) return right;
        return Math.max(0, d.x - gap - labelWidth);
      });

    const tooltipElement = tooltipRef.current;
    const tooltip = d3.select(tooltipElement);
    const matchday = tooltip.select('.chart-tooltip-matchday');
    const venue = tooltip.select('.chart-tooltip-venue');
    const homeTeam = tooltip.select('.chart-tooltip-home');
    const awayTeam = tooltip.select('.chart-tooltip-away');
    const homeGoals = tooltip.select('.chart-tooltip-home-goals');
    const awayGoals = tooltip.select('.chart-tooltip-away-goals');
    const formChips = tooltip.select('.form-chips');
    const totalPoints = tooltip.select('.chart-tooltip-total-points');

    // Invisible overlay for spatial hover detection
    const overlay = svg.selectAll<SVGRectElement, null>('.hover-overlay')
      .data([null])
      .join('rect')
      .attr('class', 'hover-overlay')
      .attr('x', MARGIN.left)
      .attr('y', MARGIN.top)
      .attr('width', innerWidth)
      .attr('height', innerHeight)
      .attr('fill', 'none')
      .attr('pointer-events', dimensions.compactLabels ? 'none' : 'all')
      .style('cursor', dimensions.compactLabels ? 'auto' : 'crosshair');

    if (dimensions.compactLabels) {
      overlay.on('mousemove mouseleave click', null);
      tooltip.classed('is-visible', false);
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
          matchday.text(`Matchday ${match.matchday}`);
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
          tooltip.style('--tooltip-accent', team.color).classed('is-visible', true);

          const x = MARGIN.left + xScale(nearest.x);
          const y = MARGIN.top + yScale(match.cumulativePoints);
          const width = tooltipElement?.offsetWidth ?? 0;
          const height = tooltipElement?.offsetHeight ?? 0;
          const gap = 12;
          const left = x + gap + width <= dimensions.width ? x + gap : x - gap - width;
          const top = y - height / 2;
          tooltip
            .style('left', `${Math.max(0, Math.min(left, dimensions.width - width))}px`)
            .style('top', `${Math.max(0, Math.min(top, dimensions.height - height))}px`);

          g.selectAll<SVGCircleElement, TeamMatch>('.match-marker')
            .attr('stroke', marker => marker === match ? 'var(--ink-primary)' : 'var(--bg-page)')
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
        .attr('stroke', 'var(--bg-page)')
        .attr('stroke-width', 2);
      tooltip.classed('is-visible', false);
      onHighlightChange?.(null);
    }

  }, [processedData, lastTick, maxPoints, innerWidth, innerHeight, highlightMap, onHighlightChange, onTeamSelect, matchNumbers, dimensions, spatialIndex]);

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
      <div ref={tooltipRef} className="chart-tooltip">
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