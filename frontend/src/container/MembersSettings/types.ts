import type {
	TypesUserListOrderDTO,
	TypesUserListSortDTO,
} from 'api/generated/services/sigNoz.schemas';

export interface MembersSort {
	sort: TypesUserListSortDTO;
	order: TypesUserListOrderDTO;
}
