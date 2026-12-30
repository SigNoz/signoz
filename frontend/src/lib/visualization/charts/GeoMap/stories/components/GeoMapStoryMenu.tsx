import { Braces, ChartBar, DraftingCompass, ScrollText } from '@signozhq/icons';

import { GeoMapSelection } from '../../types';

import styles from './GeoMapStory.module.scss';

interface GeoMapStoryMenuProps {
	selection: GeoMapSelection;
	name: string;
	/** Group-by key the drilldown filter would use. */
	field: string;
	formatValue: (value: number) => string;
	onClose: () => void;
}

const ITEMS = [
	{
		testId: 'geo-map-menu-logs',
		icon: <ScrollText size={16} />,
		label: 'View in Logs',
	},
	{
		testId: 'geo-map-menu-traces',
		icon: <DraftingCompass size={16} />,
		label: 'View in Traces',
	},
	{
		testId: 'geo-map-menu-breakout',
		icon: <ChartBar size={16} />,
		label: 'Breakout by…',
	},
];

/** Stand-in actions, docked under the pinned card as the dashboard docks its own. */
export default function GeoMapStoryMenu({
	selection,
	name,
	field,
	formatValue,
	onClose,
}: GeoMapStoryMenuProps): JSX.Element {
	const { datum } = selection;
	return (
		<div className={styles.menu} data-testid="geo-map-drilldown-menu">
			<div className={styles.menuTitle}>
				{name} · {formatValue(datum.value)}
			</div>
			<button
				type="button"
				className={styles.menuItem}
				onClick={onClose}
				data-testid="geo-map-menu-filter"
			>
				<Braces size={16} />
				<span>
					Filter dashboard: {field} = {datum.raw}
				</span>
			</button>
			{ITEMS.map((item) => (
				<button
					key={item.testId}
					type="button"
					className={styles.menuItem}
					onClick={onClose}
					data-testid={item.testId}
				>
					{item.icon}
					<span>{item.label}</span>
				</button>
			))}
		</div>
	);
}
