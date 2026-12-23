import type {
    OneclawClientConfig,
    OneclawResponse,
    PaymentRequirement,
    X402Signer,
} from "../types";
import { errorFromResponse, PaymentRequiredError } from "./errors";
import { DPoPManager } from "../auth/dpop";

function runtimeBindingHeaders(): Record<string, string> {
    try {
        const id =
            typeof process !== "undefined" && process.env
                ? process.env.ONECLAW_RUNTIME_ID
                : undefined;
        if (id && id.length > 0) {
            return { "X-1Claw-Runtime-Id": id };
        }
    } catch {
        // Non-Node runtimes
    }
    return {};
}

/**
 * Internal HTTP transport used by every resource module.
 * Handles authentication headers, 402 auto-pay, and error mapping.
 */
export class HttpClient {
    private baseUrl: string;
    private token?: string;
    private tokenExpiresAt = 0;
    private signer?: X402Signer;
    private maxAutoPayUsd: number;
    private agentCredentials?: { agentId?: string; apiKey: string };
    private userApiKey?: string;
    private refreshPromise?: Promise<void>;
    private pendingInitialAuth?: Promise<void>;
    private _resolvedAgentId?: string;
    private dpopEnabled: boolean;
    private dpopManager?: DPoPManager;
    private dpopReady: Promise<void> | null = null;

    private static readonly REFRESH_BUFFER_MS = 60_000;

    constructor(config: OneclawClientConfig) {
        this.baseUrl = config.baseUrl.replace(/\/$/, "");
        this.token = config.token;
        this.signer = config.x402Signer;
        this.maxAutoPayUsd = config.maxAutoPayUsd ?? 0;
        this.dpopEnabled = config.dpop ?? false;

        if (this.dpopEnabled) {
            this.dpopManager = new DPoPManager();
        }

        // plt_ platform keys are sent as the Bearer token as-is: the vault
        // authenticates them directly and has no exchange endpoint for them.
        const isPlatformKey = !!config.apiKey?.startsWith("plt_");
        if (isPlatformKey && !this.token) {
            this.token = config.apiKey;
        }

        const isAgentKey =
            config.apiKey?.startsWith("ocv_") || !!config.agentId;
        if (config.apiKey && isAgentKey && !isPlatformKey) {
            this.agentCredentials = {
                agentId: config.agentId,
                apiKey: config.apiKey,
            };
        }
    }

    /** Agent ID resolved from the token exchange (for key-only auth). */
    get resolvedAgentId(): string | undefined {
        return this._resolvedAgentId ?? this.agentCredentials?.agentId;
    }

    /**
     * Exchange a 1ck_ user key for a JWT now, and again whenever it expires.
     * Every request-dispatch entry point waits for the first exchange; if that
     * one fails, the request tries again and throws the reason.
     */
    authenticateWithApiKey(apiKey: string): void {
        this.userApiKey = apiKey;
        this.pendingInitialAuth = this.ensureToken().catch(() => {});
    }

    /** Replace the current Bearer token (called by auth methods). */
    setToken(token: string): void {
        // A token from another sign-in, or a logout, must not be replaced by the user key's.
        this.userApiKey = undefined;
        this.token = token;
        this.tokenExpiresAt = HttpClient.decodeExpiry(token);
    }

    getToken(): string | undefined {
        return this.token;
    }

    getBaseUrl(): string {
        return this.baseUrl;
    }

    private static decodeExpiry(jwt: string): number {
        try {
            const parts = jwt.split(".");
            if (parts.length !== 3) return 0;
            const payload = JSON.parse(
                atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")),
            );
            return typeof payload.exp === "number" ? payload.exp * 1000 : 0;
        } catch {
            return 0;
        }
    }

    private async ensureDPoP(): Promise<void> {
        if (!this.dpopManager) return;
        if (!this.dpopReady) {
            this.dpopReady = this.dpopManager.init();
        }
        await this.dpopReady;
    }

    private async ensureToken(): Promise<void> {
        const agent = this.agentCredentials;
        const apiKey = agent?.apiKey ?? this.userApiKey;
        if (!apiKey) return;
        if (
            this.token &&
            Date.now() < this.tokenExpiresAt - HttpClient.REFRESH_BUFFER_MS
        )
            return;

        if (this.refreshPromise) {
            await this.refreshPromise;
            return;
        }

        this.refreshPromise = (async () => {
            await this.ensureDPoP();
            const dpop = agent ? this.dpopManager : undefined;

            const body: Record<string, unknown> = { api_key: apiKey };
            if (agent?.agentId) {
                body.agent_id = agent.agentId;
            }
            if (dpop) {
                body.dpop_jwk = dpop.getPublicJwk();
            }

            const tokenUrl = `${this.baseUrl}/v1/auth/${agent ? "agent" : "api-key"}-token`;
            const tokenHeaders: Record<string, string> = {
                "Content-Type": "application/json",
            };
            if (dpop) {
                tokenHeaders["DPoP"] = await dpop.generateProof(
                    "POST",
                    tokenUrl,
                );
            }

            const res = await fetch(tokenUrl, {
                method: "POST",
                headers: tokenHeaders,
                body: JSON.stringify(body),
            });

            if (!res.ok) {
                // The server distinguishes four reasons here — an unmatched or
                // rotated key, a deactivated agent, an expired agent, and an
                // expired key — and they need different fixes. Reporting only
                // the status turns all four into the same dead end.
                let detail = "";
                try {
                    const body = (await res.json()) as {
                        message?: string;
                        detail?: string;
                        title?: string;
                    };
                    detail = body.message ?? body.detail ?? body.title ?? "";
                } catch {
                    // A non-JSON body is not worth failing over; the status
                    // still gets reported below.
                }
                throw new Error(
                    `${agent ? "Agent" : "API key"} token refresh failed: HTTP ${res.status}` +
                        (detail ? ` — ${detail}` : "") +
                        (res.status === 401 && agent
                            ? "\nThe API key did not authenticate. Check it has not been" +
                              " rotated, that the agent is still active, and that the key" +
                              " belongs to this baseUrl's environment."
                            : ""),
                );
            }

            const data = (await res.json()) as {
                access_token: string;
                expires_in?: number;
                agent_id?: string;
                vault_ids?: string[];
            };
            if (!data.access_token) {
                throw new Error("Token exchange returned no access token");
            }
            this.token = data.access_token;
            // With no expiry to go by, keep the token rather than exchange on every request.
            this.tokenExpiresAt = data.expires_in
                ? Date.now() + data.expires_in * 1000
                : HttpClient.decodeExpiry(data.access_token) || Infinity;

            if (data.agent_id) {
                this._resolvedAgentId = data.agent_id;
                if (this.agentCredentials && !this.agentCredentials.agentId) {
                    this.agentCredentials.agentId = data.agent_id;
                }
            }
        })().finally(() => {
            this.refreshPromise = undefined;
        });

        await this.refreshPromise;
    }

    /**
     * Perform a typed request against the API and return an envelope.
     * Automatically retries once with an x402 payment header when
     * a signer is configured and the price is within limits.
     */
    async request<T>(
        method: string,
        path: string,
        options: {
            body?: unknown;
            query?: Record<string, string | number | undefined>;
            headers?: Record<string, string>;
            /** Public routes: no Bearer token, no agent token refresh. */
            skipAuth?: boolean;
            /** Non-2xx status codes to treat as successful (parse body as T). */
            acceptStatuses?: number[];
        } = {},
    ): Promise<OneclawResponse<T>> {
        if (this.pendingInitialAuth) await this.pendingInitialAuth;
        if (!options.skipAuth) {
            await this.ensureToken();
        }
        const url = this.buildUrl(path, options.query);
        const headers: Record<string, string> = {
            "Content-Type": "application/json",
            ...runtimeBindingHeaders(),
            ...options.headers,
        };
        if (!options.skipAuth && this.token) {
            headers["Authorization"] = `Bearer ${this.token}`;
        }
        if (this.dpopManager) {
            await this.ensureDPoP();
            headers["DPoP"] = await this.dpopManager.generateProof(method, url);
        }

        const init: RequestInit = { method, headers };
        if (options.body !== undefined) {
            init.body = JSON.stringify(options.body);
        }

        let res = await fetch(url, init);

        if (res.status === 402 && this.signer) {
            res = await this.handlePayment(res, url, init);
        }

        if (!res.ok && !options.acceptStatuses?.includes(res.status)) {
            const err = await errorFromResponse(res);
            return {
                data: null,
                error: {
                    type: err.type,
                    message: err.message,
                    detail: err.detail,
                },
                meta: { status: res.status },
            };
        }

        if (res.status === 204) {
            return {
                data: null as unknown as T,
                error: null,
                meta: { status: 204 },
            };
        }

        const data = (await res.json()) as T;
        return { data, error: null, meta: { status: res.status } };
    }

    /**
     * Same as `request` but throws on error instead of returning an envelope.
     * Convenient for callers that prefer exceptions.
     */
    async requestOrThrow<T>(
        method: string,
        path: string,
        options: {
            body?: unknown;
            query?: Record<string, string | number | undefined>;
            headers?: Record<string, string>;
        } = {},
    ): Promise<T> {
        if (this.pendingInitialAuth) await this.pendingInitialAuth;
        await this.ensureToken();
        const url = this.buildUrl(path, options.query);
        const headers: Record<string, string> = {
            "Content-Type": "application/json",
            ...runtimeBindingHeaders(),
            ...options.headers,
        };
        if (this.token) {
            headers["Authorization"] = `Bearer ${this.token}`;
        }
        if (this.dpopManager) {
            await this.ensureDPoP();
            headers["DPoP"] = await this.dpopManager.generateProof(method, url);
        }

        const init: RequestInit = { method, headers };
        if (options.body !== undefined) {
            init.body = JSON.stringify(options.body);
        }

        let res = await fetch(url, init);

        if (res.status === 402 && this.signer) {
            res = await this.handlePayment(res, url, init);
        }

        if (!res.ok) {
            throw await errorFromResponse(res);
        }

        if (res.status === 204) {
            return undefined as unknown as T;
        }

        return (await res.json()) as T;
    }

    // -----------------------------------------------------------------------
    // Convenience methods
    // -----------------------------------------------------------------------

    async get<T>(
        path: string,
        options?: { query?: Record<string, string | number | undefined>; headers?: Record<string, string> },
    ): Promise<T> {
        return this.requestOrThrow<T>("GET", path, options);
    }

    async post<T>(
        path: string,
        body?: unknown,
        options?: { query?: Record<string, string | number | undefined>; headers?: Record<string, string> },
    ): Promise<T> {
        return this.requestOrThrow<T>("POST", path, { ...options, body });
    }

    async put<T>(
        path: string,
        body?: unknown,
        options?: { query?: Record<string, string | number | undefined>; headers?: Record<string, string> },
    ): Promise<T> {
        return this.requestOrThrow<T>("PUT", path, { ...options, body });
    }

    async patch<T>(
        path: string,
        body?: unknown,
        options?: { query?: Record<string, string | number | undefined>; headers?: Record<string, string> },
    ): Promise<T> {
        return this.requestOrThrow<T>("PATCH", path, { ...options, body });
    }

    async del<T = void>(
        path: string,
        options?: { headers?: Record<string, string> },
    ): Promise<T> {
        return this.requestOrThrow<T>("DELETE", path, options);
    }

    async delete<T = void>(
        path: string,
        options?: { headers?: Record<string, string> },
    ): Promise<T> {
        return this.del<T>(path, options);
    }

    /**
     * Perform a request and return the raw `Response` object without parsing.
     * Useful for SSE streaming or binary responses where the caller manages
     * the response body directly.
     */
    async rawRequest(
        method: string,
        path: string,
        options: {
            body?: unknown;
            headers?: Record<string, string>;
        } = {},
    ): Promise<Response> {
        if (this.pendingInitialAuth) await this.pendingInitialAuth;
        await this.ensureToken();
        const url = this.buildUrl(path);
        const headers: Record<string, string> = {
            "Content-Type": "application/json",
            ...runtimeBindingHeaders(),
            ...options.headers,
        };
        if (this.token) {
            headers["Authorization"] = `Bearer ${this.token}`;
        }
        if (this.dpopManager) {
            await this.ensureDPoP();
            headers["DPoP"] = await this.dpopManager.generateProof(method, url);
        }
        const init: RequestInit = { method, headers };
        if (options.body !== undefined) {
            init.body = JSON.stringify(options.body);
        }
        return fetch(url, init);
    }

    // -----------------------------------------------------------------------
    // Private helpers
    // -----------------------------------------------------------------------

    private buildUrl(
        path: string,
        query?: Record<string, string | number | undefined>,
    ): string {
        const url = new URL(`${this.baseUrl}${path}`);
        if (query) {
            for (const [k, v] of Object.entries(query)) {
                if (v !== undefined) url.searchParams.set(k, String(v));
            }
        }
        return url.toString();
    }

    /**
     * Attempt to sign an x402 payment and retry the original request
     * with the `X-PAYMENT` header attached.
     */
    private async handlePayment(
        originalRes: Response,
        url: string,
        init: RequestInit,
    ): Promise<Response> {
        let requirement: PaymentRequirement;
        try {
            // A clone, so the body can still be read for the error if nothing gets paid.
            requirement = (await originalRes.clone().json()) as PaymentRequirement;
        } catch {
            return originalRes;
        }

        const accept = requirement.accepts?.[0];
        if (!accept || !this.signer) return originalRes;

        // Prefer maxAmountRequired (atomic); fall back to price (USD) for older servers
        const priceUsd =
            accept.price != null
                ? parseFloat(accept.price)
                : parseFloat(accept.maxAmountRequired) / 1_000_000; // USDC 6 decimals -> USD
        if (Number.isNaN(priceUsd)) {
            return originalRes;
        }
        if (this.maxAutoPayUsd > 0 && priceUsd > this.maxAutoPayUsd) {
            throw new PaymentRequiredError(
                `Payment of $${priceUsd.toFixed(4)} exceeds auto-pay limit of $${this.maxAutoPayUsd}`,
                requirement,
            );
        }
        if (this.maxAutoPayUsd === 0) {
            throw new PaymentRequiredError(
                `Payment of $${priceUsd.toFixed(4)} required. Enable auto-pay via maxAutoPayUsd config.`,
                requirement,
            );
        }

        const signature = await this.signer.signPayment(accept);

        const paymentPayload = {
            x402Version: requirement.x402Version,
            scheme: accept.scheme,
            network: accept.network,
            payload: signature,
        };

        const retryHeaders = {
            ...(init.headers as Record<string, string>),
            "X-PAYMENT": JSON.stringify(paymentPayload),
        };

        return fetch(url, { ...init, headers: retryHeaders });
    }
}
