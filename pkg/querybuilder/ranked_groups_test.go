package querybuilder

import (
	"testing"

	"github.com/huandu/go-sqlbuilder"
	"github.com/stretchr/testify/assert"

	qbtypes "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
)

func TestJoinRankedGroups_RanksByEveryOrderKey(t *testing.T) {
	region := telemetrytypes.TelemetryFieldKey{Name: "region"}
	order := []qbtypes.ResolvedOrderBy{
		{OrderBy: qbtypes.OrderBy{Direction: qbtypes.OrderDirectionAsc}, AggregationIndex: 1, IsAggregation: true},
		{OrderBy: qbtypes.OrderBy{Key: qbtypes.OrderByKey{TelemetryFieldKey: region}, Direction: qbtypes.OrderDirectionDesc}},
	}
	sb := sqlbuilder.NewSelectBuilder()
	sb.Select("ts").From("logs")

	JoinRankedGroups(sb, order, []qbtypes.GroupByKey{{TelemetryFieldKey: region}}, []string{"`k0`"}, []string{"`k0`"})

	query, _ := sb.BuildWithFlavor(sqlbuilder.ClickHouse)
	assert.Equal(t, "SELECT ts FROM logs GLOBAL INNER JOIN (SELECT `k0` AS __key_0, row_number() OVER (ORDER BY __result_1 asc, `k0` desc) AS __rank FROM __limit_cte) AS __page ON `k0` = __page.__key_0", query)
}
