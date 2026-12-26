import { Badge } from '@signozhq/ui/badge';
import HttpStatusBadge from 'components/HttpStatusBadge/HttpStatusBadge';

import { HTTP_STATUS_CODE_FIELD_NAMES } from './constants';

interface HttpFieldBadgeProps {
	/** Name of the span field the value belongs to, e.g. `response_status_code`. */
	name: string;
	value: string;
}

/**
 * Badge for an HTTP field in a trace list. A status code is colored by its
 * class, like in trace details; any other HTTP field, such as the method, is
 * neutral because its value says nothing about success or failure.
 */
function HttpFieldBadge({ name, value }: HttpFieldBadgeProps): JSX.Element {
	if (HTTP_STATUS_CODE_FIELD_NAMES.has(name) && Number(value) > 0) {
		return <HttpStatusBadge statusCode={value} testId={name} />;
	}

	return (
		<Badge
			textTransform="none"
			color="secondary"
			variant="outlined"
			testId={name}
		>
			{value}
		</Badge>
	);
}

export default HttpFieldBadge;
