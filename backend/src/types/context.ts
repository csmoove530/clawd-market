import type { SessionPayload } from '../middleware/auth.js';

/**
 * Context variables available in authenticated routes
 */
export type ContextVariables = {
  user: SessionPayload;
};
