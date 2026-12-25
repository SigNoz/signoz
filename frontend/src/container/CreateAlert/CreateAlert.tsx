import { initialQueriesMap } from 'constants/queryBuilder';
import { useShareBuilderUrl } from 'hooks/queryBuilder/useShareBuilderUrl';
import { mapQueryDataFromApi } from 'lib/newQueryBuilder/queryBuilderMappers/mapQueryDataFromApi';

import { CreateAlertProvider } from './context';
import { buildInitialAlertDef } from './context/utils';
import CreateAlertForm from './CreateAlertForm';
import { CreateAlertProps } from './types';

import './CreateAlert.styles.scss';

function CreateAlert({ alertType }: CreateAlertProps): JSX.Element {
	const queryToRedirect = buildInitialAlertDef(alertType);
	const currentQueryToRedirect = mapQueryDataFromApi(
		queryToRedirect.condition.compositeQuery,
	);

	useShareBuilderUrl({ defaultValue: currentQueryToRedirect });

	return (
		<CreateAlertProvider initialAlertType={alertType}>
			<CreateAlertForm />
		</CreateAlertProvider>
	);
}

CreateAlert.defaultProps = {
	initialQuery: initialQueriesMap.metrics,
};

export default CreateAlert;
