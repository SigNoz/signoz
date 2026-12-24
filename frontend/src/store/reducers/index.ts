// eslint-disable-next-line no-restricted-imports
import { combineReducers } from 'redux';

import globalTimeReducer from './global';

const reducers = combineReducers({
	globalTime: globalTimeReducer,
});

export type AppState = ReturnType<typeof reducers>;

export default reducers;
