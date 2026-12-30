package telemetrytypes

import (
	"reflect"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestGetFieldKeyFromKeyText(t *testing.T) {

	testCases := []struct {
		keyText  string
		expected TelemetryFieldKey
	}{
		{
			keyText: "resource.service.name:string",
			expected: TelemetryFieldKey{
				Name:          "service.name",
				FieldContext:  FieldContextResource,
				FieldDataType: FieldDataTypeString,
			},
		},
		{
			keyText: "scope.name",
			expected: TelemetryFieldKey{
				Name:          "name",
				FieldContext:  FieldContextScope,
				FieldDataType: FieldDataTypeUnspecified,
			},
		},
		{
			keyText: "scope.version",
			expected: TelemetryFieldKey{
				Name:          "version",
				FieldContext:  FieldContextScope,
				FieldDataType: FieldDataTypeUnspecified,
			},
		},
		{
			keyText: "attribute.http.method",
			expected: TelemetryFieldKey{
				Name:          "http.method",
				FieldContext:  FieldContextAttribute,
				FieldDataType: FieldDataTypeUnspecified,
			},
		},
		{
			keyText: "span.name",
			expected: TelemetryFieldKey{
				Name:          "name",
				FieldContext:  FieldContextSpan,
				FieldDataType: FieldDataTypeUnspecified,
			},
		},
		{
			keyText: "span.kind:string",
			expected: TelemetryFieldKey{
				Name:          "kind",
				FieldContext:  FieldContextSpan,
				FieldDataType: FieldDataTypeString,
			},
		},
		{
			keyText: "span.kind:int",
			expected: TelemetryFieldKey{
				Name:          "kind",
				FieldContext:  FieldContextSpan,
				FieldDataType: FieldDataTypeNumber,
			},
		},
		{
			keyText: "span.http.status_code:int",
			expected: TelemetryFieldKey{
				Name:          "http.status_code",
				FieldContext:  FieldContextSpan,
				FieldDataType: FieldDataTypeNumber,
			},
		},
		{
			keyText: "log.severity_text",
			expected: TelemetryFieldKey{
				Name:          "severity_text",
				FieldContext:  FieldContextLog,
				FieldDataType: FieldDataTypeUnspecified,
			},
		},
		// Test case for log.body.status - should use log context with body.status as field name
		{
			keyText: "log.body.status",
			expected: TelemetryFieldKey{
				Name:          "status",
				FieldContext:  FieldContextBody,
				FieldDataType: FieldDataTypeUnspecified,
			},
		},
		// Test case for log.body. with data type
		{
			keyText: "log.body.status_code:int",
			expected: TelemetryFieldKey{
				Name:          "status_code",
				FieldContext:  FieldContextBody,
				FieldDataType: FieldDataTypeNumber,
			},
		},
		// Test case for log.body. with nested field name
		{
			keyText: "log.body.http.status.code",
			expected: TelemetryFieldKey{
				Name:          "http.status.code",
				FieldContext:  FieldContextBody,
				FieldDataType: FieldDataTypeUnspecified,
			},
		},
		// Test case for body. prefix - should use body as context
		{
			keyText: "body.http.status.code:int",
			expected: TelemetryFieldKey{
				Name:          "http.status.code",
				FieldContext:  FieldContextBody,
				FieldDataType: FieldDataTypeNumber,
			},
		},
		// Test case for body. prefix without data type - should use body as context
		{
			keyText: "body.status",
			expected: TelemetryFieldKey{
				Name:          "status",
				FieldContext:  FieldContextBody,
				FieldDataType: FieldDataTypeUnspecified,
			},
		},
		// Test case for body. prefix with array data type - should use body as context
		{
			keyText: "body.tags:[]string",
			expected: TelemetryFieldKey{
				Name:          "tags",
				FieldContext:  FieldContextBody,
				FieldDataType: FieldDataTypeArrayString,
			},
		},
		// Test case for body. prefix with array data type (int64)
		{
			keyText: "body.ids:[]int64",
			expected: TelemetryFieldKey{
				Name:          "ids",
				FieldContext:  FieldContextBody,
				FieldDataType: FieldDataTypeArrayInt64,
			},
		},
		// Test case for body. prefix with nested field and array data type
		{
			keyText: "body.http.headers:[]string",
			expected: TelemetryFieldKey{
				Name:          "http.headers",
				FieldContext:  FieldContextBody,
				FieldDataType: FieldDataTypeArrayString,
			},
		},
		// Test case for just "body" - should use unspecified context with body as field name
		{
			keyText: "body",
			expected: TelemetryFieldKey{
				Name:          "body",
				FieldContext:  FieldContextUnspecified,
				FieldDataType: FieldDataTypeUnspecified,
			},
		},
		// Test case for just "body" with data type
		{
			keyText: "body:string",
			expected: TelemetryFieldKey{
				Name:          "body",
				FieldContext:  FieldContextUnspecified,
				FieldDataType: FieldDataTypeString,
			},
		},
		// Test case for log.body (without trailing dot) - should keep log context
		{
			keyText: "log.body",
			expected: TelemetryFieldKey{
				Name:          "body",
				FieldContext:  FieldContextLog,
				FieldDataType: FieldDataTypeUnspecified,
			},
		},
		// Test case for log.body with data type - should keep log context
		{
			keyText: "log.body:string",
			expected: TelemetryFieldKey{
				Name:          "body",
				FieldContext:  FieldContextLog,
				FieldDataType: FieldDataTypeString,
			},
		},
		// Test case for field name with dots and no context
		{
			keyText: "http.status.code",
			expected: TelemetryFieldKey{
				Name:          "http.status.code",
				FieldContext:  FieldContextUnspecified,
				FieldDataType: FieldDataTypeUnspecified,
			},
		},
		// Test case for field name with dots and data type but no context
		{
			keyText: "http.status.code:int",
			expected: TelemetryFieldKey{
				Name:          "http.status.code",
				FieldContext:  FieldContextUnspecified,
				FieldDataType: FieldDataTypeNumber,
			},
		},
		// Test case for just field name
		{
			keyText: "fieldName",
			expected: TelemetryFieldKey{
				Name:          "fieldName",
				FieldContext:  FieldContextUnspecified,
				FieldDataType: FieldDataTypeUnspecified,
			},
		},
		// Test case for just field name with data type
		{
			keyText: "fieldName:string",
			expected: TelemetryFieldKey{
				Name:          "fieldName",
				FieldContext:  FieldContextUnspecified,
				FieldDataType: FieldDataTypeString,
			},
		},
		// Test case for field starting with dot
		{
			keyText: ".http_code",
			expected: TelemetryFieldKey{
				Name:          ".http_code",
				FieldContext:  FieldContextUnspecified,
				FieldDataType: FieldDataTypeUnspecified,
			},
		},
		// Test case for field starting with dot and with data type
		{
			keyText: ".http_code:int",
			expected: TelemetryFieldKey{
				Name:          ".http_code",
				FieldContext:  FieldContextUnspecified,
				FieldDataType: FieldDataTypeNumber,
			},
		},
		// Test case for field starting with dot and nested field name
		{
			keyText: ".http.status.code:int",
			expected: TelemetryFieldKey{
				Name:          ".http.status.code",
				FieldContext:  FieldContextUnspecified,
				FieldDataType: FieldDataTypeNumber,
			},
		},
	}

	for _, testCase := range testCases {
		result := GetFieldKeyFromKeyText(testCase.keyText)
		if !reflect.DeepEqual(result, testCase.expected) {
			t.Errorf("For key '%s': expected %v, got %v", testCase.keyText, testCase.expected, result)
		}
	}
}

func TestNormalize(t *testing.T) {
	testCases := []struct {
		name     string
		input    TelemetryFieldKey
		expected TelemetryFieldKey
	}{
		{
			name: "Normalize key with context and data type in name",
			input: TelemetryFieldKey{
				Name: "resource.service.name:string",
			},
			expected: TelemetryFieldKey{
				Name:          "service.name",
				FieldContext:  FieldContextResource,
				FieldDataType: FieldDataTypeString,
			},
		},
		{
			name: "Normalize key with existing context and data type",
			input: TelemetryFieldKey{
				Name:          "service.name",
				FieldContext:  FieldContextResource,
				FieldDataType: FieldDataTypeString,
			},
			expected: TelemetryFieldKey{
				Name:          "service.name",
				FieldContext:  FieldContextResource,
				FieldDataType: FieldDataTypeString,
			},
		},
		{
			name: "Normalize keeps a prefix that does not match the set context",
			input: TelemetryFieldKey{
				Name:         "scope.name",
				FieldContext: FieldContextAttribute,
			},
			expected: TelemetryFieldKey{
				Name:         "scope.name",
				FieldContext: FieldContextAttribute,
			},
		},
		{
			name: "Normalize body field",
			input: TelemetryFieldKey{
				Name: "body.status:int",
			},
			expected: TelemetryFieldKey{
				Name:          "status",
				FieldContext:  FieldContextBody,
				FieldDataType: FieldDataTypeNumber,
			},
		},
		{
			name: "Normalize log.body.* field",
			input: TelemetryFieldKey{
				Name: "log.body.status",
			},
			expected: TelemetryFieldKey{
				Name:          "status",
				FieldContext:  FieldContextBody,
				FieldDataType: FieldDataTypeUnspecified,
			},
		},
		{
			name: "Normalize field with no context",
			input: TelemetryFieldKey{
				Name: "http.status.code:int",
			},
			expected: TelemetryFieldKey{
				Name:          "http.status.code",
				FieldContext:  FieldContextUnspecified,
				FieldDataType: FieldDataTypeNumber,
			},
		},
		{
			name: "Normalize exact body keyword",
			input: TelemetryFieldKey{
				Name: "body",
			},
			expected: TelemetryFieldKey{
				Name:          "body",
				FieldContext:  FieldContextUnspecified,
				FieldDataType: FieldDataTypeUnspecified,
			},
		},
		{
			name: "Normalize span field",
			input: TelemetryFieldKey{
				Name: "span.kind:string",
			},
			expected: TelemetryFieldKey{
				Name:          "kind",
				FieldContext:  FieldContextSpan,
				FieldDataType: FieldDataTypeString,
			},
		},
		{
			name: "Normalize attribute field",
			input: TelemetryFieldKey{
				Name: "attribute.http.method",
			},
			expected: TelemetryFieldKey{
				Name:          "http.method",
				FieldContext:  FieldContextAttribute,
				FieldDataType: FieldDataTypeUnspecified,
			},
		},
		{
			name: "Normalize field starting with dot",
			input: TelemetryFieldKey{
				Name: ".http_code:int",
			},
			expected: TelemetryFieldKey{
				Name:          ".http_code",
				FieldContext:  FieldContextUnspecified,
				FieldDataType: FieldDataTypeNumber,
			},
		},
		{
			name: "Normalize array data type field",
			input: TelemetryFieldKey{
				Name: "body.tags:[]string",
			},
			expected: TelemetryFieldKey{
				Name:          "tags",
				FieldContext:  FieldContextBody,
				FieldDataType: FieldDataTypeArrayString,
			},
		},
	}

	for _, tc := range testCases {
		t.Run(tc.name, func(t *testing.T) {
			key := tc.input
			key.Normalize()
			if !reflect.DeepEqual(key, tc.expected) {
				t.Errorf("Expected %v, got %v", tc.expected, key)
			}
		})
	}
}

func TestNewFieldKeySelectorFromPostableFieldKeysParamsMetricNamespace(t *testing.T) {
	selector := NewFieldKeySelectorFromPostableFieldKeysParams(PostableFieldKeysParams{
		Signal:          SignalMetrics,
		MetricNamespace: "system.cpu",
	})

	if selector.MetricContext == nil {
		t.Fatalf("expected metric context to be set")
	}
	if selector.MetricContext.MetricNamespace != "system.cpu" {
		t.Fatalf("expected metric namespace to be propagated, got %q", selector.MetricContext.MetricNamespace)
	}
	if selector.MetricContext.MetricName != "" {
		t.Fatalf("expected metric name to remain empty, got %q", selector.MetricContext.MetricName)
	}
}

func TestNewFieldValueSelectorFromPostableFieldValueParams(t *testing.T) {
	testCases := []struct {
		name             string
		params           PostableFieldValueParams
		expectedName     string
		expectedContext  FieldContext
		expectedDataType FieldDataType
		expectedValue    string
		expectedLookups  []TelemetryFieldKey
	}{
		{
			name:            "ResourcePrefix_ExactThenStripped",
			params:          PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs}, Name: "resource.service.name"},
			expectedName:    "service.name",
			expectedContext: FieldContextResource,
			expectedLookups: []TelemetryFieldKey{{Name: "resource.service.name", FieldContext: FieldContextUnspecified}, {Name: "service.name", FieldContext: FieldContextResource}},
		},
		{
			name:            "AttributePrefix_Parsed",
			params:          PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs}, Name: "attribute.key"},
			expectedName:    "key",
			expectedContext: FieldContextAttribute,
			expectedLookups: []TelemetryFieldKey{{Name: "attribute.key", FieldContext: FieldContextUnspecified}, {Name: "key", FieldContext: FieldContextAttribute}},
		},
		{
			name:            "DoubleAttributePrefix_OnlyFirstStripped",
			params:          PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs}, Name: "attribute.attribute.key"},
			expectedName:    "attribute.key",
			expectedContext: FieldContextAttribute,
			expectedLookups: []TelemetryFieldKey{{Name: "attribute.attribute.key", FieldContext: FieldContextUnspecified}, {Name: "attribute.key", FieldContext: FieldContextAttribute}},
		},
		{
			name:            "TagAlias_ExactMatchAsWritten",
			params:          PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs}, Name: "tag.region"},
			expectedName:    "region",
			expectedContext: FieldContextAttribute,
			expectedLookups: []TelemetryFieldKey{{Name: "tag.region", FieldContext: FieldContextUnspecified}, {Name: "region", FieldContext: FieldContextAttribute}},
		},
		{
			name:            "LogPrefix_Parsed",
			params:          PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs}, Name: "log.level"},
			expectedName:    "level",
			expectedContext: FieldContextLog,
			expectedLookups: []TelemetryFieldKey{{Name: "log.level", FieldContext: FieldContextUnspecified}, {Name: "level", FieldContext: FieldContextLog}},
		},
		{
			name:            "SpanPrefix_Parsed",
			params:          PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalTraces}, Name: "span.kind"},
			expectedName:    "kind",
			expectedContext: FieldContextSpan,
			expectedLookups: []TelemetryFieldKey{{Name: "span.kind", FieldContext: FieldContextUnspecified}, {Name: "kind", FieldContext: FieldContextSpan}},
		},
		{
			name:            "ContextInvalidForSignal_KeptAsWritten",
			params:          PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs}, Name: "span.kind"},
			expectedName:    "span.kind",
			expectedContext: FieldContextUnspecified,
			expectedLookups: []TelemetryFieldKey{{Name: "span.kind", FieldContext: FieldContextUnspecified}},
		},
		{
			name:            "ExplicitContext_NameNotParsed",
			params:          PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs, FieldContext: FieldContextAttribute}, Name: "log.level"},
			expectedName:    "log.level",
			expectedContext: FieldContextAttribute,
			expectedLookups: []TelemetryFieldKey{{Name: "log.level", FieldContext: FieldContextAttribute}},
		},
		{
			name:            "ExplicitBodyContext_SingleLookup",
			params:          PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs, FieldContext: FieldContextBody}, Name: "key"},
			expectedName:    "key",
			expectedContext: FieldContextBody,
			expectedLookups: []TelemetryFieldKey{{Name: "key", FieldContext: FieldContextBody}},
		},
		{
			name:            "ExplicitAttributeContext_SingleLookup",
			params:          PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs, FieldContext: FieldContextAttribute}, Name: "key"},
			expectedName:    "key",
			expectedContext: FieldContextAttribute,
			expectedLookups: []TelemetryFieldKey{{Name: "key", FieldContext: FieldContextAttribute}},
		},
		{
			name:            "ExplicitAttributeContext_PrefixedStoredName",
			params:          PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs, FieldContext: FieldContextAttribute}, Name: "attribute.key"},
			expectedName:    "attribute.key",
			expectedContext: FieldContextAttribute,
			expectedLookups: []TelemetryFieldKey{{Name: "attribute.key", FieldContext: FieldContextAttribute}},
		},
		{
			name:            "ExplicitContext_TypeSuffixNotParsed",
			params:          PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs, FieldContext: FieldContextAttribute}, Name: "http.method:string"},
			expectedName:    "http.method:string",
			expectedContext: FieldContextAttribute,
			expectedLookups: []TelemetryFieldKey{{Name: "http.method:string", FieldContext: FieldContextAttribute}},
		},
		{
			name:             "DataTypeSuffix_WithoutContext",
			params:           PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs}, Name: "service.name:string"},
			expectedName:     "service.name",
			expectedContext:  FieldContextUnspecified,
			expectedDataType: FieldDataTypeString,
			expectedLookups:  []TelemetryFieldKey{{Name: "service.name", FieldContext: FieldContextUnspecified}},
		},
		{
			name:             "DataTypeSuffix_WithContext",
			params:           PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs}, Name: "resource.host.name:string"},
			expectedName:     "host.name",
			expectedContext:  FieldContextResource,
			expectedDataType: FieldDataTypeString,
			expectedLookups:  []TelemetryFieldKey{{Name: "resource.host.name", FieldContext: FieldContextUnspecified, FieldDataType: FieldDataTypeString}, {Name: "host.name", FieldContext: FieldContextResource, FieldDataType: FieldDataTypeString}},
		},
		{
			name:             "DataTypeSuffix_WithInvalidContext",
			params:           PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs}, Name: "span.kind:int64"},
			expectedName:     "span.kind",
			expectedContext:  FieldContextUnspecified,
			expectedDataType: FieldDataTypeInt64,
			expectedLookups:  []TelemetryFieldKey{{Name: "span.kind", FieldContext: FieldContextUnspecified}},
		},
		{
			name:             "ExplicitDataType_SuffixKept",
			params:           PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs, FieldDataType: FieldDataTypeBool}, Name: "http.method:string"},
			expectedName:     "http.method:string",
			expectedContext:  FieldContextUnspecified,
			expectedDataType: FieldDataTypeBool,
			expectedLookups:  []TelemetryFieldKey{{Name: "http.method:string", FieldContext: FieldContextUnspecified}},
		},
		{
			name:             "ExplicitDataType_ContextPrefix_SuffixKept",
			params:           PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs, FieldDataType: FieldDataTypeString}, Name: "attribute.user.id:string"},
			expectedName:     "user.id:string",
			expectedContext:  FieldContextAttribute,
			expectedDataType: FieldDataTypeString,
			expectedLookups:  []TelemetryFieldKey{{Name: "attribute.user.id:string", FieldContext: FieldContextUnspecified}, {Name: "user.id:string", FieldContext: FieldContextAttribute}},
		},
		{
			name:            "SearchTextWithContextPrefix_NotParsedAsKey",
			params:          PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs, SearchText: "log.x"}, Name: "service.name"},
			expectedName:    "service.name",
			expectedContext: FieldContextUnspecified,
			expectedValue:   "log.x",
			expectedLookups: []TelemetryFieldKey{{Name: "service.name", FieldContext: FieldContextUnspecified}},
		},
		{
			name:            "SearchTextWithContextPrefix_NameStillParsed",
			params:          PostableFieldValueParams{PostableFieldKeysParams: PostableFieldKeysParams{Signal: SignalLogs, SearchText: "attribute.x"}, Name: "resource.k8s.pod.name"},
			expectedName:    "k8s.pod.name",
			expectedContext: FieldContextResource,
			expectedValue:   "attribute.x",
			expectedLookups: []TelemetryFieldKey{{Name: "resource.k8s.pod.name", FieldContext: FieldContextUnspecified}, {Name: "k8s.pod.name", FieldContext: FieldContextResource}},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			selector := NewFieldValueSelectorFromPostableFieldValueParams(testCase.params)

			assert.Equal(t, testCase.expectedName, selector.Name)
			assert.Equal(t, testCase.expectedContext, selector.FieldContext)
			assert.Equal(t, testCase.expectedDataType, selector.FieldDataType)
			assert.Equal(t, testCase.expectedValue, selector.Value)

			lookups := selector.NameMatchSelectors()
			require.Len(t, lookups, len(testCase.expectedLookups))
			for i, expected := range testCase.expectedLookups {
				assert.Equal(t, expected.Name, lookups[i].Name)
				assert.Equal(t, expected.FieldContext, lookups[i].FieldContext)
				assert.Equal(t, selector.FieldDataType, lookups[i].FieldDataType)
			}
			assert.Equal(t, testCase.expectedName, selector.Name, "lookups must not mutate the selector")
		})
	}
}

func TestFieldContextMetricAttrType(t *testing.T) {
	testCases := []struct {
		name     string
		context  FieldContext
		expected string
	}{
		{name: "Attribute_Point", context: FieldContextAttribute, expected: "point"},
		{name: "Resource_Resource", context: FieldContextResource, expected: "resource"},
		{name: "Scope_Scope", context: FieldContextScope, expected: "scope"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			assert.Equal(t, testCase.expected, testCase.context.MetricAttrType())
		})
	}
}

func TestFieldValueSelectorCopy(t *testing.T) {
	original := &FieldValueSelector{
		FieldKeySelector: &FieldKeySelector{Name: "service.name", FieldContext: FieldContextResource, MetricContext: &MetricContext{MetricName: "requests_total"}},
		Value:            "front",
		prefixedName:     "resource.service.name",
	}

	copied := original.Copy()
	copied.Name = "host.name"
	copied.FieldContext = FieldContextAttribute
	copied.MetricContext.MetricName = "latency"
	copied.Value = "back"

	assert.Equal(t, "service.name", original.Name)
	assert.Equal(t, FieldContextResource, original.FieldContext)
	assert.Equal(t, "requests_total", original.MetricContext.MetricName)
	assert.Equal(t, "front", original.Value)
	assert.Equal(t, "resource.service.name", copied.prefixedName)
}

func TestToStanzaField(t *testing.T) {
	testCases := []struct {
		name     string
		key      TelemetryFieldKey
		expected string
	}{
		{name: "Resource", key: TelemetryFieldKey{Name: "service.name", FieldContext: FieldContextResource}, expected: `resource["service.name"]`},
		{name: "WholeResource", key: TelemetryFieldKey{FieldContext: FieldContextResource}, expected: "resource"},
		{name: "Attribute", key: TelemetryFieldKey{Name: `a"b`, FieldContext: FieldContextAttribute}, expected: `attributes["a\"b"]`},
		{name: "WholeAttributes", key: TelemetryFieldKey{FieldContext: FieldContextAttribute}, expected: "attributes"},
		{name: "BodyPath", key: TelemetryFieldKey{Name: "user.id", FieldContext: FieldContextBody}, expected: "body.user.id"},
		{name: "WholeBody", key: TelemetryFieldKey{FieldContext: FieldContextBody}, expected: "body"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			if got := testCase.key.ToStanzaField(); got != testCase.expected {
				t.Errorf("ToStanzaField() = %q, want %q", got, testCase.expected)
			}
		})
	}
}
