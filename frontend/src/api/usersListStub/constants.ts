import type { TypesUserDTO } from 'api/generated/services/sigNoz.schemas';

import {
	TypesUserDSLKeyDTO,
	TypesUserListOrderDTO,
	TypesUserListSortDTO,
} from './types';

export const LIST_USERS_URL = '/api/v2/users';

export const LIST_USERS_DEFAULT_LIMIT = 20;
export const LIST_USERS_DEFAULT_SORT = TypesUserListSortDTO.created_at;
export const LIST_USERS_DEFAULT_ORDER = TypesUserListOrderDTO.desc;

export const LIST_USERS_RESERVED_KEYWORDS: TypesUserDSLKeyDTO[] = [
	TypesUserDSLKeyDTO.created_at,
	TypesUserDSLKeyDTO.email,
	TypesUserDSLKeyDTO.name,
	TypesUserDSLKeyDTO.status,
	TypesUserDSLKeyDTO.updated_at,
];

export const SORT_FIELD: Record<TypesUserListSortDTO, keyof TypesUserDTO> = {
	[TypesUserListSortDTO.name]: 'displayName',
	[TypesUserListSortDTO.email]: 'email',
	[TypesUserListSortDTO.created_at]: 'createdAt',
	[TypesUserListSortDTO.updated_at]: 'updatedAt',
};
