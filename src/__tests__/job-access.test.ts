import { afterEach, describe, expect, it } from "vitest";
import { generateJobKey, jobSigningMessage, readJobSecret, writeJobSecret } from "../job-access";

const realFetch = globalThis.fetch;
afterEach(() => {
    globalThis.fetch = realFetch;
});

function fromB64url(s: string): Uint8Array {
    const b = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

describe("job access (the holder's side of a job grant)", () => {
    it("the public key is the 65-byte uncompressed P-256 point the API expects", async () => {
        const { publicKey } = await generateJobKey();
        const raw = fromB64url(publicKey);
        expect(raw.length).toBe(65);
        expect(raw[0]).toBe(4);
    });

    it("the signed text is six lines: version, grant, method, path, counter, body hash", async () => {
        const msg = await jobSigningMessage("g1", "GET", "logins/a", 3, "");
        expect(msg.split("\n")).toEqual([
            "1claw-job-v1",
            "g1",
            "GET",
            "logins/a",
            "3",
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        ]);
    });

    it("a request carries the token, the counter and a signature the public key verifies", async () => {
        const { privateKey, publicKey } = await generateJobKey();
        const calls: Array<{ url: string; init: RequestInit }> = [];
        globalThis.fetch = (async (url: string, init: RequestInit) => {
            calls.push({ url, init });
            return new Response(JSON.stringify({ path: "logins/a", version: 2, type: "password" }), { status: 200 });
        }) as typeof fetch;
        const access = { grantId: "g1", token: "pjt_test", privateKey, baseUrl: "https://api.example.test" };
        const res = await writeJobSecret(access, "logins/a b", 7, "hunter2");
        expect(res.ok).toBe(true);
        const { url, init } = calls[0];
        expect(url).toBe("https://api.example.test/v1/job-access/g1/secret?path=logins%2Fa%20b");
        const h = init.headers as Record<string, string>;
        expect(h.Authorization).toBe("Bearer pjt_test");
        expect(h["X-1Claw-Job-Counter"]).toBe("7");
        const sig = fromB64url(h["X-1Claw-Job-Signature"]);
        expect(sig.length).toBe(64);
        const key = await crypto.subtle.importKey("raw", fromB64url(publicKey), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
        const msg = await jobSigningMessage("g1", "PUT", "logins/a b", 7, init.body as string);
        expect(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sig, new TextEncoder().encode(msg))).toBe(true);
        // A different counter is a different message.
        const other = await jobSigningMessage("g1", "PUT", "logins/a b", 8, init.body as string);
        expect(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sig, new TextEncoder().encode(other))).toBe(false);
    });

    it("a refusal comes back as an error, not a throw", async () => {
        const { privateKey } = await generateJobKey();
        globalThis.fetch = (async () =>
            new Response(JSON.stringify({ detail: "This job grant has expired or was revoked." }), { status: 403 })) as typeof fetch;
        const res = await readJobSecret({ grantId: "g1", token: "pjt_x", privateKey }, "logins/a", 1);
        expect(res).toEqual({ ok: false, status: 403, data: null, error: "This job grant has expired or was revoked." });
    });
});
