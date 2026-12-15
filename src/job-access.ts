/**
 * The holder's side of a job grant: a browser extension or runtime that was
 * handed a job token reads and writes the grant's secrets directly.
 *
 * The holder generates the keypair, gives the public key to the platform app
 * (which passes it to `platform.createJobGrant`), and keeps the private key.
 * Every request is signed, with a counter that must go up each time, so the
 * token alone is not enough to use the grant.
 *
 * Uses WebCrypto only, so it runs in a browser extension, a worker and Node.
 */

const DEFAULT_BASE_URL = "https://api.1claw.co";

function b64url(bytes: ArrayBuffer | Uint8Array): string {
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let s = "";
    for (const b of u8) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function hex(bytes: ArrayBuffer): string {
    return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** A new P-256 keypair for one job. The private key cannot be exported. */
export async function generateJobKey(): Promise<{ privateKey: CryptoKey; publicKey: string }> {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
    return { privateKey: pair.privateKey, publicKey: b64url(await crypto.subtle.exportKey("raw", pair.publicKey)) };
}

/** The exact text a job request signs. */
export async function jobSigningMessage(
    grantId: string,
    method: "GET" | "PUT",
    path: string,
    counter: number,
    body: string,
): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body));
    return ["1claw-job-v1", grantId, method, path, String(counter), hex(digest)].join("\n");
}

export interface JobAccess {
    grantId: string;
    token: string;
    privateKey: CryptoKey;
    /** Defaults to https://api.1claw.co */
    baseUrl?: string;
}

export interface JobAccessResult<T> {
    ok: boolean;
    status: number;
    data: T | null;
    error: string | null;
}

/**
 * One signed request on a job grant. `counter` must be higher than on any
 * earlier request for the grant: keep a number and add one each time.
 */
export async function jobAccessRequest<T = unknown>(
    access: JobAccess,
    method: "GET" | "PUT",
    path: string,
    counter: number,
    /**
     * For a write. `metadata` sets only keys the grant named in
     * `metadata_keys`; the secret's other metadata is kept.
     */
    body?: { value: string; type?: string; metadata?: Record<string, string | number | boolean | null> },
): Promise<JobAccessResult<T>> {
    const text = method === "PUT" ? JSON.stringify(body ?? {}) : "";
    const message = await jobSigningMessage(access.grantId, method, path, counter, text);
    const signature = await crypto.subtle.sign(
        { name: "ECDSA", hash: "SHA-256" },
        access.privateKey,
        new TextEncoder().encode(message),
    );
    const url = `${access.baseUrl ?? DEFAULT_BASE_URL}/v1/job-access/${access.grantId}/secret?path=${encodeURIComponent(path)}`;
    const res = await fetch(url, {
        method,
        headers: {
            Authorization: `Bearer ${access.token}`,
            "X-1Claw-Job-Counter": String(counter),
            "X-1Claw-Job-Signature": b64url(signature),
            ...(method === "PUT" ? { "Content-Type": "application/json" } : {}),
        },
        ...(method === "PUT" ? { body: text } : {}),
    });
    let parsed: unknown = null;
    try {
        parsed = await res.json();
    } catch {
        parsed = null;
    }
    if (res.ok) return { ok: true, status: res.status, data: parsed as T, error: null };
    const detail = (parsed as { detail?: string; error?: string } | null)?.detail ?? (parsed as { error?: string } | null)?.error;
    return { ok: false, status: res.status, data: null, error: detail ?? `HTTP ${res.status}` };
}

/** Read one of the grant's secrets. */
export function readJobSecret(access: JobAccess, path: string, counter: number) {
    return jobAccessRequest<{ path: string; value: string; type: string; version: number }>(access, "GET", path, counter);
}

/** Write one of the grant's secrets. */
export function writeJobSecret(access: JobAccess, path: string, counter: number, value: string, type?: string) {
    return jobAccessRequest<{ path: string; version: number; type: string }>(
        access,
        "PUT",
        path,
        counter,
        type ? { value, type } : { value },
    );
}
