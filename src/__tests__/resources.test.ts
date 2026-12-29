import { describe, it, expect, vi, afterEach } from "vitest";
import { HttpClient } from "../core/http";
import { VaultResource } from "../resources/vault";
import { SecretsResource, encodeSecretPath } from "../resources/secrets";
import { AccessResource } from "../resources/access";
import { AgentsResource } from "../resources/agents";
import { ChainsResource } from "../resources/chains";
import { SharingResource } from "../resources/sharing";
import { ApprovalsResource } from "../resources/approvals";
import { BillingResource } from "../resources/billing";
import { AuditResource } from "../resources/audit";
import { OrgResource } from "../resources/org";
import { SpendResource } from "../resources/spend";
import { AuthResource } from "../resources/auth";
import { ApiKeysResource } from "../resources/api-keys";
import { TreasuryResource } from "../resources/treasury";
import { ChannelsResource } from "../resources/channels";
import { TreasuryWalletsResource } from "../resources/treasury-wallets";
import { WebhooksResource } from "../resources/webhooks";
import { PlatformResource } from "../resources/platform";

const BASE = "https://api.test";
const originalFetch = globalThis.fetch;

function mockFetch(status: number, body: unknown) {
    return vi.fn().mockResolvedValue({
        ok: status >= 200 && status < 300,
        status,
        headers: new Headers(),
        json: () => Promise.resolve(body),
    } as unknown as Response);
}

function makeHttp(token = "test-jwt") {
    return new HttpClient({ baseUrl: BASE, token });
}

function lastCall() {
    const f = globalThis.fetch as ReturnType<typeof vi.fn>;
    return { url: f.mock.calls[0][0] as string, init: f.mock.calls[0][1] as RequestInit };
}

afterEach(() => {
    globalThis.fetch = originalFetch;
});

// ---------------------------------------------------------------------------
// VaultResource
// ---------------------------------------------------------------------------
describe("VaultResource", () => {
    it("create sends POST /v1/vaults with name and description", async () => {
        globalThis.fetch = mockFetch(201, { id: "v-1", name: "prod" });
        const res = await new VaultResource(makeHttp()).create({ name: "prod", description: "test" });
        const { url, init } = lastCall();
        expect(url).toBe(`${BASE}/v1/vaults`);
        expect(init.method).toBe("POST");
        expect(JSON.parse(init.body as string)).toEqual({ name: "prod", description: "test" });
        expect(res.data?.id).toBe("v-1");
    });

    it("create defaults description to empty string", async () => {
        globalThis.fetch = mockFetch(201, { id: "v-1" });
        await new VaultResource(makeHttp()).create({ name: "prod" });
        expect(JSON.parse(lastCall().init.body as string).description).toBe("");
    });

    it("get sends GET /v1/vaults/{id}", async () => {
        globalThis.fetch = mockFetch(200, { id: "v-1" });
        await new VaultResource(makeHttp()).get("v-1");
        expect(lastCall().url).toBe(`${BASE}/v1/vaults/v-1`);
        expect(lastCall().init.method).toBe("GET");
    });

    it("list sends GET /v1/vaults", async () => {
        globalThis.fetch = mockFetch(200, { vaults: [] });
        const res = await new VaultResource(makeHttp()).list();
        expect(lastCall().url).toBe(`${BASE}/v1/vaults`);
        expect(res.data?.vaults).toEqual([]);
    });

    it("delete sends DELETE /v1/vaults/{id}", async () => {
        globalThis.fetch = mockFetch(204, null);
        const res = await new VaultResource(makeHttp()).delete("v-1");
        expect(lastCall().init.method).toBe("DELETE");
        expect(res.meta?.status).toBe(204);
    });
});

// ---------------------------------------------------------------------------
// SecretsResource
// ---------------------------------------------------------------------------
describe("SecretsResource", () => {
    it("set sends PUT with value and type", async () => {
        globalThis.fetch = mockFetch(201, { id: "s-1", path: "db/pass", version: 1 });
        await new SecretsResource(makeHttp()).set("v-1", "db/pass", "secret123", { type: "password" });
        const { url, init } = lastCall();
        expect(url).toBe(`${BASE}/v1/vaults/v-1/secrets/db/pass`);
        expect(init.method).toBe("PUT");
        const body = JSON.parse(init.body as string);
        expect(body.value).toBe("secret123");
        expect(body.type).toBe("password");
    });

    it("set defaults type to 'generic'", async () => {
        globalThis.fetch = mockFetch(201, {});
        await new SecretsResource(makeHttp()).set("v-1", "key", "val");
        expect(JSON.parse(lastCall().init.body as string).type).toBe("generic");
    });

    it("set passes optional fields", async () => {
        globalThis.fetch = mockFetch(201, {});
        await new SecretsResource(makeHttp()).set("v-1", "key", "val", {
            max_access_count: 5,
            expires_at: "2025-12-31T00:00:00Z",
            metadata: { env: "prod" },
        });
        const body = JSON.parse(lastCall().init.body as string);
        expect(body.max_access_count).toBe(5);
        expect(body.expires_at).toBe("2025-12-31T00:00:00Z");
        expect(body.metadata).toEqual({ env: "prod" });
    });

    it("get sends GET with correct path", async () => {
        globalThis.fetch = mockFetch(200, { value: "s3cr3t" });
        const res = await new SecretsResource(makeHttp()).get("v-1", "db/pass");
        expect(lastCall().url).toBe(`${BASE}/v1/vaults/v-1/secrets/db/pass`);
        expect(res.data?.value).toBe("s3cr3t");
    });

    it("delete sends DELETE", async () => {
        globalThis.fetch = mockFetch(204, null);
        await new SecretsResource(makeHttp()).delete("v-1", "db/pass");
        expect(lastCall().init.method).toBe("DELETE");
    });

    it("list sends GET with optional prefix query", async () => {
        globalThis.fetch = mockFetch(200, { secrets: [] });
        await new SecretsResource(makeHttp()).list("v-1", "db");
        const url = new URL(lastCall().url);
        expect(url.pathname).toBe("/v1/vaults/v-1/secrets");
        expect(url.searchParams.get("prefix")).toBe("db");
    });

    it("list omits prefix when not provided", async () => {
        globalThis.fetch = mockFetch(200, { secrets: [] });
        await new SecretsResource(makeHttp()).list("v-1");
        const url = new URL(lastCall().url);
        expect(url.searchParams.has("prefix")).toBe(false);
    });

    it("encodes ?, # and % in a secret path and keeps the slashes", async () => {
        const secrets = new SecretsResource(makeHttp());
        for (const [key, encoded] of [
            ["api?x=1", "api%3Fx%3D1"],
            ["a#b", "a%23b"],
            ["50%off", "50%25off"],
            ["db/my pass", "db/my%20pass"],
        ]) {
            globalThis.fetch = mockFetch(200, { value: "v" });
            await secrets.get("v-1", key);
            expect(lastCall().url).toBe(`${BASE}/v1/vaults/v-1/secrets/${encoded}`);
        }
        globalThis.fetch = mockFetch(201, {});
        await secrets.set("v-1", "a#b", "val");
        expect(lastCall().url).toBe(`${BASE}/v1/vaults/v-1/secrets/a%23b`);
    });

    it.each([
        ["restore", (s: SecretsResource) => s.restore("v-1", "db/a b#c"), "POST", "secret-restore/db/a%20b%23c"],
        ["rotateGenerate", (s: SecretsResource) => s.rotateGenerate("v-1", "db/a b#c"), "POST", "secret-rotate/db/a%20b%23c"],
        ["listVersions", (s: SecretsResource) => s.listVersions("v-1", "db/a b#c"), "GET", "secret-versions/db/a%20b%23c"],
        ["getVersion", (s: SecretsResource) => s.getVersion("v-1", "db/a b#c", 2), "GET", "secret-version/db/a%20b%23c/2"],
        ["disableVersion", (s: SecretsResource) => s.disableVersion("v-1", "db/a b#c", 2), "POST", "secret-version-disable/db/a%20b%23c/2"],
    ] as const)("%s encodes the secret path", async (_name, call, method, path) => {
        globalThis.fetch = mockFetch(200, {});
        await call(new SecretsResource(makeHttp()));
        expect(lastCall().url).toBe(`${BASE}/v1/vaults/v-1/${path}`);
        expect(lastCall().init.method).toBe(method);
    });

    it("rejects . and .. segments instead of requesting another vault's path", async () => {
        globalThis.fetch = mockFetch(200, {});
        const secrets = new SecretsResource(makeHttp());
        await expect(secrets.get("v-1", "../../other-vault/secrets/x")).rejects.toThrow(/segments are not allowed/);
        await expect(secrets.delete("v-1", "a/./b")).rejects.toThrow(/segments are not allowed/);
        expect(globalThis.fetch).not.toHaveBeenCalled();
    });

    it("rotate delegates to set", async () => {
        globalThis.fetch = mockFetch(201, { version: 2 });
        await new SecretsResource(makeHttp()).rotate("v-1", "key", "new-val");
        expect(lastCall().init.method).toBe("PUT");
        expect(JSON.parse(lastCall().init.body as string).value).toBe("new-val");
    });
});

describe("encodeSecretPath", () => {
    it.each([
        ["key", "key"],
        ["db/pass", "db/pass"],
        ["prod/db/primary-1.url", "prod/db/primary-1.url"],
        ["a b/c?d/e#f/50%", "a%20b/c%3Fd/e%23f/50%25"],
        ["..a/b..", "..a/b.."],
    ])("%s -> %s", (key, encoded) => {
        expect(encodeSecretPath(key)).toBe(encoded);
    });

    it.each(["..", ".", "../x", "a/../b", "a/./b", "a/.."])("rejects %s", (key) => {
        expect(() => encodeSecretPath(key)).toThrow(/segments are not allowed/);
    });
});

// ---------------------------------------------------------------------------
// AccessResource
// ---------------------------------------------------------------------------
describe("AccessResource", () => {
    it("grantHuman sends POST with principal_type user", async () => {
        globalThis.fetch = mockFetch(201, { id: "p-1" });
        await new AccessResource(makeHttp()).grantHuman("v-1", "u-1", ["read"]);
        const body = JSON.parse(lastCall().init.body as string);
        expect(body.principal_type).toBe("user");
        expect(body.principal_id).toBe("u-1");
        expect(body.permissions).toEqual(["read"]);
        expect(body.secret_path_pattern).toBe("**");
        expect(lastCall().url).toBe(`${BASE}/v1/vaults/v-1/policies`);
    });

    it("grantAgent sends POST with principal_type agent", async () => {
        globalThis.fetch = mockFetch(201, { id: "p-1" });
        await new AccessResource(makeHttp()).grantAgent("v-1", "a-1", ["read", "write"], {
            secretPathPattern: "keys/*",
            expires_at: "2025-12-31T00:00:00Z",
        });
        const body = JSON.parse(lastCall().init.body as string);
        expect(body.principal_type).toBe("agent");
        expect(body.secret_path_pattern).toBe("keys/*");
        expect(body.expires_at).toBe("2025-12-31T00:00:00Z");
    });

    it("update sends PUT", async () => {
        globalThis.fetch = mockFetch(200, {});
        await new AccessResource(makeHttp()).update("v-1", "p-1", { permissions: ["read"] });
        expect(lastCall().init.method).toBe("PUT");
        expect(lastCall().url).toBe(`${BASE}/v1/vaults/v-1/policies/p-1`);
    });

    it("revoke sends DELETE", async () => {
        globalThis.fetch = mockFetch(204, null);
        await new AccessResource(makeHttp()).revoke("v-1", "p-1");
        expect(lastCall().init.method).toBe("DELETE");
    });

    it("listGrants sends GET", async () => {
        globalThis.fetch = mockFetch(200, { policies: [] });
        await new AccessResource(makeHttp()).listGrants("v-1");
        expect(lastCall().url).toBe(`${BASE}/v1/vaults/v-1/policies`);
    });
});

// ---------------------------------------------------------------------------
// AgentsResource
// ---------------------------------------------------------------------------
describe("AgentsResource", () => {
    it("create sends POST /v1/agents", async () => {
        globalThis.fetch = mockFetch(201, { agent: { id: "a-1" }, api_key: "ocv_xxx" });
        const res = await new AgentsResource(makeHttp()).create({
            name: "bot",
            intents_api_enabled: true,
            tx_max_value: "0.5",
        });
        const body = JSON.parse(lastCall().init.body as string);
        expect(body.name).toBe("bot");
        expect(body.intents_api_enabled).toBe(true);
        expect(body.tx_max_value).toBe("0.5");
        expect(res.data?.api_key).toBe("ocv_xxx");
    });

    it("get sends GET /v1/agents/{id}", async () => {
        globalThis.fetch = mockFetch(200, { id: "a-1" });
        await new AgentsResource(makeHttp()).get("a-1");
        expect(lastCall().url).toBe(`${BASE}/v1/agents/a-1`);
    });

    it("list sends GET /v1/agents", async () => {
        globalThis.fetch = mockFetch(200, { agents: [] });
        await new AgentsResource(makeHttp()).list();
        expect(lastCall().url).toBe(`${BASE}/v1/agents`);
    });

    it("update sends PATCH", async () => {
        globalThis.fetch = mockFetch(200, {});
        await new AgentsResource(makeHttp()).update("a-1", { is_active: false });
        expect(lastCall().init.method).toBe("PATCH");
        expect(JSON.parse(lastCall().init.body as string).is_active).toBe(false);
    });

    it("delete sends DELETE", async () => {
        globalThis.fetch = mockFetch(204, null);
        await new AgentsResource(makeHttp()).delete("a-1");
        expect(lastCall().init.method).toBe("DELETE");
    });

    it("rotateKey sends POST to /rotate-key", async () => {
        globalThis.fetch = mockFetch(200, { api_key: "ocv_new" });
        const res = await new AgentsResource(makeHttp()).rotateKey("a-1");
        expect(lastCall().url).toBe(`${BASE}/v1/agents/a-1/rotate-key`);
        expect(res.data?.api_key).toBe("ocv_new");
    });

    it("submitTransaction sends POST to /transactions", async () => {
        globalThis.fetch = mockFetch(201, { id: "tx-1", status: "signed" });
        await new AgentsResource(makeHttp()).submitTransaction("a-1", {
            to: "0xdead",
            value: "0.01",
            chain: "sepolia",
            simulate_first: true,
        });
        expect(lastCall().url).toBe(`${BASE}/v1/agents/a-1/transactions`);
        const body = JSON.parse(lastCall().init.body as string);
        expect(body.to).toBe("0xdead");
        expect(body.simulate_first).toBe(true);
    });

    it("getTransaction sends GET to /transactions/{txId}", async () => {
        globalThis.fetch = mockFetch(200, { id: "tx-1" });
        await new AgentsResource(makeHttp()).getTransaction("a-1", "tx-1");
        expect(lastCall().url).toBe(`${BASE}/v1/agents/a-1/transactions/tx-1`);
    });

    it("listTransactions sends GET to /transactions", async () => {
        globalThis.fetch = mockFetch(200, { transactions: [] });
        await new AgentsResource(makeHttp()).listTransactions("a-1");
        expect(lastCall().url).toBe(`${BASE}/v1/agents/a-1/transactions`);
    });

    it("listTransactions with includeSignedTx appends query param", async () => {
        globalThis.fetch = mockFetch(200, { transactions: [] });
        await new AgentsResource(makeHttp()).listTransactions("a-1", {
            includeSignedTx: true,
        });
        expect(lastCall().url).toBe(
            `${BASE}/v1/agents/a-1/transactions?include_signed_tx=true`,
        );
    });

    it("getTransaction with includeSignedTx appends query param", async () => {
        globalThis.fetch = mockFetch(200, { id: "tx-1", status: "signed" });
        await new AgentsResource(makeHttp()).getTransaction("a-1", "tx-1", {
            includeSignedTx: true,
        });
        expect(lastCall().url).toBe(
            `${BASE}/v1/agents/a-1/transactions/tx-1?include_signed_tx=true`,
        );
    });

    it("simulateTransaction sends POST to /transactions/simulate", async () => {
        globalThis.fetch = mockFetch(200, { simulation_id: "sim-1", status: "success" });
        await new AgentsResource(makeHttp()).simulateTransaction("a-1", {
            to: "0xdead",
            value: "0.01",
            chain: "sepolia",
        });
        expect(lastCall().url).toBe(`${BASE}/v1/agents/a-1/transactions/simulate`);
    });

    it("simulateBundle sends POST to /transactions/simulate-bundle", async () => {
        globalThis.fetch = mockFetch(200, { simulations: [] });
        await new AgentsResource(makeHttp()).simulateBundle("a-1", {
            transactions: [{ to: "0xdead", value: "0.01", chain: "sepolia" }],
        });
        expect(lastCall().url).toBe(`${BASE}/v1/agents/a-1/transactions/simulate-bundle`);
    });
});

// ---------------------------------------------------------------------------
// ChainsResource
// ---------------------------------------------------------------------------
describe("ChainsResource", () => {
    it("list sends GET /v1/chains", async () => {
        globalThis.fetch = mockFetch(200, { chains: [] });
        await new ChainsResource(makeHttp()).list();
        expect(lastCall().url).toBe(`${BASE}/v1/chains`);
    });

    it("get sends GET /v1/chains/{identifier}", async () => {
        globalThis.fetch = mockFetch(200, { name: "ethereum", chain_id: 1 });
        await new ChainsResource(makeHttp()).get("ethereum");
        expect(lastCall().url).toBe(`${BASE}/v1/chains/ethereum`);
    });

    it("adminList sends GET /v1/admin/chains", async () => {
        globalThis.fetch = mockFetch(200, { chains: [] });
        await new ChainsResource(makeHttp()).adminList();
        expect(lastCall().url).toBe(`${BASE}/v1/admin/chains`);
    });

    it("create sends POST /v1/admin/chains", async () => {
        globalThis.fetch = mockFetch(201, {});
        await new ChainsResource(makeHttp()).create({
            name: "optimism",
            display_name: "Optimism",
            chain_id: 10,
        });
        expect(lastCall().init.method).toBe("POST");
        expect(lastCall().url).toBe(`${BASE}/v1/admin/chains`);
    });

    it("update sends PUT /v1/admin/chains/{id}", async () => {
        globalThis.fetch = mockFetch(200, {});
        await new ChainsResource(makeHttp()).update("c-1", { rpc_url: "https://rpc.test" });
        expect(lastCall().init.method).toBe("PUT");
    });

    it("delete sends DELETE /v1/admin/chains/{id}", async () => {
        globalThis.fetch = mockFetch(204, null);
        await new ChainsResource(makeHttp()).delete("c-1");
        expect(lastCall().init.method).toBe("DELETE");
    });
});

// ---------------------------------------------------------------------------
// SharingResource
// ---------------------------------------------------------------------------
describe("SharingResource", () => {
    it("create sends POST /v1/secrets/{id}/share", async () => {
        globalThis.fetch = mockFetch(201, { id: "sh-1", share_url: "https://..." });
        await new SharingResource(makeHttp()).create("s-1", {
            recipient_type: "user",
            recipient_id: "u-1",
            expires_at: "2025-12-31T00:00:00Z",
        });
        expect(lastCall().url).toBe(`${BASE}/v1/secrets/s-1/share`);
        expect(lastCall().init.method).toBe("POST");
    });

    it("access sends GET /v1/share/{shareId}", async () => {
        globalThis.fetch = mockFetch(200, { value: "shared-secret" });
        await new SharingResource(makeHttp()).access("sh-1");
        expect(lastCall().url).toBe(`${BASE}/v1/share/sh-1`);
    });

    it("listOutbound sends GET /v1/shares/outbound", async () => {
        globalThis.fetch = mockFetch(200, { shares: [] });
        await new SharingResource(makeHttp()).listOutbound();
        expect(lastCall().url).toBe(`${BASE}/v1/shares/outbound`);
    });

    it("listInbound sends GET /v1/shares/inbound", async () => {
        globalThis.fetch = mockFetch(200, { shares: [] });
        await new SharingResource(makeHttp()).listInbound();
        expect(lastCall().url).toBe(`${BASE}/v1/shares/inbound`);
    });

    it("accept sends POST /v1/shares/{id}/accept", async () => {
        globalThis.fetch = mockFetch(204, null);
        await new SharingResource(makeHttp()).accept("sh-1");
        expect(lastCall().url).toBe(`${BASE}/v1/shares/sh-1/accept`);
    });

    it("decline sends POST /v1/shares/{id}/decline", async () => {
        globalThis.fetch = mockFetch(204, null);
        await new SharingResource(makeHttp()).decline("sh-1");
        expect(lastCall().url).toBe(`${BASE}/v1/shares/sh-1/decline`);
    });

    it("revoke sends DELETE /v1/share/{id}", async () => {
        globalThis.fetch = mockFetch(204, null);
        await new SharingResource(makeHttp()).revoke("sh-1");
        expect(lastCall().url).toBe(`${BASE}/v1/share/sh-1`);
        expect(lastCall().init.method).toBe("DELETE");
    });
});

// ---------------------------------------------------------------------------
// ApprovalsResource
// ---------------------------------------------------------------------------
describe("ApprovalsResource", () => {
    it("request sends POST /v1/approvals", async () => {
        globalThis.fetch = mockFetch(201, { id: "apr-1", status: "pending" });
        await new ApprovalsResource(makeHttp()).request({
            vault_id: "v-1",
            secret_path: "keys/master",
        });
        expect(lastCall().init.method).toBe("POST");
    });

    it("list sends GET /v1/approvals with optional status", async () => {
        globalThis.fetch = mockFetch(200, { approvals: [] });
        await new ApprovalsResource(makeHttp()).list("pending");
        const url = new URL(lastCall().url);
        expect(url.searchParams.get("status")).toBe("pending");
    });

    // These previously asserted /approve and /deny, which the API has never
    // served — the test pinned the URL the SDK sent without ever checking the
    // endpoint existed, so it locked in a 404 instead of catching one. The only
    // decision route is /decide.
    it("approve decides via POST /v1/approvals/{id}/decide", async () => {
        globalThis.fetch = mockFetch(200, { status: "approved" });
        await new ApprovalsResource(makeHttp()).approve("apr-1");
        expect(lastCall().url).toBe(`${BASE}/v1/approvals/apr-1/decide`);
        expect(JSON.parse(lastCall().init.body as string)).toMatchObject({ decision: "approved" });
    });

    it("deny decides via POST /v1/approvals/{id}/decide and carries the reason", async () => {
        globalThis.fetch = mockFetch(200, { status: "denied" });
        await new ApprovalsResource(makeHttp()).deny("apr-1", "not authorized");
        expect(lastCall().url).toBe(`${BASE}/v1/approvals/apr-1/decide`);
        expect(JSON.parse(lastCall().init.body as string)).toMatchObject({
            decision: "rejected",
            reason: "not authorized",
        });
    });

    it("check sends GET /v1/approvals/{id}", async () => {
        globalThis.fetch = mockFetch(200, { id: "apr-1", status: "pending" });
        await new ApprovalsResource(makeHttp()).check("apr-1");
        expect(lastCall().url).toBe(`${BASE}/v1/approvals/apr-1`);
    });

    it("subscribe polls and calls back, returns unsubscribe function", async () => {
        vi.useFakeTimers();
        const callback = vi.fn();
        const approvals = [{ id: "a-1", status: "pending" }];
        globalThis.fetch = mockFetch(200, { approvals });

        const unsub = new ApprovalsResource(makeHttp()).subscribe(callback, { intervalMs: 100 });

        await vi.advanceTimersByTimeAsync(50);
        expect(callback).toHaveBeenCalledWith(approvals);

        unsub();
        vi.useRealTimers();
    });
});

// ---------------------------------------------------------------------------
// BillingResource
// ---------------------------------------------------------------------------
describe("BillingResource", () => {
    it("usage sends GET /v1/billing/usage", async () => {
        globalThis.fetch = mockFetch(200, { billing_tier: "free" });
        await new BillingResource(makeHttp()).usage();
        expect(lastCall().url).toBe(`${BASE}/v1/billing/usage`);
    });

    it("history sends GET /v1/billing/history with optional limit", async () => {
        globalThis.fetch = mockFetch(200, { events: [] });
        await new BillingResource(makeHttp()).history(25);
        const url = new URL(lastCall().url);
        expect(url.searchParams.get("limit")).toBe("25");
    });

    it("history omits limit when not provided", async () => {
        globalThis.fetch = mockFetch(200, { events: [] });
        await new BillingResource(makeHttp()).history();
        const url = new URL(lastCall().url);
        expect(url.searchParams.has("limit")).toBe(false);
    });
});

// ---------------------------------------------------------------------------
// AuditResource
// ---------------------------------------------------------------------------
describe("AuditResource", () => {
    it("query sends GET /v1/audit/events with filters as query params", async () => {
        globalThis.fetch = mockFetch(200, { events: [], count: 0 });
        await new AuditResource(makeHttp()).query({
            resource_id: "v-1",
            action: "secret.read",
            limit: 10,
            offset: 5,
        });
        const url = new URL(lastCall().url);
        expect(url.pathname).toBe("/v1/audit/events");
        expect(url.searchParams.get("resource_id")).toBe("v-1");
        expect(url.searchParams.get("action")).toBe("secret.read");
        expect(url.searchParams.get("limit")).toBe("10");
        expect(url.searchParams.get("offset")).toBe("5");
    });

    it("query with no filters sends bare request", async () => {
        globalThis.fetch = mockFetch(200, { events: [], count: 0 });
        await new AuditResource(makeHttp()).query();
        const url = new URL(lastCall().url);
        expect(url.search).toBe("");
    });
});

// ---------------------------------------------------------------------------
// SpendResource
// ---------------------------------------------------------------------------
describe("SpendResource", () => {
    it("ai sends GET /v1/spend/ai with the window and filters", async () => {
        globalThis.fetch = mockFetch(200, { totals: { cost_usd: 1 } });
        await new SpendResource(makeHttp()).ai({ from: "2026-09-01T00:00:00Z", interval: "week", provider: "anthropic" });
        expect(lastCall().url).toBe(`${BASE}/v1/spend/ai?from=2026-09-01T00%3A00%3A00Z&interval=week&provider=anthropic`);
    });

    it("setPrice sends PUT /v1/spend/ai/prices with snake_case fields", async () => {
        globalThis.fetch = mockFetch(200, { id: "p1" });
        await new SpendResource(makeHttp()).setPrice({ provider: "openai", modelPattern: "gpt-5%", inputUsdPerMtok: 1.25, outputUsdPerMtok: 10 });
        const call = lastCall();
        expect(call.url).toBe(`${BASE}/v1/spend/ai/prices`);
        expect(call.init?.method).toBe("PUT");
        expect(JSON.parse(String(call.init?.body))).toEqual({ provider: "openai", model_pattern: "gpt-5%", input_usd_per_mtok: 1.25, output_usd_per_mtok: 10 });
    });
});

// ---------------------------------------------------------------------------
// OrgResource
// ---------------------------------------------------------------------------
describe("OrgResource", () => {
    it("listMembers sends GET /v1/org/members", async () => {
        globalThis.fetch = mockFetch(200, { members: [] });
        await new OrgResource(makeHttp()).listMembers();
        expect(lastCall().url).toBe(`${BASE}/v1/org/members`);
    });

    it("getAgentKeysVault sends GET /v1/org/agent-keys-vault", async () => {
        globalThis.fetch = mockFetch(200, { vault_id: "vault-uuid" });
        await new OrgResource(makeHttp()).getAgentKeysVault();
        expect(lastCall().url).toBe(`${BASE}/v1/org/agent-keys-vault`);
    });

    it("updateMemberRole sends PATCH /v1/org/members/{userId}", async () => {
        globalThis.fetch = mockFetch(200, {});
        await new OrgResource(makeHttp()).updateMemberRole("u-1", "admin");
        expect(lastCall().init.method).toBe("PATCH");
        expect(lastCall().url).toBe(`${BASE}/v1/org/members/u-1`);
        expect(JSON.parse(lastCall().init.body as string)).toEqual({ role: "admin" });
    });

    it("removeMember sends DELETE /v1/org/members/{userId}", async () => {
        globalThis.fetch = mockFetch(204, null);
        await new OrgResource(makeHttp()).removeMember("u-1");
        expect(lastCall().init.method).toBe("DELETE");
    });
});

// ---------------------------------------------------------------------------
// AuthResource
// ---------------------------------------------------------------------------
describe("AuthResource", () => {
    it("login sends POST /v1/auth/token and stores JWT", async () => {
        globalThis.fetch = mockFetch(200, { access_token: "jwt-123", token_type: "bearer", expires_in: 3600 });
        const http = makeHttp("");
        const res = await new AuthResource(http).login({ email: "a@b.co", password: "p" });
        expect(lastCall().url).toBe(`${BASE}/v1/auth/token`);
        expect(http.getToken()).toBe("jwt-123");
        expect(res.data?.access_token).toBe("jwt-123");
    });

    it("mfaVerify sends POST /v1/auth/mfa/verify with token and code, and stores JWT", async () => {
        globalThis.fetch = mockFetch(200, { access_token: "jwt-mfa" });
        const http = makeHttp("");
        await new AuthResource(http).mfaVerify({ mfa_token: "mfa_1", code: "123456" });
        expect(lastCall().url).toBe(`${BASE}/v1/auth/mfa/verify`);
        expect(JSON.parse(String(lastCall().init.body))).toEqual({ mfa_token: "mfa_1", code: "123456" });
        expect(http.getToken()).toBe("jwt-mfa");
    });

    it("mfaPasskeyBegin and mfaPasskeyComplete use the passkey MFA routes", async () => {
        globalThis.fetch = mockFetch(200, { challenge: "c", rp_id: "1claw.co", timeout: 60000, user_verification: "required", allow_credentials: [] });
        const http = makeHttp("");
        await new AuthResource(http).mfaPasskeyBegin({ mfa_token: "mfa_1" });
        expect(lastCall().url).toBe(`${BASE}/v1/auth/mfa/passkey/begin`);
        globalThis.fetch = mockFetch(200, { access_token: "jwt-pk" });
        await new AuthResource(http).mfaPasskeyComplete({
            mfa_token: "mfa_1", credential_id: "id", authenticator_data: "ad", client_data_json: "cd", signature: "sig",
        });
        expect(lastCall().url).toBe(`${BASE}/v1/auth/mfa/passkey/complete`);
        expect(http.getToken()).toBe("jwt-pk");
    });

    it("signup sends POST /v1/auth/signup and stores JWT", async () => {
        globalThis.fetch = mockFetch(200, { access_token: "jwt-new" });
        const http = makeHttp("");
        await new AuthResource(http).signup({ email: "a@b.co", password: "p", display_name: "A" });
        expect(lastCall().url).toBe(`${BASE}/v1/auth/signup`);
        expect(http.getToken()).toBe("jwt-new");
    });

    it("agentToken sends POST /v1/auth/agent-token", async () => {
        globalThis.fetch = mockFetch(200, { access_token: "agent-jwt" });
        const http = makeHttp("");
        await new AuthResource(http).agentToken({ agent_id: "a-1", api_key: "ocv_x" });
        expect(lastCall().url).toBe(`${BASE}/v1/auth/agent-token`);
        expect(http.getToken()).toBe("agent-jwt");
    });

    it("apiKeyToken sends POST /v1/auth/api-key-token", async () => {
        globalThis.fetch = mockFetch(200, { access_token: "key-jwt" });
        const http = makeHttp("");
        await new AuthResource(http).apiKeyToken({ api_key: "ocv_x" });
        expect(lastCall().url).toBe(`${BASE}/v1/auth/api-key-token`);
        expect(http.getToken()).toBe("key-jwt");
    });

    it("verifyEmailOtp stores the token field the vault returns", async () => {
        globalThis.fetch = mockFetch(200, {
            token: "otp-jwt",
            user_id: "u-1",
            org_id: "o-1",
            is_new_user: false,
            email: "a@b.co",
            wallet_address: null,
        });
        const http = makeHttp("");
        const res = await new AuthResource(http).verifyEmailOtp({ email: "a@b.co", code: "123456" });
        expect(lastCall().url).toBe(`${BASE}/v1/auth/email-otp/verify`);
        expect(http.getToken()).toBe("otp-jwt");
        expect(res.data?.token).toBe("otp-jwt");
    });

    it("verifyEmailOtp leaves the token alone when MFA is required", async () => {
        globalThis.fetch = mockFetch(200, {
            token: "",
            user_id: "u-1",
            org_id: "o-1",
            is_new_user: false,
            email: "a@b.co",
            wallet_address: null,
            mfa_required: true,
            mfa_token: "mfa-1",
            mfa_method: "totp",
        });
        const http = makeHttp("prior");
        const res = await new AuthResource(http).verifyEmailOtp({ email: "a@b.co", code: "123456" });
        expect(http.getToken()).toBe("prior");
        expect(res.data?.mfa_token).toBe("mfa-1");
    });

    it("socialLogin stores the token field the vault returns", async () => {
        globalThis.fetch = mockFetch(201, {
            token: "social-jwt",
            user_id: "u-1",
            org_id: "o-1",
            is_new_user: true,
            email: "a@b.co",
            wallet_address: "0xabc",
        });
        const http = makeHttp("");
        const res = await new AuthResource(http).socialLogin({ provider: "google", id_token: "gid" });
        expect(lastCall().url).toBe(`${BASE}/v1/auth/social-login`);
        expect(http.getToken()).toBe("social-jwt");
        expect(res.data?.is_new_user).toBe(true);
    });

    it("google sends POST /v1/auth/google", async () => {
        globalThis.fetch = mockFetch(200, { access_token: "g-jwt" });
        const http = makeHttp("");
        await new AuthResource(http).google({ id_token: "google-id" });
        expect(lastCall().url).toBe(`${BASE}/v1/auth/google`);
    });

    it("changePassword sends POST /v1/auth/change-password", async () => {
        globalThis.fetch = mockFetch(204, null);
        await new AuthResource(makeHttp()).changePassword({
            current_password: "old",
            new_password: "new",
        });
        expect(lastCall().url).toBe(`${BASE}/v1/auth/change-password`);
    });

    it("logout sends DELETE /v1/auth/token and clears JWT", async () => {
        globalThis.fetch = mockFetch(204, null);
        const http = makeHttp("active-jwt");
        await new AuthResource(http).logout();
        expect(lastCall().init.method).toBe("DELETE");
        expect(http.getToken()).toBe("");
    });
});

// ---------------------------------------------------------------------------
// ApiKeysResource
// ---------------------------------------------------------------------------
describe("ApiKeysResource", () => {
    it("create sends POST /v1/auth/api-keys", async () => {
        globalThis.fetch = mockFetch(201, { key: { id: "k-1" }, api_key: "1ck_xxx" });
        const res = await new ApiKeysResource(makeHttp()).create({ name: "ci-key" });
        expect(lastCall().url).toBe(`${BASE}/v1/auth/api-keys`);
        expect(res.data?.api_key).toBe("1ck_xxx");
    });

    it("list sends GET /v1/auth/api-keys", async () => {
        globalThis.fetch = mockFetch(200, { keys: [] });
        await new ApiKeysResource(makeHttp()).list();
        expect(lastCall().url).toBe(`${BASE}/v1/auth/api-keys`);
    });

    it("revoke sends DELETE /v1/auth/api-keys/{keyId}", async () => {
        globalThis.fetch = mockFetch(204, null);
        await new ApiKeysResource(makeHttp()).revoke("k-1");
        expect(lastCall().init.method).toBe("DELETE");
        expect(lastCall().url).toBe(`${BASE}/v1/auth/api-keys/k-1`);
    });
});

// ---------------------------------------------------------------------------
// TreasuryResource
// ---------------------------------------------------------------------------
describe("TreasuryResource", () => {
    it("create sends POST /v1/treasury with safe_address", async () => {
        globalThis.fetch = mockFetch(201, { id: "t-1", name: "fund" });
        await new TreasuryResource(makeHttp()).create({
            name: "fund",
            safe_address: "0x1111111111111111111111111111111111111111",
            chain: "sepolia",
            chain_id: 11155111,
            threshold: 1,
        });
        expect(lastCall().url).toBe(`${BASE}/v1/treasury`);
        expect(JSON.parse(lastCall().init.body as string).safe_address).toMatch(/^0x/);
    });

    it("list sends GET /v1/treasury", async () => {
        globalThis.fetch = mockFetch(200, { treasuries: [] });
        await new TreasuryResource(makeHttp()).list();
        expect(lastCall().url).toBe(`${BASE}/v1/treasury`);
    });

    it("update sends PATCH /v1/treasury/{id}", async () => {
        globalThis.fetch = mockFetch(200, { id: "t-1" });
        await new TreasuryResource(makeHttp()).update("t-1", { name: "renamed" });
        expect(lastCall().init.method).toBe("PATCH");
        expect(lastCall().url).toBe(`${BASE}/v1/treasury/t-1`);
    });

    it("delete sends DELETE /v1/treasury/{id}", async () => {
        globalThis.fetch = mockFetch(204, null);
        await new TreasuryResource(makeHttp()).delete("t-1");
        expect(lastCall().init.method).toBe("DELETE");
    });

    it("listAccessRequests sends GET .../access-requests", async () => {
        globalThis.fetch = mockFetch(200, { requests: [] });
        await new TreasuryResource(makeHttp()).listAccessRequests("t-1");
        expect(lastCall().url).toBe(`${BASE}/v1/treasury/t-1/access-requests`);
    });
});

// ---------------------------------------------------------------------------
// ChannelsResource
//
// The admin grant and the sender allowlist are two different things, and the
// clear has to survive serialisation. `JSON.stringify` drops `undefined`
// properties, so a revoke expressed as `undefined` reaches the vault as an
// absent key — which means "leave the admin alone". That is the shape of the
// bug this command was reported for: a 200 that changed nothing.
// ---------------------------------------------------------------------------
describe("ChannelsResource", () => {
    it("update sends PATCH /v1/agents/{id}/channels/{id}", async () => {
        globalThis.fetch = mockFetch(200, { id: "c-1" });
        await new ChannelsResource(makeHttp()).update("a-1", "c-1", { channel_name: "support" });
        expect(lastCall().init.method).toBe("PATCH");
        expect(lastCall().url).toBe(`${BASE}/v1/agents/a-1/channels/c-1`);
    });

    it("a null owner_sender_id survives into the request body", async () => {
        globalThis.fetch = mockFetch(200, { id: "c-1" });
        await new ChannelsResource(makeHttp()).update("a-1", "c-1", { owner_sender_id: null });
        const body = JSON.parse(lastCall().init.body as string);
        expect("owner_sender_id" in body).toBe(true);
        expect(body.owner_sender_id).toBeNull();
    });

    it("omitting owner_sender_id leaves the key out entirely", async () => {
        globalThis.fetch = mockFetch(200, { id: "c-1" });
        await new ChannelsResource(makeHttp()).update("a-1", "c-1", { is_active: false });
        const body = JSON.parse(lastCall().init.body as string);
        expect("owner_sender_id" in body).toBe(false);
        expect(body.is_active).toBe(false);
    });

    it("create accepts a sender allowlist", async () => {
        // The vault has taken this at create time all along; the SDK type
        // omitted it, so the only route was a second round trip.
        globalThis.fetch = mockFetch(201, { id: "c-1" });
        await new ChannelsResource(makeHttp()).create("a-1", {
            channel_type: "telegram",
            config: { bot_token: "t" },
            sender_allowlist: ["111"],
            auto_respond_enabled: true,
        });
        const body = JSON.parse(lastCall().init.body as string);
        expect(body.sender_allowlist).toEqual(["111"]);
        expect(body.auto_respond_enabled).toBe(true);
    });
});

// ---------------------------------------------------------------------------
// TreasuryWalletsResource
// ---------------------------------------------------------------------------
describe("TreasuryWalletsResource", () => {
    it("sendFromWallet posts value_wei with the reauth header", async () => {
        globalThis.fetch = mockFetch(200, {
            tx_hash: "0xh",
            from: "0xf",
            to: "0xt",
            value_wei: "1000",
            chain: "base",
            status: "broadcast",
        });
        const res = await new TreasuryWalletsResource(makeHttp()).sendFromWallet(
            "base",
            { to: "0xt", value_wei: "1000" },
            "pw",
        );
        const { url, init } = lastCall();
        expect(url).toBe(`${BASE}/v1/treasury/wallets/base/send`);
        expect(JSON.parse(init.body as string)).toEqual({ to: "0xt", value_wei: "1000" });
        expect((init.headers as Record<string, string>)["X-Auth-Confirm"]).toBe("pw");
        expect(res.data?.value_wei).toBe("1000");
    });

    it("getEffectiveSpendPolicy returns the { policy } envelope", async () => {
        globalThis.fetch = mockFetch(200, { policy: null });
        const res = await new TreasuryWalletsResource(makeHttp()).getEffectiveSpendPolicy();
        expect(lastCall().url).toBe(`${BASE}/v1/treasury/wallets/spend-policy`);
        expect(res.data?.policy).toBeNull();
    });
});

// ---------------------------------------------------------------------------
// WebhooksResource
// ---------------------------------------------------------------------------
describe("WebhooksResource", () => {
    it("create sends POST /v1/webhooks", async () => {
        globalThis.fetch = mockFetch(201, {
            id: "wh-1",
            url: "https://example.com/hook",
            events: ["secret.accessed"],
            secret: "whsec_abc",
            created_at: "2026-01-01T00:00:00Z",
        });
        await new WebhooksResource(makeHttp()).create({
            url: "https://example.com/hook",
            events: ["secret.accessed"],
            description: "prod hook",
        });
        expect(lastCall().url).toBe(`${BASE}/v1/webhooks`);
        expect(lastCall().init.method).toBe("POST");
        expect(JSON.parse(lastCall().init.body as string)).toEqual({
            url: "https://example.com/hook",
            events: ["secret.accessed"],
            description: "prod hook",
        });
    });

    it("list sends GET /v1/webhooks", async () => {
        globalThis.fetch = mockFetch(200, { webhooks: [] });
        await new WebhooksResource(makeHttp()).list();
        expect(lastCall().url).toBe(`${BASE}/v1/webhooks`);
        expect(lastCall().init.method).toBe("GET");
    });

    it("get sends GET /v1/webhooks/{id}", async () => {
        globalThis.fetch = mockFetch(200, { id: "wh-1" });
        await new WebhooksResource(makeHttp()).get("wh-1");
        expect(lastCall().url).toBe(`${BASE}/v1/webhooks/wh-1`);
    });

    it("update sends PATCH /v1/webhooks/{id}", async () => {
        globalThis.fetch = mockFetch(200, { id: "wh-1", is_active: false });
        await new WebhooksResource(makeHttp()).update("wh-1", {
            is_active: false,
        });
        expect(lastCall().init.method).toBe("PATCH");
        expect(lastCall().url).toBe(`${BASE}/v1/webhooks/wh-1`);
        expect(JSON.parse(lastCall().init.body as string)).toEqual({
            is_active: false,
        });
    });

    it("delete sends DELETE /v1/webhooks/{id}", async () => {
        globalThis.fetch = mockFetch(204, null);
        await new WebhooksResource(makeHttp()).delete("wh-1");
        expect(lastCall().init.method).toBe("DELETE");
        expect(lastCall().url).toBe(`${BASE}/v1/webhooks/wh-1`);
    });
});

// ---------------------------------------------------------------------------
// PlatformResource: connection runtime lifecycle (plt_ auth)
// ---------------------------------------------------------------------------
describe("PlatformResource connection runtimes", () => {
    const rt = `${BASE}/v1/platform/connections/c-1/runtimes/r-1`;

    it("updateConnectionRuntime sends PATCH with the body", async () => {
        globalThis.fetch = mockFetch(200, { id: "r-1", keep_warm: true, persistent_volume: false });
        const res = await new PlatformResource(makeHttp()).updateConnectionRuntime("c-1", "r-1", {
            keep_warm: true,
        });
        const { url, init } = lastCall();
        expect(url).toBe(rt);
        expect(init.method).toBe("PATCH");
        expect(JSON.parse(init.body as string)).toEqual({ keep_warm: true });
        expect(res.data?.keep_warm).toBe(true);
    });

    it.each([
        ["startConnectionRuntime", "start"],
        ["stopConnectionRuntime", "stop"],
        ["restartConnectionRuntime", "restart"],
    ] as const)("%s sends POST .../%s", async (method, action) => {
        globalThis.fetch = mockFetch(action === "stop" ? 200 : 202, { id: "r-1", status: "creating" });
        const res = await new PlatformResource(makeHttp())[method]("c-1", "r-1");
        const { url, init } = lastCall();
        expect(url).toBe(`${rt}/${action}`);
        expect(init.method).toBe("POST");
        expect(res.error).toBeNull();
    });

    it("getConnectionRuntimeLogs sends GET .../logs with tail", async () => {
        globalThis.fetch = mockFetch(200, { entries: [{ message: "hi" }] });
        const res = await new PlatformResource(makeHttp()).getConnectionRuntimeLogs("c-1", "r-1", {
            tail: 50,
        });
        const { url, init } = lastCall();
        expect(url).toBe(`${rt}/logs?tail=50`);
        expect(init.method).toBe("GET");
        expect(res.data?.entries[0].message).toBe("hi");
    });

    it("deleteConnectionRuntime sends DELETE", async () => {
        globalThis.fetch = mockFetch(204, null);
        await new PlatformResource(makeHttp()).deleteConnectionRuntime("c-1", "r-1");
        const { url, init } = lastCall();
        expect(url).toBe(rt);
        expect(init.method).toBe("DELETE");
    });
});

describe("Sentinel feedback 12-15", () => {
    it("secrets.listDeleted GETs the vault's recent deletes", async () => {
        globalThis.fetch = mockFetch(200, { deletes: [], window_days: 7 });
        await new SecretsResource(makeHttp()).listDeleted("v1");
        expect(lastCall().url).toBe(`${BASE}/v1/vaults/v1/secret-deletes`);
        expect(lastCall().init.method).toBe("GET");
    });

    it("createJobGrant sends metadata_keys", async () => {
        globalThis.fetch = mockFetch(201, { grant_id: "g", token: "t", access_url: "u" });
        await new PlatformResource(makeHttp()).createJobGrant("c1", {
            paths: ["logins/1"], permissions: ["write"], public_key: "k", metadata_keys: ["job"],
        });
        expect(JSON.parse(String(lastCall().init.body)).metadata_keys).toEqual(["job"]);
    });
});

describe("Sentinel feedback 12-07", () => {
    it("secrets.list passes latest=true only when asked", async () => {
        globalThis.fetch = mockFetch(200, { secrets: [] });
        await new SecretsResource(makeHttp()).list("v1", "app/", { latest: true });
        expect(lastCall().url).toBe(`${BASE}/v1/vaults/v1/secrets?prefix=app%2F&latest=true`);
        globalThis.fetch = mockFetch(200, { secrets: [] });
        await new SecretsResource(makeHttp()).list("v1");
        expect(lastCall().url).toBe(`${BASE}/v1/vaults/v1/secrets`);
    });

    it("platform rotate-key and deactivate hit the connection agent routes with POST", async () => {
        globalThis.fetch = mockFetch(200, { agent_id: "a", api_key: "ocv_x", tokens_revoked: 2 });
        const p = new PlatformResource(makeHttp());
        await p.rotateConnectionAgentKey("c1", "a1");
        expect(lastCall().url).toBe(`${BASE}/v1/platform/connections/c1/agents/a1/rotate-key`);
        expect(lastCall().init.method).toBe("POST");
        globalThis.fetch = mockFetch(200, { agent_id: "a", is_active: false, changed: true });
        await p.deactivateConnectionAgent("c1", "a1");
        expect(lastCall().url).toBe(`${BASE}/v1/platform/connections/c1/agents/a1/deactivate`);
    });

    it("delegation requests: POST the scopes, GET the outcome", async () => {
        globalThis.fetch = mockFetch(201, { request_id: "r1", status: "pending", approve_url: "https://1claw.co/approve/delegation/r1?t=dga_x" });
        const p = new PlatformResource(makeHttp());
        await p.createDelegationRequest("c1", { scopes: ["agents:read"], reason: "sync" });
        expect(lastCall().url).toBe(`${BASE}/v1/platform/connections/c1/delegation-requests`);
        expect(lastCall().init.method).toBe("POST");
        expect(JSON.parse(lastCall().init.body as string)).toEqual({ scopes: ["agents:read"], reason: "sync" });
        globalThis.fetch = mockFetch(200, { request_id: "r1", status: "approved" });
        await p.getDelegationRequest("c1", "r1");
        expect(lastCall().url).toBe(`${BASE}/v1/platform/connections/c1/delegation-requests/r1`);
        expect(lastCall().init.method).toBe("GET");
    });

    it("reveal requests: POST the path, GET the outcome", async () => {
        globalThis.fetch = mockFetch(201, { request_id: "r2", status: "pending" });
        const p = new PlatformResource(makeHttp());
        await p.createRevealRequest("c1", { path: "logins/bank", reason: "you asked" });
        expect(lastCall().url).toBe(`${BASE}/v1/platform/connections/c1/reveal-requests`);
        expect(JSON.parse(lastCall().init.body as string)).toEqual({ path: "logins/bank", reason: "you asked" });
        globalThis.fetch = mockFetch(200, { request_id: "r2", status: "revealed" });
        await p.getRevealRequest("c1", "r2");
        expect(lastCall().url).toBe(`${BASE}/v1/platform/connections/c1/reveal-requests/r2`);
    });

    it("approval requests: POST the words, GET the outcome, consume once", async () => {
        globalThis.fetch = mockFetch(201, { request_id: "a9", status: "pending" });
        const p = new PlatformResource(makeHttp());
        await p.createApprovalRequest("c1", { action: "account.delete", summary: "Delete your account" });
        expect(lastCall().url).toBe(`${BASE}/v1/platform/connections/c1/approval-requests`);
        expect(JSON.parse(lastCall().init.body as string)).toEqual({ action: "account.delete", summary: "Delete your account" });
        globalThis.fetch = mockFetch(200, { request_id: "a9", status: "approved" });
        await p.getApprovalRequest("c1", "a9");
        expect(lastCall().url).toBe(`${BASE}/v1/platform/connections/c1/approval-requests/a9`);
        globalThis.fetch = mockFetch(200, { request_id: "a9", consumed: true });
        await p.consumeApprovalRequest("c1", "a9");
        expect(lastCall().url).toBe(`${BASE}/v1/platform/connections/c1/approval-requests/a9/consume`);
        expect(lastCall().init.method).toBe("POST");
    });

    it("job grants: POST paths and the holder's key, GET the state, DELETE to revoke", async () => {
        globalThis.fetch = mockFetch(201, { grant_id: "g1", token: "pjt_x" });
        const p = new PlatformResource(makeHttp());
        const body = { paths: ["logins/a"], permissions: ["read" as const], public_key: "BA" };
        await p.createJobGrant("c1", body);
        expect(lastCall().url).toBe(`${BASE}/v1/platform/connections/c1/job-grants`);
        expect(JSON.parse(lastCall().init.body as string)).toEqual(body);
        globalThis.fetch = mockFetch(200, { grant_id: "g1", status: "active" });
        await p.getJobGrant("c1", "g1");
        expect(lastCall().url).toBe(`${BASE}/v1/platform/connections/c1/job-grants/g1`);
        globalThis.fetch = mockFetch(200, { grant_id: "g1", status: "revoked" });
        await p.revokeJobGrant("c1", "g1");
        expect(lastCall().init.method).toBe("DELETE");
    });

    it("runtime pairing requests: POST for a runtime, GET the outcome", async () => {
        globalThis.fetch = mockFetch(201, { request_id: "p1", status: "pending" });
        const p = new PlatformResource(makeHttp());
        await p.createRuntimePairRequest("c1", "rt1", { reason: "browse for you" });
        expect(lastCall().url).toBe(`${BASE}/v1/platform/connections/c1/runtimes/rt1/browser/pair-requests`);
        globalThis.fetch = mockFetch(200, { request_id: "p1", status: "approved" });
        await p.getRuntimePairRequest("c1", "rt1", "p1");
        expect(lastCall().url).toBe(`${BASE}/v1/platform/connections/c1/runtimes/rt1/browser/pair-requests/p1`);
    });

    it("browser access requests: one POST for pairing, sites and rotation; GET the outcome", async () => {
        globalThis.fetch = mockFetch(201, { request_id: "a1", status: "pending" });
        const p = new PlatformResource(makeHttp());
        await p.createBrowserAccessRequest("c1", { runtime_id: "rt1", sites: [{ label: "Bank", secret_path: "logins/bank" }] });
        expect(lastCall().url).toBe(`${BASE}/v1/platform/connections/c1/browser/access-requests`);
        expect(JSON.parse(lastCall().init.body as string).runtime_id).toBe("rt1");
        globalThis.fetch = mockFetch(200, { request_id: "a1", status: "approved", result: {} });
        await p.getBrowserAccessRequest("c1", "a1");
        expect(lastCall().url).toBe(`${BASE}/v1/platform/connections/c1/browser/access-requests/a1`);
    });
});

// ---------------------------------------------------------------------------
// RelaysResource
// ---------------------------------------------------------------------------
describe("RelaysResource", () => {
    it("send posts the body under `body` to the relay's messages", async () => {
        const { RelaysResource } = await import("../resources/relays");
        globalThis.fetch = mockFetch(201, { id: "m-1", relay_id: "r-1", created_at: "x" });
        await new RelaysResource(makeHttp()).send("r-1", { ask: "answer D-1 with yes" });
        expect(lastCall().init.method).toBe("POST");
        expect(new URL(lastCall().url).pathname).toBe("/v1/agent-relays/r-1/messages");
        expect(JSON.parse(String(lastCall().init.body))).toEqual({ body: { ask: "answer D-1 with yes" } });
    });

    it("inbox caps the wait at 30 seconds", async () => {
        const { RelaysResource } = await import("../resources/relays");
        globalThis.fetch = mockFetch(200, { messages: [] });
        await new RelaysResource(makeHttp()).inbox({ waitSeconds: 90 });
        const url = new URL(lastCall().url);
        expect(url.pathname).toBe("/v1/agent-relays/inbox");
        expect(url.searchParams.get("wait")).toBe("30");
    });
});
