import type { HttpClient } from "../core/http";
import type {
    LinkRequiredInfo,
    TokenRequest,
    AgentTokenRequest,
    UserApiKeyTokenRequest,
    GoogleAuthRequest,
    SignupRequest,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    ResetPasswordRequest,
    ResetPasswordResponse,
    TokenResponse,
    TokenExchangeRequest,
    TokenExchangeResponse,
    UserProfileResponse,
    UpdateProfileRequest,
    DeleteAccountRequest,
    ExportDataResponse,
    OneclawResponse,
    PKCEPair,
    UserInfoResponse,
    BuildAuthorizeUrlParams,
    OAuthRevokeRequest,
    OAuthRevokeResponse,
    OAuthConsentRevokeResponse,
} from "../types";

/**
 * Generate a PKCE code_verifier and code_challenge pair (S256).
 *
 * Works in browsers (Web Crypto) and Node 18+ (globalThis.crypto).
 */
export async function generatePKCE(): Promise<PKCEPair> {
    const buf = new Uint8Array(32);
    crypto.getRandomValues(buf);
    const codeVerifier = base64url(buf);

    const digest = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(codeVerifier),
    );
    const codeChallenge = base64url(new Uint8Array(digest));

    return { codeVerifier, codeChallenge };
}

/**
 * Build a full 1Claw OAuth authorize URL with all query parameters.
 *
 * Combine with `generatePKCE()` to implement a complete PKCE flow.
 */
export function buildAuthorizeUrl(
    baseUrl: string,
    params: BuildAuthorizeUrlParams,
): string {
    const url = new URL("/oauth/authorize", baseUrl);
    url.searchParams.set("client_id", params.clientId);
    url.searchParams.set("redirect_uri", params.redirectUri);
    url.searchParams.set("response_type", params.responseType ?? "code");

    if (params.scopes?.length) {
        url.searchParams.set("scope", params.scopes.join(" "));
    }
    if (params.state) {
        url.searchParams.set("state", params.state);
    }
    if (params.codeChallenge) {
        url.searchParams.set("code_challenge", params.codeChallenge);
        url.searchParams.set(
            "code_challenge_method",
            params.codeChallengeMethod ?? "S256",
        );
    }

    return url.toString();
}

function base64url(bytes: Uint8Array): string {
    let binary = "";
    for (const b of bytes) binary += String.fromCharCode(b);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export interface EmailOtpSendRequest {
    email: string;
    platform_app_id?: string;
}

export interface EmailOtpSendResponse {
    status: string;
}

export interface EmailOtpVerifyRequest {
    email: string;
    code: string;
    platform_app_id?: string;
    auto_provision_chains?: string[];
    /** Create an account for an unknown address. Absent or false means sign-in only. */
    allow_signup?: boolean;
    referral_code?: string;
}

/**
 * Response from email-OTP verify and social login. `token` is the session
 * JWT; it is an empty string when `mfa_required` is set (finish at
 * `/v1/auth/mfa/verify` with `mfa_token`) or when `link_required` is set.
 */
export interface EmailOtpVerifyResponse {
    token: string;
    user_id: string;
    org_id: string;
    is_new_user: boolean;
    email: string;
    wallet_address: string | null;
    mfa_required?: boolean;
    mfa_token?: string;
    mfa_method?: string;
    /** Set with a 409 when the user belongs to a different org than the platform app. */
    link_required?: LinkRequiredInfo;
}

export interface SocialLoginRequest {
    provider: string;
    id_token: string;
    auto_provision_chains?: string[];
    /** Required for Discord: the redirect URI used in the OAuth request. */
    oauth_redirect_uri?: string;
    /** Required for Discord: HMAC-signed state (`timestamp.hmac_hex`). */
    oauth_state?: string;
    platform_app_id?: string;
    referral_code?: string;
}

export type SocialLoginResponse = EmailOtpVerifyResponse;

export interface OAuthTokenRequest {
    grant_type?: string;
    code: string;
    client_id: string;
    redirect_uri: string;
    code_verifier?: string;
}

export interface OAuthTokenResponse {
    access_token: string;
    token_type: string;
    expires_in: number;
    refresh_token?: string;
    id_token?: string;
}

/**
 * Auth resource — authenticate users and agents, manage sessions.
 * Successful authentication automatically stores the JWT on the client
 * so subsequent requests are authenticated.
 */
export class AuthResource {
    constructor(private readonly http: HttpClient) {}

    /**
     * Authenticate with email and password.
     * Stores the resulting JWT for subsequent requests.
     */
    async login(
        credentials: TokenRequest,
    ): Promise<OneclawResponse<TokenResponse>> {
        const res = await this.http.request<TokenResponse>(
            "POST",
            "/v1/auth/token",
            { body: credentials },
        );
        if (res.data?.access_token) {
            this.http.setToken(res.data.access_token);
        }
        return res;
    }

    /**
     * Finish a sign-in that returned `mfa_required` with an authenticator
     * code. `mfa_token` is the one the sign-in returned; `code` is a 6-digit
     * TOTP code or a backup code (dashes are ignored). Stores the JWT.
     */
    async mfaVerify(body: {
        mfa_token: string;
        code: string;
    }): Promise<OneclawResponse<TokenResponse>> {
        const res = await this.http.request<TokenResponse>(
            "POST",
            "/v1/auth/mfa/verify",
            { body },
        );
        if (res.data?.access_token) this.http.setToken(res.data.access_token);
        return res;
    }

    /**
     * Start finishing an `mfa_required` sign-in with a passkey. Pass the
     * returned challenge to `navigator.credentials.get`, then call
     * `mfaPasskeyComplete`. The passkey must belong to this site's rpId, so
     * this works on 1claw.co and not on a third-party domain.
     */
    async mfaPasskeyBegin(body: { mfa_token: string }): Promise<
        OneclawResponse<{
            challenge: string;
            rp_id: string;
            timeout: number;
            user_verification: string;
            allow_credentials: { id: string; type: string; transports?: string[] | null }[];
        }>
    > {
        return this.http.request("POST", "/v1/auth/mfa/passkey/begin", { body });
    }

    /**
     * Finish an `mfa_required` sign-in with the passkey assertion. Fields are
     * base64url, as `navigator.credentials.get` returns them. Stores the JWT.
     */
    async mfaPasskeyComplete(body: {
        mfa_token: string;
        credential_id: string;
        authenticator_data: string;
        client_data_json: string;
        signature: string;
    }): Promise<OneclawResponse<TokenResponse>> {
        const res = await this.http.request<TokenResponse>(
            "POST",
            "/v1/auth/mfa/passkey/complete",
            { body },
        );
        if (res.data?.access_token) this.http.setToken(res.data.access_token);
        return res;
    }

    /**
     * Create a new account with email and password.
     * Creates a new organization, returns a JWT, and automatically
     * claims any pending email-based secret shares.
     */
    async signup(
        credentials: SignupRequest,
    ): Promise<OneclawResponse<TokenResponse>> {
        const res = await this.http.request<TokenResponse>(
            "POST",
            "/v1/auth/signup",
            { body: credentials },
        );
        if (res.data?.access_token) {
            this.http.setToken(res.data.access_token);
        }
        return res;
    }

    /**
     * Authenticate an agent using its ID and API key.
     * Stores the resulting JWT for subsequent requests.
     */
    async agentToken(
        credentials: AgentTokenRequest,
    ): Promise<OneclawResponse<TokenResponse>> {
        const res = await this.http.request<TokenResponse>(
            "POST",
            "/v1/auth/agent-token",
            { body: credentials },
        );
        if (res.data?.access_token) {
            this.http.setToken(res.data.access_token);
        }
        return res;
    }

    /**
     * Authenticate with a user API key (prefix `ocv_`).
     * Stores the resulting JWT for subsequent requests.
     */
    async apiKeyToken(
        credentials: UserApiKeyTokenRequest,
    ): Promise<OneclawResponse<TokenResponse>> {
        const res = await this.http.request<TokenResponse>(
            "POST",
            "/v1/auth/api-key-token",
            { body: credentials },
        );
        if (res.data?.access_token) {
            this.http.setToken(res.data.access_token);
        }
        return res;
    }

    /**
     * Authenticate with a Google ID token (OAuth2 flow).
     * Stores the resulting JWT for subsequent requests.
     */
    async google(
        credentials: GoogleAuthRequest,
    ): Promise<OneclawResponse<TokenResponse>> {
        const res = await this.http.request<TokenResponse>(
            "POST",
            "/v1/auth/google",
            { body: credentials },
        );
        if (res.data?.access_token) {
            this.http.setToken(res.data.access_token);
        }
        return res;
    }

    /** Change the current user's password. */
    async changePassword(
        request: ChangePasswordRequest,
    ): Promise<OneclawResponse<void>> {
        return this.http.request<void>("POST", "/v1/auth/change-password", {
            body: request,
        });
    }

    /**
     * Set a password for a platform_oidc user (no current password required).
     * Only works when the user has never set a password before.
     */
    async setPassword(
        request: { password: string; password_confirm: string },
    ): Promise<OneclawResponse<{ message: string }>> {
        return this.http.request<{ message: string }>("POST", "/v1/auth/set-password", {
            body: request,
        });
    }

    /**
     * Request an email change. Sends a verification code to the new email.
     */
    async changeEmail(
        request: { new_email: string },
    ): Promise<OneclawResponse<{ message: string; new_email: string; expires_in_seconds: number }>> {
        return this.http.request<{ message: string; new_email: string; expires_in_seconds: number }>(
            "POST",
            "/v1/auth/change-email",
            { body: request },
        );
    }

    /**
     * Verify an email change with the code sent to the new address.
     */
    async verifyEmailChange(
        request: { code: string },
    ): Promise<OneclawResponse<{ message: string; email: string }>> {
        return this.http.request<{ message: string; email: string }>(
            "POST",
            "/v1/auth/verify-email-change",
            { body: request },
        );
    }

    /**
     * Request a password reset email (email/password accounts only).
     * Always returns a generic success message (no email enumeration).
     */
    async forgotPassword(
        request: ForgotPasswordRequest,
    ): Promise<OneclawResponse<ForgotPasswordResponse>> {
        return this.http.request<ForgotPasswordResponse>(
            "POST",
            "/v1/auth/forgot-password",
            { body: request, skipAuth: true },
        );
    }

    /** Complete password reset using the token from the email. */
    async resetPassword(
        request: ResetPasswordRequest,
    ): Promise<OneclawResponse<ResetPasswordResponse>> {
        return this.http.request<ResetPasswordResponse>(
            "POST",
            "/v1/auth/reset-password",
            { body: request, skipAuth: true },
        );
    }

    /** Revoke the current session token. */
    async logout(): Promise<OneclawResponse<void>> {
        const res = await this.http.request<void>("DELETE", "/v1/auth/token");
        this.http.setToken("");
        return res;
    }

    /** Get the current user's profile. */
    async getMe(): Promise<OneclawResponse<UserProfileResponse>> {
        return this.http.request<UserProfileResponse>("GET", "/v1/auth/me");
    }

    /** Update the current user's profile (display name, marketing opt-in). */
    async updateMe(
        update: UpdateProfileRequest,
    ): Promise<OneclawResponse<UserProfileResponse>> {
        return this.http.request<UserProfileResponse>("PATCH", "/v1/auth/me", {
            body: update,
        });
    }

    /** Delete the current user's account and all associated data. */
    async deleteMe(
        request: DeleteAccountRequest,
        confirm?: string,
    ): Promise<OneclawResponse<void>> {
        return this.http.request<void>("DELETE", "/v1/auth/me", {
            body: request,
            headers: confirm ? { "X-Auth-Confirm": confirm } : undefined,
        });
    }

    /** Export the current user's personal data (GDPR/data-portability). */
    async exportData(
        confirm?: string,
    ): Promise<OneclawResponse<ExportDataResponse>> {
        return this.http.request<ExportDataResponse>(
            "POST",
            "/v1/auth/export-data",
            {
                headers: confirm ? { "X-Auth-Confirm": confirm } : undefined,
            },
        );
    }

    /**
     * Exchange a 1claw subject token for a short-lived OIDC federation JWT
     * (RFC 8693). The returned `access_token` is signed with RS256 and is
     * meant for external relying parties such as Anthropic Workload Identity
     * Federation, GCP STS, AWS STS, etc.
     *
     * If `subjectToken` is omitted, the SDK uses the current client token.
     * The agent must have `federation_enabled = true` and the `audience`
     * must be on its `federation_audiences` allowlist.
     */
    async exchangeFederatedToken(
        request: TokenExchangeRequest,
    ): Promise<OneclawResponse<TokenExchangeResponse>> {
        const subjectToken = request.subjectToken ?? this.http.getToken();
        if (!subjectToken) {
            return {
                data: null,
                error: {
                    type: "invalid_request",
                    message:
                        "exchangeFederatedToken requires either an explicit subjectToken or an authenticated client.",
                },
                meta: { status: 400 },
            };
        }
        const subjectTokenType = subjectToken.startsWith("ocv_")
            ? "urn:1claw:params:oauth:token-type:api-key"
            : "urn:ietf:params:oauth:token-type:jwt";
        const body: Record<string, string> = {
            grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
            subject_token: subjectToken,
            subject_token_type: subjectTokenType,
            audience: request.audience,
        };
        if (request.scope) {
            body.scope = request.scope;
        }
        return this.http.request<TokenExchangeResponse>(
            "POST",
            "/v1/auth/federated-token",
            { body, skipAuth: true },
        );
    }

    /** Send a one-time passcode to an email address (no auth required). */
    async sendEmailOtp(
        params: EmailOtpSendRequest,
    ): Promise<OneclawResponse<EmailOtpSendResponse>> {
        return this.http.request<EmailOtpSendResponse>(
            "POST",
            "/v1/auth/email-otp/send",
            { body: params, skipAuth: true },
        );
    }

    /**
     * Verify an email OTP code. Returns a JWT on success.
     * Stores the resulting token for subsequent requests.
     */
    async verifyEmailOtp(
        params: EmailOtpVerifyRequest,
    ): Promise<OneclawResponse<EmailOtpVerifyResponse>> {
        const res = await this.http.request<EmailOtpVerifyResponse>(
            "POST",
            "/v1/auth/email-otp/verify",
            { body: params, skipAuth: true },
        );
        if (res.data?.token) {
            this.http.setToken(res.data.token);
        }
        return res;
    }

    /**
     * Authenticate via a social provider (Google, Apple, Discord).
     * Stores the resulting JWT for subsequent requests.
     */
    async socialLogin(
        params: SocialLoginRequest,
    ): Promise<OneclawResponse<SocialLoginResponse>> {
        const res = await this.http.request<SocialLoginResponse>(
            "POST",
            "/v1/auth/social-login",
            { body: params, skipAuth: true },
        );
        if (res.data?.token) {
            this.http.setToken(res.data.token);
        }
        return res;
    }

    /** Exchange an OAuth authorization code for tokens (supports PKCE via `code_verifier`). */
    async exchangeOAuthCode(
        params: OAuthTokenRequest,
    ): Promise<OneclawResponse<OAuthTokenResponse>> {
        const body = {
            grant_type: params.grant_type ?? "authorization_code",
            ...params,
        };
        const res = await this.http.request<OAuthTokenResponse>(
            "POST",
            "/v1/oauth/token",
            { body, skipAuth: true },
        );
        if (res.data?.access_token) {
            this.http.setToken(res.data.access_token);
        }
        return res;
    }

    /**
     * Revoke an OAuth access or refresh token (RFC 7009).
     * The token is invalidated immediately and can no longer be used.
     */
    async revokeToken(
        params: OAuthRevokeRequest,
    ): Promise<OneclawResponse<OAuthRevokeResponse>> {
        return this.http.request<OAuthRevokeResponse>(
            "POST",
            "/v1/oauth/revoke",
            { body: params, skipAuth: true },
        );
    }

    /**
     * Revoke OAuth consent for a specific platform app.
     * All active tokens issued to the app are invalidated and the consent record is removed.
     */
    async revokeConsent(
        appId: string,
    ): Promise<OneclawResponse<OAuthConsentRevokeResponse>> {
        return this.http.request<OAuthConsentRevokeResponse>(
            "DELETE",
            `/v1/oauth/consents/${appId}`,
        );
    }

    /**
     * Fetch the authenticated user's profile from the OAuth userinfo endpoint.
     *
     * @param accessToken - Bearer token obtained from `exchangeOAuthCode()`.
     *   Uses the client's current token when omitted.
     */
    async getUserInfo(
        accessToken?: string,
    ): Promise<OneclawResponse<UserInfoResponse>> {
        if (accessToken) {
            return this.http.request<UserInfoResponse>(
                "GET",
                "/v1/oauth/userinfo",
                {
                    skipAuth: true,
                    headers: { Authorization: `Bearer ${accessToken}` },
                },
            );
        }
        return this.http.request<UserInfoResponse>(
            "GET",
            "/v1/oauth/userinfo",
        );
    }

    /** Get effective human factor auth policy for treasury wallet actions. */
    async getHumanFactorAuth(): Promise<
        OneclawResponse<{ policy: Record<string, unknown>; source: string }>
    > {
        return this.http.request("GET", "/v1/auth/human-factor-auth");
    }

    /** Set user-level human factor auth policy. */
    async setHumanFactorAuth(
        policy: Record<string, unknown>,
    ): Promise<OneclawResponse<{ policy: Record<string, unknown>; source: string }>> {
        return this.http.request("PUT", "/v1/auth/human-factor-auth", { body: { policy } });
    }
}
