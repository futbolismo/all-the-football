import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchAllStandings, fetchLeagueMatches, type LeagueMatchesResponse } from './api';
import { LeagueCard } from './components/LeagueCard';
import type { AllStandingsResponse } from './types';
import './styles.css';

const LEAGUE_ORDER = ['PL', 'PD', 'SA', 'BL1', 'FL1', 'DED', 'PPL', 'CL'];

type Theme = 'light' | 'dark';

function App() {
  const [data, setData] = useState<AllStandingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [matchesData, setMatchesData] = useState<Record<string, LeagueMatchesResponse>>({});
  const [matchesErrors, setMatchesErrors] = useState<Record<string, string | undefined>>({});
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme') as Theme | null;
      if (saved) return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const loadLeagueMatches = useCallback(async (leagueCode: string, season: number) => {
    setMatchesErrors(prev => ({ ...prev, [leagueCode]: undefined }));
    try {
      const result = await fetchLeagueMatches(leagueCode, season);
      setMatchesData(prev => ({ ...prev, [leagueCode]: result }));
    } catch (err) {
      setMatchesErrors(prev => ({ ...prev, [leagueCode]: 'Could not load match data.' }));
      console.error(`Failed to load matches for ${leagueCode}:`, err);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function loadData() {
      try {
        const result = await fetchAllStandings();
        if (!active) return;

        setData(result);
        for (const { league, season } of result.leagues) {
          if (LEAGUE_ORDER.includes(league.code)) {
            void loadLeagueMatches(league.code, season ?? result.season);
          }
        }
      } catch (err) {
        if (!active) return;
        setError('Failed to load standings. Make sure the worker is running on localhost:8787');
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadData();
    return () => { active = false; };
  }, [loadLeagueMatches]);

  const domesticMaxPoints = useMemo(() => {
    let maximum = 0;
    for (const [code, { teamMatches }] of Object.entries(matchesData)) {
      if (code === 'CL') continue;
      for (const matches of Object.values(teamMatches)) {
        maximum = Math.max(maximum, matches.at(-1)?.cumulativePoints ?? 0);
      }
    }
    return maximum || undefined;
  }, [matchesData]);

  if (loading) {
    return (
      <div className="app-shell">
        <header className="site-header">
          <a href="#" className="wordmark">ALL THE FOOTBALL</a>
        </header>
        <main className="main-column">
          <div className="loading">Loading league tables…</div>
        </main>
        <footer className="site-footer">
          <p className="copyright">&copy; 2025 SCORES. ALL RIGHTS RESERVED.</p>
        </footer>
      </div>
    );
  }

  if (error) {
    return (
      <div className="app-shell">
        <header className="site-header">
          <a href="#" className="wordmark">ALL THE FOOTBALL</a>
        </header>
        <main className="main-column">
          <div className="error">{error}</div>
        </main>
        <footer className="site-footer">
          <p className="copyright">&copy; 2025 SCORES. ALL RIGHTS RESERVED.</p>
        </footer>
      </div>
    );
  }

  const query = searchQuery.trim().toLowerCase();
  const visibleLeagues = (data?.leagues ?? [])
    .filter(({ league }) => LEAGUE_ORDER.includes(league.code))
    .sort((a, b) => LEAGUE_ORDER.indexOf(a.league.code) - LEAGUE_ORDER.indexOf(b.league.code))
    .map((league, index) => ({
      league,
      isIntro: index < 4,
      rows: !query || league.league.name.toLowerCase().includes(query)
        ? league.standings
        : league.standings.filter(({ team }) =>
            [team.name, team.shortName, team.tla].some(name => name?.toLowerCase().includes(query))),
    }))
    .filter(({ league, rows }) => !query || rows.length > 0 || league.league.name.toLowerCase().includes(query));

  return (
    <div className="app-shell">
      <header className="site-header">
        <a href="#" className="wordmark">ALL THE FOOTBALL</a>
        <div className="header-right">
          <label className="search-pill">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7"></circle>
              <line x1="16.65" y1="16.65" x2="21" y2="21"></line>
            </svg>
            <input
              type="search"
              aria-label="Search clubs or leagues"
              id="clubSearch"
              className="search-input"
              placeholder="Search"
              autoComplete="off"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </label>
          <button
            className="theme-toggle"
            onClick={() => setTheme(prev => prev === 'dark' ? 'light' : 'dark')}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark' ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="5"></circle>
                <line x1="12" y1="1" x2="12" y2="3"></line>
                <line x1="12" y1="21" x2="12" y2="23"></line>
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                <line x1="1" y1="12" x2="3" y2="12"></line>
                <line x1="21" y1="12" x2="23" y2="12"></line>
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
              </svg>
            )}
          </button>
        </div>
      </header>

      <main>
        <div className="main-column">
          {query && visibleLeagues.length === 0 && <p role="status">No clubs or leagues found.</p>}
          {visibleLeagues.map(({ league, isIntro, rows }) => (
            <LeagueCard
              key={league.league.code}
              data={league}
              isIntro={isIntro}
              rows={rows}
              matchesData={matchesData[league.league.code]}
              sharedMaxPoints={league.league.code === 'CL' ? undefined : domesticMaxPoints}
              matchesError={matchesErrors[league.league.code]}
              onLoadMatches={() => { if (data) void loadLeagueMatches(league.league.code, league.season ?? data.season); }}
            />
          ))}
        </div>
      </main>

      <footer className="site-footer">
        <p className="copyright">&copy; 2025 SCORES. ALL RIGHTS RESERVED.</p>
      </footer>
    </div>
  );
}

export default App;