import { afterEach, expect, it, vi } from "vitest";
import { request } from "./httpClient";

const endpoint = "https://example.test/api/cards";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("parses a successful JSON response", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ cards: [] })));
  await expect(request(endpoint)).resolves.toEqual({ cards: [] });
});

it.each([
  ['{\n  "message": "Invalid card"\n}', "application/json", 400, '{"message":"Invalid card"}'],
  ["Unavailable", "text/plain", 503, "Unavailable"],
])("includes the HTTP error details from a %s response", async (body, contentType, status, detail) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(body, {
    status,
    headers: { "content-type": contentType },
  })));
  await expect(request(endpoint)).rejects.toThrow(`HTTP ${status}: ${detail}`);
});

it("aborts a fetch that exceeds the timeout", async () => {
  vi.useFakeTimers();
  const fetchMock = vi.fn((_url: string, { signal }: { signal: AbortSignal }) => new Promise<Response>((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  }));
  vi.stubGlobal("fetch", fetchMock);
  const assertion = expect(request(endpoint, {}, 50)).rejects.toMatchObject({ name: "AbortError" });
  await vi.advanceTimersByTimeAsync(50);
  await assertion;
});
