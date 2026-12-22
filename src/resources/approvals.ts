import type { HttpClient } from "../core/http";
import type {
    ApprovalRequest,
    CreateApprovalRequest,
    ApprovalListResponse,
    ApprovalStatus,
    ApprovalStatusFilter,
    Approval,
    OneclawResponse,
} from "../types";

/**
 * Approvals resource — human-in-the-loop approval workflows.
 *
 * Agents can request human approval before accessing sensitive secrets.
 * Humans review, approve, or deny requests through the dashboard or API.
 */
export class ApprovalsResource {
    constructor(private readonly http: HttpClient) {}

    /**
     * Request human approval for a policy change or sensitive action.
     * Called by agents — routed to the agent's creator for review.
     */
    async request(
        options: CreateApprovalRequest,
    ): Promise<OneclawResponse<ApprovalRequest>> {
        return this.http.request<ApprovalRequest>("POST", "/v1/approvals/request", {
            body: options,
        });
    }

    /**
     * List approval requests, optionally filtered by status.
     * @param status - "pending", "approved", "rejected", "expired" or "cancelled"
     * @param page - `limit` and `offset` for results past the first page
     */
    async list(
        status?: ApprovalStatusFilter,
        page?: { limit?: number; offset?: number },
    ): Promise<OneclawResponse<ApprovalListResponse>> {
        return this.http.request<ApprovalListResponse>("GET", "/v1/approvals", {
            query: { status, ...page },
        });
    }

    /**
     * Approve a pending request.
     *
     * Delegates to `decide`. These previously posted to
     * `/v1/approvals/{id}/approve` and `/deny`, which the API has never served
     * — the only decision route is `/decide` — so both returned 404 for every
     * caller. Keeping the methods and routing them correctly preserves the
     * published surface; deleting them would break callers a second time.
     *
     * Pass `stepUpToken` / `mfaToken` when the approval requires step-up.
     */
    async approve(
        requestId: string,
        options?: { reason?: string; stepUpToken?: string; mfaToken?: string },
    ): Promise<OneclawResponse<ApprovalRequest>> {
        return this.decide(requestId, "approved", options);
    }

    /** Deny a pending request with an optional reason. See `approve`. */
    async deny(
        requestId: string,
        reason?: string,
        options?: { stepUpToken?: string; mfaToken?: string },
    ): Promise<OneclawResponse<ApprovalRequest>> {
        return this.decide(requestId, "rejected", { ...options, ...(reason ? { reason } : {}) });
    }

    /**
     * Decide on a pending approval (approve or reject).
     * Used by the mobile app's step-up authentication flow.
     *
     * @param requestId - The approval ID
     * @param decision - "approved" or "rejected"
     * @param options - Optional reason and auth headers (X-Auth-Confirm, X-MFA-Token)
     */
    async decide(
        requestId: string,
        decision: "approved" | "rejected",
        options?: {
            reason?: string;
            stepUpToken?: string;
            mfaToken?: string;
        },
    ): Promise<OneclawResponse<ApprovalRequest>> {
        const headers: Record<string, string> = {};
        if (options?.stepUpToken)
            headers["X-Auth-Confirm"] = options.stepUpToken;
        if (options?.mfaToken) headers["X-MFA-Token"] = options.mfaToken;

        return this.http.request<ApprovalRequest>(
            "POST",
            `/v1/approvals/${requestId}/decide`,
            {
                body: { decision, reason: options?.reason },
                headers: Object.keys(headers).length > 0 ? headers : undefined,
            },
        );
    }

    /**
     * Approval status (agent-only), for approvals the agent created. Once
     * decided as approved or rejected it carries the signed `receipt`.
     *
     * `waitSeconds` (up to 30) long-polls: the server answers as soon as the
     * approval is no longer pending, or when the wait runs out.
     */
    async getStatus(
        requestId: string,
        options?: { waitSeconds?: number },
    ): Promise<OneclawResponse<ApprovalStatus>> {
        return this.http.request<ApprovalStatus>("GET", `/v1/approvals/${requestId}/status`, {
            query: options?.waitSeconds ? { wait: String(Math.min(30, Math.max(0, Math.floor(options.waitSeconds)))) } : undefined,
        });
    }

    /**
     * Withdraw a pending approval (vault ≥ 0.61.28). Callable by the agent that
     * requested it or the human it was addressed to. First answer wins: if it was
     * already decided, the existing decision is returned unchanged.
     */
    async cancel(
        requestId: string,
        reason?: string,
    ): Promise<OneclawResponse<ApprovalRequest>> {
        return this.http.request<ApprovalRequest>(
            "POST",
            `/v1/approvals/${requestId}/cancel`,
            { body: reason ? { reason } : {} },
        );
    }

    /**
     * Poll for the status of a specific approval request (full details, human or agent).
     * Prefer {@link getStatus} for agent polling — it uses the lightweight status endpoint.
     */
    async check(
        requestId: string,
        options?: { waitSeconds?: number },
    ): Promise<OneclawResponse<Approval>> {
        return this.http.request<Approval>("GET", `/v1/approvals/${requestId}`, {
            query: options?.waitSeconds ? { wait: String(Math.min(30, Math.max(0, Math.floor(options.waitSeconds)))) } : undefined,
        });
    }

    /** Every page of `list`, or undefined if any page fails. */
    private async listAll(status?: ApprovalStatusFilter): Promise<ApprovalRequest[] | undefined> {
        const limit = 50;
        const byId = new Map<string, ApprovalRequest>();
        for (let offset = 0; ; offset += limit) {
            const page = (await this.list(status, { limit, offset })).data?.approvals;
            if (!page) return undefined;
            const before = byId.size;
            for (const approval of page) byId.set(approval.id, approval);
            // The second test stops a server that ignores `offset`.
            if (page.length < limit || byId.size === before) return [...byId.values()];
        }
    }

    /**
     * Subscribe to approval events via polling.
     * Calls the callback every `intervalMs` with new/changed approvals.
     * Returns an unsubscribe function.
     */
    subscribe(
        callback: (approvals: ApprovalRequest[]) => void,
        options: {
            status?: ApprovalStatusFilter;
            intervalMs?: number;
        } = {},
    ): () => void {
        const interval = options.intervalMs ?? 3000;
        let active = true;

        const poll = async () => {
            while (active) {
                try {
                    const approvals = await this.listAll(options.status);
                    if (approvals) callback(approvals);
                } catch {
                    /* silently retry */
                }
                await new Promise((r) => setTimeout(r, interval));
            }
        };

        poll();
        return () => {
            active = false;
        };
    }
}
