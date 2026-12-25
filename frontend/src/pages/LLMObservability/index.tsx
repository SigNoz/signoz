import RouteTab from 'components/RouteTab';
import { TabRoutes } from 'components/RouteTab/types';
import { useAppPathname } from 'lib/router/useAppPathname';

import {
	AttributeMapping,
	Explorer,
	ModelPricing,
	Overview,
} from './constants';

import './LLMObservability.styles.scss';

const routes: TabRoutes[] = [
	Overview,
	Explorer,
	ModelPricing,
	AttributeMapping,
];

function LLMObservabilityPage(): JSX.Element {
	const pathname = useAppPathname();

	return (
		<div
			className="ai-observability-module-container"
			data-testid="llm-observability-page"
		>
			<RouteTab routes={routes} activeKey={pathname} flushTabBar />
		</div>
	);
}

export default LLMObservabilityPage;
