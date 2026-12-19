package s1000sqlmigration

import (
	"context"
	"path/filepath"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/SigNoz/signoz/pkg/instrumentation/instrumentationtest"
	"github.com/SigNoz/signoz/pkg/sqlmigration"
	"github.com/SigNoz/signoz/pkg/sqlschema"
	"github.com/SigNoz/signoz/pkg/sqlschema/sqlitesqlschema"
	"github.com/SigNoz/signoz/pkg/sqlschema/sqlschematest"
	"github.com/SigNoz/signoz/pkg/sqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlitesqlstore"
	"github.com/SigNoz/signoz/pkg/sqlstore/sqlstoretest"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"github.com/uptrace/bun"
)

func TestV1000Migration(t *testing.T) {
	providerSettings := instrumentationtest.New().ToProviderSettings()

	testCases := []struct {
		name              string
		provider          string
		tables            map[string]*sqlschema.Table
		uniqueConstraints map[string][]*sqlschema.UniqueConstraint
		indices           map[string]sqlschema.Index
		expectedTableSQLs []string
		expectedIndexSQLs []string
		migrationHistory  []string
	}{
		{
			name:              "StartWithEmptyDatabaseOnSQLite",
			provider:          "sqlite",
			tables:            map[string]*sqlschema.Table{},
			uniqueConstraints: map[string][]*sqlschema.UniqueConstraint{},
			indices:           map[string]sqlschema.Index{},
			expectedTableSQLs: []string{
				`CREATE TABLE IF NOT EXISTS "organizations" ("id" TEXT NOT NULL, "name" TEXT, "display_name" TEXT NOT NULL, "alias" TEXT, "key" BIGINT, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, CONSTRAINT "pk_organizations" PRIMARY KEY ("id"))`,
				`CREATE TABLE IF NOT EXISTS "users" ("created_at" TIMESTAMP, "updated_at" TIMESTAMP, "id" TEXT NOT NULL, "display_name" TEXT NOT NULL, "email" TEXT NOT NULL, "org_id" TEXT NOT NULL, "is_root" BOOLEAN NOT NULL, "status" TEXT NOT NULL, CONSTRAINT "pk_users" PRIMARY KEY ("id"), CONSTRAINT "fk_users_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "saved_view" ("id" TEXT NOT NULL, "org_id" TEXT NOT NULL, "name" TEXT NOT NULL, "source" TEXT NOT NULL, "data" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "created_by" TEXT NOT NULL, "updated_by" TEXT NOT NULL, CONSTRAINT "pk_saved_view" PRIMARY KEY ("id"), CONSTRAINT "fk_saved_view_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "pipelines" ("id" TEXT NOT NULL, "order_id" INTEGER, "enabled" BOOLEAN, "created_by" TEXT, "created_at" TIMESTAMP, "name" TEXT NOT NULL, "alias" TEXT NOT NULL, "description" TEXT, "filter" TEXT NOT NULL, "config_json" TEXT, "org_id" TEXT NOT NULL, "updated_by" TEXT, "updated_at" TIMESTAMP, CONSTRAINT "pk_pipelines" PRIMARY KEY ("id"), CONSTRAINT "fk_pipelines_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "notification_channel" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "display_name" TEXT, "type" TEXT, "data" TEXT, "org_id" TEXT, "name" TEXT NOT NULL, "spec" TEXT, CONSTRAINT "pk_notification_channel" PRIMARY KEY ("id"), CONSTRAINT "fk_notification_channel_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "alertmanager_config" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "config" TEXT NOT NULL, "hash" TEXT NOT NULL, "org_id" TEXT NOT NULL, CONSTRAINT "pk_alertmanager_config" PRIMARY KEY ("id"), CONSTRAINT "fk_alertmanager_config_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "alertmanager_state" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "silences" TEXT, "nflog" TEXT, "org_id" TEXT NOT NULL, CONSTRAINT "pk_alertmanager_state" PRIMARY KEY ("id"), CONSTRAINT "fk_alertmanager_state_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "org_preference" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "value" TEXT NOT NULL, "org_id" TEXT NOT NULL, CONSTRAINT "pk_org_preference" PRIMARY KEY ("id"), CONSTRAINT "fk_org_preference_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "user_preference" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "value" TEXT NOT NULL, "user_id" TEXT NOT NULL, CONSTRAINT "pk_user_preference" PRIMARY KEY ("id"), CONSTRAINT "fk_user_preference_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "apdex_setting" ("id" TEXT NOT NULL, "org_id" TEXT, "service_name" TEXT, "threshold" NUMERIC NOT NULL, "exclude_status_codes" TEXT NOT NULL, CONSTRAINT "pk_apdex_setting" PRIMARY KEY ("id"), CONSTRAINT "fk_apdex_setting_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "ttl_setting" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "transaction_id" TEXT NOT NULL, "table_name" TEXT NOT NULL, "ttl" INTEGER NOT NULL DEFAULT 0, "cold_storage_ttl" INTEGER NOT NULL DEFAULT 0, "status" TEXT NOT NULL, "condition" TEXT, "org_id" TEXT NOT NULL, CONSTRAINT "pk_ttl_setting" PRIMARY KEY ("id"), CONSTRAINT "fk_ttl_setting_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "virtual_field" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "created_by" TEXT, "updated_by" TEXT, "name" TEXT NOT NULL, "expression" TEXT NOT NULL, "description" TEXT, "signal" TEXT NOT NULL, "org_id" TEXT NOT NULL, CONSTRAINT "pk_virtual_field" PRIMARY KEY ("id"), CONSTRAINT "fk_virtual_field_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "installed_integration" ("id" TEXT NOT NULL, "type" TEXT, "config" TEXT, "installed_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP, "org_id" TEXT, CONSTRAINT "pk_installed_integration" PRIMARY KEY ("id"), CONSTRAINT "fk_installed_integration_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "cloud_integration" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "provider" TEXT, "config" TEXT, "account_id" TEXT, "last_agent_report" TEXT, "removed_at" TIMESTAMP, "org_id" TEXT, CONSTRAINT "pk_cloud_integration" PRIMARY KEY ("id"), CONSTRAINT "fk_cloud_integration_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "cloud_integration_service" ("id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "type" TEXT NOT NULL, "config" TEXT, "cloud_integration_id" TEXT NOT NULL, CONSTRAINT "pk_cloud_integration_service" PRIMARY KEY ("id"), CONSTRAINT "fk_cloud_integration_service_cloud_integration_id" FOREIGN KEY ("cloud_integration_id") REFERENCES "cloud_integration" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "rule" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "created_by" TEXT, "updated_by" TEXT, "deleted" INTEGER NOT NULL DEFAULT 0, "data" TEXT NOT NULL, "org_id" TEXT, CONSTRAINT "pk_rule" PRIMARY KEY ("id"), CONSTRAINT "fk_rule_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "planned_maintenance" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "created_by" TEXT, "updated_by" TEXT, "name" TEXT NOT NULL, "description" TEXT, "schedule" TEXT NOT NULL, "org_id" TEXT, "scope" TEXT, CONSTRAINT "pk_planned_maintenance" PRIMARY KEY ("id"), CONSTRAINT "fk_planned_maintenance_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "planned_maintenance_rule" ("id" TEXT NOT NULL, "planned_maintenance_id" TEXT, "rule_id" TEXT, CONSTRAINT "pk_planned_maintenance_rule" PRIMARY KEY ("id"), CONSTRAINT "fk_planned_maintenance_rule_planned_maintenance_id" FOREIGN KEY ("planned_maintenance_id") REFERENCES "planned_maintenance" ("id"), CONSTRAINT "fk_planned_maintenance_rule_rule_id" FOREIGN KEY ("rule_id") REFERENCES "rule" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "quick_filter" ("id" TEXT NOT NULL, "org_id" TEXT NOT NULL, "filter" TEXT NOT NULL, "source" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, CONSTRAINT "pk_quick_filter" PRIMARY KEY ("id"), CONSTRAINT "fk_quick_filter_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "factor_password" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "password" TEXT NOT NULL, "temporary" BOOLEAN NOT NULL, "user_id" TEXT NOT NULL, CONSTRAINT "pk_factor_password" PRIMARY KEY ("id"), CONSTRAINT "fk_factor_password_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "reset_password_token" ("id" TEXT NOT NULL, "token" TEXT NOT NULL, "password_id" TEXT NOT NULL, "expires_at" TIMESTAMP, CONSTRAINT "pk_reset_password_token" PRIMARY KEY ("id"), CONSTRAINT "fk_reset_password_token_password_id" FOREIGN KEY ("password_id") REFERENCES "factor_password" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "service_account" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "email" TEXT NOT NULL, "status" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "org_id" TEXT NOT NULL, CONSTRAINT "pk_service_account" PRIMARY KEY ("id"), CONSTRAINT "fk_service_account_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "factor_api_key" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "key" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "expires_at" INTEGER NOT NULL, "last_observed_at" TIMESTAMP NOT NULL, "service_account_id" TEXT NOT NULL, CONSTRAINT "pk_factor_api_key" PRIMARY KEY ("id"), CONSTRAINT "fk_factor_api_key_service_account_id" FOREIGN KEY ("service_account_id") REFERENCES "service_account" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "license" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "key" TEXT NOT NULL, "data" TEXT, "last_validated_at" TIMESTAMP NOT NULL, "org_id" TEXT NOT NULL, CONSTRAINT "pk_license" PRIMARY KEY ("id"), CONSTRAINT "fk_license_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "trace_funnel" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "created_by" TEXT, "updated_by" TEXT, "name" TEXT NOT NULL, "description" TEXT, "org_id" TEXT NOT NULL, "steps" TEXT NOT NULL, "tags" TEXT, CONSTRAINT "pk_trace_funnel" PRIMARY KEY ("id"), CONSTRAINT "fk_trace_funnel_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "dashboard" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "created_by" TEXT, "updated_by" TEXT, "data" TEXT NOT NULL, "locked" BOOLEAN NOT NULL DEFAULT false, "org_id" TEXT NOT NULL, "source" TEXT NOT NULL, "name" TEXT NOT NULL, CONSTRAINT "pk_dashboard" PRIMARY KEY ("id"), CONSTRAINT "fk_dashboard_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "agent" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "agent_id" TEXT NOT NULL, "org_id" TEXT NOT NULL, "terminated_at" TIMESTAMP, "status" TEXT NOT NULL, "config" TEXT NOT NULL, CONSTRAINT "pk_agent" PRIMARY KEY ("id"), CONSTRAINT "fk_agent_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "agent_config_version" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "created_by" TEXT, "updated_by" TEXT, "org_id" TEXT NOT NULL, "version" INTEGER, "element_type" TEXT NOT NULL, "deploy_status" TEXT NOT NULL DEFAULT 'dirty', "deploy_sequence" INTEGER, "deploy_result" TEXT, "hash" TEXT, "config" TEXT, CONSTRAINT "pk_agent_config_version" PRIMARY KEY ("id"), CONSTRAINT "fk_agent_config_version_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "agent_config_element" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "element_id" TEXT NOT NULL, "element_type" TEXT NOT NULL, "version_id" TEXT NOT NULL, CONSTRAINT "pk_agent_config_element" PRIMARY KEY ("id"), CONSTRAINT "fk_agent_config_element_version_id" FOREIGN KEY ("version_id") REFERENCES "agent_config_version" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "auth_domain" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "data" TEXT NOT NULL, "org_id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_auth_domain" PRIMARY KEY ("id"), CONSTRAINT "fk_auth_domain_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "route_policy" ("id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "created_by" TEXT NOT NULL, "updated_by" TEXT NOT NULL, "expression" TEXT NOT NULL, "kind" TEXT NOT NULL, "channels" TEXT NOT NULL, "name" TEXT NOT NULL, "description" TEXT, "enabled" BOOLEAN NOT NULL DEFAULT true, "tags" TEXT, "org_id" TEXT NOT NULL, CONSTRAINT "pk_route_policy" PRIMARY KEY ("id"), CONSTRAINT "fk_route_policy_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "auth_token" ("id" TEXT NOT NULL, "meta" TEXT NOT NULL, "prev_access_token" TEXT, "access_token" TEXT NOT NULL, "prev_refresh_token" TEXT, "refresh_token" TEXT NOT NULL, "last_observed_at" TIMESTAMP, "rotated_at" TIMESTAMP, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "user_id" TEXT NOT NULL, CONSTRAINT "pk_auth_token" PRIMARY KEY ("id"), CONSTRAINT "fk_auth_token_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "public_dashboard" ("id" TEXT NOT NULL, "time_range_enabled" BOOLEAN NOT NULL, "default_time_range" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "dashboard_id" TEXT NOT NULL, CONSTRAINT "pk_public_dashboard" PRIMARY KEY ("id"), CONSTRAINT "fk_public_dashboard_dashboard_id" FOREIGN KEY ("dashboard_id") REFERENCES "dashboard" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "role" ("id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "name" TEXT NOT NULL, "description" TEXT, "type" TEXT NOT NULL, "org_id" TEXT NOT NULL, "transaction_groups" TEXT, CONSTRAINT "pk_role" PRIMARY KEY ("id"), CONSTRAINT "fk_role_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "user_role" ("id" TEXT NOT NULL, "user_id" TEXT NOT NULL, "role_id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_user_role" PRIMARY KEY ("id"), CONSTRAINT "fk_user_role_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id"), CONSTRAINT "fk_user_role_role_id" FOREIGN KEY ("role_id") REFERENCES "role" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "service_account_role" ("id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "service_account_id" TEXT NOT NULL, "role_id" TEXT NOT NULL, CONSTRAINT "pk_service_account_role" PRIMARY KEY ("id"), CONSTRAINT "fk_service_account_role_service_account_id" FOREIGN KEY ("service_account_id") REFERENCES "service_account" ("id"), CONSTRAINT "fk_service_account_role_role_id" FOREIGN KEY ("role_id") REFERENCES "role" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "llm_pricing_rule" ("id" TEXT NOT NULL, "source_id" TEXT, "model" TEXT NOT NULL, "provider" TEXT NOT NULL, "model_pattern" TEXT NOT NULL, "unit" TEXT NOT NULL, "pricing" TEXT NOT NULL DEFAULT '{}', "is_override" BOOLEAN NOT NULL DEFAULT false, "synced_at" TIMESTAMP, "enabled" BOOLEAN NOT NULL DEFAULT true, "org_id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "created_by" TEXT NOT NULL, "updated_by" TEXT NOT NULL, CONSTRAINT "pk_llm_pricing_rule" PRIMARY KEY ("id"), CONSTRAINT "fk_llm_pricing_rule_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "span_mapper_group" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "condition" TEXT NOT NULL, "enabled" BOOLEAN NOT NULL DEFAULT true, "org_id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "created_by" TEXT NOT NULL, "updated_by" TEXT NOT NULL, "origin" TEXT NOT NULL DEFAULT 'user', "version" BIGINT NOT NULL DEFAULT 0, CONSTRAINT "pk_span_mapper_group" PRIMARY KEY ("id"), CONSTRAINT "fk_span_mapper_group_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "span_mapper" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "field_context" TEXT NOT NULL, "config" TEXT NOT NULL, "enabled" BOOLEAN NOT NULL DEFAULT true, "group_id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "created_by" TEXT NOT NULL, "updated_by" TEXT NOT NULL, "origin" TEXT NOT NULL DEFAULT 'user', CONSTRAINT "pk_span_mapper" PRIMARY KEY ("id"), CONSTRAINT "fk_span_mapper_group_id" FOREIGN KEY ("group_id") REFERENCES "span_mapper_group" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "tag" ("id" TEXT NOT NULL, "key" TEXT NOT NULL, "value" TEXT NOT NULL, "org_id" TEXT NOT NULL, "kind" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_tag" PRIMARY KEY ("id"), CONSTRAINT "fk_tag_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "tag_relation" ("id" TEXT NOT NULL, "kind" TEXT NOT NULL, "resource_id" TEXT NOT NULL, "tag_id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "rank" INTEGER NOT NULL, CONSTRAINT "pk_tag_relation" PRIMARY KEY ("id"), CONSTRAINT "fk_tag_relation_tag_id" FOREIGN KEY ("tag_id") REFERENCES "tag" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "integration_dashboard" ("id" TEXT NOT NULL, "dashboard_id" TEXT NOT NULL, "provider" TEXT NOT NULL, "slug" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_integration_dashboard" PRIMARY KEY ("id"), CONSTRAINT "fk_integration_dashboard_dashboard_id" FOREIGN KEY ("dashboard_id") REFERENCES "dashboard" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "user_dashboard_preference" ("id" TEXT NOT NULL, "user_id" TEXT NOT NULL, "dashboard_id" TEXT NOT NULL, "is_pinned" BOOLEAN NOT NULL DEFAULT false, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_user_dashboard_preference" PRIMARY KEY ("id"), CONSTRAINT "fk_user_dashboard_preference_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id"), CONSTRAINT "fk_user_dashboard_preference_dashboard_id" FOREIGN KEY ("dashboard_id") REFERENCES "dashboard" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "dashboard_view" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "data" TEXT NOT NULL, "org_id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_dashboard_view" PRIMARY KEY ("id"), CONSTRAINT "fk_dashboard_view_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "metric_reduction_rule" ("id" TEXT NOT NULL, "org_id" TEXT NOT NULL, "metric_name" TEXT NOT NULL, "match_type" TEXT NOT NULL, "labels" TEXT NOT NULL DEFAULT '[]', "effective_from" TIMESTAMP NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "created_by" TEXT NOT NULL, "updated_by" TEXT NOT NULL, CONSTRAINT "pk_metric_reduction_rule" PRIMARY KEY ("id"), CONSTRAINT "fk_metric_reduction_rule_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "system_dashboard" ("id" TEXT NOT NULL, "org_id" TEXT NOT NULL, "dashboard_id" TEXT NOT NULL, "name" TEXT NOT NULL, "version" BIGINT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_system_dashboard" PRIMARY KEY ("id"), CONSTRAINT "fk_system_dashboard_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"), CONSTRAINT "fk_system_dashboard_dashboard_id" FOREIGN KEY ("dashboard_id") REFERENCES "dashboard" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "rule_view" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "data" TEXT NOT NULL, "org_id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_rule_view" PRIMARY KEY ("id"), CONSTRAINT "fk_rule_view_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "tuple" ("store" TEXT NOT NULL, "object_type" TEXT NOT NULL, "object_id" TEXT NOT NULL, "relation" TEXT NOT NULL, "user_object_type" TEXT NOT NULL, "user_object_id" TEXT NOT NULL, "user_relation" TEXT NOT NULL, "user_type" TEXT NOT NULL, "ulid" TEXT NOT NULL, "inserted_at" TIMESTAMP NOT NULL, "condition_name" TEXT, "condition_context" TEXT, CONSTRAINT "pk_tuple" PRIMARY KEY ("store", "object_type", "object_id", "relation", "user_object_type", "user_object_id", "user_relation"))`,
				`CREATE TABLE IF NOT EXISTS "authorization_model" ("store" TEXT NOT NULL, "authorization_model_id" TEXT NOT NULL, "schema_version" TEXT NOT NULL DEFAULT 1.1, "serialized_protobuf" TEXT NOT NULL, CONSTRAINT "pk_authorization_model" PRIMARY KEY ("store", "authorization_model_id"))`,
				`CREATE TABLE IF NOT EXISTS "store" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP, "deleted_at" TIMESTAMP, CONSTRAINT "pk_store" PRIMARY KEY ("id"))`,
				`CREATE TABLE IF NOT EXISTS "assertion" ("store" TEXT NOT NULL, "authorization_model_id" TEXT NOT NULL, "assertions" TEXT, CONSTRAINT "pk_assertion" PRIMARY KEY ("store", "authorization_model_id"))`,
				`CREATE TABLE IF NOT EXISTS "changelog" ("store" TEXT NOT NULL, "object_type" TEXT NOT NULL, "object_id" TEXT NOT NULL, "relation" TEXT NOT NULL, "user_object_type" TEXT NOT NULL, "user_object_id" TEXT NOT NULL, "user_relation" TEXT NOT NULL, "condition_name" TEXT, "condition_context" TEXT, "operation" INTEGER NOT NULL, "ulid" TEXT NOT NULL, "inserted_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_changelog" PRIMARY KEY ("store", "ulid", "object_type"))`,
			},
			expectedIndexSQLs: []string{
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_organizations_name" ON "organizations" ("name")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_organizations_alias" ON "organizations" ("alias")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_organizations_key" ON "organizations" ("key")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "puq_users_email_org_id_471d6134" ON "users" ("email", "org_id") WHERE status != 'deleted'`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_alertmanager_config_org_id" ON "alertmanager_config" ("org_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_alertmanager_state_org_id" ON "alertmanager_state" ("org_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_org_preference_name_org_id" ON "org_preference" ("name", "org_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_user_preference_name_user_id" ON "user_preference" ("name", "user_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_installed_integration_type_org_id" ON "installed_integration" ("type", "org_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_cloud_integration_service_cloud_integration_id_type" ON "cloud_integration_service" ("cloud_integration_id", "type")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_quick_filter_org_id_source" ON "quick_filter" ("org_id", "source")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_factor_password_user_id" ON "factor_password" ("user_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_reset_password_token_password_id" ON "reset_password_token" ("password_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_reset_password_token_token" ON "reset_password_token" ("token")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_factor_api_key_key" ON "factor_api_key" ("key")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_factor_api_key_name_service_account_id" ON "factor_api_key" ("name", "service_account_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_license_key" ON "license" ("key")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_agent_agent_id" ON "agent" ("agent_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_agent_config_version_org_id_version_element_type" ON "agent_config_version" ("org_id", "version", "element_type")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_agent_config_element_element_id_element_type_version_id" ON "agent_config_element" ("element_id", "element_type", "version_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_auth_domain_name_org_id" ON "auth_domain" ("name", "org_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_public_dashboard_dashboard_id" ON "public_dashboard" ("dashboard_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_role_name_org_id" ON "role" ("name", "org_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_user_role_user_id_role_id" ON "user_role" ("user_id", "role_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "puq_service_account_name_org_id_471d6134" ON "service_account" ("name", "org_id") WHERE status != 'deleted'`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "puq_service_account_email_org_id_471d6134" ON "service_account" ("email", "org_id") WHERE status != 'deleted'`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_service_account_role_service_account_id_role_id" ON "service_account_role" ("service_account_id", "role_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "puq_llm_pricing_rule_org_id_source_id_7a2889be" ON "llm_pricing_rule" ("org_id", "source_id") WHERE source_id IS NOT NULL`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_span_mapper_group_org_id_name" ON "span_mapper_group" ("org_id", "name")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_span_mapper_group_id_name" ON "span_mapper" ("group_id", "name")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_tag_relation_kind_resource_id_tag_id" ON "tag_relation" ("kind", "resource_id", "tag_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_tuple_ulid" ON "tuple" ("ulid")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_auth_token_access_token" ON "auth_token" ("access_token")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_auth_token_refresh_token" ON "auth_token" ("refresh_token")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_apdex_setting_service_name_org_id" ON "apdex_setting" ("service_name", "org_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "puq_cloud_integration_account_id_provider_org_id_67f5b2fc" ON "cloud_integration" ("account_id", "provider", "org_id") WHERE removed_at IS NULL`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_dashboard_org_id_name" ON "dashboard" ("org_id", "name")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_integration_dashboard_dashboard_id" ON "integration_dashboard" ("dashboard_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_user_dashboard_preference_user_id_dashboard_id" ON "user_dashboard_preference" ("user_id", "dashboard_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_metric_reduction_rule_org_id_metric_name" ON "metric_reduction_rule" ("org_id", "metric_name")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_tag_a36c51df" ON "tag" (org_id, kind, LOWER(key), LOWER(value))`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_saved_view_org_id_name" ON "saved_view" ("org_id", "name")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_system_dashboard_org_id_name" ON "system_dashboard" ("org_id", "name")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_system_dashboard_dashboard_id" ON "system_dashboard" ("dashboard_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_notification_channel_org_id_name" ON "notification_channel" ("org_id", "name")`,
				`CREATE INDEX IF NOT EXISTS "idx_rule_view_org_id" ON "rule_view" ("org_id")`,
			},
		},
		{
			name:              "StartWithMigration152HistoryOnPostgres",
			provider:          "postgres",
			migrationHistory:  []string{"152"},
			tables:            map[string]*sqlschema.Table{},
			uniqueConstraints: map[string][]*sqlschema.UniqueConstraint{},
			indices:           map[string]sqlschema.Index{},
			expectedTableSQLs: []string{
				`CREATE TABLE IF NOT EXISTS "organizations" ("id" TEXT NOT NULL, "name" TEXT, "display_name" TEXT NOT NULL, "alias" TEXT, "key" BIGINT, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, CONSTRAINT "pk_organizations" PRIMARY KEY ("id"))`,
				`CREATE TABLE IF NOT EXISTS "users" ("created_at" TIMESTAMP, "updated_at" TIMESTAMP, "id" TEXT NOT NULL, "display_name" TEXT NOT NULL, "email" TEXT NOT NULL, "org_id" TEXT NOT NULL, "is_root" BOOLEAN NOT NULL, "status" TEXT NOT NULL, CONSTRAINT "pk_users" PRIMARY KEY ("id"), CONSTRAINT "fk_users_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "saved_view" ("id" TEXT NOT NULL, "org_id" TEXT NOT NULL, "name" TEXT NOT NULL, "source" TEXT NOT NULL, "data" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "created_by" TEXT NOT NULL, "updated_by" TEXT NOT NULL, CONSTRAINT "pk_saved_view" PRIMARY KEY ("id"), CONSTRAINT "fk_saved_view_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "pipelines" ("id" TEXT NOT NULL, "order_id" INTEGER, "enabled" BOOLEAN, "created_by" TEXT, "created_at" TIMESTAMP, "name" TEXT NOT NULL, "alias" TEXT NOT NULL, "description" TEXT, "filter" TEXT NOT NULL, "config_json" TEXT, "org_id" TEXT NOT NULL, "updated_by" TEXT, "updated_at" TIMESTAMP, CONSTRAINT "pk_pipelines" PRIMARY KEY ("id"), CONSTRAINT "fk_pipelines_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "notification_channel" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "display_name" TEXT, "type" TEXT, "data" TEXT, "org_id" TEXT, "name" TEXT NOT NULL, "spec" TEXT, CONSTRAINT "pk_notification_channel" PRIMARY KEY ("id"), CONSTRAINT "fk_notification_channel_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "alertmanager_config" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "config" TEXT NOT NULL, "hash" TEXT NOT NULL, "org_id" TEXT NOT NULL, CONSTRAINT "pk_alertmanager_config" PRIMARY KEY ("id"), CONSTRAINT "fk_alertmanager_config_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "alertmanager_state" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "silences" TEXT, "nflog" TEXT, "org_id" TEXT NOT NULL, CONSTRAINT "pk_alertmanager_state" PRIMARY KEY ("id"), CONSTRAINT "fk_alertmanager_state_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "org_preference" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "value" TEXT NOT NULL, "org_id" TEXT NOT NULL, CONSTRAINT "pk_org_preference" PRIMARY KEY ("id"), CONSTRAINT "fk_org_preference_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "user_preference" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "value" TEXT NOT NULL, "user_id" TEXT NOT NULL, CONSTRAINT "pk_user_preference" PRIMARY KEY ("id"), CONSTRAINT "fk_user_preference_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "apdex_setting" ("id" TEXT NOT NULL, "org_id" TEXT, "service_name" TEXT, "threshold" NUMERIC NOT NULL, "exclude_status_codes" TEXT NOT NULL, CONSTRAINT "pk_apdex_setting" PRIMARY KEY ("id"), CONSTRAINT "fk_apdex_setting_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "ttl_setting" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "transaction_id" TEXT NOT NULL, "table_name" TEXT NOT NULL, "ttl" INTEGER NOT NULL DEFAULT 0, "cold_storage_ttl" INTEGER NOT NULL DEFAULT 0, "status" TEXT NOT NULL, "condition" TEXT, "org_id" TEXT NOT NULL, CONSTRAINT "pk_ttl_setting" PRIMARY KEY ("id"), CONSTRAINT "fk_ttl_setting_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "virtual_field" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "created_by" TEXT, "updated_by" TEXT, "name" TEXT NOT NULL, "expression" TEXT NOT NULL, "description" TEXT, "signal" TEXT NOT NULL, "org_id" TEXT NOT NULL, CONSTRAINT "pk_virtual_field" PRIMARY KEY ("id"), CONSTRAINT "fk_virtual_field_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "installed_integration" ("id" TEXT NOT NULL, "type" TEXT, "config" TEXT, "installed_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP, "org_id" TEXT, CONSTRAINT "pk_installed_integration" PRIMARY KEY ("id"), CONSTRAINT "fk_installed_integration_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "cloud_integration" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "provider" TEXT, "config" TEXT, "account_id" TEXT, "last_agent_report" TEXT, "removed_at" TIMESTAMP, "org_id" TEXT, CONSTRAINT "pk_cloud_integration" PRIMARY KEY ("id"), CONSTRAINT "fk_cloud_integration_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "cloud_integration_service" ("id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "type" TEXT NOT NULL, "config" TEXT, "cloud_integration_id" TEXT NOT NULL, CONSTRAINT "pk_cloud_integration_service" PRIMARY KEY ("id"), CONSTRAINT "fk_cloud_integration_service_cloud_integration_id" FOREIGN KEY ("cloud_integration_id") REFERENCES "cloud_integration" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "rule" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "created_by" TEXT, "updated_by" TEXT, "deleted" INTEGER NOT NULL DEFAULT 0, "data" TEXT NOT NULL, "org_id" TEXT, CONSTRAINT "pk_rule" PRIMARY KEY ("id"), CONSTRAINT "fk_rule_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "planned_maintenance" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "created_by" TEXT, "updated_by" TEXT, "name" TEXT NOT NULL, "description" TEXT, "schedule" TEXT NOT NULL, "org_id" TEXT, "scope" TEXT, CONSTRAINT "pk_planned_maintenance" PRIMARY KEY ("id"), CONSTRAINT "fk_planned_maintenance_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "planned_maintenance_rule" ("id" TEXT NOT NULL, "planned_maintenance_id" TEXT, "rule_id" TEXT, CONSTRAINT "pk_planned_maintenance_rule" PRIMARY KEY ("id"), CONSTRAINT "fk_planned_maintenance_rule_planned_maintenance_id" FOREIGN KEY ("planned_maintenance_id") REFERENCES "planned_maintenance" ("id"), CONSTRAINT "fk_planned_maintenance_rule_rule_id" FOREIGN KEY ("rule_id") REFERENCES "rule" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "quick_filter" ("id" TEXT NOT NULL, "org_id" TEXT NOT NULL, "filter" TEXT NOT NULL, "source" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, CONSTRAINT "pk_quick_filter" PRIMARY KEY ("id"), CONSTRAINT "fk_quick_filter_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "factor_password" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "password" TEXT NOT NULL, "temporary" BOOLEAN NOT NULL, "user_id" TEXT NOT NULL, CONSTRAINT "pk_factor_password" PRIMARY KEY ("id"), CONSTRAINT "fk_factor_password_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "reset_password_token" ("id" TEXT NOT NULL, "token" TEXT NOT NULL, "password_id" TEXT NOT NULL, "expires_at" TIMESTAMP, CONSTRAINT "pk_reset_password_token" PRIMARY KEY ("id"), CONSTRAINT "fk_reset_password_token_password_id" FOREIGN KEY ("password_id") REFERENCES "factor_password" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "service_account" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "email" TEXT NOT NULL, "status" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "org_id" TEXT NOT NULL, CONSTRAINT "pk_service_account" PRIMARY KEY ("id"), CONSTRAINT "fk_service_account_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "factor_api_key" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "key" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "expires_at" INTEGER NOT NULL, "last_observed_at" TIMESTAMP NOT NULL, "service_account_id" TEXT NOT NULL, CONSTRAINT "pk_factor_api_key" PRIMARY KEY ("id"), CONSTRAINT "fk_factor_api_key_service_account_id" FOREIGN KEY ("service_account_id") REFERENCES "service_account" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "license" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "key" TEXT NOT NULL, "data" TEXT, "last_validated_at" TIMESTAMP NOT NULL, "org_id" TEXT NOT NULL, CONSTRAINT "pk_license" PRIMARY KEY ("id"), CONSTRAINT "fk_license_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "trace_funnel" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "created_by" TEXT, "updated_by" TEXT, "name" TEXT NOT NULL, "description" TEXT, "org_id" TEXT NOT NULL, "steps" TEXT NOT NULL, "tags" TEXT, CONSTRAINT "pk_trace_funnel" PRIMARY KEY ("id"), CONSTRAINT "fk_trace_funnel_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "dashboard" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "created_by" TEXT, "updated_by" TEXT, "data" TEXT NOT NULL, "locked" BOOLEAN NOT NULL DEFAULT false, "org_id" TEXT NOT NULL, "source" TEXT NOT NULL, "name" TEXT NOT NULL, CONSTRAINT "pk_dashboard" PRIMARY KEY ("id"), CONSTRAINT "fk_dashboard_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "agent" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "agent_id" TEXT NOT NULL, "org_id" TEXT NOT NULL, "terminated_at" TIMESTAMP, "status" TEXT NOT NULL, "config" TEXT NOT NULL, CONSTRAINT "pk_agent" PRIMARY KEY ("id"), CONSTRAINT "fk_agent_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "agent_config_version" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "created_by" TEXT, "updated_by" TEXT, "org_id" TEXT NOT NULL, "version" INTEGER, "element_type" TEXT NOT NULL, "deploy_status" TEXT NOT NULL DEFAULT 'dirty', "deploy_sequence" INTEGER, "deploy_result" TEXT, "hash" TEXT, "config" TEXT, CONSTRAINT "pk_agent_config_version" PRIMARY KEY ("id"), CONSTRAINT "fk_agent_config_version_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "agent_config_element" ("id" TEXT NOT NULL, "created_at" TIMESTAMP, "updated_at" TIMESTAMP, "element_id" TEXT NOT NULL, "element_type" TEXT NOT NULL, "version_id" TEXT NOT NULL, CONSTRAINT "pk_agent_config_element" PRIMARY KEY ("id"), CONSTRAINT "fk_agent_config_element_version_id" FOREIGN KEY ("version_id") REFERENCES "agent_config_version" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "auth_domain" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "data" TEXT NOT NULL, "org_id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_auth_domain" PRIMARY KEY ("id"), CONSTRAINT "fk_auth_domain_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "route_policy" ("id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "created_by" TEXT NOT NULL, "updated_by" TEXT NOT NULL, "expression" TEXT NOT NULL, "kind" TEXT NOT NULL, "channels" TEXT NOT NULL, "name" TEXT NOT NULL, "description" TEXT, "enabled" BOOLEAN NOT NULL DEFAULT true, "tags" TEXT, "org_id" TEXT NOT NULL, CONSTRAINT "pk_route_policy" PRIMARY KEY ("id"), CONSTRAINT "fk_route_policy_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "auth_token" ("id" TEXT NOT NULL, "meta" TEXT NOT NULL, "prev_access_token" TEXT, "access_token" TEXT NOT NULL, "prev_refresh_token" TEXT, "refresh_token" TEXT NOT NULL, "last_observed_at" TIMESTAMP, "rotated_at" TIMESTAMP, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "user_id" TEXT NOT NULL, CONSTRAINT "pk_auth_token" PRIMARY KEY ("id"), CONSTRAINT "fk_auth_token_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "public_dashboard" ("id" TEXT NOT NULL, "time_range_enabled" BOOLEAN NOT NULL, "default_time_range" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "dashboard_id" TEXT NOT NULL, CONSTRAINT "pk_public_dashboard" PRIMARY KEY ("id"), CONSTRAINT "fk_public_dashboard_dashboard_id" FOREIGN KEY ("dashboard_id") REFERENCES "dashboard" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "role" ("id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "name" TEXT NOT NULL, "description" TEXT, "type" TEXT NOT NULL, "org_id" TEXT NOT NULL, "transaction_groups" TEXT, CONSTRAINT "pk_role" PRIMARY KEY ("id"), CONSTRAINT "fk_role_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "user_role" ("id" TEXT NOT NULL, "user_id" TEXT NOT NULL, "role_id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_user_role" PRIMARY KEY ("id"), CONSTRAINT "fk_user_role_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id"), CONSTRAINT "fk_user_role_role_id" FOREIGN KEY ("role_id") REFERENCES "role" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "service_account_role" ("id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "service_account_id" TEXT NOT NULL, "role_id" TEXT NOT NULL, CONSTRAINT "pk_service_account_role" PRIMARY KEY ("id"), CONSTRAINT "fk_service_account_role_service_account_id" FOREIGN KEY ("service_account_id") REFERENCES "service_account" ("id"), CONSTRAINT "fk_service_account_role_role_id" FOREIGN KEY ("role_id") REFERENCES "role" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "llm_pricing_rule" ("id" TEXT NOT NULL, "source_id" TEXT, "model" TEXT NOT NULL, "provider" TEXT NOT NULL, "model_pattern" TEXT NOT NULL, "unit" TEXT NOT NULL, "pricing" TEXT NOT NULL DEFAULT '{}', "is_override" BOOLEAN NOT NULL DEFAULT false, "synced_at" TIMESTAMP, "enabled" BOOLEAN NOT NULL DEFAULT true, "org_id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "created_by" TEXT NOT NULL, "updated_by" TEXT NOT NULL, CONSTRAINT "pk_llm_pricing_rule" PRIMARY KEY ("id"), CONSTRAINT "fk_llm_pricing_rule_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "span_mapper_group" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "condition" TEXT NOT NULL, "enabled" BOOLEAN NOT NULL DEFAULT true, "org_id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "created_by" TEXT NOT NULL, "updated_by" TEXT NOT NULL, "origin" TEXT NOT NULL DEFAULT 'user', "version" BIGINT NOT NULL DEFAULT 0, CONSTRAINT "pk_span_mapper_group" PRIMARY KEY ("id"), CONSTRAINT "fk_span_mapper_group_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "span_mapper" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "field_context" TEXT NOT NULL, "config" TEXT NOT NULL, "enabled" BOOLEAN NOT NULL DEFAULT true, "group_id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "created_by" TEXT NOT NULL, "updated_by" TEXT NOT NULL, "origin" TEXT NOT NULL DEFAULT 'user', CONSTRAINT "pk_span_mapper" PRIMARY KEY ("id"), CONSTRAINT "fk_span_mapper_group_id" FOREIGN KEY ("group_id") REFERENCES "span_mapper_group" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "tag" ("id" TEXT NOT NULL, "key" TEXT NOT NULL, "value" TEXT NOT NULL, "org_id" TEXT NOT NULL, "kind" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_tag" PRIMARY KEY ("id"), CONSTRAINT "fk_tag_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "tag_relation" ("id" TEXT NOT NULL, "kind" TEXT NOT NULL, "resource_id" TEXT NOT NULL, "tag_id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "rank" INTEGER NOT NULL, CONSTRAINT "pk_tag_relation" PRIMARY KEY ("id"), CONSTRAINT "fk_tag_relation_tag_id" FOREIGN KEY ("tag_id") REFERENCES "tag" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "integration_dashboard" ("id" TEXT NOT NULL, "dashboard_id" TEXT NOT NULL, "provider" TEXT NOT NULL, "slug" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_integration_dashboard" PRIMARY KEY ("id"), CONSTRAINT "fk_integration_dashboard_dashboard_id" FOREIGN KEY ("dashboard_id") REFERENCES "dashboard" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "user_dashboard_preference" ("id" TEXT NOT NULL, "user_id" TEXT NOT NULL, "dashboard_id" TEXT NOT NULL, "is_pinned" BOOLEAN NOT NULL DEFAULT false, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_user_dashboard_preference" PRIMARY KEY ("id"), CONSTRAINT "fk_user_dashboard_preference_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id"), CONSTRAINT "fk_user_dashboard_preference_dashboard_id" FOREIGN KEY ("dashboard_id") REFERENCES "dashboard" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "dashboard_view" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "data" TEXT NOT NULL, "org_id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_dashboard_view" PRIMARY KEY ("id"), CONSTRAINT "fk_dashboard_view_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "metric_reduction_rule" ("id" TEXT NOT NULL, "org_id" TEXT NOT NULL, "metric_name" TEXT NOT NULL, "match_type" TEXT NOT NULL, "labels" TEXT NOT NULL DEFAULT '[]', "effective_from" TIMESTAMP NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, "created_by" TEXT NOT NULL, "updated_by" TEXT NOT NULL, CONSTRAINT "pk_metric_reduction_rule" PRIMARY KEY ("id"), CONSTRAINT "fk_metric_reduction_rule_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "system_dashboard" ("id" TEXT NOT NULL, "org_id" TEXT NOT NULL, "dashboard_id" TEXT NOT NULL, "name" TEXT NOT NULL, "version" BIGINT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_system_dashboard" PRIMARY KEY ("id"), CONSTRAINT "fk_system_dashboard_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"), CONSTRAINT "fk_system_dashboard_dashboard_id" FOREIGN KEY ("dashboard_id") REFERENCES "dashboard" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "rule_view" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "data" TEXT NOT NULL, "org_id" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_rule_view" PRIMARY KEY ("id"), CONSTRAINT "fk_rule_view_org_id" FOREIGN KEY ("org_id") REFERENCES "organizations" ("id"))`,
				`CREATE TABLE IF NOT EXISTS "tuple" ("store" TEXT NOT NULL, "object_type" TEXT NOT NULL, "object_id" TEXT NOT NULL, "relation" TEXT NOT NULL, "_user" TEXT NOT NULL, "user_type" TEXT NOT NULL, "ulid" TEXT NOT NULL, "inserted_at" TIMESTAMP NOT NULL, "condition_name" TEXT, "condition_context" TEXT, CONSTRAINT "pk_tuple" PRIMARY KEY ("store", "object_type", "object_id", "relation", "_user"))`,
				`CREATE TABLE IF NOT EXISTS "authorization_model" ("store" TEXT NOT NULL, "authorization_model_id" TEXT NOT NULL, "type" TEXT NOT NULL, "type_definition" TEXT, "schema_version" TEXT NOT NULL DEFAULT 1.1, "serialized_protobuf" TEXT NOT NULL, CONSTRAINT "pk_authorization_model" PRIMARY KEY ("store", "authorization_model_id", "type"))`,
				`CREATE TABLE IF NOT EXISTS "store" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "created_at" TIMESTAMP NOT NULL, "updated_at" TIMESTAMP, "deleted_at" TIMESTAMP, CONSTRAINT "pk_store" PRIMARY KEY ("id"))`,
				`CREATE TABLE IF NOT EXISTS "changelog" ("store" TEXT NOT NULL, "object_type" TEXT NOT NULL, "object_id" TEXT NOT NULL, "relation" TEXT NOT NULL, "_user" TEXT NOT NULL, "condition_name" TEXT, "condition_context" TEXT, "operation" INTEGER NOT NULL, "ulid" TEXT NOT NULL, "inserted_at" TIMESTAMP NOT NULL, CONSTRAINT "pk_changelog" PRIMARY KEY ("store", "ulid", "object_type"))`,
				`CREATE TABLE IF NOT EXISTS "assertion" ("store" TEXT NOT NULL, "authorization_model_id" TEXT NOT NULL, "assertions" TEXT, CONSTRAINT "pk_assertion" PRIMARY KEY ("store", "authorization_model_id"))`,
			},
			expectedIndexSQLs: []string{
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_organizations_name" ON "organizations" ("name")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_organizations_alias" ON "organizations" ("alias")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_organizations_key" ON "organizations" ("key")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "puq_users_email_org_id_471d6134" ON "users" ("email", "org_id") WHERE status != 'deleted'`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_alertmanager_config_org_id" ON "alertmanager_config" ("org_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_alertmanager_state_org_id" ON "alertmanager_state" ("org_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_org_preference_name_org_id" ON "org_preference" ("name", "org_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_user_preference_name_user_id" ON "user_preference" ("name", "user_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_installed_integration_type_org_id" ON "installed_integration" ("type", "org_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_cloud_integration_service_cloud_integration_id_type" ON "cloud_integration_service" ("cloud_integration_id", "type")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_quick_filter_org_id_source" ON "quick_filter" ("org_id", "source")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_factor_password_user_id" ON "factor_password" ("user_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_reset_password_token_password_id" ON "reset_password_token" ("password_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_reset_password_token_token" ON "reset_password_token" ("token")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_factor_api_key_key" ON "factor_api_key" ("key")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_factor_api_key_name_service_account_id" ON "factor_api_key" ("name", "service_account_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_license_key" ON "license" ("key")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_agent_agent_id" ON "agent" ("agent_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_agent_config_version_org_id_version_element_type" ON "agent_config_version" ("org_id", "version", "element_type")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_agent_config_element_element_id_element_type_version_id" ON "agent_config_element" ("element_id", "element_type", "version_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_auth_domain_name_org_id" ON "auth_domain" ("name", "org_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_public_dashboard_dashboard_id" ON "public_dashboard" ("dashboard_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_role_name_org_id" ON "role" ("name", "org_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_user_role_user_id_role_id" ON "user_role" ("user_id", "role_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "puq_service_account_name_org_id_471d6134" ON "service_account" ("name", "org_id") WHERE status != 'deleted'`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "puq_service_account_email_org_id_471d6134" ON "service_account" ("email", "org_id") WHERE status != 'deleted'`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_service_account_role_service_account_id_role_id" ON "service_account_role" ("service_account_id", "role_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "puq_llm_pricing_rule_org_id_source_id_7a2889be" ON "llm_pricing_rule" ("org_id", "source_id") WHERE source_id IS NOT NULL`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_span_mapper_group_org_id_name" ON "span_mapper_group" ("org_id", "name")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_span_mapper_group_id_name" ON "span_mapper" ("group_id", "name")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_tag_relation_kind_resource_id_tag_id" ON "tag_relation" ("kind", "resource_id", "tag_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_tuple_ulid" ON "tuple" ("ulid")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_auth_token_access_token" ON "auth_token" ("access_token")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_auth_token_refresh_token" ON "auth_token" ("refresh_token")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_apdex_setting_service_name_org_id" ON "apdex_setting" ("service_name", "org_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "puq_cloud_integration_account_id_provider_org_id_67f5b2fc" ON "cloud_integration" ("account_id", "provider", "org_id") WHERE removed_at IS NULL`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_dashboard_org_id_name" ON "dashboard" ("org_id", "name")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_integration_dashboard_dashboard_id" ON "integration_dashboard" ("dashboard_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_user_dashboard_preference_user_id_dashboard_id" ON "user_dashboard_preference" ("user_id", "dashboard_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_metric_reduction_rule_org_id_metric_name" ON "metric_reduction_rule" ("org_id", "metric_name")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_tag_a36c51df" ON "tag" (org_id, kind, LOWER(key), LOWER(value))`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_saved_view_org_id_name" ON "saved_view" ("org_id", "name")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_system_dashboard_org_id_name" ON "system_dashboard" ("org_id", "name")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_system_dashboard_dashboard_id" ON "system_dashboard" ("dashboard_id")`,
				`CREATE UNIQUE INDEX IF NOT EXISTS "uq_notification_channel_org_id_name" ON "notification_channel" ("org_id", "name")`,
				`CREATE INDEX IF NOT EXISTS "idx_rule_view_org_id" ON "rule_view" ("org_id")`,
			},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			sqlschema := sqlschematest.New(testCase.tables, testCase.uniqueConstraints, testCase.indices)
			sqlstore := sqlstoretest.New(sqlstore.Config{Provider: testCase.provider}, sqlmock.QueryMatcherEqual)
			migration, err := NewV1000Factory(sqlstore, sqlschema).New(context.Background(), providerSettings, sqlmigration.Config{})
			require.NoError(t, err)

			migrationHistoryRows := sqlstore.Mock().NewRows([]string{"name"})
			for _, name := range testCase.migrationHistory {
				migrationHistoryRows.AddRow(name)
			}
			sqlstore.Mock().ExpectQuery("SELECT name FROM migration").WillReturnRows(migrationHistoryRows)

			sqlstore.Mock().ExpectBegin()
			for _, expectedSQL := range testCase.expectedTableSQLs {
				sqlstore.Mock().ExpectExec(expectedSQL).WillReturnResult(sqlmock.NewResult(1, 1))
			}
			sqlstore.Mock().ExpectCommit()

			sqlstore.Mock().ExpectBegin()
			for _, expectedSQL := range testCase.expectedIndexSQLs {
				sqlstore.Mock().ExpectExec(expectedSQL).WillReturnResult(sqlmock.NewResult(1, 1))
			}
			sqlstore.Mock().ExpectCommit()

			err = migration.Up(context.Background(), sqlstore.BunDB())
			assert.NoError(t, err)
			assert.NoError(t, sqlstore.Mock().ExpectationsWereMet())
		})
	}
}

func TestV1000MigrationSQLiteHistoryAndSingleConnection(t *testing.T) {
	testCases := []struct {
		name             string
		migrationHistory []string
		expectedError    string
	}{
		{
			name: "EmptyHistory",
		},
		{
			name:             "Migration152History",
			migrationHistory: []string{"000", "152"},
		},
		{
			name:             "Pre152History",
			migrationHistory: []string{"000", "108"},
			expectedError:    "cannot run migration 1000 before migration 152; upgrade through a release containing legacy migrations 000-152 before upgrading to this version",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			migration, store := newSQLiteV1000(t, 1, testCase.migrationHistory...)
			ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
			defer cancel()

			err := migration.Up(ctx, store.BunDB())
			if testCase.expectedError == "" {
				assert.NoError(t, err)
			} else {
				assert.ErrorContains(t, err, testCase.expectedError)
			}

			var applicationTables int
			require.NoError(t, store.BunDB().NewRaw("SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name != 'migration' AND name NOT LIKE 'sqlite_%'").Scan(context.Background(), &applicationTables))
			if testCase.expectedError == "" {
				assert.Positive(t, applicationTables)
			} else {
				assert.Zero(t, applicationTables, "rejected migration must not create application tables")
			}
			assertSQLiteForeignKeysEnabled(t, store)
		})
	}
}

func TestV1000MigrationSQLiteRestoresForeignKeysOnError(t *testing.T) {
	migration, store := newSQLiteV1000(t, 1)
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	_, err := store.BunDB().ExecContext(ctx, "CREATE TABLE organizations (id TEXT PRIMARY KEY)")
	require.NoError(t, err)
	_, err = store.BunDB().ExecContext(ctx, "CREATE TABLE organizations__temp (unexpected TEXT)")
	require.NoError(t, err)

	err = migration.Up(ctx, store.BunDB())
	assert.Error(t, err)
	assert.ErrorContains(t, err, "organizations__temp")
	assertSQLiteForeignKeysEnabled(t, store)
}

func TestV1000MigrationSQLiteRestoresForeignKeysAfterContextCancellation(t *testing.T) {
	migration, store := newSQLiteV1000(t, 1)
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	v1000Migration := migration.(*v1000)
	v1000Migration.sqlschema = &cancelAfterDisableFKSchema{
		SQLSchema: v1000Migration.sqlschema,
		cancel:    cancel,
	}

	err := migration.Up(ctx, store.BunDB())
	assert.ErrorIs(t, err, context.Canceled)
	assert.EqualError(t, err, context.Canceled.Error())
	assertSQLiteForeignKeysEnabled(t, store)
}

func TestV1000MigrationSQLiteReturnsErrorWhenIndexTransactionBeginFails(t *testing.T) {
	migration, store := newSQLiteV1000(t, 1)
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	v1000Migration := migration.(*v1000)
	v1000Migration.sqlschema = &cancelAfterLastGetIndicesSchema{
		SQLSchema: v1000Migration.sqlschema,
		cancel:    cancel,
	}

	var err error
	assert.NotPanics(t, func() {
		err = migration.Up(ctx, store.BunDB())
	})
	assert.ErrorIs(t, err, context.Canceled)
	assert.EqualError(t, err, context.Canceled.Error())

	var organizationsTables int
	require.NoError(t, store.BunDB().NewRaw("SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name = 'organizations'").Scan(context.Background(), &organizationsTables))
	assert.Equal(t, 1, organizationsTables)
	assertSQLiteForeignKeysEnabled(t, store)
}

func TestV1000MigrationSQLiteRestoresForeignKeysWhenDisableReadBackIsCanceled(t *testing.T) {
	migration, store := newSQLiteV1000(t, 1)
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	store.BunDB().AddQueryHook(&cancelAfterDisableFKQueryHook{cancel: cancel})

	err := migration.Up(ctx, store.BunDB())
	assert.ErrorIs(t, err, context.Canceled)
	assert.EqualError(t, err, context.Canceled.Error())
	assertSQLiteForeignKeysEnabled(t, store)
}

type cancelAfterLastGetIndicesSchema struct {
	sqlschema.SQLSchema
	cancel context.CancelFunc
}

func (schema *cancelAfterLastGetIndicesSchema) GetIndices(ctx context.Context, tableName sqlschema.TableName) ([]sqlschema.Index, error) {
	indices, err := schema.SQLSchema.GetIndices(ctx, tableName)
	if err == nil && tableName == "changelog" {
		schema.cancel()
	}
	return indices, err
}

type cancelAfterDisableFKQueryHook struct {
	cancel context.CancelFunc
}

func (*cancelAfterDisableFKQueryHook) BeforeQuery(ctx context.Context, _ *bun.QueryEvent) context.Context {
	return ctx
}

func (hook *cancelAfterDisableFKQueryHook) AfterQuery(_ context.Context, event *bun.QueryEvent) {
	if event.Err != nil || event.QueryTemplate != "PRAGMA foreign_keys = ?" || len(event.QueryArgs) != 1 {
		return
	}

	if on, ok := event.QueryArgs[0].(bool); ok && !on {
		hook.cancel()
	}
}

type cancelAfterDisableFKSchema struct {
	sqlschema.SQLSchema
	cancel context.CancelFunc
}

func (schema *cancelAfterDisableFKSchema) ToggleFKEnforcement(ctx context.Context, db bun.IDB, on bool) error {
	if err := schema.SQLSchema.ToggleFKEnforcement(ctx, db, on); err != nil {
		return err
	}

	if !on {
		schema.cancel()
	}
	return nil
}

func newSQLiteV1000(t *testing.T, maxOpenConns int, migrationHistory ...string) (sqlmigration.SQLMigration, sqlstore.SQLStore) {
	t.Helper()

	ctx := context.Background()
	providerSettings := instrumentationtest.New().ToProviderSettings()
	store, err := sqlitesqlstore.New(ctx, providerSettings, sqlstore.Config{
		Provider: "sqlite",
		Connection: sqlstore.ConnectionConfig{
			MaxOpenConns: maxOpenConns,
		},
		Sqlite: sqlstore.SqliteConfig{
			Path:            filepath.Join(t.TempDir(), "signoz.db"),
			Mode:            "wal",
			BusyTimeout:     10 * time.Second,
			TransactionMode: "immediate",
		},
	})
	require.NoError(t, err)
	t.Cleanup(func() {
		assert.NoError(t, store.SQLDB().Close())
	})

	_, err = store.BunDB().ExecContext(ctx, "CREATE TABLE migration (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, group_id BIGINT NOT NULL, migrated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP)")
	require.NoError(t, err)
	for i, name := range migrationHistory {
		_, err = store.BunDB().ExecContext(ctx, "INSERT INTO migration (name, group_id) VALUES (?, ?)", name, i+1)
		require.NoError(t, err)
	}

	schema, err := sqlitesqlschema.New(ctx, providerSettings, sqlschema.Config{}, store)
	require.NoError(t, err)
	migration, err := NewV1000Factory(store, schema).New(ctx, providerSettings, sqlmigration.Config{})
	require.NoError(t, err)

	return migration, store
}

func assertSQLiteForeignKeysEnabled(t *testing.T, store sqlstore.SQLStore) {
	t.Helper()

	var enabled bool
	require.NoError(t, store.BunDB().NewRaw("PRAGMA foreign_keys").Scan(context.Background(), &enabled))
	assert.True(t, enabled)
}
