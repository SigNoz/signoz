package tracestelemetryschema

import (
	"fmt"
	"strings"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/SigNoz/signoz/pkg/types/telemetrytypes"
	"github.com/huandu/go-sqlbuilder"
)

// jsonTokenPattern matches each quoted string and each bare number or boolean of a JSON text.
const jsonTokenPattern = `"(?:[^"\\]|\\.)*"|[^{}\[\]:,"]+`

// jsonTextEscaper writes a term the way toJSONString writes it with default settings, which
// escape a forward slash too.
var jsonTextEscaper = strings.NewReplacer(`\`, `\\`, `"`, `\"`, "/", `\/`, "\n", `\n`, "\r", `\r`, "\t", `\t`, "\b", `\b`, "\f", `\f`)

// searchCondition matches text, ignoring case, in the part of a span that scope names: span (name
// and status message), attribute, resource or event, or all of them when scope is unspecified.
// Attributes and resource attributes are read from their JSON column when it is filled, the legacy
// maps otherwise.
func searchCondition(sb *sqlbuilder.SelectBuilder, scope telemetrytypes.FieldContext, text string) (string, error) {
	needle := sb.Var(text)
	in := func(haystack string) string {
		return fmt.Sprintf("positionCaseInsensitiveUTF8(%s, %s) > 0", haystack, needle)
	}
	anyOf := func(array, element string) string {
		return fmt.Sprintf("arrayExists(x -> %s, %s)", in(element), array)
	}
	// A JSON column nests a dotted name, so names are matched as paths and values in the decoded
	// strings and scalars of its text. The escaped term in the whole text finds the candidate rows
	// cheaply; only those are decoded.
	jsonOrMaps := func(column string, maps ...string) string {
		inText := fmt.Sprintf("positionCaseInsensitiveUTF8(toJSONString(%s), %s) > 0", column, sb.Var(jsonTextEscaper.Replace(text)))
		values := fmt.Sprintf(`arrayMap(t -> if(startsWith(t, '"'), JSONExtractString(t), t), extractAll(toJSONString(%s), %s))`, column, sb.Var(jsonTokenPattern))
		return fmt.Sprintf("if(notEmpty(%s), %s OR (%s AND %s), %s)", column, anyOf("JSONAllPaths("+column+")", "x"), inText, anyOf(values, "x"), strings.Join(maps, " OR "))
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
		conditions = append(span(), attribute(), resource(), event())
	case telemetrytypes.FieldContextSpan:
		conditions = span()
	case telemetrytypes.FieldContextAttribute:
		conditions = []string{attribute()}
	case telemetrytypes.FieldContextResource:
		conditions = []string{resource()}
	case telemetrytypes.FieldContextEvent:
		conditions = []string{event()}
	default:
		return "", errors.NewInvalidInputf(errors.CodeInvalidInput, "invalid search scope %q for traces; expected span, attribute, resource or event", scope.StringValue())
	}
	return "(" + strings.Join(conditions, " OR ") + ")", nil
}
