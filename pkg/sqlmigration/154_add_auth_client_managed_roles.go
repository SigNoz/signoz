package sqlmigration

import "encoding/json"

const (
	authClientMigrationSignozAdminRoleName     = "signoz-admin"
	authClientMigrationSignozEditorRoleName    = "signoz-editor"
	authClientMigrationSignozViewerRoleName    = "signoz-viewer"
	authClientMigrationSignozAnonymousRoleName = "signoz-anonymous"
	authClientMigrationManagedRoleType         = "managed"
)

var authClientMigrationManagedRoleNames = []string{
	authClientMigrationSignozAdminRoleName,
	authClientMigrationSignozEditorRoleName,
	authClientMigrationSignozViewerRoleName,
	authClientMigrationSignozAnonymousRoleName,
}

var authClientMigrationOrderedVerbs = []string{"create", "read", "update", "delete", "list", "assignee", "attach", "detach"}

// authClientMigrationManagedResourceBlocks is an ordered snapshot of the managed-role transactions migration 154 must restore.
var authClientMigrationManagedResourceBlocks = map[string][]authClientMigrationResourceBlock{
	authClientMigrationSignozAdminRoleName: {
		{resourceType: "role", kind: "role", verbs: []string{"attach", "detach"}},
		{resourceType: "user", kind: "user", verbs: []string{"attach", "detach"}},
		{resourceType: "serviceaccount", kind: "serviceaccount", verbs: []string{"attach", "detach"}},
		{resourceType: "metaresource", kind: "auth-domain", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "auth-client", verbs: []string{"read", "list", "create", "update", "delete"}},
		{resourceType: "metaresource", kind: "cloud-integration", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "cloud-integration-service", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "integration", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "factor-api-key", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "factor-password", verbs: []string{"read", "create", "list"}},
		{resourceType: "metaresource", kind: "license", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "subscription", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "org-preference", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "organization", kind: "organization", verbs: []string{"read", "update"}},
		{resourceType: "metaresource", kind: "public-dashboard", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "role", kind: "role", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "serviceaccount", kind: "serviceaccount", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "session", verbs: []string{"read", "delete", "list"}},
		{resourceType: "user", kind: "user", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "dashboard", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "pipeline", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "planned-maintenance", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "rule", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "saved-view", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "trace-funnel", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "ingestion-key", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "ingestion-limit", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "notification-channel", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "route-policy", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "apdex-setting", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "quick-filter", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "ttl-setting", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "deployment-host", verbs: []string{"list", "update"}},
		{resourceType: "metaresource", kind: "user-preference", verbs: []string{"read", "update", "list"}},
		{resourceType: "telemetryresource", kind: "logs", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "traces", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "metrics", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "audit-logs", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "meter-metrics", verbs: []string{"read"}},
		{resourceType: "metaresource", kind: "logs-field", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "traces-field", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "metrics-field", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "llm-pricing-rule", verbs: []string{"read", "update", "delete", "list"}},
	},
	authClientMigrationSignozEditorRoleName: {
		{resourceType: "metaresource", kind: "cloud-integration", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "dashboard", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "pipeline", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "planned-maintenance", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "rule", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "saved-view", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "trace-funnel", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "integration", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "ingestion-key", verbs: []string{"read", "update", "delete", "create", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "ingestion-limit", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "notification-channel", verbs: []string{"read", "list", "attach", "detach"}},
		{resourceType: "metaresource", kind: "route-policy", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "apdex-setting", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "quick-filter", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "ttl-setting", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "deployment-host", verbs: []string{"list"}},
		{resourceType: "metaresource", kind: "user-preference", verbs: []string{"read", "update", "list"}},
		{resourceType: "telemetryresource", kind: "logs", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "traces", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "metrics", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "meter-metrics", verbs: []string{"read"}},
		{resourceType: "metaresource", kind: "logs-field", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "traces-field", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "metrics-field", verbs: []string{"read", "update", "list"}},
		{resourceType: "metaresource", kind: "llm-pricing-rule", verbs: []string{"read", "list"}},
	},
	authClientMigrationSignozViewerRoleName: {
		{resourceType: "metaresource", kind: "cloud-integration", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "dashboard", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "pipeline", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "planned-maintenance", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "rule", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "saved-view", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "trace-funnel", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "integration", verbs: []string{"read", "update", "delete", "create", "list"}},
		{resourceType: "metaresource", kind: "notification-channel", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "route-policy", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "apdex-setting", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "quick-filter", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "ttl-setting", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "deployment-host", verbs: []string{"list"}},
		{resourceType: "metaresource", kind: "user-preference", verbs: []string{"read", "update", "list"}},
		{resourceType: "telemetryresource", kind: "logs", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "traces", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "metrics", verbs: []string{"read"}},
		{resourceType: "telemetryresource", kind: "meter-metrics", verbs: []string{"read"}},
		{resourceType: "metaresource", kind: "logs-field", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "traces-field", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "metrics-field", verbs: []string{"read", "list"}},
		{resourceType: "metaresource", kind: "llm-pricing-rule", verbs: []string{"read", "list"}},
	},
	authClientMigrationSignozAnonymousRoleName: {
		{resourceType: "metaresource", kind: "public-dashboard", verbs: []string{"read"}},
	},
}

type authClientMigrationResourceBlock struct {
	resourceType string
	kind         string
	verbs        []string
}

type authClientMigrationResource struct {
	Type string `json:"type"`
	Kind string `json:"kind"`
}

type authClientMigrationObjectGroup struct {
	Resource  authClientMigrationResource `json:"resource"`
	Selectors []string                    `json:"selectors"`
}

type authClientMigrationTransactionGroup struct {
	Relation    string                         `json:"relation"`
	ObjectGroup authClientMigrationObjectGroup `json:"objectGroup"`
}

func newAuthClientMigrationManagedRoleGroups() (map[string]string, error) {
	managedRoleGroups := make(map[string]string, len(authClientMigrationManagedRoleNames))

	for _, roleName := range authClientMigrationManagedRoleNames {
		groups := make([]authClientMigrationTransactionGroup, 0)

		for _, verb := range authClientMigrationOrderedVerbs {
			objectGroups := make([]authClientMigrationObjectGroup, 0)
			indexes := make(map[authClientMigrationResource]int)

			for _, block := range authClientMigrationManagedResourceBlocks[roleName] {
				resource := authClientMigrationResource{Type: block.resourceType, Kind: block.kind}
				for _, blockVerb := range block.verbs {
					if blockVerb != verb {
						continue
					}

					if index, ok := indexes[resource]; ok {
						objectGroups[index].Selectors = append(objectGroups[index].Selectors, "*")
						continue
					}

					indexes[resource] = len(objectGroups)
					objectGroups = append(objectGroups, authClientMigrationObjectGroup{Resource: resource, Selectors: []string{"*"}})
				}
			}

			for _, objectGroup := range objectGroups {
				groups = append(groups, authClientMigrationTransactionGroup{Relation: verb, ObjectGroup: objectGroup})
			}
		}

		data, err := json.Marshal(groups)
		if err != nil {
			return nil, err
		}

		managedRoleGroups[roleName] = string(data)
	}

	return managedRoleGroups, nil
}
