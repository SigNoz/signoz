import { PANEL_TYPES } from 'constants/queryBuilder';
import { ParsedTimeRange } from 'store/globalTime/types';
import { Widgets } from 'types/api/widgets/widget';

const GetMaxMinTime = ({
	graphType,
	minTime,
	maxTime,
}: GetMaxMinProps): ParsedTimeRange => {
	if (graphType === PANEL_TYPES.VALUE) {
		return {
			maxTime,
			minTime: maxTime,
		};
	}
	return {
		maxTime,
		minTime,
	};
};

interface GetMaxMinProps {
	graphType: Widgets['panelTypes'] | null;
	maxTime: ParsedTimeRange['maxTime'];
	minTime: ParsedTimeRange['minTime'];
}

export default GetMaxMinTime;
