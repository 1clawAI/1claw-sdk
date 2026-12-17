import { describe, expect, it } from "vitest";
import { approvalPasskeyChallenge, verifyApprovalPasskey, type ApprovalPasskeySignature } from "../approval-receipts";

const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const SUMMARY = "00".repeat(31) + "01";
const ID = "00112233-4455-6677-8899-aabbccddeeff";
const NONCE = "BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc";

function rawToDer(raw: Uint8Array): Uint8Array {
    const int = (v: Uint8Array) => {
        let i = 0;
        while (i < v.length - 1 && v[i] === 0) i++;
        let t = v.slice(i);
        if (t[0] & 0x80) t = Uint8Array.from([0, ...t]);
        return Uint8Array.from([0x02, t.length, ...t]);
    };
    const r = int(raw.slice(0, 32)), s = int(raw.slice(32));
    return Uint8Array.from([0x30, r.length + s.length, ...r, ...s]);
}

async function signed(opts: { decision: "approved" | "rejected"; origin?: string; rp?: string; flags?: number; der?: boolean }) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const jwk = await crypto.subtle.exportKey("jwk", kp.publicKey);
    const challenge = await approvalPasskeyChallenge({ approvalId: ID, decision: opts.decision, summarySha256: SUMMARY, challenge: "AQID", nonce: NONCE });
    const clientData = new TextEncoder().encode(JSON.stringify({ type: "webauthn.get", challenge, origin: opts.origin ?? "https://1claw.co" }));
    const rp = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(opts.rp ?? "1claw.co")));
    const authData = Uint8Array.from([...rp, opts.flags ?? 0x05, 0, 0, 0, 1]);
    const cdHash = new Uint8Array(await crypto.subtle.digest("SHA-256", clientData));
    const raw = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, kp.privateKey, Uint8Array.from([...authData, ...cdHash])));
    const sig: ApprovalPasskeySignature = {
        derivation: "1claw-approval-passkey/v1", rp_id: "1claw.co", origin: "https://1claw.co",
        decision: opts.decision, nonce: NONCE, credential_id: "c", authenticator_data: b64u(authData),
        client_data_json: b64u(clientData), signature: b64u(opts.der === false ? raw : rawToDer(raw)), public_key_cose: "",
    };
    return { sig, jwk };
}

describe("the approver's passkey signature", () => {
    it("derives the documented challenge (same vector as the API's tests)", async () => {
        expect(await approvalPasskeyChallenge({ approvalId: ID, decision: "approved", summarySha256: SUMMARY, challenge: "AQID", nonce: NONCE }))
            .toBe("3KSL3N_JV7Huep-CAlx-bhv11d6DkOppBV7Rjb2Pg5U");
    });

    it("verifies a real signature, DER or raw", async () => {
        for (const der of [true, false]) {
            const { sig, jwk } = await signed({ decision: "approved", der });
            await expect(verifyApprovalPasskey(sig, { approvalId: ID, decision: "approved", summarySha256: SUMMARY, challenge: "AQID", publicKey: jwk })).resolves.toBeUndefined();
        }
    });

    it("refuses another decision, statement, origin, RP ID, unverified user or key", async () => {
        const { sig, jwk } = await signed({ decision: "approved" });
        const base = { approvalId: ID, decision: "approved" as const, summarySha256: SUMMARY, challenge: "AQID", publicKey: jwk };
        await expect(verifyApprovalPasskey({ ...sig, decision: "rejected" }, { ...base, decision: "rejected" })).rejects.toThrow();
        await expect(verifyApprovalPasskey(sig, { ...base, challenge: "AQIE" })).rejects.toThrow(/challenge/);
        await expect(verifyApprovalPasskey(sig, { ...base, summarySha256: "00".repeat(32) })).rejects.toThrow(/challenge/);
        const other = await crypto.subtle.exportKey("jwk", (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"])).publicKey);
        await expect(verifyApprovalPasskey(sig, { ...base, publicKey: other })).rejects.toThrow(/does not verify/);
        const xyz = await signed({ decision: "approved", origin: "https://1claw.xyz" });
        await expect(verifyApprovalPasskey(xyz.sig, { ...base, publicKey: xyz.jwk })).rejects.toThrow(/origin/);
        const rp = await signed({ decision: "approved", rp: "1claw.xyz" });
        await expect(verifyApprovalPasskey(rp.sig, { ...base, publicKey: rp.jwk })).rejects.toThrow(/RP ID/);
        const uv = await signed({ decision: "approved", flags: 0x01 });
        await expect(verifyApprovalPasskey(uv.sig, { ...base, publicKey: uv.jwk })).rejects.toThrow(/verified/);
    });
});
