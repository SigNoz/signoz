import { TableLayoutProvider } from 'tests/TableLayoutProvider';
import { render } from 'tests/test-utils';

import NotificationChannels from '../NotificationChannels';

/** The list is virtualized, so jsdom needs a viewport for rows to mount. */
export function renderChannels(): ReturnType<typeof render> {
	return render(
		<TableLayoutProvider viewportHeight={800} rowHeight={46}>
			<NotificationChannels />
		</TableLayoutProvider>,
	);
}
