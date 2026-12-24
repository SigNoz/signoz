// eslint-disable-next-line no-restricted-imports
import { combineReducers } from 'redux';

import appReducer from './app';
import globalTimeReducer from './global';
import { ServiceMapReducer } from './serviceMap';

const reducers = combineReducers({
	globalTime: globalTimeReducer,
	serviceMap: ServiceMapReducer,
	app: appReducer,
});

export type AppState = ReturnType<typeof reducers>;

export default reducers;
