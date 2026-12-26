import { SavedviewtypesSourceDTO } from 'api/generated/services/sigNoz.schemas';
import { QueryParams } from 'constants/query';
import { DEFAULT_PANEL_TYPE } from 'container/LLMObservability/Explorer/constants';
import { useAppSearchParam } from 'lib/router/useAppSearchParam';

import { PreferenceMode, PreferenceSlice } from '../types';
import { usePreferenceSync } from './usePreferenceSync';

export function useAiObservabilityPreferenceSync({
	mode,
	savedViewId,
}: {
	mode: PreferenceMode;
	savedViewId: string | undefined;
}): PreferenceSlice {
	const panelTypesParam = useAppSearchParam(QueryParams.panelTypes);
	let panelType = DEFAULT_PANEL_TYPE;
	if (panelTypesParam) {
		try {
			panelType = JSON.parse(panelTypesParam);
		} catch (e) {
			console.error(e);
		}
	}

	return usePreferenceSync({
		mode,
		savedViewId,
		sourcePage: SavedviewtypesSourceDTO.ai_observability,
		panelType,
	});
}
