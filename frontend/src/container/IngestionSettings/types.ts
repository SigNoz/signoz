import type { ChangeEvent } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type {
	GatewaytypesIngestionKeyDTO,
	GatewaytypesLimitDTO,
} from 'api/generated/services/sigNoz.schemas';
import type { UniversalYAxisUnit } from 'components/YAxisUnitSelector/types';
import type { Dayjs } from 'dayjs';

export type CountUnit = 'thousand' | 'million' | 'billion';

export type LimitWindow = 'day' | 'second';

export interface SignalConfig {
	name: string;
	/** Metrics are limited by sample count, every other signal by size. */
	usesCount: boolean;
	metricName: string;
	yAxisUnit: UniversalYAxisUnit;
	thresholdUnit: UniversalYAxisUnit;
}

export interface LimitWindowValues {
	enabled: boolean;
	/** In GiB. */
	size: number | null;
	/** In multiples of `countUnit`. */
	count: number | null;
	countUnit: CountUnit;
}

export type LimitFormValues = Record<LimitWindow, LimitWindowValues>;

export interface KeyFormValues {
	name: string;
	expiresAt: Dayjs | null;
}

export interface EditingLimit {
	keyId?: string;
	signal: SignalConfig;
	limitId?: string;
}

export interface UseLimitEditorReturn {
	form: UseFormReturn<LimitFormValues>;
	editing: EditingLimit | null;
	isSaving: boolean;
	saveError: string | null;
	startEditing: (
		apiKey: GatewaytypesIngestionKeyDTO,
		signal: SignalConfig,
		limit?: GatewaytypesLimitDTO,
	) => void;
	discard: () => void;
	save: () => void;
}

export interface UseIngestionKeysReturn {
	keys: GatewaytypesIngestionKeyDTO[];
	isLoading: boolean;
	refetch: () => Promise<void>;
	searchValue: string;
	onSearch: (event: ChangeEvent<HTMLInputElement>) => void;
	clearSearch: () => void;
	page: number;
	pageSize: number;
	total: number;
	onPageChange: (page: number) => void;
}

export interface KeyDialogProps {
	open: boolean;
	onClose: () => void;
	refetchKeys: () => Promise<void>;
}
