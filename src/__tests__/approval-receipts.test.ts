import { describe, expect, it } from "vitest";
import {
    APPROVAL_RECEIPT_TYP,
    approvalReceiptKeyThumbprint,
    approvalSummarySha256,
    canonicalJson,
    verifyApprovalReceipt,
} from "../approval-receipts";

const b64 = (b: Uint8Array) =>
    btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function signed(payload: object, typ = APPROVAL_RECEIPT_TYP) {
    const pair = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
    const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
    const kid = await approvalReceiptKeyThumbprint(jwk.x!);
    const enc = (o: object) => b64(new TextEncoder().encode(canonicalJson(o)));
    const input = `${enc({ alg: "EdDSA", kid, typ })}.${enc(payload)}`;
    const sig = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, pair.privateKey, new TextEncoder().encode(input)));
    return { receipt: `${input}.${b64(sig)}`, key: { kty: "OKP" as const, crv: "Ed25519" as const, x: jwk.x!, kid } };
}

const payload = { v: 1, approval_id: "a1", challenge: "c1", decision: "approved" };

describe("approval receipts", () => {
    it("canonical JSON matches the API's (same input as the Rust test)", async () => {
        const shown = {
            summary: { title: "Merge", fields: [{ b: 1, a: "x" }] },
            payload: { z: "1", a: [true, null] },
            human_summary: null,
        };
        expect(canonicalJson({ human_summary: null, payload: shown.payload, summary: shown.summary })).toBe(
            '{"human_summary":null,"payload":{"a":[true,null],"z":"1"},"summary":{"fields":[{"a":"x","b":1}],"title":"Merge"}}',
        );
        expect(await approvalSummarySha256(shown)).toMatch(/^[0-9a-f]{64}$/);
    });

    it("the thumbprint is RFC 8037's example value", async () => {
        expect(await approvalReceiptKeyThumbprint("11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo")).toBe(
            "kPrK_qmxVWaYVA9wwBF6Iuo3vVzz7TxHCTwXBygrS4k",
        );
    });

    it("verifies a good receipt and checks the challenge", async () => {
        const { receipt, key } = await signed(payload);
        await expect(verifyApprovalReceipt(receipt, { keys: [key] }, { challenge: "c1", approvalId: "a1" })).resolves.toMatchObject(payload);
        await expect(verifyApprovalReceipt(receipt, [key], { challenge: "other" })).rejects.toThrow(/challenge/);
    });

    it("refuses a tampered payload, an unknown key, a swapped key and an access token typ", async () => {
        const { receipt, key } = await signed(payload);
        const [h, , s] = receipt.split(".");
        const forged = `${h}.${b64(new TextEncoder().encode(canonicalJson({ ...payload, decision: "rejected" })))}.${s}`;
        await expect(verifyApprovalReceipt(forged, [key])).rejects.toThrow(/signature/);
        await expect(verifyApprovalReceipt(receipt, [])).rejects.toThrow(/unknown/);
        const other = await signed(payload);
        await expect(verifyApprovalReceipt(receipt, [{ ...other.key, kid: key.kid }])).rejects.toThrow(/kid/);
        const jwt = await signed(payload, "JWT");
        await expect(verifyApprovalReceipt(jwt.receipt, [jwt.key])).rejects.toThrow(/typ/);
    });
});
