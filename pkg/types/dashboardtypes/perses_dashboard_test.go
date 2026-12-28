package dashboardtypes

import (
	"encoding/json"
	"fmt"
	"os"
	"reflect"
	"strings"
	"testing"

	"github.com/SigNoz/signoz/pkg/errors"
	qb "github.com/SigNoz/signoz/pkg/types/querybuildertypes/querybuildertypesv5"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/SigNoz/signoz/pkg/valuer"
	"github.com/perses/spec/go/dashboard"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"k8s.io/apimachinery/pkg/util/validation"
)

func unmarshalDashboard(data []byte) (*DashboardSpec, error) {
	var d DashboardSpec
	if err := json.Unmarshal(data, &d); err != nil {
		return nil, err
	}
	return &d, nil
}

func TestValidateBigExample(t *testing.T) {
	data, err := os.ReadFile("testdata/perses.json")
	require.NoError(t, err, "reading example file")
	_, err = unmarshalDashboard(data)
	assert.NoError(t, err, "expected valid dashboard")
}

func TestValidateDashboardWithSections(t *testing.T) {
	data, err := os.ReadFile("testdata/perses_with_sections.json")
	require.NoError(t, err, "reading example file")
	_, err = unmarshalDashboard(data)
	assert.NoError(t, err, "expected valid dashboard")
}

func TestInvalidateNotAJSON(t *testing.T) {
	_, err := unmarshalDashboard([]byte("not json"))
	assert.Error(t, err, "expected error for invalid JSON")
}

// TestUnmarshalErrorPreservesNestedMessage guards the wrap on dec.Decode in
// DashboardSpec.UnmarshalJSON. The wrap stamps a consistent type/code on
// decode failures, but must not smother the rich messages produced by nested
// UnmarshalJSON methods (panel/query/variable plugin envelopes).
func TestUnmarshalErrorPreservesNestedMessage(t *testing.T) {
	data := []byte(`{
		"variables": [],
		"panels": {
			"p1": {
				"kind": "Panel",
				"spec": {
					"links": [],
					"plugin": {"kind": "NonExistentPanel", "spec": {}}
				}
			}
		},
		"links": [],
		"layouts": []
	}`)

	_, err := unmarshalDashboard(data)
	require.Error(t, err)

	assert.Contains(t, err.Error(), "unknown panel plugin kind",
		"outer wrap should not smother the inner UnmarshalJSON message")
	assert.Contains(t, err.Error(), `"NonExistentPanel"`,
		"the offending value should still appear in the error")
	assert.Contains(t, err.Error(), "allowed values:",
		"the allowed-values hint should still appear in the error")

	assert.True(t, errors.Ast(err, errors.TypeInvalidInput),
		"outer wrap should classify the error as TypeInvalidInput")
	assert.True(t, errors.Asc(err, ErrCodeDashboardInvalidInput),
		"outer wrap should stamp ErrCodeDashboardInvalidInput")
}

func TestValidateEmptySpec(t *testing.T) {
	// The three required collections must be present, but may be empty.
	data := []byte(`{"variables": [], "panels": {}, "layouts": []}`)
	_, err := unmarshalDashboard(data)
	assert.NoError(t, err, "expected valid")
}

func TestValidateOnlyVariables(t *testing.T) {
	data := []byte(`{
		"panels": {},
		"variables": [
			{
				"kind": "ListVariable",
				"spec": {
					"name": "service",
					"allowAllValue": true,
					"allowMultiple": true,
					"plugin": {
						"kind": "signoz/DynamicVariable",
						"spec": {
							"name": "service.name",
							"signal": "metrics"
						}
					}
				}
			},
			{
				"kind": "TextVariable",
				"spec": {
					"name": "mytext",
					"value": "default"
				}
			}
		],
		"links": [],
		"layouts": []
	}`)
	_, err := unmarshalDashboard(data)
	assert.NoError(t, err, "expected valid")
}

// TestInvalidateAbsentOrNullRequiredCollections pins the strict reading of the
// schema on the three required, non-nullable collections: an absent key breaks
// `required`, an explicit null breaks the array/object type, and both are
// rejected. Only the empty collection is accepted.
func TestInvalidateAbsentOrNullRequiredCollections(t *testing.T) {
	cases := []struct {
		description  string
		specJSON     string
		expectedPath string
	}{
		{
			description:  "variables absent",
			specJSON:     `{"panels": {}, "layouts": []}`,
			expectedPath: "spec.variables",
		},
		{
			description:  "variables null",
			specJSON:     `{"variables": null, "panels": {}, "layouts": []}`,
			expectedPath: "spec.variables",
		},
		{
			description:  "panels absent",
			specJSON:     `{"variables": [], "layouts": []}`,
			expectedPath: "spec.panels",
		},
		{
			description:  "panels null",
			specJSON:     `{"variables": [], "panels": null, "layouts": []}`,
			expectedPath: "spec.panels",
		},
		{
			description:  "layouts absent",
			specJSON:     `{"variables": [], "panels": {}}`,
			expectedPath: "spec.layouts",
		},
		{
			description:  "layouts null",
			specJSON:     `{"variables": [], "panels": {}, "layouts": null}`,
			expectedPath: "spec.layouts",
		},
	}

	for _, c := range cases {
		t.Run(c.description, func(t *testing.T) {
			_, err := unmarshalDashboard([]byte(c.specJSON))
			require.Error(t, err)
			assert.Contains(t, err.Error(), c.expectedPath+": is required and must not be null")
		})
	}
}

func TestInvalidateDuplicateVariableNames(t *testing.T) {
	data := []byte(`{
		"panels": {},
		"variables": [
			{
				"kind": "TextVariable",
				"spec": {"name": "env", "value": "prod"}
			},
			{
				"kind": "ListVariable",
				"spec": {
					"name": "env",
					"allowAllValue": false,
					"allowMultiple": false,
					"plugin": {
						"kind": "signoz/DynamicVariable",
						"spec": {"name": "service.name", "signal": "metrics"}
					}
				}
			}
		],
		"links": [],
		"layouts": []
	}`)
	_, err := unmarshalDashboard(data)
	require.Error(t, err, "expected error for duplicate variable name")
	assert.Contains(t, err.Error(), `duplicate variable name "env"`)
}

func TestInvalidateVariableNameWithInvalidChars(t *testing.T) {
	listVarWithName := func(name string) []byte {
		return []byte(`{
			"panels": {},
			"variables": [
				{
					"kind": "ListVariable",
					"spec": {
						"name": "` + name + `",
						"allowAllValue": false,
						"allowMultiple": false,
						"plugin": {
							"kind": "signoz/DynamicVariable",
							"spec": {"name": "service.name", "signal": "metrics"}
						}
					}
				}
			],
			"links": [],
			"layouts": []
		}`)
	}
	for _, name := range []string{"my var", "cost$", "bad!", "a/b"} {
		t.Run(name, func(t *testing.T) {
			_, err := unmarshalDashboard(listVarWithName(name))
			require.Error(t, err, "expected error for invalid variable name %q", name)
			assert.Contains(t, err.Error(), "is not a correct name")
		})
	}
	for _, name := range []string{"service", "my_var", "MY_VAR", "MixedCase9", "with-hyphen", "with.dot"} {
		t.Run(name, func(t *testing.T) {
			_, err := unmarshalDashboard(listVarWithName(name))
			assert.NoError(t, err, "expected valid variable name %q", name)
		})
	}
	t.Run("digits only", func(t *testing.T) {
		_, err := unmarshalDashboard(listVarWithName("123"))
		require.Error(t, err)
		assert.Contains(t, err.Error(), "cannot contain only digits")
	})
}

func TestInvalidatePanelKey(t *testing.T) {
	data := []byte(`{
		"variables": [],
		"panels": {
			"bad key!": {
				"kind": "Panel",
				"spec": {
					"links": [],
					"plugin": {"kind": "signoz/TablePanel", "spec": {}},
					"queries": [{
						"kind": "time_series",
						"spec": {"plugin": {"kind": "signoz/BuilderQuery", "spec": {
							"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}]
						}}}
					}]
				}
			}
		},
		"links": [],
		"layouts": []
	}`)
	_, err := unmarshalDashboard(data)
	require.Error(t, err, "expected error for invalid panel key")
	assert.Contains(t, err.Error(), "is not a correct name")
}

func TestInvalidateListVariableCrossFields(t *testing.T) {
	listVar := func(specFields string) []byte {
		return []byte(`{
			"panels": {},
			"variables": [
				{
					"kind": "ListVariable",
					"spec": {
						"name": "service",
						` + specFields + `
						"plugin": {
							"kind": "signoz/DynamicVariable",
							"spec": {"name": "service.name", "signal": "metrics"}
						}
					}
				}
			],
			"links": [],
			"layouts": []
		}`)
	}

	t.Run("customAllValue without allowAllValue", func(t *testing.T) {
		_, err := unmarshalDashboard(listVar(`"allowAllValue": false, "allowMultiple": false, "customAllValue": "*",`))
		require.Error(t, err)
		assert.Contains(t, err.Error(), "customAllValue cannot be set")
	})

	t.Run("allowAllValue without allowMultiple", func(t *testing.T) {
		_, err := unmarshalDashboard(listVar(`"allowAllValue": true, "allowMultiple": false,`))
		require.Error(t, err)
		assert.Contains(t, err.Error(), "allowAllValue cannot be set")
	})

	t.Run("list defaultValue without allowMultiple", func(t *testing.T) {
		_, err := unmarshalDashboard(listVar(`"allowAllValue": false, "allowMultiple": false, "defaultValue": ["a", "b"],`))
		require.Error(t, err)
		assert.Contains(t, err.Error(), "allowMultiple")
	})

	t.Run("single-element list default without allowMultiple", func(t *testing.T) {
		_, err := unmarshalDashboard(listVar(`"allowAllValue": false, "allowMultiple": false, "defaultValue": ["only"],`))
		require.Error(t, err)
		assert.Contains(t, err.Error(), "allowMultiple")
	})

	extractVariableSort := func(t *testing.T, d *DashboardSpec) ListVariableSpecSort {
		require.Len(t, d.Variables, 1)
		spec, ok := d.Variables[0].Spec.(*ListVariableSpec)
		require.True(t, ok, "variable spec should be a *ListVariableSpec")
		return spec.Sort
	}

	t.Run("valid sort is accepted", func(t *testing.T) {
		d, err := unmarshalDashboard(listVar(`"sort": "alphabetical-asc",`))
		require.NoError(t, err)
		assert.Equal(t, SortAlphabeticalAsc, extractVariableSort(t, d))
	})

	t.Run("explicit empty sort is rejected", func(t *testing.T) {
		_, err := unmarshalDashboard(listVar(`"sort": "",`))
		require.Error(t, err)
		assert.Contains(t, err.Error(), "unknown sort")
	})

	t.Run("omitted sort defaults to none", func(t *testing.T) {
		d, err := unmarshalDashboard(listVar(``))
		require.NoError(t, err)
		assert.Equal(t, "none", extractVariableSort(t, d).ValueOrDefault())

		// Re-marshal (what we'd store / return): the default surfaces explicitly.
		out, err := json.Marshal(d)
		require.NoError(t, err)
		assert.Contains(t, string(out), `"sort":"none"`)
	})

	t.Run("unknown sort is rejected", func(t *testing.T) {
		_, err := unmarshalDashboard(listVar(`"sort": "bogus",`))
		require.Error(t, err)
		assert.Contains(t, err.Error(), "unknown sort")
	})
}

func TestInvalidateEmptyVariableName(t *testing.T) {
	cases := map[string][]byte{
		"text variable": []byte(`{
			"panels": {},
			"variables": [{"kind": "TextVariable", "spec": {"name": "", "value": "x"}}],
			"links": [],
			"layouts": []
		}`),
		"list variable": []byte(`{
			"panels": {},
			"variables": [{
				"kind": "ListVariable",
				"spec": {
					"name": "",
					"allowAllValue": false,
					"allowMultiple": false,
					"plugin": {"kind": "signoz/DynamicVariable", "spec": {"name": "service.name", "signal": "metrics"}}
				}
			}],
			"links": [],
			"layouts": []
		}`),
	}
	for name, data := range cases {
		t.Run(name, func(t *testing.T) {
			_, err := unmarshalDashboard(data)
			require.Error(t, err, "expected error for empty variable name")
			assert.Contains(t, err.Error(), "name cannot be empty")
		})
	}
}

func TestInvalidateUnknownPluginKind(t *testing.T) {
	tests := []struct {
		name        string
		data        string
		wantContain string
	}{
		{
			name: "unknown panel plugin",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {"kind": "NonExistentPanel", "spec": {}}
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "NonExistentPanel",
		},
		{
			name: "unknown panel envelope kind",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Row",
						"spec": {
							"plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}}
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "unknown panel kind",
		},
		{
			name: "unknown query plugin",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
							"queries": [{
								"kind": "time_series",
								"spec": {
									"plugin": {"kind": "FakeQueryPlugin", "spec": {}}
								}
							}]
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "FakeQueryPlugin",
		},
		{
			name: "unknown query envelope kind",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
							"queries": [{
								"kind": "TimeSeriesQuery",
								"spec": {
									"plugin": {"kind": "signoz/BuilderQuery", "spec": {"name": "A", "signal": "metrics"}}
								}
							}]
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "unknown request type",
		},
		{
			name: "empty query envelope kind",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
							"queries": [{
								"kind": "",
								"spec": {
									"plugin": {"kind": "signoz/BuilderQuery", "spec": {"name": "A", "signal": "metrics"}}
								}
							}]
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "unknown request type",
		},
		{
			name: "unknown variable plugin",
			data: `{
				"panels": {},
				"variables": [{
					"kind": "ListVariable",
					"spec": {
						"name": "v1",
						"allowAllValue": false,
						"allowMultiple": false,
						"plugin": {"kind": "FakeVariable", "spec": {}}
					}
				}],
				"links": [],
				"layouts": []
			}`,
			wantContain: "FakeVariable",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := unmarshalDashboard([]byte(tt.data))
			require.Error(t, err, "expected error containing %q, got nil", tt.wantContain)
			assert.Contains(t, err.Error(), tt.wantContain, "error should mention %q", tt.wantContain)
		})
	}
}

// TestHeatmapPanelQueryKinds pins the panel allowlist to what validateBucketCounting
// accepts in querybuildertypesv5: everything but a trace operator.
func TestHeatmapPanelQueryKinds(t *testing.T) {
	testCases := []struct {
		description     string
		queryPluginKind string
		queryPluginSpec string
		expectedAllowed bool
	}{
		{
			description:     "a metrics builder query is allowed",
			queryPluginKind: "signoz/BuilderQuery",
			queryPluginSpec: `{"name": "A", "signal": "metrics", "aggregations": [
				{"metricName": "http.server.request.duration", "timeAggregation": "increase", "spaceAggregation": "sum"}
			]}`,
			expectedAllowed: true,
		},
		{
			description:     "a promql query is allowed",
			queryPluginKind: "signoz/PromQLQuery",
			queryPluginSpec: `{"name": "A", "query": "sum by (le) (increase(signoz_latency_bucket[5m]))"}`,
			expectedAllowed: true,
		},
		{
			description:     "a clickhouse query is allowed",
			queryPluginKind: "signoz/ClickHouseSQL",
			queryPluginSpec: `{"name": "A", "query": "SELECT ts, bucket, value FROM cells"}`,
			expectedAllowed: true,
		},
		{
			description:     "a formula is allowed",
			queryPluginKind: "signoz/Formula",
			queryPluginSpec: `{"name": "F1", "expression": "A / B"}`,
			expectedAllowed: true,
		},
		{
			description:     "a composite query is allowed, since a formula needs its disabled inputs alongside it",
			queryPluginKind: "signoz/CompositeQuery",
			queryPluginSpec: `{"queries": [
				{"type": "builder_query", "spec": {"name": "A", "signal": "metrics", "disabled": true, "aggregations": [
					{"metricName": "http.server.request.duration", "timeAggregation": "increase", "spaceAggregation": "sum"}
				]}},
				{"type": "builder_formula", "spec": {"name": "F1", "expression": "A * 2"}}
			]}`,
			expectedAllowed: true,
		},
		{
			description:     "a trace operator is refused",
			queryPluginKind: "signoz/TraceOperator",
			queryPluginSpec: `{"name": "T1", "expression": "A => B"}`,
			expectedAllowed: false,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.description, func(t *testing.T) {
			data := fmt.Sprintf(`{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {"kind": "signoz/HeatmapPanel", "spec": {}},
							"queries": [{
								"kind": "heatmap",
								"spec": {
									"plugin": {"kind": %q, "spec": %s}
								}
							}]
						}
					}
				},
				"links": [],
				"layouts": []
			}`, testCase.queryPluginKind, testCase.queryPluginSpec)

			_, err := unmarshalDashboard([]byte(data))

			if testCase.expectedAllowed {
				require.NoError(t, err)
				return
			}

			require.Error(t, err)
			assert.Contains(t, err.Error(), "is not supported by panel kind")
		})
	}
}

func TestValidateHeatmapDashboard(t *testing.T) {
	data, err := os.ReadFile("testdata/perses_heatmap_panel.json")
	require.NoError(t, err, "reading example file")

	spec, err := unmarshalDashboard(data)
	require.NoError(t, err, "unmarshal and validate failed")

	require.IsType(t, &HeatmapPanelSpec{}, spec.Panels["p1"].Spec.Plugin.Spec)
	panelSpec := spec.Panels["p1"].Spec.Plugin.Spec.(*HeatmapPanelSpec)
	assert.Equal(t, "log", panelSpec.Axes.Y.Scale.ValueOrDefault())
	assert.Equal(t, "ember", panelSpec.ChartAppearance.Colors.Palette.ValueOrDefault())
	assert.Equal(t, "sqrt", panelSpec.ChartAppearance.Colors.Scale.ValueOrDefault())
	assert.Equal(t, 8, panelSpec.ChartAppearance.Colors.Steps)

	dashboard := &DashboardV2{Spec: *spec}
	request, err := dashboard.GetPanelQuery(1, 2, "p1")
	require.NoError(t, err, "building the panel's query failed")
	assert.Equal(t, qb.RequestTypeHeatmap, request.RequestType)

	require.Len(t, request.CompositeQuery.Queries, 3)
	numerator, ok := request.CompositeQuery.Queries[0].Spec.(qb.QueryBuilderQuery[qb.MetricAggregation])
	require.True(t, ok, "expected a metrics builder query")
	assert.True(t, numerator.Disabled)
	require.NotNil(t, numerator.BucketOptions)
	require.IsType(t, qb.LogBucketsSpec{}, numerator.BucketOptions.Spec)
	assert.Equal(t, 4, *numerator.BucketOptions.Spec.(qb.LogBucketsSpec).Scale)

	denominator, ok := request.CompositeQuery.Queries[1].Spec.(qb.QueryBuilderQuery[qb.MetricAggregation])
	require.True(t, ok, "expected a metrics builder query")
	assert.True(t, denominator.Disabled)
	require.NotNil(t, denominator.BucketOptions)
	require.IsType(t, qb.LinearBucketsSpec{}, denominator.BucketOptions.Spec)
	assert.Equal(t, float64(1000), denominator.BucketOptions.Spec.(qb.LinearBucketsSpec).MaxValue)

	formula, ok := request.CompositeQuery.Queries[2].Spec.(qb.QueryBuilderFormula)
	require.True(t, ok, "expected a formula")
	require.NotNil(t, formula.BucketOptions)
	assert.Equal(t, qb.BucketsKindLog, formula.BucketOptions.Kind)
	require.IsType(t, qb.LogBucketsSpec{}, formula.BucketOptions.Spec)
	assert.Equal(t, 2, *formula.BucketOptions.Spec.(qb.LogBucketsSpec).Scale)

	require.NoError(t, request.Validate(), "the request built from the panel is not a valid heatmap request")

	// the panel read back out of storage draws the same heatmap
	stored, err := json.Marshal(spec)
	require.NoError(t, err, "marshal dashboard failed")
	reread, err := unmarshalDashboard(stored)
	require.NoError(t, err, "the stored dashboard does not validate")
	rereadRequest, err := (&DashboardV2{Spec: *reread}).GetPanelQuery(1, 2, "p1")
	require.NoError(t, err, "building the stored panel's query failed")
	assert.Equal(t, request, rereadRequest)
}

func TestValidateDistributionDashboard(t *testing.T) {
	data, err := os.ReadFile("testdata/perses_distribution_panel.json")
	require.NoError(t, err, "reading example file")

	dashboard := &DashboardV2{}
	require.NoError(t, json.Unmarshal(data, &dashboard.Spec), "unmarshal and validate failed")
	spec := &dashboard.Spec

	require.IsType(t, &DistributionPanelSpec{}, spec.Panels["p1"].Spec.Plugin.Spec)
	panelSpec := spec.Panels["p1"].Spec.Plugin.Spec.(*DistributionPanelSpec)
	xMin, enabled := 10.0, true
	assert.Equal(t, &DistributionPanelSpec{
		Visualization:   DistributionVisualization{BasicVisualization: BasicVisualization{TimePreference: TimePreferenceGlobalTime}, Stack: DistributionStackModeNone},
		Formatting:      PanelFormatting{Unit: "s", DecimalPrecision: PrecisionOption3},
		Axes:            DistributionAxes{X: DistributionXAxis{Min: &xMin}, Y: DistributionYAxis{Scale: DistributionYScaleLog}},
		Legend:          Legend{Position: LegendPositionRight, Mode: LegendModeList},
		ChartAppearance: DistributionChartAppearance{Percentiles: DistributionPercentiles{Enabled: &enabled, Values: DistributionPercentileValues{75, 99.9}}},
	}, panelSpec)

	request, err := dashboard.GetPanelQuery(1, 2, "p1")
	require.NoError(t, err, "building the panel's query failed")
	assert.Equal(t, qb.RequestTypeDistribution, request.RequestType)
	assert.NoError(t, request.Validate(), "the request built from the panel is not a valid distribution request")

	// the panel read back out of storage draws the same distribution
	stored, err := json.Marshal(spec)
	require.NoError(t, err, "marshal dashboard failed")
	reread := &DashboardV2{}
	require.NoError(t, json.Unmarshal(stored, &reread.Spec), "the stored dashboard does not validate")
	assert.Equal(t, panelSpec, reread.Spec.Panels["p1"].Spec.Plugin.Spec)
	rereadRequest, err := reread.GetPanelQuery(1, 2, "p1")
	require.NoError(t, err, "building the stored panel's query failed")
	assert.Equal(t, request, rereadRequest)
}

func TestDistributionPanelSpecDefaults(t *testing.T) {
	testCases := []struct {
		name string
		spec string
	}{
		{name: "EmptySpec", spec: `{}`},
		{name: "EmptyVisualization", spec: `{"visualization": {}}`},
		{name: "EmptyChartAppearance", spec: `{"chartAppearance": {}}`},
		{name: "EmptyPercentiles", spec: `{"chartAppearance": {"percentiles": {}}}`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var plugin PanelPlugin
			require.NoError(t, json.Unmarshal([]byte(`{"kind": "signoz/DistributionPanel", "spec": `+testCase.spec+`}`), &plugin))

			spec := plugin.Spec.(*DistributionPanelSpec)
			assert.Equal(t, "normal", spec.Visualization.Stack.ValueOrDefault())
			assert.Nil(t, spec.Axes.X.Min)
			assert.Nil(t, spec.Axes.X.Max)
			assert.Equal(t, "linear", spec.Axes.Y.Scale.ValueOrDefault())
			assert.Nil(t, spec.ChartAppearance.Percentiles.Enabled, "an omitted enabled stays null so the renderer draws the markers")
			assert.Equal(t, DistributionPercentileValues{50, 90, 99}, spec.ChartAppearance.Percentiles.Values.ValueOrDefault())

			stored, err := json.Marshal(spec)
			require.NoError(t, err)
			assert.Equal(t, `{"visualization":{"timePreference":"global_time","stack":"normal"},"formatting":{"unit":"","decimalPrecision":"2"},"axes":{"x":{"min":null,"max":null},"y":{"scale":"linear"}},"legend":{"position":"bottom","mode":"list","customColors":null},"chartAppearance":{"percentiles":{"enabled":null,"values":[50,90,99]}}}`, string(stored))
		})
	}
}

func TestDistributionPanelSpecPercentileValues(t *testing.T) {
	testCases := []struct {
		name                    string
		spec                    string
		expectedPercentilesJSON string
	}{
		{name: "Disabled_ValuesDefaulted", spec: `{"chartAppearance": {"percentiles": {"enabled": false}}}`, expectedPercentilesJSON: `{"enabled":false,"values":[50,90,99]}`},
		{name: "EmptyValues_MarksNone", spec: `{"chartAppearance": {"percentiles": {"values": []}}}`, expectedPercentilesJSON: `{"enabled":null,"values":[]}`},
		{name: "NullValues_Defaulted", spec: `{"chartAppearance": {"percentiles": {"enabled": null, "values": null}}}`, expectedPercentilesJSON: `{"enabled":null,"values":[50,90,99]}`},
		{name: "ExplicitValues_EchoedInOrder", spec: `{"chartAppearance": {"percentiles": {"enabled": true, "values": [99.9, 50]}}}`, expectedPercentilesJSON: `{"enabled":true,"values":[99.9,50]}`},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var plugin PanelPlugin
			require.NoError(t, json.Unmarshal([]byte(`{"kind": "signoz/DistributionPanel", "spec": `+testCase.spec+`}`), &plugin))

			spec := plugin.Spec.(*DistributionPanelSpec)
			stored, err := json.Marshal(spec.ChartAppearance.Percentiles)
			require.NoError(t, err)
			assert.Equal(t, testCase.expectedPercentilesJSON, string(stored))
		})
	}
}

func TestDistributionPanelSpecXMinEqualsMax(t *testing.T) {
	var plugin PanelPlugin
	require.NoError(t, json.Unmarshal([]byte(`{"kind": "signoz/DistributionPanel", "spec": {"axes": {"x": {"min": 10, "max": 10}}}}`), &plugin))

	spec := plugin.Spec.(*DistributionPanelSpec)
	require.NotNil(t, spec.Axes.X.Min)
	require.NotNil(t, spec.Axes.X.Max)
	assert.Equal(t, 10.0, *spec.Axes.X.Min)
	assert.Equal(t, 10.0, *spec.Axes.X.Max)
}

func TestDistributionPanelSpecRejections(t *testing.T) {
	testCases := []struct {
		name            string
		spec            string
		expectedMessage string
	}{
		{
			name:            "XMin_AboveMax",
			spec:            `{"axes": {"x": {"min": 20, "max": 10}}}`,
			expectedMessage: "axes.x.min 20 is greater than axes.x.max 10",
		},
		{
			name:            "YScale_Unknown",
			spec:            `{"axes": {"y": {"scale": "symlog"}}}`,
			expectedMessage: "invalid distribution y scale",
		},
		{
			name:            "UnknownField",
			spec:            `{"axes": {"y": {"softMax": 10}}}`,
			expectedMessage: "unknown field \"softMax\"",
		},
		{
			name:            "Percentile_Zero",
			spec:            `{"chartAppearance": {"percentiles": {"values": [0, 50]}}}`,
			expectedMessage: "invalid percentile 0: must be greater than 0 and less than 100",
		},
		{
			name:            "Percentile_Hundred",
			spec:            `{"chartAppearance": {"percentiles": {"values": [100]}}}`,
			expectedMessage: "invalid percentile 100: must be greater than 0 and less than 100",
		},
		{
			name:            "Percentile_Duplicate",
			spec:            `{"chartAppearance": {"percentiles": {"values": [90, 90]}}}`,
			expectedMessage: "invalid percentiles: 90 is listed more than once",
		},
		{
			name:            "Stack_Empty",
			spec:            `{"visualization": {"stack": ""}}`,
			expectedMessage: "invalid distribution stack mode \"\": must be `normal`, `none`, or `percent`",
		},
		{
			name:            "Percentiles_UnknownField",
			spec:            `{"chartAppearance": {"percentiles": {"show": true}}}`,
			expectedMessage: "unknown field \"show\"",
		},
		{
			name:            "XAxis_UnknownField",
			spec:            `{"axes": {"x": {"softMin": 0}}}`,
			expectedMessage: "unknown field \"softMin\"",
		},
		{
			name:            "Percentiles_MoreThanFive",
			spec:            `{"chartAppearance": {"percentiles": {"values": [10, 25, 50, 75, 90, 99]}}}`,
			expectedMessage: "invalid percentiles: at most 5, got 6",
		},
		{
			name:            "Percentiles_NotAList",
			spec:            `{"chartAppearance": {"percentiles": {"values": 50}}}`,
			expectedMessage: "cannot unmarshal number into Go value of type []float64",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			var plugin PanelPlugin
			err := json.Unmarshal([]byte(`{"kind": "signoz/DistributionPanel", "spec": `+testCase.spec+`}`), &plugin)
			require.Error(t, err)
			assert.Contains(t, err.Error(), testCase.expectedMessage)
		})
	}
}

func TestDistributionPanelQueryKinds(t *testing.T) {
	testCases := []struct {
		name            string
		queryPluginKind string
		queryPluginSpec string
		expectedAllowed bool
	}{
		{
			name:            "MetricsBuilder_Allowed",
			queryPluginKind: "signoz/BuilderQuery",
			queryPluginSpec: `{"name": "A", "signal": "metrics", "aggregations": [
				{"metricName": "http.server.request.duration", "timeAggregation": "increase", "spaceAggregation": "sum"}
			]}`,
			expectedAllowed: true,
		},
		{
			name:            "PromQL_Allowed",
			queryPluginKind: "signoz/PromQLQuery",
			queryPluginSpec: `{"name": "A", "query": "sum by (le) (increase(signoz_latency_bucket[5m]))"}`,
			expectedAllowed: true,
		},
		{
			name:            "ClickHouseSQL_Allowed",
			queryPluginKind: "signoz/ClickHouseSQL",
			queryPluginSpec: `{"name": "A", "query": "SELECT ts, bucket, value FROM cells"}`,
			expectedAllowed: true,
		},
		{
			name:            "Formula_Allowed",
			queryPluginKind: "signoz/Formula",
			queryPluginSpec: `{"name": "F1", "expression": "A / B"}`,
			expectedAllowed: true,
		},
		{
			name:            "Composite_Allowed",
			queryPluginKind: "signoz/CompositeQuery",
			queryPluginSpec: `{"queries": [
				{"type": "builder_query", "spec": {"name": "A", "signal": "metrics", "disabled": true, "aggregations": [
					{"metricName": "http.server.request.duration", "timeAggregation": "increase", "spaceAggregation": "sum"}
				]}},
				{"type": "builder_formula", "spec": {"name": "F1", "expression": "A * 2"}}
			]}`,
			expectedAllowed: true,
		},
		{
			name:            "TraceOperator_Refused",
			queryPluginKind: "signoz/TraceOperator",
			queryPluginSpec: `{"name": "T1", "expression": "A => B"}`,
			expectedAllowed: false,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			data := fmt.Sprintf(`{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {"kind": "signoz/DistributionPanel", "spec": {}},
							"queries": [{
								"kind": "distribution",
								"spec": {
									"plugin": {"kind": %q, "spec": %s}
								}
							}]
						}
					}
				},
				"links": [],
				"layouts": []
			}`, testCase.queryPluginKind, testCase.queryPluginSpec)

			_, err := unmarshalDashboard([]byte(data))

			if testCase.expectedAllowed {
				require.NoError(t, err)
				return
			}

			require.Error(t, err)
			assert.Contains(t, err.Error(), "is not supported by panel kind")
		})
	}
}

func TestInvalidateOneInvalidPanel(t *testing.T) {
	data := []byte(`{
		"variables": [],
		"panels": {
			"good": {
				"kind": "Panel",
				"spec": {"links": [],"plugin": {"kind": "signoz/NumberPanel", "spec": {}}}
			},
			"bad": {
				"kind": "Panel",
				"spec": {"links": [],"plugin": {"kind": "FakePanel", "spec": {}}}
			}
		},
		"links": [],
		"layouts": []
	}`)
	_, err := unmarshalDashboard(data)
	require.Error(t, err, "expected error for invalid panel plugin kind")
	assert.Contains(t, err.Error(), "FakePanel", "error should mention FakePanel")
}

func TestInvalidateLayoutPanelReferences(t *testing.T) {
	validPanels := `"panels": {
		"p1": {
			"kind": "Panel",
			"spec": {
				"links": [],
				"plugin": {"kind": "signoz/TablePanel", "spec": {}},
				"queries": [{
					"kind": "time_series",
					"spec": {"plugin": {"kind": "signoz/BuilderQuery", "spec": {
						"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}]
					}}}
				}]
			}
		}
	}`
	layout := func(items string) []byte {
		return []byte(`{"variables": [], ` + validPanels + `, "links": [], "layouts": [{"kind": "Grid", "spec": {"items": [` + items + `]}}]}`)
	}

	tests := []struct {
		name        string
		data        []byte
		wantContain string
	}{
		{
			name:        "reference to unknown panel",
			data:        layout(`{"x": 0, "y": 0, "width": 6, "height": 6, "content": {"$ref": "#/spec/panels/ghost"}}`),
			wantContain: `references unknown panel "ghost"`,
		},
		{
			name:        "reference not pointing at a panel",
			data:        layout(`{"x": 0, "y": 0, "width": 6, "height": 6, "content": {"$ref": "#/spec/variables/p1"}}`),
			wantContain: "must reference a panel",
		},
		{
			name:        "reference missing spec prefix",
			data:        layout(`{"x": 0, "y": 0, "width": 6, "height": 6, "content": {"$ref": "#/panels/p1"}}`),
			wantContain: "must reference a panel",
		},
		{
			name:        "valid reference",
			data:        layout(`{"x": 0, "y": 0, "width": 6, "height": 6, "content": {"$ref": "#/spec/panels/p1"}}`),
			wantContain: "",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := unmarshalDashboard(tt.data)
			if tt.wantContain == "" {
				assert.NoError(t, err)
				return
			}
			require.Error(t, err)
			assert.Contains(t, err.Error(), tt.wantContain)
		})
	}
}

func TestRejectUnknownFieldsInPluginSpec(t *testing.T) {
	tests := []struct {
		name        string
		data        string
		wantContain string
	}{
		{
			name: "unknown field in panel spec",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {
								"kind": "signoz/TimeSeriesPanel",
								"spec": {"bogusField": true}
							}
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "bogusField",
		},
		{
			name: "unknown field in query spec",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
							"queries": [{
								"kind": "time_series",
								"spec": {
									"plugin": {
										"kind": "signoz/PromQLQuery",
										"spec": {"name": "A", "query": "up", "unknownThing": 42}
									}
								}
							}]
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "unknownThing",
		},
		{
			name: "unknown field in variable spec",
			data: `{
				"panels": {},
				"variables": [{
					"kind": "ListVariable",
					"spec": {
						"name": "v",
						"allowAllValue": false,
						"allowMultiple": false,
						"plugin": {
							"kind": "signoz/DynamicVariable",
							"spec": {"name": "service.name", "signal": "metrics", "extraField": "bad"}
						}
					}
				}],
				"links": [],
				"layouts": []
			}`,
			wantContain: "extraField",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := unmarshalDashboard([]byte(tt.data))
			require.Error(t, err, "expected error for unknown field")
			assert.Contains(t, err.Error(), tt.wantContain, "error should mention %q", tt.wantContain)
		})
	}
}

func TestInvalidateWrongFieldTypeInPluginSpec(t *testing.T) {
	tests := []struct {
		name        string
		data        string
		wantContain string
	}{
		{
			name: "wrong type on panel plugin field",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {
								"kind": "signoz/TimeSeriesPanel",
								"spec": {"visualization": {"fillSpans": "notabool"}}
							}
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "fillSpans",
		},
		{
			name: "wrong type on query plugin field",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
							"queries": [{
								"kind": "time_series",
								"spec": {
									"plugin": {
										"kind": "signoz/PromQLQuery",
										"spec": {"name": "A", "query": 123}
									}
								}
							}]
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "",
		},
		{
			name: "wrong type on variable plugin field",
			data: `{
				"panels": {},
				"variables": [{
					"kind": "ListVariable",
					"spec": {
						"name": "v",
						"allowAllValue": false,
						"allowMultiple": false,
						"plugin": {
							"kind": "signoz/DynamicVariable",
							"spec": {"name": 123, "signal": "metrics"}
						}
					}
				}],
				"links": [],
				"layouts": []
			}`,
			wantContain: "",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := unmarshalDashboard([]byte(tt.data))
			require.Error(t, err, "expected validation error")
			if tt.wantContain != "" {
				assert.Contains(t, err.Error(), tt.wantContain, "error should mention %q", tt.wantContain)
			}
		})
	}
}

func TestInvalidateBadPanelSpecValues(t *testing.T) {
	tests := []struct {
		name        string
		data        string
		wantContain string
	}{
		{
			name: "bad signal in builder query",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {
								"kind": "signoz/TimeSeriesPanel",
								"spec": {}
							},
							"queries": [{
								"kind": "time_series",
								"spec": {
									"plugin": {
										"kind": "signoz/BuilderQuery",
										"spec": {"signal": "foo"}
									}
								}
							}]
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "signal",
		},
		{
			name: "bad line interpolation",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {
								"kind": "signoz/TimeSeriesPanel",
								"spec": {"chartAppearance": {"lineInterpolation": "cubic"}}
							}
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "line interpolation",
		},
		{
			name: "bad line style",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {
								"kind": "signoz/TimeSeriesPanel",
								"spec": {"chartAppearance": {"lineStyle": "dotted"}}
							}
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "line style",
		},
		{
			name: "bad fill mode",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {
								"kind": "signoz/TimeSeriesPanel",
								"spec": {"chartAppearance": {"fillMode": "striped"}}
							}
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "fill mode",
		},
		{
			name: "bad spanGaps fillLessThan",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {
								"kind": "signoz/TimeSeriesPanel",
								"spec": {"chartAppearance": {"spanGaps": {"fillOnlyBelow": true, "fillLessThan": "notaduration"}}}
							}
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "duration",
		},
		{
			name: "bad time preference",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {
								"kind": "signoz/TimeSeriesPanel",
								"spec": {"visualization": {"timePreference": "last2Hr"}}
							}
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "timePreference",
		},
		{
			name: "bad legend position",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {
								"kind": "signoz/BarChartPanel",
								"spec": {"legend": {"position": "top"}}
							}
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "legend position",
		},
		{
			name: "bad legend mode",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {
								"kind": "signoz/BarChartPanel",
								"spec": {"legend": {"mode": "grid"}}
							}
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "legend mode",
		},
		{
			name: "bad threshold format",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {
								"kind": "signoz/NumberPanel",
								"spec": {"thresholds": [{"value": 100, "operator": "above", "color": "Red", "format": "Color"}]}
							}
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "threshold format",
		},
		{
			name: "bad comparison operator",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {
								"kind": "signoz/NumberPanel",
								"spec": {"thresholds": [{"value": 100, "operator": "!=", "color": "Red", "format": "text"}]}
							}
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "comparison operator",
		},
		{
			name: "bad precision",
			data: `{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {
								"kind": "signoz/TimeSeriesPanel",
								"spec": {"formatting": {"decimalPrecision": "9"}}
							}
						}
					}
				},
				"links": [],
				"layouts": []
			}`,
			wantContain: "precision",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := unmarshalDashboard([]byte(tt.data))
			require.Error(t, err, "expected error containing %q, got nil", tt.wantContain)
			assert.Contains(t, err.Error(), tt.wantContain, "error should mention %q", tt.wantContain)
		})
	}
}

// Label on ThresholdWithLabel is optional — the backend never reads it, so a
// threshold with an omitted or empty label must validate cleanly.
func TestThresholdLabelOptional(t *testing.T) {
	for _, tt := range []struct {
		name      string
		threshold string
	}{
		{name: "label omitted", threshold: `{"value": 100, "color": "Red"}`},
		{name: "label empty", threshold: `{"value": 100, "color": "Red", "label": ""}`},
	} {
		t.Run(tt.name, func(t *testing.T) {
			data := []byte(`{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {"thresholds": [` + tt.threshold + `]}},
							"queries": [{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/PromQLQuery", "spec": {"name": "A", "query": "up"}}}}]
						}
					}
				},
				"links": [],
				"layouts": []
			}`)
			d, err := unmarshalDashboard(data)
			require.NoError(t, err, "threshold without a label should validate")

			spec := d.Panels["p1"].Spec.Plugin.Spec.(*TimeSeriesPanelSpec)
			require.Len(t, spec.Thresholds, 1)
			assert.Empty(t, spec.Thresholds[0].Label, "label should remain empty")
		})
	}
}

func TestInvalidatePanelWithoutQueries(t *testing.T) {
	data := []byte(`{
		"variables": [],
		"panels": {
			"p1": {
				"kind": "Panel",
				"spec": {"links": [],"plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}}}
			}
		},
		"links": [],
		"layouts": []
	}`)
	_, err := unmarshalDashboard(data)
	require.Error(t, err, "expected panel-without-queries to be rejected")
	assert.Contains(t, err.Error(), "spec.queries: is required and must not be null")
}

func TestInvalidatePanelWithEmptyQueriesArray(t *testing.T) {
	data := []byte(`{
		"variables": [],
		"panels": {
			"p1": {
				"kind": "Panel",
				"spec": {
					"links": [],
					"plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
					"queries": []
				}
			}
		},
		"links": [],
		"layouts": []
	}`)
	_, err := unmarshalDashboard(data)
	require.Error(t, err, "expected panel with explicit empty queries array to be rejected")
	assert.Contains(t, err.Error(), "panel must have one query")
}

// Rendering multiple data sources in a single panel is supported via
// signoz/CompositeQuery, not by listing multiple top-level queries.
func TestInvalidatePanelWithMultipleDirectQueries(t *testing.T) {
	data := []byte(`{
		"variables": [],
		"panels": {
			"p1": {
				"kind": "Panel",
				"spec": {
					"links": [],
					"plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
					"queries": [
						{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/BuilderQuery", "spec": {"name": "A", "signal": "metrics"}}}},
						{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/BuilderQuery", "spec": {"name": "B", "signal": "metrics"}}}}
					]
				}
			}
		},
		"links": [],
		"layouts": []
	}`)
	_, err := unmarshalDashboard(data)
	require.Error(t, err, "expected panel with two top-level queries to be rejected")
	assert.Contains(t, err.Error(), "panel must have one query")
}

func TestValidateTextPanel(t *testing.T) {
	wrapPanel := func(panelSpec, queries string) []byte {
		return []byte(`{
			"variables": [],
			"panels": {
				"p1": {
					"kind": "Panel",
					"spec": {
						"links": [],
						"plugin": {"kind": "signoz/TextPanel", "spec": ` + panelSpec + `},
						"queries": ` + queries + `
					}
				}
			},
			"links": [],
			"layouts": []
		}`)
	}

	type specCase struct {
		panelSpec              string
		expectedMarshalledSpec string
		expectedError          string
	}

	testCases := []struct {
		description string
		queries     string
		specCases   []specCase
	}{
		{
			description: "fully specified text panel validates",
			queries:     "[]",
			specCases: []specCase{{
				panelSpec: `{
					"mode": "markdown",
					"text": "# Runbook\n\nSee the [oncall doc](https://example.com).",
					"presentation": {"textAlign": "center", "verticalAlign": "bottom", "background": "#1A2b3C"},
					"headerOptions": {"hide": true}
				}`,
				expectedMarshalledSpec: `{
					"mode": "markdown",
					"text": "# Runbook\n\nSee the [oncall doc](https://example.com).",
					"presentation": {"textAlign": "center", "verticalAlign": "bottom", "background": "#1A2b3C"},
					"headerOptions": {"hide": true}
				}`,
			}},
		},
		// The header shows unless explicitly hidden, so the zero value must round-trip
		// as a shown header. Background has no default: omitted stays omitted.
		{
			description: "omitted fields marshal back as their defaults",
			queries:     "[]",
			specCases: []specCase{{
				panelSpec: `{}`,
				expectedMarshalledSpec: `{
					"mode": "markdown",
					"text": "",
					"presentation": {"textAlign": "left", "verticalAlign": "top"},
					"headerOptions": {"hide": false}
				}`,
			}},
		},
		{
			description: "a text panel carrying a query is rejected",
			queries:     `[{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/BuilderQuery", "spec": {"name": "A", "signal": "metrics"}}}}]`,
			specCases: []specCase{{
				panelSpec:     `{"text": "hi"}`,
				expectedError: "renders without a query and must have queries: [], found 1",
			}},
		},
		{
			description: "a text panel with null queries is rejected",
			queries:     "null",
			specCases: []specCase{{
				panelSpec:     `{"text": "hi"}`,
				expectedError: "spec.queries: is required and must not be null",
			}},
		},
		{
			description: "hex background colours validate",
			queries:     "[]",
			specCases: []specCase{
				{
					panelSpec:              `{"presentation": {"background": "#abc"}}`,
					expectedMarshalledSpec: `{"mode": "markdown", "text": "", "presentation": {"textAlign": "left", "verticalAlign": "top", "background": "#abc"}, "headerOptions": {"hide": false}}`,
				},
				{
					panelSpec:              `{"presentation": {"background": "#abcd"}}`,
					expectedMarshalledSpec: `{"mode": "markdown", "text": "", "presentation": {"textAlign": "left", "verticalAlign": "top", "background": "#abcd"}, "headerOptions": {"hide": false}}`,
				},
				{
					panelSpec:              `{"presentation": {"background": "#aabbcc"}}`,
					expectedMarshalledSpec: `{"mode": "markdown", "text": "", "presentation": {"textAlign": "left", "verticalAlign": "top", "background": "#aabbcc"}, "headerOptions": {"hide": false}}`,
				},
				{
					panelSpec:              `{"presentation": {"background": "#aabbccdd"}}`,
					expectedMarshalledSpec: `{"mode": "markdown", "text": "", "presentation": {"textAlign": "left", "verticalAlign": "top", "background": "#aabbccdd"}, "headerOptions": {"hide": false}}`,
				},
				{
					panelSpec:              `{"presentation": {"background": "#AABBCC"}}`,
					expectedMarshalledSpec: `{"mode": "markdown", "text": "", "presentation": {"textAlign": "left", "verticalAlign": "top", "background": "#AABBCC"}, "headerOptions": {"hide": false}}`,
				},
			},
		},
		{
			description: "unknown enum values are rejected",
			queries:     "[]",
			specCases: []specCase{
				{
					panelSpec:     `{"mode": "html"}`,
					expectedError: `invalid text mode "html"`,
				},
				{
					panelSpec:     `{"presentation": {"textAlign": "justify"}}`,
					expectedError: `invalid text align "justify"`,
				},
				{
					panelSpec:     `{"presentation": {"verticalAlign": "middle"}}`,
					expectedError: `invalid vertical align "middle"`,
				},
			},
		},
		{
			description: "invalid background colours are rejected",
			queries:     "[]",
			specCases: []specCase{
				{
					panelSpec:     `{"presentation": {"background": ""}}`,
					expectedError: "failed on the 'hexcolor' tag",
				},
				{
					panelSpec:     `{"presentation": {"background": "aabbcc"}}`,
					expectedError: "failed on the 'hexcolor' tag",
				},
				{
					panelSpec:     `{"presentation": {"background": "red"}}`,
					expectedError: "failed on the 'hexcolor' tag",
				},
				{
					panelSpec:     `{"presentation": {"background": "#abcde"}}`,
					expectedError: "failed on the 'hexcolor' tag",
				},
				{
					panelSpec:     `{"presentation": {"background": "#gggggg"}}`,
					expectedError: "failed on the 'hexcolor' tag",
				},
			},
		},
		{
			description: "unknown spec fields are rejected",
			queries:     "[]",
			specCases: []specCase{
				{
					panelSpec:     `{"markdown": "hi"}`,
					expectedError: `json: unknown field "markdown"`,
				},
				{
					panelSpec:     `{"presentation": {"horizontalAlign": "left"}}`,
					expectedError: `json: unknown field "horizontalAlign"`,
				},
				{
					panelSpec:     `{"headerOptions": {"show": true}}`,
					expectedError: `json: unknown field "show"`,
				},
			},
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.description, func(t *testing.T) {
			for _, specCase := range testCase.specCases {
				d, err := unmarshalDashboard(wrapPanel(specCase.panelSpec, testCase.queries))

				if specCase.expectedError != "" {
					require.Error(t, err, "expected %s to be rejected", specCase.panelSpec)
					assert.Contains(t, err.Error(), specCase.expectedError)
					continue
				}
				require.NoError(t, err, "expected %s to validate", specCase.panelSpec)

				spec, ok := d.Panels["p1"].Spec.Plugin.Spec.(*TextPanelSpec)
				require.True(t, ok, "expected the panel spec to decode as *TextPanelSpec")

				out, err := json.Marshal(spec)
				require.NoError(t, err, "marshalling the decoded text panel spec")
				assert.JSONEq(t, specCase.expectedMarshalledSpec, string(out))
			}
		})
	}
}

func TestValidateRequiredFields(t *testing.T) {
	wrapVariable := func(pluginKind, pluginSpec string) string {
		return `{
			"variables": [{
				"kind": "ListVariable",
				"spec": {
					"name": "v",
					"allowAllValue": false,
					"allowMultiple": false,
					"plugin": {"kind": "` + pluginKind + `", "spec": ` + pluginSpec + `}
				}
			}],
			"links": [],
			"layouts": []
		}`
	}
	wrapPanel := func(panelKind, panelSpec string) string {
		return `{
			"panels": {
				"p1": {
					"kind": "Panel",
					"spec": {
						"links": [],
						"plugin": {"kind": "` + panelKind + `", "spec": ` + panelSpec + `}
					}
				}
			},
			"links": [],
			"layouts": []
		}`
	}

	tests := []struct {
		name        string
		data        string
		wantContain string
	}{
		{
			name:        "DynamicVariable missing name",
			data:        wrapVariable("signoz/DynamicVariable", `{"signal": "metrics"}`),
			wantContain: "Name",
		},
		{
			name:        "QueryVariable missing queryValue",
			data:        wrapVariable("signoz/QueryVariable", `{}`),
			wantContain: "QueryValue",
		},
		{
			name:        "CustomVariable missing customValue",
			data:        wrapVariable("signoz/CustomVariable", `{}`),
			wantContain: "CustomValue",
		},
		// Value is intentionally not validate:"required" — 0 is a legitimate threshold
		// (go-playground's required rejects a zero float), so a missing/zero value is
		// accepted and only Color remains required on these threshold structs.
		{
			name:        "ThresholdWithLabel missing color",
			data:        wrapPanel("signoz/TimeSeriesPanel", `{"thresholds": [{"value": 100, "label": "high", "color": ""}]}`),
			wantContain: "Color",
		},
		{
			name:        "ComparisonThreshold missing color",
			data:        wrapPanel("signoz/NumberPanel", `{"thresholds": [{"value": 100, "operator": "above", "format": "text", "color": ""}]}`),
			wantContain: "Color",
		},
		{
			name:        "TableThreshold missing columnName",
			data:        wrapPanel("signoz/TablePanel", `{"thresholds": [{"value": 100, "operator": "above", "format": "text", "color": "Red", "columnName": ""}]}`),
			wantContain: "ColumnName",
		},
		{
			name:        "SelectField missing name",
			data:        wrapPanel("signoz/ListPanel", `{"selectFields": [{"name": ""}]}`),
			wantContain: "Name",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := unmarshalDashboard([]byte(tt.data))
			require.Error(t, err, "expected error containing %q, got nil", tt.wantContain)
			assert.Contains(t, err.Error(), tt.wantContain, "error should mention %q", tt.wantContain)
		})
	}
}

func TestTimeSeriesPanelDefaults(t *testing.T) {
	data := []byte(`{
		"variables": [],
		"panels": {
			"p1": {
				"kind": "Panel",
				"spec": {
					"links": [],
					"plugin": {
						"kind": "signoz/TimeSeriesPanel",
						"spec": {}
					},
					"queries": [{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/PromQLQuery", "spec": {"name": "A", "query": "up"}}}}]
				}
			}
		},
		"links": [],
		"layouts": []
	}`)
	d, err := unmarshalDashboard(data)
	require.NoError(t, err, "unmarshal and validate failed")

	// After validation+normalization, the plugin spec should be a typed struct.
	require.IsType(t, &TimeSeriesPanelSpec{}, d.Panels["p1"].Spec.Plugin.Spec)
	spec := d.Panels["p1"].Spec.Plugin.Spec.(*TimeSeriesPanelSpec)

	assert.Equal(t, "2", spec.Formatting.DecimalPrecision.ValueOrDefault(), "expected DecimalPrecision default 2")
	assert.Equal(t, "spline", spec.ChartAppearance.LineInterpolation.ValueOrDefault(), "expected LineInterpolation default spline")
	assert.Equal(t, "solid", spec.ChartAppearance.LineStyle.ValueOrDefault(), "expected LineStyle default solid")
	assert.Equal(t, "none", spec.ChartAppearance.FillMode.ValueOrDefault(), "expected FillMode default none")
	assert.False(t, spec.ChartAppearance.SpanGaps.FillOnlyBelow, "expected SpanGaps.FillOnlyBelow default false")
	assert.Equal(t, "global_time", spec.Visualization.TimePreference.ValueOrDefault(), "expected TimePreference default global_time")
	assert.Equal(t, "bottom", spec.Legend.Position.ValueOrDefault(), "expected LegendPosition default bottom")
	assert.Equal(t, "list", spec.Legend.Mode.ValueOrDefault(), "expected LegendMode default list")

	// Re-marshal the full dashboard (what we'd store in DB / return in API response)
	// and verify the output contains the default values.
	output, err := json.Marshal(d)
	require.NoError(t, err, "marshal dashboard failed")
	outputStr := string(output)
	for field, want := range map[string]string{
		"decimalPrecision":  `"2"`,
		"lineInterpolation": `"spline"`,
		"lineStyle":         `"solid"`,
		"fillMode":          `"none"`,
		"timePreference":    `"global_time"`,
		"position":          `"bottom"`,
		"mode":              `"list"`,
	} {
		assert.Contains(t, outputStr, `"`+field+`":`+want, "expected stored/response JSON to contain %s:%s", field, want)
	}
}

func TestAreaChartPanelDefaults(t *testing.T) {
	data := []byte(`{
		"variables": [],
		"panels": {
			"p1": {
				"kind": "Panel",
				"spec": {
					"links": [],
					"plugin": {
						"kind": "signoz/AreaChartPanel",
						"spec": {}
					},
					"queries": [{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/PromQLQuery", "spec": {"name": "A", "query": "up"}}}}]
				}
			}
		},
		"links": [],
		"layouts": []
	}`)
	d, err := unmarshalDashboard(data)
	require.NoError(t, err, "unmarshal and validate failed")

	require.IsType(t, &AreaChartPanelSpec{}, d.Panels["p1"].Spec.Plugin.Spec)
	spec := d.Panels["p1"].Spec.Plugin.Spec.(*AreaChartPanelSpec)

	assert.Equal(t, "solid", spec.ChartAppearance.FillMode.ValueOrDefault(), "area fillMode defaults to solid, where the TimeSeries FillMode defaults to none")
	assert.Nil(t, spec.ChartAppearance.FillOpacity, "an omitted fillOpacity stays nil so the renderer applies the kind default")
	assert.Equal(t, "none", spec.Visualization.Stack.ValueOrDefault(), "expected Stack default none")
	assert.Equal(t, "2", spec.Formatting.DecimalPrecision.ValueOrDefault(), "expected DecimalPrecision default 2")
	assert.Equal(t, "spline", spec.ChartAppearance.LineInterpolation.ValueOrDefault(), "expected LineInterpolation default spline")
	assert.Equal(t, "solid", spec.ChartAppearance.LineStyle.ValueOrDefault(), "expected LineStyle default solid")
	assert.Equal(t, "global_time", spec.Visualization.TimePreference.ValueOrDefault(), "expected TimePreference default global_time")
	assert.Equal(t, "bottom", spec.Legend.Position.ValueOrDefault(), "expected LegendPosition default bottom")
	assert.Equal(t, "list", spec.Legend.Mode.ValueOrDefault(), "expected LegendMode default list")

	output, err := json.Marshal(d)
	require.NoError(t, err, "marshal dashboard failed")
	outputStr := string(output)
	for field, want := range map[string]string{
		"fillMode":    `"solid"`,
		"stack":       `"none"`,
		"fillOpacity": `null`,
	} {
		assert.Contains(t, outputStr, `"`+field+`":`+want, "expected stored/response JSON to contain %s:%s", field, want)
	}
}

func TestAreaChartPanelRoundTrip(t *testing.T) {
	data := []byte(`{
		"variables": [],
		"panels": {
			"p1": {
				"kind": "Panel",
				"spec": {
					"links": [],
					"plugin": {
						"kind": "signoz/AreaChartPanel",
						"spec": {
							"visualization": {"timePreference": "global_time", "fillSpans": false, "stack": "percent"},
							"chartAppearance": {"fillMode": "gradient", "fillOpacity": 0.4}
						}
					},
					"queries": [{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/PromQLQuery", "spec": {"name": "A", "query": "up"}}}}]
				}
			}
		},
		"links": [],
		"layouts": []
	}`)
	d, err := unmarshalDashboard(data)
	require.NoError(t, err, "unmarshal and validate failed")

	require.IsType(t, &AreaChartPanelSpec{}, d.Panels["p1"].Spec.Plugin.Spec)
	spec := d.Panels["p1"].Spec.Plugin.Spec.(*AreaChartPanelSpec)

	assert.Equal(t, "percent", spec.Visualization.Stack.ValueOrDefault(), "expected stack percent")
	assert.Equal(t, "gradient", spec.ChartAppearance.FillMode.ValueOrDefault(), "expected fillMode gradient")

	output, err := json.Marshal(d)
	require.NoError(t, err, "marshal dashboard failed")
	assert.Contains(t, string(output), `"stack":"percent"`, "expected stack in stored/response JSON")
	assert.Contains(t, string(output), `"fillMode":"gradient"`, "expected fillMode in stored/response JSON")
}

func TestAreaChartPanelFillOpacity(t *testing.T) {
	tests := []struct {
		scenario                 string
		chartAppearance          string
		expectedFillOpacitySet   bool
		expectedFillOpacityValue FillOpacity
		expectedMarshalledJSON   string
	}{
		{
			scenario:                 "zero is a set value, not an absent one",
			chartAppearance:          `{"fillOpacity": 0}`,
			expectedFillOpacitySet:   true,
			expectedFillOpacityValue: 0,
			expectedMarshalledJSON:   `"fillOpacity":0`,
		},
		{
			scenario:                 "fully opaque upper bound",
			chartAppearance:          `{"fillOpacity": 1}`,
			expectedFillOpacitySet:   true,
			expectedFillOpacityValue: 1,
			expectedMarshalledJSON:   `"fillOpacity":1`,
		},
		{
			scenario:                 "typical fractional value",
			chartAppearance:          `{"fillOpacity": 0.4}`,
			expectedFillOpacitySet:   true,
			expectedFillOpacityValue: 0.4,
			expectedMarshalledJSON:   `"fillOpacity":0.4`,
		},
		{
			scenario:                 "precision beyond one decimal place survives",
			chartAppearance:          `{"fillOpacity": 0.125}`,
			expectedFillOpacitySet:   true,
			expectedFillOpacityValue: 0.125,
			expectedMarshalledJSON:   `"fillOpacity":0.125`,
		},
		{
			scenario:               "omitted field stays nil so the renderer applies the kind default",
			chartAppearance:        `{}`,
			expectedFillOpacitySet: false,
			expectedMarshalledJSON: `"fillOpacity":null`,
		},
		{
			scenario:               "explicit null stays nil rather than decoding as zero",
			chartAppearance:        `{"fillOpacity": null}`,
			expectedFillOpacitySet: false,
			expectedMarshalledJSON: `"fillOpacity":null`,
		},
	}

	for _, test := range tests {
		t.Run(test.scenario, func(t *testing.T) {
			data := []byte(`{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {"kind": "signoz/AreaChartPanel", "spec": {"chartAppearance": ` + test.chartAppearance + `}},
							"queries": [{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/PromQLQuery", "spec": {"name": "A", "query": "up"}}}}]
						}
					}
				},
				"links": [],
				"layouts": []
			}`)
			d, err := unmarshalDashboard(data)
			require.NoError(t, err, "unmarshal and validate failed")

			require.IsType(t, &AreaChartPanelSpec{}, d.Panels["p1"].Spec.Plugin.Spec)
			spec := d.Panels["p1"].Spec.Plugin.Spec.(*AreaChartPanelSpec)

			if !test.expectedFillOpacitySet {
				assert.Nil(t, spec.ChartAppearance.FillOpacity, "expected fillOpacity to stay unset")
			} else {
				require.NotNil(t, spec.ChartAppearance.FillOpacity, "expected fillOpacity to decode as a set value")
				assert.Equal(t, test.expectedFillOpacityValue, *spec.ChartAppearance.FillOpacity, "unexpected decoded fillOpacity")
			}

			output, err := json.Marshal(d)
			require.NoError(t, err, "marshal dashboard failed")
			assert.Contains(t, string(output), test.expectedMarshalledJSON, "unexpected fillOpacity in stored/response JSON")
		})
	}
}

func TestInvalidateAreaChartPanelSpecValues(t *testing.T) {
	tests := []struct {
		scenario               string
		panelKind              string
		panelSpec              string
		expectedErrorSubstring string
	}{
		{
			scenario:               "unknown stack mode",
			panelKind:              "signoz/AreaChartPanel",
			panelSpec:              `{"visualization": {"stack": "stacked"}}`,
			expectedErrorSubstring: "stack mode",
		},
		{
			scenario:               "unknown area fill mode",
			panelKind:              "signoz/AreaChartPanel",
			panelSpec:              `{"chartAppearance": {"fillMode": "striped"}}`,
			expectedErrorSubstring: "fill mode",
		},
		{
			scenario:               "fill opacity on a 0-100 scale",
			panelKind:              "signoz/AreaChartPanel",
			panelSpec:              `{"chartAppearance": {"fillOpacity": 40}}`,
			expectedErrorSubstring: "invalid fillOpacity 40: must be between 0 and 1",
		},
		{
			scenario:               "negative fill opacity",
			panelKind:              "signoz/AreaChartPanel",
			panelSpec:              `{"chartAppearance": {"fillOpacity": -0.5}}`,
			expectedErrorSubstring: "invalid fillOpacity -0.5: must be between 0 and 1",
		},
		{
			scenario:               "non-numeric fill opacity",
			panelKind:              "signoz/AreaChartPanel",
			panelSpec:              `{"chartAppearance": {"fillOpacity": "0.4"}}`,
			expectedErrorSubstring: "cannot unmarshal string",
		},
		{
			scenario:               "stack on a time series panel",
			panelKind:              "signoz/TimeSeriesPanel",
			panelSpec:              `{"visualization": {"stack": "normal"}}`,
			expectedErrorSubstring: `unknown field`,
		},
		{
			scenario:               "fill opacity on a time series panel",
			panelKind:              "signoz/TimeSeriesPanel",
			panelSpec:              `{"chartAppearance": {"fillOpacity": 0.4}}`,
			expectedErrorSubstring: `unknown field`,
		},
		{
			scenario:               "stacked bar chart on an area panel",
			panelKind:              "signoz/AreaChartPanel",
			panelSpec:              `{"visualization": {"stackedBarChart": true}}`,
			expectedErrorSubstring: `unknown field`,
		},
		{
			scenario:               "stack on a bar chart panel",
			panelKind:              "signoz/BarChartPanel",
			panelSpec:              `{"visualization": {"stack": "percent"}}`,
			expectedErrorSubstring: `unknown field`,
		},
	}

	for _, test := range tests {
		t.Run(test.scenario, func(t *testing.T) {
			data := []byte(`{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {"kind": "` + test.panelKind + `", "spec": ` + test.panelSpec + `},
							"queries": [{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/PromQLQuery", "spec": {"name": "A", "query": "up"}}}}]
						}
					}
				},
				"links": [],
				"layouts": []
			}`)
			_, err := unmarshalDashboard(data)
			require.Error(t, err, "expected the spec to be rejected")
			assert.Contains(t, err.Error(), test.expectedErrorSubstring, "unexpected error message: %s", err.Error())
		})
	}
}

func TestScatterPlotPanelDefaults(t *testing.T) {
	data := []byte(`{
		"variables": [],
		"panels": {
			"p1": {
				"kind": "Panel",
				"spec": {
					"links": [],
					"plugin": {
						"kind": "signoz/ScatterPlotPanel",
						"spec": {}
					},
					"queries": [{"kind": "scalar", "spec": {"plugin": {"kind": "signoz/ClickHouseSQL", "spec": {"name": "A", "query": "SELECT 1"}}}}]
				}
			}
		},
		"links": [],
		"layouts": []
	}`)
	d, err := unmarshalDashboard(data)
	require.NoError(t, err, "unmarshal and validate failed")

	require.IsType(t, &ScatterPlotPanelSpec{}, d.Panels["p1"].Spec.Plugin.Spec)
	spec := d.Panels["p1"].Spec.Plugin.Spec.(*ScatterPlotPanelSpec)

	assert.Empty(t, spec.Dimensions.X, "an omitted x stays empty so the renderer picks the first value column")
	assert.Empty(t, spec.Dimensions.Y, "an omitted y stays empty so the renderer picks the second value column")
	assert.Empty(t, spec.Dimensions.ColorBy, "an omitted colorBy stays empty so the renderer colours by every group-by label")
	assert.Equal(t, "auto", spec.Axes.X.Scale.ValueOrDefault(), "expected x scale default auto")
	assert.Equal(t, "auto", spec.Axes.Y.Scale.ValueOrDefault(), "expected y scale default auto")
	assert.Nil(t, spec.Axes.X.SoftMin, "expected x softMin unset")
	assert.Equal(t, "2", spec.Formatting.DecimalPrecision.ValueOrDefault(), "expected DecimalPrecision default 2")
	assert.Equal(t, "global_time", spec.Visualization.TimePreference.ValueOrDefault(), "expected TimePreference default global_time")
	assert.Equal(t, "bottom", spec.Legend.Position.ValueOrDefault(), "expected LegendPosition default bottom")

	output, err := json.Marshal(d)
	require.NoError(t, err, "marshal dashboard failed")
	assert.Contains(t, string(output), `"axes":{"x":{"softMin":null,"softMax":null,"scale":"auto","label":""},"y":{"softMin":null,"softMax":null,"scale":"auto","label":""}}`, "expected default axes in stored/response JSON")
	assert.Contains(t, string(output), `"dimensions":{"x":"","y":"","sizeBy":"","colorBy":null}`, "expected empty dimensions in stored/response JSON")
	assert.Contains(t, string(output), `"chartAppearance":{"points":{"size":null,"minSize":null,"maxSize":null,"opacity":null}}`, "omitted point settings stay null so the renderer applies its defaults")
}

func TestValidateScatterPlotDashboard(t *testing.T) {
	data, err := os.ReadFile("testdata/perses_scatter_plot_panel.json")
	require.NoError(t, err, "reading example file")

	spec, err := unmarshalDashboard(data)
	require.NoError(t, err, "unmarshal and validate failed")

	require.IsType(t, &ScatterPlotPanelSpec{}, spec.Panels["p1"].Spec.Plugin.Spec)
	panelSpec := spec.Panels["p1"].Spec.Plugin.Spec.(*ScatterPlotPanelSpec)
	softMin, softMax := 0.0, 1000.0
	size, minSize, maxSize, opacity := PointDiameter(8), PointDiameter(4), PointDiameter(24), PointOpacity(0.1)
	assert.Equal(t, &ScatterPlotPanelSpec{
		Visualization: BasicVisualization{TimePreference: TimePreferenceLast1Hr},
		Dimensions:    ScatterPlotDimensions{X: "A.count()", Y: "A.p99(duration_nano)", SizeBy: "A.countIf(has_error = true)", ColorBy: []string{"k8s.namespace.name", "k8s.pod.name"}},
		Formatting:    TableFormatting{ColumnUnits: map[string]string{"A.p99(duration_nano)": "ns"}, DecimalPrecision: PrecisionOption1},
		Axes: ScatterPlotAxes{
			X: ScatterPlotAxis{SoftMin: &softMin, Scale: AxisScaleLog, Label: "Throughput"},
			Y: ScatterPlotAxis{SoftMax: &softMax, Scale: AxisScaleSymlog, Label: "p99 latency"},
		},
		ChartAppearance: ScatterPlotChartAppearance{Points: ScatterPlotPoints{Size: &size, MinSize: &minSize, MaxSize: &maxSize, Opacity: &opacity}},
		Legend:          Legend{Position: LegendPositionRight, Mode: LegendModeList, CustomColors: map[string]string{"checkout": "#1f77b4"}},
		Thresholds: []ScatterPlotThreshold{
			{ThresholdWithLabel: ThresholdWithLabel{Value: 300, Unit: "ms", Color: "#f00", Label: "p99 SLO"}, Axis: ThresholdAxisY},
			{ThresholdWithLabel: ThresholdWithLabel{Value: 50, Color: "#0f0"}, Axis: ThresholdAxisX},
		},
	}, panelSpec)

	dashboard := &DashboardV2{Spec: *spec}
	request, err := dashboard.GetPanelQuery(1, 2, "p1")
	require.NoError(t, err, "building the panel's query failed")
	assert.Equal(t, qb.RequestTypeScalar, request.RequestType)
	require.NotNil(t, request.FormatOptions)
	assert.True(t, request.FormatOptions.FormatTableResultForUI, "scatter rows are joined the way a table's are")

	require.Len(t, request.CompositeQuery.Queries, 1)
	query, ok := request.CompositeQuery.Queries[0].Spec.(qb.QueryBuilderQuery[qb.TraceAggregation])
	require.True(t, ok, "expected a traces builder query")
	assert.Len(t, query.Aggregations, 3)
	assert.Len(t, query.GroupBy, 2)

	assert.NoError(t, request.Validate(), "the request built from the panel is not a valid scalar request")

	// the panel read back out of storage draws the same scatter plot
	stored, err := json.Marshal(spec)
	require.NoError(t, err, "marshal dashboard failed")
	reread, err := unmarshalDashboard(stored)
	require.NoError(t, err, "the stored dashboard does not validate")
	assert.Equal(t, panelSpec, reread.Panels["p1"].Spec.Plugin.Spec)
	rereadRequest, err := (&DashboardV2{Spec: *reread}).GetPanelQuery(1, 2, "p1")
	require.NoError(t, err, "building the stored panel's query failed")
	assert.Equal(t, request, rereadRequest)
}

func TestInvalidateScatterPlotPanelSpecValues(t *testing.T) {
	testCases := []struct {
		name                   string
		panelKind              string
		panelSpec              string
		expectedErrorSubstring string
	}{
		{
			name:                   "AxisScale_Unknown_Invalid",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"axes": {"x": {"scale": "sqrt"}}}`,
			expectedErrorSubstring: "invalid axis scale \"sqrt\": must be `auto`, `linear`, `log`, or `symlog`",
		},
		{
			name:                   "AxisScale_NonString_UnmarshalError",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"axes": {"y": {"scale": true}}}`,
			expectedErrorSubstring: "cannot unmarshal bool",
		},
		{
			name:                   "Axis_IsLogScale_UnknownField",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"axes": {"x": {"isLogScale": true}}}`,
			expectedErrorSubstring: "unknown field",
		},
		{
			name:                   "Axes_SingleAxisShape_UnknownField",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"axes": {"softMin": 0}}`,
			expectedErrorSubstring: "unknown field",
		},
		{
			name:                   "ThresholdAxis_Unknown_Invalid",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"thresholds": [{"value": 1, "color": "#f00", "axis": "z"}]}`,
			expectedErrorSubstring: "invalid threshold axis \"z\": must be `x` or `y`",
		},
		{
			name:                   "Dimensions_UnknownKey_UnknownField",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"dimensions": {"z": "A"}}`,
			expectedErrorSubstring: "unknown field",
		},
		{
			name:                   "PointSize_BelowMinimum_Invalid",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"chartAppearance": {"points": {"size": 1}}}`,
			expectedErrorSubstring: "invalid point diameter 1: must be a whole number between 2 and 40",
		},
		{
			name:                   "PointMaxSize_AboveMaximum_Invalid",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"chartAppearance": {"points": {"maxSize": 41}}}`,
			expectedErrorSubstring: "invalid point diameter 41",
		},
		{
			name:                   "PointMinSize_Fractional_UnmarshalError",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"chartAppearance": {"points": {"minSize": 4.5}}}`,
			expectedErrorSubstring: "cannot unmarshal number 4.5",
		},
		{
			name:                   "PointMinSize_AboveMaxSize_Invalid",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"chartAppearance": {"points": {"minSize": 20, "maxSize": 10}}}`,
			expectedErrorSubstring: "minSize 20 must not exceed maxSize 10",
		},
		{
			name:                   "PointMaxSize_BelowDefaultMinSize_Invalid",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"chartAppearance": {"points": {"maxSize": 2}}}`,
			expectedErrorSubstring: "minSize 4 must not exceed maxSize 2",
		},
		{
			name:                   "PointMinSize_AboveDefaultMaxSize_Invalid",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"chartAppearance": {"points": {"minSize": 40}}}`,
			expectedErrorSubstring: "minSize 40 must not exceed maxSize 24",
		},
		{
			name:                   "PointOpacity_BelowFloor_Invalid",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"chartAppearance": {"points": {"opacity": 0.05}}}`,
			expectedErrorSubstring: "invalid point opacity 0.05: must be between 0.1 and 1",
		},
		{
			name:                   "PointOpacity_Percentage_Invalid",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"chartAppearance": {"points": {"opacity": 70}}}`,
			expectedErrorSubstring: "invalid point opacity 70",
		},
		{
			name:                   "Points_MisspelledField_UnknownField",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"chartAppearance": {"points": {"opactiy": 0.5}}}`,
			expectedErrorSubstring: "unknown field",
		},
		{
			name:                   "ChartAppearance_FillOpacity_UnknownField",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"chartAppearance": {"fillOpacity": 0.5}}`,
			expectedErrorSubstring: "unknown field",
		},
		{
			name:                   "ColorBy_String_UnmarshalError",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"dimensions": {"colorBy": "service.name"}}`,
			expectedErrorSubstring: "cannot unmarshal string",
		},
		{
			name:                   "Formatting_PanelUnit_UnknownField",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"formatting": {"unit": "ms"}}`,
			expectedErrorSubstring: "unknown field",
		},
		{
			name:                   "Threshold_NoColor_Required",
			panelKind:              "signoz/ScatterPlotPanel",
			panelSpec:              `{"thresholds": [{"value": 300}]}`,
			expectedErrorSubstring: "Color' Error:Field validation for 'Color' failed on the 'required' tag",
		},
		{
			name:                   "TimeSeriesAxes_Scale_UnknownField",
			panelKind:              "signoz/TimeSeriesPanel",
			panelSpec:              `{"axes": {"scale": "log"}}`,
			expectedErrorSubstring: "unknown field",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			data := []byte(`{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {"kind": "` + testCase.panelKind + `", "spec": ` + testCase.panelSpec + `},
							"queries": [{"kind": "scalar", "spec": {"plugin": {"kind": "signoz/ClickHouseSQL", "spec": {"name": "A", "query": "SELECT 1"}}}}]
						}
					}
				},
				"links": [],
				"layouts": []
			}`)
			_, err := unmarshalDashboard(data)
			require.Error(t, err, "expected the spec to be rejected")
			assert.Contains(t, err.Error(), testCase.expectedErrorSubstring, "unexpected error message: %s", err.Error())
		})
	}
}

func TestScatterPlotDimensionsBindToQuery(t *testing.T) {
	testCases := []struct {
		name                   string
		queryPlugin            string
		dimensions             string
		expectedErrorSubstring string
	}{
		{
			name:                   "MultiAggregationQuery_BareQueryName_NotAValueColumn",
			queryPlugin:            `{"kind": "signoz/BuilderQuery", "spec": {"name": "A", "signal": "traces", "aggregations": [{"expression": "count()"}, {"expression": "p99(duration_nano)"}]}}`,
			dimensions:             `{"x": "A"}`,
			expectedErrorSubstring: "dimensions.x: \"A\" is not a value column of the panel's query; value columns: `A.count()`, `A.p99(duration_nano)`",
		},
		{
			name:                   "ColorBy_NotAGroupByKey_Rejected",
			queryPlugin:            `{"kind": "signoz/BuilderQuery", "spec": {"name": "A", "signal": "traces", "aggregations": [{"expression": "count()"}], "groupBy": [{"name": "service.name"}]}}`,
			dimensions:             `{"colorBy": ["service.name", "k8s.pod.name"]}`,
			expectedErrorSubstring: "dimensions.colorBy: \"k8s.pod.name\" is not a group-by key of the panel's query; group-by keys: `service.name`",
		},
		{
			name: "Formula_ValueColumn_CarriesDisabledQueryLabels",
			queryPlugin: `{"kind": "signoz/CompositeQuery", "spec": {"queries": [
				{"type": "builder_query", "spec": {"name": "A", "signal": "traces", "disabled": true, "aggregations": [{"expression": "count()"}], "groupBy": [{"name": "service.name"}]}},
				{"type": "builder_query", "spec": {"name": "B", "signal": "traces", "disabled": true, "aggregations": [{"expression": "countIf(has_error = true)"}], "groupBy": [{"name": "service.name"}]}},
				{"type": "builder_formula", "spec": {"name": "F1", "expression": "B / A"}}
			]}}`,
			dimensions: `{"x": "F1", "colorBy": ["service.name"]}`,
		},
		{
			name:        "ClickHouseQuery_ColumnsUnknownUntilRunTime_BindingsUnchecked",
			queryPlugin: `{"kind": "signoz/ClickHouseSQL", "spec": {"name": "A", "query": "SELECT 1"}}`,
			dimensions:  `{"x": "throughput", "colorBy": ["pod"]}`,
		},
		{
			name: "Queries_DifferentGroupBy_Rejected",
			queryPlugin: `{"kind": "signoz/CompositeQuery", "spec": {"queries": [
				{"type": "builder_query", "spec": {"name": "A", "signal": "traces", "aggregations": [{"expression": "count()"}], "groupBy": [{"name": "service.name"}]}},
				{"type": "builder_query", "spec": {"name": "B", "signal": "traces", "aggregations": [{"expression": "p99(duration_nano)"}], "groupBy": [{"name": "k8s.pod.name"}]}}
			]}}`,
			dimensions:             `{"x": "A", "y": "B"}`,
			expectedErrorSubstring: "queries must group by the same keys so their rows join; \"A\" groups by [`service.name`], \"B\" groups by [`k8s.pod.name`]",
		},
		{
			name: "Queries_SameGroupByDifferentOrder_Accepted",
			queryPlugin: `{"kind": "signoz/CompositeQuery", "spec": {"queries": [
				{"type": "builder_query", "spec": {"name": "A", "signal": "traces", "aggregations": [{"expression": "count()"}], "groupBy": [{"name": "service.name"}, {"name": "k8s.pod.name"}]}},
				{"type": "builder_query", "spec": {"name": "B", "signal": "traces", "aggregations": [{"expression": "p99(duration_nano)"}], "groupBy": [{"name": "k8s.pod.name"}, {"name": "service.name"}]}}
			]}}`,
			dimensions: `{"x": "A", "y": "B", "colorBy": ["service.name"]}`,
		},
		{
			name: "Queries_DisabledUnreadQueryDifferentGroupBy_Rejected",
			queryPlugin: `{"kind": "signoz/CompositeQuery", "spec": {"queries": [
				{"type": "builder_query", "spec": {"name": "A", "signal": "traces", "aggregations": [{"expression": "count()"}], "groupBy": [{"name": "service.name"}]}},
				{"type": "builder_query", "spec": {"name": "B", "signal": "traces", "aggregations": [{"expression": "p99(duration_nano)"}], "groupBy": [{"name": "service.name"}]}},
				{"type": "builder_query", "spec": {"name": "C", "signal": "traces", "disabled": true, "aggregations": [{"expression": "count()"}], "groupBy": [{"name": "k8s.pod.name"}]}}
			]}}`,
			dimensions:             `{"x": "A", "y": "B"}`,
			expectedErrorSubstring: "\"A\" groups by [`service.name`], \"C\" groups by [`k8s.pod.name`]",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			data := []byte(`{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {"kind": "signoz/ScatterPlotPanel", "spec": {"dimensions": ` + testCase.dimensions + `}},
							"queries": [{"kind": "scalar", "spec": {"plugin": ` + testCase.queryPlugin + `}}]
						}
					}
				},
				"links": [],
				"layouts": []
			}`)
			_, err := unmarshalDashboard(data)
			if testCase.expectedErrorSubstring == "" {
				assert.NoError(t, err)
				return
			}
			require.Error(t, err, "expected the binding to be rejected")
			assert.Contains(t, err.Error(), testCase.expectedErrorSubstring, "unexpected error message: %s", err.Error())
		})
	}
}

func TestNumberPanelDefaults(t *testing.T) {
	data := []byte(`{
		"variables": [],
		"panels": {
			"p1": {
				"kind": "Panel",
				"spec": {
					"links": [],
					"plugin": {
						"kind": "signoz/NumberPanel",
						"spec": {"thresholds": [{"value": 100, "color": "Red"}]}
					},
					"queries": [{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/PromQLQuery", "spec": {"name": "A", "query": "up"}}}}]
				}
			}
		},
		"links": [],
		"layouts": []
	}`)
	d, err := unmarshalDashboard(data)
	require.NoError(t, err, "unmarshal and validate failed")

	require.IsType(t, &NumberPanelSpec{}, d.Panels["p1"].Spec.Plugin.Spec)
	spec := d.Panels["p1"].Spec.Plugin.Spec.(*NumberPanelSpec)

	require.Len(t, spec.Thresholds, 1, "expected 1 threshold")
	assert.Equal(t, "above", spec.Thresholds[0].Operator.ValueOrDefault(), "expected ComparisonOperator default above")
	assert.Equal(t, "text", spec.Thresholds[0].Format.ValueOrDefault(), "expected ThresholdFormat default text")

	// Marshal back and verify defaults in JSON output.
	output, err := json.Marshal(d)
	require.NoError(t, err, "marshal dashboard failed")
	outputStr := string(output)
	assert.Contains(t, outputStr, `"format":"text"`, "expected stored/response JSON to contain format:text")
	assert.Contains(t, outputStr, `"operator":"above"`, "expected stored/response JSON to contain operator:above")
}

func TestTopListPanelSpec(t *testing.T) {
	testCases := []struct {
		name           string
		spec           string
		wantErr        bool
		wantAppearance TopListAppearance
	}{
		{
			name: "AllFields_RoundTrip",
			spec: `{
				"formatting": {"unit": "ms", "decimalPrecision": 2},
				"appearance": {"showRank": true, "showShare": true, "barColor": "#E5484D"},
				"thresholds": [{"value": 500, "operator": "above", "format": "background", "color": "Red"}]
			}`,
			wantAppearance: TopListAppearance{ShowRank: true, ShowShare: true, BarColor: "#E5484D"},
		},
		{
			name: "MissingBarColor_Defaulted",
			spec: `{
				"formatting": {"unit": "s", "decimalPrecision": 1},
				"appearance": {"showRank": true},
				"thresholds": [{"value": 5, "operator": "below", "format": "text", "color": "Green"}]
			}`,
			wantAppearance: TopListAppearance{ShowRank: true, BarColor: DefaultTopListBarColor},
		},
		{
			name:           "MissingAppearance_Defaulted",
			spec:           `{"formatting": {"unit": "ms", "decimalPrecision": 0}}`,
			wantAppearance: TopListAppearance{BarColor: DefaultTopListBarColor},
		},
		{
			name:    "InvalidBarColor_Rejected",
			spec:    `{"appearance": {"barColor": "blue"}}`,
			wantErr: true,
		},
		{
			name:    "EmptyBarColor_Rejected",
			spec:    `{"appearance": {"barColor": ""}}`,
			wantErr: true,
		},
		{
			name:    "UnknownField_Rejected",
			spec:    `{"legend": {}}`,
			wantErr: true,
		},
		{
			name:    "UnknownAppearanceField_Rejected",
			spec:    `{"appearance": {"showPoints": true}}`,
			wantErr: true,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			d, err := unmarshalDashboard([]byte(`{
				"variables": [],
				"panels": {
					"p1": {
						"kind": "Panel",
						"spec": {
							"links": [],
							"plugin": {"kind": "signoz/TopListPanel", "spec": ` + testCase.spec + `},
							"queries": [{"kind": "scalar", "spec": {"plugin": {"kind": "signoz/ClickHouseSQL", "spec": {"name": "A", "query": "SELECT 1"}}}}]
						}
					}
				},
				"links": [],
				"layouts": []
			}`))
			if testCase.wantErr {
				assert.Error(t, err)
				return
			}
			require.NoError(t, err, "unmarshal and validate failed")
			require.IsType(t, &TopListPanelSpec{}, d.Panels["p1"].Spec.Plugin.Spec)
			spec := d.Panels["p1"].Spec.Plugin.Spec.(*TopListPanelSpec)

			output, err := json.Marshal(d)
			require.NoError(t, err, "marshal dashboard failed")
			roundTripped, err := unmarshalDashboard(output)
			require.NoError(t, err, "round trip failed")
			require.IsType(t, &TopListPanelSpec{}, roundTripped.Panels["p1"].Spec.Plugin.Spec)
			roundTrippedSpec := roundTripped.Panels["p1"].Spec.Plugin.Spec.(*TopListPanelSpec)
			assert.Equal(t, spec.Formatting, roundTrippedSpec.Formatting)
			assert.Equal(t, spec.Thresholds, roundTrippedSpec.Thresholds)
			assert.Equal(t, testCase.wantAppearance, roundTrippedSpec.Appearance)
		})
	}
}

func geoMapDashboard(spec, queryPlugin string) []byte {
	return []byte(`{
		"variables": [],
		"panels": {
			"p1": {
				"kind": "Panel",
				"spec": {
					"links": [],
					"plugin": {"kind": "signoz/GeoMapPanel", "spec": ` + spec + `},
					"queries": [{"kind": "scalar", "spec": {"plugin": ` + queryPlugin + `}}]
				}
			}
		},
		"links": [],
		"layouts": []
	}`)
}

func TestGeoMapPanelSpec(t *testing.T) {
	data := geoMapDashboard(`{
		"formatting": {"columnUnits": {"A": "percent"}, "decimalPrecision": "2"},
		"location": {"mode": "subdivision", "country": "geo.country.iso_code", "countryFormat": "alpha2", "region": "geo.region.iso_code"},
		"map": {"layer": "bubbles", "view": "country", "viewCountry": "FR", "projection": "equal_earth", "colorBy": "A", "sizeBy": "A"},
		"chartAppearance": {
			"colors": {"mode": "opacity", "fill": "#4E74F8", "palette": "ice", "scale": "linear", "steps": 16, "min": 0, "max": 10},
			"bubbles": {"minRadius": 2, "maxRadius": 30},
			"labels": false
		},
		"legend": {"position": "right"},
		"thresholds": [{"value": 5, "operator": "above", "unit": "percent", "color": "#F24769"}]
	}`, `{"kind": "signoz/ClickHouseSQL", "spec": {"name": "A", "query": "SELECT 1"}}`)
	d, err := unmarshalDashboard(data)
	require.NoError(t, err, "unmarshal and validate failed")

	require.IsType(t, &GeoMapPanelSpec{}, d.Panels["p1"].Spec.Plugin.Spec)
	spec := d.Panels["p1"].Spec.Plugin.Spec.(*GeoMapPanelSpec)
	assert.Equal(t, "subdivision", spec.Location.Mode.ValueOrDefault())
	assert.Equal(t, "country", spec.Map.View.ValueOrDefault())
	assert.Equal(t, "FR", spec.Map.ViewCountry)
	assert.Equal(t, "equal_earth", spec.Map.Projection.ValueOrDefault())
	require.NotNil(t, spec.ChartAppearance.Labels)
	assert.False(t, *spec.ChartAppearance.Labels)
	require.Len(t, spec.Thresholds, 1)

	output, err := json.Marshal(d)
	require.NoError(t, err, "marshal dashboard failed")
	roundTripped, err := unmarshalDashboard(output)
	require.NoError(t, err, "round trip failed")
	roundTrippedSpec := roundTripped.Panels["p1"].Spec.Plugin.Spec.(*GeoMapPanelSpec)
	assert.Equal(t, spec.Formatting, roundTrippedSpec.Formatting)
	assert.Equal(t, spec.Location, roundTrippedSpec.Location)
	assert.Equal(t, spec.Map, roundTrippedSpec.Map)
	assert.Equal(t, spec.ChartAppearance, roundTrippedSpec.ChartAppearance)
	assert.Equal(t, spec.Thresholds, roundTrippedSpec.Thresholds)

	t.Run("Defaults", func(t *testing.T) {
		d, err := unmarshalDashboard(geoMapDashboard(`{}`, `{"kind": "signoz/ClickHouseSQL", "spec": {"name": "A", "query": "SELECT 2"}}`))
		require.NoError(t, err)
		output, err := json.Marshal(d.Panels["p1"].Spec.Plugin.Spec)
		require.NoError(t, err)
		for _, field := range []string{`"mode":"palette"`, `"mode":"auto"`, `"countryFormat":"auto"`, `"layer":"regions"`, `"view":"world"`, `"projection":"mercator"`, `"palette":"lava"`, `"scale":"log"`, `"labels":null`} {
			assert.Contains(t, string(output), field)
		}
	})

	testCases := []struct {
		name    string
		spec    string
		wantErr bool
	}{
		{name: "UnknownField_Rejected", spec: `{"unit": "ms"}`, wantErr: true},
		{name: "ThresholdFormat_Rejected", spec: `{"thresholds": [{"value": 5, "color": "Red", "format": "background"}]}`, wantErr: true},
		{name: "UnknownLayer_Rejected", spec: `{"map": {"layer": "heat"}}`, wantErr: true},
		{name: "UnknownView_Rejected", spec: `{"map": {"view": "emea"}}`, wantErr: true},
		{name: "UnknownProjection_Rejected", spec: `{"map": {"projection": "robinson"}}`, wantErr: true},
		{name: "UnknownMapField_Rejected", spec: `{"map": {"zoom": 3}}`, wantErr: true},
		{name: "CountryViewWithoutCountry_Rejected", spec: `{"map": {"view": "country"}}`, wantErr: true},
		{name: "LowercaseViewCountry_Rejected", spec: `{"map": {"view": "country", "viewCountry": "fr"}}`, wantErr: true},
		{name: "UnassignedViewCountry_Rejected", spec: `{"map": {"view": "country", "viewCountry": "XX"}}`, wantErr: true},
		{name: "UnknownLocationMode_Rejected", spec: `{"location": {"mode": "geohash"}}`, wantErr: true},
		{name: "UnknownCountryFormat_Rejected", spec: `{"location": {"countryFormat": "numeric"}}`, wantErr: true},
		{name: "ColorMinAboveMax_Rejected", spec: `{"chartAppearance": {"colors": {"min": 10, "max": 1}}}`, wantErr: true},
		{name: "UnknownColorMode_Rejected", spec: `{"chartAppearance": {"colors": {"mode": "gradient"}}}`, wantErr: true},
		{name: "UnknownColorsField_Rejected", spec: `{"chartAppearance": {"colors": {"opacity": 0.5}}}`, wantErr: true},
		{name: "NonHexFill_Rejected", spec: `{"chartAppearance": {"colors": {"fill": "blue"}}}`, wantErr: true},
		{name: "TooFewSteps_Rejected", spec: `{"chartAppearance": {"colors": {"steps": 1}}}`, wantErr: true},
		{name: "RadiusOutOfRange_Rejected", spec: `{"chartAppearance": {"bubbles": {"maxRadius": 65}}}`, wantErr: true},
		{name: "MinRadiusAboveMax_Rejected", spec: `{"chartAppearance": {"bubbles": {"minRadius": 20, "maxRadius": 10}}}`, wantErr: true},
		{name: "MinRadiusAboveDefaultMax_Rejected", spec: `{"chartAppearance": {"bubbles": {"minRadius": 64}}}`, wantErr: true},
		{name: "PointsLayer_MinRadiusAboveDefaultMax_Rejected", spec: `{"map": {"layer": "points"}, "chartAppearance": {"bubbles": {"minRadius": 10}}}`, wantErr: true},
		{name: "BubblesLayer_MinRadiusBelowDefaultMax_Accepted", spec: `{"map": {"layer": "bubbles"}, "chartAppearance": {"bubbles": {"minRadius": 10}}}`},
		{name: "UnknownBubblesField_Rejected", spec: `{"chartAppearance": {"bubbles": {"radius": 4}}}`, wantErr: true},
	}
	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			_, err := unmarshalDashboard(geoMapDashboard(testCase.spec, `{"kind": "signoz/ClickHouseSQL", "spec": {"name": "A", "query": "SELECT 3"}}`))
			if testCase.wantErr {
				assert.Error(t, err)
				return
			}
			assert.NoError(t, err)
		})
	}
}

func TestGeoMapPanelBindsToQuery(t *testing.T) {
	builderQuery := `{"kind": "signoz/BuilderQuery", "spec": {"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}], "groupBy": [{"name": "geo.country.iso_code"}]}}`
	testCases := []struct {
		name                   string
		queryPlugin            string
		spec                   string
		expectedErrorSubstring string
	}{
		{
			name:        "LocationAndValueColumns_Accepted",
			queryPlugin: builderQuery,
			spec:        `{"location": {"mode": "country", "country": "geo.country.iso_code"}, "map": {"colorBy": "A", "sizeBy": "A"}}`,
		},
		{
			name:                   "LocationKeyNotGroupedBy_Rejected",
			queryPlugin:            builderQuery,
			spec:                   `{"location": {"mode": "coordinates", "lat": "geo.location.lat"}}`,
			expectedErrorSubstring: "location.lat: \"geo.location.lat\" is not a group-by key of the panel's query; group-by keys: `geo.country.iso_code`",
		},
		{
			name:                   "ValueColumnMissing_Rejected",
			queryPlugin:            builderQuery,
			spec:                   `{"map": {"sizeBy": "B"}}`,
			expectedErrorSubstring: "map.sizeBy: \"B\" is not a value column of the panel's query; value columns: `A`",
		},
		{
			name: "QueriesGroupedByDifferentKeys_Rejected",
			queryPlugin: `{"kind": "signoz/CompositeQuery", "spec": {"queries": [
				{"type": "builder_query", "spec": {"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}], "groupBy": [{"name": "geo.country.iso_code"}]}},
				{"type": "builder_query", "spec": {"name": "B", "signal": "logs", "aggregations": [{"expression": "count()"}], "groupBy": [{"name": "geo.region.iso_code"}]}}
			]}}`,
			spec:                   `{"map": {"colorBy": "A", "sizeBy": "B"}}`,
			expectedErrorSubstring: "queries must group by the same keys so their rows join; \"A\" groups by [`geo.country.iso_code`], \"B\" groups by [`geo.region.iso_code`]",
		},
		{
			name: "QueriesGroupedBySameKeys_FormulaSkipped_Accepted",
			queryPlugin: `{"kind": "signoz/CompositeQuery", "spec": {"queries": [
				{"type": "builder_query", "spec": {"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}], "groupBy": [{"name": "geo.country.iso_code"}]}},
				{"type": "builder_query", "spec": {"name": "B", "signal": "logs", "disabled": true, "aggregations": [{"expression": "count()"}], "groupBy": [{"name": "geo.country.iso_code"}]}},
				{"type": "builder_formula", "spec": {"name": "F1", "expression": "A / B"}}
			]}}`,
			spec: `{"location": {"country": "geo.country.iso_code"}, "map": {"colorBy": "F1", "sizeBy": "A"}}`,
		},
		{
			name:        "ClickHouseQuery_BindingsUnchecked",
			queryPlugin: `{"kind": "signoz/ClickHouseSQL", "spec": {"name": "A", "query": "SELECT country, errors"}}`,
			spec:        `{"location": {"country": "country"}, "map": {"colorBy": "errors"}}`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			_, err := unmarshalDashboard(geoMapDashboard(testCase.spec, testCase.queryPlugin))
			if testCase.expectedErrorSubstring == "" {
				require.NoError(t, err)
				return
			}
			require.Error(t, err)
			assert.Contains(t, err.Error(), testCase.expectedErrorSubstring, "unexpected error message: %s", err.Error())
		})
	}
}

// TestPersesFixtureStorageRoundTrip exercises the typed → map[string]any →
// typed cycle that the create/get path performs against the kitchen-sink
// fixture. Catches plugin specs whose UnmarshalJSON expects a different shape
// than the default MarshalJSON emits.
func TestPersesFixtureStorageRoundTrip(t *testing.T) {
	raw, err := os.ReadFile("testdata/perses.json")
	require.NoError(t, err)

	var data DashboardSpec
	require.NoError(t, json.Unmarshal(raw, &data), "initial unmarshal")

	marshaled, err := json.Marshal(data)
	require.NoError(t, err, "marshal typed → JSON")

	var asMap map[string]any
	require.NoError(t, json.Unmarshal(marshaled, &asMap), "JSON → map (storage shape)")

	remarshaled, err := json.Marshal(asMap)
	require.NoError(t, err, "map → JSON (read-back shape)")

	var roundtripped DashboardSpec
	assert.NoError(t, json.Unmarshal(remarshaled, &roundtripped), "JSON → typed (the failure mode)")
}

// TestStorageRoundTrip simulates the future DB store/load cycle:
// marshal the normalized dashboard to JSON (what would be written to DB),
// then unmarshal it back (what would be read from DB), and verify defaults survive.
func TestStorageRoundTrip(t *testing.T) {
	input := []byte(`{
		"variables": [],
		"panels": {
			"p1": {
				"kind": "Panel",
				"spec": {
					"links": [],
					"plugin": {
						"kind": "signoz/TimeSeriesPanel",
						"spec": {}
					},
					"queries": [{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/PromQLQuery", "spec": {"name": "A", "query": "up"}}}}]
				}
			},
			"p2": {
				"kind": "Panel",
				"spec": {
					"links": [],
					"plugin": {
						"kind": "signoz/NumberPanel",
						"spec": {"thresholds": [{"value": 100, "color": "Red"}]}
					},
					"queries": [{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/PromQLQuery", "spec": {"name": "A", "query": "up"}}}}]
				}
			}
		},
		"links": [],
		"layouts": []
	}`)

	// Step 1: Unmarshal + validate + normalize (what the API handler does).
	d, err := unmarshalDashboard(input)
	require.NoError(t, err, "unmarshal and validate failed")

	// Step 1.5: Verify struct fields have correct defaults (extra validation before storing).
	tsSpec := d.Panels["p1"].Spec.Plugin.Spec.(*TimeSeriesPanelSpec)
	assert.Equal(t, "2", tsSpec.Formatting.DecimalPrecision.ValueOrDefault())
	assert.Equal(t, "spline", tsSpec.ChartAppearance.LineInterpolation.ValueOrDefault())
	assert.Equal(t, "solid", tsSpec.ChartAppearance.LineStyle.ValueOrDefault())
	assert.Equal(t, "none", tsSpec.ChartAppearance.FillMode.ValueOrDefault())
	assert.Equal(t, "global_time", tsSpec.Visualization.TimePreference.ValueOrDefault())
	assert.Equal(t, "bottom", tsSpec.Legend.Position.ValueOrDefault())
	numSpec := d.Panels["p2"].Spec.Plugin.Spec.(*NumberPanelSpec)
	assert.Equal(t, "above", numSpec.Thresholds[0].Operator.ValueOrDefault())
	assert.Equal(t, "text", numSpec.Thresholds[0].Format.ValueOrDefault())

	// Step 2: Marshal to JSON (simulates writing to DB).
	stored, err := json.Marshal(d)
	require.NoError(t, err, "marshal for storage failed")

	// Step 3: Unmarshal from JSON (simulates reading from DB).
	loaded, err := unmarshalDashboard(stored)
	require.NoError(t, err, "unmarshal from storage failed")

	// Step 3.5: Verify struct fields have correct defaults after loading (before returning in API).
	tsLoaded := loaded.Panels["p1"].Spec.Plugin.Spec.(*TimeSeriesPanelSpec)
	assert.Equal(t, "2", tsLoaded.Formatting.DecimalPrecision.ValueOrDefault(), "after load")
	assert.Equal(t, "spline", tsLoaded.ChartAppearance.LineInterpolation.ValueOrDefault(), "after load")
	assert.Equal(t, "solid", tsLoaded.ChartAppearance.LineStyle.ValueOrDefault(), "after load")
	assert.Equal(t, "none", tsLoaded.ChartAppearance.FillMode.ValueOrDefault(), "after load")
	assert.Equal(t, "global_time", tsLoaded.Visualization.TimePreference.ValueOrDefault(), "after load")
	assert.Equal(t, "bottom", tsLoaded.Legend.Position.ValueOrDefault(), "after load")
	numLoaded := loaded.Panels["p2"].Spec.Plugin.Spec.(*NumberPanelSpec)
	assert.Equal(t, "above", numLoaded.Thresholds[0].Operator.ValueOrDefault(), "after load")
	assert.Equal(t, "text", numLoaded.Thresholds[0].Format.ValueOrDefault(), "after load")

	// Step 4: Marshal again (simulates API response) and verify defaults.
	response, err := json.Marshal(loaded)
	require.NoError(t, err, "marshal for response failed")
	responseStr := string(response)

	for field, want := range map[string]string{
		"decimalPrecision":  `"2"`,
		"lineInterpolation": `"spline"`,
		"lineStyle":         `"solid"`,
		"fillMode":          `"none"`,
		"timePreference":    `"global_time"`,
		"position":          `"bottom"`,
		"format":            `"text"`,
	} {
		assert.Contains(t, responseStr, `"`+field+`":`+want, "expected %s:%s after storage round-trip", field, want)
	}

	assert.Contains(t, responseStr, `"operator":"above"`, "expected operator:above after storage round-trip")
}

// An AI builder query carries no signal of its own: the plugin kind implies
// gen_ai, which only reads traces, so decode pins the signal and marshal emits it.
func TestAIBuilderQueryStorageRoundTrip(t *testing.T) {
	input := []byte(`{
		"variables": [],
		"panels": {"p1": {"kind": "Panel", "spec": {
			"links": [],
			"plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
			"queries": [{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/AIBuilderQuery", "spec": {
				"name": "A", "aggregations": [{"expression": "count()"}]
			}}}}]
		}}},
		"links": [],
		"layouts": []
	}`)

	d, err := unmarshalDashboard(input)
	require.NoError(t, err)

	plugin := d.Panels["p1"].Spec.Queries[0].Spec.Plugin
	assert.Equal(t, QueryKindAIBuilder, plugin.Kind)

	aiSpec, ok := plugin.Spec.(*AIBuilderQuerySpec)
	require.True(t, ok, "expected *AIBuilderQuerySpec, got %T", plugin.Spec)
	assert.Equal(t, "A", aiSpec.Name)
	assert.Equal(t, telemetrytypes.SignalTraces, aiSpec.Signal)

	stored, err := json.Marshal(plugin)
	require.NoError(t, err)
	assert.Contains(t, string(stored), `"kind":"signoz/AIBuilderQuery"`)
	assert.Contains(t, string(stored), `"signal":"traces"`)

	var loaded QueryPlugin
	require.NoError(t, json.Unmarshal(stored, &loaded))
	assert.Equal(t, plugin, loaded)
}

func TestPostableDashboardV2GenerateNameFlag(t *testing.T) {
	const validSpec = `"spec": {"variables": [], "panels": {}, "layouts": [], "links": []}`

	tests := []struct {
		scenario     string
		body         string
		wantErr      bool
		wantErrMatch string
		wantName     string
		wantDisplay  string
	}{
		{
			scenario:    "flag true with display.name derives name on conversion",
			body:        `{"schemaVersion":"` + SchemaVersion + `","generateName":true,"spec":{"display":{"name":"My Dashboard!"},"variables":[],"panels":{},"layouts":[],"links":[]}}`,
			wantName:    "",
			wantDisplay: "My Dashboard!",
		},
		{
			scenario:     "flag true with non-empty name is rejected",
			body:         `{"schemaVersion":"` + SchemaVersion + `","name":"already-set","generateName":true,"spec":{"display":{"name":"My Dashboard"},"variables":[],"panels":{},"layouts":[],"links":[]}}`,
			wantErr:      true,
			wantErrMatch: "name must be empty when generateName is true",
		},
		{
			scenario:     "flag true with empty display.name is rejected",
			body:         `{"schemaVersion":"` + SchemaVersion + `","generateName":true,` + validSpec + `}`,
			wantErr:      true,
			wantErrMatch: "spec.display.name is required",
		},
		{
			scenario:    "flag false",
			body:        `{"schemaVersion":"` + SchemaVersion + `","name":"my-dashboard",` + validSpec + `}`,
			wantName:    "my-dashboard",
			wantDisplay: "my-dashboard",
		},
		{
			scenario:     "flag false with missing name is rejected",
			body:         `{"schemaVersion":"` + SchemaVersion + `",` + validSpec + `}`,
			wantErr:      true,
			wantErrMatch: "name is required",
		},
	}

	for _, tt := range tests {
		t.Run(tt.scenario, func(t *testing.T) {
			var p PostableDashboardV2
			err := json.Unmarshal([]byte(tt.body), &p)
			if tt.wantErr {
				require.Error(t, err, "expected validation error")
				assert.Contains(t, err.Error(), tt.wantErrMatch)
				return
			}
			require.NoError(t, err)
			assert.Equal(t, tt.wantName, p.Name)
			assert.Equal(t, tt.wantDisplay, p.Spec.Display.Name)
		})
	}
}

func TestGenerateDashboardName(t *testing.T) {
	tests := []struct {
		scenario   string
		input      string
		wantPrefix string // expected slug prefix before the "-<suffix>" tail (empty if prefix is dropped)
	}{
		{scenario: "simple words with spaces", input: "My Dashboard", wantPrefix: "my-dashboard"},
		{scenario: "punctuation collapses", input: "Hello, World!", wantPrefix: "hello-world"},
		{scenario: "leading and trailing whitespace", input: "  hello  ", wantPrefix: "hello"},
		{scenario: "leading and trailing hyphens", input: "---abc---", wantPrefix: "abc"},
		{scenario: "consecutive non-alphanumerics collapse", input: "a___b...c", wantPrefix: "a-b-c"},
		{scenario: "digits are preserved", input: "Region us-east-1", wantPrefix: "region-us-east-1"},
		{scenario: "no alphanumerics drops prefix and returns suffix only", input: "!!! ???", wantPrefix: ""},
	}

	for _, tt := range tests {
		t.Run(tt.scenario, func(t *testing.T) {
			got := generateDashboardName(tt.input)
			assert.NotEmpty(t, got)
			assert.LessOrEqual(t, len(got), 63)
			assert.Empty(t, validation.IsDNS1123Label(got), "result must be a valid DNS-1123 label")

			if tt.wantPrefix == "" {
				assert.Len(t, got, dashboardNameSuffixLen, "expected the bare random suffix")
				return
			}
			expectedPrefix := tt.wantPrefix + "-"
			assert.True(t, strings.HasPrefix(got, expectedPrefix), "expected prefix %q, got %q", expectedPrefix, got)
			assert.Len(t, got, len(expectedPrefix)+dashboardNameSuffixLen)
		})
	}

	t.Run("prefix is truncated to leave room for the suffix", func(t *testing.T) {
		input := strings.Repeat("a", 100)
		got := generateDashboardName(input)
		assert.LessOrEqual(t, len(got), 63)
		assert.Empty(t, validation.IsDNS1123Label(got))
		assert.Equal(t, len(got), 63, "expected the result to be padded to the max DNS-1123 length")
	})

	t.Run("suffix differs across calls", func(t *testing.T) {
		first := generateDashboardName("collision-test")
		second := generateDashboardName("collision-test")
		assert.NotEqual(t, first, second, "expected the random suffix to differ across calls")
	})
}

func TestSpanGaps(t *testing.T) {
	unmarshal := func(t *testing.T, val string) SpanGaps {
		t.Helper()
		var sg SpanGaps
		require.NoError(t, json.Unmarshal([]byte(val), &sg))
		return sg
	}

	t.Run("defaults", func(t *testing.T) {
		var sg SpanGaps
		assert.False(t, sg.FillOnlyBelow, "expected FillOnlyBelow default false")
		assert.Empty(t, sg.FillLessThan, "expected FillLessThan default empty")
	})

	t.Run("fillOnlyBelow true", func(t *testing.T) {
		sg := unmarshal(t, `{"fillOnlyBelow": true, "fillLessThan": "5m"}`)
		assert.True(t, sg.FillOnlyBelow)
	})

	t.Run("fillLessThan ignored when fillOnlyBelow is false", func(t *testing.T) {
		sg := unmarshal(t, `{"fillOnlyBelow": false, "fillLessThan": ""}`)
		assert.False(t, sg.FillOnlyBelow)
		assert.Empty(t, sg.FillLessThan)
	})

	t.Run("fillLessThan duration", func(t *testing.T) {
		sg := unmarshal(t, `{"fillOnlyBelow": true, "fillLessThan": "5m"}`)
		assert.True(t, sg.FillOnlyBelow)
		assert.Equal(t, "5m", sg.FillLessThan)
	})

	t.Run("fillLessThan compound duration", func(t *testing.T) {
		sg := unmarshal(t, `{"fillOnlyBelow": true, "fillLessThan": "1h30m"}`)
		assert.Equal(t, "1h30m", sg.FillLessThan)
	})

	t.Run("fillLessThan day duration", func(t *testing.T) {
		sg := unmarshal(t, `{"fillOnlyBelow": true, "fillLessThan": "1d"}`)
		assert.Equal(t, "1d", sg.FillLessThan)
	})

	t.Run("fillLessThan required when fillOnlyBelow is true", func(t *testing.T) {
		var sg SpanGaps
		require.Error(t, json.Unmarshal([]byte(`{"fillOnlyBelow": true}`), &sg))
	})

	t.Run("invalid fillLessThan rejected on unmarshal", func(t *testing.T) {
		var sg SpanGaps
		require.Error(t, json.Unmarshal([]byte(`{"fillOnlyBelow": true, "fillLessThan": "not-a-duration"}`), &sg))
	})

	t.Run("non-positive fillLessThan rejected on unmarshal", func(t *testing.T) {
		var sg SpanGaps
		require.Error(t, json.Unmarshal([]byte(`{"fillOnlyBelow": true, "fillLessThan": "0s"}`), &sg))
	})
}

func TestPanelTypeQueryTypeCompatibility(t *testing.T) {
	// A panel's query carries the request type implied by the panel kind: list panels
	// are raw (no aggregation), table-like panels are scalar, the rest time series.
	requestKind := func(panelKind string) string {
		switch panelKind {
		case "signoz/ListPanel":
			return "raw"
		case "signoz/TablePanel", "signoz/NumberPanel", "signoz/PieChartPanel", "signoz/HistogramPanel", "signoz/ScatterPlotPanel", "signoz/GeoMapPanel", "signoz/TopListPanel":
			return "scalar"
		default:
			return "time_series"
		}
	}
	mkQuery := func(panelKind, queryKind, querySpec string) []byte {
		return []byte(`{
			"variables": [],
			"panels": {"p1": {"kind": "Panel", "spec": {
				"links": [],
				"plugin": {"kind": "` + panelKind + `", "spec": {}},
				"queries": [{"kind": "` + requestKind(panelKind) + `", "spec": {"plugin": {"kind": "` + queryKind + `", "spec": ` + querySpec + `}}}]
			}}},
			"links": [],
			"layouts": []
		}`)
	}
	mkComposite := func(panelKind, subType, subSpec string) []byte {
		return []byte(`{
			"variables": [],
			"panels": {"p1": {"kind": "Panel", "spec": {
				"links": [],
				"plugin": {"kind": "` + panelKind + `", "spec": {}},
				"queries": [{"kind": "` + requestKind(panelKind) + `", "spec": {"plugin": {"kind": "signoz/CompositeQuery", "spec": {
					"queries": [{"type": "` + subType + `", "spec": ` + subSpec + `}]
				}}}}]
			}}},
			"links": [],
			"layouts": []
		}`)
	}

	cases := []struct {
		name    string
		data    []byte
		wantErr bool
	}{
		// Top-level: allowed
		{"TimeSeries+PromQL", mkQuery("signoz/TimeSeriesPanel", "signoz/PromQLQuery", `{"name":"A","query":"up"}`), false},
		{"Table+ClickHouse", mkQuery("signoz/TablePanel", "signoz/ClickHouseSQL", `{"name":"A","query":"SELECT 1"}`), false},
		{"List+Builder", mkQuery("signoz/ListPanel", "signoz/BuilderQuery", `{"name":"A","signal":"logs"}`), false},
		{"TimeSeries+AIBuilder", mkQuery("signoz/TimeSeriesPanel", "signoz/AIBuilderQuery", `{"name":"A","aggregations":[{"expression":"count()"}]}`), false},
		{"List+AIBuilder", mkQuery("signoz/ListPanel", "signoz/AIBuilderQuery", `{"name":"A"}`), false},
		{"ScatterPlot+ClickHouse", mkQuery("signoz/ScatterPlotPanel", "signoz/ClickHouseSQL", `{"name":"A","query":"SELECT 1"}`), false},
		// Top-level: rejected
		{"Table+PromQL", mkQuery("signoz/TablePanel", "signoz/PromQLQuery", `{"name":"A","query":"up"}`), true},
		{"ScatterPlot+PromQL", mkQuery("signoz/ScatterPlotPanel", "signoz/PromQLQuery", `{"name":"A","query":"up"}`), true},
		{"ScatterPlot+TraceOperator", mkQuery("signoz/ScatterPlotPanel", "signoz/TraceOperator", `{"name":"T1","expression":"A => B"}`), true},
		{"List+ClickHouse", mkQuery("signoz/ListPanel", "signoz/ClickHouseSQL", `{"name":"A","query":"SELECT 1"}`), true},
		{"List+PromQL", mkQuery("signoz/ListPanel", "signoz/PromQLQuery", `{"name":"A","query":"up"}`), true},
		{"List+Composite", mkQuery("signoz/ListPanel", "signoz/CompositeQuery", `{"queries":[]}`), true},
		{"List+Formula", mkQuery("signoz/ListPanel", "signoz/Formula", `{"name":"F1","expression":"A+B"}`), true},
		// Composite sub-queries
		{"Table+Composite(promql)", mkComposite("signoz/TablePanel", "promql", `{"name":"A","query":"up"}`), true},
		{"ScatterPlot+Composite(promql)", mkComposite("signoz/ScatterPlotPanel", "promql", `{"name":"A","query":"up"}`), true},
		{"Table+Composite(clickhouse)", mkComposite("signoz/TablePanel", "clickhouse_sql", `{"name":"A","query":"SELECT 1"}`), false},
		{"Table+Composite(builder_ai)", mkComposite("signoz/TablePanel", "builder_ai_query", `{"name":"A","aggregations":[{"expression":"count()"}]}`), false},
		{"GeoMap+ClickHouse", mkQuery("signoz/GeoMapPanel", "signoz/ClickHouseSQL", `{"name":"A","query":"SELECT 1"}`), false},
		{"GeoMap+PromQL", mkQuery("signoz/GeoMapPanel", "signoz/PromQLQuery", `{"name":"A","query":"up"}`), true},
		{"GeoMap+Formula", mkQuery("signoz/GeoMapPanel", "signoz/Formula", `{"name":"F1","expression":"A+B"}`), false},
		{"GeoMap+TraceOperator", mkQuery("signoz/GeoMapPanel", "signoz/TraceOperator", `{"name":"T1","expression":"A => B"}`), true},
		{"GeoMap+Composite(trace_operator)", mkComposite("signoz/GeoMapPanel", "builder_trace_operator", `{"name":"T1","expression":"A => B"}`), true},
		{"GeoMap+Composite(formula)", mkComposite("signoz/GeoMapPanel", "builder_formula", `{"name":"F1","expression":"A+B"}`), false},
		{"GeoMap+Composite(promql)", mkComposite("signoz/GeoMapPanel", "promql", `{"name":"A","query":"up"}`), true},
		{"TopList+ClickHouse", mkQuery("signoz/TopListPanel", "signoz/ClickHouseSQL", `{"name":"A","query":"SELECT 1"}`), false},
		{"TopList+PromQL", mkQuery("signoz/TopListPanel", "signoz/PromQLQuery", `{"name":"A","query":"up"}`), true},
		{"TopList+Formula", mkQuery("signoz/TopListPanel", "signoz/Formula", `{"name":"F1","expression":"A+B"}`), false},
		{"TopList+TraceOperator", mkQuery("signoz/TopListPanel", "signoz/TraceOperator", `{"name":"T1","expression":"A => B"}`), false},
		{"TopList+Composite(clickhouse)", mkComposite("signoz/TopListPanel", "clickhouse_sql", `{"name":"A","query":"SELECT 1"}`), false},
		{"TopList+Composite(formula)", mkComposite("signoz/TopListPanel", "builder_formula", `{"name":"F1","expression":"A+B"}`), false},
		{"TopList+Composite(promql)", mkComposite("signoz/TopListPanel", "promql", `{"name":"A","query":"up"}`), true},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := unmarshalDashboard(tc.data)
			if tc.wantErr {
				assert.Error(t, err)
			} else {
				assert.NoError(t, err)
			}
		})
	}
}

// TestCommaSeparatedAggregationRejectedOnWrite asserts the write path (unmarshalDashboard
// runs DashboardSpec.Validate) rejects an aggregation that packs several comma-separated
// calls into one expression, while accepting a single call and a properly pre-split list.
func TestCommaSeparatedAggregationRejectedOnWrite(t *testing.T) {
	buildDashboardWithLogsAggregation := func(aggregationsJSON string) []byte {
		return []byte(`{
		"variables": [],
		"panels": {"p1": {"kind": "Panel", "spec": {
			"links": [],
			"plugin": {"kind": "signoz/TimeSeriesPanel", "spec": {}},
			"queries": [{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/BuilderQuery", "spec": {
				"name": "A", "signal": "logs", "aggregations": ` + aggregationsJSON + `
			}}}}]
		}}},
		"links": [],
		"layouts": []
	}`)
	}

	t.Run("comma-separated expression is rejected", func(t *testing.T) {
		_, err := unmarshalDashboard(buildDashboardWithLogsAggregation(`[{"expression": "count(), sum(bytes)"}]`))
		require.Error(t, err)
		require.Contains(t, err.Error(), "single function call")
		assert.True(t, errors.Ast(err, errors.TypeInvalidInput))
	})

	t.Run("single-call expression is accepted", func(t *testing.T) {
		_, err := unmarshalDashboard(buildDashboardWithLogsAggregation(`[{"expression": "count()"}]`))
		require.NoError(t, err)
	})

	t.Run("pre-split aggregations are accepted", func(t *testing.T) {
		_, err := unmarshalDashboard(buildDashboardWithLogsAggregation(`[{"expression": "count()"}, {"expression": "sum(bytes)"}]`))
		require.NoError(t, err)
	})

	t.Run("comma inside function args is not mistaken for multiple calls", func(t *testing.T) {
		_, err := unmarshalDashboard(buildDashboardWithLogsAggregation(`[{"expression": "countIf(day > 10, status)"}]`))
		require.NoError(t, err)
	})
}

func TestValidateGridGeometry(t *testing.T) {
	tests := []struct {
		scenario         string
		items            []dashboard.GridItem
		expectErrContain string
	}{
		{
			scenario:         "valid side-by-side items",
			items:            []dashboard.GridItem{{X: 0, Y: 0, Width: 6, Height: 6}, {X: 6, Y: 0, Width: 6, Height: 6}},
			expectErrContain: "",
		},
		{
			scenario:         "valid full-width item",
			items:            []dashboard.GridItem{{X: 0, Y: 0, Width: 12, Height: 6}},
			expectErrContain: "",
		},
		{
			scenario:         "stacked items do not overlap",
			items:            []dashboard.GridItem{{X: 0, Y: 0, Width: 6, Height: 6}, {X: 0, Y: 6, Width: 6, Height: 6}},
			expectErrContain: "",
		},
		{
			scenario:         "zero width",
			items:            []dashboard.GridItem{{X: 0, Y: 0, Width: 0, Height: 6}},
			expectErrContain: "width must be at least 1",
		},
		{
			scenario:         "zero height",
			items:            []dashboard.GridItem{{X: 0, Y: 0, Width: 6, Height: 0}},
			expectErrContain: "height must be at least 1",
		},
		{
			scenario:         "negative x",
			items:            []dashboard.GridItem{{X: -1, Y: 0, Width: 6, Height: 6}},
			expectErrContain: "x must not be negative",
		},
		{
			scenario:         "negative y",
			items:            []dashboard.GridItem{{X: 0, Y: -1, Width: 6, Height: 6}},
			expectErrContain: "y must not be negative",
		},
		{
			scenario:         "width wider than grid",
			items:            []dashboard.GridItem{{X: 0, Y: 0, Width: 13, Height: 6}},
			expectErrContain: "width (13) exceeds grid width 12",
		},
		{
			scenario:         "x at grid width",
			items:            []dashboard.GridItem{{X: 12, Y: 0, Width: 1, Height: 6}},
			expectErrContain: "x (12) must be less than grid width 12",
		},
		{
			scenario:         "x plus width overflows grid",
			items:            []dashboard.GridItem{{X: 8, Y: 0, Width: 6, Height: 6}},
			expectErrContain: "x (8) + width (6) exceeds grid width 12",
		},
		{
			scenario:         "overlapping items",
			items:            []dashboard.GridItem{{X: 0, Y: 0, Width: 6, Height: 6}, {X: 3, Y: 3, Width: 6, Height: 6}},
			expectErrContain: "items[0] and items[1] overlap",
		},
	}
	for _, test := range tests {
		t.Run(test.scenario, func(t *testing.T) {
			err := validateGridLayoutGeometry(&dashboard.GridLayoutSpec{Items: test.items}, 0)
			if test.expectErrContain == "" {
				assert.NoError(t, err)
				return
			}
			require.Error(t, err)
			assert.Contains(t, err.Error(), test.expectErrContain)
		})
	}
}

func TestValidateGridItemLimit(t *testing.T) {
	err := validateGridLayoutGeometry(&dashboard.GridLayoutSpec{Items: make([]dashboard.GridItem, maxItemsPerGridLayout+1)}, 0)
	require.Error(t, err)
	assert.Contains(t, err.Error(), "maximum is")
}

// Both panel refs are valid, so this errors only if geometry validation runs on
// the unmarshal path — it does, via DashboardSpec.Validate -> validateLayouts.
func TestInvalidateLayoutOverlapViaUnmarshal(t *testing.T) {
	data := []byte(`{
		"variables": [],
		"panels": {
			"p1": {"kind": "Panel", "spec": {"links": [],"plugin": {"kind": "signoz/TablePanel", "spec": {}}, "queries": [{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/BuilderQuery", "spec": {"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}]}}}}]}},
			"p2": {"kind": "Panel", "spec": {"links": [],"plugin": {"kind": "signoz/TablePanel", "spec": {}}, "queries": [{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/BuilderQuery", "spec": {"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}]}}}}]}}
		},
		"links": [],
		"layouts": [{"kind": "Grid", "spec": {"items": [
			{"x": 0, "y": 0, "width": 6, "height": 6, "content": {"$ref": "#/spec/panels/p1"}},
			{"x": 3, "y": 3, "width": 6, "height": 6, "content": {"$ref": "#/spec/panels/p2"}}
		]}}]
	}`)
	_, err := unmarshalDashboard(data)
	require.Error(t, err)
	assert.Contains(t, err.Error(), "overlap")
}

// The frontend keys each grid item by its panel id, so the same panel placed by
// two grid items crashes the section; the backend rejects it dashboard-wide. The
// two items are side by side so they clear the overlap check first.
func TestInvalidateDuplicatePanelReference(t *testing.T) {
	data := []byte(`{
		"variables": [],
		"panels": {
			"p1": {"kind": "Panel", "spec": {"links": [],"plugin": {"kind": "signoz/TablePanel", "spec": {}}, "queries": [{"kind": "time_series", "spec": {"plugin": {"kind": "signoz/BuilderQuery", "spec": {"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}]}}}}]}}
		},
		"links": [],
		"layouts": [{"kind": "Grid", "spec": {"items": [
			{"x": 0, "y": 0, "width": 6, "height": 6, "content": {"$ref": "#/spec/panels/p1"}},
			{"x": 6, "y": 0, "width": 6, "height": 6, "content": {"$ref": "#/spec/panels/p1"}}
		]}}]
	}`)
	_, err := unmarshalDashboard(data)
	require.Error(t, err)
	assert.Contains(t, err.Error(), "already placed")
	// Both offending grid items are named.
	assert.Contains(t, err.Error(), "spec.layouts[0].spec.items[0].content")
	assert.Contains(t, err.Error(), "spec.layouts[0].spec.items[1].content")
}

// Every display name — dashboard, panel, variable — is bounded at MaxDisplayNameLen,
// while the grid layout title has its own, larger bound (MaxLayoutTitleLen). The name
// is one over the relevant limit in each case, and the message reads "<json path>:
// <field> name must be at most ...", pairing the locatable path (like the other spec
// errors) with a human field label.
func TestInvalidateDisplayNameTooLong(t *testing.T) {
	testCases := []struct {
		scenario         string
		limit            int
		dashboardJSONFmt string
		expectedPath     string
		expectedLabel    string
	}{
		{
			scenario: "dashboard display name",
			limit:    MaxDisplayNameLen,
			dashboardJSONFmt: `{
		"variables": [],
		"panels": {},"display": {"name": "%s"}, "links": [], "layouts": []}`,
			expectedLabel: "dashboard",
			expectedPath:  "spec.display.name",
		},
		{
			scenario:         "panel display name",
			limit:            MaxDisplayNameLen,
			dashboardJSONFmt: `{"variables": [], "panels": {"p1": {"kind": "Panel", "spec": {"links": [], "display": {"name": "%s"}, "plugin": {"kind": "signoz/TablePanel", "spec": {}}, "queries": []}}}, "links": [], "layouts": []}`,
			expectedLabel:    "panel",
			expectedPath:     "spec.panels.p1.spec.display.name",
		},
		{
			scenario:         "list variable display name",
			limit:            MaxDisplayNameLen,
			dashboardJSONFmt: `{"panels": {}, "variables": [{"kind": "ListVariable", "spec": {"name": "svc", "display": {"name": "%s"}, "plugin": {"kind": "signoz/DynamicVariable", "spec": {"name": "service.name", "signal": "metrics"}}}}], "links": [], "layouts": []}`,
			expectedLabel:    "variable",
			expectedPath:     "spec.variables[0].spec.display.name",
		},
		{
			scenario:         "text variable display name",
			limit:            MaxDisplayNameLen,
			dashboardJSONFmt: `{"panels": {}, "variables": [{"kind": "TextVariable", "spec": {"name": "mytext", "value": "v", "display": {"name": "%s"}}}], "links": [], "layouts": []}`,
			expectedLabel:    "variable",
			expectedPath:     "spec.variables[0].spec.display.name",
		},
		{
			scenario: "layout title",
			limit:    MaxLayoutTitleLen,
			dashboardJSONFmt: `{
		"variables": [],
		"panels": {},"links": [], "layouts": [{"kind": "Grid", "spec": {"display": {"title": "%s"}, "items": []}}]}`,
			expectedLabel: "layout",
			expectedPath:  "spec.layouts[0].spec.display.title",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.scenario, func(t *testing.T) {
			tooLong := strings.Repeat("x", testCase.limit+1)
			lengthMsg := fmt.Sprintf("must be at most %d characters, got %d", testCase.limit, testCase.limit+1)
			_, err := unmarshalDashboard(fmt.Appendf(nil, testCase.dashboardJSONFmt, tooLong))
			require.Error(t, err)
			// Message is "<path>: <label> name must be at most N characters, got M".
			want := testCase.expectedPath + ": " + testCase.expectedLabel + " name " + lengthMsg
			assert.Equal(t, want, errors.AsJSON(err).Message)
		})
	}
}

// A display name at exactly the limit is accepted.
func TestValidateDisplayNameAtMaxLength(t *testing.T) {
	atLimit := strings.Repeat("x", MaxDisplayNameLen)
	_, err := unmarshalDashboard([]byte(`{
		"variables": [],
		"panels": {},"display": {"name": "` + atLimit + `"}, "links": [], "layouts": []}`))
	assert.NoError(t, err)
}

func TestEnsureSingleExpressionAggregation(t *testing.T) {
	testCases := []struct {
		description    string
		expression     string
		expectRejected bool
	}{
		{description: "single call is accepted", expression: "count()", expectRejected: false},
		{description: "comma-separated calls are rejected", expression: "count(), sum(bytes)", expectRejected: true},
		{description: "comma inside function args is a single call", expression: "countIf(day > 10, status)", expectRejected: false},
		{description: "nested function call is a single aggregation", expression: "sum(toFloat64(x))", expectRejected: false},
		{description: "parenthesis inside a string literal is not a call", expression: "countIf(body LIKE '%(done)%')", expectRejected: false},
		{description: "closing paren inside a string literal followed by word-paren is not a second call", expression: "countIf(body = 'a)b(c)')", expectRejected: false},
		{description: "unparseable expression is rejected", expression: "count(", expectRejected: true},
	}

	for _, testCase := range testCases {
		t.Run(testCase.description, func(t *testing.T) {
			err := ensureSingleExpressionAggregation(testCase.expression)
			if testCase.expectRejected {
				require.Error(t, err)
			} else {
				require.NoError(t, err)
			}
		})
	}
}

// Guards the constant: a prefixed name must stay a valid DNS-1123 label.
func TestSystemDashboardNamePrefix(t *testing.T) {
	require.NoError(t, validateDashboardName(SystemDashboardNamePrefix+"ai-o11y-overview"))
}

func TestNewDashboardV2RejectsReservedName(t *testing.T) {
	testCases := []struct {
		description string
		name        string
		source      Source
		errContains string
	}{
		{description: "reserved name for a system dashboard", name: SystemDashboardNamePrefix + "overview", source: SourceSystem},
		{description: "reserved name for a user dashboard", name: SystemDashboardNamePrefix + "overview", source: SourceUser, errContains: "reserved for system dashboards"},
		{description: "reserved name for an integration dashboard", name: SystemDashboardNamePrefix + "overview", source: SourceIntegration, errContains: "reserved for system dashboards"},
		{description: "unprefixed name for a system dashboard", name: "overview", source: SourceSystem, errContains: "must start with"},
		{description: "ordinary name for a user dashboard", name: "overview", source: SourceUser},
		{description: "fewer hyphens than the prefix for a user dashboard", name: "signoz--overview", source: SourceUser},
	}

	for _, testCase := range testCases {
		t.Run(testCase.description, func(t *testing.T) {
			postable := PostableDashboardV2{Name: testCase.name}
			_, err := postable.NewDashboardV2(valuer.GenerateUUID(), "user@signoz.io", testCase.source)
			if testCase.errContains != "" {
				require.Error(t, err)
				assert.Contains(t, err.Error(), testCase.errContains)
				return
			}
			require.NoError(t, err)
		})
	}
}

func wrapTimeSeriesPanelSpec(kind, panelSpec string) []byte {
	return wrapQueriedPanelSpec(kind, panelSpec, `{"kind": "signoz/PromQLQuery", "spec": {"name": "A", "query": "up"}}`)
}

// severalQueries yields A, B, C.count(), C.p99(duration_nano) and F1; B is disabled.
const severalQueries = `{"kind": "signoz/CompositeQuery", "spec": {"queries": [
	{"type": "builder_query", "spec": {"name": "A", "signal": "logs", "aggregations": [{"expression": "count()"}]}},
	{"type": "builder_query", "spec": {"name": "B", "signal": "logs", "disabled": true, "aggregations": [{"expression": "count()"}]}},
	{"type": "builder_query", "spec": {"name": "C", "signal": "traces", "aggregations": [{"expression": "count()"}, {"expression": "p99(duration_nano)"}]}},
	{"type": "builder_formula", "spec": {"name": "F1", "expression": "A / B"}}
]}}`

func wrapQueriedPanelSpec(kind, panelSpec, queryPlugin string) []byte {
	return []byte(`{
		"variables": [],
		"panels": {
			"p1": {
				"kind": "Panel",
				"spec": {
					"links": [],
					"plugin": {"kind": "` + kind + `", "spec": ` + panelSpec + `},
					"queries": [{"kind": "time_series", "spec": {"plugin": ` + queryPlugin + `}}]
				}
			}
		},
		"links": [],
		"layouts": []
	}`)
}

func TestMultipleYAxesPanelSpec(t *testing.T) {
	d, err := unmarshalDashboard(wrapQueriedPanelSpec("signoz/TimeSeriesPanel", `{
		"formatting": {"unit": "reqps"},
		"axes": {
			"softMin": 0,
			"side": "left",
			"secondary": [
				{"id": "lat", "label": "Latency", "unit": "ms", "side": "right", "softMin": 0, "softMax": 1000, "decimalPrecision": "1", "stack": "normal", "series": ["B", "C.p99(duration_nano)"]},
				{"id": "pct", "unit": "percent", "isLogScale": true, "series": ["F1"]}
			]
		},
		"thresholds": [
			{"value": 1000, "color": "#25E192", "label": "Capacity"},
			{"value": 500, "color": "#F1575F", "label": "p99 SLO", "axisId": "lat"},
			{"value": 0.8, "unit": "s", "color": "#F1575F", "axisId": "lat"}
		]
	}`, severalQueries))
	require.NoError(t, err)

	require.Contains(t, d.Panels, "p1")
	require.IsType(t, &TimeSeriesPanelSpec{}, d.Panels["p1"].Spec.Plugin.Spec)
	spec := d.Panels["p1"].Spec.Plugin.Spec.(*TimeSeriesPanelSpec)
	require.Len(t, spec.Axes.Secondary, 2)
	softMin, softMax := float64(0), float64(1000)
	oneDecimal := PrecisionOption1
	assert.Equal(t, Axes{
		SoftMin: &softMin,
		Side:    AxisSideLeft,
		Secondary: []SecondaryAxis{
			{ID: "lat", Label: "Latency", Unit: "ms", Side: SecondaryAxisSideRight, SoftMin: &softMin, SoftMax: &softMax, DecimalPrecision: &oneDecimal, Stack: StackModeNormal, Series: []string{"B", "C.p99(duration_nano)"}},
			{ID: "pct", Unit: "percent", IsLogScale: true, Series: []string{"F1"}},
		},
	}, spec.Axes)
	assert.Equal(t, "right", spec.Axes.Secondary[1].Side.ValueOrDefault(), "expected secondary axis side default right")
	assert.Equal(t, []AxisThreshold{
		{ThresholdWithLabel: ThresholdWithLabel{Value: 1000, Color: "#25E192", Label: "Capacity"}},
		{ThresholdWithLabel: ThresholdWithLabel{Value: 500, Color: "#F1575F", Label: "p99 SLO"}, AxisID: "lat"},
		{ThresholdWithLabel: ThresholdWithLabel{Value: 0.8, Unit: "s", Color: "#F1575F"}, AxisID: "lat"},
	}, spec.Thresholds)

	// Enum zero values marshal as their defaults, so the round trip is compared as JSON.
	stored, err := json.Marshal(d)
	require.NoError(t, err)
	reread, err := unmarshalDashboard(stored)
	require.NoError(t, err)
	restored, err := json.Marshal(reread)
	require.NoError(t, err)
	assert.JSONEq(t, string(stored), string(restored))
}

// Without side or secondary the axes read as one left axis; a threshold without axis sits on it.
func TestMultipleYAxesDefaults(t *testing.T) {
	testCases := []struct {
		name string
		kind string
	}{
		{name: "TimeSeriesPanel_FillsDefaults", kind: "signoz/TimeSeriesPanel"},
		{name: "AreaChartPanel_FillsDefaults", kind: "signoz/AreaChartPanel"},
		{name: "BarChartPanel_FillsDefaults", kind: "signoz/BarChartPanel"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			d, err := unmarshalDashboard(wrapTimeSeriesPanelSpec(testCase.kind, `{"axes": {"softMin": 0, "isLogScale": true}, "thresholds": [{"value": 1, "color": "red"}]}`))
			require.NoError(t, err)

			require.Contains(t, d.Panels, "p1")
			stored, err := json.Marshal(d.Panels["p1"].Spec.Plugin.Spec)
			require.NoError(t, err)
			assert.Contains(t, string(stored), `"side":"left"`)
			assert.Contains(t, string(stored), `"secondary":[]`)
			assert.Contains(t, string(stored), `"axisId":""`)
		})
	}
}

func TestInvalidateMultipleYAxesValues(t *testing.T) {
	testCases := []struct {
		name                   string
		panelKind              string
		panelSpec              string
		expectedErrorSubstring string
	}{
		{
			name:                   "SecondaryID_Missing",
			panelKind:              "signoz/TimeSeriesPanel",
			panelSpec:              `{"axes": {"secondary": [{"unit": "ms"}]}}`,
			expectedErrorSubstring: "Field validation for 'ID' failed on the 'required' tag",
		},
		{
			name:                   "SecondaryID_Duplicate",
			panelKind:              "signoz/AreaChartPanel",
			panelSpec:              `{"axes": {"secondary": [{"id": "a", "series": ["A"]}, {"id": "a"}]}}`,
			expectedErrorSubstring: `axes.secondary[1].id "a" is already used by another axis`,
		},
		{
			name:                   "SeriesKey_OnTwoAxes",
			panelKind:              "signoz/BarChartPanel",
			panelSpec:              `{"axes": {"secondary": [{"id": "a", "series": ["B"]}, {"id": "b", "series": ["C", "B"]}]}}`,
			expectedErrorSubstring: `axes.secondary[1].series: "B" is already on axis "a"`,
		},
		{
			name:                   "Series_Missing",
			panelKind:              "signoz/TimeSeriesPanel",
			panelSpec:              `{"axes": {"secondary": [{"id": "a", "series": ["A"]}, {"id": "b"}]}}`,
			expectedErrorSubstring: "axes.secondary[1].series: must have at least one series",
		},
		{
			name:                   "Series_Empty",
			panelKind:              "signoz/BarChartPanel",
			panelSpec:              `{"axes": {"secondary": [{"id": "a", "series": []}]}}`,
			expectedErrorSubstring: "axes.secondary[0].series: must have at least one series",
		},
		{
			name:                   "ThresholdAxis_Unknown",
			panelKind:              "signoz/TimeSeriesPanel",
			panelSpec:              `{"axes": {"secondary": [{"id": "a", "series": ["A"]}]}, "thresholds": [{"value": 1, "color": "red", "axisId": "b"}]}`,
			expectedErrorSubstring: `thresholds[0].axisId "b" matches no axes.secondary id`,
		},
		{
			name:                   "SecondaryStack_PercentOnBar",
			panelKind:              "signoz/BarChartPanel",
			panelSpec:              `{"axes": {"secondary": [{"id": "a", "stack": "percent"}]}}`,
			expectedErrorSubstring: "axes.secondary[0].stack: percent is not available on a bar chart",
		},
		{
			name:                   "AxisSide_Unknown",
			panelKind:              "signoz/TimeSeriesPanel",
			panelSpec:              `{"axes": {"side": "top"}}`,
			expectedErrorSubstring: "invalid axis side \"top\": must be `left` or `right`",
		},
		{
			name:                   "AxisSide_ExplicitEmpty",
			panelKind:              "signoz/TimeSeriesPanel",
			panelSpec:              `{"axes": {"side": ""}}`,
			expectedErrorSubstring: "invalid axis side \"\": must be `left` or `right`",
		},
		{
			name:                   "SecondaryAxisSide_Unknown",
			panelKind:              "signoz/AreaChartPanel",
			panelSpec:              `{"axes": {"secondary": [{"id": "a", "side": "top"}]}}`,
			expectedErrorSubstring: "invalid secondary axis side \"top\": must be `right` or `left`",
		},
		{
			name:                   "SecondaryAppearance_UnknownField",
			panelKind:              "signoz/TimeSeriesPanel",
			panelSpec:              `{"axes": {"secondary": [{"id": "a", "chartAppearance": {"lineStyle": "dashed"}}]}}`,
			expectedErrorSubstring: "unknown field",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			_, err := unmarshalDashboard(wrapTimeSeriesPanelSpec(testCase.panelKind, testCase.panelSpec))
			require.Error(t, err)
			assert.Contains(t, err.Error(), testCase.expectedErrorSubstring, "unexpected error message: %s", err.Error())
		})
	}
}

// An appearance field the overrides lack could be set for the panel but not for one query.
func TestQueryAppearanceOverridesEveryPanelField(t *testing.T) {
	testCases := []struct {
		name     string
		panel    reflect.Type
		override reflect.Type
	}{
		{name: "TimeSeries", panel: reflect.TypeFor[TimeSeriesChartAppearance](), override: reflect.TypeFor[TimeSeriesQueryAppearance]()},
		{name: "Area", panel: reflect.TypeFor[AreaChartAppearance](), override: reflect.TypeFor[AreaQueryAppearance]()},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			expected := map[string]reflect.Type{}
			for i := range testCase.panel.NumField() {
				field := testCase.panel.Field(i)
				if field.Name == "Queries" {
					continue
				}
				fieldType := field.Type
				if fieldType.Kind() != reflect.Pointer {
					fieldType = reflect.PointerTo(fieldType)
				}
				expected[field.Tag.Get("json")+",omitempty"] = fieldType
			}

			actual := map[string]reflect.Type{}
			for i := range testCase.override.NumField() {
				field := testCase.override.Field(i)
				actual[field.Tag.Get("json")] = field.Type
			}

			assert.Equal(t, expected, actual)
		})
	}
}

func TestQueryAppearanceRoundTrip(t *testing.T) {
	testCases := []struct {
		name       string
		kind       string
		appearance string
		expected   string
	}{
		{
			name:       "TimeSeries_KeepsOnlySetFields",
			kind:       "signoz/TimeSeriesPanel",
			appearance: `{"queries": {"A": {"lineStyle": "solid"}, "C.p99(duration_nano)": {"showPoints": false, "fillMode": "none"}}}`,
			expected:   `"queries":{"A":{"lineStyle":"solid"},"C.p99(duration_nano)":{"showPoints":false,"fillMode":"none"}}`,
		},
		{
			name:       "Area_KeepsZeroOpacity",
			kind:       "signoz/AreaChartPanel",
			appearance: `{"queries": {"F1": {"fillOpacity": 0, "spanGaps": {"fillOnlyBelow": true, "fillLessThan": "5m"}}}}`,
			expected:   `"queries":{"F1":{"fillOpacity":0,"spanGaps":{"fillOnlyBelow":true,"fillLessThan":"5m"}}}`,
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			d, err := unmarshalDashboard(wrapQueriedPanelSpec(testCase.kind, `{"chartAppearance": `+testCase.appearance+`}`, severalQueries))
			require.NoError(t, err)

			require.Contains(t, d.Panels, "p1")
			stored, err := json.Marshal(d.Panels["p1"].Spec.Plugin.Spec)
			require.NoError(t, err)
			assert.Contains(t, string(stored), testCase.expected)
		})
	}
}

func TestQueryAppearanceOmittedWhenUnset(t *testing.T) {
	testCases := []struct {
		name string
		kind string
	}{
		{name: "TimeSeriesPanel", kind: "signoz/TimeSeriesPanel"},
		{name: "AreaChartPanel", kind: "signoz/AreaChartPanel"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			d, err := unmarshalDashboard(wrapTimeSeriesPanelSpec(testCase.kind, `{"chartAppearance": {"showPoints": true}}`))
			require.NoError(t, err)

			require.Contains(t, d.Panels, "p1")
			stored, err := json.Marshal(d.Panels["p1"].Spec.Plugin.Spec)
			require.NoError(t, err)
			assert.NotContains(t, string(stored), `"queries"`)
		})
	}
}

func TestInvalidateQueryAppearance(t *testing.T) {
	testCases := []struct {
		name                   string
		kind                   string
		override               string
		expectedErrorSubstring string
	}{
		{name: "LineStyle_ExplicitEmpty", kind: "signoz/TimeSeriesPanel", override: `{"lineStyle": ""}`, expectedErrorSubstring: "invalid line style \"\": must be `solid` or `dashed`"},
		{name: "FillOpacity_NotOnTimeSeries", kind: "signoz/TimeSeriesPanel", override: `{"fillOpacity": 0.4}`, expectedErrorSubstring: "unknown field"},
		{name: "FillOpacity_OutOfRange", kind: "signoz/AreaChartPanel", override: `{"fillOpacity": 2}`, expectedErrorSubstring: "invalid fillOpacity 2: must be between 0 and 1"},
		{name: "FillMode_NoneOnArea", kind: "signoz/AreaChartPanel", override: `{"fillMode": "none"}`, expectedErrorSubstring: "invalid fill mode"},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			_, err := unmarshalDashboard(wrapTimeSeriesPanelSpec(testCase.kind, `{"chartAppearance": {"queries": {"A": `+testCase.override+`}}}`))
			require.Error(t, err)
			assert.Contains(t, err.Error(), testCase.expectedErrorSubstring, "unexpected error message: %s", err.Error())
		})
	}
}

const clickHouseQuery = `{"kind": "signoz/ClickHouseSQL", "spec": {"name": "A", "query": "SELECT 1"}}`

func TestValidateSeriesKeysAgainstQuery(t *testing.T) {
	testCases := []struct {
		name        string
		kind        string
		panelSpec   string
		queryPlugin string
	}{
		{name: "Axis_DisabledQuery", kind: "signoz/BarChartPanel", panelSpec: `{"axes": {"secondary": [{"id": "a", "series": ["B"]}]}}`, queryPlugin: severalQueries},
		{name: "Axis_AggregationAndFormula", kind: "signoz/AreaChartPanel", panelSpec: `{"axes": {"secondary": [{"id": "a", "series": ["C.count()", "F1"]}]}}`, queryPlugin: severalQueries},
		{name: "Axis_PromQL", kind: "signoz/TimeSeriesPanel", panelSpec: `{"axes": {"secondary": [{"id": "a", "series": ["A"]}]}}`, queryPlugin: `{"kind": "signoz/PromQLQuery", "spec": {"name": "A", "query": "up"}}`},
		{name: "Axis_ClickHouseColumnIsUnknowable", kind: "signoz/TimeSeriesPanel", panelSpec: `{"axes": {"secondary": [{"id": "a", "series": ["p99"]}]}}`, queryPlugin: clickHouseQuery},
		{name: "Appearance_DisabledQuery", kind: "signoz/TimeSeriesPanel", panelSpec: `{"chartAppearance": {"queries": {"B": {}}}}`, queryPlugin: severalQueries},
		{name: "Appearance_QueryNameCoversItsAggregations", kind: "signoz/AreaChartPanel", panelSpec: `{"chartAppearance": {"queries": {"C": {}, "C.count()": {}}}}`, queryPlugin: severalQueries},
		{name: "Appearance_ClickHouseQueryName", kind: "signoz/TimeSeriesPanel", panelSpec: `{"chartAppearance": {"queries": {"A": {}}}}`, queryPlugin: clickHouseQuery},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			_, err := unmarshalDashboard(wrapQueriedPanelSpec(testCase.kind, testCase.panelSpec, testCase.queryPlugin))
			require.NoError(t, err)
		})
	}
}

func TestInvalidateSeriesKeysAgainstQuery(t *testing.T) {
	testCases := []struct {
		name                   string
		kind                   string
		panelSpec              string
		queryPlugin            string
		expectedErrorSubstring string
	}{
		{
			name:                   "Axis_RemovedQuery",
			kind:                   "signoz/TimeSeriesPanel",
			panelSpec:              `{"axes": {"secondary": [{"id": "a", "series": ["A"]}, {"id": "b", "series": ["F1", "D"]}]}}`,
			queryPlugin:            severalQueries,
			expectedErrorSubstring: "spec.panels.p1.spec.plugin.spec.axes.secondary[1].series: \"D\" is not a value column of the panel's query; value columns: `A`, `B`, `C.count()`, `C.p99(duration_nano)`, `F1`",
		},
		{
			name:                   "Axis_QueryNameOfSeveralAggregations",
			kind:                   "signoz/AreaChartPanel",
			panelSpec:              `{"axes": {"secondary": [{"id": "a", "series": ["C"]}]}}`,
			queryPlugin:            severalQueries,
			expectedErrorSubstring: "axes.secondary[0].series: \"C\" is not a value column",
		},
		{
			name:                   "Axis_RemovedQueryOnBar",
			kind:                   "signoz/BarChartPanel",
			panelSpec:              `{"axes": {"secondary": [{"id": "a", "series": ["D"]}]}}`,
			queryPlugin:            severalQueries,
			expectedErrorSubstring: "axes.secondary[0].series: \"D\" is not a value column",
		},
		{
			name:                   "Appearance_RemovedQuery",
			kind:                   "signoz/TimeSeriesPanel",
			panelSpec:              `{"chartAppearance": {"queries": {"A": {}, "D": {"lineStyle": "dashed"}}}}`,
			queryPlugin:            severalQueries,
			expectedErrorSubstring: "spec.panels.p1.spec.plugin.spec.chartAppearance.queries: \"D\" matches no query of the panel; allowed keys: `A`, `B`, `C`, `C.count()`, `C.p99(duration_nano)`, `F1`",
		},
		{
			name:                   "Appearance_RemovedAggregationOnArea",
			kind:                   "signoz/AreaChartPanel",
			panelSpec:              `{"chartAppearance": {"queries": {"C.p50(duration_nano)": {}}}}`,
			queryPlugin:            severalQueries,
			expectedErrorSubstring: "chartAppearance.queries: \"C.p50(duration_nano)\" matches no query",
		},
		{
			name:                   "Appearance_RemovedClickHouseQuery",
			kind:                   "signoz/TimeSeriesPanel",
			panelSpec:              `{"chartAppearance": {"queries": {"B": {}}}}`,
			queryPlugin:            clickHouseQuery,
			expectedErrorSubstring: "chartAppearance.queries: \"B\" matches no query of the panel; allowed keys: `A`",
		},
	}

	for _, testCase := range testCases {
		t.Run(testCase.name, func(t *testing.T) {
			_, err := unmarshalDashboard(wrapQueriedPanelSpec(testCase.kind, testCase.panelSpec, testCase.queryPlugin))
			require.Error(t, err)
			assert.Contains(t, err.Error(), testCase.expectedErrorSubstring, "unexpected error message: %s", err.Error())
		})
	}
}
