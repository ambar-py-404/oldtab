import { createDemoAdapter } from './adapter.js';
import { baselinePolicy } from './policy.js';

export default createDemoAdapter(baselinePolicy);

export { createDemoAdapter as createAdapter, baselinePolicy };
