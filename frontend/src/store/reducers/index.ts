// eslint-disable-next-line no-restricted-imports
import { combineReducers, Reducer, StateFromReducersMapObject } from 'redux';

import appReducer from './app';
import globalTimeReducer from './global';
import metricsReducers from './metric';
import { ServiceMapReducer } from './serviceMap';
import { usageDataReducer } from './usage';

const reducersMap = {
	usageDate: usageDataReducer,
	globalTime: globalTimeReducer,
	serviceMap: ServiceMapReducer,
	app: appReducer,
	metrics: metricsReducers,
};

export type AppState = StateFromReducersMapObject<typeof reducersMap>;

// redux types the action a reducer takes as its own union, so the store would reject any other action.
const reducers = combineReducers(reducersMap) as unknown as Reducer<AppState>;

export default reducers;
