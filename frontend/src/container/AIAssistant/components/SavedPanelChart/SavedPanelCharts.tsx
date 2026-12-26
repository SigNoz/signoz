import type { ActivityItem } from '../ActivityGroup';

import SavedPanelToolCall from './SavedPanelToolCall';

interface SavedPanelChartsProps {
	items: ActivityItem[];
}

/** The charts of the saved panels a run of steps queried, shown under its folded row. */
export default function SavedPanelCharts({
	items,
}: SavedPanelChartsProps): JSX.Element {
	return (
		<>
			{items.map((item, index) => {
				if (item.kind !== 'tool') {
					return null;
				}
				// A reply that just streamed gives every call of one tool the same id.
				const id = `${item.id}-${index}`;
				return <SavedPanelToolCall key={id} id={id} toolCall={item.toolCall} />;
			})}
		</>
	);
}
