import { ChartLine } from '@signozhq/icons';
import PanelMessage from 'pages/DashboardPage/DashboardContainer/Panels/components/PanelMessage/PanelMessage';

import ChartFrame from './ChartFrame';

interface ChartUnavailableProps {
	title: string;
	description: string;
}

export default function ChartUnavailable({
	title,
	description,
}: ChartUnavailableProps): JSX.Element {
	return (
		<ChartFrame size="short">
			<PanelMessage
				icon={<ChartLine size={18} />}
				title={title}
				description={description}
				data-testid="noz-chart-unavailable"
			/>
		</ChartFrame>
	);
}
