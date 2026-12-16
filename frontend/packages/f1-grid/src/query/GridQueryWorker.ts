/// <reference lib="webworker" />

import { runGridQuery, type GridQueryRequest } from './GridQueryEngine.js';

self.onmessage = (
  event: MessageEvent<GridQueryRequest<Record<string, unknown>>>,
) => {
  self.postMessage(runGridQuery(event.data));
};
