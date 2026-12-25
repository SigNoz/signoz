package authtypes

import (
	"net/url"
	"strings"
	"text/template"
	"text/template/parse"

	"github.com/SigNoz/signoz/pkg/errors"
)

const authClientRedirectURITemplateDelimiter = "{{"

// AuthClientURLVariables is all that redirect URI templates can read. API callers see the
// resolved values, so it must never hold secrets or anything taken from a request.
type AuthClientURLVariables struct {
	MCPBaseURL string
}

func NewAuthClientURLVariables(mcpURL *url.URL) (AuthClientURLVariables, error) {
	if mcpURL == nil {
		return AuthClientURLVariables{}, nil
	}

	base := *mcpURL
	base.Path = trimMCPPath(base.Path)
	base.RawPath = trimMCPPath(base.RawPath)
	base.RawQuery = ""
	base.ForceQuery = false
	base.Fragment = ""
	base.RawFragment = ""

	mcpBaseURL, err := NewAuthClientRedirectURI(base.String())
	if err != nil {
		return AuthClientURLVariables{}, err
	}

	return AuthClientURLVariables{MCPBaseURL: mcpBaseURL.String()}, nil
}

// NewAuthClientRedirectURIFromTemplate must only be given templates of managed auth clients.
func NewAuthClientRedirectURIFromTemplate(text string, variables AuthClientURLVariables) (AuthClientRedirectURI, error) {
	tmpl, err := newAuthClientRedirectURITemplate(text)
	if err != nil {
		return AuthClientRedirectURI{}, err
	}

	var resolved strings.Builder
	if err := tmpl.Execute(&resolved, variables); err != nil {
		return AuthClientRedirectURI{}, errors.Wrapf(err, errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI template %q cannot be resolved", text)
	}

	return NewAuthClientRedirectURI(resolved.String())
}

func newAuthClientRedirectURITemplate(text string) (*template.Template, error) {
	tmpl, err := template.New("redirect_uri").Parse(text)
	if err != nil {
		return nil, errors.Wrapf(err, errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI template %q is invalid", text)
	}

	for _, node := range tmpl.Root.Nodes {
		if !isTextOrField(node) {
			return nil, errors.Newf(errors.TypeInvalidInput, ErrCodeAuthClientInvalidInput, "redirect URI template must contain only text and fields, got %q", node.String())
		}
	}

	return tmpl, nil
}

// isTextOrField rejects every function, including the text/template builtins, which cannot be removed.
func isTextOrField(node parse.Node) bool {
	switch node := node.(type) {
	case *parse.TextNode:
		return true
	case *parse.ActionNode:
		if len(node.Pipe.Decl) != 0 || len(node.Pipe.Cmds) != 1 || len(node.Pipe.Cmds[0].Args) != 1 {
			return false
		}

		_, isField := node.Pipe.Cmds[0].Args[0].(*parse.FieldNode)
		return isField
	default:
		return false
	}
}

func trimMCPPath(path string) string {
	return strings.TrimSuffix(strings.TrimSuffix(strings.TrimSuffix(path, "/"), "/mcp"), "/")
}
