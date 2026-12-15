# Football Data Collector Worker

Cloudflare Worker that collects football league data daily via cron and stores it in Cloudflare D1 (SQLite).

## Setup

### 1. Install dependencies
```bash
cd worker-data-collector
npm install
```

### 2. Create D1 database
```bash
npm run db:create
# Copy the database_id from output to wrangler.toml
```

### 3. Run migrations locally
```bash
npm run db:migrate:local
```

### 4. Get free API key
- Sign up at [football-data.org](https://www.football-data.org/client/register) (free tier: 10 requests/min, 100/day)
- Set `FOOTBALL_API_KEY` in the local `.env` file. Wrangler loads it during local development.
- To enable manual collection, also set a separate random `COLLECT_TOKEN` in the local `.env` file.

### 5. Configure wrangler.toml
Update `database_id` in `wrangler.toml`.

### 6. Develop locally
```bash
npm run dev

```

### 7. Deploy
Set `FOOTBALL_API_KEY` as a secret in the Cloudflare Worker settings before deployment. Set `COLLECT_TOKEN` as a separate secret only if operators need the manual collection endpoint.

```bash
npm run db:migrate  # Apply migrations to remote D1
npm run deploy
```

## Cron Schedule
Refreshes all eight leagues daily at 06:00 UTC (configured in `wrangler.toml`):
```toml
[triggers]
crons = ["0 6 * * *"]
```

## Data Collected
- **Leagues**: Premier League, La Liga, Serie A, Bundesliga, Ligue 1, Eredivisie, Primeira Liga, Champions League
- **Teams**: All teams in each league
- **Matches**: Provider fixtures for the competition season
- **Standings**: Current season standings

## API Endpoints
- `GET /health` - Health check
- `GET /api/standings` - Standings, with a season on each league
- `GET /api/standings/{code}/matches` - Chart fixtures in playing order
- `POST /collect` - Manual collection. Requires the `COLLECT_TOKEN` bearer token.

### `/collect` Parameters
| Parameter | Type | Description |
|-----------|------|-------------|
| `all=true` | boolean | Collect all 8 leagues instead of a rotating group of 3 (default: false) |
| `league=CODE` | string | Collect only a specific league by code (e.g., `PL`, `PD`, `SA`, `BL1`, `FL1`, `DED`, `PPL`, `CL`) |
| `forceFull=true` | boolean | Force full sync - ignore last update, fetch all matches for the league (default: false) |

**Example:** Export the configured token in the calling terminal before running this command.

```bash
curl -X POST -H "Authorization: Bearer $COLLECT_TOKEN" \
  "http://localhost:8787/collect?league=PL&forceFull=true"
```

### Season data and incremental sync

The `season` query parameter is the provider's season start year. With no parameter, each league uses its latest standings season. The Champions League chart and form use league-stage fixtures.

The migration infers season start years for legacy rows using July–June boundaries. The next sync fetches the complete season from the provider. Subsequent requests overlap the previous sync date by one UTC day. If fixture counts disagree with standings, the collector refreshes both feeds and only publishes when the counts agree. Manual multi-league collection continues after a league fails and returns separate `collected` and `failed` lists. See the Worker logs for per-team count differences. Each league's writes, form updates, and checkpoint are committed in one D1 batch.

### Recompute form locally

Pass the path to the SQLite file for the local D1 database. Apply migrations first.

```bash
node scripts/compute-form.js /path/to/local-d1.sqlite
```

## Free Tier Limits
- **Cloudflare D1**: 5GB storage, 5M reads/day, 100k writes/day
- **Cloudflare Workers**: 100k requests/day, 10ms CPU time
- **football-data.org**: 10 requests/min, 100/day (free tier)

A normal sync uses four upstream requests per league. A fixture or standings refresh may add requests.