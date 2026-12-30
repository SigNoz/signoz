package querybuilder

import (
	"testing"

	"github.com/stretchr/testify/assert"

	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

func TestNewGroupPage(t *testing.T) {
	region := telemetrytypes.TelemetryFieldKey{Name: "region"}
	zone := telemetrytypes.TelemetryFieldKey{Name: "zone"}

	testCases := []struct {
		name       string
		order      []qbtypes.ResolvedOrderBy
		groups     []qbtypes.GroupByKey
		groupExprs []string
		limitKeys  []string
		wantWith   string
		wantFilter string
		wantOrder  string
	}{
		{
			name: "OneKey_RanksByEveryOrderKey",
			order: []qbtypes.ResolvedOrderBy{
				{OrderBy: qbtypes.OrderBy{Direction: qbtypes.OrderDirectionAsc}, AggregationIndex: 1, IsAggregation: true},
				{OrderBy: qbtypes.OrderBy{Key: qbtypes.OrderByKey{TelemetryFieldKey: region}, Direction: qbtypes.OrderDirectionDesc}},
			},
			groups:     []qbtypes.GroupByKey{{TelemetryFieldKey: region}},
			groupExprs: []string{"`k0`"},
			limitKeys:  []string{"`k0`"},
			wantWith:   "(SELECT arrayMap(x -> x.2, arraySort(x -> x.1, groupArray((__rank, `k0`)))) FROM (SELECT `k0`, row_number() OVER (ORDER BY __result_1 asc, `k0` desc) AS __rank FROM __limit_cte)) AS __page_keys",
			wantFilter: "`k0` GLOBAL IN (SELECT arrayJoin(__page_keys))",
			wantOrder:  "transform(`k0`, __page_keys, arrayEnumerate(__page_keys), 0)",
		},
		{
			name:       "TwoKeys_NoOrder_RanksByFirstAggregation",
			groups:     []qbtypes.GroupByKey{{TelemetryFieldKey: region}, {TelemetryFieldKey: zone}},
			groupExprs: []string{"toString(region)", "toString(zone)"},
			limitKeys:  []string{"`g0`", "`g1`"},
			wantWith:   "(SELECT arrayMap(x -> x.2, arraySort(x -> x.1, groupArray((__rank, (`g0`, `g1`))))) FROM (SELECT `g0`, `g1`, row_number() OVER (ORDER BY __result_0 DESC) AS __rank FROM __limit_cte)) AS __page_keys",
			wantFilter: "(toString(region), toString(zone)) GLOBAL IN (SELECT untuple(arrayJoin(__page_keys)))",
			wantOrder:  "transform((`g0`, `g1`), __page_keys, arrayEnumerate(__page_keys), 0)",
		},
		{
			name:       "EscapedKey_UnescapedInWithOnly",
			groups:     []qbtypes.GroupByKey{{TelemetryFieldKey: zone}},
			groupExprs: []string{"`cost$$usd`"},
			limitKeys:  []string{"`cost$$usd`"},
			wantWith:   "(SELECT arrayMap(x -> x.2, arraySort(x -> x.1, groupArray((__rank, `cost$usd`)))) FROM (SELECT `cost$usd`, row_number() OVER (ORDER BY __result_0 DESC) AS __rank FROM __limit_cte)) AS __page_keys",
			wantFilter: "`cost$$usd` GLOBAL IN (SELECT arrayJoin(__page_keys))",
			wantOrder:  "transform(`cost$$usd`, __page_keys, arrayEnumerate(__page_keys), 0)",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			page := NewGroupPage(testCase.order, testCase.groups, testCase.groupExprs, testCase.limitKeys)

			assert.Equal(t, testCase.wantWith, page.With)
			assert.Equal(t, testCase.wantFilter, page.Filter)
			assert.Equal(t, testCase.wantOrder, page.Order)
		})
	}
}
