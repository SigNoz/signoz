import { escapeRegExp } from 'lodash-es';

interface HighlightedTextProps {
	text: string;
	searchText: string;
}

function HighlightedText({
	text,
	searchText,
}: HighlightedTextProps): JSX.Element {
	if (!searchText) {
		return <>{text}</>;
	}

	const parts = text.split(new RegExp(`(${escapeRegExp(searchText)})`, 'gi'));

	return (
		<>
			{parts.map((part, index) => {
				// Split keeps each match at an odd index, so the position tells them apart.
				const key = `${index}-${part}`;
				return part.toLowerCase() === searchText.toLowerCase() ? (
					<span key={key} className="highlight-text" data-testid="highlight-text">
						{part}
					</span>
				) : (
					part
				);
			})}
		</>
	);
}

export default HighlightedText;
