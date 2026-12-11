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

### 5. Configure wrangler.toml
Update `database_id` in `wrangler.toml`.

### 6. Develop locally
```bash
npm run dev
# Test manual collection: curl -X POST http://localhost:8787/collect
```

### 7. Deploy
Set `FOOTBALL_API_KEY` as a secret in the Cloudflare Worker settings before deployment.

```bash
npm run db:migrate  # Apply migrations to remote D1
npm run deploy
```

## Cron Schedule
Runs daily at 06:00 UTC (configured in `wrangler.toml`):
```toml
[triggers]
crons = ["0 6 * * *"]
```

## Data Collected
- **Leagues**: Premier League, La Liga, Serie A, Bundesliga, Ligue 1, Eredivisie, Primeira Liga, Champions League
- **Teams**: All teams in each league
- **Matches**: Scheduled, live, and finished matches
- **Standings**: Current season standings

## API Endpoints
- `GET /health` - Health check
- `POST /collect` - Manual trigger for data collection

## Free Tier Limits
- **Cloudflare D1**: 5GB storage, 5M reads/day, 100k writes/day
- **Cloudflare Workers**: 100k requests/day, 10ms CPU time
- **football-data.org**: 10 requests/min, 100/day (free tier)

The daily cron uses ~8 leagues × 3 endpoints = 24 requests, well within limits.