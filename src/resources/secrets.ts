import type { HttpClient } from "../core/http";
import type {
    PutSecretRequest,
    RotateSecretRequest,
    SecretResponse,
    SecretMetadataResponse,
    SecretListResponse,
    SecretVersionListResponse,
    OneclawResponse,
} from "../types";

/**
 * Encode a secret path for use in a URL, keeping `/` between segments.
 * Without this, `?`, `#` and `%` in a key change which secret is addressed.
 */
export function encodeSecretPath(key: string): string {
    return key
        .split("/")
        .map((segment) => {
            // The URL parser resolves these (even percent-encoded) into a parent path.
            if (segment === "." || segment === "..") {
                throw new Error(`Invalid secret path "${key}": "." and ".." segments are not allowed`);
            }
            return encodeURIComponent(segment);
        })
        .join("/");
}

export interface SetSecretOptions {
    type?: string;
    metadata?: Record<string, unknown>;
    expires_at?: string;
    rotation_policy?: Record<string, unknown>;
    max_access_count?: number;
}

export interface GetSecretOptions {
    /** Reason for accessing this secret (logged in the audit trail). */
    reason?: string;
}

/**
 * Secrets resource — store, retrieve, list, rotate, and delete secrets
 * within a vault.
 */
export class SecretsResource {
    constructor(private readonly http: HttpClient) {}

    /**
     * Store or update a secret at the given path inside a vault.
     * Returns the secret metadata (without the plaintext value).
     */
    async set(
        vaultId: string,
        key: string,
        value: string,
        options: SetSecretOptions = {},
    ): Promise<OneclawResponse<SecretMetadataResponse>> {
        const body: PutSecretRequest = {
            type: options.type ?? "generic",
            value,
            metadata: options.metadata,
            expires_at: options.expires_at,
            rotation_policy: options.rotation_policy,
            max_access_count: options.max_access_count,
        };
        return this.http.request<SecretMetadataResponse>(
            "PUT",
            `/v1/vaults/${vaultId}/secrets/${encodeSecretPath(key)}`,
            { body },
        );
    }

    /**
     * Retrieve a decrypted secret value.
     * May return a `PaymentRequiredError` (402) or `ApprovalRequiredError`
     * depending on access policies.
     */
    async get(
        vaultId: string,
        key: string,
        _options?: GetSecretOptions,
    ): Promise<OneclawResponse<SecretResponse>> {
        return this.http.request<SecretResponse>(
            "GET",
            `/v1/vaults/${vaultId}/secrets/${encodeSecretPath(key)}`,
        );
    }

    /** Delete a secret from a vault. */
    async delete(vaultId: string, key: string): Promise<OneclawResponse<void>> {
        return this.http.request<void>(
            "DELETE",
            `/v1/vaults/${vaultId}/secrets/${encodeSecretPath(key)}`,
        );
    }

    /**
     * Put back a secret deleted in the last 7 days: every version the delete
     * removed, unchanged. Needs the same access as the delete. Fails with 409
     * when something has been stored at the path since, and 404 once the 7
     * days have passed.
     */
    async restore(
        vaultId: string,
        key: string,
    ): Promise<OneclawResponse<{ path: string; versions_restored: number }>> {
        return this.http.request<{ path: string; versions_restored: number }>(
            "POST",
            `/v1/vaults/${vaultId}/secret-restore/${encodeSecretPath(key)}`,
        );
    }

    /**
     * The deletes in a vault that can still be restored: each path's newest
     * delete in the last 7 days, when, and who did it. Only paths you could
     * restore are listed. Names and times only, never a value.
     */
    async listDeleted(vaultId: string): Promise<
        OneclawResponse<{
            deletes: Array<{
                path: string;
                deleted_at: string;
                restorable_until: string;
                versions: number;
                deleted_by: { type: "user" | "agent" | "system"; id: string } | null;
            }>;
            window_days: number;
        }>
    > {
        return this.http.request("GET", `/v1/vaults/${vaultId}/secret-deletes`);
    }

    /**
     * List secret keys (metadata only, no plaintext values).
     *
     * One entry per stored version unless `options.latest` is set, in which
     * case only the newest version of each path is returned.
     */
    async list(
        vaultId: string,
        prefix?: string,
        options?: { latest?: boolean },
    ): Promise<OneclawResponse<SecretListResponse>> {
        const query: Record<string, string> = {};
        if (prefix) query.prefix = prefix;
        if (options?.latest) query.latest = "true";
        return this.http.request<SecretListResponse>(
            "GET",
            `/v1/vaults/${vaultId}/secrets`,
            { query: Object.keys(query).length ? query : undefined },
        );
    }

    /**
     * Rotate a secret by writing a new value at the same path.
     * This increments the version.
     */
    async rotate(
        vaultId: string,
        key: string,
        newValue: string,
        options: SetSecretOptions = {},
    ): Promise<OneclawResponse<SecretMetadataResponse>> {
        return this.set(vaultId, key, newValue, options);
    }

    /**
     * Server-side rotation: the vault generates a cryptographically random
     * value and stores it as the next version. The caller never sees or
     * transmits the raw secret.
     */
    async rotateGenerate(
        vaultId: string,
        key: string,
        options: RotateSecretRequest = {},
    ): Promise<OneclawResponse<SecretMetadataResponse>> {
        return this.http.request<SecretMetadataResponse>(
            "POST",
            `/v1/vaults/${vaultId}/secret-rotate/${encodeSecretPath(key)}`,
            { body: options },
        );
    }

    /** List all versions of a secret at the given path. */
    async listVersions(
        vaultId: string,
        key: string,
    ): Promise<OneclawResponse<SecretVersionListResponse>> {
        return this.http.request<SecretVersionListResponse>(
            "GET",
            `/v1/vaults/${vaultId}/secret-versions/${encodeSecretPath(key)}`,
        );
    }

    /** Retrieve a specific version of a secret. */
    async getVersion(
        vaultId: string,
        key: string,
        version: number,
    ): Promise<OneclawResponse<SecretResponse>> {
        return this.http.request<SecretResponse>(
            "GET",
            `/v1/vaults/${vaultId}/secret-version/${encodeSecretPath(key)}/${version}`,
        );
    }

    /** Disable a specific version so it can no longer be read (retained for audit). */
    async disableVersion(
        vaultId: string,
        key: string,
        version: number,
    ): Promise<OneclawResponse<void>> {
        return this.http.request<void>(
            "POST",
            `/v1/vaults/${vaultId}/secret-version-disable/${encodeSecretPath(key)}/${version}`,
        );
    }
}
