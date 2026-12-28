import {
	Querybuildertypesv5BucketOptionsDTO,
	Querybuildertypesv5BucketOptionsLogDTOKind,
} from 'api/generated/services/sigNoz.schemas';

export const DURATION_FIELD = 'duration_nano';

export const DURATION_HEATMAP_ID = 'traces-duration-heatmap';

export const DURATION_HEATMAP_UNIT = 'ns';

export const DURATION_HEATMAP_BUCKET_LABEL = `Traces · ${DURATION_FIELD}`;

/** The backend widens it where a long range would carry too many columns. */
export const DURATION_HEATMAP_STEP_SECONDS = 60;

/** One row per doubling. */
export const DURATION_HEATMAP_BUCKET_OPTIONS: Querybuildertypesv5BucketOptionsDTO =
	{
		kind: Querybuildertypesv5BucketOptionsLogDTOKind.log,
		spec: { scale: 0 },
	};
