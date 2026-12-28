import type { ServiceaccounttypesGettableFactorAPIKeyDTO } from 'api/generated/services/sigNoz.schemas';
import type { SortState } from 'components/TanStackTableView';
import { DATE_TIME_FORMATS } from 'constants/dateTimeFormats';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import APIError from 'types/api/error';

export interface SaveError {
	context: string;
	apiError: APIError;
	onRetry: () => Promise<void>;
}

export enum ServiceAccountDrawerTab {
	Overview = 'overview',
	Keys = 'keys',
}

export function formatLastObservedAt(
	lastObservedAt: string | Date | null | undefined,
	formatTimezoneAdjustedTimestamp: (ts: string, format: string) => string,
): string {
	if (!lastObservedAt) {
		return '—';
	}
	const str =
		typeof lastObservedAt === 'string'
			? lastObservedAt
			: lastObservedAt.toISOString();
	// Go zero time means the key has never been used
	if (str.startsWith('0001-01-01')) {
		return '—';
	}
	const d = new Date(str);
	if (Number.isNaN(d.getTime())) {
		return '—';
	}
	return formatTimezoneAdjustedTimestamp(str, DATE_TIME_FORMATS.DASH_DATETIME);
}

export const disabledDate = (current: Dayjs): boolean =>
	!!current && current < dayjs().startOf('day');

const observedTime = (
	key: ServiceaccounttypesGettableFactorAPIKeyDTO,
): number =>
	key.lastObservedAt ? new Date(key.lastObservedAt).getTime() : -Infinity;

const SA_KEY_COMPARATORS: Record<
	string,
	(
		a: ServiceaccounttypesGettableFactorAPIKeyDTO,
		b: ServiceaccounttypesGettableFactorAPIKeyDTO,
	) => number
> = {
	name: (a, b) => (a.name ?? '').localeCompare(b.name ?? ''),
	// A key that never expires sorts after every dated one.
	expiry: (a, b) =>
		(a.expiresAt === 0 ? Infinity : a.expiresAt) -
		(b.expiresAt === 0 ? Infinity : b.expiresAt),
	lastObservedAt: (a, b) => observedTime(a) - observedTime(b),
};

export function sortSAKeys(
	keys: ServiceaccounttypesGettableFactorAPIKeyDTO[],
	sort: SortState | null,
): ServiceaccounttypesGettableFactorAPIKeyDTO[] {
	const compare = sort && SA_KEY_COMPARATORS[sort.columnName];
	if (!sort || !compare) {
		return keys;
	}
	const direction = sort.order === 'asc' ? 1 : -1;
	return [...keys].sort((a, b) => compare(a, b) * direction);
}

export const getSAKeyRowKey = (
	key: ServiceaccounttypesGettableFactorAPIKeyDTO,
): string => key.id;

export const getSAKeyRowTestId = (
	key: ServiceaccounttypesGettableFactorAPIKeyDTO,
): string => `keys-tab-row-${key.id}`;
