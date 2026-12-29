# PixelMart Server

## Profile API

`GET /api/v1/users/me` returns the signed-in user's profile, and
`PATCH /api/v1/users/me` saves profile fields. Both endpoints require a
Better Auth session token in `Authorization: Bearer <token>`. Profile updates
cannot change account role or status; seller accounts can also update their
store name, website, and location.

Configure the server with:

- `BETTER_AUTH_URL`: the client's Better Auth base URL.
- `BETTER_AUTH_DATABASE_URL`: the MongoDB connection string used by the client
  Better Auth configuration (`DATABASE_URL`).
- `BETTER_AUTH_SECRET`: the same secret used by the client Better Auth
  configuration.

The profile document itself is stored in the server's `DATABASE_URL` database.

## Express API authentication and roles

The Next.js Better Auth configuration and this Express server share the same
Better Auth database and `BETTER_AUTH_SECRET`. Both register Better Auth's
`bearer()` plugin. The client obtains the current session token and sends it as
`Authorization: Bearer <session.token>`; the Express `verifyToken` middleware
passes only that header to `auth.api.getSession`. Better Auth validates the
session token and expiry against the session store. Express does not decode
client-supplied identity or role claims.

After session validation, `verifyToken` ensures a server-side profile exists
for the verified session, creating a default Buyer profile when profile sync
was missed. Role middleware then checks the stored role and rejects blocked
accounts. Missing, malformed, invalid, and expired tokens receive HTTP 401;
authenticated users without the required role or with blocked accounts receive
HTTP 403. Protected controllers use the verified email for account-scoped reads
and writes rather than request body, query, or `X-User-Email` values.

Use the shared client `authenticatedFetch` helper for browser requests to
protected Express endpoints. Public catalog and featured-content endpoints do
not require a token.

## AI Shopping Assistant

The public `POST /api/v1/ai/chat` endpoint accepts a JSON body with a
`message` string and an optional `history` array of `{ role, content }` turns.
It returns a conversational reply and validated recommendations from approved
products. Configure `GEMINI_API_KEY` and `GEMINI_AI_MODEL` in the server's
environment; keep the API key server-side and never add it to the client
environment.
