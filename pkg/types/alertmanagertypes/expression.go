package alertmanagertypes

import (
	"strings"

	"github.com/SigNoz/baseplate.go/expr"
	lru "github.com/hashicorp/golang-lru/v2"
	"github.com/prometheus/common/model"

	"github.com/SigNoz/signoz/pkg/errors"
)

var ErrCodeInvalidExpression = errors.MustNewCode("invalid_expression")

// maxCachedPrograms must exceed the expressions of one deployment: matching
// walks them in order, so a smaller LRU would evict each before its next use.
const maxCachedPrograms = 4096

// programs holds compiled expressions by their source. A program also keeps
// what it builds for each set of label types, so it is reused across alerts.
var programs = mustNewProgramCache(maxCachedPrograms)

// ConvertLabelSetToEnv converts a label set into a map suitable for use as an
// expr environment. Dotted keys (e.g. "kubernetes.node") are expanded into
// nested maps so that expr can resolve them without panicking. When a dotted
// path conflicts with a plain key, the nested structure takes precedence.
//
// The second return value reports whether such a prefix conflict was detected
// (a plain key collided with a nested map, or a nested path overwrote a plain
// leaf).
func ConvertLabelSetToEnv(lset model.LabelSet) (map[string]any, bool) {
	env := map[string]any{}
	conflict := false
	for lk, lv := range lset {
		key := strings.TrimSpace(string(lk))
		value := string(lv)
		if strings.Contains(key, ".") {
			parts := strings.Split(key, ".")
			current := env
			for i, raw := range parts {
				part := strings.TrimSpace(raw)
				if i == len(parts)-1 {
					// Last segment: if a nested map already exists here, a
					// deeper path has been processed first — keep it and flag.
					if _, isMap := current[part].(map[string]any); isMap {
						conflict = true
						break
					}
					current[part] = value
					break
				}
				if nextMap, ok := current[part].(map[string]any); ok {
					current = nextMap
				} else {
					// Intermediate segment hit a plain leaf — overwrite with a
					// map so the deeper path can be materialised, and flag.
					if _, exists := current[part]; exists {
						conflict = true
					}
					newMap := map[string]any{}
					current[part] = newMap
					current = newMap
				}
			}
			continue
		}
		// Plain key collides with an already-built nested map — keep the map
		// (nested wins) and flag.
		if _, isMap := env[key].(map[string]any); isMap {
			conflict = true
			continue
		}
		env[key] = value
	}
	return env, conflict
}

// EvalExpression compiles and runs the expression against env, as built by
// ConvertLabelSetToEnv. A dotted label that is missing, or whose prefix is a
// plain label, reads as nil. Callers should log the error and decide how to handle
// a failed evaluation (the maintenance muter treats a failure as "don't skip"
// so alerts pass through).
func EvalExpression(expression string, env map[string]any) (bool, error) {
	program, err := compileExpression(expression)
	if err != nil {
		return false, errors.Wrapf(err, errors.TypeInvalidInput, ErrCodeInvalidExpression, "compile expression %q", expression)
	}
	result, err := program.Bool(env)
	if err != nil {
		return false, errors.Wrapf(err, errors.TypeInvalidInput, ErrCodeInvalidExpression, "run expression %q", expression)
	}
	return result, nil
}

func compileExpression(expression string) (*expr.Program, error) {
	if program, ok := programs.Get(expression); ok {
		return program, nil
	}
	program, err := expr.Compile(expression, expr.TypedDynamic())
	if err != nil {
		return nil, err
	}
	programs.Add(expression, program)
	return program, nil
}

func mustNewProgramCache(size int) *lru.Cache[string, *expr.Program] {
	cache, err := lru.New[string, *expr.Program](size)
	if err != nil {
		panic(err)
	}
	return cache
}
