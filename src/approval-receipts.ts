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
