# Let's Jam — Backend API Contract

Base path: Same-origin `/api` (which proxies to `REMOTE_API_URL` / `VITE_API_URL` such as `https://let-s-jam.onrender.com/api` server-side to avoid browser CORS blocks, or calls `VITE_API_URL` directly with `/api` normalization when hosted statically).

## Waitlist

### `POST /api/waitlist`
Registers a unique email address on the Jammie waitlist (email trimmed & lowercased server-side).

Request JSON:
```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "score": 4500,
  "rarity": "Rare"
}
```

Response `201 Created` (new email) or `200 OK` (already registered):
```json
{
  "ok": true,
  "alreadyRegistered": false,
  "count": 1249,
  "message": "Welcome to Jammie! You're officially on the waitlist."
}
```

### `GET /api/waitlist/count`
Public endpoint returning the live count of unique registered waitlist emails without exposing PII.

Response `200 OK`:
```json
{
  "success": true,
  "count": 1249
}
```

## Players, Results & Challenges

- `POST /api/players/guest` — Creates a guest player `{ id, nickname, createdAt }`
- `POST /api/results` — Persists game result including `highestCompletedLevel`, `rarity`, and `totalScore`
- `GET /api/results/:id` — Fetches saved game result
- `POST /api/challenges` — Creates a shareable friend challenge
- `GET /api/challenges/:id` — Fetches challenge metadata
- `GET /api/leaderboard` — Returns top scores `{ entries: [...] }`
