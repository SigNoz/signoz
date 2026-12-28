import { clearSerializedParams } from 'lib/compositeQuery/serializer';
import { getUnstableCurrentSearchParams } from 'utils/getUnstableCurrentSearchParams';

import { SAVED_VIEW_URL_PARAMS } from '../constants';

// The current url without the open view and its query.
export function getParamsWithoutView(): URLSearchParams {
	const params = getUnstableCurrentSearchParams();
	SAVED_VIEW_URL_PARAMS.forEach((param) => params.delete(param));
	clearSerializedParams(params);
	return params;
}
