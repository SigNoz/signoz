package authtypes

import (
	"net/url"
	"strings"
	"text/template"
	"text/template/parse"

	"github.com/SigNoz/signoz/pkg/errors"
)

// AuthClientTemplateData is everything a managed auth client's templates can read. The API returns
// the resolved values, so it must never hold secrets or anything taken from a request.
type AuthClientTemplateData struct {
	MCPURL string
}

func NewAuthClientTemplateData(mcpURL *url.URL) AuthClientTemplateData {
	if mcpURL == nil {
		return AuthClientTemplateData{}
	}

	return AuthClientTemplateData{MCPURL: strings.TrimRight(mcpURL.String(), "/")}
}

func (data AuthClientTemplateData) resolve(text string) (AuthClientRedirectURI, error) {
	val, err := data.execute(text)
	if err != nil {
		return AuthClientRedirectURI{}, err
	}

	return NewAuthClientRedirectURI(val)
}

// resolveWithDummyData fails only when the template itself is invalid.
func (AuthClientTemplateData) resolveWithDummyData(text string) (AuthClientRedirectURI, error) {
	return AuthClientTemplateData{MCPURL: "https://example.com"}.resolve(text)
}

func (data AuthClientTemplateData) execute(text string) (string, error) {
	tmpl, err := template.New("auth_client").Parse(text)
	if err != nil {
		return "", errors.Wrapf(err, errors.TypeInternal, ErrCodeAuthClientInternal, "auth client template %q is invalid", text)
	}

	for _, node := range tmpl.Root.Nodes {
		if !data.isTextOrField(node) {
			return "", errors.Newf(errors.TypeInternal, ErrCodeAuthClientInternal, "auth client template %q must contain only text and fields", text)
		}
	}

	var out strings.Builder
	if err := tmpl.Execute(&out, data); err != nil {
		return "", errors.Wrapf(err, errors.TypeInternal, ErrCodeAuthClientInternal, "auth client template %q cannot be executed", text)
	}

	return out.String(), nil
}

// isTextOrField rejects functions this way because text/template cannot remove its builtins.
func (data AuthClientTemplateData) isTextOrField(node parse.Node) bool {
	if node.Type() == parse.NodeText {
		return true
	}

	action, ok := node.(*parse.ActionNode)
	if !ok || len(action.Pipe.Decl) != 0 || len(action.Pipe.Cmds) != 1 || len(action.Pipe.Cmds[0].Args) != 1 {
		return false
	}

	return action.Pipe.Cmds[0].Args[0].Type() == parse.NodeField
}
