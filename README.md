# PixelMart Server

## Profile API

`GET /api/v1/users/me` returns the signed-in user's profile, and
`PATCH /api/v1/users/me` saves profile fields. Both endpoints validate the
Better Auth session cookie. Profile updates cannot change account role or
status; seller accounts can also update their store name, website, and location.

Configure the server with:

- `BETTER_AUTH_URL`: the client's Better Auth base URL.
- `BETTER_AUTH_DATABASE_URL`: the MongoDB connection string used by the client
  Better Auth configuration (`DATABASE_URL`).
- `BETTER_AUTH_SECRET`: the same secret used by the client Better Auth
  configuration.

The profile document itself is stored in the server's `DATABASE_URL` database.

## AI Shopping Assistant

The public `POST /api/v1/ai/chat` endpoint accepts a JSON body with a
`message` string and an optional `history` array of `{ role, content }` turns.
It returns a conversational reply and validated recommendations from approved
products. Configure `GEMINI_API_KEY` and `GEMINI_AI_MODEL` in the server's
environment; keep the API key server-side and never add it to the client
environment.
