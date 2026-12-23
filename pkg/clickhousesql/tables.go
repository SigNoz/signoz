package clickhousesql

import "strings"

const distributedTablePrefix = "distributed_"

// ReadLocalTables returns statement with every signoz_<signal>.distributed_<table> replaced
// by the local table it is over. Quoted text, literals and identifiers alike, is left as is.
func ReadLocalTables(statement string) string {
	var b strings.Builder
	b.Grow(len(statement))

	word := 0
	for i := 0; i < len(statement); i++ {
		c := statement[i]

		switch {
		case c == '\'' || c == '"' || c == '`':
			end := endOfQuoted(statement, i)
			b.WriteString(statement[i:end])
			i = end - 1
			word = end
			continue
		case c == '.' && strings.HasPrefix(statement[word:i], "signoz_") && strings.HasPrefix(statement[i+1:], distributedTablePrefix):
			b.WriteByte(c)
			i += len(distributedTablePrefix)
			word = i + 1
			continue
		case !isWordByte(c):
			word = i + 1
		}

		b.WriteByte(c)
	}

	return b.String()
}

// endOfQuoted returns the index after the quote that closes the one at start.
func endOfQuoted(statement string, start int) int {
	for i := start + 1; i < len(statement); i++ {
		switch statement[i] {
		case '\\':
			i++
		case statement[start]:
			return i + 1
		}
	}
	return len(statement)
}

func isWordByte(c byte) bool {
	return c == '_' || (c >= '0' && c <= '9') || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z')
}
