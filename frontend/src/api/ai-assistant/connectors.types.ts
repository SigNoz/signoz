export const CONNECTOR_WRITE_ACTION_TYPE = 'connector_write' as const;

/** Namespaces the AI service keeps for its own MCP servers. */
export const RESERVED_NAMESPACE_SLUGS = ['signoz', 'shell', 'assistant'];

export enum ConnectorErrorCodeDTO {
	connectors_disabled = 'connectors_disabled',
	connector_validation_failed = 'connector_validation_failed',
	connector_auth_invalid = 'connector_auth_invalid',
	connector_slug_conflict = 'connector_slug_conflict',
	connector_generation_conflict = 'connector_generation_conflict',
	connector_not_found = 'connector_not_found',
	connector_catalog_not_found = 'connector_catalog_not_found',
	connector_unreachable = 'connector_unreachable',
	idempotency_mismatch = 'idempotency_mismatch',
	idempotency_in_progress = 'idempotency_in_progress',
}

export enum ConnectorStatusDTO {
	pending = 'pending',
	healthy = 'healthy',
	degraded = 'degraded',
	auth_invalid = 'auth_invalid',
	unhealthy = 'unhealthy',
	unreachable = 'unreachable',
}

export enum ConnectorToolPolicyDTO {
	auto = 'auto',
	ask = 'ask',
	off = 'off',
}

export enum ConnectorResourceKindDTO {
	resource = 'resource',
	template = 'template',
}

export enum ConnectorAuthModeDTO {
	api_app_key = 'api_app_key',
	bearer_token = 'bearer_token',
}

export enum BulkToolPolicyActionDTO {
	auto_read_only = 'auto_read_only',
	ask_all = 'ask_all',
	disable_all = 'disable_all',
	reset_defaults = 'reset_defaults',
}

export enum ToolPolicySourceDTO {
	admin_override = 'admin_override',
	catalog_default = 'catalog_default',
	vendor_read_only_annotation = 'vendor_read_only_annotation',
	default_ask = 'default_ask',
}

export interface CatalogSiteDTO {
	code: string;
	label: string;
	host: string;
}

export interface CatalogCredentialFieldDTO {
	name: string;
	label: string;
	description: string;
	required: boolean;
	secret: boolean;
}

export interface CatalogAuthRecipeDTO {
	mode: ConnectorAuthModeDTO;
	label: string;
	description: string;
	leastPrivilegeGuide: string;
	fields: CatalogCredentialFieldDTO[];
}

export interface CatalogEntryDTO {
	connectorKey: string;
	displayName: string;
	description: string;
	iconKey: string;
	defaultNamespaceSlug: string;
	defaultSite: string;
	sites: CatalogSiteDTO[];
	authRecipes: CatalogAuthRecipeDTO[];
}

export interface CatalogListResponseDTO {
	catalogRevision: string;
	items: CatalogEntryDTO[];
}

export interface ConnectorToolSummaryDTO {
	toolName: string;
	title?: string | null;
	description?: string | null;
	annotations?: Record<string, unknown> | null;
	defaultPolicy: ConnectorToolPolicyDTO;
	effectivePolicy: ConnectorToolPolicyDTO;
	policySource: ToolPolicySourceDTO;
	adminOverride?: ConnectorToolPolicyDTO | null;
	toolSchemaHash: string;
}

export interface ConnectorResourceSummaryDTO {
	kind: ConnectorResourceKindDTO;
	uri: string;
	name?: string | null;
	title?: string | null;
	description?: string | null;
	mimeType?: string | null;
}

export interface ConnectionSummaryDTO {
	id: string;
	connectorKey: string;
	displayName: string;
	namespaceSlug: string;
	providerSite?: string | null;
	iconKey: string;
	enabled: boolean;
	status: ConnectorStatusDTO;
	resourcesEnabled: boolean;
	configGeneration: number;
	currentCredentialGeneration?: number | null;
	currentSnapshotVersion?: number | null;
	toolCount: number;
	autoToolCount: number;
	resourceCount: number;
	softAutoToolsWarning: boolean;
	lastHealthCheckAt?: string | null;
	healthFailureCount: number;
	healthErrorCode?: string | null;
	routingNote?: string | null;
	createdBy: string;
	updatedBy: string;
	createdAt: string;
	updatedAt: string;
}

export interface ConnectionDetailDTO extends ConnectionSummaryDTO {
	authMode?: ConnectorAuthModeDTO | null;
	maskedCredentials: Record<string, string>;
	providerIdentity?: Record<string, unknown> | null;
	tools: ConnectorToolSummaryDTO[];
	resources: ConnectorResourceSummaryDTO[];
}

export interface ConnectionListResponseDTO {
	items: ConnectionSummaryDTO[];
	nextCursor?: string | null;
}

export interface CreateConnectionRequestDTO {
	connectorKey: string;
	displayName: string;
	namespaceSlug?: string | null;
	providerSite?: string | null;
	authMode: ConnectorAuthModeDTO;
	credentials: Record<string, string>;
	resourcesEnabled?: boolean;
	toolPolicies?: Record<string, ConnectorToolPolicyDTO>;
	routingNote?: string | null;
}

export interface UpdateConnectionRequestDTO {
	displayName?: string | null;
	enabled?: boolean | null;
	resourcesEnabled?: boolean | null;
	providerSite?: string | null;
	routingNote?: string | null;
	toolPolicies?: Record<string, ConnectorToolPolicyDTO | null> | null;
	bulkToolPolicy?: BulkToolPolicyActionDTO | null;
	authMode?: ConnectorAuthModeDTO | null;
	credentials?: Record<string, string> | null;
}

export interface TestConnectionRequestDTO {
	providerSite?: string | null;
	authMode?: ConnectorAuthModeDTO | null;
	credentials?: Record<string, string> | null;
}

export interface TestConnectionResponseDTO {
	ok: boolean;
	status: ConnectorStatusDTO;
	errorCode?: string | null;
	message: string;
	protocolRevision?: string | null;
	toolCount: number;
	resourceCount: number;
	providerIdentity?: Record<string, unknown> | null;
}

export interface RefreshConnectionResponseDTO {
	connectionId: string;
	snapshotVersion: number;
	contentHash: string;
	snapshotChanged: boolean;
	changedTools: string[];
	demotedTools: string[];
	toolCount: number;
	resourceCount: number;
	status: ConnectorStatusDTO;
}

export interface ConnectorApprovalDiffPayload {
	connector: {
		connectionId?: string;
		connectorKey?: string;
		displayName?: string;
		namespaceSlug?: string;
		toolName?: string;
	};
	arguments?: Record<string, unknown>;
}
