import useUrlQuery from 'hooks/useUrlQuery';

import { MetricsApplicationTab } from './types';
import { getMetricsApplicationKey } from './utils';

const useMetricsApplicationTabKey = (): MetricsApplicationTab => {
	const urlParams = useUrlQuery();

	const tab = urlParams.get('tab');

	return getMetricsApplicationKey(tab);
};

export default useMetricsApplicationTabKey;
