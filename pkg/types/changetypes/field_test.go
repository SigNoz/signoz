package changetypes

import (
	"slices"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNewGettableFieldKeys(t *testing.T) {
	testCases := []struct {
		name         string
		storedKeys   []string
		params       PostableFieldKeysParams
		wantNames    []string
		wantComplete bool
	}{
		{
			name:         "NoSearch_ColumnKeysAdded",
			storedKeys:   []string{"service.name", "k8s.namespace.name"},
			params:       PostableFieldKeysParams{},
			wantNames:    []string{"event_name", "k8s.namespace.name", "service.name", "signal", "source"},
			wantComplete: true,
		},
		{
			name:         "Search_ColumnKeysFiltered",
			storedKeys:   []string{"cloud.region"},
			params:       PostableFieldKeysParams{SearchText: "SIG"},
			wantNames:    []string{"cloud.region", "signal"},
			wantComplete: true,
		},
		{
			name:         "OverLimit_CutAndIncomplete",
			storedKeys:   []string{"a.key", "b.key", "c.key"},
			params:       PostableFieldKeysParams{SearchText: "key", Limit: 2},
			wantNames:    []string{"a.key", "b.key"},
			wantComplete: false,
		},
		{
			name:         "DuplicateStoredKey_ReturnedOnce",
			storedKeys:   []string{"deployment.status", "deployment.status"},
			params:       PostableFieldKeysParams{SearchText: "deployment"},
			wantNames:    []string{"deployment.status"},
			wantComplete: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			fieldKeys := NewGettableFieldKeys(testCase.storedKeys, &testCase.params)

			names := make([]string, 0, len(fieldKeys.Keys))
			for name, keys := range fieldKeys.Keys {
				require.Len(t, keys, 1)
				assert.Equal(t, name, keys[0].Name)
				names = append(names, name)
			}
			slices.Sort(names)

			assert.Equal(t, testCase.wantNames, names)
			assert.Equal(t, testCase.wantComplete, fieldKeys.Complete)
		})
	}
}

func TestNewGettableFieldValues(t *testing.T) {
	testCases := []struct {
		name         string
		storedValues []string
		params       PostableFieldValuesParams
		wantValues   []string
		wantComplete bool
	}{
		{name: "NoValues_EmptySlice", storedValues: nil, wantValues: []string{}, wantComplete: true},
		{name: "UnderLimit_Complete", storedValues: []string{"prod", "staging"}, wantValues: []string{"prod", "staging"}, wantComplete: true},
		{
			name:         "OverLimit_CutAndIncomplete",
			storedValues: []string{"v1", "v2", "v3"},
			params:       PostableFieldValuesParams{PostableFieldKeysParams: PostableFieldKeysParams{Limit: 2}},
			wantValues:   []string{"v1", "v2"},
			wantComplete: false,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			fieldValues := NewGettableFieldValues(testCase.storedValues, &testCase.params)

			require.NotNil(t, fieldValues.Values)
			assert.Equal(t, testCase.wantValues, fieldValues.Values.StringValues)
			assert.Equal(t, testCase.wantComplete, fieldValues.Complete)
		})
	}
}

func TestNewFieldsQuery(t *testing.T) {
	testCases := []struct {
		name      string
		params    PostableFieldValuesParams
		wantLimit int
	}{
		{name: "NoLimit_DefaultPlusOne", params: PostableFieldValuesParams{Name: "service.name"}, wantLimit: DefaultFieldsLimit + 1},
		{name: "Limit_PlusOne", params: PostableFieldValuesParams{PostableFieldKeysParams: PostableFieldKeysParams{Limit: 10}, Name: "source"}, wantLimit: 11},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			query := NewFieldsQueryFromPostableFieldValuesParams(&testCase.params)

			assert.Equal(t, testCase.wantLimit, query.Limit)
			assert.Equal(t, testCase.params.Name, query.Name)
		})
	}
}

func TestPostableFieldValuesParamsValidate(t *testing.T) {
	testCases := []struct {
		name    string
		params  PostableFieldValuesParams
		wantErr bool
	}{
		{name: "KindAndName_Accepted", params: PostableFieldValuesParams{PostableFieldKeysParams: PostableFieldKeysParams{Kind: KindDeployment}, Name: "signal"}},
		{name: "MissingName_Rejected", params: PostableFieldValuesParams{PostableFieldKeysParams: PostableFieldKeysParams{Kind: KindDeployment}}, wantErr: true},
		{name: "MissingKind_Rejected", params: PostableFieldValuesParams{Name: "source"}, wantErr: true},
		{name: "StartAfterEnd_Rejected", params: PostableFieldValuesParams{PostableFieldKeysParams: PostableFieldKeysParams{Kind: KindDeployment, StartUnixMilli: 900, EndUnixMilli: 100}, Name: "event_name"}, wantErr: true},
		{name: "LimitOverMax_Rejected", params: PostableFieldValuesParams{PostableFieldKeysParams: PostableFieldKeysParams{Kind: KindDeployment, Limit: MaxFieldsLimit + 1}, Name: "service.version"}, wantErr: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			err := testCase.params.Validate()

			if testCase.wantErr {
				require.Error(t, err)
				return
			}

			require.NoError(t, err)
		})
	}
}
