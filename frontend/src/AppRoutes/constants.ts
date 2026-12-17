import { clause } from 'components/ListFilter/dsl/filterQuery';
import { SIGNOZ_ADMIN_EMAIL } from 'constants/app';

export const NON_ADMIN_USERS_QUERY = clause('email', '!=', SIGNOZ_ADMIN_EMAIL);
