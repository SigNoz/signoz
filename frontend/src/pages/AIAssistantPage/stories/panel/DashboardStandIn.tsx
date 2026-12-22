import { useAssistantContext } from 'container/AIAssistant/pageContext/hooks/useAssistantContext';

import { PAGE_DASHBOARD } from '../__story_mockdata__/aiAssistant';

/** Stands in for the dashboard page: adds its dashboard as the page root, which names the page pill. */
function DashboardStandIn(): JSX.Element {
	useAssistantContext({ root: PAGE_DASHBOARD });
	return <div />;
}

export default DashboardStandIn;
