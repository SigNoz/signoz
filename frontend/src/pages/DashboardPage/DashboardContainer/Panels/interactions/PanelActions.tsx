import { useEffect, useMemo } from 'react';
import logEvent from 'api/common/logEvent';
import type { DashboardtypesPanelDTO } from 'api/generated/services/sigNoz.schemas';
import { getAggregateColumnHeader } from 'container/QueryTable/Drilldown/drilldownUtils';
import { DashboardDetailEvents } from 'pages/DashboardPage/constants/events';

import ActionList, { type ActionListHeader } from './components/ActionList';
import { collectActions } from './providers';
import type { ActionScope } from './providers/types';
import type { InteractionContext, OpenDrilldownView } from './types';
import { useActionEnvironment } from './useActionEnvironment';
import { useDrilldownSources } from './useDrilldownSources';

interface PanelActionsProps {
	context: InteractionContext;
	panel: DashboardtypesPanelDTO;
	panelId: string;
	scope: ActionScope;
	openView?: OpenDrilldownView;
	onClose: () => void;
}

/** A panel's actions for one click. Mounted only while they show, so an idle panel costs nothing. */
export default function PanelActions({
	context,
	panel,
	panelId,
	scope,
	openView,
	onClose,
}: PanelActionsProps): JSX.Element {
	const env = useActionEnvironment({ panel, panelId, openView, close: onClose });
	const sources = useDrilldownSources();
	const actions = useMemo(
		() => collectActions(sources, context, env, scope),
		[sources, context, env, scope],
	);

	useEffect(() => {
		void logEvent(DashboardDetailEvents.DrilldownOpened, {
			panelType: env.panelType,
			panelKind: panel.spec.plugin.kind,
		});
		// Once per open.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const header = useMemo<ActionListHeader>(() => {
		const { signal } = context;
		if (context.cell?.kind === 'group') {
			return { label: `Filter by ${context.cell.key}`, signal };
		}
		return {
			label:
				context.label ||
				getAggregateColumnHeader(env.query, context.queryName).aggregations,
			color: context.color,
			signal,
		};
	}, [context, env.query]);

	return <ActionList header={header} actions={actions} />;
}
