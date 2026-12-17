/**
 * Offline verification of 1Claw approval receipts.
 *
 * A receipt is a compact JWS (`alg: EdDSA`, `typ: 1claw-approval-receipt+jwt`)
 * signed when a person decides an approval. Anyone holding the published keys
 * (`GET https://api.1claw.co/.well-known/approval-receipt-keys.json`, or a
 * pinned copy) can check it without calling 1Claw.
 *
 * Uses WebCrypto Ed25519 (Node 20+, current browsers, Deno, Bun).
 */

export interface ApprovalReceiptKey {
    kty: "OKP";
    crv: "Ed25519";
    x: string;
    kid: string;
    alg?: "EdDSA";
    created_at?: string;
    retired_at?: string | null;
}

export interface ApprovalReceiptPayload {
    v: 1;
    approval_id: string;
    org_id: string;
    agent_id: string | null;
    action: string;
    target_type: string;
    target_id: string;
    challenge: string | null;
    summary_sha256: string;
    decision: "approved" | "rejected";
    decided_by: string;
    decided_at: string;
    auth_method: string;
    risk_tier: number;
    iat: number;
}

export const APPROVAL_RECEIPT_TYP = "1claw-approval-receipt+jwt";

function b64urlDecode(s: string): Uint8Array<ArrayBuffer> {
    const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

function b64urlEncode(bytes: Uint8Array): string {
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** RFC 7638 thumbprint of an Ed25519 key: its kid and pinned fingerprint. */
export async function approvalReceiptKeyThumbprint(x: string): Promise<string> {
    const canonical = `{"crv":"Ed25519","kty":"OKP","x":"${x}"}`;
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical));
    return b64urlEncode(new Uint8Array(digest));
}

/**
 * JSON with keys sorted at every level and no whitespace: the form
 * `summary_sha256` is computed over. Use strings or integers for amounts.
 */
export function canonicalJson(v: unknown): string {
    if (v === null || typeof v !== "object") return JSON.stringify(v ?? null);
    if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
        .filter((k) => o[k] !== undefined)
        .sort()
        .map((k) => `${JSON.stringify(k)}:${canonicalJson(o[k])}`)
        .join(",")}}`;
}

/** Lowercase hex sha256 of `canonicalJson({human_summary, payload, summary})`. */
export async function approvalSummarySha256(shown: {
    summary: unknown;
    payload?: unknown;
    human_summary?: string | null;
}): Promise<string> {
    const body = canonicalJson({
        human_summary: shown.human_summary ?? null,
        payload: shown.payload === undefined ? null : shown.payload,
        summary: shown.summary,
    });
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body));
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Verify a receipt against a key set. Throws on any failure; returns the
 * payload when the signature is valid and every given expectation matches.
 *
 * Checks the kid is in `keys` and its thumbprint matches (so a pinned list
 * cannot be swapped for a key with the same kid), the `typ`, the signature,
 * and, when given, the challenge and approval id.
 */
export async function verifyApprovalReceipt(
    receipt: string,
    keys: ApprovalReceiptKey[] | { keys: ApprovalReceiptKey[] },
    expect: { challenge?: string; approvalId?: string } = {},
): Promise<ApprovalReceiptPayload> {
    const list = Array.isArray(keys) ? keys : keys.keys;
    const parts = receipt.split(".");
    if (parts.length !== 3) throw new Error("receipt is not a compact JWS");
    const [h, p, sig] = parts;
    const header = JSON.parse(new TextDecoder().decode(b64urlDecode(h))) as {
        alg?: string;
        typ?: string;
        kid?: string;
    };
    if (header.alg !== "EdDSA") throw new Error(`unexpected alg ${header.alg}`);
    if (header.typ !== APPROVAL_RECEIPT_TYP) throw new Error(`unexpected typ ${header.typ}`);
    const key = list.find((k) => k.kid === header.kid);
    if (!key) throw new Error(`unknown receipt key ${header.kid}`);
    if ((await approvalReceiptKeyThumbprint(key.x)) !== key.kid) {
        throw new Error("receipt key does not match its kid");
    }
    const pub = await crypto.subtle.importKey(
        "jwk",
        { kty: "OKP", crv: "Ed25519", x: key.x },
        { name: "Ed25519" },
        false,
        ["verify"],
    );
    const ok = await crypto.subtle.verify(
        { name: "Ed25519" },
        pub,
        b64urlDecode(sig),
        new TextEncoder().encode(`${h}.${p}`),
    );
    if (!ok) throw new Error("receipt signature is invalid");
    const payload = JSON.parse(new TextDecoder().decode(b64urlDecode(p))) as ApprovalReceiptPayload;
    if (payload.v !== 1) throw new Error(`unsupported receipt version ${payload.v}`);
    if (expect.challenge !== undefined && payload.challenge !== expect.challenge) {
        throw new Error("receipt challenge does not match");
    }
    if (expect.approvalId !== undefined && payload.approval_id !== expect.approvalId) {
        throw new Error("receipt is for a different approval");
    }
    return payload;
}

// ── The approver's own passkey signature ────────────────────────────────

/** `passkey_assertion` on an approval decided with a passkey signature. */
export interface ApprovalPasskeySignature {
    derivation: "1claw-approval-passkey/v1";
    rp_id: "1claw.co";
    origin: "https://1claw.co";
    decision: "approved" | "rejected";
    nonce: string;
    credential_id: string;
    authenticator_data: string;
    client_data_json: string;
    signature: string;
    public_key_cose: string;
    public_key_jwk?: JsonWebKey | null;
}

export const APPROVAL_PASSKEY_DERIVATION = "1claw-approval-passkey/v1";
export const APPROVAL_PASSKEY_RP_ID = "1claw.co";
export const APPROVAL_PASSKEY_ORIGIN = "https://1claw.co";

function hexDecode(h: string): Uint8Array {
    if (!/^[0-9a-f]{64}$/i.test(h)) throw new Error("summary_sha256 must be 64 hex characters");
    return Uint8Array.from(h.match(/../g)!, (b) => parseInt(b, 16));
}

function uuidBytes(id: string): Uint8Array {
    const h = id.replace(/-/g, "");
    if (!/^[0-9a-f]{32}$/i.test(h)) throw new Error("approval id is not a UUID");
    return Uint8Array.from(h.match(/../g)!, (b) => parseInt(b, 16));
}

/**
 * The WebAuthn challenge for one decision, base64url without padding:
 * SHA-256 of "1claw-approval-passkey/v1", 0x00, the approval id's 16 bytes,
 * the decision byte (0x01 approved, 0x02 rejected), summary_sha256's 32
 * bytes, the length of the request's challenge, the challenge's bytes, and
 * the 32-byte nonce.
 */
export async function approvalPasskeyChallenge(input: {
    approvalId: string;
    decision: "approved" | "rejected";
    summarySha256: string;
    challenge?: string | null;
    nonce: string;
}): Promise<string> {
    const decision = input.decision === "approved" ? 1 : input.decision === "rejected" ? 2 : 0;
    if (!decision) throw new Error("decision must be approved or rejected");
    const req = input.challenge ? b64urlDecode(input.challenge) : new Uint8Array(0);
    if (req.length > 64) throw new Error("challenge is longer than 64 bytes");
    const nonce = b64urlDecode(input.nonce);
    if (nonce.length !== 32) throw new Error("nonce must be 32 bytes");
    const label = new TextEncoder().encode(APPROVAL_PASSKEY_DERIVATION);
    const parts = [label, Uint8Array.of(0), uuidBytes(input.approvalId), Uint8Array.of(decision),
        hexDecode(input.summarySha256), Uint8Array.of(req.length), req, nonce];
    const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let o = 0;
    for (const p of parts) { all.set(p, o); o += p.length; }
    return b64urlEncode(new Uint8Array(await crypto.subtle.digest("SHA-256", all)));
}

/** A DER ECDSA signature as the 64-byte r||s WebCrypto expects. */
function derToRaw(der: Uint8Array): Uint8Array<ArrayBuffer> {
    if (der.length === 64) return Uint8Array.from(der);
    let i = 0;
    const take = (tag: number) => {
        if (der[i++] !== tag) throw new Error("signature is not DER");
        const len = der[i++];
        const v = der.slice(i, i + len);
        i += len;
        return v;
    };
    if (der[i++] !== 0x30) throw new Error("signature is not DER");
    i++;
    const out = new Uint8Array(64);
    for (const [k, v] of [[0, take(0x02)], [32, take(0x02)]] as const) {
        const t = v[0] === 0 ? v.slice(1) : v;
        if (t.length > 32) throw new Error("signature integer too long");
        out.set(t, k + 32 - t.length);
    }
    return out;
}

/**
 * Check the approver's own passkey signature on a decision, without trusting
 * 1Claw. `publicKey` is the person's P-256 passkey key as a JWK, learned once
 * from a source you trust (not from this response). Throws on any mismatch.
 */
export async function verifyApprovalPasskey(
    sig: ApprovalPasskeySignature,
    expected: {
        approvalId: string;
        decision: "approved" | "rejected";
        summarySha256: string;
        challenge?: string | null;
        publicKey: JsonWebKey;
    },
): Promise<void> {
    if (sig.derivation !== APPROVAL_PASSKEY_DERIVATION) throw new Error("unknown derivation");
    if (sig.decision !== expected.decision) throw new Error("decision mismatch");
    const want = await approvalPasskeyChallenge({ ...expected, nonce: sig.nonce });
    const clientData = b64urlDecode(sig.client_data_json);
    const cd = JSON.parse(new TextDecoder().decode(clientData)) as {
        type?: string; challenge?: string; origin?: string; crossOrigin?: boolean;
    };
    if (cd.type !== "webauthn.get") throw new Error("not a webauthn.get ceremony");
    if (cd.origin !== APPROVAL_PASSKEY_ORIGIN) throw new Error("origin is not https://1claw.co");
    if (cd.crossOrigin === true) throw new Error("cross-origin ceremony");
    if (cd.challenge !== want) throw new Error("challenge does not match this approval and decision");
    const authData = b64urlDecode(sig.authenticator_data);
    if (authData.length < 37) throw new Error("authenticator_data too short");
    const rpHash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(APPROVAL_PASSKEY_RP_ID)));
    if (!rpHash.every((b, i) => authData[i] === b)) throw new Error("RP ID is not 1claw.co");
    if ((authData[32] & 0x05) !== 0x05) throw new Error("user not present and verified");
    const cdHash = new Uint8Array(await crypto.subtle.digest("SHA-256", clientData));
    const signed = new Uint8Array(authData.length + 32);
    signed.set(authData);
    signed.set(cdHash, authData.length);
    const key = await crypto.subtle.importKey(
        "jwk",
        { kty: "EC", crv: "P-256", x: expected.publicKey.x, y: expected.publicKey.y },
        { name: "ECDSA", namedCurve: "P-256" },
        false,
        ["verify"],
    );
    const ok = await crypto.subtle.verify(
        { name: "ECDSA", hash: "SHA-256" }, key, derToRaw(b64urlDecode(sig.signature)), signed,
    );
    if (!ok) throw new Error("passkey signature does not verify");
}
