// Client
export { OneclawClient, createClient } from "./core/client";

// Core internals (for advanced usage)
export { HttpClient } from "./core/http";

// Resource modules
export { VaultResource } from "./resources/vault";
export { SecretsResource } from "./resources/secrets";
export { AccessResource } from "./resources/access";
export { AgentsResource } from "./resources/agents";
export { SharingResource } from "./resources/sharing";
export { ApprovalsResource } from "./resources/approvals";
export { RelaysResource, type AgentRelay, type AgentRelayMessage } from "./resources/relays";
export { BillingResource } from "./resources/billing";
export { AuditResource } from "./resources/audit";
export { OrgResource } from "./resources/org";
export { SpendResource } from "./resources/spend";
export { AuthResource, generatePKCE, buildAuthorizeUrl } from "./resources/auth";
export type {
    OAuthTokenRequest,
    OAuthTokenResponse,
    EmailOtpSendRequest,
    EmailOtpSendResponse,
    EmailOtpVerifyRequest,
    EmailOtpVerifyResponse,
    SocialLoginRequest,
    SocialLoginResponse,
} from "./resources/auth";
export { ApiKeysResource } from "./resources/api-keys";
export { ChainsResource } from "./resources/chains";
export { X402Resource } from "./resources/x402";
export { TreasuryResource } from "./resources/treasury";
export type {
    TreasuryListResponse,
    AccessRequestListResponse,
} from "./resources/treasury";
export { SigningKeysResource } from "./resources/signing-keys";
export { PlatformResource, ScopedPlatformClient } from "./resources/platform";
export type {
    PlatformAppStatsResponse,
    CreateConnectionRuntimeRequest,
    UpdateConnectionRuntimeRequest,
    ConnectionRuntimeResponse,
    ConnectionRuntimeLogsResponse,
    DelegationRequestStatus,
    ApprovalRequestStatus,
    JobGrant,
    RevealRequestStatus,
    RuntimePairRequestStatus,
    BrowserAccessRequestStatus,
} from "./resources/platform";
export { TreasuryWalletsResource } from "./resources/treasury-wallets";
export { KeyCustodyResource } from "./resources/key-custody";
export type {
    TssPendingApproval,
    TssChainsResponse,
    TssPrfSaltResponse,
    PutClientShareRequest,
    ClientShareResponse,
    ClientShareListResponse,
    ConfirmTssKitRequest,
    RestoreTssShareRequest,
    TssKeygenBeginRequest,
    TssKeygenBeginResponse,
    TssKeygenRound2Request,
    TssKeygenRound2Response,
    TssKeygenCompleteRequest,
    TssKeygenCompleteResponse,
    TssSignBeginResponse,
    TssSignCompleteRequest,
    TssSignCompleteResponse,
    TssRefreshBeginResponse,
    TssRefreshRound2Request,
    TssRefreshRound2Response,
    TssRefreshCompleteRequest,
    TssRefreshCompleteResponse,
    TssRefreshCommitRequest,
    TssTreasuryPrepareRequest,
    TssTreasuryPrepareResponse,
    TssTreasuryBroadcastRequest,
    TreasuryWalletSendResponse,
    CreateMultisigWalletRequest,
    MultisigWalletResponse,
    MultisigPreparedRaw,
    MultisigSignedRawRequest,
    MultisigPrepareRequest,
    CreateMultisigSafeRequest,
    MultisigSafeResponse,
    MultisigSafeListResponse,
    MultisigSafePrepareRequest,
    MultisigSafePrepared,
    MultisigSafeExecuteRequest,
    MultisigSafeExecuteResponse,
} from "./resources/key-custody";
export { DevicesResource } from "./resources/devices";
export type {
    RegisterDeviceRequest,
    RegisterDeviceResponse,
    DeviceResponse,
    DeviceListResponse,
    DeviceChallengeRequest,
    DeviceChallengeResponse,
    DeviceAttestRequest,
    DeviceAttestResponse,
    PushTokenRequest,
} from "./resources/devices";
export { PasskeysResource } from "./resources/passkeys";
export type {
    PasskeyRegisterBeginResponse,
    PasskeyRegisterCompleteRequest,
    PasskeyRegisterCompleteResponse,
    PasskeyAssertBeginRequest,
    PasskeyAssertBeginResponse,
    PasskeyAssertCompleteRequest,
    PasskeyAssertCompleteResponse,
    PasskeyResponse,
    PasskeyListResponse,
} from "./resources/passkeys";
export type {
    GenerateTreasuryWalletsRequest,
    TreasuryWalletResponse,
    TreasuryWalletListResponse,
    TreasuryWalletExportResponse,
    TreasuryWalletBalanceResponse,
    NativeBalance as TreasuryNativeBalance,
    TokenBalance as TreasuryTokenBalance,
    SendFromWalletRequest,
    SendFromWalletResponse,
    SwapFromWalletRequest,
    SwapFromWalletResponse,
    WalletSpendPolicy,
    SpendPolicyResponse as EffectiveSpendPolicyResponse,
} from "./resources/treasury-wallets";
export { RiskResource } from "./resources/risk";
export { OtelResource, parseSseFrames, frameToEvent } from "./resources/otel";
export type {
    OtelTopology,
    OtelTopologyNode,
    OtelTopologyEdge,
    OtelNodeKind,
    OtelAgentStatus,
    OtelThreat,
    OtelBlastRadius,
    OtelSummary,
    OtelMetrics,
    OtelMetricBucket,
    OtelFlows,
    OtelFlowEdge,
    OtelAgentTrust,
    OtelTrustComponents,
    OtelSignal,
    OtelStreamEvent,
    OtelStreamOptions,
} from "./resources/otel";
export type {
    RiskEvent,
    RiskVerdict,
    Honeytoken,
    CreateHoneytokenRequest,
    ListRiskEventsParams,
} from "./resources/risk";
export { TokensResource } from "./resources/tokens";
export { BindingsResource } from "./resources/bindings";
export { CardsResource } from "./resources/cards";
export { PayResource } from "./resources/pay";
export { MemoryResource } from "./resources/memory";
export { AutomationsResource } from "./resources/automations";
export { RuntimesResource } from "./resources/runtimes";
export { DiscoveryResource } from "./resources/discovery";
export { ChatResource } from "./resources/chat";
export { ChannelsResource } from "./resources/channels";
export { WebhooksResource } from "./resources/webhooks";
export { ConnectorsResource } from "./resources/connectors";
export { NotificationTargetsResource } from "./resources/notification-targets";
export { PeersResource } from "./resources/peers";
export { OAuthConnectResource } from "./resources/oauth-connect";
export { CedarPoliciesResource } from "./resources/cedar-policies";
export { OpaPoliciesResource } from "./resources/opa-policies";
export { SubOrgsResource } from "./resources/sub-orgs";
export { PortfolioResource } from "./resources/portfolio";
export type { PortfolioParams } from "./resources/portfolio";
export { ContractAbisResource } from "./resources/contract-abis";
export { PendingApprovalsResource } from "./resources/pending-approvals";

// DPoP (Demonstration of Proof-of-Possession)
export { DPoPManager } from "./auth/dpop";

// CMEK (Customer-Managed Encryption Keys)
export {
    generateCmekKey,
    cmekFingerprint,
    cmekEncrypt,
    cmekDecrypt,
    toBase64,
    fromBase64,
} from "./cmek";

// Errors
export {
    OneclawError,
    AuthError,
    ResourceLimitExceededError,
    PaymentRequiredError,
    ApprovalRequiredError,
    NotFoundError,
    ConflictError,
    RateLimitError,
    ValidationError,
    ServerError,
} from "./core/errors";

// Plugin interfaces
export type {
    CryptoProvider,
    KeyMaterial,
    AuditSink,
    AuditSinkEvent,
    PolicyEngine,
    PolicyContext,
    PolicyDecision,
    PluginRegistry,
} from "./plugins";

// Types
export type {
    OneclawClientConfig,
    OneclawResponse,
    ResponseMeta,
    // Auth
    TokenRequest,
    AgentTokenRequest,
    UserApiKeyTokenRequest,
    GoogleAuthRequest,
    SignupRequest,
    TokenResponse,
    TokenExchangeRequest,
    TokenExchangeResponse,
    ChangePasswordRequest,
    // Account management
    UserProfileResponse,
    UpdateProfileRequest,
    DeleteAccountRequest,
    // API Keys
    CreateApiKeyRequest,
    ApiKeyResponse,
    ApiKeyCreatedResponse,
    ApiKeyListResponse,
    // Vaults
    CreateVaultRequest,
    EnableCmekRequest,
    EnableMpcRequest,
    CmekRotationJobResponse,
    VaultResponse,
    VaultListResponse,
    // Secrets
    PutSecretRequest,
    SecretMetadataResponse,
    SecretResponse,
    SecretListResponse,
    // Policies
    CreatePolicyRequest,
    UpdatePolicyRequest,
    PolicyResponse,
    PolicyListResponse,
    // Agents
    CreateAgentRequest,
    UpdateAgentRequest,
    AgentResponse,
    AgentCreatedResponse,
    AgentListResponse,
    AgentKeyRotatedResponse,
    AgentSelfResponse,
    EnrollAgentRequest,
    EnrollAgentResponse,
    EnrollmentStatusResponse,
    RequestedAccess,
    GrantedAccess,
    PasskeySafeSpendRequest,
    CreateChildAgentRequest,
    CreateRouterKeyRequest,
    CreateToolBindingRequest,
    SecretToolBinding,
    ToolBindingListResponse,
    RouterKey,
    RouterKeyCreatedResponse,
    RouterKeyListResponse,
    ChartResourceAction,
    ChartDiffResponse,
    ChartAppliedResource,
    ChartApplyResponse,
    PasskeySafeSpendResponse,
    BatchDeleteAgentsRequest,
    BatchDeleteAgentsResponse,
    // Chains
    ChainResponse,
    ChainListResponse,
    CreateChainRequest,
    UpdateChainRequest,
    // Transactions (Intents API)
    SubmitTransactionRequest,
    SignTransactionRequest,
    SignTransactionResponse,
    SimulateTransactionRequest,
    SimulateBundleRequest,
    SimulateBundleItem,
    SimulationResponse,
    BundleSimulationResponse,
    BalanceChange,
    TransactionResponse,
    TransactionListResponse,
    // Signing Keys (Multi-chain)
    CreateSigningKeyRequest,
    SigningKeyResponse,
    SigningKeyListResponse,
    SigningKeyBalanceResponse,
    // Token Registry
    KnownToken,
    KnownTokenListResponse,
    CreateKnownTokenRequest,
    TokenBalance,
    // Unified Sign Intent
    SignIntentRequest,
    SignIntentResponse,
    // Sharing
    CreateShareRequest,
    ShareResponse,
    SharedSecretResponse,
    // Organization
    OrgMemberResponse,
    OrgMemberListResponse,
    UpdateMemberRoleRequest,
    // Billing
    MonthSummary,
    UsageSummaryResponse,
    UsageEventResponse,
    UsageHistoryResponse,
    // Audit
    AuditQuery,
    AuditEvent,
    AuditEventsResponse,
    // x402
    PaymentAccept,
    PaymentRequirement,
    PaymentPayload,
    PaymentReceipt,
    X402Signer,
    // Approvals
    ApprovalRequest,
    ApprovalStatusFilter,
    CreateApprovalRequest,
    ApprovalListResponse,
    // Admin
    SettingResponse,
    SettingsListResponse,
    X402ConfigResponse,
    // Shroud Config
    ShroudConfig,
    ToolCallPolicy,
    OutputPolicy,
    SecretInjectionConfig,
    AdvancedRedactionConfig,
    SemanticPolicy,
    UnicodeNormalizationConfig,
    CommandInjectionConfig,
    SocialEngineeringConfig,
    EncodingDetectionConfig,
    NetworkDetectionConfig,
    FilesystemDetectionConfig,
    // Platform API
    CreatePlatformAppRequest,
    UpdatePlatformAppRequest,
    PlatformAppResponse,
    PlatformAppCreatedResponse,
    PlatformAppListResponse,
    CreateTemplateRequest,
    TemplateResponse,
    TemplateListResponse,
    UpsertPlatformUserRequest,
    PlatformUserResponse,
    LinkRequiredInfo,
    PlatformConnectedUserListResponse,
    BootstrapRequest,
    BootstrapResponse,
    ConnectedAppResponse,
    ConnectedAppListResponse,
    ClaimPreviewResponse,
    ClaimRedeemResponse,
    RotatePlatformKeyRequest,
    RotatePlatformKeyResponse,
    PlatformAppStats,
    RotateWebhookSecretResponse,
    // Execution Intents / Bindings
    CredentialSource,
    CreateBindingRequest,
    UpdateBindingRequest,
    BindingResponse,
    BindingListResponse,
    ExecuteRequest,
    ExecuteResponse,
    ExecutionEventResponse,
    ExecutionEventListResponse,
    TestBindingRequest,
    TestBindingResponse,
    // Payment Card Vault
    OrderCardRequest,
    CardResponse,
    CardListResponse,
    CardRevealResponse,
    UpdateCardRequest,
    ImportCardRequest,
    SearchGiftCardsRequest,
    // Memory
    PutMemoryRequest,
    MemoryEntryResponse,
    MemoryEntryListResponse,
    NamespaceListResponse,
    MemorySearchRequest,
    MemorySearchResponse,
    // Automations
    CreateAutomationRequest,
    UpdateAutomationRequest,
    AutomationResponse,
    AutomationListResponse,
    AutomationRunResponse,
    AutomationRunListResponse,
    AutomationRunStatus,
    AutomationPreset,
    AutomationPresetsResponse,
    // Webhooks
    CreateWebhookRequest,
    UpdateWebhookRequest,
    WebhookResponse,
    WebhookListResponse,
    // Runtimes
    CreateRuntimeRequest,
    UpdateRuntimeRequest,
    RuntimeResponse,
    RuntimeListResponse,
    SlugCheckResponse,
    ShellSessionRequest,
    ShellSessionResponse,
    // Discovery
    AgentCardResponse,
    DirectoryEntry,
    DirectoryResponse,
    UpdateDiscoveryRequest,
    MarketplaceAppEntry,
    MarketplaceResponse,
    OrgDirectoryAgent,
    OrgDirectoryResponse,
    OrgDirectoryParams,
    // Platform Delegation
    DelegationLogEntry,
    DelegationLogResponse,
    ConnectionResourcesResponse,
    UpdateConnectionDelegationRequest,
    // Agent Delegations
    CreateDelegationRequest,
    UpdateDelegationRequest,
    DelegationResponse,
    DelegationListResponse,
    // OAuth2
    OAuth2StatusResponse,
    // Chat
    SendChatMessageRequest,
    SendChatMessageResponse,
    ChatConversationResponse,
    ChatConversationListResponse,
    ChatMessageResponse,
    ConversationDetailResponse,
    // Channels
    CreateChannelRequest,
    UpdateChannelRequest,
    ChannelResponse,
    ChannelListResponse,
    SendChannelMessageRequest,
    ChannelMessageResponse,
    ChannelMessageListResponse,
    // OAuth / PKCE
    PKCEPair,
    UserInfoResponse,
    BuildAuthorizeUrlParams,
    OAuthRevokeRequest,
    OAuthRevokeResponse,
    OAuthConsentRevokeResponse,
    // OAuth Connected Accounts
    OAuthProviderScope,
    OAuthProviderResponse,
    OAuthProviderListResponse,
    OAuthConnectionResponse,
    OAuthConnectionListResponse,
    ConnectOAuthRequest,
    ConnectOAuthResponse,
    OAuthAppCredentialResponse,
    OAuthAppCredentialListResponse,
    SaveOAuthAppCredentialsRequest,
    // Policy Engine v2
    PolicyResponseV2,
    ImportKeyRequest,
    // Cedar Policies
    CreateCedarPolicyRequest,
    CedarPolicyResponse,
    CedarPolicyListResponse,
    CedarPolicyTestRequest,
    CedarPolicyTestResponse,
    // OPA Policies
    CreateOpaPolicyRequest,
    OpaPolicyResponse,
    OpaPolicyListResponse,
    OpaPolicyTestRequest,
    OpaPolicyTestResponse,
    // Sub-Organizations
    CreateSubOrgRequest,
    SubOrgResponse,
    SubOrgListResponse,
    SubOrgPermissionRequest,
    SubOrgAddUserRequest,
    SubOrgGenerateWalletsRequest,
    // Portfolio
    PortfolioResponse,
    PortfolioWalletEntry,
    PortfolioTokenBalance,
    // Smart Account Import
    ImportSmartAccountRequest,
    // Policy Backend Settings
    PolicyBackendSettings,
    UpdatePolicyBackendSettingsRequest,
    ShadowReportResponse,
    ShadowDivergenceEvent,
    // Contract ABI Registry
    CreateContractAbiRequest,
    ContractAbiResponse,
    ContractAbiListResponse,
    // Pending Approvals (Consensus)
    SubmitPendingApprovalRequest,
    PendingApprovalResponse,
    PendingApprovalSignature,
    PendingApprovalListResponse,
    ApprovePendingApprovalRequest,
    // Consensus Trigger
    ConsensusTrigger,
    ConsensusCondition,
    ApprovalRequirement,
    // Connectors
    ConnectorPreset,
    ConnectorPresetListResponse,
    ConnectorEventSource,
    InstallConnectorRequest,
    InstallConnectorResponse,
    InstalledConnectorListResponse,
    CreateEventSubscriptionRequest,
    EventSubscription,
    EventSubscriptionListResponse,
    PollEventSubscriptionResponse,
    // Health
    HealthResponse,
    // MCP
    McpToolDefinition,
    McpToolResult,
    // Generated OpenAPI types (raw spec access)
    paths,
    components,
    operations,
    ApiSchemas,
} from "./types";
export {
    generateJobKey,
    jobAccessRequest,
    jobSigningMessage,
    readJobSecret,
    writeJobSecret,
    type JobAccess,
    type JobAccessResult,
} from "./job-access";
export {
    verifyApprovalReceipt,
    approvalReceiptKeyThumbprint,
    approvalSummarySha256,
    canonicalJson,
    APPROVAL_RECEIPT_TYP,
    approvalPasskeyChallenge,
    verifyApprovalPasskey,
    APPROVAL_PASSKEY_DERIVATION,
    APPROVAL_PASSKEY_RP_ID,
    APPROVAL_PASSKEY_ORIGIN,
    type ApprovalPasskeySignature,
    type ApprovalReceiptKey,
    type ApprovalReceiptPayload,
} from "./approval-receipts";
