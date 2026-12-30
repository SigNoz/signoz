import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';

import { useHydrateUrlFromViewKey } from './hooks/useHydrateUrlFromViewKey';
import { useRestoreLastUsedView } from './hooks/useRestoreLastUsedView';
import { useSavedViewActions } from './hooks/useSavedViewActions';

// Outside the sidebar, so a collapsed sidebar still restores on a bare explorer
// or a link that only names a view.
function SavedViewsRestore({
	source,
}: {
	source: SavedviewtypesSourceDTO;
}): null {
	const { selectView } = useSavedViewActions(source);
	useRestoreLastUsedView({ source, selectView });
	useHydrateUrlFromViewKey({ selectView });
	return null;
}

export default SavedViewsRestore;
