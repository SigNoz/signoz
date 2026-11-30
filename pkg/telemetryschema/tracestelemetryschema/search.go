package tracestelemetryschema

import (
	"fmt"
	"slices"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/huandu/go-sqlbuilder"
)

// jsonTextEscaper writes a term the way toJSONString writes it with default settings, which
// escape a forward slash too.
var jsonTextEscaper = strings.NewReplacer(`\`, `\\`, `"`, `\"`, "/", `\/`, "\n", `\n`, "\r", `\r`, "\t", `\t`, "\b", `\b`, "\f", `\f`)

// searchCondition matches text, ignoring case, in the part of a span that scope names: span (name
// and status message), attribute, resource, scope (the instrumentation scope) or event, or all of
// them when scope is unspecified. Attributes and resource attributes are read from their JSON column
// when it is filled, the legacy maps otherwise.
func searchCondition(sb *sqlbuilder.SelectBuilder, scope telemetrytypes.FieldContext, text string) (string, error) {
	needle := sb.Var(text)
	in := func(haystack string) string {
		return fmt.Sprintf("positionCaseInsensitiveUTF8(%s, %s) > 0", haystack, needle)
	}
	anyOf := func(array, element string) string {
		return fmt.Sprintf("arrayExists(x -> %s, %s)", in(element), array)
	}
	inJSONText := func(column string) string {
		return fmt.Sprintf("positionCaseInsensitiveUTF8(toJSONString(%s), %s) > 0", column, sb.Var(jsonTextEscaper.Replace(text)))
	}
	// A JSON column nests a dotted name, so names are matched as paths and values in the text.
	jsonOrMaps := func(column string, maps ...string) string {
		return fmt.Sprintf("if(notEmpty(%s), %s OR %s, %s)", column, anyOf("JSONAllPaths("+column+")", "x"), inJSONText(column), strings.Join(maps, " OR "))
	}
	span := func() []string { return []string{in("name"), in("status_message")} }
	attribute := func() string {
		return jsonOrMaps(
			"attributes",
			anyOf("mapKeys(attributes_string)", "x"), anyOf("mapValues(attributes_string)", "x"),
			anyOf("mapKeys(attributes_number)", "x"), anyOf("mapValues(attributes_number)", "toString(x)"),
			anyOf("mapKeys(attributes_bool)", "x"), anyOf("mapValues(attributes_bool)", "toString(x)"),
		)
	}
	resource := func() string {
		return jsonOrMaps("resource", anyOf("mapKeys(resources_string)", "x"), anyOf("mapValues(resources_string)", "x"))
	}
	// Only the attributes are matched as paths: name and version are paths on every span.
	instrumentationScope := func() []string {
		return []string{in("scope.name"), in("scope.version"), anyOf("JSONAllPaths(scope.attributes)", "x"), inJSONText("scope.attributes")}
	}
	// An event is a JSON string: only its name and attributes are matched, not its timestamp.
	event := func() string {
		return fmt.Sprintf(
			"arrayExists(e -> %s OR arrayExists(x -> %s OR %s, JSONExtractKeysAndValues(e, 'attributeMap', 'String')), events)",
			in("JSONExtractString(e, 'name')"), in("x.1"), in("x.2"),
		)
	}

	var conditions []string
	switch scope {
	case telemetrytypes.FieldContextUnspecified:
		conditions = slices.Concat(span(), []string{attribute(), resource()}, instrumentationScope(), []string{event()})
	case telemetrytypes.FieldContextSpan:
		conditions = span()
	case telemetrytypes.FieldContextAttribute:
		conditions = []string{attribute()}
	case telemetrytypes.FieldContextResource:
		conditions = []string{resource()}
	case telemetrytypes.FieldContextScope:
		conditions = instrumentationScope()
	case telemetrytypes.FieldContextEvent:
		conditions = []string{event()}
	default:
		return "", errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid search scope %q for traces; expected span, attribute, resource, scope or event", scope.StringValue())
	}
	return "(" + strings.Join(conditions, " OR ") + ")", nil
}
