import { RosikBallHttpError } from "../../domain/errors/SdkError.js";

export const DEFAULT_HTTP_TIMEOUT_MS = 10_000;
export const DEFAULT_API_BASE_URL = "https://rosikball.com";

export interface HttpResponseLike {
  ok: boolean;
  status: number;
  text(): Promise<string>;
}

export interface HttpFetchInit {
  method: "GET";
  headers: Record<string, string>;
  signal: AbortSignal;
}

export type HttpFetch = (url: string, init: HttpFetchInit) => Promise<HttpResponseLike>;

export interface HttpClientOptions {
  /** API origin. Defaults to the official RosikBall site. */
  baseUrl?: string;
  /** Per-request timeout in milliseconds. Defaults to 10 seconds. */
  timeoutMs?: number;
  /** Injection point for tests or custom runtimes. */
  fetch?: HttpFetch;
}

export interface HttpRequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

export type QueryParams = Record<string, string | number | undefined>;

export function invalidRequest(message: string): RosikBallHttpError {
  return new RosikBallHttpError(message, { url: "" });
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function buildUrl(baseUrl: string, path: string, query: QueryParams | undefined): string {
  const origin = baseUrl.replace(/\/+$/, "");
  const url = new URL(`${origin}${path.startsWith("/") ? path : `/${path}`}`);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function readErrorBody(body: unknown): { code: string | null; message: string | null } {
  if (!isRecord(body)) return { code: null, message: null };
  return {
    code: typeof body.code === "string" ? body.code : null,
    message: typeof body.error === "string" ? body.error : null,
  };
}

export async function requestJson(
  config: HttpClientOptions,
  path: string,
  query: QueryParams | undefined,
  options: HttpRequestOptions,
): Promise<Record<string, unknown>> {
  const url = buildUrl(config.baseUrl ?? DEFAULT_API_BASE_URL, path, query);
  const timeoutMs = options.timeoutMs ?? config.timeoutMs ?? DEFAULT_HTTP_TIMEOUT_MS;
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw invalidRequest("timeoutMs must be a positive finite number.");
  }

  const fetchImpl: HttpFetch =
    config.fetch ??
    ((input, init) => {
      if (typeof globalThis.fetch !== "function") {
        throw new RosikBallHttpError(
          "This runtime does not provide fetch. Inject one through the client options.",
          { url: input },
        );
      }
      return globalThis.fetch(input, init);
    });

  if (options.signal?.aborted) {
    throw new RosikBallHttpError("The RosikBall API request was aborted.", { url });
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  timer.unref?.();

  const externalSignal = options.signal;
  const onAbort = (): void => controller.abort();
  if (externalSignal) {
    externalSignal.addEventListener("abort", onAbort, { once: true });
  }

  try {
    const response = await fetchImpl(url, {
      method: "GET",
      headers: { accept: "application/json" },
      signal: controller.signal,
    });
    const text = await response.text();
    let body: unknown;
    try {
      body = text.length > 0 ? (JSON.parse(text) as unknown) : null;
    } catch (error) {
      throw new RosikBallHttpError("The RosikBall API returned invalid JSON.", {
        url,
        status: response.status,
        cause: error,
      });
    }

    const apiError = readErrorBody(body);
    if (!response.ok || !isRecord(body) || body.ok !== true) {
      const message =
        apiError.message ??
        `The RosikBall API request failed with status ${response.status}.`;
      throw new RosikBallHttpError(message, {
        url,
        status: response.status,
        apiCode: apiError.code,
      });
    }
    return body;
  } catch (error) {
    if (error instanceof RosikBallHttpError) throw error;
    if (controller.signal.aborted) {
      throw new RosikBallHttpError(
        timedOut
          ? `The RosikBall API request timed out after ${timeoutMs} ms.`
          : "The RosikBall API request was aborted.",
        { url, cause: error },
      );
    }
    throw new RosikBallHttpError("The RosikBall API request failed.", {
      url,
      cause: error,
    });
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onAbort);
  }
}
