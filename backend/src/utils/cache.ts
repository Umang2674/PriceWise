import NodeCache from "node-cache";

export const appCache = new NodeCache({
  stdTTL: 60,
  checkperiod: 120,
  useClones: false,
});
