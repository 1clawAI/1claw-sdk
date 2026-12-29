import type { PaymentRequirement } from "../types";

/**
 * Base error class for all 1Claw SDK errors.
 * Includes the HTTP status code and a machine-readable error type.
 */
export class OneclawError extends Error {
    readonly status: number;
    readonly type: string;
    readonly detail?: string;

    constructor(
        message: string,
        status: number,
        type: string,
        detail?: string,
    ) {
        super(message);
        this.name = "OneclawError";
        this.status = status;
        this.type = type;
        this.detail = detail;
    }
}

/** Thrown on 401 Unauthorized or 403 Forbidden responses. */
export class AuthError extends OneclawError {
    constructor(message: string, status: 401 | 403 = 401) {
        super(message, status, "auth_error");
        this.name = "AuthError";
    }
}

/**
 * Thrown when a resource limit is exceeded (403 with type "resource_limit_exceeded").
 * The `detail` message includes the current count, limit, and tier.
 */
export class ResourceLimitExceededError extends OneclawError {
    constructor(message: string) {
        super(message, 403, "resource_limit_exceeded");
        this.name = "ResourceLimitExceededError";
    }
}

/**
 * Thrown on 402 Payment Required responses.
 * Contains the full `PaymentRequirement` so callers can inspect
 * price, network, and payment address before deciding to pay.
 */
export class PaymentRequiredError extends OneclawError {
    readonly paymentRequirement: PaymentRequirement;

    constructor(message: string, paymentRequirement: PaymentRequirement) {
        super(message, 402, "payment_required");
        this.name = "PaymentRequiredError";
        this.paymentRequirement = paymentRequirement;
    }
}

/**
 * Thrown when a secret is gated behind human approval.
 * The `approvalRequestId` can be used to poll for approval status.
 */
export class ApprovalRequiredError extends OneclawError {
    readonly approvalRequestId: string;

    constructor(approvalRequestId: string, message?: string) {
        super(
            message ?? "Human approval is required to access this secret",
            403,
            "approval_required",
        );
        this.name = "ApprovalRequiredError";
        this.approvalRequestId = approvalRequestId;
    }
}

/** Thrown on 404 Not Found responses. */
export class NotFoundError extends OneclawError {
    constructor(message: string = "Resource not found") {
        super(message, 404, "not_found");
        this.name = "NotFoundError";
    }
}

/**
 * Thrown on 409 Conflict — the resource already exists.
 *
 * Reachable since 0.59.10 on `POST /v1/vaults`, where a duplicate name used to
 * surface as a 500. Without this class a 409 fell through to a bare
 * `OneclawError` typed "unknown", which reads as our fault rather than as
 * something the caller chose and can change.
 */
export class ConflictError extends OneclawError {
    constructor(message: string = "Resource already exists") {
        super(message, 409, "conflict");
        this.name = "ConflictError";
    }
}

/** Thrown on 429 Too Many Requests responses. Includes retry timing when available. */
export class RateLimitError extends OneclawError {
    readonly retryAfterMs?: number;

    constructor(
        message: string = "Rate limit exceeded",
        retryAfterMs?: number,
    ) {
        super(message, 429, "rate_limit");
        this.name = "RateLimitError";
        this.retryAfterMs = retryAfterMs;
    }
}

/** Thrown on 400 Bad Request responses for validation failures. */
export class ValidationError extends OneclawError {
    readonly fields?: Record<string, string>;

    constructor(message: string, fields?: Record<string, string>) {
        super(message, 400, "validation_error");
        this.name = "ValidationError";
        this.fields = fields;
    }
}

/** Thrown on 500+ server-side errors. */
export class ServerError extends OneclawError {
    constructor(
        message: string = "Internal server error",
        status: number = 500,
    ) {
        super(message, status, "server_error");
        this.name = "ServerError";
    }
}

/** `Retry-After` is either a number of seconds or an HTTP date. */
function parseRetryAfter(header: string | null): number | undefined {
    if (!header) return undefined;
    const seconds = Number(header);
    if (Number.isFinite(seconds)) return seconds * 1000;
    const date = Date.parse(header);
    return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

/**
 * Parse an HTTP response into the appropriate typed error.
 * Falls back to a generic `OneclawError` for unrecognised status codes.
 */
export async function errorFromResponse(res: Response): Promise<OneclawError> {
    let body: Record<string, unknown> = {};
    try {
        body = (await res.json()) as Record<string, unknown>;
    } catch {
        /* response may not be JSON */
    }

    const message =
        (body.detail as string) ??
        (body.message as string) ??
        (body.error as string) ??
        `HTTP ${res.status}`;

    switch (res.status) {
        case 400:
            return new ValidationError(
                message,
                body.fields as Record<string, string>,
            );
        case 401:
            return new AuthError(message, 401);
        case 403: {
            const errorType = body.type as string;
            if (errorType === "resource_limit_exceeded") {
                return new ResourceLimitExceededError(message);
            }
            if (errorType === "approval_required") {
                const approvalId = (body.approval_request_id as string) ?? "";
                return new ApprovalRequiredError(approvalId, message);
            }
            return new AuthError(message, 403);
        }
        case 402: {
            const requirement = body as unknown as PaymentRequirement;
            return new PaymentRequiredError(message, requirement);
        }
        case 404:
            return new NotFoundError(message);
        case 409:
            return new ConflictError(message);
        case 429: {
            return new RateLimitError(message, parseRetryAfter(res.headers.get("Retry-After")));
        }
        default:
            if (res.status >= 500) return new ServerError(message, res.status);
            return new OneclawError(message, res.status, "unknown");
    }
}
