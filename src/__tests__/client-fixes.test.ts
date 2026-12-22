import { afterEach, describe, expect, it, vi } from "vitest";
import { HttpClient } from "../core/http";
import { AuthResource } from "../resources/auth";
import { errorFromResponse, RateLimitError } from "../core/errors";
import { ApprovalsResource } from "../resources/approvals";
import { DiscoveryResource } from "../resources/discovery";

const BASE = "https://api.test";

const json = (status: number, body: unknown, headers?: Record<string, string>) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });

const stubFetch = (handler: (url: URL, init: RequestInit) => Response) => {
    const fetcher = vi.fn(async (url: string, init: RequestInit) => handler(new URL(url), init));
    vi.stubGlobal("fetch", fetcher);
    return fetcher;
};

const urls = (fetcher: ReturnType<typeof stubFetch>) => fetcher.mock.calls.map(([url]) => new URL(url));

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe("approvals", () => {
    it("lists rejected approvals with paging", async () => {
        const fetcher = stubFetch(() => json(200, { approvals: [] }));
        await new ApprovalsResource(new HttpClient({ baseUrl: BASE })).list("rejected", { limit: 10, offset: 20 });
        expect(Object.fromEntries(urls(fetcher)[0].searchParams)).toEqual({ status: "rejected", limit: "10", offset: "20" });
    });

    it("subscribe reads past the first page", async () => {
        const all = Array.from({ length: 120 }, (_, i) => ({ id: String(i) }));
        stubFetch((url) => {
            const offset = Number(url.searchParams.get("offset") ?? 0);
            return json(200, { approvals: all.slice(offset, offset + Number(url.searchParams.get("limit") ?? 50)) });
        });
        const approvals = new ApprovalsResource(new HttpClient({ baseUrl: BASE }));
        const seen = await new Promise<unknown[]>((resolve) => {
            const stop = approvals.subscribe((list) => {
                stop();
                resolve(list);
            });
        });
        expect(seen).toEqual(all);
    });
});

describe("discovery.directory", () => {
    it("sends the page size as per_page", async () => {
        const fetcher = stubFetch(() => json(200, { agents: [] }));
        await new DiscoveryResource(new HttpClient({ baseUrl: BASE })).directory({ page: 2, page_size: 5 });
        expect(Object.fromEntries(urls(fetcher)[0].searchParams)).toEqual({ page: "2", per_page: "5" });
    });
});

describe("a client with a user API key", () => {
    const jwt = (exp: number) => `x.${btoa(JSON.stringify({ exp }))}.x`;

    it("exchanges the key again once the token expires", async () => {
        vi.useFakeTimers();
        let exchanges = 0;
        const fetcher = stubFetch((url) =>
            url.pathname === "/v1/auth/api-key-token"
                ? json(200, { access_token: jwt(Date.now() / 1000 + 900), expires_in: 900, n: ++exchanges })
                : json(200, {}),
        );
        const http = new HttpClient({ baseUrl: BASE });
        http.authenticateWithApiKey("1ck_test");
        await http.request("GET", "/v1/vaults");
        await http.request("GET", "/v1/vaults");
        expect(exchanges).toBe(1);

        vi.advanceTimersByTime(900_000);
        await http.request("GET", "/v1/vaults");
        expect(exchanges).toBe(2);
        expect(urls(fetcher).at(-1)?.pathname).toBe("/v1/vaults");
    });

    it("reports why the exchange failed", async () => {
        const fetcher = stubFetch(() => json(401, { detail: "key revoked" }));
        const http = new HttpClient({ baseUrl: BASE });
        http.authenticateWithApiKey("1ck_test");
        await expect(http.request("GET", "/v1/vaults")).rejects.toThrow(/key revoked/);
        expect(urls(fetcher).map((u) => u.pathname)).not.toContain("/v1/vaults");
    });

    it("stays logged out after logout", async () => {
        const fetcher = stubFetch((url) =>
            url.pathname === "/v1/auth/api-key-token"
                ? json(200, { access_token: "jwt", expires_in: 900 })
                : json(200, {}),
        );
        const http = new HttpClient({ baseUrl: BASE });
        http.authenticateWithApiKey("1ck_test");
        await new AuthResource(http).logout();
        await http.request("GET", "/v1/vaults");

        const init = fetcher.mock.calls.at(-1)?.[1];
        expect((init?.headers as Record<string, string>).Authorization).toBeUndefined();
        expect(urls(fetcher).filter((u) => u.pathname === "/v1/auth/api-key-token")).toHaveLength(1);
    });

    it("does not take over from a token set later", async () => {
        const fetcher = stubFetch((url) =>
            url.pathname === "/v1/auth/api-key-token"
                ? json(200, { access_token: "jwt", expires_in: 900 })
                : json(200, {}),
        );
        const http = new HttpClient({ baseUrl: BASE });
        http.authenticateWithApiKey("1ck_test");
        await http.request("GET", "/v1/vaults");
        // Not a JWT, so it has no expiry and counts as stale.
        http.setToken("other");
        await http.request("GET", "/v1/vaults");

        const init = fetcher.mock.calls.at(-1)?.[1];
        expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer other");
        expect(urls(fetcher).filter((u) => u.pathname === "/v1/auth/api-key-token")).toHaveLength(1);
    });
});

describe("a 402 that auto-pay cannot settle", () => {
    it.each([
        ["offers nothing to pay with", { detail: "Quota exhausted", accepts: [] }],
        ["has a price that is not a number", { detail: "Quota exhausted", accepts: [{ price: "n/a" }] }],
    ])("keeps the server's message when it %s", async (_, body) => {
        stubFetch(() => json(402, body));
        const http = new HttpClient({ baseUrl: BASE, x402Signer: { signPayment: async () => "sig" } as never });
        const res = await http.request("GET", "/v1/vaults");
        expect(res.error?.message).toContain("Quota exhausted");
    });
});

describe("Retry-After", () => {
    const retryAfterMs = async (value: string) =>
        ((await errorFromResponse(json(429, {}, { "Retry-After": value }))) as RateLimitError).retryAfterMs;

    it("accepts an HTTP date", async () => {
        vi.useFakeTimers({ now: Date.parse("2026-01-01T00:00:00Z") });
        expect(await retryAfterMs("Thu, 01 Jan 2026 00:00:30 GMT")).toBe(30_000);
        expect(await retryAfterMs("Wed, 31 Dec 2025 23:59:00 GMT")).toBe(0);
    });

    it("is left out when unreadable", async () => {
        expect(await retryAfterMs("soon")).toBeUndefined();
        expect(await retryAfterMs("7")).toBe(7_000);
    });
});
