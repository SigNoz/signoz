import { completeAnyWord } from '@codemirror/autocomplete';
import { sql, SQLDialect } from '@codemirror/lang-sql';
import { indentUnit } from '@codemirror/language';
import type { Extension } from '@codemirror/state';

const clickHouse = SQLDialect.define({
	backslashEscapes: true,
	identifierQuotes: '`"',
});

export function sqlExtensions(): Extension[] {
	return [
		sql({ dialect: clickHouse, upperCaseKeywords: true }),
		clickHouse.language.data.of({ autocomplete: completeAnyWord }),
		indentUnit.of('    '),
	];
}
