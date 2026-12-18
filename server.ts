import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, count, eq, ne } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { ETHIOPIAN_HOLIDAYS_2019_EC, SCHOOL_TODAY_ISO } from './src/data/ethiopianHolidays.ts';
import { db } from './src/db/index.ts';
import {
  academicYears,
  announcements,
  attendanceRecords,
  classSchedules,
  directors,
  ethiopianHolidays,
  feeInvoices,
  feeSchedules,
  gradeRecords,
  holidaySyncSettings,
  parents,
  schoolClasses,
  students,
  teachers,
  userAccounts,
} from './src/db/schema.ts';
import {
  ensureSchoolSeeded,
  getSuperAdminCount,
  listAccountsForActor,
  loadSchoolSnapshotForActor,
  toPublicUserAccount,
} from './src/db/schoolRepo.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import {
  canActorCreateRole,
  canActorManageTargetRole,
  isValidRole,
} from './src/lib/permissions.ts';
import {
  hashPassword,
  signSessionToken,
  validateAvatarDataUrl,
  verifyPassword,
} from './src/lib/security.ts';
import {
  countCalendarMonthsBetween,
  ethiopianToIso,
  isoToEthiopian,
} from './src/lib/ethiopianCalendar.ts';
import { requireAuth, requireRole, type AuthRequest } from './src/middleware/auth.ts';
import type { ActorRole } from './src/types/school.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT'] || 3000);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function cleanText(value: unknown, maxLen = 240): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLen) : '';
}

const VALID_GRADE_LEVELS = ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'] as const;
const VALID_SEMESTERS = ['Semester 1', 'Semester 2'] as const;

function addEthiopianMonthsIso(
  isoDate: string,
  monthsToAdd: number
): { iso: string; monthName: string; year: number } {
  const startEc = isoToEthiopian(isoDate) ?? isoToEthiopian(SCHOOL_TODAY_ISO)!;
  let targetYear = startEc.year;
  let targetMonth = startEc.month + monthsToAdd;
  while (targetMonth > 12) {
    targetMonth -= 12;
    targetYear += 1;
  }
  while (targetMonth < 1) {
    targetMonth += 12;
    targetYear -= 1;
  }
  const day = Math.min(30, startEc.day);
  const nextIso = ethiopianToIso(targetYear, targetMonth, day);
  const parts = isoToEthiopian(nextIso)!;
  return { iso: nextIso, monthName: parts.monthName, year: parts.year };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // =========================================================
  // AUTH ROUTES
  // =========================================================

  app.get('/api/auth/status', async (_req, res) => {
    try {
      const superAdmins = await getSuperAdminCount();
      res.json({ needsBootstrap: superAdmins === 0 });
    } catch (error) {
      console.error('[GET /api/auth/status]', error);
      res.status(500).json({ error: 'Unable to check system status.' });
    }
  });

  // One-time bootstrap to create the very first Super Admin account
  app.post('/api/auth/bootstrap', async (req, res) => {
    try {
      const existingAdmins = await getSuperAdminCount();
      if (existingAdmins > 0) {
        res.status(409).json({
          error: 'A Super Admin account already exists. Please sign in instead.',
        });
        return;
      }

      const fullName = cleanText(req.body?.fullName, 120);
      const email = normalizeEmail(req.body?.email);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const phone = cleanText(req.body?.phone, 40);

      if (!fullName || !EMAIL_RE.test(email)) {
        res.status(400).json({ error: 'Please provide a valid full name and email address.' });
        return;
      }
      if (password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }

      await ensureSchoolSeeded();

      const id = `acc-super-${Date.now()}`;
      const [created] = await db
        .insert(userAccounts)
        .values({
          id,
          email,
          fullName,
          passwordHash: hashPassword(password),
          role: 'super_admin',
          phone: phone || '+251 11 550 1200',
          title: 'System Super Administrator',
          office: 'Administration Block · Room 100',
          bio: 'Full authority administrator for Don Bosco High School & Preparatory.',
          isActive: true,
        })
        .returning();

      const user = toPublicUserAccount(created);
      const token = signSessionToken({ sub: user.id, email: user.email, role: user.role });
      res.status(201).json({ token, user });
    } catch (error) {
      console.error('[POST /api/auth/bootstrap]', error);
      res.status(500).json({ error: 'Could not create Super Admin account.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const email = normalizeEmail(req.body?.email);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!EMAIL_RE.test(email) || !password) {
        res.status(400).json({ error: 'Please enter both email and password.' });
        return;
      }

      const [row] = await db
        .select()
        .from(userAccounts)
        .where(eq(userAccounts.email, email))
        .limit(1);

      if (!row || !row.passwordHash || !verifyPassword(password, row.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }
      if (!row.isActive) {
        res.status(403).json({
          error: 'This account has been suspended. Contact the school office.',
        });
        return;
      }

      await ensureSchoolSeeded();
      const user = toPublicUserAccount(row);
      const token = signSessionToken({ sub: user.id, email: user.email, role: user.role });
      res.json({ token, user });
    } catch (error) {
      console.error('[POST /api/auth/login]', error);
      res.status(500).json({ error: 'Sign-in failed. Please try again.' });
    }
  });

  app.post('/api/auth/google', async (req, res) => {
    try {
      const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
      if (!idToken) {
        res.status(400).json({ error: 'Missing Google sign-in token.' });
        return;
      }

      const decoded = await adminAuth.verifyIdToken(idToken);
      const email = normalizeEmail(decoded.email);
      if (!email) {
        res.status(400).json({ error: 'Your Google account must include an email address.' });
        return;
      }

      await ensureSchoolSeeded();

      // Match by Firebase UID first, then by email
      let [existing] = await db
        .select()
        .from(userAccounts)
        .where(eq(userAccounts.firebaseUid, decoded.uid))
        .limit(1);

      if (!existing) {
        const [byEmail] = await db
          .select()
          .from(userAccounts)
          .where(eq(userAccounts.email, email))
          .limit(1);

        if (byEmail) {
          const [updated] = await db
            .update(userAccounts)
            .set({ firebaseUid: decoded.uid, updatedAt: new Date() })
            .where(eq(userAccounts.id, byEmail.id))
            .returning();
          existing = updated;
        }
      }

      if (!existing) {
        const superAdmins = await getSuperAdminCount();
        if (superAdmins === 0) {
          // Very first user signing in becomes the Super Admin
          const displayName = cleanText(decoded.name, 120) || email.split('@')[0];
          const [created] = await db
            .insert(userAccounts)
            .values({
              id: `acc-super-${Date.now()}`,
              email,
              firebaseUid: decoded.uid,
              fullName: displayName,
              role: 'super_admin',
              phone: '+251 11 550 1200',
              title: 'System Super Administrator',
              office: 'Administration Block · Room 100',
              bio: 'Full authority administrator for Don Bosco High School & Preparatory.',
              isActive: true,
            })
            .returning();
          existing = created;
        } else {
          res.status(403).json({
            error:
              'No account exists for this email yet. Ask the Super Admin (for staff) or Secretary (for students & parents) to create your account first.',
          });
          return;
        }
      }

      if (!existing.isActive) {
        res.status(403).json({
          error: 'This account is suspended. Please contact the Super Admin.',
        });
        return;
      }

      const user = toPublicUserAccount(existing);
      const token = signSessionToken({ sub: user.id, email: user.email, role: user.role });
      res.json({ token, user });
    } catch (error) {
      console.error('[POST /api/auth/google]', error);
      res.status(401).json({ error: 'Google sign-in could not be verified.' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ user: req.actor });
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthRequest, res) => {
    try {
      const currentPassword =
        typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      if (newPassword.length < 8) {
        res.status(400).json({ error: 'New password must be at least 8 characters.' });
        return;
      }

      const [row] = await db
        .select()
        .from(userAccounts)
        .where(eq(userAccounts.id, req.actor!.id))
        .limit(1);

      if (!row) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }

      if (row.passwordHash && !verifyPassword(currentPassword, row.passwordHash)) {
        res.status(400).json({ error: 'Current password is incorrect.' });
        return;
      }

      const [updated] = await db
        .update(userAccounts)
        .set({ passwordHash: hashPassword(newPassword), updatedAt: new Date() })
        .where(eq(userAccounts.id, row.id))
        .returning();

      res.json({ user: toPublicUserAccount(updated) });
    } catch (error) {
      console.error('[POST /api/auth/change-password]', error);
      res.status(500).json({ error: 'Could not update password.' });
    }
  });

  // =========================================================
  // USER ACCOUNT MANAGEMENT (Super Admin = ALL, Secretary = student & parent ONLY)
  // =========================================================

  app.get(
    '/api/accounts',
    requireAuth,
    requireRole(['super_admin', 'secretary']),
    async (req: AuthRequest, res) => {
      try {
        const accounts = await listAccountsForActor(req.actor!);
        res.json({ accounts });
      } catch (error) {
        console.error('[GET /api/accounts]', error);
        res.status(500).json({ error: 'Failed to load user accounts.' });
      }
    }
  );

  app.post(
    '/api/accounts',
    requireAuth,
    requireRole(['super_admin', 'secretary']),
    async (req: AuthRequest, res) => {
      try {
        const actor = req.actor!;
        const role = req.body?.role;
        const fullName = cleanText(req.body?.fullName, 120);
        const email = normalizeEmail(req.body?.email);
        const password = typeof req.body?.password === 'string' ? req.body.password : '';
        const phone = cleanText(req.body?.phone, 40);
        const title = cleanText(req.body?.title, 100);
        const office = cleanText(req.body?.office, 100);
        const providedLinkedId = cleanText(req.body?.linkedEntityId, 80) || null;
        const createRecord = Boolean(req.body?.createRecord);

        if (!isValidRole(role)) {
          res.status(400).json({ error: 'Please select a valid user role.' });
          return;
        }
        if (!canActorCreateRole(actor.role, role)) {
          res.status(403).json({
            error:
              'Secretaries can only create Student and Parent accounts. Staff accounts must be created by the Super Admin.',
          });
          return;
        }
        if (!fullName || !EMAIL_RE.test(email)) {
          res.status(400).json({ error: 'Valid full name and email are required.' });
          return;
        }
        if (password.length < 8) {
          res.status(400).json({ error: 'Temporary password must be at least 8 characters.' });
          return;
        }

        const [dupe] = await db
          .select({ id: userAccounts.id })
          .from(userAccounts)
          .where(eq(userAccounts.email, email))
          .limit(1);

        if (dupe) {
          res.status(409).json({ error: 'An account with this email already exists.' });
          return;
        }

        await ensureSchoolSeeded();

        let linkedEntityId = providedLinkedId;

        // Optionally create a matching Student / Teacher / Parent profile record
        if (!linkedEntityId && createRecord) {
          if (role === 'student') {
            const [stuCount] = await db.select({ total: count() }).from(students);
            const newId = `stu-${Date.now()}`;
            await db.insert(students).values({
              id: newId,
              studentCode: `DB-2026-0${101 + (stuCount?.total ?? 0)}`,
              fullName,
              email,
              gradeLevel: cleanText(req.body?.gradeLevel, 32) || 'Grade 10',
              section: cleanText(req.body?.section, 24) || '10-A (HS)',
              guardianName: cleanText(req.body?.guardianName, 120) || 'Parent on file',
              guardianPhone: phone || '+251 911 000 000',
              enrollmentDate: SCHOOL_TODAY_ISO,
              gpa: 0,
              attendanceRate: 100,
              status: 'Active',
              bio: '',
            });
            linkedEntityId = newId;
          } else if (role === 'parent') {
            const [parCount] = await db.select({ total: count() }).from(parents);
            const newId = `par-${Date.now()}`;
            const childId = cleanText(req.body?.childStudentId, 80);
            await db.insert(parents).values({
              id: newId,
              parentCode: `DB-P${101 + (parCount?.total ?? 0)}`,
              fullName,
              relationship: cleanText(req.body?.relationship, 40) || 'Guardian',
              email,
              phone: phone || '+251 911 000 000',
              address: cleanText(req.body?.address, 140) || 'Addis Ababa',
              studentIdsJson: JSON.stringify(childId ? [childId] : []),
              notes: '',
            });
            linkedEntityId = newId;
          } else if (role === 'teacher') {
            const [tchCount] = await db.select({ total: count() }).from(teachers);
            const newId = `tch-${Date.now()}`;
            await db.insert(teachers).values({
              id: newId,
              facultyCode: `DB-T${101 + (tchCount?.total ?? 0)}`,
              fullName,
              email,
              department: cleanText(req.body?.department, 80) || 'Mathematics',
              assignedClassesJson: '[]',
              phone: phone || '+251 911 204 900',
              hireDate: SCHOOL_TODAY_ISO,
              status: 'Active',
              office: office || 'Staff Room',
              bio: '',
            });
            linkedEntityId = newId;
          }
        }

        const [created] = await db
          .insert(userAccounts)
          .values({
            id: `acc-${role}-${Date.now()}`,
            email,
            passwordHash: hashPassword(password),
            fullName,
            role,
            phone,
            title:
              title ||
              (role === 'super_admin'
                ? 'System Super Administrator'
                : role === 'director'
                ? 'School Director'
                : role === 'secretary'
                ? 'Secretary / Registrar'
                : role === 'teacher'
                ? 'Teacher'
                : role === 'student'
                ? 'Student'
                : 'Parent / Guardian'),
            office,
            bio: '',
            linkedEntityId,
            isActive: true,
            createdByAccountId: actor.id,
          })
          .returning();

        res.status(201).json({ account: toPublicUserAccount(created) });
      } catch (error) {
        console.error('[POST /api/accounts]', error);
        res.status(500).json({ error: 'Could not create user account.' });
      }
    }
  );

  app.patch(
    '/api/accounts/:id',
    requireAuth,
    requireRole(['super_admin', 'secretary']),
    async (req: AuthRequest, res) => {
      try {
        const actor = req.actor!;
        const targetId = String(req.params.id);

        const [target] = await db
          .select()
          .from(userAccounts)
          .where(eq(userAccounts.id, targetId))
          .limit(1);

        if (!target) {
          res.status(404).json({ error: 'Account not found.' });
          return;
        }

        if (!canActorManageTargetRole(actor.role, target.role as ActorRole)) {
          res.status(403).json({
            error: 'You are not allowed to modify this role level.',
          });
          return;
        }

        const updates: Partial<typeof userAccounts.$inferInsert> = {
          updatedAt: new Date(),
        };

        if (typeof req.body?.fullName === 'string' && req.body.fullName.trim()) {
          updates.fullName = cleanText(req.body.fullName, 120);
        }
        if (typeof req.body?.phone === 'string') {
          updates.phone = cleanText(req.body.phone, 40);
        }
        if (typeof req.body?.isActive === 'boolean') {
          if (target.id === actor.id && req.body.isActive === false) {
            res.status(400).json({ error: 'You cannot suspend your own active account.' });
            return;
          }
          if (target.role === 'super_admin' && req.body.isActive === false) {
            const [activeAdmins] = await db
              .select({ total: count() })
              .from(userAccounts)
              .where(
                and(
                  eq(userAccounts.role, 'super_admin'),
                  eq(userAccounts.isActive, true),
                  ne(userAccounts.id, target.id)
                )
              );
            if ((activeAdmins?.total ?? 0) === 0) {
              res.status(400).json({
                error: 'Cannot suspend the last active Super Admin account.',
              });
              return;
            }
          }
          updates.isActive = req.body.isActive;
        }

        if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0) {
          if (req.body.newPassword.length < 8) {
            res.status(400).json({ error: 'Password must be at least 8 characters.' });
            return;
          }
          updates.passwordHash = hashPassword(req.body.newPassword);
        }

        // Only Super Admin can change roles
        if (req.body?.role !== undefined) {
          if (actor.role !== 'super_admin') {
            res.status(403).json({ error: 'Only the Super Admin can change user roles.' });
            return;
          }
          if (!isValidRole(req.body.role)) {
            res.status(400).json({ error: 'Invalid role specified.' });
            return;
          }
          if (target.role === 'super_admin' && req.body.role !== 'super_admin') {
            const [otherAdmins] = await db
              .select({ total: count() })
              .from(userAccounts)
              .where(
                and(
                  eq(userAccounts.role, 'super_admin'),
                  eq(userAccounts.isActive, true),
                  ne(userAccounts.id, target.id)
                )
              );
            if ((otherAdmins?.total ?? 0) === 0) {
              res.status(400).json({
                error: 'Cannot demote the last active Super Admin account.',
              });
              return;
            }
          }
          updates.role = req.body.role;
        }

        const [updated] = await db
          .update(userAccounts)
          .set(updates)
          .where(eq(userAccounts.id, targetId))
          .returning();

        res.json({ account: toPublicUserAccount(updated) });
      } catch (error) {
        console.error('[PATCH /api/accounts/:id]', error);
        res.status(500).json({ error: 'Could not update account.' });
      }
    }
  );

  app.delete(
    '/api/accounts/:id',
    requireAuth,
    requireRole(['super_admin']),
    async (req: AuthRequest, res) => {
      try {
        const targetId = String(req.params.id);
        if (targetId === req.actor!.id) {
          res.status(400).json({ error: 'You cannot delete your own signed-in account.' });
          return;
        }

        const [deleted] = await db
          .delete(userAccounts)
          .where(eq(userAccounts.id, targetId))
          .returning({ id: userAccounts.id });

        if (!deleted) {
          res.status(404).json({ error: 'Account not found.' });
          return;
        }

        res.json({ deletedId: deleted.id });
      } catch (error) {
        console.error('[DELETE /api/accounts/:id]', error);
        res.status(500).json({ error: 'Could not delete account.' });
      }
    }
  );

  // =========================================================
  // SCHOOL DATA SNAPSHOT & DOMAIN ROUTES (RBAC-Protected)
  // =========================================================

  app.get('/api/school', requireAuth, async (req: AuthRequest, res) => {
    try {
      const snapshot = await loadSchoolSnapshotForActor(req.actor!);
      res.json({ school: snapshot });
    } catch (error) {
      console.error('[GET /api/school]', error);
      res.status(500).json({ error: 'Failed to load school data.' });
    }
  });

  // Self-managed profile update — every actor edits ONLY their own account/profile
  app.patch('/api/profile/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const actor = req.actor!;
      const updates: Partial<typeof userAccounts.$inferInsert> = { updatedAt: new Date() };

      if (typeof req.body?.phone === 'string') updates.phone = cleanText(req.body.phone, 40);
      if (typeof req.body?.office === 'string') updates.office = cleanText(req.body.office, 120);
      if (typeof req.body?.bio === 'string') updates.bio = cleanText(req.body.bio, 500);
      // Full name, role, and email are strictly locked on self-profile edits for all roles.
      if (typeof req.body?.title === 'string' && ['super_admin', 'director'].includes(actor.role)) {
        updates.title = cleanText(req.body.title, 120);
      }

      if (req.body?.avatarUrl !== undefined) {
        const check = validateAvatarDataUrl(req.body.avatarUrl);
        if (!check.ok) {
          res.status(400).json({ error: check.error });
          return;
        }
        updates.avatarUrl = check.value;
      }

      const [updated] = await db
        .update(userAccounts)
        .set(updates)
        .where(eq(userAccounts.id, actor.id))
        .returning();

      const syncedAvatarUrl = updates.avatarUrl ?? actor.avatarUrl;

      // Mirror allowed contact fields and profile picture onto linked school record if present
      if (actor.linkedEntityId) {
        if (actor.role === 'teacher') {
          await db
            .update(teachers)
            .set({
              phone: updates.phone ?? actor.phone,
              office: updates.office ?? actor.office,
              bio: updates.bio ?? actor.bio,
              avatarUrl: syncedAvatarUrl,
            })
            .where(eq(teachers.id, actor.linkedEntityId));
        } else if (actor.role === 'student') {
          await db
            .update(students)
            .set({
              bio: updates.bio ?? actor.bio,
              avatarUrl: syncedAvatarUrl,
            })
            .where(eq(students.id, actor.linkedEntityId));
        } else if (actor.role === 'parent') {
          await db
            .update(parents)
            .set({
              phone: updates.phone ?? actor.phone,
              notes: updates.bio ?? actor.bio,
              avatarUrl: syncedAvatarUrl,
            })
            .where(eq(parents.id, actor.linkedEntityId));
        } else if (actor.role === 'director') {
          await db
            .update(directors)
            .set({
              phone: updates.phone ?? actor.phone,
              office: updates.office ?? actor.office,
              bio: updates.bio ?? actor.bio,
              avatarUrl: syncedAvatarUrl,
            })
            .where(eq(directors.id, actor.linkedEntityId));
        }
      }

      res.json({ user: toPublicUserAccount(updated) });
    } catch (error) {
      console.error('[PATCH /api/profile/me]', error);
      res.status(500).json({ error: 'Could not save profile changes.' });
    }
  });

  // Students
  app.post(
    '/api/students',
    requireAuth,
    requireRole(['super_admin', 'secretary']),
    async (req, res) => {
      try {
        const fullName = cleanText(req.body?.fullName, 120);
        const email = normalizeEmail(req.body?.email);
        if (!fullName || !EMAIL_RE.test(email)) {
          res.status(400).json({ error: 'Valid student name and email are required.' });
          return;
        }

        const [stuCount] = await db.select({ total: count() }).from(students);
        const newStudentId = `stu-${Date.now()}`;
        const studentRow = {
          id: newStudentId,
          studentCode: cleanText(req.body?.studentCode, 32) || `DB-2026-0${101 + (stuCount?.total ?? 0)}`,
          fullName,
          email,
          gradeLevel: cleanText(req.body?.gradeLevel, 32) || 'Grade 10',
          section: cleanText(req.body?.section, 24) || '10-A (HS)',
          guardianName: cleanText(req.body?.guardianName, 120) || 'Parent on file',
          guardianPhone: cleanText(req.body?.guardianPhone, 40) || '+251 911 000 000',
          enrollmentDate: cleanText(req.body?.enrollmentDate, 20) || SCHOOL_TODAY_ISO,
          gpa: Math.min(4, Math.max(0, Number(req.body?.gpa) || 3.5)),
          attendanceRate: 100,
          status: 'Active',
          bio: '',
        };

        await db.insert(students).values(studentRow);

        const [parCount] = await db.select({ total: count() }).from(parents);
        const parentEmailSlug = studentRow.guardianName.toLowerCase().replace(/[^a-z]+/g, '.') || 'parent';
        await db
          .insert(parents)
          .values({
            id: `par-${Date.now()}`,
            parentCode: `DB-P${101 + (parCount?.total ?? 0)}`,
            fullName: studentRow.guardianName,
            relationship: 'Guardian',
            email: `${parentEmailSlug}.${Date.now().toString().slice(-3)}@ethionet.et`,
            phone: studentRow.guardianPhone,
            address: 'Addis Ababa',
            studentIdsJson: JSON.stringify([newStudentId]),
            notes: '',
          })
          .onConflictDoNothing();

        res.status(201).json({ student: studentRow });
      } catch (error) {
        console.error('[POST /api/students]', error);
        res.status(500).json({ error: 'Could not enroll student. Email may already exist.' });
      }
    }
  );

  app.patch(
    '/api/students/:id/status',
    requireAuth,
    requireRole(['super_admin', 'secretary']),
    async (req, res) => {
      try {
        const status = req.body?.status;
        if (!['Active', 'On Leave', 'Graduated'].includes(status)) {
          res.status(400).json({ error: 'Invalid status.' });
          return;
        }
        await db
          .update(students)
          .set({ status })
          .where(eq(students.id, String(req.params.id)));
        res.json({ ok: true });
      } catch (error) {
        console.error('[PATCH /api/students/:id/status]', error);
        res.status(500).json({ error: 'Could not update student status.' });
      }
    }
  );

  app.delete(
    '/api/students/:id',
    requireAuth,
    requireRole(['super_admin']),
    async (req, res) => {
      try {
        await db.delete(students).where(eq(students.id, String(req.params.id)));
        res.json({ ok: true });
      } catch (error) {
        console.error('[DELETE /api/students/:id]', error);
        res.status(500).json({ error: 'Could not remove student.' });
      }
    }
  );

  // Teachers
  app.post(
    '/api/teachers',
    requireAuth,
    requireRole(['super_admin', 'director']),
    async (req, res) => {
      try {
        const fullName = cleanText(req.body?.fullName, 120);
        const email = normalizeEmail(req.body?.email);
        if (!fullName || !EMAIL_RE.test(email)) {
          res.status(400).json({ error: 'Valid teacher name and email are required.' });
          return;
        }
        const [tchCount] = await db.select({ total: count() }).from(teachers);
        const newTeacher = {
          id: `tch-${Date.now()}`,
          facultyCode: cleanText(req.body?.facultyCode, 32) || `DB-T${101 + (tchCount?.total ?? 0)}`,
          fullName,
          email,
          department: cleanText(req.body?.department, 80) || 'Mathematics',
          assignedClassesJson: JSON.stringify(
            Array.isArray(req.body?.assignedClasses) ? req.body.assignedClasses : []
          ),
          phone: cleanText(req.body?.phone, 40) || '+251 911 204 900',
          hireDate: cleanText(req.body?.hireDate, 20) || SCHOOL_TODAY_ISO,
          status: 'Active',
          office: cleanText(req.body?.office, 100),
          bio: cleanText(req.body?.bio, 400),
        };
        await db.insert(teachers).values(newTeacher);
        res.status(201).json({ teacher: newTeacher });
      } catch (error) {
        console.error('[POST /api/teachers]', error);
        res.status(500).json({ error: 'Could not add teacher.' });
      }
    }
  );

  // Classes / Subjects
  app.post(
    '/api/classes',
    requireAuth,
    requireRole(['super_admin', 'director']),
    async (req, res) => {
      try {
        const code = cleanText(req.body?.code, 32).toUpperCase();
        const name = cleanText(req.body?.name, 140);
        if (!code || !name) {
          res.status(400).json({ error: 'Class code and subject name are required.' });
          return;
        }
        const row = {
          id: `cls-${Date.now()}`,
          code,
          name,
          topic: cleanText(req.body?.topic, 160) || 'Core Curriculum',
          gradeLevel: cleanText(req.body?.gradeLevel, 80) || 'High School · Grade 9 (Sec A)',
          room: cleanText(req.body?.room, 80) || 'Room 101',
          // Class days and times are assigned exclusively by the Registrar via Weekly Schedule
          schedule: 'Pending Registrar',
          timeSlot: 'Not scheduled yet',
          teacherId: cleanText(req.body?.teacherId, 80),
          capacity: Math.max(1, Number(req.body?.capacity) || 35),
          enrolledCount: Math.max(0, Number(req.body?.enrolledCount) || 25),
          progress: Math.min(100, Math.max(0, Number(req.body?.progress) || 0)),
          color: ['blue', 'emerald', 'violet', 'amber'].includes(req.body?.color)
            ? req.body.color
            : 'emerald',
        };
        await db.insert(schoolClasses).values(row);
        res.status(201).json({ schoolClass: row });
      } catch (error) {
        console.error('[POST /api/classes]', error);
        res.status(500).json({ error: 'Could not add class.' });
      }
    }
  );

  app.patch(
    '/api/classes/:id',
    requireAuth,
    requireRole(['super_admin', 'director', 'teacher']),
    async (req: AuthRequest, res) => {
      try {
        const classId = String(req.params.id);
        const updates: Partial<typeof schoolClasses.$inferInsert> = {};

        if (req.body?.progress !== undefined) {
          updates.progress = Math.min(100, Math.max(0, Number(req.body.progress) || 0));
        }

        // Only Super Admin & Director can edit class details; day & time stay strictly Registrar-owned
        if (['super_admin', 'director'].includes(req.actor!.role)) {
          if (typeof req.body?.code === 'string') updates.code = cleanText(req.body.code, 32).toUpperCase();
          if (typeof req.body?.name === 'string') updates.name = cleanText(req.body.name, 140);
          if (typeof req.body?.topic === 'string') updates.topic = cleanText(req.body.topic, 160);
          if (typeof req.body?.gradeLevel === 'string') updates.gradeLevel = cleanText(req.body.gradeLevel, 80);
          if (typeof req.body?.room === 'string') updates.room = cleanText(req.body.room, 80);
          if (typeof req.body?.teacherId === 'string') updates.teacherId = cleanText(req.body.teacherId, 80);
          if (req.body?.capacity !== undefined) updates.capacity = Math.max(1, Number(req.body.capacity) || 35);
          if (req.body?.enrolledCount !== undefined) updates.enrolledCount = Math.max(0, Number(req.body.enrolledCount) || 0);
          if (['blue', 'emerald', 'violet', 'amber'].includes(req.body?.color)) {
            updates.color = req.body.color;
          }
        }

        await db.update(schoolClasses).set(updates).where(eq(schoolClasses.id, classId));
        res.json({ ok: true });
      } catch (error) {
        console.error('[PATCH /api/classes/:id]', error);
        res.status(500).json({ error: 'Could not update class.' });
      }
    }
  );

  app.delete(
    '/api/classes/:id',
    requireAuth,
    requireRole(['super_admin', 'director']),
    async (req, res) => {
      try {
        await db.delete(schoolClasses).where(eq(schoolClasses.id, String(req.params.id)));
        res.json({ ok: true });
      } catch (error) {
        console.error('[DELETE /api/classes/:id]', error);
        res.status(500).json({ error: 'Could not delete class.' });
      }
    }
  );

  // Weekly Class Schedule — created & managed exclusively by the Registrar (secretary role)
  const SCHEDULE_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] as const;
  const DAY_SHORT: Record<string, string> = {
    Monday: 'Mon',
    Tuesday: 'Tue',
    Wednesday: 'Wed',
    Thursday: 'Thu',
    Friday: 'Fri',
  };
  const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

  async function syncClassScheduleSummary(classId: string): Promise<void> {
    const slots = await db
      .select()
      .from(classSchedules)
      .where(eq(classSchedules.classId, classId));

    if (slots.length === 0) {
      await db
        .update(schoolClasses)
        .set({ schedule: 'Pending Registrar', timeSlot: 'Not scheduled yet' })
        .where(eq(schoolClasses.id, classId));
      return;
    }

    const dayOrder = (d: string) => {
      const idx = SCHEDULE_DAYS.indexOf(d as (typeof SCHEDULE_DAYS)[number]);
      return idx === -1 ? 99 : idx;
    };
    const sorted = [...slots].sort(
      (a, b) => dayOrder(a.dayOfWeek) - dayOrder(b.dayOfWeek) || a.periodNumber - b.periodNumber
    );
    const uniqueDays = Array.from(new Set(sorted.map((s) => DAY_SHORT[s.dayOfWeek] ?? s.dayOfWeek)));
    const first = sorted[0];
    const scheduleSummary = uniqueDays.join(' / ').slice(0, 80);
    const timeSummary = (
      sorted.length === 1
        ? `P${first.periodNumber} · ${first.startTime}–${first.endTime}`
        : `P${first.periodNumber} ${first.startTime}–${first.endTime} (+${sorted.length - 1} more)`
    ).slice(0, 80);

    await db
      .update(schoolClasses)
      .set({ schedule: scheduleSummary, timeSlot: timeSummary })
      .where(eq(schoolClasses.id, classId));
  }

  app.post(
    '/api/weekly-schedule',
    requireAuth,
    requireRole(['secretary']),
    async (req: AuthRequest, res) => {
      try {
        const classId = cleanText(req.body?.classId, 80);
        const dayOfWeek = cleanText(req.body?.dayOfWeek, 16);
        const periodNumber = Math.floor(Number(req.body?.periodNumber));
        const startTime = cleanText(req.body?.startTime, 8);
        const endTime = cleanText(req.body?.endTime, 8);
        const roomOverride = cleanText(req.body?.room, 80);

        if (!classId) {
          res.status(400).json({ error: 'Select a subject/class to schedule.' });
          return;
        }
        if (!SCHEDULE_DAYS.includes(dayOfWeek as (typeof SCHEDULE_DAYS)[number])) {
          res.status(400).json({ error: 'Day must be Monday through Friday.' });
          return;
        }
        if (!Number.isFinite(periodNumber) || periodNumber < 1 || periodNumber > 8) {
          res.status(400).json({ error: 'Period must be between 1 and 8.' });
          return;
        }
        if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime) || endTime <= startTime) {
          res.status(400).json({ error: 'Provide a valid start and end time (HH:MM).' });
          return;
        }

        const [classRow] = await db
          .select()
          .from(schoolClasses)
          .where(eq(schoolClasses.id, classId))
          .limit(1);
        if (!classRow) {
          res.status(404).json({ error: 'Subject/class not found.' });
          return;
        }

        const requestedTeacherId = cleanText(req.body?.teacherId, 80);
        const teacherId = requestedTeacherId || classRow.teacherId;
        if (!teacherId) {
          res.status(400).json({ error: 'Assign a teacher before scheduling this class.' });
          return;
        }

        const [teacherRow] = await db
          .select({ id: teachers.id, fullName: teachers.fullName })
          .from(teachers)
          .where(eq(teachers.id, teacherId))
          .limit(1);
        if (!teacherRow) {
          res.status(400).json({ error: 'Selected teacher does not exist.' });
          return;
        }

        const room = roomOverride || classRow.room || 'Main Block';

        // Conflict checks: teacher, class, and room cannot be double-booked
        const [teacherConflict] = await db
          .select({ id: classSchedules.id })
          .from(classSchedules)
          .where(
            and(
              eq(classSchedules.teacherId, teacherId),
              eq(classSchedules.dayOfWeek, dayOfWeek),
              eq(classSchedules.periodNumber, periodNumber)
            )
          )
          .limit(1);
        if (teacherConflict) {
          res.status(409).json({
            error: `${teacherRow.fullName} is already scheduled on ${dayOfWeek}, Period ${periodNumber}.`,
          });
          return;
        }

        const [classConflict] = await db
          .select({ id: classSchedules.id })
          .from(classSchedules)
          .where(
            and(
              eq(classSchedules.classId, classId),
              eq(classSchedules.dayOfWeek, dayOfWeek),
              eq(classSchedules.periodNumber, periodNumber)
            )
          )
          .limit(1);
        if (classConflict) {
          res.status(409).json({
            error: `${classRow.code} is already scheduled on ${dayOfWeek}, Period ${periodNumber}.`,
          });
          return;
        }

        const [roomConflict] = await db
          .select({ id: classSchedules.id })
          .from(classSchedules)
          .where(
            and(
              eq(classSchedules.room, room),
              eq(classSchedules.dayOfWeek, dayOfWeek),
              eq(classSchedules.periodNumber, periodNumber)
            )
          )
          .limit(1);
        if (roomConflict) {
          res.status(409).json({
            error: `Room "${room}" is already booked on ${dayOfWeek}, Period ${periodNumber}.`,
          });
          return;
        }

        const [activeYearRow] = await db
          .select({ id: academicYears.id })
          .from(academicYears)
          .where(eq(academicYears.isActive, true))
          .limit(1);

        const row = {
          id: `wsched-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          classId,
          teacherId,
          dayOfWeek,
          periodNumber,
          startTime,
          endTime,
          room,
          academicYearId: activeYearRow?.id ?? null,
          createdByAccountId: req.actor!.id,
          createdByName: req.actor!.fullName,
          updatedAt: new Date(),
        };

        await db.insert(classSchedules).values(row);
        await syncClassScheduleSummary(classId);

        res.status(201).json({ slot: row });
      } catch (error) {
        console.error('[POST /api/weekly-schedule]', error);
        res.status(500).json({ error: 'Could not save weekly schedule slot.' });
      }
    }
  );

  app.patch(
    '/api/weekly-schedule/:id',
    requireAuth,
    requireRole(['secretary']),
    async (req: AuthRequest, res) => {
      try {
        const slotId = String(req.params.id);
        const [existing] = await db
          .select()
          .from(classSchedules)
          .where(eq(classSchedules.id, slotId))
          .limit(1);
        if (!existing) {
          res.status(404).json({ error: 'Schedule slot not found.' });
          return;
        }

        const classId = cleanText(req.body?.classId, 80) || existing.classId;
        const dayOfWeek = cleanText(req.body?.dayOfWeek, 16) || existing.dayOfWeek;
        const periodNumber =
          req.body?.periodNumber !== undefined
            ? Math.floor(Number(req.body.periodNumber))
            : existing.periodNumber;
        const startTime = cleanText(req.body?.startTime, 8) || existing.startTime;
        const endTime = cleanText(req.body?.endTime, 8) || existing.endTime;

        if (!SCHEDULE_DAYS.includes(dayOfWeek as (typeof SCHEDULE_DAYS)[number])) {
          res.status(400).json({ error: 'Day must be Monday through Friday.' });
          return;
        }
        if (!Number.isFinite(periodNumber) || periodNumber < 1 || periodNumber > 8) {
          res.status(400).json({ error: 'Period must be between 1 and 8.' });
          return;
        }
        if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime) || endTime <= startTime) {
          res.status(400).json({ error: 'Provide a valid start and end time (HH:MM).' });
          return;
        }

        const [classRow] = await db
          .select()
          .from(schoolClasses)
          .where(eq(schoolClasses.id, classId))
          .limit(1);
        if (!classRow) {
          res.status(404).json({ error: 'Subject/class not found.' });
          return;
        }

        const teacherId =
          cleanText(req.body?.teacherId, 80) || classRow.teacherId || existing.teacherId;
        const [teacherRow] = await db
          .select({ id: teachers.id, fullName: teachers.fullName })
          .from(teachers)
          .where(eq(teachers.id, teacherId))
          .limit(1);
        if (!teacherRow) {
          res.status(400).json({ error: 'Selected teacher does not exist.' });
          return;
        }

        const room = cleanText(req.body?.room, 80) || classRow.room || existing.room || 'Main Block';

        const [teacherConflict] = await db
          .select({ id: classSchedules.id })
          .from(classSchedules)
          .where(
            and(
              ne(classSchedules.id, slotId),
              eq(classSchedules.teacherId, teacherId),
              eq(classSchedules.dayOfWeek, dayOfWeek),
              eq(classSchedules.periodNumber, periodNumber)
            )
          )
          .limit(1);
        if (teacherConflict) {
          res.status(409).json({
            error: `${teacherRow.fullName} is already scheduled on ${dayOfWeek}, Period ${periodNumber}.`,
          });
          return;
        }

        const [classConflict] = await db
          .select({ id: classSchedules.id })
          .from(classSchedules)
          .where(
            and(
              ne(classSchedules.id, slotId),
              eq(classSchedules.classId, classId),
              eq(classSchedules.dayOfWeek, dayOfWeek),
              eq(classSchedules.periodNumber, periodNumber)
            )
          )
          .limit(1);
        if (classConflict) {
          res.status(409).json({
            error: `${classRow.code} is already scheduled on ${dayOfWeek}, Period ${periodNumber}.`,
          });
          return;
        }

        const [roomConflict] = await db
          .select({ id: classSchedules.id })
          .from(classSchedules)
          .where(
            and(
              ne(classSchedules.id, slotId),
              eq(classSchedules.room, room),
              eq(classSchedules.dayOfWeek, dayOfWeek),
              eq(classSchedules.periodNumber, periodNumber)
            )
          )
          .limit(1);
        if (roomConflict) {
          res.status(409).json({
            error: `Room "${room}" is already booked on ${dayOfWeek}, Period ${periodNumber}.`,
          });
          return;
        }

        await db
          .update(classSchedules)
          .set({
            classId,
            teacherId,
            dayOfWeek,
            periodNumber,
            startTime,
            endTime,
            room,
            createdByAccountId: req.actor!.id,
            createdByName: req.actor!.fullName,
            updatedAt: new Date(),
          })
          .where(eq(classSchedules.id, slotId));

        await syncClassScheduleSummary(classId);
        if (existing.classId !== classId) {
          await syncClassScheduleSummary(existing.classId);
        }

        res.json({ ok: true });
      } catch (error) {
        console.error('[PATCH /api/weekly-schedule/:id]', error);
        res.status(500).json({ error: 'Could not update weekly schedule slot.' });
      }
    }
  );

  app.delete(
    '/api/weekly-schedule/:id',
    requireAuth,
    requireRole(['secretary']),
    async (req, res) => {
      try {
        const slotId = String(req.params.id);
        const [existing] = await db
          .select({ classId: classSchedules.classId })
          .from(classSchedules)
          .where(eq(classSchedules.id, slotId))
          .limit(1);
        if (!existing) {
          res.status(404).json({ error: 'Schedule slot not found.' });
          return;
        }

        await db.delete(classSchedules).where(eq(classSchedules.id, slotId));
        await syncClassScheduleSummary(existing.classId);
        res.json({ ok: true });
      } catch (error) {
        console.error('[DELETE /api/weekly-schedule/:id]', error);
        res.status(500).json({ error: 'Could not delete weekly schedule slot.' });
      }
    }
  );

  // Attendance
  app.put(
    '/api/attendance',
    requireAuth,
    requireRole(['super_admin', 'director', 'teacher']),
    async (req, res) => {
      try {
        const studentId = cleanText(req.body?.studentId, 80);
        const classCode = cleanText(req.body?.classCode, 32);
        const date = cleanText(req.body?.date, 20);
        const status = req.body?.status;

        if (!studentId || !classCode || !date || !['Present', 'Absent', 'Late', 'Excused'].includes(status)) {
          res.status(400).json({ error: 'Invalid attendance details.' });
          return;
        }

        const id = `att-${studentId}-${date}`;
        await db
          .insert(attendanceRecords)
          .values({ id, studentId, classCode, date, status, note: cleanText(req.body?.note, 160) })
          .onConflictDoUpdate({
            target: [attendanceRecords.studentId, attendanceRecords.date],
            set: { classCode, status },
          });

        res.json({ ok: true });
      } catch (error) {
        console.error('[PUT /api/attendance]', error);
        res.status(500).json({ error: 'Could not save attendance.' });
      }
    }
  );

  app.post(
    '/api/attendance/holiday-excuse',
    requireAuth,
    requireRole(['super_admin', 'director', 'teacher']),
    async (req, res) => {
      try {
        const date = cleanText(req.body?.date, 20);
        const holidayName = cleanText(req.body?.holidayName, 120);
        if (!date || !holidayName) {
          res.status(400).json({ error: 'Holiday date and name are required.' });
          return;
        }

        const allStudents = await db.select({ id: students.id }).from(students);
        const firstClass = (await db.select({ code: schoolClasses.code }).from(schoolClasses).limit(1))[0];
        const classCode = firstClass?.code ?? 'GENERAL';

        for (const s of allStudents) {
          await db
            .insert(attendanceRecords)
            .values({
              id: `att-${date}-${s.id}`,
              studentId: s.id,
              classCode,
              date,
              status: 'Excused',
              note: `Holiday: ${holidayName}`,
            })
            .onConflictDoUpdate({
              target: [attendanceRecords.studentId, attendanceRecords.date],
              set: { status: 'Excused', note: `Holiday: ${holidayName}` },
            });
        }

        res.json({ ok: true });
      } catch (error) {
        console.error('[POST /api/attendance/holiday-excuse]', error);
        res.status(500).json({ error: 'Could not apply holiday attendance.' });
      }
    }
  );

  // Grades
  app.patch(
    '/api/grades/:id',
    requireAuth,
    requireRole(['super_admin', 'teacher']),
    async (req, res) => {
      try {
        const field = req.body?.field;
        const value = Math.min(100, Math.max(0, Number(req.body?.value) || 0));
        if (!['midterm', 'finalExam', 'coursework'].includes(field)) {
          res.status(400).json({ error: 'Invalid mark field.' });
          return;
        }
        await db
          .update(gradeRecords)
          .set({ [field]: value })
          .where(eq(gradeRecords.id, String(req.params.id)));
        res.json({ ok: true });
      } catch (error) {
        console.error('[PATCH /api/grades/:id]', error);
        res.status(500).json({ error: 'Could not update mark.' });
      }
    }
  );

  // =========================================================
  // Master Academic Year Schedule (Owned by Director)
  // =========================================================
  app.post(
    '/api/academic-years',
    requireAuth,
    requireRole(['director']),
    async (req: AuthRequest, res) => {
      try {
        const academicYear = cleanText(req.body?.academicYear, 32);
        const yearStartDate = cleanText(req.body?.yearStartDate, 20);
        const yearEndDate = cleanText(req.body?.yearEndDate, 20);
        const sem1StartDate = cleanText(req.body?.sem1StartDate, 20);
        const sem1EndDate = cleanText(req.body?.sem1EndDate, 20);
        const sem2StartDate = cleanText(req.body?.sem2StartDate, 20);
        const sem2EndDate = cleanText(req.body?.sem2EndDate, 20);
        const notes = cleanText(req.body?.notes, 255);
        const setAsActive = req.body?.isActive !== false;
        const isoDateRe = /^\d{4}-\d{2}-\d{2}$/;

        if (!academicYear) {
          res.status(400).json({ error: 'Academic year label is required (e.g., 2019 E.C.).' });
          return;
        }
        if (
          ![yearStartDate, yearEndDate, sem1StartDate, sem1EndDate, sem2StartDate, sem2EndDate].every(
            (d) => isoDateRe.test(d)
          )
        ) {
          res.status(400).json({ error: 'All academic year and semester dates are required.' });
          return;
        }
        if (yearEndDate <= yearStartDate) {
          res.status(400).json({ error: 'Year end date must be after the year start date.' });
          return;
        }
        if (sem1EndDate <= sem1StartDate || sem2EndDate <= sem2StartDate) {
          res.status(400).json({ error: 'Each semester end date must be after its start date.' });
          return;
        }
        if (sem1StartDate < yearStartDate || sem2EndDate > yearEndDate) {
          res.status(400).json({
            error: 'Both semesters must fall within the academic year start and end dates.',
          });
          return;
        }
        if (sem2StartDate <= sem1EndDate) {
          res.status(400).json({
            error: 'Semester 2 must start after Semester 1 ends.',
          });
          return;
        }

        // Server calculates exact Ethiopian month counts from the Director's dates
        const sem1Months = countCalendarMonthsBetween(sem1StartDate, sem1EndDate, 'EC');
        const sem2Months = countCalendarMonthsBetween(sem2StartDate, sem2EndDate, 'EC');

        const existingCountRow = (await db.select({ total: count() }).from(academicYears))[0];
        const shouldActivate = setAsActive || (existingCountRow?.total ?? 0) === 0;

        if (shouldActivate) {
          await db.update(academicYears).set({ isActive: false });
        }

        const id = `ay-${academicYear.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
        const [saved] = await db
          .insert(academicYears)
          .values({
            id,
            academicYear,
            yearStartDate,
            yearEndDate,
            sem1StartDate,
            sem1EndDate,
            sem1Months,
            sem2StartDate,
            sem2EndDate,
            sem2Months,
            isActive: shouldActivate,
            notes,
            createdByAccountId: req.actor!.id,
            createdByName: req.actor!.fullName,
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: academicYears.academicYear,
            set: {
              yearStartDate,
              yearEndDate,
              sem1StartDate,
              sem1EndDate,
              sem1Months,
              sem2StartDate,
              sem2EndDate,
              sem2Months,
              isActive: shouldActivate,
              notes,
              createdByAccountId: req.actor!.id,
              createdByName: req.actor!.fullName,
              updatedAt: new Date(),
            },
          })
          .returning();

        // Keep any existing fee schedules tied to this year updated? Resetting dates only happens
        // when Super Admin explicitly submits/revises a class fee for approval.
        res.status(201).json({ academicYear: saved });
      } catch (error) {
        console.error('[POST /api/academic-years]', error);
        res.status(500).json({ error: 'Could not save academic year schedule.' });
      }
    }
  );

  app.patch(
    '/api/academic-years/:id/activate',
    requireAuth,
    requireRole(['director']),
    async (req, res) => {
      try {
        const id = String(req.params.id);
        const [existing] = await db
          .select()
          .from(academicYears)
          .where(eq(academicYears.id, id))
          .limit(1);
        if (!existing) {
          res.status(404).json({ error: 'Academic year schedule not found.' });
          return;
        }
        await db.update(academicYears).set({ isActive: false });
        await db.update(academicYears).set({ isActive: true }).where(eq(academicYears.id, id));
        res.json({ ok: true });
      } catch (error) {
        console.error('[PATCH /api/academic-years/:id/activate]', error);
        res.status(500).json({ error: 'Could not activate academic year schedule.' });
      }
    }
  );

  // Class-Level Fee Schedules (Strictly based on Director's Academic Year Schedule; Super Admin sets -> Director approves)
  app.post(
    '/api/fee-schedules',
    requireAuth,
    requireRole(['super_admin']),
    async (req: AuthRequest, res) => {
      try {
        const gradeLevel = cleanText(req.body?.gradeLevel, 32);
        const requestedYearId = cleanText(req.body?.academicYearId, 80);
        const semester = cleanText(req.body?.semester, 32);
        const semesterAmount = Number(req.body?.semesterAmount);

        if (!(VALID_GRADE_LEVELS as readonly string[]).includes(gradeLevel)) {
          res.status(400).json({ error: 'Choose a valid class level (Grade 9–12).' });
          return;
        }
        if (!(VALID_SEMESTERS as readonly string[]).includes(semester)) {
          res.status(400).json({ error: 'Choose a valid semester (Semester 1 or Semester 2).' });
          return;
        }
        if (!Number.isFinite(semesterAmount) || semesterAmount < 100 || semesterAmount > 1_000_000) {
          res.status(400).json({ error: 'Semester fee must be between ETB 100 and ETB 1,000,000.' });
          return;
        }

        // Resolve the Director's official academic year schedule from the database
        const yearRow = requestedYearId
          ? (
              await db
                .select()
                .from(academicYears)
                .where(eq(academicYears.id, requestedYearId))
                .limit(1)
            )[0]
          : (
              await db
                .select()
                .from(academicYears)
                .where(eq(academicYears.isActive, true))
                .limit(1)
            )[0];

        if (!yearRow) {
          res.status(400).json({
            error:
              'The Director must create and activate the Academic Year Schedule before setting class fees.',
          });
          return;
        }

        // Strictly derive dates, year label, and month count from the Director's schedule
        const academicYear = yearRow.academicYear;
        const startDate =
          semester === 'Semester 2' ? yearRow.sem2StartDate : yearRow.sem1StartDate;
        const endDate =
          semester === 'Semester 2' ? yearRow.sem2EndDate : yearRow.sem1EndDate;
        const monthsCount =
          semester === 'Semester 2' ? yearRow.sem2Months : yearRow.sem1Months;

        const roundedSemester = Math.round(semesterAmount * 100) / 100;
        const monthlyAmount = Math.round((roundedSemester / monthsCount) * 100) / 100;
        const newId = `fsched-${gradeLevel.toLowerCase().replace(/\s+/g, '')}-${academicYear.toLowerCase().replace(/[^a-z0-9]+/g, '')}-${semester.toLowerCase().replace(/\s+/g, '')}`;

        const [saved] = await db
          .insert(feeSchedules)
          .values({
            id: newId,
            academicYearId: yearRow.id,
            gradeLevel,
            academicYear,
            semester,
            semesterAmount: roundedSemester,
            monthsCount,
            monthlyAmount,
            startDate,
            endDate,
            status: 'Pending Approval',
            setByAccountId: req.actor!.id,
            setByName: req.actor!.fullName,
            approvedByAccountId: null,
            approvedByName: null,
            approvedAt: null,
            directorNote: '',
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [feeSchedules.gradeLevel, feeSchedules.academicYear, feeSchedules.semester],
            set: {
              academicYearId: yearRow.id,
              semesterAmount: roundedSemester,
              monthsCount,
              monthlyAmount,
              startDate,
              endDate,
              status: 'Pending Approval',
              setByAccountId: req.actor!.id,
              setByName: req.actor!.fullName,
              approvedByAccountId: null,
              approvedByName: null,
              approvedAt: null,
              directorNote: '',
              updatedAt: new Date(),
            },
          })
          .returning();

        res.status(201).json({ schedule: saved });
      } catch (error) {
        console.error('[POST /api/fee-schedules]', error);
        res.status(500).json({ error: 'Could not save class-level fee schedule.' });
      }
    }
  );

  // Strict separation of duties: only Director can approve or reject fee schedules
  app.patch(
    '/api/fee-schedules/:id/decision',
    requireAuth,
    requireRole(['director']),
    async (req: AuthRequest, res) => {
      try {
        const id = String(req.params.id);
        const decision = req.body?.decision;
        const note = cleanText(req.body?.note, 255);

        if (decision !== 'Approved' && decision !== 'Rejected') {
          res.status(400).json({ error: 'Decision must be Approved or Rejected.' });
          return;
        }

        const [existing] = await db
          .select()
          .from(feeSchedules)
          .where(eq(feeSchedules.id, id))
          .limit(1);

        if (!existing) {
          res.status(404).json({ error: 'Fee schedule not found.' });
          return;
        }

        const today = new Date().toISOString().slice(0, 10);
        const [updated] = await db
          .update(feeSchedules)
          .set({
            status: decision,
            approvedByAccountId: req.actor!.id,
            approvedByName: req.actor!.fullName,
            approvedAt: today,
            directorNote: note,
            updatedAt: new Date(),
          })
          .where(eq(feeSchedules.id, id))
          .returning();

        res.json({ schedule: updated });
      } catch (error) {
        console.error('[PATCH /api/fee-schedules/:id/decision]', error);
        res.status(500).json({ error: 'Could not record approval decision.' });
      }
    }
  );

  // Generate Full Semester or Monthly installment invoices strictly from an Approved schedule
  app.post(
    '/api/fees/generate',
    requireAuth,
    requireRole(['super_admin', 'secretary', 'student']),
    async (req: AuthRequest, res) => {
      try {
        const scheduleId = cleanText(req.body?.scheduleId, 120);
        const paymentPlan = req.body?.paymentPlan;
        const applyToGrade = req.body?.applyToGrade === true;
        const requestedStudentId = cleanText(req.body?.studentId, 80);
        const requestedDueDate = cleanText(req.body?.dueDate, 20);

        if (!scheduleId) {
          res.status(400).json({ error: 'Please select an approved class-level fee schedule.' });
          return;
        }
        if (paymentPlan !== 'Full Semester' && paymentPlan !== 'Monthly') {
          res.status(400).json({ error: 'Payment plan must be Full Semester or Monthly.' });
          return;
        }

        const [schedule] = await db
          .select()
          .from(feeSchedules)
          .where(eq(feeSchedules.id, scheduleId))
          .limit(1);

        if (!schedule) {
          res.status(404).json({ error: 'Fee schedule not found.' });
          return;
        }
        if (schedule.status !== 'Approved') {
          res.status(403).json({
            error: 'This class fee schedule must be approved by the Director before billing.',
          });
          return;
        }

        const startDueDate = /^\d{4}-\d{2}-\d{2}$/.test(requestedDueDate)
          ? requestedDueDate
          : /^\d{4}-\d{2}-\d{2}$/.test(schedule.startDate)
          ? schedule.startDate
          : new Date().toISOString().slice(0, 10);

        const actor = req.actor!;
        let targetStudents: (typeof students.$inferSelect)[] = [];

        if (actor.role === 'student') {
          const allOwn = await db.select().from(students);
          const own = allOwn.find(
            (s) =>
              (actor.linkedEntityId && s.id === actor.linkedEntityId) ||
              s.email.toLowerCase() === actor.email.toLowerCase()
          );
          if (!own) {
            res.status(404).json({ error: 'Your student profile was not found.' });
            return;
          }
          if (own.gradeLevel !== schedule.gradeLevel) {
            res.status(403).json({ error: 'You can only select fee plans for your own class level.' });
            return;
          }
          targetStudents = [own];
        } else if (applyToGrade) {
          targetStudents = await db
            .select()
            .from(students)
            .where(eq(students.gradeLevel, schedule.gradeLevel));
          if (targetStudents.length === 0) {
            res.status(400).json({
              error: `No enrolled students found in ${schedule.gradeLevel}.`,
            });
            return;
          }
        } else {
          if (!requestedStudentId) {
            res.status(400).json({ error: 'Please select a student or apply to the entire class level.' });
            return;
          }
          const [stu] = await db
            .select()
            .from(students)
            .where(eq(students.id, requestedStudentId))
            .limit(1);
          if (!stu) {
            res.status(404).json({ error: 'Student not found.' });
            return;
          }
          if (stu.gradeLevel !== schedule.gradeLevel) {
            res.status(400).json({
              error: `Selected student is in ${stu.gradeLevel}, not ${schedule.gradeLevel}.`,
            });
            return;
          }
          targetStudents = [stu];
        }

        const existingInvoices = await db
          .select({ studentId: feeInvoices.studentId })
          .from(feeInvoices)
          .where(eq(feeInvoices.scheduleId, schedule.id));
        const alreadyBilledStudentIds = new Set(existingInvoices.map((i) => i.studentId));

        const unbilledStudents = targetStudents.filter((s) => !alreadyBilledStudentIds.has(s.id));
        if (unbilledStudents.length === 0) {
          res.status(409).json({
            error:
              targetStudents.length === 1
                ? 'This student already has a payment plan generated for this semester.'
                : `All students in ${schedule.gradeLevel} already have bills for this semester.`,
          });
          return;
        }

        const [feeCountRow] = await db.select({ total: count() }).from(feeInvoices);
        let seq = 4401 + (feeCountRow?.total ?? 0);
        const nowTag = Date.now();
        const shortTag = String(nowTag).slice(-4);
        const rowsToInsert: (typeof feeInvoices.$inferInsert)[] = [];

        for (let sIdx = 0; sIdx < unbilledStudents.length; sIdx++) {
          const stu = unbilledStudents[sIdx];
          if (paymentPlan === 'Full Semester') {
            rowsToInsert.push({
              id: `fee-${nowTag}-${sIdx}-full`,
              invoiceNumber: `DB-${shortTag}-${seq++}-${sIdx}`,
              studentId: stu.id,
              scheduleId: schedule.id,
              gradeLevel: schedule.gradeLevel,
              academicYear: schedule.academicYear,
              term: schedule.semester,
              paymentPlan: 'Full Semester',
              installmentNumber: null,
              installmentLabel: 'Full Semester',
              amount: schedule.semesterAmount,
              dueDate: startDueDate,
              paidDate: null,
              status: 'Pending',
            });
          } else {
            const months = schedule.monthsCount;
            const baseMonthly = Math.floor((schedule.semesterAmount / months) * 100) / 100;
            let running = 0;
            for (let m = 1; m <= months; m++) {
              const amount =
                m === months
                  ? Math.round((schedule.semesterAmount - running) * 100) / 100
                  : baseMonthly;
              running = Math.round((running + amount) * 100) / 100;
              const ethDue = addEthiopianMonthsIso(startDueDate, m - 1);
              rowsToInsert.push({
                id: `fee-${nowTag}-${sIdx}-m${m}`,
                invoiceNumber: `DB-${shortTag}-${seq++}-${m}`,
                studentId: stu.id,
                scheduleId: schedule.id,
                gradeLevel: schedule.gradeLevel,
                academicYear: schedule.academicYear,
                term: schedule.semester,
                paymentPlan: 'Monthly',
                installmentNumber: m,
                installmentLabel: `${ethDue.monthName} ${ethDue.year} (${m}/${months})`,
                amount,
                dueDate: ethDue.iso,
                paidDate: null,
                status: 'Pending',
              });
            }
          }
        }

        await db.insert(feeInvoices).values(rowsToInsert);
        res.status(201).json({
          ok: true,
          studentsBilled: unbilledStudents.length,
          invoicesCreated: rowsToInsert.length,
        });
      } catch (error) {
        console.error('[POST /api/fees/generate]', error);
        res.status(500).json({ error: 'Could not generate fee invoices.' });
      }
    }
  );

  // Legacy per-student manual fee endpoint disabled to enforce Director-approved class schedules
  app.post(
    '/api/fees',
    requireAuth,
    requireRole(['super_admin', 'secretary']),
    (_req, res) => {
      res.status(400).json({
        error:
          'Fees must be set by class level and approved by the Director. Use an approved schedule to generate bills.',
      });
    }
  );

  app.patch(
    '/api/fees/:id/pay',
    requireAuth,
    requireRole(['super_admin', 'secretary']),
    async (req, res) => {
      try {
        const id = String(req.params.id);
        const [existing] = await db
          .select({ id: feeInvoices.id })
          .from(feeInvoices)
          .where(eq(feeInvoices.id, id))
          .limit(1);
        if (!existing) {
          res.status(404).json({ error: 'Fee invoice not found.' });
          return;
        }
        const today = new Date().toISOString().slice(0, 10);
        await db
          .update(feeInvoices)
          .set({ status: 'Paid', paidDate: today })
          .where(eq(feeInvoices.id, id));
        res.json({ ok: true, paidDate: today });
      } catch (error) {
        console.error('[PATCH /api/fees/:id/pay]', error);
        res.status(500).json({ error: 'Could not mark invoice paid.' });
      }
    }
  );

  // Announcements
  app.post(
    '/api/announcements',
    requireAuth,
    requireRole(['super_admin', 'director', 'secretary', 'teacher']),
    async (req: AuthRequest, res) => {
      try {
        const title = cleanText(req.body?.title, 160);
        const message = cleanText(req.body?.message, 1200);
        if (!title || !message) {
          res.status(400).json({ error: 'Title and message are required.' });
          return;
        }
        const row = {
          id: `ann-${Date.now()}`,
          title,
          message,
          audience: cleanText(req.body?.audience, 80) || 'All Teachers & Students',
          author: req.actor!.fullName,
          date:
            cleanText(req.body?.date, 30) ||
            new Date().toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            }),
        };
        await db.insert(announcements).values(row);
        res.status(201).json({ announcement: row });
      } catch (error) {
        console.error('[POST /api/announcements]', error);
        res.status(500).json({ error: 'Could not publish notice.' });
      }
    }
  );

  app.delete(
    '/api/announcements/:id',
    requireAuth,
    requireRole(['super_admin', 'director']),
    async (req, res) => {
      try {
        await db.delete(announcements).where(eq(announcements.id, String(req.params.id)));
        res.json({ ok: true });
      } catch (error) {
        console.error('[DELETE /api/announcements/:id]', error);
        res.status(500).json({ error: 'Could not delete notice.' });
      }
    }
  );

  // Ethiopian Holidays Sync
  app.patch(
    '/api/holidays/settings',
    requireAuth,
    requireRole(['super_admin', 'director']),
    async (req, res) => {
      try {
        const updates: Partial<typeof holidaySyncSettings.$inferInsert> = {};
        if (typeof req.body?.enabled === 'boolean') updates.enabled = req.body.enabled;
        if (typeof req.body?.autoMarkExcused === 'boolean') {
          updates.autoMarkExcused = req.body.autoMarkExcused;
        }
        await db
          .update(holidaySyncSettings)
          .set(updates)
          .where(eq(holidaySyncSettings.id, 'default'));
        res.json({ ok: true });
      } catch (error) {
        console.error('[PATCH /api/holidays/settings]', error);
        res.status(500).json({ error: 'Could not update holiday settings.' });
      }
    }
  );

  app.patch(
    '/api/holidays/:id',
    requireAuth,
    requireRole(['super_admin', 'director']),
    async (req, res) => {
      try {
        const id = String(req.params.id);
        const [existing] = await db
          .select()
          .from(ethiopianHolidays)
          .where(eq(ethiopianHolidays.id, id))
          .limit(1);
        if (!existing) {
          res.status(404).json({ error: 'Holiday not found.' });
          return;
        }
        await db
          .update(ethiopianHolidays)
          .set({ enabled: !existing.enabled })
          .where(eq(ethiopianHolidays.id, id));
        res.json({ ok: true, enabled: !existing.enabled });
      } catch (error) {
        console.error('[PATCH /api/holidays/:id]', error);
        res.status(500).json({ error: 'Could not update holiday.' });
      }
    }
  );

  app.post(
    '/api/holidays/sync',
    requireAuth,
    requireRole(['super_admin', 'director']),
    async (_req, res) => {
      try {
        const nowTime = new Date().toISOString().slice(11, 16);
        const lastSyncedAt = `${SCHOOL_TODAY_ISO} ${nowTime}`;
        for (const h of ETHIOPIAN_HOLIDAYS_2019_EC) {
          await db
            .insert(ethiopianHolidays)
            .values({
              id: h.id,
              name: h.name,
              localName: h.localName,
              date: h.date,
              ethiopianDate: h.ethiopianDate,
              category: h.category,
              tradition: h.tradition,
              isLunarEstimated: Boolean(h.isLunarEstimated),
              schoolClosed: h.schoolClosed,
              enabled: h.enabled,
              description: h.description,
            })
            .onConflictDoNothing();
        }
        await db
          .update(holidaySyncSettings)
          .set({ lastSyncedAt })
          .where(eq(holidaySyncSettings.id, 'default'));
        res.json({ ok: true, lastSyncedAt });
      } catch (error) {
        console.error('[POST /api/holidays/sync]', error);
        res.status(500).json({ error: 'Could not sync Ethiopian holidays.' });
      }
    }
  );

  // Director quick update
  app.patch(
    '/api/director',
    requireAuth,
    requireRole(['super_admin', 'director']),
    async (req: AuthRequest, res) => {
      try {
        const targetId = req.actor?.linkedEntityId;
        if (!targetId) {
          res.json({ ok: true });
          return;
        }
        const updates: Partial<typeof directors.$inferInsert> = {};
        if (typeof req.body?.fullName === 'string') updates.fullName = cleanText(req.body.fullName, 120);
        if (typeof req.body?.title === 'string') updates.title = cleanText(req.body.title, 120);
        if (typeof req.body?.email === 'string' && EMAIL_RE.test(normalizeEmail(req.body.email))) {
          updates.email = normalizeEmail(req.body.email);
        }
        if (typeof req.body?.phone === 'string') updates.phone = cleanText(req.body.phone, 40);
        if (typeof req.body?.office === 'string') updates.office = cleanText(req.body.office, 120);
        if (typeof req.body?.bio === 'string') updates.bio = cleanText(req.body.bio, 500);
        await db.update(directors).set(updates).where(eq(directors.id, targetId));
        res.json({ ok: true });
      } catch (error) {
        console.error('[PATCH /api/director]', error);
        res.status(500).json({ error: 'Could not update director details.' });
      }
    }
  );

  // Return 404 for unknown API paths
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Frontend middleware (Vite in dev, static dist in prod)
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Don Bosco School server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
