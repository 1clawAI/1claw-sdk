import { afterEach, describe, expect, it, vi } from "vitest";
import { HttpClient } from "../core/http";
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

