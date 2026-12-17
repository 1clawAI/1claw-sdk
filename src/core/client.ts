import type { OneclawClientConfig, OneclawResponse } from "../types";
import { HttpClient } from "./http";
import { VaultResource } from "../resources/vault";
import { SecretsResource } from "../resources/secrets";
import { AccessResource } from "../resources/access";
import { AgentsResource } from "../resources/agents";
import { SharingResource } from "../resources/sharing";
import { ApprovalsResource } from "../resources/approvals";
import { RelaysResource } from "../resources/relays";
import { BillingResource } from "../resources/billing";
import { AuditResource } from "../resources/audit";
import { OrgResource } from "../resources/org";
import { SpendResource } from "../resources/spend";
import { AuthResource } from "../resources/auth";
import { ApiKeysResource } from "../resources/api-keys";
import { ChainsResource } from "../resources/chains";
import { X402Resource } from "../resources/x402";
import { TreasuryResource } from "../resources/treasury";
import { SigningKeysResource } from "../resources/signing-keys";
import { TreasuryWalletsResource } from "../resources/treasury-wallets";
import { KeyCustodyResource } from "../resources/key-custody";
import { PlatformResource, type InspectContentRequest, type InspectContentResponse } from "../resources/platform";
import { OtelResource } from "../resources/otel";
import { DevicesResource } from "../resources/devices";
import { PasskeysResource } from "../resources/passkeys";
import { DepositDestinationsResource } from "../resources/deposit-destinations";
import { InternalAccountsResource } from "../resources/internal-accounts";
import { FiatResource } from "../resources/fiat";
import { RiskResource } from "../resources/risk";
import { TokensResource } from "../resources/tokens";
import { BindingsResource } from "../resources/bindings";
import { CardsResource } from "../resources/cards";
import { PayResource } from "../resources/pay";
import { MemoryResource } from "../resources/memory";
import { AutomationsResource } from "../resources/automations";
import { RuntimesResource } from "../resources/runtimes";
import { DiscoveryResource } from "../resources/discovery";
import { ChatResource } from "../resources/chat";
import { ChannelsResource } from "../resources/channels";
import { WebhooksResource } from "../resources/webhooks";
import { ConnectorsResource } from "../resources/connectors";
import { NotificationTargetsResource } from "../resources/notification-targets";
import { PeersResource } from "../resources/peers";
import { OAuthConnectResource } from "../resources/oauth-connect";
import { CedarPoliciesResource } from "../resources/cedar-policies";
import { OpaPoliciesResource } from "../resources/opa-policies";
import { SubOrgsResource } from "../resources/sub-orgs";
import { PortfolioResource } from "../resources/portfolio";
import { ContractAbisResource } from "../resources/contract-abis";
import { PendingApprovalsResource } from "../resources/pending-approvals";
import { EnvVarsResource } from "../resources/env-vars";

/**
 * The main 1Claw SDK client. All API resources are exposed as
 * namespaced properties for discoverability and tree-shaking.
 *
 * @example
 * ```ts
 * import { createClient } from "@1claw/sdk";
 *
 * const client = createClient({
 *   baseUrl: "https://api.1claw.co",
 *   apiKey: "ocv_...",
 * });
 *
 * // Authenticate (exchanges API key for a JWT)
 * await client.auth.apiKeyToken({ api_key: "ocv_..." });
 *
 * // Use resources
 * const vaults = await client.vault.list();
 * const secret = await client.secrets.get(vaultId, "my-key");
 * ```
 */
export class OneclawClient {
    readonly http: HttpClient;

    /** Vault management — create, list, get, delete vaults. */
    readonly vault: VaultResource;
    /** Secret management — store, retrieve, list, rotate, delete secrets. */
    readonly secrets: SecretsResource;
    /** Access control — grant/revoke policies for humans and agents. */
    readonly access: AccessResource;
    /** Agent management — register, update, delete agents and rotate keys. */
    readonly agents: AgentsResource;
    /** Secret sharing — create and manage time-limited share links. */
    readonly sharing: SharingResource;
    /** Human-in-the-loop approvals — request, review, approve/deny. */
    readonly approvals: ApprovalsResource;
    readonly relays: RelaysResource;
    /** Billing and usage — view usage summaries and per-request history. */
    readonly billing: BillingResource;
    /** Audit log — query the immutable audit trail. */
    readonly audit: AuditResource;
    /** Organization — manage members and roles. */
    readonly org: OrgResource;
    /** Spend — AI inference cost per agent, provider and model, against budgets and caps. */
    readonly spend: SpendResource;
    /** Authentication — login, agent auth, API key auth, Google OAuth. */
    readonly auth: AuthResource;
    /** API keys — create, list, and revoke personal API keys. */
    readonly apiKeys: ApiKeysResource;
    /** Supported blockchains — list chains and manage RPC configuration. */
    readonly chains: ChainsResource;
    /** x402 payment protocol — inspect, pay, and verify micropayments. */
    readonly x402: X402Resource;
    /** Safe multisig treasuries — CRUD, signers, agent access requests. */
    readonly treasury: TreasuryResource;
    /** Multi-chain signing keys — create, list, rotate, deactivate per-agent keys. */
    readonly signingKeys: SigningKeysResource;
    /** Execution Intents — bindings, execute, and execution history. */
    readonly bindings: BindingsResource;
    /** Treasury wallets — multi-chain wallet generation for human users. */
    readonly treasuryWallets: TreasuryWalletsResource;
    /** Self-custody keys: 2-of-3 FROST wallets, Tron multisig, EVM Safes, wrapped shares, recovery kits. Human users only. */
    readonly keyCustody: KeyCustodyResource;
    /** Platform API — build multi-tenant apps on top of 1Claw. */
    readonly platform: PlatformResource;
    /** Control-plane telemetry — topology, threats, posture, metrics, flows, live stream. Human users only. */
    readonly otel: OtelResource;
    /** Mobile device attestation — register devices, step-up auth. */
    readonly devices: DevicesResource;
    /** WebAuthn passkeys — register and assert FIDO2 credentials. */
    readonly passkeys: PasskeysResource;
    /** Deposit destinations — unique addresses for tracking incoming payments. */
    readonly depositDestinations: DepositDestinationsResource;
    /** Internal accounts — off-chain double-entry ledger for instant transfers. */
    readonly internalAccounts: InternalAccountsResource;
    /** Fiat on/off ramps — buy and sell crypto via partner integrations. */
    readonly fiat: FiatResource;
    /** Risk engine — events, verdicts, and honeytokens. */
    readonly risk: RiskResource;
    /** Token registry — list and manage known tokens for guardrail enforcement. */
    readonly tokens: TokensResource;
    /** Payment Card Vault — order, list, reveal, void, and refresh payment cards. */
    readonly cards: CardsResource;
    /** x402 micropayments (`1claw pay`). */
    readonly pay: PayResource;
    /** Agent memory — namespaced key-value storage with optional TTL. */
    readonly memory: MemoryResource;
    /** Automations — scheduled, event-driven, and webhook-triggered workflows. */
    readonly automations: AutomationsResource;
    /** Runtimes — managed compute environments for agent code execution. */
    readonly runtimes: RuntimesResource;
    /** Discovery — agent cards, directory, and marketplace. */
    readonly discovery: DiscoveryResource;
    /** Chat — send messages to agents via Shroud LLM, manage conversations. */
    readonly chat: ChatResource;
    /** Channels — register external messaging channels (Telegram, WhatsApp, Discord). */
    readonly channels: ChannelsResource;
    /** Webhooks — register and manage event notification webhooks. */
    readonly webhooks: WebhooksResource;
    /** OAuth Connected Accounts — manage OAuth connections for agents. */
    readonly oauthConnect: OAuthConnectResource;
    /** Pre-built connectors: catalogue, install, and what is installed. */
    readonly connectors: ConnectorsResource;
    /** Where approvals reach a human: SMS, webhook, email, push. */
    readonly notificationTargets: NotificationTargetsResource;
    /** Peer memory: a shared model of one human across the agents serving them. */
    readonly peers: PeersResource;
    /** Cedar policy engine — create and test Cedar authorization policies. */
    readonly cedarPolicies: CedarPoliciesResource;
    /** OPA policy engine — create and test Rego policies. */
    readonly opaPolicies: OpaPoliciesResource;
    /** Sub-organizations — partition resources under the parent org. */
    readonly subOrgs: SubOrgsResource;
    /** Portfolio — unified view of all wallet balances across chains. */
    readonly portfolio: PortfolioResource;
    /** Contract ABI registry — upload and manage contract ABIs for policy evaluation. */
    readonly contractAbis: ContractAbisResource;
    /** Pending approvals — consensus-based approval workflows for policy-gated actions. */
    readonly pendingApprovals: PendingApprovalsResource;
    /** Environment variables — per-vault env var CRUD with environment scoping and resolve. */
    readonly envVars: EnvVarsResource;

    constructor(config: OneclawClientConfig) {
        this.http = new HttpClient(config);

        if (config.apiKey && !config.token && !config.agentId) {
            // ocv_ keys are agent keys — HttpClient.ensureToken() exchanges
            // and refreshes them per-request, awaited by every dispatch
            // entry point, so no request can race it.
            // 1ck_ keys are user keys — a one-time exchange, kicked off here
            // and awaited the same way (HttpClient.pendingInitialAuth) so a
            // request fired immediately after construction can't race it
            // either.
            // plt_ keys are platform keys — used directly as the Bearer
            // token (set in HttpClient), never exchanged.
            if (
                !config.apiKey.startsWith("ocv_") &&
                !config.apiKey.startsWith("plt_")
            ) {
                this.http.authenticateWithApiKey(config.apiKey);
            }
        }

        this.vault = new VaultResource(this.http);
        this.secrets = new SecretsResource(this.http);
        this.access = new AccessResource(this.http);
        this.agents = new AgentsResource(this.http);
        this.sharing = new SharingResource(this.http);
        this.approvals = new ApprovalsResource(this.http);
        this.relays = new RelaysResource(this.http);
        this.billing = new BillingResource(this.http);
        this.audit = new AuditResource(this.http);
        this.org = new OrgResource(this.http);
        this.spend = new SpendResource(this.http);
        this.auth = new AuthResource(this.http);
        this.apiKeys = new ApiKeysResource(this.http);
        this.chains = new ChainsResource(this.http);
        this.x402 = new X402Resource(this.http, config.x402Signer);
        this.treasury = new TreasuryResource(this.http);
        this.signingKeys = new SigningKeysResource(this.http);
        this.bindings = new BindingsResource(this.http);
        this.treasuryWallets = new TreasuryWalletsResource(this.http);
        this.keyCustody = new KeyCustodyResource(this.http);
        this.platform = new PlatformResource(this.http);
        this.otel = new OtelResource(this.http);
        this.devices = new DevicesResource(this.http);
        this.passkeys = new PasskeysResource(this.http);
        this.depositDestinations = new DepositDestinationsResource(this.http);
        this.internalAccounts = new InternalAccountsResource(this.http);
        this.fiat = new FiatResource(this.http);
        this.risk = new RiskResource(this.http);
        this.tokens = new TokensResource(this.http);
        this.cards = new CardsResource(this.http);
        this.pay = new PayResource(this.http);
        this.memory = new MemoryResource(this.http);
        this.automations = new AutomationsResource(this.http);
        this.runtimes = new RuntimesResource(this.http);
        this.discovery = new DiscoveryResource(this.http);
        this.chat = new ChatResource(this.http);
        this.channels = new ChannelsResource(this.http);
        this.webhooks = new WebhooksResource(this.http);
        this.oauthConnect = new OAuthConnectResource(this.http);
        this.connectors = new ConnectorsResource(this.http);
        this.notificationTargets = new NotificationTargetsResource(this.http);
        this.peers = new PeersResource(this.http);
        this.cedarPolicies = new CedarPoliciesResource(this.http);
        this.opaPolicies = new OpaPoliciesResource(this.http);
        this.subOrgs = new SubOrgsResource(this.http);
        this.portfolio = new PortfolioResource(this.http);
        this.contractAbis = new ContractAbisResource(this.http);
        this.pendingApprovals = new PendingApprovalsResource(this.http);
        this.envVars = new EnvVarsResource(this.http);
    }

    /** Standalone threat inspection (plt_, agent, or user JWT). */
    async inspectContent(
        body: InspectContentRequest,
    ): Promise<OneclawResponse<InspectContentResponse>> {
        return this.http.request<InspectContentResponse>(
            "POST",
            "/v1/shroud/inspect-content",
            { body },
        );
    }

}

/**
 * Factory function to create a new 1Claw SDK client.
 *
 * @example
 * ```ts
 * // User with API key
 * const client = createClient({
 *   baseUrl: "https://api.1claw.co",
 *   apiKey: "ocv_...",
 * });
 *
 * // Agent with API key
 * const agent = createClient({
 *   baseUrl: "https://api.1claw.co",
 *   apiKey: "ocv_...",
 *   agentId: "agent-uuid",
 * });
 *
 * // Pre-authenticated with JWT
 * const authed = createClient({
 *   baseUrl: "https://api.1claw.co",
 *   token: "eyJ...",
 * });
 * ```
 */
export function createClient(config: OneclawClientConfig): OneclawClient {
    return new OneclawClient(config);
}
