import type { HttpClient } from "../core/http";
import {
    openSse,
    readSseEvents,
    type OtelStreamEvent,
    type OtelStreamOptions,
    type OtelSummary,
    type OtelThreat,
    type OtelTopology,
} from "./otel";
import type {
    ApprovalListResponse,
    CreatePlatformAppRequest,
    UpdatePlatformAppRequest,
    PlatformAppResponse,
    PlatformAppCreatedResponse,
    PlatformAppListResponse,
    CreateTemplateRequest,
    TemplateResponse,
    TemplateListResponse,
    FleetSummaryResponse,
    ListFleetAgentsResponse,
    BulkPatchFleetResponse,
    FleetRolloutRequest,
    FleetRolloutResponse,
    PauseFleetResponse,
    UpsertPlatformUserRequest,
    PlatformUserResponse,
    PlatformConnectedUserListResponse,
    BootstrapRequest,
    BootstrapResponse,
    ReissueClaimRequest,
    ReissueClaimResponse,
    ConnectedAppListResponse,
    ClaimPreviewResponse,
    ClaimRedeemResponse,
    RotatePlatformKeyRequest,
    RotatePlatformKeyResponse,
    MarketplaceResponse,
    GrantResourcesRequest,
    GrantResourcesResponse,
    GrantListResponse,
    UpdateConnectionDelegationRequest,
    OneclawResponse,
    AppUsageReport,
} from "../types";

export interface CreateSpendPolicyRequest {
    user_id?: string;
    to_allowlist?: string[];
    to_denylist?: string[];
    max_value_per_tx_eth?: string;
    daily_limit_eth?: string;
    allowed_chains?: string[];
    allowed_tokens?: string[];
    max_transactions_per_day?: number;
    inference_allowance_usd?: string;
    inference_reserved_pct?: number;
    inference_hard_stop?: boolean;
    inference_allowance_mode?: string;
    max_request_cost_usd?: string;
}

export interface SpendPolicyResponse {
    id: string;
    platform_app_id: string;
    user_id?: string;
    to_allowlist?: string[];
    to_denylist?: string[];
    max_value_per_tx_eth?: string;
    daily_limit_eth?: string;
    allowed_chains?: string[];
    allowed_tokens?: string[];
    max_transactions_per_day?: number;
    inference_allowance_usd?: string;
    inference_reserved_pct?: number;
    inference_hard_stop?: boolean;
    inference_allowance_mode?: string;
    max_request_cost_usd?: string;
    created_at: string;
    updated_at: string;
}

export interface SiweChallengeRequest {
    domain?: string;
}

export interface SiweChallengeResponse {
    nonce: string;
    expires_in: number;
    domain: string;
}

export interface ClaimStatusResponse {
    status: string;
    redeemed_at?: string;
}

export interface ConnectionDetailResponse {
    connection_id: string;
    user_id: string;
    status: string;
    entitlement_status: string;
    /** Tier granted to end-user org when billing_model is platform_pays. */
    provisioned_tier?: string | null;
    wallet_address?: string;
    vault_ids: string[];
    agent_ids: string[];
    runtime_ids?: string[];
    automation_ids?: string[];
    claimed_at?: string;
    claim: ClaimStatusResponse;
}

export interface CreateConnectionRuntimeRequest {
    name: string;
    agent_id?: string;
    template?: string;
    preset?: string;
    env_public?: Record<string, unknown>;
    idle_timeout_secs?: number;
    expose_http?: boolean;
    slug?: string;
    inbound_auth?: "api_key" | "jwt" | "public";
    /** At most 8192 bytes, no NUL bytes. */
    startup_command?: string;
    /** Keep one instance alive while running (no scale to zero). Needs a preset with at least 1 vCPU. */
    keep_warm?: boolean;
    /** Persistent folder at `/data` that survives restarts and redeploys. Paid plans; preset with at least 1 vCPU. */
    persistent_volume?: boolean;
}

/**
 * Fields an app may change on a runtime it created for a connection. The
 * image, source repo and shell settings are the end user's to change.
 * `keep_warm` and `persistent_volume` take effect at the next start.
 */
export interface UpdateConnectionRuntimeRequest {
    name?: string;
    env_public?: Record<string, unknown>;
    idle_timeout_secs?: number;
    /** At most 8192 bytes, no NUL bytes. */
    startup_command?: string;
    expose_http?: boolean;
    slug?: string;
    inbound_auth?: "api_key" | "jwt" | "public";
    keep_warm?: boolean;
    /** Turning it off keeps the files until the runtime is deleted. */
    persistent_volume?: boolean;
}

export interface ConnectionRuntimeResponse {
    id: string;
    agent_id: string;
    name: string;
    template?: string;
    preset: string;
    provider: string;
    status: string;
    keep_warm?: boolean;
    persistent_volume?: boolean;
    /** When the running image last changed. A runtime keeps its image until restarted. */
    image_updated_at?: string;
    /**
     * True when a newer image has been seen for the image this runtime is on,
     * so a restart would move it to the newer one. Nothing restarts it for you.
     */
    outdated?: boolean;
}

export interface ConnectionRuntimeLogsResponse {
    entries: Array<{ timestamp?: string | null; message: string }>;
}

export interface ConnectionAgentChatRequest {
    message: string;
    conversation_id?: string;
    mode?: string;
    model?: string;
    provider?: string;
    system_prompt?: string;
    /** Alias for system_prompt (OpenAI-style). */
    system?: string;
    messages?: Array<{ role: string; content: string }>;
}

export interface CreateConnectionPendingApprovalRequest {
    agent_id?: string;
    policy_id?: string;
    action?: string;
    action_payload: Record<string, unknown>;
    summary?: string;
}

export interface CreateConnectionPendingApprovalResponse {
    pending_approval_id: string;
    required_approvals: number;
    current_approvals: number;
    expires_at: string;
    status: string;
    message: string;
}

export interface InspectContentRequest {
    content: string;
    context?: "input" | "output";
}

export interface InspectContentResponse {
    safe: boolean;
    verdict: "clean" | "malicious";
    threat_count: number;
    threats: Array<{ type: string; pattern: string; severity: string }>;
    unicode_normalized?: boolean;
    normalized_content?: string;
}

export interface PlatformWebhookInfoResponse {
    app_id: string;
    webhook_configured: boolean;
    webhook_url_host?: string;
    platform_events: string[];
    org_webhooks_note: string;
}

export interface DecideConnectionPendingApprovalRequest {
    decision: "approve" | "reject" | "approved" | "rejected";
    payload_hash: string;
    reason?: string;
    credential_type?: string;
}

export interface DecideConnectionApprovalRequest {
    decision: "approved" | "rejected" | "approve" | "reject";
    reason?: string;
}

export interface ConnectionUsageResponse {
    connection_id: string;
    period: string;
    inference_spent_usd: string;
}

export interface EntitlementEvaluationResponse {
    id: string;
    status: string;
    watch_kind: string;
    chain: string;
    holder_address: string;
    last_value_raw?: string;
    last_checked_at?: string;
}

export interface EntitlementsListResponse {
    evaluations: EntitlementEvaluationResponse[];
}

export interface TemplatePreviewRequest {
    parameters?: Record<string, unknown>;
    subject?: {
        user_id?: string;
        external_subject?: string;
        wallet_address?: string;
        email?: string;
    };
}

export interface TemplatePreviewResponse {
    resolved_spec: Record<string, unknown>;
}

export interface InferenceBudgetResponse {
    allowance_usd: string;
    spent_usd: string;
    remaining_usd: string;
    reserved_pct: number;
    max_request_cost_usd: string;
    period_end: string;
    connection_id?: string;
}

export interface ConnectionSigningKeyPublic {
    chain: string;
    address: string;
    public_key: string;
    curve: string;
}

export interface ConnectionSigningKeyListResponse {
    agent_id: string;
    keys: ConnectionSigningKeyPublic[];
}

export interface ConnectionSigningKeyDetailResponse {
    agent_id: string;
    chain: string;
    address: string;
    public_key: string;
    curve: string;
}

export interface SpendPolicyListResponse {
    policies: SpendPolicyResponse[];
}

export interface UpdateTemplateRequest {
    name?: string;
    description?: string;
    spec?: Record<string, unknown>;
    is_active?: boolean;
}

export interface PlatformAuditEvent {
    id: string;
    action: string;
    actor_id: string;
    resource_type?: string;
    resource_id?: string;
    metadata?: Record<string, unknown>;
    created_at: string;
}

export interface PlatformAuditResponse {
    events: PlatformAuditEvent[];
    total: number;
}

export interface PlatformRuntimesResponse {
    runtimes: Array<Record<string, unknown>>;
}

export interface PlatformAutomationsResponse {
    automations: Array<Record<string, unknown>>;
}

export interface PlatformAppStatsResponse {
    total_connections: number;
    active_connections: number;
    claimed_connections: number;
    total_bootstraps: number;
    total_grants: number;
}

export interface RotateWebhookSecretResponse {
    webhook_secret: string;
}

export interface PlatformAppDeleteResponse {
    deleted: boolean;
    soft_delete: boolean;
    slug_released: boolean;
    former_slug: string;
}

export interface TransferPlatformAppOwnershipRequest {
    target_org_id?: string;
    target_user_email?: string;
}

export interface TransferPlatformAppOwnershipResponse {
    app_id: string;
    former_org_id: string;
    new_org_id: string;
    message: string;
}

export interface ConnectionSpendPolicyResponse {
    policy: SpendPolicyResponse | null;
}

/**
 * Platform API — build multi-tenant apps on top of 1Claw.
 * Manage platform apps, templates, user provisioning, and bootstrapping.
 */

/** A browser access request as the requesting platform app sees it. */
export interface BrowserAccessRequestStatus {
    request_id: string;
    connection_id: string;
    status: "pending" | "approved" | "denied" | "expired";
    /** Once approved: the runtime pairing, created site logins and rotations. */
    result: Record<string, unknown> | null;
    created_at: string;
    expires_at: string;
    decided_at: string | null;
}

/** A browser runtime pairing request as the requesting platform app sees it. */
export interface RuntimePairRequestStatus {
    request_id: string;
    connection_id: string;
    runtime_id: string;
    status: "pending" | "approved" | "denied" | "expired";
    created_at: string;
    expires_at: string;
    decided_at: string | null;
}

/** An approval request as the requesting platform app sees it. */
export interface ApprovalRequestStatus {
    request_id: string;
    connection_id: string;
    action: string;
    summary: string;
    status: "pending" | "approved" | "denied" | "expired";
    created_at: string;
    expires_at: string;
    decided_at: string | null;
    consumed_at: string | null;
}

/** A job grant as the platform app sees it. The token is returned once, at creation. */
export interface JobGrant {
    grant_id: string;
    connection_id: string;
    vault_id: string;
    paths: string[];
    permissions: Array<"read" | "write">;
    label: string | null;
    /** Metadata keys the holder may set on a write. */
    metadata_keys: string[];
    status: "active" | "expired" | "revoked";
    reads_left: number;
    writes_left: number;
    created_at: string;
    expires_at: string;
    revoked_at: string | null;
}

/** A reveal request as the requesting platform app sees it. It never includes the value. */
export interface RevealRequestStatus {
    request_id: string;
    connection_id: string;
    vault_id: string;
    path: string;
    status: "pending" | "revealed" | "denied" | "expired";
    created_at: string;
    expires_at: string;
    decided_at: string | null;
}

/** A delegation request as the requesting platform app sees it. */
export interface DelegationRequestStatus {
    request_id: string;
    connection_id: string;
    status: "pending" | "approved" | "denied" | "expired";
    scopes: string[];
    created_at: string;
    expires_at: string;
    decided_at: string | null;
}

export class PlatformResource {
    constructor(private readonly http: HttpClient) {}

    /** Create a new platform app. Returns the app record and a one-time API key. */
    async createApp(
        data: CreatePlatformAppRequest,
    ): Promise<OneclawResponse<PlatformAppCreatedResponse>> {
        return this.http.request<PlatformAppCreatedResponse>(
            "POST",
            "/v1/platform/apps",
            { body: data },
        );
    }

    /** List all platform apps in the current organization. */
    async listApps(): Promise<OneclawResponse<PlatformAppListResponse>> {
        return this.http.request<PlatformAppListResponse>(
            "GET",
            "/v1/platform/apps",
        );
    }

    /** Fetch a single platform app by ID. */
    async getApp(
        appId: string,
    ): Promise<OneclawResponse<PlatformAppResponse>> {
        return this.http.request<PlatformAppResponse>(
            "GET",
            `/v1/platform/apps/${appId}`,
        );
    }

    /** Update a platform app's settings. */
    async updateApp(
        appId: string,
        data: UpdatePlatformAppRequest,
    ): Promise<OneclawResponse<PlatformAppResponse>> {
        return this.http.request<PlatformAppResponse>(
            "PATCH",
            `/v1/platform/apps/${appId}`,
            { body: data },
        );
    }

    /** Soft-delete a platform app and release its slug. */
    async deleteApp(
        appId: string,
    ): Promise<OneclawResponse<PlatformAppDeleteResponse>> {
        return this.http.request<PlatformAppDeleteResponse>(
            "DELETE",
            `/v1/platform/apps/${appId}`,
        );
    }

    /** Transfer app ownership to another organization (step-up auth required). */
    async transferAppOwnership(
        appId: string,
        body: TransferPlatformAppOwnershipRequest,
        options?: { confirmToken?: string },
    ): Promise<OneclawResponse<TransferPlatformAppOwnershipResponse>> {
        return this.http.request<TransferPlatformAppOwnershipResponse>(
            "POST",
            `/v1/platform/apps/${appId}/transfer-ownership`,
            {
                body,
                headers: options?.confirmToken
                    ? { "X-Auth-Confirm": options.confirmToken }
                    : undefined,
            },
        );
    }

    /** Rotate a platform app's API key. Returns the new one-time key. */
    async rotateKey(
        appId: string,
        data?: RotatePlatformKeyRequest,
    ): Promise<OneclawResponse<RotatePlatformKeyResponse>> {
        return this.http.request<RotatePlatformKeyResponse>(
            "POST",
            `/v1/platform/apps/${appId}/rotate-key`,
            { body: data ?? {} },
        );
    }

    /** Rotate a platform app's webhook signing secret. Returns the new secret (one-time). */
    async rotateWebhookSecret(
        appId: string,
    ): Promise<OneclawResponse<RotateWebhookSecretResponse>> {
        return this.http.request<RotateWebhookSecretResponse>(
            "POST",
            `/v1/platform/apps/${appId}/rotate-webhook-secret`,
        );
    }

    /** Get aggregate statistics for a platform app (connections, bootstraps, grants). */
    async getAppStats(
        appId: string,
    ): Promise<OneclawResponse<PlatformAppStatsResponse>> {
        return this.http.request<PlatformAppStatsResponse>(
            "GET",
            `/v1/platform/apps/${appId}/stats`,
        );
    }

    /** Browse the public platform marketplace (no auth required). */
    async marketplace(
        params?: { page?: number; per_page?: number; q?: string; category?: string },
    ): Promise<OneclawResponse<MarketplaceResponse>> {
        return this.http.request<MarketplaceResponse>(
            "GET",
            "/v1/platform/marketplace",
            { query: params as Record<string, string | number | undefined>, skipAuth: true },
        );
    }

    /** Create a template for a platform app. */
    async createTemplate(
        appId: string,
        data: CreateTemplateRequest,
    ): Promise<OneclawResponse<TemplateResponse>> {
        return this.http.request<TemplateResponse>(
            "POST",
            `/v1/platform/apps/${appId}/templates`,
            { body: data },
        );
    }

    /** List all templates for a platform app. */
    async listTemplates(
        appId: string,
    ): Promise<OneclawResponse<TemplateListResponse>> {
        return this.http.request<TemplateListResponse>(
            "GET",
            `/v1/platform/apps/${appId}/templates`,
        );
    }

    /** Get a single bootstrap template by ID. */
    async getTemplate(
        appId: string,
        templateId: string,
    ): Promise<OneclawResponse<TemplateResponse>> {
        return this.http.request<TemplateResponse>(
            "GET",
            `/v1/platform/apps/${appId}/templates/${templateId}`,
        );
    }

    // ── Fleets ────────────────────────────────────────────────────────
    //
    // Every agent one template provisioned, as one cohort. Each of these
    // applies to all of them at once, which is the point and also the hazard:
    // nobody reviews a fleet request per agent.

    /**
     * Fleet summary: how many agents the template provisioned, how they split
     * across the versions they were built from, and how many a previous
     * rollout declined to touch.
     */
    async getFleet(
        appId: string,
        templateId: string,
    ): Promise<OneclawResponse<FleetSummaryResponse>> {
        return this.http.request<FleetSummaryResponse>(
            "GET",
            `/v1/platform/apps/${appId}/fleets/${templateId}`,
        );
    }

    /** List the agents in a fleet. */
    async listFleetAgents(
        appId: string,
        templateId: string,
        params?: { limit?: number; offset?: number },
    ): Promise<OneclawResponse<ListFleetAgentsResponse>> {
        const q = new URLSearchParams();
        if (params?.limit !== undefined) q.set("limit", String(params.limit));
        if (params?.offset !== undefined) q.set("offset", String(params.offset));
        const qs = q.toString();
        return this.http.request<ListFleetAgentsResponse>(
            "GET",
            `/v1/platform/apps/${appId}/fleets/${templateId}/agents${qs ? `?${qs}` : ""}`,
        );
    }

    /**
     * Apply one patch to every agent in the cohort.
     *
     * The allowlist is narrower than a single-agent patch: guardrails and
     * capability flags (`intents_api_enabled`, `execution_intents_enabled`)
     * are refused, because changing them for a thousand agents in one request
     * is a thousand decisions nobody made individually. Read the current
     * allowlist from `getFleet().bulk_patchable_fields` rather than hard-coding
     * it. A field outside it returns 400 naming the field, and refuses the
     * whole patch rather than applying it in part.
     */
    async bulkPatchFleet(
        appId: string,
        templateId: string,
        patch: Record<string, unknown>,
    ): Promise<OneclawResponse<BulkPatchFleetResponse>> {
        return this.http.request<BulkPatchFleetResponse>(
            "POST",
            `/v1/platform/apps/${appId}/fleets/${templateId}/bulk-patch`,
            { body: { patch } },
        );
    }

    /**
     * Bring the cohort up to the template's current version.
     *
     * An agent changed outside fleet control is skipped rather than corrected —
     * someone changed it for a reason, and a rollout that overwrites that
     * reason at cohort scale destroys a thousand of them at once. `force: true`
     * overrides the skip but still cannot carry a guardrail or a capability
     * flag. `dry_run: true` reports the plan, claims no job, and so never
     * blocks the real rollout that follows it.
     *
     * Only one rollout may run per template at a time; a second returns 409.
     */
    async rolloutFleet(
        appId: string,
        templateId: string,
        options: FleetRolloutRequest = {},
    ): Promise<OneclawResponse<FleetRolloutResponse>> {
        return this.http.request<FleetRolloutResponse>(
            "POST",
            `/v1/platform/apps/${appId}/fleets/${templateId}/rollout`,
            { body: options },
        );
    }

    /**
     * Deactivate every agent in the cohort. The blast radius is the point:
     * this exists for the moment an operator needs a thousand agents to stop.
     */
    async pauseFleet(
        appId: string,
        templateId: string,
    ): Promise<OneclawResponse<PauseFleetResponse>> {
        return this.http.request<PauseFleetResponse>(
            "POST",
            `/v1/platform/apps/${appId}/fleets/${templateId}/pause`,
            { body: {} },
        );
    }

    /**
     * Upsert (create or match) a platform user via token exchange or email.
     *
     * When the user exists in a different org, the API returns 409 with a
     * `link_required` payload containing an OAuth authorize URL. This method
     * treats 409 as a successful typed response so callers can branch on
     * `result.data?.link_required`.
     */
    async upsertUser(
        data: UpsertPlatformUserRequest,
    ): Promise<OneclawResponse<PlatformUserResponse>> {
        return this.http.request<PlatformUserResponse>(
            "POST",
            "/v1/platform/users/upsert",
            { body: data, acceptStatuses: [409] },
        );
    }

    /** List connected users for a platform app. */
    async listUsers(
        appId: string,
    ): Promise<OneclawResponse<PlatformConnectedUserListResponse>> {
        return this.http.request<PlatformConnectedUserListResponse>(
            "GET",
            `/v1/platform/apps/${appId}/users`,
        );
    }

    /** Bootstrap a connected user with vaults, agents, and policies from a template. */
    async bootstrapUser(
        connectionId: string,
        data: BootstrapRequest,
    ): Promise<OneclawResponse<BootstrapResponse>> {
        return this.http.request<BootstrapResponse>(
            "POST",
            `/v1/platform/connections/${connectionId}/bootstrap`,
            { body: data },
        );
    }

    /** List apps connected to the calling user (user-side view). */
    async listConnectedApps(): Promise<OneclawResponse<ConnectedAppListResponse>> {
        return this.http.request<ConnectedAppListResponse>(
            "GET",
            "/v1/platform/connected-apps",
        );
    }

    /** Reissue a claim URL for an existing bootstrapped connection (no re-provisioning). */
    async reissueClaim(
        connectionId: string,
        data?: ReissueClaimRequest,
    ): Promise<OneclawResponse<ReissueClaimResponse>> {
        return this.http.request<ReissueClaimResponse>(
            "POST",
            `/v1/platform/connections/${connectionId}/reissue-claim`,
            { body: data ?? {} },
        );
    }

    /** Disconnect from a platform app. */
    async disconnectApp(connectionId: string): Promise<OneclawResponse<void>> {
        return this.http.request<void>(
            "DELETE",
            `/v1/platform/connected-apps/${connectionId}`,
        );
    }

    /** Preview a claim token (public, no auth required). */
    async claimPreview(token: string): Promise<OneclawResponse<ClaimPreviewResponse>> {
        return this.http.request<ClaimPreviewResponse>(
            "GET",
            `/v1/platform/claim/${encodeURIComponent(token)}`,
            { skipAuth: true },
        );
    }

    /** Redeem a claim token to claim bootstrapped resources (public, no auth required). */
    async claimRedeem(token: string): Promise<OneclawResponse<ClaimRedeemResponse>> {
        return this.http.request<ClaimRedeemResponse>(
            "POST",
            `/v1/platform/claim/${encodeURIComponent(token)}`,
            { skipAuth: true },
        );
    }

    /** Create a spend policy for a platform app. */
    async createSpendPolicy(
        appId: string,
        body: CreateSpendPolicyRequest,
    ): Promise<OneclawResponse<SpendPolicyResponse>> {
        return this.http.request<SpendPolicyResponse>(
            "POST",
            `/v1/platform/apps/${appId}/spend-policies`,
            { body },
        );
    }

    /** List spend policies for a platform app. */
    async listSpendPolicies(
        appId: string,
    ): Promise<OneclawResponse<SpendPolicyListResponse>> {
        return this.http.request<SpendPolicyListResponse>(
            "GET",
            `/v1/platform/apps/${appId}/spend-policies`,
        );
    }

    /** Get a single spend policy by ID (platform org human JWT). */
    async getSpendPolicy(
        appId: string,
        policyId: string,
    ): Promise<OneclawResponse<SpendPolicyResponse>> {
        return this.http.request<SpendPolicyResponse>(
            "GET",
            `/v1/platform/apps/${appId}/spend-policies/${policyId}`,
        );
    }

    /** Effective spend policy for a connection (`plt_` auth). */
    async getConnectionSpendPolicy(
        connectionId: string,
    ): Promise<OneclawResponse<ConnectionSpendPolicyResponse>> {
        return this.http.request<ConnectionSpendPolicyResponse>(
            "GET",
            `/v1/platform/connections/${connectionId}/spend-policy`,
        );
    }

    /** Approvals for a connected user (`plt_` auth). */
    async listConnectionApprovals(
        connectionId: string,
        params?: {
            status?: "pending" | "approved" | "denied";
            risk_tier?: number;
            limit?: number;
            offset?: number;
        },
    ): Promise<OneclawResponse<ApprovalListResponse>> {
        return this.http.request<ApprovalListResponse>(
            "GET",
            `/v1/platform/connections/${connectionId}/approvals`,
            { query: params as Record<string, string | number | undefined> },
        );
    }

    /** Single approval for a connection (`plt_` auth). */
    async getConnectionApproval(
        connectionId: string,
        approvalId: string,
    ): Promise<OneclawResponse<ApprovalListResponse["approvals"][number]>> {
        return this.http.request(
            "GET",
            `/v1/platform/connections/${connectionId}/approvals/${approvalId}`,
        );
    }

    /** Pending consensus approvals for a connection (`plt_` auth). */
    async listConnectionPendingApprovals(
        connectionId: string,
        params?: { status?: string; limit?: number; offset?: number },
    ): Promise<
        OneclawResponse<{
            pending_approvals: Array<{
                id: string;
                action_payload: Record<string, unknown>;
                payload_hash: string;
                status: string;
            }>;
            total: number;
        }>
    > {
        return this.http.request(
            "GET",
            `/v1/platform/connections/${connectionId}/pending-approvals`,
            { query: params as Record<string, string | number | undefined> },
        );
    }

    /** Create a pending consensus approval for a connection agent (`plt_` auth). */
    async createConnectionPendingApproval(
        connectionId: string,
        body: CreateConnectionPendingApprovalRequest,
    ): Promise<OneclawResponse<CreateConnectionPendingApprovalResponse>> {
        return this.http.request<CreateConnectionPendingApprovalResponse>(
            "POST",
            `/v1/platform/connections/${connectionId}/pending-approvals`,
            { body, acceptStatuses: [202] },
        );
    }

    /** Single pending consensus approval for a connection (`plt_` auth). */
    async getConnectionPendingApproval(
        connectionId: string,
        approvalId: string,
    ): Promise<OneclawResponse<Record<string, unknown>>> {
        return this.http.request(
            "GET",
            `/v1/platform/connections/${connectionId}/pending-approvals/${approvalId}`,
        );
    }

    /** Vote on a pending consensus approval (`plt_` auth). */
    async decideConnectionPendingApproval(
        connectionId: string,
        approvalId: string,
        body: DecideConnectionPendingApprovalRequest,
    ): Promise<OneclawResponse<Record<string, unknown>>> {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/pending-approvals/${approvalId}/decide`,
            { body },
        );
    }

    /** Decide a mobile approval for a connection (`plt_` auth). */
    async decideConnectionApproval(
        connectionId: string,
        approvalId: string,
        body: DecideConnectionApprovalRequest,
    ): Promise<OneclawResponse<Record<string, unknown>>> {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/approvals/${approvalId}/decide`,
            { body },
        );
    }

    /** Platform webhook catalog (`plt_` or user JWT). */
    async getPlatformWebhooks(
        appId: string,
    ): Promise<OneclawResponse<PlatformWebhookInfoResponse>> {
        return this.http.request<PlatformWebhookInfoResponse>(
            "GET",
            `/v1/platform/apps/${appId}/webhooks`,
        );
    }

    /** Create a Cloud Runtime for an agent on a connection (`plt_` auth). */
    async createConnectionRuntime(
        connectionId: string,
        body: CreateConnectionRuntimeRequest,
    ): Promise<OneclawResponse<ConnectionRuntimeResponse>> {
        return this.http.request<ConnectionRuntimeResponse>(
            "POST",
            `/v1/platform/connections/${connectionId}/runtimes`,
            { body, acceptStatuses: [201] },
        );
    }

    /** Get a runtime provisioned on a connection (`plt_` auth). */
    async getConnectionRuntime(
        connectionId: string,
        runtimeId: string,
    ): Promise<OneclawResponse<ConnectionRuntimeResponse>> {
        return this.http.request<ConnectionRuntimeResponse>(
            "GET",
            `/v1/platform/connections/${connectionId}/runtimes/${runtimeId}`,
        );
    }

    /**
     * Update a runtime provisioned on a connection (`plt_` auth). Only the
     * fields in `UpdateConnectionRuntimeRequest` are changeable by the app.
     */
    async updateConnectionRuntime(
        connectionId: string,
        runtimeId: string,
        body: UpdateConnectionRuntimeRequest,
    ): Promise<OneclawResponse<ConnectionRuntimeResponse>> {
        return this.http.request<ConnectionRuntimeResponse>(
            "PATCH",
            `/v1/platform/connections/${connectionId}/runtimes/${runtimeId}`,
            { body },
        );
    }

    /**
     * Start a stopped or failed connection runtime (`plt_` auth). Answers 202
     * (`meta.status`) while the runtime is still starting.
     */
    async startConnectionRuntime(
        connectionId: string,
        runtimeId: string,
    ): Promise<OneclawResponse<ConnectionRuntimeResponse>> {
        return this.http.request<ConnectionRuntimeResponse>(
            "POST",
            `/v1/platform/connections/${connectionId}/runtimes/${runtimeId}/start`,
        );
    }

    /** Stop a connection runtime (`plt_` auth). */
    async stopConnectionRuntime(
        connectionId: string,
        runtimeId: string,
    ): Promise<OneclawResponse<ConnectionRuntimeResponse>> {
        return this.http.request<ConnectionRuntimeResponse>(
            "POST",
            `/v1/platform/connections/${connectionId}/runtimes/${runtimeId}/stop`,
        );
    }

    /**
     * Delete a connection runtime (`plt_` auth). Stops it first and deletes
     * its persistent volume contents, if any. Answers 204.
     */
    async deleteConnectionRuntime(
        connectionId: string,
        runtimeId: string,
    ): Promise<OneclawResponse<void>> {
        return this.http.request<void>(
            "DELETE",
            `/v1/platform/connections/${connectionId}/runtimes/${runtimeId}`,
        );
    }

    /** Restart a connection runtime (`plt_` auth). May answer 202 while starting. */
    async restartConnectionRuntime(
        connectionId: string,
        runtimeId: string,
    ): Promise<OneclawResponse<ConnectionRuntimeResponse>> {
        return this.http.request<ConnectionRuntimeResponse>(
            "POST",
            `/v1/platform/connections/${connectionId}/runtimes/${runtimeId}/restart`,
        );
    }

    /**
     * Recent sanitized log lines for a connection runtime (`plt_` auth). No
     * password step-up; every read is audited in the end user's org.
     */
    async getConnectionRuntimeLogs(
        connectionId: string,
        runtimeId: string,
        opts?: { tail?: number },
    ): Promise<OneclawResponse<ConnectionRuntimeLogsResponse>> {
        return this.http.request<ConnectionRuntimeLogsResponse>(
            "GET",
            `/v1/platform/connections/${connectionId}/runtimes/${runtimeId}/logs`,
            { query: { tail: opts?.tail } },
        );
    }

    // -----------------------------------------------------------------------
    // Control-plane telemetry for one connection's agents (`plt_` auth)
    // -----------------------------------------------------------------------

    /** Topology restricted to what the connection's agents reach (`plt_` auth). */
    async getConnectionOtelTopology(connectionId: string): Promise<OneclawResponse<OtelTopology>> {
        return this.http.request<OtelTopology>(
            "GET",
            `/v1/platform/connections/${connectionId}/otel/topology`,
        );
    }

    /** Threats on the connection's agents, highest blast radius first (`plt_` auth). */
    async getConnectionOtelThreats(
        connectionId: string,
        state: "open" | "all" = "open",
    ): Promise<OneclawResponse<OtelThreat[]>> {
        return this.http.request<OtelThreat[]>(
            "GET",
            `/v1/platform/connections/${connectionId}/otel/threats`,
            { query: { state } },
        );
    }

    /** Posture score and counts over the connection's agents (`plt_` auth). */
    async getConnectionOtelSummary(connectionId: string): Promise<OneclawResponse<OtelSummary>> {
        return this.http.request<OtelSummary>(
            "GET",
            `/v1/platform/connections/${connectionId}/otel/summary`,
        );
    }

    /**
     * Live signals for the connection's agents as an async iterator (`plt_`
     * auth). Same protocol as `client.otel.stream()`; signals with no agent
     * are never emitted here. Slots are counted per platform app (five).
     */
    async *connectionOtelStream(
        connectionId: string,
        opts: OtelStreamOptions = {},
    ): AsyncGenerator<OtelStreamEvent> {
        const res = await openSse(
            this.http,
            `/v1/platform/connections/${connectionId}/otel/stream`,
            opts,
        );
        yield* readSseEvents(res);
    }

    /** Begin WebAuthn passkey enrollment for a connected end-user (`plt_` auth). */
    async connectionPasskeyEnrollBegin(
        connectionId: string,
    ): Promise<OneclawResponse<Record<string, unknown>>> {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/passkeys/enroll/begin`,
        );
    }

    /** Complete WebAuthn passkey enrollment for a connected end-user (`plt_` auth). */
    async connectionPasskeyEnrollComplete(
        connectionId: string,
        body: Record<string, unknown>,
    ): Promise<OneclawResponse<Record<string, unknown>>> {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/passkeys/enroll/complete`,
            { body, acceptStatuses: [201] },
        );
    }

    /** Chat with an agent provisioned on a connection (`plt_` auth). */
    async connectionAgentChat(
        connectionId: string,
        agentId: string,
        body: ConnectionAgentChatRequest,
    ): Promise<OneclawResponse<Record<string, unknown>>> {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/agents/${agentId}/chat`,
            { body },
        );
    }

    /** List signing keys for a connection agent (`plt_` auth). Public metadata only. */
    async listConnectionSigningKeys(
        connectionId: string,
        agentId?: string,
    ): Promise<OneclawResponse<ConnectionSigningKeyListResponse>> {
        const query = agentId ? { agent_id: agentId } : undefined;
        return this.http.request<ConnectionSigningKeyListResponse>(
            "GET",
            `/v1/platform/connections/${connectionId}/signing-keys`,
            { query: query as Record<string, string | undefined> },
        );
    }

    /** Get a signing key for a connection agent by chain (`plt_` auth). Public metadata only. */
    async getConnectionSigningKey(
        connectionId: string,
        chain: string,
        agentId?: string,
    ): Promise<OneclawResponse<ConnectionSigningKeyDetailResponse>> {
        const query = agentId ? { agent_id: agentId } : undefined;
        return this.http.request<ConnectionSigningKeyDetailResponse>(
            "GET",
            `/v1/platform/connections/${connectionId}/signing-keys/${encodeURIComponent(chain)}`,
            { query: query as Record<string, string | undefined> },
        );
    }

    /** Deactivate a signing key for a connection agent (`plt_` auth). */
    async deactivateConnectionSigningKey(
        connectionId: string,
        chain: string,
        agentId?: string,
    ): Promise<OneclawResponse<void>> {
        const query = agentId ? { agent_id: agentId } : undefined;
        return this.http.request<void>(
            "DELETE",
            `/v1/platform/connections/${connectionId}/signing-keys/${encodeURIComponent(chain)}`,
            { query: query as Record<string, string | undefined> },
        );
    }

    /**
     * Add agents to a connection that has already been bootstrapped
     * (`plt_` auth).
     *
     * Bootstrap refuses a second run with a 409, because it also creates the
     * vault, the policies and the plan tier. This applies only the agent part
     * of a template: its `agents` and their per-agent `signing_keys`, `eoa`
     * and `runtime`. New agents attach to the vault the connection already
     * has.
     *
     * Configuration comes from a template rather than from fields here so the
     * agent portion of a spec has one reader, shared with bootstrap.
     *
     * Capped per connection by `max_agents_per_connection` on the app, and the
     * whole batch is checked first, so a template that would overshoot is
     * refused rather than partly applied.
     *
     * One agent per call. A template declaring more than one is refused with
     * 400; split it and call once per agent.
     */
    async addConnectionAgents(
        connectionId: string,
        body: {
            template_id: string;
            /** Substituted into the spec as `{{params.*}}`, as at bootstrap. */
            params?: Record<string, unknown>;
        },
    ): Promise<
        OneclawResponse<{
            connection_id: string;
            agent_ids: string[];
            /** The first agent's key. Prefer `agent_api_keys`. */
            agent_api_key?: string;
            /**
             * The created agent and its one-time key. Exactly one entry.
             *
             * Provisioning is one agent per call: a key is returned once and
             * cannot be re-issued to a platform app, so a response carrying
             * several would put several unrecoverable credentials in one
             * payload. A template declaring more than one agent is refused
             * with 400.
             */
            agent_api_keys: { agent_id: string; api_key: string }[];
            agent_evm_address?: string;
            signing_keys: {
                chain: string;
                curve: string;
                public_key: string;
                address: string;
                agent_id?: string | null;
            }[];
            runtime_ids: string[];
            agent_count: number;
            max_agents_per_connection: number;
        }>
    > {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/agents`,
            { body },
        );
    }

    /** Patch limited agent settings on a connection (`plt_` auth). */
    async patchConnectionAgent(
        connectionId: string,
        agentId: string,
        body: {
            intents_api_enabled?: boolean;
            execution_intents_enabled?: boolean;
            /** Agent memory. Accepted by the vault since the field was added
             *  there; it was simply never mirrored here. */
            memory_enabled?: boolean;
            /**
             * Raw/blind digest signing (`sign_digest`, `eip712_digest`).
             *
             * This is the only route that reaches an already-bootstrapped
             * agent: it lives in the end user's own org, so a platform app
             * calling `PATCH /v1/agents/{id}` gets a 403, and the fleet
             * bulk-patch refuses capability flags by design.
             */
            raw_signing_enabled?: boolean;
            system_prompt?: string | null;
            /** An approved approval id, when turning raw signing on queued one. */
            approval_id?: string;
        },
        /**
         * Turning raw signing on needs the END USER's consent: `confirm` is a
         * re-auth token the end user obtained for purpose
         * `security.guardrail.edit` (sent as `X-Auth-Confirm`; passwords are
         * refused on platform routes). The agent's `raw_signing_policy`
         * becomes `approve` unless it is already `approve` or `deny`.
         */
        options?: { confirm?: string },
    ): Promise<
        OneclawResponse<{
            agent_id: string;
            intents_api_enabled: boolean;
            execution_intents_enabled: boolean;
            memory_enabled: boolean;
            raw_signing_enabled: boolean;
            system_prompt?: string | null;
        }>
    > {
        return this.http.request(
            "PATCH",
            `/v1/platform/connections/${connectionId}/agents/${agentId}`,
            {
                body,
                headers: options?.confirm ? { "X-Auth-Confirm": options.confirm } : undefined,
            },
        );
    }

    /**
     * Audit events for one connection: what its agents did, what was done to
     * them, and what your app did. Newest first (`plt_` auth).
     */
    async listConnectionAudit(
        connectionId: string,
        query?: { limit?: number; offset?: number; action?: string; from?: string },
    ): Promise<
        OneclawResponse<{
            events: {
                id: string;
                action: string;
                actor_type: string;
                actor_id: string;
                resource_type: string | null;
                resource_id: string | null;
                metadata: Record<string, unknown>;
                timestamp: string;
            }[];
            limit: number;
            offset: number;
        }>
    > {
        const q: Record<string, string> = {};
        if (query?.limit !== undefined) q.limit = String(query.limit);
        if (query?.offset !== undefined) q.offset = String(query.offset);
        if (query?.action) q.action = query.action;
        if (query?.from) q.from = query.from;
        return this.http.request(
            "GET",
            `/v1/platform/connections/${connectionId}/audit`,
            { query: Object.keys(q).length ? q : undefined },
        );
    }

    /**
     * Rotate the API key of an agent your app provisioned on this connection.
     * The old key, its tokens and its share links stop working before this
     * returns. Refused (403) for an agent your app did not create, or one the
     * end user has taken over from your app.
     */
    async rotateConnectionAgentKey(
        connectionId: string,
        agentId: string,
    ): Promise<OneclawResponse<{ agent_id: string; api_key: string; tokens_revoked: number }>> {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/agents/${agentId}/rotate-key`,
        );
    }

    /**
     * Deactivate an agent your app provisioned on this connection. Off only;
     * switching it back on is the end user's decision. Safe to retry:
     * `changed` is false when it was already off.
     */
    async deactivateConnectionAgent(
        connectionId: string,
        agentId: string,
    ): Promise<OneclawResponse<{ agent_id: string; is_active: false; changed: boolean }>> {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/agents/${agentId}/deactivate`,
        );
    }

    /**
     * Ask a connected user to let your app act on their account with these
     * delegation scopes. Send them `approve_url` and show `user_code` beside
     * it; they approve on 1claw.co with their passkey. Poll
     * {@link getDelegationRequest} for the outcome. `*` is refused: name the
     * scopes you need.
     */
    async createDelegationRequest(
        connectionId: string,
        body: { scopes: string[]; reason?: string },
    ): Promise<
        OneclawResponse<
            DelegationRequestStatus & {
                user_code: string;
                approve_url: string;
                interval: number;
                expires_in: number;
            }
        >
    > {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/delegation-requests`,
            { body },
        );
    }

    /** The outcome of a delegation request: pending, approved, denied or expired. */
    async getDelegationRequest(
        connectionId: string,
        requestId: string,
    ): Promise<OneclawResponse<DelegationRequestStatus>> {
        return this.http.request(
            "GET",
            `/v1/platform/connections/${connectionId}/delegation-requests/${requestId}`,
        );
    }

    /**
     * Ask a connected user to see one secret from their vault on 1claw.co.
     * Send them `approve_url` and show `user_code` beside it; they confirm
     * with their passkey and the value is shown in their browser once. Your
     * app never receives it: {@link getRevealRequest} returns the outcome
     * only. Key-type secrets (private_key, ssh_key) are refused.
     */
    async createRevealRequest(
        connectionId: string,
        body: { path: string; vault_id?: string; reason?: string },
    ): Promise<
        OneclawResponse<
            RevealRequestStatus & {
                user_code: string;
                approve_url: string;
                interval: number;
                expires_in: number;
            }
        >
    > {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/reveal-requests`,
            { body },
        );
    }

    /**
     * Ask a connected user to approve something your app is about to do
     * (pair an extension, raise a limit, delete an account). Send them
     * `approve_url` and show `user_code`; the 1claw.co page shows `summary`
     * word for word and they approve with their passkey. 1Claw records the
     * decision and emails the user; it does not carry out the action.
     * `summary` is 8 to 300 characters of plain words, with no links.
     */
    async createApprovalRequest(
        connectionId: string,
        body: { action: string; summary: string },
    ): Promise<
        OneclawResponse<
            ApprovalRequestStatus & {
                user_code: string;
                approve_url: string;
                interval: number;
                expires_in: number;
            }
        >
    > {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/approval-requests`,
            { body },
        );
    }

    /** The outcome of an approval request: pending, approved, denied or expired. */
    async getApprovalRequest(
        connectionId: string,
        requestId: string,
    ): Promise<OneclawResponse<ApprovalRequestStatus>> {
        return this.http.request(
            "GET",
            `/v1/platform/connections/${connectionId}/approval-requests/${requestId}`,
        );
    }

    /**
     * Spend an approval, once, at the moment you act. Succeeds exactly once
     * for an approved request, within 15 minutes of the approval; otherwise
     * the response carries a 409 error. Go ahead only on success.
     */
    async consumeApprovalRequest(
        connectionId: string,
        requestId: string,
    ): Promise<
        OneclawResponse<{ request_id: string; action: string; summary: string; status: "approved"; consumed: true }>
    > {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/approval-requests/${requestId}/consume`,
        );
    }

    /**
     * Vault access scoped to one job. Returns a short-lived `token` for 1 to
     * 4 exact secret paths, bound to `public_key`: a P-256 public key the
     * holder (your extension or runtime) generated. Hand the token to the
     * holder, which reads and writes with `jobAccessRequest` from this
     * package, so your server never handles the value. The token works on
     * no other route.
     */
    async createJobGrant(
        connectionId: string,
        body: {
            paths: string[];
            permissions: Array<"read" | "write">;
            public_key: string;
            vault_id?: string;
            ttl_seconds?: number;
            max_reads?: number;
            max_writes?: number;
            label?: string;
            /**
             * Up to 10 metadata keys the holder may set when it writes. A
             * write always keeps the secret's other metadata.
             */
            metadata_keys?: string[];
        },
    ): Promise<OneclawResponse<JobGrant & { token: string; access_url: string }>> {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/job-grants`,
            { body },
        );
    }

    /** A job grant's state and remaining uses. */
    async getJobGrant(connectionId: string, grantId: string): Promise<OneclawResponse<JobGrant>> {
        return this.http.request(
            "GET",
            `/v1/platform/connections/${connectionId}/job-grants/${grantId}`,
        );
    }

    /** Revoke a job grant now. */
    async revokeJobGrant(
        connectionId: string,
        grantId: string,
    ): Promise<OneclawResponse<{ grant_id: string; status: "revoked" }>> {
        return this.http.request(
            "DELETE",
            `/v1/platform/connections/${connectionId}/job-grants/${grantId}`,
        );
    }

    /** The outcome of a reveal request: pending, revealed, denied or expired. Never the value. */
    async getRevealRequest(
        connectionId: string,
        requestId: string,
    ): Promise<OneclawResponse<RevealRequestStatus>> {
        return this.http.request(
            "GET",
            `/v1/platform/connections/${connectionId}/reveal-requests/${requestId}`,
        );
    }

    /**
     * Ask a connected user to pair the Browser Bridge in one of their
     * `browser` runtimes. Send them `approve_url` and show `user_code`; they
     * approve on 1claw.co with their passkey. Takes effect on the runtime's
     * next start. Poll {@link getRuntimePairRequest} for the outcome.
     */
    async createRuntimePairRequest(
        connectionId: string,
        runtimeId: string,
        body: { reason?: string } = {},
    ): Promise<
        OneclawResponse<
            RuntimePairRequestStatus & { user_code: string; approve_url: string; interval: number; expires_in: number }
        >
    > {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/runtimes/${runtimeId}/browser/pair-requests`,
            { body },
        );
    }

    /** The outcome of a runtime pairing request: pending, approved, denied or expired. */
    async getRuntimePairRequest(
        connectionId: string,
        runtimeId: string,
        requestId: string,
    ): Promise<OneclawResponse<RuntimePairRequestStatus>> {
        return this.http.request(
            "GET",
            `/v1/platform/connections/${connectionId}/runtimes/${runtimeId}/browser/pair-requests/${requestId}`,
        );
    }

    /**
     * One passkey approval for a user's Browser Bridge setup: pair a browser
     * runtime (`runtime_id`), add site logins from secrets already in the
     * connection's vault (`sites`, each optionally with `rotation`), and turn
     * rotation on for existing logins (`rotations`). Send the user
     * `approve_url` and show `user_code`. On approval the agent gets read
     * access to each password (and write where rotation is on).
     */
    async createBrowserAccessRequest(
        connectionId: string,
        body: {
            runtime_id?: string;
            agent_id?: string;
            sites?: Array<Record<string, unknown>>;
            rotations?: Array<Record<string, unknown>>;
            reason?: string;
        },
    ): Promise<OneclawResponse<BrowserAccessRequestStatus & { user_code: string; approve_url: string; interval: number; expires_in: number }>> {
        return this.http.request("POST", `/v1/platform/connections/${connectionId}/browser/access-requests`, { body });
    }

    /** The outcome of a browser access request, with what was created once approved. */
    async getBrowserAccessRequest(
        connectionId: string,
        requestId: string,
    ): Promise<OneclawResponse<BrowserAccessRequestStatus>> {
        return this.http.request("GET", `/v1/platform/connections/${connectionId}/browser/access-requests/${requestId}`);
    }

    /** Portfolio/balances for connection agents (`plt_` auth). */
    async getConnectionPortfolio(
        connectionId: string,
        query?: { chains?: string; include_tokens?: boolean },
    ): Promise<OneclawResponse<Record<string, unknown>>> {
        const params: Record<string, string | undefined> = {};
        if (query?.chains) params.chains = query.chains;
        if (query?.include_tokens) params.include_tokens = "true";
        return this.http.request(
            "GET",
            `/v1/platform/connections/${connectionId}/portfolio`,
            { query: params },
        );
    }

    /** Alias for getConnectionPortfolio. */
    async getConnectionBalances(
        connectionId: string,
        query?: { chains?: string },
    ): Promise<OneclawResponse<Record<string, unknown>>> {
        return this.http.request(
            "GET",
            `/v1/platform/connections/${connectionId}/balances`,
            { query: query as Record<string, string | undefined> },
        );
    }

    /** List automations for agents on a connection (`plt_` auth). */
    async listConnectionAutomations(
        connectionId: string,
    ): Promise<OneclawResponse<{ automations: unknown[] }>> {
        return this.http.request(
            "GET",
            `/v1/platform/connections/${connectionId}/automations`,
        );
    }

    /** Create automation for a connection agent (`plt_` auth). */
    async createConnectionAutomation(
        connectionId: string,
        body: Record<string, unknown>,
    ): Promise<OneclawResponse<Record<string, unknown>>> {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/automations`,
            { body, acceptStatuses: [201] },
        );
    }

    /** Cancel an automation run (connection-scoped, `plt_` auth). */
    async cancelConnectionAutomationRun(
        connectionId: string,
        automationId: string,
        runId: string,
    ): Promise<OneclawResponse<Record<string, unknown>>> {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/automations/${automationId}/runs/${runId}/cancel`,
        );
    }

    /** Get agent memory on a connection (`plt_` auth). */
    async getConnectionMemory(
        connectionId: string,
        namespace: string,
        key: string,
        agentId?: string,
    ): Promise<OneclawResponse<Record<string, unknown>>> {
        const query = agentId ? { agent_id: agentId } : undefined;
        return this.http.request(
            "GET",
            `/v1/platform/connections/${connectionId}/memory/${encodeURIComponent(namespace)}/${encodeURIComponent(key)}`,
            { query: query as Record<string, string | undefined> },
        );
    }

    /** Upsert agent memory on a connection (`plt_` auth). */
    async putConnectionMemory(
        connectionId: string,
        namespace: string,
        key: string,
        body: Record<string, unknown>,
        agentId?: string,
    ): Promise<OneclawResponse<Record<string, unknown>>> {
        const query = agentId ? { agent_id: agentId } : undefined;
        return this.http.request(
            "PUT",
            `/v1/platform/connections/${connectionId}/memory/${encodeURIComponent(namespace)}/${encodeURIComponent(key)}`,
            { body, query: query as Record<string, string | undefined> },
        );
    }

    /** Delete agent memory on a connection (`plt_` auth). */
    async deleteConnectionMemory(
        connectionId: string,
        namespace: string,
        key: string,
        agentId?: string,
    ): Promise<OneclawResponse<void>> {
        const query = agentId ? { agent_id: agentId } : undefined;
        return this.http.request<void>(
            "DELETE",
            `/v1/platform/connections/${connectionId}/memory/${encodeURIComponent(namespace)}/${encodeURIComponent(key)}`,
            { query: query as Record<string, string | undefined> },
        );
    }

    /** Set a spend policy on a user connection. */
    async setUserSpendPolicy(
        connectionId: string,
        body: CreateSpendPolicyRequest,
        options?: { idempotencyKey?: string },
    ): Promise<OneclawResponse<SpendPolicyResponse>> {
        return this.http.request<SpendPolicyResponse>(
            "PUT",
            `/v1/platform/connections/${connectionId}/spend-policy`,
            {
                body,
                headers: options?.idempotencyKey
                    ? { "Idempotency-Key": options.idempotencyKey }
                    : undefined,
            },
        );
    }

    /** Delete a spend policy from a platform app. */
    async deleteSpendPolicy(
        appId: string,
        policyId: string,
    ): Promise<OneclawResponse<void>> {
        return this.http.request<void>(
            "DELETE",
            `/v1/platform/apps/${appId}/spend-policies/${policyId}`,
        );
    }

    /**
     * Grant a platform app access to specific vaults and agents.
     * User-authenticated — the calling user must own the connection and resources.
     */
    async grantAccess(
        connectionId: string,
        data: GrantResourcesRequest,
    ): Promise<OneclawResponse<GrantResourcesResponse>> {
        return this.http.request<GrantResourcesResponse>(
            "POST",
            `/v1/platform/connections/${connectionId}/grant`,
            { body: data },
        );
    }

    /** List active resource grants for a connection. */
    async listGrants(
        connectionId: string,
    ): Promise<OneclawResponse<GrantListResponse>> {
        return this.http.request<GrantListResponse>(
            "GET",
            `/v1/platform/connections/${connectionId}/grants`,
        );
    }

    /** Revoke a specific resource grant. */
    async revokeGrant(
        connectionId: string,
        grantId: string,
    ): Promise<OneclawResponse<void>> {
        return this.http.request<void>(
            "DELETE",
            `/v1/platform/connections/${connectionId}/grants/${grantId}`,
        );
    }

    /** Update delegation settings (enabled, scopes) on a connected app. User-only. */
    async updateConnectionDelegation(
        connectionId: string,
        data: UpdateConnectionDelegationRequest,
    ): Promise<OneclawResponse<Record<string, unknown>>> {
        return this.http.request<Record<string, unknown>>(
            "PATCH",
            `/v1/platform/connected-apps/${connectionId}`,
            { body: data },
        );
    }

    /** List all resources managed by this platform app for a connection. */
    async listConnectionResources(
        connectionId: string,
    ): Promise<OneclawResponse<Record<string, unknown>>> {
        return this.http.request<Record<string, unknown>>(
            "GET",
            `/v1/platform/connections/${connectionId}/resources`,
            { headers: { "X-Platform-Connection": connectionId } },
        );
    }

    /** Get the delegation audit log for a connection. */
    async getDelegationLog(
        connectionId: string,
        params?: { limit?: number; offset?: number },
    ): Promise<OneclawResponse<{ entries: unknown[]; total: number }>> {
        return this.http.request<{ entries: unknown[]; total: number }>(
            "GET",
            `/v1/platform/connections/${connectionId}/delegation-log`,
            { query: params as Record<string, string | number | undefined> },
        );
    }

    /** Update a template for a platform app. */
    async updateTemplate(
        appId: string,
        templateId: string,
        data: UpdateTemplateRequest,
    ): Promise<OneclawResponse<TemplateResponse>> {
        return this.http.request<TemplateResponse>(
            "PATCH",
            `/v1/platform/apps/${appId}/templates/${templateId}`,
            { body: data },
        );
    }

    /** Delete a template from a platform app. */
    async deleteTemplate(
        appId: string,
        templateId: string,
    ): Promise<OneclawResponse<void>> {
        return this.http.request<void>(
            "DELETE",
            `/v1/platform/apps/${appId}/templates/${templateId}`,
        );
    }

    /** Fetch platform audit events for an app. */
    async platformAudit(
        appId: string,
        params?: { limit?: number; offset?: number },
    ): Promise<OneclawResponse<PlatformAuditResponse>> {
        return this.http.request<PlatformAuditResponse>(
            "GET",
            `/v1/platform/apps/${appId}/audit`,
            { query: params as Record<string, string | number | undefined> },
        );
    }

    /** List runtimes managed by a platform app. */
    async listPlatformRuntimes(
        appId: string,
    ): Promise<OneclawResponse<PlatformRuntimesResponse>> {
        return this.http.request<PlatformRuntimesResponse>(
            "GET",
            `/v1/platform/apps/${appId}/runtimes`,
        );
    }

    /** List automations managed by a platform app. */
    async listPlatformAutomations(
        appId: string,
    ): Promise<OneclawResponse<PlatformAutomationsResponse>> {
        return this.http.request<PlatformAutomationsResponse>(
            "GET",
            `/v1/platform/apps/${appId}/automations`,
        );
    }

    /** SIWE challenge for wallet-native user provisioning. */
    async siweChallenge(
        data?: SiweChallengeRequest,
    ): Promise<OneclawResponse<SiweChallengeResponse>> {
        return this.http.request(
            "POST",
            "/v1/platform/siwe/challenge",
            { body: data ?? {} },
        );
    }

    /** Get connection details including claim and entitlement status. */
    async getConnection(
        connectionId: string,
    ): Promise<OneclawResponse<ConnectionDetailResponse>> {
        return this.http.request(
            "GET",
            `/v1/platform/connections/${connectionId}`,
        );
    }

    /** Per-connection inference usage for the current billing period. */
    async getConnectionUsage(
        connectionId: string,
    ): Promise<OneclawResponse<ConnectionUsageResponse>> {
        return this.http.request(
            "GET",
            `/v1/platform/connections/${connectionId}/usage`,
        );
    }

    /**
     * Usage for every connection on an app, plus what could not be charged to
     * one.
     *
     * Read `unattributed` — summing only `connections` gives a figure that will
     * not match the invoice you are reconciling against. `has_ambiguous_usage`
     * means some usage belongs to an end-user who cannot be identified, which is
     * the case worth acting on; `unattributed.none` is ordinary unlinked traffic.
     *
     * `totals` is derived from the parts, so it cannot disagree with them.
     */
    async getAppUsage(
        appId: string,
    ): Promise<OneclawResponse<AppUsageReport>> {
        return this.http.request("GET", `/v1/platform/apps/${appId}/usage`);
    }

    /**
     * The same report as CSV, including the ambiguous, none and total rows.
     *
     * Returned as text — a CSV listing only connections looks complete and is
     * not, and whoever imports it has no way to tell.
     */
    async exportAppUsage(appId: string): Promise<OneclawResponse<string>> {
        return this.http.request(
            "GET",
            `/v1/platform/apps/${appId}/usage/export`,
        );
    }

    /** List on-chain entitlement evaluations for a connection. */
    async listEntitlements(
        connectionId: string,
    ): Promise<OneclawResponse<EntitlementsListResponse>> {
        return this.http.request(
            "GET",
            `/v1/platform/connections/${connectionId}/entitlements`,
        );
    }

    /** Trigger an immediate entitlement monitor refresh for the connection's org. */
    async refreshEntitlements(
        connectionId: string,
    ): Promise<OneclawResponse<void>> {
        return this.http.request(
            "POST",
            `/v1/platform/connections/${connectionId}/entitlements/refresh`,
            { acceptStatuses: [202] },
        );
    }

    /** Dry-run template parameter substitution. */
    async previewTemplate(
        appId: string,
        templateId: string,
        data: TemplatePreviewRequest,
    ): Promise<OneclawResponse<TemplatePreviewResponse>> {
        return this.http.request(
            "POST",
            `/v1/platform/apps/${appId}/templates/${templateId}/preview`,
            { body: data },
        );
    }

    /**
     * Returns a scoped client that auto-sets `X-Platform-Connection` on all
     * requests. Allows platform developers to perform CRUD in a connected
     * user's org using standard resource methods.
     */
    withConnection(connectionId: string): ScopedPlatformClient {
        return new ScopedPlatformClient(this.http, connectionId);
    }
}

/**
 * A scoped client that automatically attaches the `X-Platform-Connection`
 * header to every request, enabling platform developers to manage resources
 * in a connected user's org.
 */
export class ScopedPlatformClient {
    constructor(
        private readonly http: HttpClient,
        private readonly connectionId: string,
    ) {}

    /**
     * Generic scoped request — attaches the connection header automatically.
     * Use the specific resource helpers below for typed responses.
     */
    async request<T>(
        method: string,
        path: string,
        options?: { body?: unknown; query?: Record<string, string | number | undefined> },
    ): Promise<OneclawResponse<T>> {
        return this.http.request<T>(method, path, {
            ...options,
            headers: { "X-Platform-Connection": this.connectionId },
        });
    }

    // Convenience methods for common delegated operations

    get vaults() {
        const req = this.request.bind(this);
        return {
            create: (data: { name: string; description?: string }) =>
                req("POST", "/v1/vaults", { body: data }),
            list: () => req("GET", "/v1/vaults"),
        };
    }

    get agents() {
        const req = this.request.bind(this);
        return {
            create: (data: Record<string, unknown>) =>
                req("POST", "/v1/agents", { body: data }),
            list: () => req("GET", "/v1/agents"),
            update: (agentId: string, data: Record<string, unknown>) =>
                req("PATCH", `/v1/agents/${agentId}`, { body: data }),
        };
    }

    get automations() {
        const req = this.request.bind(this);
        return {
            create: (data: Record<string, unknown>) =>
                req("POST", "/v1/automations", { body: data }),
            list: () => req("GET", "/v1/automations"),
            delete: (id: string) => req("DELETE", `/v1/automations/${id}`),
        };
    }

    get runtimes() {
        const req = this.request.bind(this);
        return {
            create: (data: Record<string, unknown>) =>
                req("POST", "/v1/runtimes", { body: data }),
            list: () => req("GET", "/v1/runtimes"),
            start: (id: string) => req("POST", `/v1/runtimes/${id}/start`),
            stop: (id: string) => req("POST", `/v1/runtimes/${id}/stop`),
            delete: (id: string) => req("DELETE", `/v1/runtimes/${id}`),
        };
    }
}
