# League and Player HTTP Integrations

League and player-profile HTTP APIs are independent of `RosikBall`, the Engine
and REP. They do not create a room and do not use the REP token.

```ts
import { RosikBallLeagueClient, RosikBallPlayerClient } from "rosikball-sdk";

const league = new RosikBallLeagueClient();
const match = await league.getMatch("K7MX2PQR");
const matches = await league.getMatches({ room: "AB12C", limit: 20 });
const live = await league.getLive("AB12C");

const players = new RosikBallPlayerClient();
const profile = await players.getProfile("Ana");
const results = await players.search("ana");
```

## Clients

Both constructors accept `{ baseUrl?, timeoutMs?, fetch? }`.

| Client | Method | Parameters | Result |
| --- | --- | --- | --- |
| `RosikBallLeagueClient` | `getMatch(code)` | Match code. | `LeagueMatch`. |
| `RosikBallLeagueClient` | `getMatches(query)` | Optional room/player/limit/page filters. | `LeagueMatchesResult`. |
| `RosikBallLeagueClient` | `getLive(roomCode)` | Room code. | `LeagueLiveResult`. |
| `RosikBallPlayerClient` | `getProfile(nameOrId)` | Player name or profile id. | `PlayerProfile`. |
| `RosikBallPlayerClient` | `search(query)` | Search text. | `PlayerSearchResult`. |
| `RosikBallPlayerClient` | `searchPlayers(query)` | Alias of `search`. | `PlayerSearchResult`. |

Per-call options accept `{ timeoutMs?, signal? }`. The default endpoint is the
official public API; `baseUrl` is for tests or compatible proxies.

## Validation and errors

Responses are validated before being returned. Non-2xx responses, API error
envelopes, malformed payloads, timeouts and aborts throw `RosikBallHttpError`
with `code = "HTTP_REQUEST"`, plus `status`, `apiCode` and `url` when available.

No authentication, geo override, room token or captcha is implemented because
the official documentation does not expose those as part of these APIs.

These clients work in Node.js, Bun, ESM and CJS consumers. They do not require
Chromium or the Engine.
