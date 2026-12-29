package logpipelinetypes

import (
	"fmt"
	"slices"
	"strings"

	"github.com/expr-lang/expr/ast"
	"github.com/expr-lang/expr/parser"

	"github.com/SigNoz/signoz/pkg/errors"
)

type logFieldsInExprExtractor struct {
	referencedFields []string
}

// notNilCheck is an expression that holds when fieldPath has a value. Optional
// chaining can't precede a membership op, so the target of each [] is checked first:
// attributes.test["a.b"].value becomes attributes.test != nil && attributes.test["a.b"]?.value != nil.
func notNilCheck(fieldPath string) (string, error) {
	if _, err := parser.Parse(fieldPath); err != nil {
		return "", errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "%q is not a valid field path: %s", fieldPath, err.Error())
	}

	parts := rSplitAfterN(fieldPath, "[", 2)
	if len(parts) < 2 {
		return fmt.Sprintf("%s != nil", optionalChainedPath(fieldPath)), nil
	}

	collectionNotNilCheck, err := notNilCheck(parts[0])
	if err != nil {
		return "", err
	}

	suffixParts := strings.SplitAfter(parts[1], "]")
	fullPath := parts[0] + suffixParts[0]
	if len(suffixParts) > 1 {
		fullPath += optionalChainedPath(suffixParts[1])
	}
	fullPathCheck := fmt.Sprintf("%s != nil", fullPath)

	// An index needs the slice to be long enough.
	if !strings.ContainsAny(suffixParts[0], `'"`) {
		fullPathCheck = fmt.Sprintf("len(%s) > %s && %s", parts[0], suffixParts[0][1:len(suffixParts[0])-1], fullPathCheck)
	}

	// Every log has attributes and resource.
	if slices.Contains([]string{"attributes", "resource"}, parts[0]) {
		return fullPathCheck, nil
	}

	return fmt.Sprintf("%s && %s", collectionNotNilCheck, fullPathCheck), nil
}

// referencedFieldsNotNilCheck holds when every attributes or resource field expr
// reads has a value; it is empty when expr reads none.
func referencedFieldsNotNilCheck(expr string) (string, error) {
	tree, err := parser.Parse(expr)
	if err != nil {
		return "", errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "is not a valid expression: %s", err.Error())
	}

	extractor := &logFieldsInExprExtractor{}
	ast.Walk(&tree.Node, extractor)

	checks := []string{}
	for _, field := range extractor.referencedFields {
		// The check of the deepest field covers its prefixes.
		isPrefix := slices.ContainsFunc(extractor.referencedFields, func(other string) bool {
			return len(other) > len(field) && strings.HasPrefix(other, field)
		})
		if isPrefix {
			continue
		}

		check, err := notNilCheck(field)
		if err != nil {
			return "", err
		}
		checks = append(checks, "("+check+")")
	}

	return strings.Join(checks, " && "), nil
}

func (extractor *logFieldsInExprExtractor) Visit(node *ast.Node) {
	member, ok := (*node).(*ast.MemberNode)
	if !ok {
		return
	}

	ref := member.String()
	// Coalesce ops parse as member nodes.
	if strings.Contains(ref, "??") {
		return
	}
	if strings.HasPrefix(ref, "attributes") || strings.HasPrefix(ref, "resource") {
		extractor.referencedFields = append(extractor.referencedFields, ref)
	}
}

// optionalChainedPath turns a.b?.c.d into a?.b?.c?.d.
func optionalChainedPath(path string) string {
	return strings.ReplaceAll(strings.ReplaceAll(path, "?.", "."), ".", "?.")
}

// rSplitAfterN splits str after sep from the right into up to n parts:
// rSplitAfterN("a.b.c.d", ".", 3) is ["a.b", ".c", ".d"].
func rSplitAfterN(str string, sep string, n int) []string {
	parts := strings.SplitAfterN(reverseString(str), sep, n)
	slices.Reverse(parts)

	result := make([]string, len(parts))
	for idx, part := range parts {
		result[idx] = reverseString(part)
	}

	return result
}

func reverseString(s string) string {
	r := []rune(s)
	slices.Reverse(r)
	return string(r)
}
