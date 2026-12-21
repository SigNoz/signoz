package logpipelinetypes

import (
	"slices"

	"github.com/SigNoz/signoz/pkg/errors"
	"github.com/expr-lang/expr/ast"
	"github.com/expr-lang/expr/parser"
	"github.com/swaggest/jsonschema-go"
)

const fieldPathExamples = `like attributes.name or attributes["name"]`

var (
	fieldPathRoots   = []string{"body", "attributes", "resource"}
	errFieldRequired = errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "is required")
)

// FieldPath addresses a log field: body, attributes or resource, followed by
// .name or ["name"] accesses.
type FieldPath string

func (path FieldPath) Validate() error {
	if path == "" {
		return errFieldRequired
	}

	tree, err := parser.Parse(string(path))
	if err != nil {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "must be a field, %s", fieldPathExamples)
	}

	root, ok := fieldPathRoot(tree.Node)
	if !ok {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "must be a field, %s", fieldPathExamples)
	}
	if !slices.Contains(fieldPathRoots, root) {
		return errors.NewInvalidInputf(ErrCodeLogPipelineInvalidInput, "must start with body, attributes or resource")
	}

	return nil
}

func (FieldPath) PrepareJSONSchema(schema *jsonschema.Schema) error {
	schema.WithFormat("log-field")
	return nil
}

func fieldPathRoot(node ast.Node) (string, bool) {
	switch node := node.(type) {
	case *ast.IdentifierNode:
		return node.Value, true
	case *ast.MemberNode:
		if _, ok := node.Property.(*ast.StringNode); !ok || node.Method {
			return "", false
		}
		return fieldPathRoot(node.Node)
	default:
		return "", false
	}
}

// fieldErrors collects spec problems; add ignores a nil err.
type fieldErrors []FieldError

func (errs *fieldErrors) add(path string, err error) {
	if err == nil {
		return
	}

	_, _, message, _, _, _ := errors.Unwrapb(err)
	*errs = append(*errs, FieldError{Path: path, Message: message})
}
