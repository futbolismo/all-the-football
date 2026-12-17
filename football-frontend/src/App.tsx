import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchAllStandings, fetchLeagueMatches, type LeagueMatchesResponse } from './api';
import { LeagueCard } from './components/LeagueCard';
import type { AllStandingsResponse } from './types';
import './styles.css';

const LEAGUE_ORDER = ['PL', 'PD', 'SA', 'BL1', 'FL1', 'DED', 'PPL', 'CL'];

type Theme = 'light' | 'dark';
const SYSTEM_THEME_QUERY = '(prefers-color-scheme: dark)';
const THEME_OVERRIDE_KEY = 'theme-override';

function App() {
  const [data, setData] = useState<AllStandingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [matchesData, setMatchesData] = useState<Record<string, LeagueMatchesResponse>>({});
  const [matchesErrors, setMatchesErrors] = useState<Record<string, string | undefined>>({});
  const [themeOverride, setThemeOverride] = useState<Theme | null>(() => {
    const saved = localStorage.getItem(THEME_OVERRIDE_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  });
  const [systemTheme, setSystemTheme] = useState<Theme>(() =>
    window.matchMedia(SYSTEM_THEME_QUERY).matches ? 'dark' : 'light',
  );
  const theme = themeOverride ?? systemTheme;

  useEffect(() => {
    const preference = window.matchMedia(SYSTEM_THEME_QUERY);
    const syncTheme = () => setSystemTheme(preference.matches ? 'dark' : 'light');
    preference.addEventListener('change', syncTheme);
    syncTheme();
    return () => preference.removeEventListener('change', syncTheme);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setThemeOverride(next);
    localStorage.setItem(THEME_OVERRIDE_KEY, next);
  }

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
        setError('Could not load standings from the football data service.');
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
          <a href="#" className="wordmark">All the Fútbol</a>
        </header>
        <main className="main-column">
          <div className="loading">Loading league tables…</div>
        </main>
        <footer className="site-footer">
          <p className="copyright">&copy; 2025 All the Fútbol. ALL RIGHTS RESERVED.</p>
        </footer>
      </div>
    );
  }

  if (error) {
    return (
      <div className="app-shell">
        <header className="site-header">
          <a href="#" className="wordmark">All the Fútbol</a>
        </header>
        <main className="main-column">
          <div className="error">{error}</div>
        </main>
        <footer className="site-footer">
          <p className="copyright">&copy; 2025 All the Fútbol. ALL RIGHTS RESERVED.</p>
        </footer>
      </div>
    );
  }

  const leagues = (data?.leagues ?? [])
    .filter(({ league }) => LEAGUE_ORDER.includes(league.code))
    .sort((a, b) => LEAGUE_ORDER.indexOf(a.league.code) - LEAGUE_ORDER.indexOf(b.league.code));

  return (
    <div className="app-shell">
      <header className="site-header">
        <a href="#" className="wordmark">All the Fútbol</a>
        <button
          className="theme-toggle"
          onClick={toggleTheme}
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
      </header>

      <main>
        <div className="main-column">
          {leagues.map((league, index) => (
            <LeagueCard
              key={league.league.code}
              data={league}
              isIntro={index < 4}
              matchesData={matchesData[league.league.code]}
              sharedMaxPoints={league.league.code === 'CL' ? undefined : domesticMaxPoints}
              matchesError={matchesErrors[league.league.code]}
              onLoadMatches={() => { if (data) void loadLeagueMatches(league.league.code, league.season ?? data.season); }}
            />
          ))}
        </div>
      </main>

      <footer className="site-footer">
        <p className="copyright">&copy; 2025 All the Fútbol. ALL RIGHTS RESERVED.</p>
      </footer>
    </div>
  );
}

export default App;
