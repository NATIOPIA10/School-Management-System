import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { userAccounts } from '../db/schema.ts';
import { toPublicUserAccount } from '../db/schoolRepo.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifySessionToken } from '../lib/security.ts';
import type { ActorRole, UserAccount } from '../types/school.ts';

export interface AuthRequest extends Request {
  actor?: UserAccount;
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing sign-in token.' });
    return;
  }

  try {
    // 1. Check signed session token issued by email/password or verified Google login
    const session = verifySessionToken(token);
    if (session) {
      const [row] = await db
        .select()
        .from(userAccounts)
        .where(eq(userAccounts.id, session.sub))
        .limit(1);

      if (!row || !row.isActive) {
        res.status(401).json({ error: 'Your account is inactive or no longer exists.' });
        return;
      }

      req.actor = toPublicUserAccount(row);
      next();
      return;
    }

    // 2. Fallback: verify Firebase ID token directly
    const decoded = await adminAuth.verifyIdToken(token);
    const [row] = await db
      .select()
      .from(userAccounts)
      .where(eq(userAccounts.firebaseUid, decoded.uid))
      .limit(1);

    if (!row || !row.isActive) {
      res.status(401).json({ error: 'Account not found or suspended.' });
      return;
    }

    req.actor = toPublicUserAccount(row);
    next();
  } catch (error) {
    console.error('[Auth] Verification failed:', error);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
}

export function requireRole(allowedRoles: ActorRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.actor) {
      res.status(401).json({ error: 'Please sign in to continue.' });
      return;
    }
    if (!allowedRoles.includes(req.actor.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}
