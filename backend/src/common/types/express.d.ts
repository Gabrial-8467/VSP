import { AccessTokenPayload } from '../modules/identity/utils/crypto.js';

declare global {
  namespace Express {
    interface Request {
      id: string;
      user?: AccessTokenPayload;
    }
  }
}

export {};
