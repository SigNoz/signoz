const escapeHtml = (text: string): string =>
	text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');

const inlineHtml = (text: string): string =>
	escapeHtml(text)
		.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
		.replace(/`(.+?)`/g, '<code>$1</code>')
		.replace(/\[(.+?)\]\((.*?)\)/g, '<a href="$2">$1</a>');

export const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_RULE = /^\s*\|[\s|:-]+\|\s*$/;

const cells = (row: string): string[] =>
	row
		.trim()
		.replace(/^\||\|$/g, '')
		.split('|')
		.map((cell) => cell.trim());

function tableHtml(rows: string[]): string {
	const [head, ...rest] = rows.filter((row) => !TABLE_RULE.test(row));
	const th = cells(head ?? '')
		.map((cell) => `<th>${inlineHtml(cell)}</th>`)
		.join('');
	const body = rest
		.map(
			(row) =>
				`<tr>${cells(row)
					.map((cell) => `<td>${inlineHtml(cell)}</td>`)
					.join('')}</tr>`,
		)
		.join('');
	return `<table><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table>`;
}

const LIST_ITEM = /^\s*[-*] /;

/** Enough markdown for the fixtures: paragraphs, lists, tables, bold, code, links. */
export function markdownToHtml(markdown: string): string {
	return markdown
		.split(/\n{2,}/)
		.map((block) => block.split('\n').filter((line) => line.trim() !== ''))
		.filter((lines) => lines.length > 0)
		.map((lines) => {
			if (lines.every((line) => TABLE_ROW.test(line))) {
				return tableHtml(lines);
			}
			if (lines.every((line) => LIST_ITEM.test(line))) {
				const items = lines
					.map((line) => `<li>${inlineHtml(line.replace(LIST_ITEM, ''))}</li>`)
					.join('');
				return `<ul>${items}</ul>`;
			}
			return `<p>${lines.map(inlineHtml).join('<br>')}</p>`;
		})
		.join('');
}
