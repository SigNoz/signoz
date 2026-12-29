import {
	Querybuildertypesv5BucketOptionsDTO,
	Querybuildertypesv5BucketOptionsLogDTOKind,
} from 'api/generated/services/sigNoz.schemas';

export const DURATION_FIELD = 'duration_nano';

export const DURATION_HEATMAP_ID = 'traces-duration-heatmap';

export const DURATION_HEATMAP_TARGET_COLUMNS = 120;

export const DURATION_HEATMAP_STEP_LADDER_SECONDS = [
	5, 10, 15, 30, 60, 120, 180, 300, 600, 900, 1800, 3600, 7200, 21600, 43200,
	86400,
];

/** One row per two doublings. */
export const DURATION_HEATMAP_BUCKET_OPTIONS: Querybuildertypesv5BucketOptionsDTO =
	{
		kind: Querybuildertypesv5BucketOptionsLogDTOKind.log,
		spec: { scale: -1 },
	};
