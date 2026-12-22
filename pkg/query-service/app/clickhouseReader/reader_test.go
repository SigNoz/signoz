package clickhouseReader

import (
	"regexp"
	"testing"

	"github.com/ClickHouse/clickhouse-go/v2/lib/driver"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/SigNoz/signoz/pkg/query-service/model"
)

type GetStatusFiltersTest struct {
	query        string
	statusParams []string
	excludeMap   map[string]struct{}
	expected     string
}

func TestGetStatusFilters(t *testing.T) {
	assert := assert.New(t)
	var tests = []GetStatusFiltersTest{
		{"", make([]string, 0), map[string]struct{}{}, ""},
		{"test", []string{"error"}, map[string]struct{}{}, "test AND hasError = true"},
		{"test", []string{"ok"}, map[string]struct{}{}, "test AND hasError = false"},
		{"test", []string{"error"}, map[string]struct{}{"status": {}}, "test AND hasError = false"},
		{"test", []string{"ok"}, map[string]struct{}{"status": {}}, "test AND hasError = true"},
		{"test", []string{"error", "ok"}, map[string]struct{}{}, "test"},
	}
	for _, test := range tests {
		assert.Equal(getStatusFilters(test.query, test.statusParams, test.excludeMap), test.expected)
	}
}

func TestBuildQueryWithTagParamsResolvesSemconvFamilies(t *testing.T) {
	testCases := []struct {
		name                   string
		tag                    model.TagQueryParam
		resolveSemconvFamilies bool
		wantQuery              string
		wantArgs               []any
	}{
		{
			name:                   "FlagOff_CurrentName_LiteralKey",
			tag:                    model.TagQueryParam{Key: "deployment.environment.name", StringValues: []string{"production"}, Operator: model.InOperator, TagType: model.ResourceAttributeTagType},
			resolveSemconvFamilies: false,
			wantQuery:              " AND  (resourceTagsMap[@inTagKey] = @inTagValue)",
			wantArgs:               []any{"deployment.environment.name", "production"},
		},
		{
			name:                   "FlagOn_OldName_In_MergedValue",
			tag:                    model.TagQueryParam{Key: "deployment.environment", StringValues: []string{"staging", "canary"}, Operator: model.InOperator, TagType: model.ResourceAttributeTagType},
			resolveSemconvFamilies: true,
			wantQuery:              " AND (resourceTagsMap[@familyTagKey] IN (@familyTagValue, @familyTagValue) OR resourceTagsMap[@familyTagKey] IN (@familyTagValue, @familyTagValue)) AND (COALESCE(NULLIF(resourceTagsMap[@familyTagKey], ''), NULLIF(resourceTagsMap[@familyTagKey], ''), '') = @familyTagValue OR COALESCE(NULLIF(resourceTagsMap[@familyTagKey], ''), NULLIF(resourceTagsMap[@familyTagKey], ''), '') = @familyTagValue)",
			wantArgs:               []any{"deployment.environment.name", "deployment.environment", "staging", "canary"},
		},
		{
			name:                   "FlagOn_CurrentName_Equal_MemberConditionForSkipIndexes",
			tag:                    model.TagQueryParam{Key: "deployment.environment.name", StringValues: []string{"perf"}, Operator: model.EqualOperator, TagType: model.ResourceAttributeTagType},
			resolveSemconvFamilies: true,
			wantQuery:              " AND (resourceTagsMap[@familyTagKey] IN (@familyTagValue) OR resourceTagsMap[@familyTagKey] IN (@familyTagValue)) AND (COALESCE(NULLIF(resourceTagsMap[@familyTagKey], ''), NULLIF(resourceTagsMap[@familyTagKey], ''), '') = @familyTagValue)",
			wantArgs:               []any{"deployment.environment.name", "deployment.environment", "perf"},
		},
		{
			name:                   "FlagOn_OldName_InWithEmptyValue_NoMemberCondition",
			tag:                    model.TagQueryParam{Key: "deployment.environment", StringValues: []string{"", "sandbox"}, Operator: model.InOperator, TagType: model.ResourceAttributeTagType},
			resolveSemconvFamilies: true,
			wantQuery:              " AND (COALESCE(NULLIF(resourceTagsMap[@familyTagKey], ''), NULLIF(resourceTagsMap[@familyTagKey], ''), '') = @familyTagValue OR COALESCE(NULLIF(resourceTagsMap[@familyTagKey], ''), NULLIF(resourceTagsMap[@familyTagKey], ''), '') = @familyTagValue)",
			wantArgs:               []any{"deployment.environment.name", "deployment.environment", "", "sandbox"},
		},
		{
			name:                   "FlagOn_CurrentName_NotIn_MergedValue",
			tag:                    model.TagQueryParam{Key: "deployment.environment.name", StringValues: []string{"qa"}, Operator: model.NotInOperator, TagType: model.ResourceAttributeTagType},
			resolveSemconvFamilies: true,
			wantQuery:              " AND NOT (COALESCE(NULLIF(resourceTagsMap[@familyTagKey], ''), NULLIF(resourceTagsMap[@familyTagKey], ''), '') = @familyTagValue)",
			wantArgs:               []any{"deployment.environment.name", "deployment.environment", "qa"},
		},
		{
			name:                   "FlagOn_CurrentName_NotEqual_MergedValue",
			tag:                    model.TagQueryParam{Key: "deployment.environment.name", StringValues: []string{"dev"}, Operator: model.NotEqualOperator, TagType: model.ResourceAttributeTagType},
			resolveSemconvFamilies: true,
			wantQuery:              " AND NOT (COALESCE(NULLIF(resourceTagsMap[@familyTagKey], ''), NULLIF(resourceTagsMap[@familyTagKey], ''), '') = @familyTagValue)",
			wantArgs:               []any{"deployment.environment.name", "deployment.environment", "dev"},
		},
		{
			name:                   "FlagOn_OldName_NotEqualTwoValues_NeitherValue",
			tag:                    model.TagQueryParam{Key: "deployment.environment", StringValues: []string{"uat", "demo"}, Operator: model.NotEqualOperator, TagType: model.ResourceAttributeTagType},
			resolveSemconvFamilies: true,
			wantQuery:              " AND NOT (COALESCE(NULLIF(resourceTagsMap[@familyTagKey], ''), NULLIF(resourceTagsMap[@familyTagKey], ''), '') = @familyTagValue OR COALESCE(NULLIF(resourceTagsMap[@familyTagKey], ''), NULLIF(resourceTagsMap[@familyTagKey], ''), '') = @familyTagValue)",
			wantArgs:               []any{"deployment.environment.name", "deployment.environment", "uat", "demo"},
		},
		{
			name:                   "FlagOn_OldName_Contains_MergedValue",
			tag:                    model.TagQueryParam{Key: "deployment.environment", StringValues: []string{"prod"}, Operator: model.ContainsOperator, TagType: model.ResourceAttributeTagType},
			resolveSemconvFamilies: true,
			wantQuery:              " AND (COALESCE(NULLIF(resourceTagsMap[@familyTagKey], ''), NULLIF(resourceTagsMap[@familyTagKey], ''), '') ILIKE @familyTagValue)",
			wantArgs:               []any{"deployment.environment.name", "deployment.environment", "%prod%"},
		},
		{
			name:                   "FlagOn_OldName_NotExists_NoMember",
			tag:                    model.TagQueryParam{Key: "deployment.environment", StringValues: []string{"unused"}, Operator: model.NotExistsOperator, TagType: model.ResourceAttributeTagType},
			resolveSemconvFamilies: true,
			wantQuery:              " AND NOT (mapContains(resourceTagsMap, @familyTagKey) OR mapContains(resourceTagsMap, @familyTagKey))",
			wantArgs:               []any{"deployment.environment.name", "deployment.environment"},
		},
		{
			name:                   "FlagOn_NameOutsideFamily_LiteralKey",
			tag:                    model.TagQueryParam{Key: "k8s.cluster.name", StringValues: []string{"eu-west"}, Operator: model.EqualOperator, TagType: model.ResourceAttributeTagType},
			resolveSemconvFamilies: true,
			wantQuery:              " AND (resourceTagsMap[@arithmeticTagKey] = @arithmeticTagValue)",
			wantArgs:               []any{"k8s.cluster.name", "eu-west"},
		},
		{
			name:                   "FlagOn_SpanAttributeTag_LiteralKey",
			tag:                    model.TagQueryParam{Key: "deployment.environment", StringValues: []string{"preview"}, Operator: model.EqualOperator},
			resolveSemconvFamilies: true,
			wantQuery:              " AND (stringTagMap[@arithmeticTagKey] = @arithmeticTagValue)",
			wantArgs:               []any{"deployment.environment", "preview"},
		},
	}

	randomSuffix := regexp.MustCompile(`(Tag(?:Key|Value))[A-Za-z0-9]{5}`)
	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			tags := createTagQueryFromTagQueryParams([]model.TagQueryParam{testCase.tag})

			query, args, apiErr := buildQueryWithTagParams(t.Context(), tags, testCase.resolveSemconvFamilies)
			require.Nil(t, apiErr)

			assert.Equal(t, testCase.wantQuery, randomSuffix.ReplaceAllString(query, "$1"))
			values := make([]any, 0, len(args))
			for _, arg := range args {
				values = append(values, arg.(driver.NamedValue).Value)
			}
			assert.Equal(t, testCase.wantArgs, values)
		})
	}
}
