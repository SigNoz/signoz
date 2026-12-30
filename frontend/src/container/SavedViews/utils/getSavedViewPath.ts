import { SavedviewtypesSavedViewDTO } from 'api/generated/services/sigNoz.schemas';
import { QueryParams } from 'constants/query';

export function getSavedViewPath(
	pathname: string,
	view: SavedviewtypesSavedViewDTO,
	timeSearch: string,
): string {
	const params = new URLSearchParams({
		[QueryParams.viewKey]: JSON.stringify(view.id),
	});
	const path = `${pathname}?${params.toString()}`;
	return timeSearch ? `${path}&${timeSearch}` : path;
}
