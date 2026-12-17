import { OFFLINE } from "./identity-route";

export type FetchCall = {
  url: string;
  headers: Record<string, string>;
  body: { query: string; variables: unknown };
};

/**
 * A `node:fetch` stand-in for one route: each call takes the next scripted
 * answer, a `Response` or OFFLINE for a dropped connection, and is recorded
 * with the request it carried.
 */
export function scriptedFetch(
  ...answers: Array<Response | typeof OFFLINE>
): { calls: FetchCall[]; fetch: typeof fetch } {
  const calls: FetchCall[] = [];
  let next = 0;
  const fetcher: typeof fetch = async (input, init) => {
    const headers = (init?.headers ?? {}) as Record<string, string>;
    calls.push({
      url: String(input),
      headers: { ...headers },
      body: JSON.parse(String(init?.body)) as FetchCall["body"],
    });
    const answer = answers[next];
    next += 1;
    if (answer === undefined) throw new Error("No scripted answer left");
    if (answer === OFFLINE) throw new TypeError("fetch failed");
    return answer;
  };
  return { calls, fetch: fetcher };
}
