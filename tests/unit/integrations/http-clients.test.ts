import { describe, expect, it, vi } from "vitest";

import {
  RosikBallHttpError,
  RosikBallLeagueClient,
  RosikBallPlayerClient,
} from "../../../src/index";

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  };
}

const MATCH = {
  code: "K7MX2PQR",
  state: "final",
  at: 1794480000000,
  room: "AB12C",
  host: "Organiser",
  source: "host",
  field: "futsal",
  map: "Futsal",
  seconds: 300,
  end: "time",
  overtime: false,
  limits: { time: 5, score: 0 },
  winner: "red",
  score: { red: 3, blue: 1 },
  possession: { red: 54, blue: 46 },
  goals: [
    { t: 42.5, team: "red", scorer: "Ana", assist: "Bo", own: false, golden: false },
  ],
  players: [
    {
      nick: "Ana", team: "red", seconds: 300, goals: 2, assists: 0,
      ownGoals: 0, account: true, pid: "p_3fa9c1d27e8b4a05",
    },
  ],
};

describe("RosikBallLeagueClient", () => {
  it("reads a published match by code", async () => {
    const fetch = vi.fn(async () => jsonResponse({ ok: true, match: MATCH }));
    const client = new RosikBallLeagueClient({ baseUrl: "https://api.test", fetch });

    await expect(client.getMatch(" K7MX2PQR ")).resolves.toMatchObject({
      code: "K7MX2PQR",
      state: "final",
      score: { red: 3, blue: 1 },
      possession: { red: 54, blue: 46 },
      players: [{ nick: "Ana", pid: "p_3fa9c1d27e8b4a05" }],
    });
    expect(fetch).toHaveBeenCalledWith(
      "https://api.test/api/league/matches/K7MX2PQR",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("accepts a stopped match without numbers", async () => {
    const client = new RosikBallLeagueClient({
      baseUrl: "https://api.test",
      fetch: async () => jsonResponse({
        ok: true,
        match: { code: "STOP1", state: "stopped", at: 1, room: "AB12C" },
      }),
    });

    await expect(client.getMatch("STOP1")).resolves.toEqual({
      code: "STOP1", state: "stopped", at: 1, room: "AB12C",
    });
  });

  it("lists room matches with a limit and reads the live view", async () => {
    const fetch = vi.fn(async (url: string) => {
      if (url.includes("/live")) {
        return jsonResponse({
          ok: true,
          room: "AB12C",
          open: true,
          at: 1794480030000,
          live: { state: "finished", score: { red: 1, blue: 0 } },
        });
      }
      return jsonResponse({
        ok: true,
        room: "AB12C",
        matches: [{
          state: "final", at: 2, room: "AB12C", field: "futsal", map: "Futsal",
          score: { red: 1, blue: 0 }, winner: "red", seconds: 300,
        }],
      });
    });
    const client = new RosikBallLeagueClient({ baseUrl: "https://api.test", fetch });

    await expect(client.getMatches({ room: "AB12C", limit: 5 })).resolves.toMatchObject({
      room: "AB12C",
      matches: [{ state: "final", score: { red: 1, blue: 0 } }],
    });
    expect(fetch).toHaveBeenCalledWith(
      "https://api.test/api/league/matches?room=AB12C&limit=5",
      expect.anything(),
    );

    await expect(client.getLive("AB12C")).resolves.toMatchObject({
      room: "AB12C",
      open: true,
      live: { state: "finished", score: { red: 1, blue: 0 } },
    });
  });

  it("translates HTTP API errors and invalid payloads", async () => {
    const failed = new RosikBallLeagueClient({
      baseUrl: "https://api.test",
      fetch: async () => jsonResponse(
        { ok: false, code: "not-found", error: "no match with that code" },
        404,
      ),
    });
    await expect(failed.getMatch("missing")).rejects.toMatchObject({
      name: "RosikBallHttpError",
      status: 404,
      apiCode: "not-found",
      message: "no match with that code",
    });

    const invalid = new RosikBallLeagueClient({
      baseUrl: "https://api.test",
      fetch: async () => jsonResponse({ ok: true, match: { state: "final" } }),
    });
    await expect(invalid.getMatch("bad")).rejects.toBeInstanceOf(RosikBallHttpError);
  });

  it("times out and supports abort signals", async () => {
    const hangingFetch = (_url: string, init: { signal: AbortSignal }) =>
      new Promise<never>((_resolve, reject) => {
        init.signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = new RosikBallLeagueClient({
      baseUrl: "https://api.test",
      fetch: hangingFetch,
    });

    await expect(client.getLive("AB12C", { timeoutMs: 10 })).rejects.toThrow(/timed out/);

    const controller = new AbortController();
    controller.abort();
    await expect(client.getLive("AB12C", { signal: controller.signal })).rejects.toThrow(
      /aborted/,
    );
  });
});

describe("RosikBallPlayerClient", () => {
  it("reads a profile and searches players", async () => {
    const fetch = vi.fn(async (url: string) => {
      if (url.includes("?q=")) {
        return jsonResponse({
          ok: true,
          players: [{
            nick: "Ana", pid: "p_3fa9c1d27e8b4a05", avatar: "A", disc: "",
            discText: "", country: "ES", since: 1, positions: ["ST", null], premium: true,
          }],
        });
      }
      return jsonResponse({
        ok: true,
        profile: {
          nick: "Ana", pid: "p_3fa9c1d27e8b4a05", avatar: "A", self: false,
          relation: "other", ranked: { season: "Season 1" }, extra: "kept",
        },
      });
    });
    const client = new RosikBallPlayerClient({ baseUrl: "https://api.test", fetch });

    await expect(client.getProfile("Ana Maria")).resolves.toMatchObject({
      nick: "Ana",
      pid: "p_3fa9c1d27e8b4a05",
      ranked: { season: "Season 1" },
      extra: "kept",
    });
    expect(fetch).toHaveBeenCalledWith(
      "https://api.test/api/players/Ana%20Maria",
      expect.anything(),
    );

    await expect(client.search("ana")).resolves.toMatchObject([
      { nick: "Ana", pid: "p_3fa9c1d27e8b4a05", country: "ES", positions: ["ST", null] },
    ]);
    await expect(client.searchPlayers("ana")).resolves.toHaveLength(1);
  });

  it("rejects empty input and malformed responses", async () => {
    const client = new RosikBallPlayerClient({ baseUrl: "https://api.test", fetch: vi.fn() });
    await expect(client.getProfile(" ")).rejects.toBeInstanceOf(RosikBallHttpError);
    await expect(client.search(" ")).rejects.toBeInstanceOf(RosikBallHttpError);

    const invalid = new RosikBallPlayerClient({
      baseUrl: "https://api.test",
      fetch: async () => jsonResponse({ ok: true, profile: { nick: "Ana" } }),
    });
    await expect(invalid.getProfile("Ana")).rejects.toMatchObject({
      name: "RosikBallHttpError",
      message: expect.stringContaining("invalid profile"),
    });
  });
});
