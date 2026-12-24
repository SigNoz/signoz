import { ParsedTimeRange } from 'store/globalTime/types';
import { Tags } from 'hooks/useResourceAttribute/types';

export type Props = {
	start: ParsedTimeRange['minTime'];
	end: ParsedTimeRange['minTime'];
	exceptionType: string;
	serviceName: string;
	tags: Tags[];
};

export type PayloadProps = number;
