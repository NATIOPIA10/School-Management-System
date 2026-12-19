import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, count, eq, ne } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { ETHIOPIAN_HOLIDAYS_2019_EC, SCHOOL_TODAY_ISO } from './src/data/ethiopianHolidays.ts';
import { validateTeacherAssignmentForClass } from './src/data/ethiopianCurriculum.ts';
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
  buildTeacherScope,
  doesStudentBelongToClass,
  extractClassStream,
  extractGradeKey,
  extractSectionKey,
  isPreparatoryGrade,
  normalizeStudentStream,
  normalizeSubjectBase,
} from './src/lib/teacherScope.ts';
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
const VALID_STUDENT_STREAMS = ['Natural Science', 'Social Science'] as const;
const VALID_SEMESTERS = ['Semester 1', 'Semester 2'] as const;

function formatStudentAccountOffice(gradeLevel: string, section: string, stream: string): string {
  return stream ? `${gradeLevel} · ${stream} · ${section}` : `${gradeLevel} · ${section}`;
}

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

        if (linkedEntityId && role === 'student') {
          const [studentExists] = await db
            .select({ id: students.id })
            .from(students)
            .where(eq(students.id, linkedEntityId))
            .limit(1);
          if (!studentExists) {
            res.status(400).json({ error: 'Selected student record was not found.' });
            return;
          }
        } else if (linkedEntityId && role === 'teacher') {
          const [teacherExists] = await db
            .select({ id: teachers.id })
            .from(teachers)
            .where(eq(teachers.id, linkedEntityId))
            .limit(1);
          if (!teacherExists) {
            res.status(400).json({ error: 'Selected teacher record was not found.' });
            return;
          }
        } else if (linkedEntityId && role === 'parent') {
          const [parentExists] = await db
            .select({ id: parents.id })
            .from(parents)
            .where(eq(parents.id, linkedEntityId))
            .limit(1);
          if (!parentExists) {
            res.status(400).json({ error: 'Selected parent record was not found.' });
            return;
          }
        }

        // Optionally create a matching Student / Teacher / Parent profile record
        if (!linkedEntityId && createRecord) {
          if (role === 'student') {
            const newGradeLevel = cleanText(req.body?.gradeLevel, 32) || 'Grade 10';
            const newSection = cleanText(req.body?.section, 24) || '10-A';
            const newStream = isPreparatoryGrade(newGradeLevel)
              ? normalizeStudentStream(req.body?.stream)
              : '';
            if (isPreparatoryGrade(newGradeLevel) && !newStream) {
              res.status(400).json({
                error: 'Grade 11 and Grade 12 students must be assigned to Natural Science or Social Science.',
              });
              return;
            }
            const [stuCount] = await db.select({ total: count() }).from(students);
            const newId = `stu-${Date.now()}`;
            await db.insert(students).values({
              id: newId,
              studentCode: `DB-2026-0${101 + (stuCount?.total ?? 0)}`,
              fullName,
              email,
              gradeLevel: newGradeLevel,
              section: newSection,
              stream: newStream,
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

        const nextFullName =
          typeof req.body?.fullName === 'string'
            ? cleanText(req.body.fullName, 120)
            : target.fullName;
        if (!nextFullName) {
          res.status(400).json({ error: 'Full name cannot be empty.' });
          return;
        }
        if (typeof req.body?.fullName === 'string') {
          updates.fullName = nextFullName;
        }

        let nextEmail = target.email.toLowerCase();
        if (typeof req.body?.email === 'string') {
          const normalized = normalizeEmail(req.body.email);
          if (!EMAIL_RE.test(normalized)) {
            res.status(400).json({ error: 'Please enter a valid email address.' });
            return;
          }
          nextEmail = normalized;
          if (nextEmail !== target.email.toLowerCase()) {
            const [dupeAccount] = await db
              .select({ id: userAccounts.id })
              .from(userAccounts)
              .where(and(eq(userAccounts.email, nextEmail), ne(userAccounts.id, targetId)))
              .limit(1);
            if (dupeAccount) {
              res.status(409).json({ error: 'Another account already uses this email.' });
              return;
            }
            updates.email = nextEmail;
          }
        }

        if (typeof req.body?.phone === 'string') {
          updates.phone = cleanText(req.body.phone, 40);
        }
        if (typeof req.body?.title === 'string') {
          updates.title = cleanText(req.body.title, 100);
        }
        if (typeof req.body?.office === 'string') {
          updates.office = cleanText(req.body.office, 100);
        }
        if (typeof req.body?.bio === 'string') {
          updates.bio = cleanText(req.body.bio, 400);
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
        let nextRole: ActorRole = target.role as ActorRole;
        if (req.body?.role !== undefined && req.body.role !== target.role) {
          if (actor.role !== 'super_admin') {
            res.status(403).json({ error: 'Only the Super Admin can change user roles.' });
            return;
          }
          if (!isValidRole(req.body.role)) {
            res.status(400).json({ error: 'Invalid role specified.' });
            return;
          }
          if (target.id === actor.id && req.body.role !== 'super_admin') {
            res.status(400).json({ error: 'You cannot demote your own Super Admin account.' });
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
          nextRole = req.body.role;
        }

        const linkedDetails =
          req.body?.linkedDetails && typeof req.body.linkedDetails === 'object'
            ? req.body.linkedDetails
            : null;

        // Pre-validate linked domain email uniqueness & fields before committing
        const linkedId = target.linkedEntityId;
        if (linkedId && target.role === 'student') {
          if (nextEmail !== target.email.toLowerCase()) {
            const [dupe] = await db
              .select({ id: students.id })
              .from(students)
              .where(and(eq(students.email, nextEmail), ne(students.id, linkedId)))
              .limit(1);
            if (dupe) {
              res.status(409).json({ error: 'Another student already uses this email.' });
              return;
            }
          }
          if (
            linkedDetails?.gradeLevel !== undefined &&
            !(VALID_GRADE_LEVELS as readonly string[]).includes(String(linkedDetails.gradeLevel))
          ) {
            res.status(400).json({ error: 'Grade level must be Grade 9, 10, 11, or 12.' });
            return;
          }
          if (
            linkedDetails?.stream !== undefined &&
            String(linkedDetails.stream).trim() !== '' &&
            !(VALID_STUDENT_STREAMS as readonly string[]).includes(String(linkedDetails.stream))
          ) {
            res.status(400).json({ error: 'Stream must be Natural Science or Social Science.' });
            return;
          }
        } else if (linkedId && target.role === 'teacher') {
          if (nextEmail !== target.email.toLowerCase()) {
            const [dupe] = await db
              .select({ id: teachers.id })
              .from(teachers)
              .where(and(eq(teachers.email, nextEmail), ne(teachers.id, linkedId)))
              .limit(1);
            if (dupe) {
              res.status(409).json({ error: 'Another teacher already uses this email.' });
              return;
            }
          }
          if (
            linkedDetails?.teacherStatus !== undefined &&
            !['Active', 'Sabbatical'].includes(String(linkedDetails.teacherStatus))
          ) {
            res.status(400).json({ error: 'Teacher status must be Active or Sabbatical.' });
            return;
          }
        } else if (linkedId && target.role === 'parent') {
          if (nextEmail !== target.email.toLowerCase()) {
            const [dupe] = await db
              .select({ id: parents.id })
              .from(parents)
              .where(and(eq(parents.email, nextEmail), ne(parents.id, linkedId)))
              .limit(1);
            if (dupe) {
              res.status(409).json({ error: 'Another parent already uses this email.' });
              return;
            }
          }
        } else if (linkedId && target.role === 'director') {
          if (nextEmail !== target.email.toLowerCase()) {
            const [dupe] = await db
              .select({ id: directors.id })
              .from(directors)
              .where(and(eq(directors.email, nextEmail), ne(directors.id, linkedId)))
              .limit(1);
            if (dupe) {
              res.status(409).json({ error: 'Another director already uses this email.' });
              return;
            }
          }
        }

        const updated = await db.transaction(async (tx) => {
          const [savedAccount] = await tx
            .update(userAccounts)
            .set(updates)
            .where(eq(userAccounts.id, targetId))
            .returning();

          if (linkedId && target.role === 'student' && nextRole === 'student') {
            const studentUpdates: Partial<typeof students.$inferInsert> = {
              fullName: savedAccount.fullName,
              email: savedAccount.email,
            };
            if (linkedDetails) {
              if (typeof linkedDetails.studentCode === 'string' && linkedDetails.studentCode.trim()) {
                studentUpdates.studentCode = cleanText(linkedDetails.studentCode, 32);
              }
              if (typeof linkedDetails.gradeLevel === 'string') {
                studentUpdates.gradeLevel = cleanText(linkedDetails.gradeLevel, 32);
              }
              if (typeof linkedDetails.section === 'string' && linkedDetails.section.trim()) {
                studentUpdates.section = cleanText(linkedDetails.section, 24);
              }
              if (linkedDetails.stream !== undefined) {
                studentUpdates.stream = normalizeStudentStream(String(linkedDetails.stream));
              }
              if (typeof linkedDetails.guardianName === 'string' && linkedDetails.guardianName.trim()) {
                studentUpdates.guardianName = cleanText(linkedDetails.guardianName, 120);
              }
              if (typeof linkedDetails.guardianPhone === 'string' && linkedDetails.guardianPhone.trim()) {
                studentUpdates.guardianPhone = cleanText(linkedDetails.guardianPhone, 40);
              }
            }
            const [existingStu] = await tx
              .select({
                gradeLevel: students.gradeLevel,
                section: students.section,
                stream: students.stream,
              })
              .from(students)
              .where(eq(students.id, linkedId))
              .limit(1);
            const effectiveGrade = studentUpdates.gradeLevel ?? existingStu?.gradeLevel ?? '';
            const effectiveSection = studentUpdates.section ?? existingStu?.section ?? '';
            const effectiveStream = isPreparatoryGrade(effectiveGrade)
              ? studentUpdates.stream !== undefined
                ? studentUpdates.stream
                : normalizeStudentStream(existingStu?.stream)
              : '';
            if (!isPreparatoryGrade(effectiveGrade)) {
              studentUpdates.stream = '';
            }
            await tx.update(students).set(studentUpdates).where(eq(students.id, linkedId));
            await tx
              .update(userAccounts)
              .set({
                office: formatStudentAccountOffice(
                  effectiveGrade,
                  effectiveSection,
                  effectiveStream
                ),
              })
              .where(eq(userAccounts.id, savedAccount.id));
          } else if (linkedId && target.role === 'teacher' && nextRole === 'teacher') {
            const teacherUpdates: Partial<typeof teachers.$inferInsert> = {
              fullName: savedAccount.fullName,
              email: savedAccount.email,
              phone: savedAccount.phone || undefined,
              office: savedAccount.office,
              bio: savedAccount.bio,
            };
            if (linkedDetails) {
              if (typeof linkedDetails.department === 'string' && linkedDetails.department.trim()) {
                teacherUpdates.department = cleanText(linkedDetails.department, 80);
              }
              if (typeof linkedDetails.facultyCode === 'string' && linkedDetails.facultyCode.trim()) {
                teacherUpdates.facultyCode = cleanText(linkedDetails.facultyCode, 32);
              }
              if (
                typeof linkedDetails.teacherStatus === 'string' &&
                ['Active', 'Sabbatical'].includes(linkedDetails.teacherStatus)
              ) {
                teacherUpdates.status = linkedDetails.teacherStatus;
              }
            }
            await tx.update(teachers).set(teacherUpdates).where(eq(teachers.id, linkedId));
          } else if (linkedId && target.role === 'parent' && nextRole === 'parent') {
            const parentUpdates: Partial<typeof parents.$inferInsert> = {
              fullName: savedAccount.fullName,
              email: savedAccount.email,
              phone: savedAccount.phone || undefined,
              notes: savedAccount.bio,
            };
            if (linkedDetails) {
              if (typeof linkedDetails.relationship === 'string' && linkedDetails.relationship.trim()) {
                parentUpdates.relationship = cleanText(linkedDetails.relationship, 40);
              }
              if (typeof linkedDetails.address === 'string') {
                parentUpdates.address = cleanText(linkedDetails.address, 140) || 'Addis Ababa';
              }
              if (Array.isArray(linkedDetails.studentIds)) {
                const validIds = linkedDetails.studentIds
                  .filter((sid: unknown): sid is string => typeof sid === 'string' && sid.trim().length > 0)
                  .slice(0, 20);
                parentUpdates.studentIdsJson = JSON.stringify(Array.from(new Set(validIds)));
              }
            }
            await tx.update(parents).set(parentUpdates).where(eq(parents.id, linkedId));
          } else if (linkedId && target.role === 'director' && nextRole === 'director') {
            await tx
              .update(directors)
              .set({
                fullName: savedAccount.fullName,
                email: savedAccount.email,
                title: savedAccount.title || 'School Director',
                phone: savedAccount.phone,
                office: savedAccount.office,
                bio: savedAccount.bio,
              })
              .where(eq(directors.id, linkedId));
          }

          return savedAccount;
        });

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
    async (req: AuthRequest, res) => {
      try {
        const actor = req.actor!;
        if (!canActorCreateRole(actor.role, 'student')) {
          res.status(403).json({ error: 'You are not allowed to create student accounts.' });
          return;
        }

        const fullName = cleanText(req.body?.fullName, 120);
        const email = normalizeEmail(req.body?.email);
        const password = typeof req.body?.password === 'string' ? req.body.password : '';
        const rawParentEmail =
          typeof req.body?.parentEmail === 'string' ? normalizeEmail(req.body.parentEmail) : '';
        const parentPassword =
          typeof req.body?.parentPassword === 'string' ? req.body.parentPassword : '';

        if (!fullName || !EMAIL_RE.test(email)) {
          res.status(400).json({ error: 'Valid student name and email are required.' });
          return;
        }
        if (password.length < 8) {
          res.status(400).json({
            error: 'Student login password must be at least 8 characters.',
          });
          return;
        }
        if (rawParentEmail && !EMAIL_RE.test(rawParentEmail)) {
          res.status(400).json({ error: 'Please enter a valid parent email address.' });
          return;
        }
        if (parentPassword) {
          if (!canActorCreateRole(actor.role, 'parent')) {
            res.status(403).json({ error: 'You are not allowed to create parent accounts.' });
            return;
          }
          if (!rawParentEmail || !EMAIL_RE.test(rawParentEmail)) {
            res.status(400).json({
              error: 'Please enter a valid parent email address to create a parent login account.',
            });
            return;
          }
          if (rawParentEmail === email) {
            res.status(400).json({
              error: 'Parent email must be different from the student login email.',
            });
            return;
          }
          if (parentPassword.length < 8) {
            res.status(400).json({
              error: 'Parent login password must be at least 8 characters.',
            });
            return;
          }
        }

        const [[existingStudent], [existingAccount], existingParentAccountRows] =
          await Promise.all([
            db
              .select({ id: students.id })
              .from(students)
              .where(eq(students.email, email))
              .limit(1),
            db
              .select({ id: userAccounts.id })
              .from(userAccounts)
              .where(eq(userAccounts.email, email))
              .limit(1),
            parentPassword && rawParentEmail
              ? db
                  .select({ id: userAccounts.id })
                  .from(userAccounts)
                  .where(eq(userAccounts.email, rawParentEmail))
                  .limit(1)
              : Promise.resolve([]),
          ]);

        if (existingStudent) {
          res.status(409).json({ error: 'A student with this email is already enrolled.' });
          return;
        }
        if (existingAccount) {
          res.status(409).json({ error: 'An account with this email already exists.' });
          return;
        }
        if (existingParentAccountRows.length > 0) {
          res.status(409).json({
            error: 'A user account with this parent email already exists.',
          });
          return;
        }

        const gradeLevel = cleanText(req.body?.gradeLevel, 32) || 'Grade 10';
        if (!(VALID_GRADE_LEVELS as readonly string[]).includes(gradeLevel)) {
          res.status(400).json({ error: 'Grade level must be Grade 9, 10, 11, or 12.' });
          return;
        }
        const stream = isPreparatoryGrade(gradeLevel)
          ? normalizeStudentStream(req.body?.stream)
          : '';
        if (isPreparatoryGrade(gradeLevel) && !stream) {
          res.status(400).json({
            error: 'Please choose Natural Science or Social Science stream for Grade 11 and 12 students.',
          });
          return;
        }

        const nowTs = Date.now();
        const passwordHash = hashPassword(password);
        const parentPasswordHash = parentPassword ? hashPassword(parentPassword) : null;

        const result = await db.transaction(async (tx) => {
          const [stuCount] = await tx.select({ total: count() }).from(students);
          const newStudentId = `stu-${nowTs}`;
          const studentRow = {
            id: newStudentId,
            studentCode:
              cleanText(req.body?.studentCode, 32) ||
              `DB-2026-0${101 + (stuCount?.total ?? 0)}`,
            fullName,
            email,
            gradeLevel,
            section: cleanText(req.body?.section, 24) || '10-A',
            stream,
            guardianName: cleanText(req.body?.guardianName, 120) || 'Parent on file',
            guardianPhone: cleanText(req.body?.guardianPhone, 40) || '+251 911 000 000',
            enrollmentDate: cleanText(req.body?.enrollmentDate, 20) || SCHOOL_TODAY_ISO,
            gpa: Math.min(4, Math.max(0, Number(req.body?.gpa) || 3.5)),
            attendanceRate: 100,
            status: 'Active',
            bio: '',
          };

          await tx.insert(students).values(studentRow);

          const [createdAccount] = await tx
            .insert(userAccounts)
            .values({
              id: `acc-student-${nowTs}`,
              email,
              passwordHash,
              fullName,
              role: 'student',
              phone: studentRow.guardianPhone,
              title: 'Student',
              office: formatStudentAccountOffice(
                studentRow.gradeLevel,
                studentRow.section,
                studentRow.stream
              ),
              bio: '',
              linkedEntityId: newStudentId,
              isActive: true,
              createdByAccountId: actor.id,
            })
            .returning();

          const [parCount] = await tx.select({ total: count() }).from(parents);
          const parentEmailSlug =
            studentRow.guardianName.toLowerCase().replace(/[^a-z]+/g, '.') || 'parent';
          const resolvedParentEmail =
            rawParentEmail || `${parentEmailSlug}.${nowTs.toString().slice(-3)}@ethionet.et`;

          const [existingParent] = rawParentEmail
            ? await tx
                .select()
                .from(parents)
                .where(eq(parents.email, resolvedParentEmail))
                .limit(1)
            : [];

          let linkedParentId = `par-${nowTs}`;
          let linkedParentName = studentRow.guardianName;
          let linkedParentPhone = studentRow.guardianPhone;

          if (existingParent) {
            linkedParentId = existingParent.id;
            linkedParentName = existingParent.fullName || studentRow.guardianName;
            linkedParentPhone = existingParent.phone || studentRow.guardianPhone;
            let parsedStudentIds: string[] = [];
            try {
              const rawIds = JSON.parse(existingParent.studentIdsJson);
              if (Array.isArray(rawIds)) {
                parsedStudentIds = rawIds.filter((id): id is string => typeof id === 'string');
              }
            } catch {
              parsedStudentIds = [];
            }
            if (!parsedStudentIds.includes(newStudentId)) {
              parsedStudentIds.push(newStudentId);
            }
            await tx
              .update(parents)
              .set({ studentIdsJson: JSON.stringify(parsedStudentIds) })
              .where(eq(parents.id, existingParent.id));
          } else {
            await tx
              .insert(parents)
              .values({
                id: linkedParentId,
                parentCode: `DB-P${101 + (parCount?.total ?? 0)}`,
                fullName: studentRow.guardianName,
                relationship: 'Guardian',
                email: resolvedParentEmail,
                phone: studentRow.guardianPhone,
                address: 'Addis Ababa',
                studentIdsJson: JSON.stringify([newStudentId]),
                notes: '',
              })
              .onConflictDoNothing();
          }

          let createdParentAccount: typeof userAccounts.$inferSelect | null = null;
          if (parentPasswordHash && rawParentEmail) {
            const [parentAcc] = await tx
              .insert(userAccounts)
              .values({
                id: `acc-parent-${nowTs}`,
                email: rawParentEmail,
                passwordHash: parentPasswordHash,
                fullName: linkedParentName,
                role: 'parent',
                phone: linkedParentPhone,
                title: 'Parent / Guardian',
                office: studentRow.fullName,
                bio: '',
                linkedEntityId: linkedParentId,
                isActive: true,
                createdByAccountId: actor.id,
              })
              .returning();
            createdParentAccount = parentAcc ?? null;
          }

          return { studentRow, createdAccount, createdParentAccount };
        });

        res.status(201).json({
          student: result.studentRow,
          account: toPublicUserAccount(result.createdAccount),
          parentAccount: result.createdParentAccount
            ? toPublicUserAccount(result.createdParentAccount)
            : null,
        });
      } catch (error) {
        console.error('[POST /api/students]', error);
        res.status(500).json({ error: 'Could not enroll student and create account.' });
      }
    }
  );

  app.patch(
    '/api/students/:id',
    requireAuth,
    requireRole(['super_admin', 'secretary']),
    async (req: AuthRequest, res) => {
      try {
        const studentId = String(req.params.id);
        const [existing] = await db
          .select()
          .from(students)
          .where(eq(students.id, studentId))
          .limit(1);
        if (!existing) {
          res.status(404).json({ error: 'Student not found.' });
          return;
        }

        const studentCode =
          typeof req.body?.studentCode === 'string' && req.body.studentCode.trim()
            ? cleanText(req.body.studentCode, 32)
            : existing.studentCode;
        const fullName =
          typeof req.body?.fullName === 'string'
            ? cleanText(req.body.fullName, 120)
            : existing.fullName;
        const email =
          typeof req.body?.email === 'string'
            ? normalizeEmail(req.body.email)
            : existing.email.toLowerCase();
        const gradeLevel =
          typeof req.body?.gradeLevel === 'string'
            ? cleanText(req.body.gradeLevel, 32)
            : existing.gradeLevel;
        const section =
          typeof req.body?.section === 'string'
            ? cleanText(req.body.section, 24)
            : existing.section;
        const stream = isPreparatoryGrade(gradeLevel)
          ? req.body?.stream !== undefined
            ? normalizeStudentStream(String(req.body.stream))
            : normalizeStudentStream(existing.stream)
          : '';
        const guardianName =
          typeof req.body?.guardianName === 'string'
            ? cleanText(req.body.guardianName, 120)
            : existing.guardianName;
        const guardianPhone =
          typeof req.body?.guardianPhone === 'string'
            ? cleanText(req.body.guardianPhone, 40)
            : existing.guardianPhone;
        const gpa =
          req.body?.gpa !== undefined
            ? Math.min(4, Math.max(0, Number(req.body.gpa) || 0))
            : existing.gpa;
        const status =
          typeof req.body?.status === 'string' ? req.body.status : existing.status;
        const newPassword =
          typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

        if (!fullName || !EMAIL_RE.test(email)) {
          res.status(400).json({ error: 'Valid student name and email are required.' });
          return;
        }
        if (!(VALID_GRADE_LEVELS as readonly string[]).includes(gradeLevel)) {
          res.status(400).json({ error: 'Grade level must be Grade 9, 10, 11, or 12.' });
          return;
        }
        if (isPreparatoryGrade(gradeLevel) && !stream) {
          res.status(400).json({
            error: 'Please choose Natural Science or Social Science stream for Grade 11 and 12 students.',
          });
          return;
        }
        if (!['Active', 'On Leave', 'Graduated'].includes(status)) {
          res.status(400).json({ error: 'Invalid status.' });
          return;
        }
        if (newPassword && newPassword.length < 8) {
          res.status(400).json({
            error: 'New login password must be at least 8 characters.',
          });
          return;
        }

        const [linkedAccount] = await db
          .select()
          .from(userAccounts)
          .where(
            and(
              eq(userAccounts.role, 'student'),
              eq(userAccounts.linkedEntityId, studentId)
            )
          )
          .limit(1);

        if (email !== existing.email.toLowerCase()) {
          const [dupeStudent] = await db
            .select({ id: students.id })
            .from(students)
            .where(and(eq(students.email, email), ne(students.id, studentId)))
            .limit(1);
          if (dupeStudent) {
            res.status(409).json({ error: 'Another student already uses this email.' });
            return;
          }

          const [dupeAccount] = await db
            .select({ id: userAccounts.id })
            .from(userAccounts)
            .where(
              linkedAccount
                ? and(eq(userAccounts.email, email), ne(userAccounts.id, linkedAccount.id))
                : eq(userAccounts.email, email)
            )
            .limit(1);
          if (dupeAccount) {
            res.status(409).json({ error: 'Another account already uses this email.' });
            return;
          }
        }

        let accountSynced = Boolean(linkedAccount);
        let accountCreated = false;

        await db.transaction(async (tx) => {
          await tx
            .update(students)
            .set({
              studentCode,
              fullName,
              email,
              gradeLevel,
              section: section || existing.section,
              stream,
              guardianName: guardianName || existing.guardianName,
              guardianPhone: guardianPhone || existing.guardianPhone,
              gpa,
              status,
            })
            .where(eq(students.id, studentId));

          const accountOffice = formatStudentAccountOffice(
            gradeLevel,
            section || existing.section,
            stream
          );

          if (linkedAccount) {
            const accountUpdates: Partial<typeof userAccounts.$inferInsert> = {
              fullName,
              email,
              phone: guardianPhone || linkedAccount.phone,
              office: accountOffice,
            };
            if (newPassword) {
              accountUpdates.passwordHash = hashPassword(newPassword);
            }
            await tx
              .update(userAccounts)
              .set(accountUpdates)
              .where(eq(userAccounts.id, linkedAccount.id));
          } else if (newPassword) {
            await tx.insert(userAccounts).values({
              id: `acc-student-${Date.now()}`,
              email,
              passwordHash: hashPassword(newPassword),
              fullName,
              role: 'student',
              phone: guardianPhone || existing.guardianPhone,
              title: 'Student',
              office: accountOffice,
              bio: '',
              linkedEntityId: studentId,
              isActive: true,
              createdByAccountId: req.actor!.id,
            });
            accountSynced = true;
            accountCreated = true;
          }
        });

        res.json({ ok: true, accountSynced, accountCreated });
      } catch (error) {
        console.error('[PATCH /api/students/:id]', error);
        res.status(500).json({ error: 'Could not update student details.' });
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
    async (req: AuthRequest, res) => {
      try {
        const actor = req.actor!;
        const fullName = cleanText(req.body?.fullName, 120);
        const email = normalizeEmail(req.body?.email);
        const password = typeof req.body?.password === 'string' ? req.body.password : '';
        const shouldCreateAccount = canActorCreateRole(actor.role, 'teacher');

        if (!fullName || !EMAIL_RE.test(email)) {
          res.status(400).json({ error: 'Valid teacher name and email are required.' });
          return;
        }
        if (shouldCreateAccount && password.length < 8) {
          res.status(400).json({
            error: 'Teacher login password must be at least 8 characters.',
          });
          return;
        }

        const [[existingTeacher], existingAccountRows] = await Promise.all([
          db
            .select({ id: teachers.id })
            .from(teachers)
            .where(eq(teachers.email, email))
            .limit(1),
          shouldCreateAccount
            ? db
                .select({ id: userAccounts.id })
                .from(userAccounts)
                .where(eq(userAccounts.email, email))
                .limit(1)
            : Promise.resolve([]),
        ]);

        if (existingTeacher) {
          res.status(409).json({ error: 'A teacher with this email already exists.' });
          return;
        }
        if (existingAccountRows.length > 0) {
          res.status(409).json({ error: 'An account with this email already exists.' });
          return;
        }

        const nowTs = Date.now();
        const passwordHash = shouldCreateAccount ? hashPassword(password) : null;

        const result = await db.transaction(async (tx) => {
          const [tchCount] = await tx.select({ total: count() }).from(teachers);
          const newTeacher = {
            id: `tch-${nowTs}`,
            facultyCode:
              cleanText(req.body?.facultyCode, 32) || `DB-T${101 + (tchCount?.total ?? 0)}`,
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
          await tx.insert(teachers).values(newTeacher);

          let createdAccount: typeof userAccounts.$inferSelect | null = null;
          if (shouldCreateAccount && passwordHash) {
            const [acc] = await tx
              .insert(userAccounts)
              .values({
                id: `acc-teacher-${nowTs}`,
                email,
                passwordHash,
                fullName,
                role: 'teacher',
                phone: newTeacher.phone,
                title: 'Teacher',
                office: newTeacher.office || 'Staff Room',
                bio: newTeacher.bio,
                linkedEntityId: newTeacher.id,
                isActive: true,
                createdByAccountId: actor.id,
              })
              .returning();
            createdAccount = acc ?? null;
          }

          return { newTeacher, createdAccount };
        });

        res.status(201).json({
          teacher: result.newTeacher,
          account: result.createdAccount
            ? toPublicUserAccount(result.createdAccount)
            : null,
          accountPendingSuperAdmin: !shouldCreateAccount,
        });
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
        const teacherId = cleanText(req.body?.teacherId, 80);
        if (teacherId) {
          const [[teacherRow], existingClasses] = await Promise.all([
            db
              .select({
                id: teachers.id,
                fullName: teachers.fullName,
                department: teachers.department,
              })
              .from(teachers)
              .where(eq(teachers.id, teacherId))
              .limit(1),
            db
              .select({
                id: schoolClasses.id,
                code: schoolClasses.code,
                name: schoolClasses.name,
                teacherId: schoolClasses.teacherId,
              })
              .from(schoolClasses),
          ]);
          if (!teacherRow) {
            res.status(400).json({ error: 'Selected teacher does not exist.' });
            return;
          }
          const validation = validateTeacherAssignmentForClass(
            teacherRow,
            { code, name },
            existingClasses
          );
          if (!validation.ok) {
            res.status(400).json({ error: validation.reason });
            return;
          }
        }
        const [existingCode] = await db
          .select({ id: schoolClasses.id })
          .from(schoolClasses)
          .where(eq(schoolClasses.code, code))
          .limit(1);
        if (existingCode) {
          res.status(409).json({ error: `A class with code ${code} already exists.` });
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
          teacherId,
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

  app.post(
    '/api/classes/bulk',
    requireAuth,
    requireRole(['super_admin', 'director']),
    async (req, res) => {
      try {
        const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
        if (rawItems.length === 0) {
          res.status(400).json({ error: 'Select at least one class to add this subject to.' });
          return;
        }
        if (rawItems.length > 24) {
          res.status(400).json({ error: 'You can add up to 24 classes at one time.' });
          return;
        }

        const [existingClasses, allTeachers] = await Promise.all([
          db
            .select({
              id: schoolClasses.id,
              code: schoolClasses.code,
              name: schoolClasses.name,
              teacherId: schoolClasses.teacherId,
            })
            .from(schoolClasses),
          db
            .select({
              id: teachers.id,
              fullName: teachers.fullName,
              department: teachers.department,
            })
            .from(teachers),
        ]);

        const teacherMap = new Map(allTeachers.map((t) => [t.id, t]));
        const seenCodes = new Set(existingClasses.map((c) => c.code.trim().toUpperCase()));
        const validationPool = [...existingClasses];

        const nowTs = Date.now();
        const toInsert: Array<typeof schoolClasses.$inferInsert> = [];
        const skipped: Array<{ code: string; reason: string }> = [];

        for (let i = 0; i < rawItems.length; i += 1) {
          const item = rawItems[i];
          const code = cleanText(item?.code, 32).toUpperCase();
          const name = cleanText(item?.name, 140);
          const teacherId = cleanText(item?.teacherId, 80);

          if (!code || !name) {
            skipped.push({ code: code || `#${i + 1}`, reason: 'Missing class code or subject name.' });
            continue;
          }
          if (seenCodes.has(code)) {
            skipped.push({ code, reason: 'Already exists.' });
            continue;
          }

          if (teacherId) {
            const teacherRow = teacherMap.get(teacherId);
            if (!teacherRow) {
              res.status(400).json({ error: 'Selected teacher does not exist.' });
              return;
            }
            const validation = validateTeacherAssignmentForClass(
              teacherRow,
              { code, name },
              validationPool
            );
            if (!validation.ok) {
              res.status(400).json({ error: validation.reason });
              return;
            }
          }

          const newId = `cls-${nowTs}-${i + 1}`;
          const row: typeof schoolClasses.$inferInsert = {
            id: newId,
            code,
            name,
            topic: cleanText(item?.topic, 160) || 'Core Curriculum',
            gradeLevel: cleanText(item?.gradeLevel, 80) || 'High School · Grade 9 (Sec A)',
            room: cleanText(item?.room, 80) || 'Room 101',
            schedule: 'Pending Registrar',
            timeSlot: 'Not scheduled yet',
            teacherId,
            capacity: Math.max(1, Number(item?.capacity) || 35),
            enrolledCount: Math.max(0, Number(item?.enrolledCount) || 25),
            progress: Math.min(100, Math.max(0, Number(item?.progress) || 0)),
            color: ['blue', 'emerald', 'violet', 'amber'].includes(item?.color)
              ? item.color
              : 'emerald',
          };
          seenCodes.add(code);
          toInsert.push(row);
          validationPool.push({ id: newId, code, name, teacherId });
        }

        if (toInsert.length > 0) {
          await db.transaction(async (tx) => {
            await tx.insert(schoolClasses).values(toInsert);
          });
        }

        res.status(201).json({
          created: toInsert,
          createdCount: toInsert.length,
          skipped,
        });
      } catch (error) {
        console.error('[POST /api/classes/bulk]', error);
        res.status(500).json({ error: 'Could not add subject to the selected classes.' });
      }
    }
  );

  async function loadTeacherScopeForActor(actor: AuthRequest['actor']) {
    const [teacherRows, classRows, scheduleRows, studentRows] = await Promise.all([
      db.select({ id: teachers.id, email: teachers.email }).from(teachers),
      db.select().from(schoolClasses),
      db
        .select({
          classId: classSchedules.classId,
          teacherId: classSchedules.teacherId,
        })
        .from(classSchedules),
      db.select().from(students),
    ]);
    return buildTeacherScope(
      actor!,
      teacherRows,
      classRows.map((c) => ({
        ...c,
        color: c.color as 'blue' | 'emerald' | 'violet' | 'amber',
      })),
      scheduleRows,
      studentRows.map((s) => ({
        ...s,
        stream: normalizeStudentStream(s.stream),
        status: s.status as 'Active' | 'On Leave' | 'Graduated',
      }))
    );
  }

  app.patch(
    '/api/classes/:id',
    requireAuth,
    requireRole(['super_admin', 'director', 'teacher']),
    async (req: AuthRequest, res) => {
      try {
        const classId = String(req.params.id);

        if (req.actor!.role === 'teacher') {
          const scope = await loadTeacherScopeForActor(req.actor);
          if (!scope.canAccessClass(classId)) {
            res.status(403).json({ error: 'You can only update classes assigned to you.' });
            return;
          }
        }

        const updates: Partial<typeof schoolClasses.$inferInsert> = {};

        if (req.body?.progress !== undefined) {
          updates.progress = Math.min(100, Math.max(0, Number(req.body.progress) || 0));
        }

        // Only Super Admin & Director can edit class details; day & time stay strictly Registrar-owned
        if (['super_admin', 'director'].includes(req.actor!.role)) {
          const [existingClass] = await db
            .select()
            .from(schoolClasses)
            .where(eq(schoolClasses.id, classId))
            .limit(1);
          if (!existingClass) {
            res.status(404).json({ error: 'Class not found.' });
            return;
          }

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

          const affectsTeacherSubject =
            updates.code !== undefined ||
            updates.name !== undefined ||
            updates.teacherId !== undefined;
          const nextTeacherId = updates.teacherId ?? existingClass.teacherId;
          const nextCode = updates.code ?? existingClass.code;
          const nextName = updates.name ?? existingClass.name;

          if (affectsTeacherSubject && nextTeacherId) {
            const [[teacherRow], existingClasses] = await Promise.all([
              db
                .select({
                  id: teachers.id,
                  fullName: teachers.fullName,
                  department: teachers.department,
                })
                .from(teachers)
                .where(eq(teachers.id, nextTeacherId))
                .limit(1),
              db
                .select({
                  id: schoolClasses.id,
                  code: schoolClasses.code,
                  name: schoolClasses.name,
                  teacherId: schoolClasses.teacherId,
                })
                .from(schoolClasses),
            ]);
            if (!teacherRow) {
              res.status(400).json({ error: 'Selected teacher does not exist.' });
              return;
            }
            const validation = validateTeacherAssignmentForClass(
              teacherRow,
              { code: nextCode, name: nextName },
              existingClasses,
              classId
            );
            if (!validation.ok) {
              res.status(400).json({ error: validation.reason });
              return;
            }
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

        const [[teacherRow], allClasses] = await Promise.all([
          db
            .select({
              id: teachers.id,
              fullName: teachers.fullName,
              department: teachers.department,
            })
            .from(teachers)
            .where(eq(teachers.id, teacherId))
            .limit(1),
          db
            .select({
              id: schoolClasses.id,
              code: schoolClasses.code,
              name: schoolClasses.name,
              teacherId: schoolClasses.teacherId,
            })
            .from(schoolClasses),
        ]);
        if (!teacherRow) {
          res.status(400).json({ error: 'Selected teacher does not exist.' });
          return;
        }
        const subjectCheck = validateTeacherAssignmentForClass(
          teacherRow,
          { code: classRow.code, name: classRow.name },
          allClasses,
          classRow.id
        );
        if (!subjectCheck.ok) {
          res.status(400).json({ error: subjectCheck.reason });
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
        const [[teacherRow], allClasses] = await Promise.all([
          db
            .select({
              id: teachers.id,
              fullName: teachers.fullName,
              department: teachers.department,
            })
            .from(teachers)
            .where(eq(teachers.id, teacherId))
            .limit(1),
          db
            .select({
              id: schoolClasses.id,
              code: schoolClasses.code,
              name: schoolClasses.name,
              teacherId: schoolClasses.teacherId,
            })
            .from(schoolClasses),
        ]);
        if (!teacherRow) {
          res.status(400).json({ error: 'Selected teacher does not exist.' });
          return;
        }
        const subjectCheck = validateTeacherAssignmentForClass(
          teacherRow,
          { code: classRow.code, name: classRow.name },
          allClasses,
          classRow.id
        );
        if (!subjectCheck.ok) {
          res.status(400).json({ error: subjectCheck.reason });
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

  // Automatic conflict-free weekly schedule builder (Registrar / secretary only)
  const AUTO_PERIOD_TIMES: ReadonlyArray<{ period: number; startTime: string; endTime: string }> = [
    { period: 1, startTime: '08:30', endTime: '09:15' },
    { period: 2, startTime: '09:15', endTime: '10:00' },
    { period: 3, startTime: '10:15', endTime: '11:00' },
    { period: 4, startTime: '11:00', endTime: '11:45' },
    { period: 5, startTime: '13:00', endTime: '13:45' },
    { period: 6, startTime: '13:45', endTime: '14:30' },
    { period: 7, startTime: '14:30', endTime: '15:15' },
    { period: 8, startTime: '15:15', endTime: '16:00' },
  ];

  app.post(
    '/api/weekly-schedule/auto-assign',
    requireAuth,
    requireRole(['secretary']),
    async (req: AuthRequest, res) => {
      try {
        const periodsPerClass = Math.min(
          5,
          Math.max(1, Math.floor(Number(req.body?.periodsPerClass) || 2))
        );
        const onlyUnscheduled =
          req.body?.onlyUnscheduled !== undefined ? Boolean(req.body.onlyUnscheduled) : true;
        const autoAssignTeachers =
          req.body?.autoAssignTeachers !== undefined
            ? Boolean(req.body.autoAssignTeachers)
            : true;

        const [allClassRows, allTeacherRows, existingSlots, activeYearRows] = await Promise.all([
          db.select().from(schoolClasses),
          db
            .select({
              id: teachers.id,
              fullName: teachers.fullName,
              department: teachers.department,
            })
            .from(teachers),
          db.select().from(classSchedules),
          db
            .select({ id: academicYears.id })
            .from(academicYears)
            .where(eq(academicYears.isActive, true))
            .limit(1),
        ]);

        const activeYearId = activeYearRows[0]?.id ?? null;
        const teacherMap = new Map(allTeacherRows.map((t) => [t.id, t]));
        const workingClasses = allClassRows.map((c) => ({ ...c }));
        const classById = new Map(workingClasses.map((c) => [c.id, c]));

        const teacherBusy = new Set<string>();
        const classBusy = new Set<string>();
        const roomBusy = new Set<string>();
        const cohortBusy = new Set<string>();
        const teacherLoad = new Map<string, number>();
        const teacherClassCount = new Map<string, number>();
        const existingCountByClass = new Map<string, number>();
        const classDaysUsed = new Map<string, Set<string>>();
        const classPeriodsUsed = new Map<string, Set<number>>();
        const dayLoad = new Map<string, number>();

        const shuffle = <T,>(items: readonly T[]): T[] => {
          const copy = [...items];
          for (let i = copy.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
          }
          return copy;
        };

        // Separate Natural Science & Social Science student cohorts in Grades 11–12;
        // Common classes occupy both streams for that grade-section.
        const getCohortKeys = (gradeLevel: string, code: string): string[] => {
          const g = extractGradeKey(gradeLevel);
          const s = extractSectionKey(gradeLevel);
          if (!g || !s) return [];
          if (g === 'grade-11' || g === 'grade-12') {
            const st = extractClassStream(gradeLevel, code);
            if (st === 'Natural Science') return [`${g}|${s}|natural`];
            if (st === 'Social Science') return [`${g}|${s}|social`];
            return [`${g}|${s}|natural`, `${g}|${s}|social`];
          }
          return [`${g}|${s}`];
        };

        for (const cls of workingClasses) {
          if (cls.teacherId) {
            teacherClassCount.set(
              cls.teacherId,
              (teacherClassCount.get(cls.teacherId) ?? 0) + 1
            );
          }
        }

        for (const slot of existingSlots) {
          teacherBusy.add(`${slot.teacherId}|${slot.dayOfWeek}|${slot.periodNumber}`);
          classBusy.add(`${slot.classId}|${slot.dayOfWeek}|${slot.periodNumber}`);
          if (slot.room) {
            roomBusy.add(`${slot.room.trim().toLowerCase()}|${slot.dayOfWeek}|${slot.periodNumber}`);
          }
          const cls = classById.get(slot.classId);
          if (cls) {
            for (const cohort of getCohortKeys(cls.gradeLevel, cls.code)) {
              cohortBusy.add(`${cohort}|${slot.dayOfWeek}|${slot.periodNumber}`);
            }
          }
          teacherLoad.set(slot.teacherId, (teacherLoad.get(slot.teacherId) ?? 0) + 1);
          existingCountByClass.set(
            slot.classId,
            (existingCountByClass.get(slot.classId) ?? 0) + 1
          );
          if (!classDaysUsed.has(slot.classId)) classDaysUsed.set(slot.classId, new Set());
          classDaysUsed.get(slot.classId)!.add(slot.dayOfWeek);
          if (!classPeriodsUsed.has(slot.classId)) classPeriodsUsed.set(slot.classId, new Set());
          classPeriodsUsed.get(slot.classId)!.add(slot.periodNumber);
          dayLoad.set(slot.dayOfWeek, (dayLoad.get(slot.dayOfWeek) ?? 0) + 1);
        }

        const newSlots: Array<typeof classSchedules.$inferInsert> = [];
        const classTeacherUpdates: Array<{ classId: string; teacherId: string }> = [];
        const touchedClassIds = new Set<string>();
        const skippedClasses: Array<{ code: string; name: string; reason: string }> = [];
        const nowTs = Date.now();
        let seq = 0;

        for (const cls of shuffle(workingClasses)) {
          const currentCount = existingCountByClass.get(cls.id) ?? 0;
          if (onlyUnscheduled && currentCount > 0) continue;

          const needed = Math.max(0, periodsPerClass - currentCount);
          if (needed === 0) continue;

          let assignedTeacher = cls.teacherId ? teacherMap.get(cls.teacherId) : undefined;
          if (assignedTeacher) {
            const check = validateTeacherAssignmentForClass(
              assignedTeacher,
              { code: cls.code, name: cls.name },
              workingClasses,
              cls.id
            );
            if (!check.ok) {
              skippedClasses.push({
                code: cls.code,
                name: cls.name,
                reason: check.reason ?? 'Assigned teacher department does not match this subject.',
              });
              continue;
            }
          } else if (autoAssignTeachers) {
            const eligible = shuffle(
              allTeacherRows.filter(
                (t) =>
                  validateTeacherAssignmentForClass(
                    t,
                    { code: cls.code, name: cls.name },
                    workingClasses,
                    cls.id
                  ).ok
              )
            ).sort(
              (a, b) =>
                (teacherLoad.get(a.id) ?? 0) - (teacherLoad.get(b.id) ?? 0) ||
                (teacherClassCount.get(a.id) ?? 0) - (teacherClassCount.get(b.id) ?? 0)
            );

            if (eligible.length === 0) {
              skippedClasses.push({
                code: cls.code,
                name: cls.name,
                reason: 'No matching-department teacher is available for this subject.',
              });
              continue;
            }

            assignedTeacher = eligible[0];
            cls.teacherId = assignedTeacher.id;
            teacherClassCount.set(
              assignedTeacher.id,
              (teacherClassCount.get(assignedTeacher.id) ?? 0) + 1
            );
            classTeacherUpdates.push({ classId: cls.id, teacherId: assignedTeacher.id });
          } else {
            skippedClasses.push({
              code: cls.code,
              name: cls.name,
              reason: 'No teacher assigned yet.',
            });
            continue;
          }

          const room = (cls.room || 'Main Block').trim();
          const roomLower = room.toLowerCase();
          const cohorts = getCohortKeys(cls.gradeLevel, cls.code);
          if (!classDaysUsed.has(cls.id)) classDaysUsed.set(cls.id, new Set());
          const usedDays = classDaysUsed.get(cls.id)!;
          if (!classPeriodsUsed.has(cls.id)) classPeriodsUsed.set(cls.id, new Set());
          const usedPeriods = classPeriodsUsed.get(cls.id)!;

          let placed = 0;
          for (const allowSameDay of [false, true]) {
            if (placed >= needed) break;
            // Shuffle days first so equal-load days are chosen randomly, not Mon -> Fri sequentially
            const candidateDays = shuffle(SCHEDULE_DAYS).sort(
              (a, b) => (dayLoad.get(a) ?? 0) - (dayLoad.get(b) ?? 0)
            );
            for (const day of candidateDays) {
              if (placed >= needed) break;
              if (!allowSameDay && usedDays.has(day)) continue;
              // Pick a random period, preferring periods this subject hasn't already used on another day
              const shuffledPeriods = shuffle(AUTO_PERIOD_TIMES);
              const candidatePeriods = [
                ...shuffledPeriods.filter((p) => !usedPeriods.has(p.period)),
                ...shuffledPeriods.filter((p) => usedPeriods.has(p.period)),
              ];
              for (const pMeta of candidatePeriods) {
                if (placed >= needed) break;
                const tKey = `${assignedTeacher.id}|${day}|${pMeta.period}`;
                const cKey = `${cls.id}|${day}|${pMeta.period}`;
                const rKey = `${roomLower}|${day}|${pMeta.period}`;
                const cohortKeys = cohorts.map((c) => `${c}|${day}|${pMeta.period}`);

                if (teacherBusy.has(tKey) || classBusy.has(cKey) || roomBusy.has(rKey)) {
                  continue;
                }
                if (cohortKeys.some((ck) => cohortBusy.has(ck))) {
                  continue;
                }

                teacherBusy.add(tKey);
                classBusy.add(cKey);
                roomBusy.add(rKey);
                for (const ck of cohortKeys) cohortBusy.add(ck);
                usedDays.add(day);
                usedPeriods.add(pMeta.period);
                teacherLoad.set(
                  assignedTeacher.id,
                  (teacherLoad.get(assignedTeacher.id) ?? 0) + 1
                );
                dayLoad.set(day, (dayLoad.get(day) ?? 0) + 1);

                seq += 1;
                newSlots.push({
                  id: `wsched-${nowTs}-${seq}`,
                  classId: cls.id,
                  teacherId: assignedTeacher.id,
                  dayOfWeek: day,
                  periodNumber: pMeta.period,
                  startTime: pMeta.startTime,
                  endTime: pMeta.endTime,
                  room,
                  academicYearId: activeYearId,
                  createdByAccountId: req.actor!.id,
                  createdByName: req.actor!.fullName,
                  updatedAt: new Date(),
                });
                touchedClassIds.add(cls.id);
                placed += 1;
                if (!allowSameDay) break;
              }
            }
          }

          if (placed < needed) {
            skippedClasses.push({
              code: cls.code,
              name: cls.name,
              reason:
                placed === 0
                  ? 'No conflict-free time slot found on the timetable.'
                  : `Scheduled ${placed} of ${needed} periods (no more free slots).`,
            });
          }
        }

        if (newSlots.length > 0 || classTeacherUpdates.length > 0) {
          await db.transaction(async (tx) => {
            for (const upd of classTeacherUpdates) {
              await tx
                .update(schoolClasses)
                .set({ teacherId: upd.teacherId })
                .where(eq(schoolClasses.id, upd.classId));
            }
            if (newSlots.length > 0) {
              await tx.insert(classSchedules).values(newSlots);
            }
          });
          for (const cid of touchedClassIds) {
            await syncClassScheduleSummary(cid);
          }
        }

        res.json({
          createdCount: newSlots.length,
          updatedTeachersCount: classTeacherUpdates.length,
          scheduledClassesCount: touchedClassIds.size,
          skippedClasses,
        });
      } catch (error) {
        console.error('[POST /api/weekly-schedule/auto-assign]', error);
        res.status(500).json({ error: 'Could not auto-assign weekly schedule.' });
      }
    }
  );

  // Attendance
  app.put(
    '/api/attendance',
    requireAuth,
    requireRole(['super_admin', 'director', 'teacher']),
    async (req: AuthRequest, res) => {
      try {
        const studentId = cleanText(req.body?.studentId, 80);
        const classCode = cleanText(req.body?.classCode, 32);
        const date = cleanText(req.body?.date, 20);
        const status = req.body?.status;

        if (!studentId || !classCode || !date || !['Present', 'Absent', 'Late', 'Excused'].includes(status)) {
          res.status(400).json({ error: 'Invalid attendance details.' });
          return;
        }

        if (req.actor!.role === 'teacher') {
          const scope = await loadTeacherScopeForActor(req.actor);
          const matchedClass = scope.assignedClasses.find(
            (c) => c.code.toUpperCase() === classCode.toUpperCase()
          );
          if (!matchedClass) {
            res.status(403).json({
              error: 'You can only take attendance for classes assigned to you.',
            });
            return;
          }
          const matchedStudent = scope.assignedStudents.find((s) => s.id === studentId);
          if (!matchedStudent || !doesStudentBelongToClass(matchedStudent, matchedClass)) {
            res.status(403).json({
              error: 'You can only take attendance for students assigned to your class.',
            });
            return;
          }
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
    async (req: AuthRequest, res) => {
      try {
        const date = cleanText(req.body?.date, 20);
        const holidayName = cleanText(req.body?.holidayName, 120);
        if (!date || !holidayName) {
          res.status(400).json({ error: 'Holiday date and name are required.' });
          return;
        }

        if (req.actor!.role === 'teacher') {
          const scope = await loadTeacherScopeForActor(req.actor);
          for (const s of scope.assignedStudents) {
            const matchedClass = scope.assignedClasses.find((c) =>
              doesStudentBelongToClass(s, c)
            );
            if (!matchedClass) continue;
            await db
              .insert(attendanceRecords)
              .values({
                id: `att-${date}-${s.id}`,
                studentId: s.id,
                classCode: matchedClass.code,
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
  app.post(
    '/api/grades',
    requireAuth,
    requireRole(['super_admin', 'teacher']),
    async (req: AuthRequest, res) => {
      try {
        const studentId = cleanText(req.body?.studentId, 80);
        const subject = cleanText(req.body?.subject, 140);
        const term = cleanText(req.body?.term, 40) || 'Semester 1';
        const midterm = Math.min(100, Math.max(0, Number(req.body?.midterm) || 0));
        const finalExam = Math.min(100, Math.max(0, Number(req.body?.finalExam) || 0));
        const coursework = Math.min(100, Math.max(0, Number(req.body?.coursework) || 0));

        if (!studentId || !subject) {
          res.status(400).json({ error: 'Student and subject are required.' });
          return;
        }

        if (req.actor!.role === 'teacher') {
          const scope = await loadTeacherScopeForActor(req.actor);
          const studentRow = scope.assignedStudents.find((s) => s.id === studentId);
          const subjLower = subject.trim().toLowerCase();
          const subjBase = normalizeSubjectBase(subject);
          const allowedClass = studentRow
            ? scope.assignedClasses.find((cls) => {
                const clsLower = cls.name.trim().toLowerCase();
                const clsCode = cls.code.trim().toLowerCase();
                const clsBase = normalizeSubjectBase(cls.name);
                const subjectMatch =
                  subjLower === clsLower ||
                  subjLower === clsCode ||
                  (Boolean(subjBase) && subjBase === clsBase);
                return subjectMatch && doesStudentBelongToClass(studentRow, cls);
              })
            : undefined;
          if (!allowedClass) {
            res.status(403).json({
              error: 'You can only assign marks for your own subjects and assigned students.',
            });
            return;
          }
        } else {
          const [exists] = await db
            .select({ id: students.id })
            .from(students)
            .where(eq(students.id, studentId))
            .limit(1);
          if (!exists) {
            res.status(404).json({ error: 'Student not found.' });
            return;
          }
        }

        const [existing] = await db
          .select({ id: gradeRecords.id })
          .from(gradeRecords)
          .where(
            and(
              eq(gradeRecords.studentId, studentId),
              eq(gradeRecords.subject, subject),
              eq(gradeRecords.term, term)
            )
          )
          .limit(1);

        if (existing) {
          await db
            .update(gradeRecords)
            .set({ midterm, finalExam, coursework })
            .where(eq(gradeRecords.id, existing.id));
          res.json({ ok: true, id: existing.id });
          return;
        }

        const id = `grd-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        await db.insert(gradeRecords).values({
          id,
          studentId,
          subject,
          term,
          midterm,
          finalExam,
          coursework,
        });
        res.status(201).json({ ok: true, id });
      } catch (error) {
        console.error('[POST /api/grades]', error);
        res.status(500).json({ error: 'Could not save mark.' });
      }
    }
  );

  app.patch(
    '/api/grades/:id',
    requireAuth,
    requireRole(['super_admin', 'teacher']),
    async (req: AuthRequest, res) => {
      try {
        const gradeId = String(req.params.id);
        const field = req.body?.field;
        const value = Math.min(100, Math.max(0, Number(req.body?.value) || 0));
        if (!['midterm', 'finalExam', 'coursework'].includes(field)) {
          res.status(400).json({ error: 'Invalid mark field.' });
          return;
        }

        if (req.actor!.role === 'teacher') {
          const [gradeRow] = await db
            .select()
            .from(gradeRecords)
            .where(eq(gradeRecords.id, gradeId))
            .limit(1);
          if (!gradeRow) {
            res.status(404).json({ error: 'Grade record not found.' });
            return;
          }
          const scope = await loadTeacherScopeForActor(req.actor);
          const studentRow = scope.assignedStudents.find(
            (s) => s.id === gradeRow.studentId
          );
          const subjLower = gradeRow.subject.trim().toLowerCase();
          const subjBase = normalizeSubjectBase(gradeRow.subject);
          const allowed = studentRow
            ? scope.assignedClasses.some((cls) => {
                const clsLower = cls.name.trim().toLowerCase();
                const clsCode = cls.code.trim().toLowerCase();
                const clsBase = normalizeSubjectBase(cls.name);
                const subjectMatch =
                  subjLower === clsLower ||
                  subjLower === clsCode ||
                  (Boolean(subjBase) && subjBase === clsBase);
                return subjectMatch && doesStudentBelongToClass(studentRow, cls);
              })
            : false;
          if (!allowed) {
            res.status(403).json({
              error: 'You can only edit marks for your own subjects and assigned students.',
            });
            return;
          }
        }

        await db
          .update(gradeRecords)
          .set({ [field]: value })
          .where(eq(gradeRecords.id, gradeId));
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
        const body = (req.body ?? {}) as {
          enabled?: unknown;
          restDaysBefore?: unknown;
          restDaysAfter?: unknown;
        };
        const hasExplicitRestUpdate =
          typeof body.restDaysBefore === 'number' || typeof body.restDaysAfter === 'number';
        const updates: Partial<typeof ethiopianHolidays.$inferInsert> = {};

        if (typeof body.enabled === 'boolean') {
          updates.enabled = body.enabled;
        } else if (!hasExplicitRestUpdate) {
          updates.enabled = !existing.enabled;
        }

        if (body.restDaysBefore !== undefined) {
          const parsedBefore = Number(body.restDaysBefore);
          if (!Number.isInteger(parsedBefore) || parsedBefore < 0 || parsedBefore > 1) {
            res.status(400).json({ error: 'restDaysBefore must be 0 or 1.' });
            return;
          }
          updates.restDaysBefore = parsedBefore;
        }

        if (body.restDaysAfter !== undefined) {
          const parsedAfter = Number(body.restDaysAfter);
          if (!Number.isInteger(parsedAfter) || parsedAfter < 0 || parsedAfter > 1) {
            res.status(400).json({ error: 'restDaysAfter must be 0 or 1.' });
            return;
          }
          updates.restDaysAfter = parsedAfter;
        }

        await db
          .update(ethiopianHolidays)
          .set(updates)
          .where(eq(ethiopianHolidays.id, id));
        res.json({
          ok: true,
          enabled: updates.enabled ?? existing.enabled,
          restDaysBefore: updates.restDaysBefore ?? existing.restDaysBefore,
          restDaysAfter: updates.restDaysAfter ?? existing.restDaysAfter,
        });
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
              restDaysBefore: h.restDaysBefore ?? 0,
              restDaysAfter: h.restDaysAfter ?? 0,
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
