package filterquery

import (
	grammar "github.com/SigNoz/signoz/pkg/parser/filterquery/grammar"
	"github.com/antlr4-go/antlr/v4"
)

func CallsSearch(expression string) bool {
	lexer := grammar.NewFilterQueryLexer(antlr.NewInputStream(expression))
	lexer.RemoveErrorListeners()
	tokens := lexer.GetAllTokens()
	for i := 0; i+1 < len(tokens); i++ {
		if tokens[i].GetTokenType() == grammar.FilterQueryLexerSEARCH && tokens[i+1].GetTokenType() == grammar.FilterQueryLexerLPAREN {
			return true
		}
	}
	return false
}
