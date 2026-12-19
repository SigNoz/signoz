package logpipelinetypes

import (
	"fmt"
	"slices"
	"strings"

	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/expr-lang/expr/ast"
	"github.com/expr-lang/expr/parser"
)

var filterFieldContexts = map[string]telemetrytypes.FieldContext{
	"attributes": telemetrytypes.FieldContextAttribute,
	"resource":   telemetrytypes.FieldContextResource,
}

type filterKey struct {
	root string
	name string
}

type filterKeyVisitor struct {
	keys []filterKey
}

// NewFilterKeySelectors returns a selector for every attribute and resource key
// the filters read.
func NewFilterKeySelectors(pipelines []*LogPipeline) []*telemetrytypes.FieldKeySelector {
	seen := map[filterKey]struct{}{}
	selectors := []*telemetrytypes.FieldKeySelector{}
	for _, pipeline := range pipelines {
		for _, key := range filterKeys(pipeline.Filter) {
			if _, ok := seen[key]; ok {
				continue
			}
			seen[key] = struct{}{}

			selectors = append(selectors, &telemetrytypes.FieldKeySelector{
				Signal:            telemetrytypes.SignalLogs,
				FieldContext:      filterFieldContexts[key.root],
				Name:              key.name,
				SelectorMatchType: telemetrytypes.FieldSelectorMatchTypeExact,
			})
		}
	}

	return selectors
}

// Visit runs on children before their parent.
func (visitor *filterKeyVisitor) Visit(node *ast.Node) {
	switch n := (*node).(type) {
	case *ast.MemberNode:
		key, ok := newFilterKey(n)
		if !ok {
			return
		}
		// attributes.a.b reads the key a.b, not a.
		if _, nested := n.Node.(*ast.MemberNode); nested {
			visitor.keys = visitor.keys[:len(visitor.keys)-1]
		}
		visitor.keys = append(visitor.keys, key)
	case *ast.BinaryNode:
		name, isString := n.Left.(*ast.StringNode)
		root, isIdentifier := n.Right.(*ast.IdentifierNode)
		if n.Operator != "in" || !isString || !isIdentifier {
			return
		}
		if _, ok := filterFieldContexts[root.Value]; ok {
			visitor.keys = append(visitor.keys, filterKey{root: root.Value, name: name.Value})
		}
	}
}

func newFilterKey(node *ast.MemberNode) (filterKey, bool) {
	property, ok := node.Property.(*ast.StringNode)
	if !ok {
		return filterKey{}, false
	}

	switch parent := node.Node.(type) {
	case *ast.IdentifierNode:
		_, ok := filterFieldContexts[parent.Value]
		return filterKey{root: parent.Value, name: property.Value}, ok
	case *ast.MemberNode:
		key, ok := newFilterKey(parent)
		return filterKey{root: key.root, name: key.name + "." + property.Value}, ok
	default:
		return filterKey{}, false
	}
}

// filterKeys returns no keys for a filter that does not parse.
func filterKeys(filter string) []filterKey {
	tree, err := parser.Parse(filter)
	if err != nil {
		return nil
	}

	visitor := new(filterKeyVisitor)
	ast.Walk(&tree.Node, visitor)
	slices.SortFunc(visitor.keys, func(a, b filterKey) int {
		return strings.Compare(a.root+"."+a.name, b.root+"."+b.name)
	})

	return slices.Compact(visitor.keys)
}

func newFilterWarnings(filter string, knownKeys map[string][]*telemetrytypes.TelemetryFieldKey) []Warning {
	warnings := []Warning{}
	for _, key := range filterKeys(filter) {
		known := slices.ContainsFunc(knownKeys[key.name], func(fieldKey *telemetrytypes.TelemetryFieldKey) bool {
			return fieldKey.FieldContext == filterFieldContexts[key.root]
		})
		if !known {
			warnings = append(warnings, Warning{Field: "filter", Message: fmt.Sprintf("no log has had %s[%q] so far", key.root, key.name)})
		}
	}

	return warnings
}
