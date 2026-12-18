import type { ActorRole, NavSection } from '../types/school.ts';

export interface RolePermissions {
  label: string;
  shortLabel: string;
  description: string;
  navSections: NavSection[];
  canManageAllAccounts: boolean;
  canCreateRoles: ActorRole[];
  canManageRoles: ActorRole[];
  canDeleteAccounts: boolean;
  canManageStudents: boolean;
  canDeleteStudents: boolean;
  canManageTeachers: boolean;
  canManageClasses: boolean;
  canDeleteClasses: boolean;
  canMarkAttendance: boolean;
  canEditGrades: boolean;
  canManageAcademicYears: boolean;
  canManageWeeklySchedule: boolean;
  canSetFeeSchedules: boolean;
  canApproveFeeSchedules: boolean;
  canManageFees: boolean;
  canPostAnnouncements: boolean;
  canDeleteAnnouncements: boolean;
  canManageHolidays: boolean;
}

export const ROLE_PERMISSIONS: Record<ActorRole, RolePermissions> = {
  super_admin: {
    label: 'Super Admin',
    shortLabel: 'Super Admin',
    description: 'Full authority over all school data, permissions, and every user account.',
    navSections: [
      'overview',
      'calendar',
      'schedule',
      'accounts',
      'courses',
      'students',
      'teachers',
      'attendance',
      'grades',
      'announcements',
      'fees',
      'profiles',
    ],
    canManageAllAccounts: true,
    canCreateRoles: ['super_admin', 'director', 'secretary', 'teacher', 'student', 'parent'],
    canManageRoles: ['super_admin', 'director', 'secretary', 'teacher', 'student', 'parent'],
    canDeleteAccounts: true,
    canManageStudents: true,
    canDeleteStudents: true,
    canManageTeachers: true,
    canManageClasses: true,
    canDeleteClasses: true,
    canMarkAttendance: true,
    canEditGrades: true,
    canManageAcademicYears: false,
    canManageWeeklySchedule: false,
    canSetFeeSchedules: true,
    canApproveFeeSchedules: false,
    canManageFees: true,
    canPostAnnouncements: true,
    canDeleteAnnouncements: true,
    canManageHolidays: true,
  },
  director: {
    label: 'School Director',
    shortLabel: 'Director',
    description: 'Oversees academics, classes, teachers, attendance, grades, notices, and fees.',
    navSections: [
      'overview',
      'calendar',
      'schedule',
      'courses',
      'students',
      'teachers',
      'attendance',
      'grades',
      'announcements',
      'fees',
      'profiles',
    ],
    canManageAllAccounts: false,
    canCreateRoles: [],
    canManageRoles: [],
    canDeleteAccounts: false,
    canManageStudents: false,
    canDeleteStudents: false,
    canManageTeachers: true,
    canManageClasses: true,
    canDeleteClasses: true,
    canMarkAttendance: true,
    canEditGrades: false,
    canManageAcademicYears: true,
    canManageWeeklySchedule: false,
    canSetFeeSchedules: false,
    canApproveFeeSchedules: true,
    canManageFees: false,
    canPostAnnouncements: true,
    canDeleteAnnouncements: true,
    canManageHolidays: true,
  },
  secretary: {
    label: 'Secretary / Registrar',
    shortLabel: 'Registrar',
    description:
      'Creates Student & Parent accounts, builds the weekly class schedule for all teachers, enrolls students, and records fee payments.',
    navSections: [
      'overview',
      'calendar',
      'schedule',
      'courses',
      'accounts',
      'students',
      'fees',
      'announcements',
      'attendance',
      'profiles',
    ],
    canManageAllAccounts: false,
    canCreateRoles: ['student', 'parent'],
    canManageRoles: ['student', 'parent'],
    canDeleteAccounts: false,
    canManageStudents: true,
    canDeleteStudents: false,
    canManageTeachers: false,
    canManageClasses: false,
    canDeleteClasses: false,
    canMarkAttendance: false,
    canEditGrades: false,
    canManageAcademicYears: false,
    canManageWeeklySchedule: true,
    canSetFeeSchedules: false,
    canApproveFeeSchedules: false,
    canManageFees: true,
    canPostAnnouncements: true,
    canDeleteAnnouncements: false,
    canManageHolidays: false,
  },
  teacher: {
    label: 'Teacher',
    shortLabel: 'Teacher',
    description: 'Manages assigned class progress, daily attendance, student marks, and notices.',
    navSections: [
      'overview',
      'calendar',
      'schedule',
      'courses',
      'students',
      'attendance',
      'grades',
      'announcements',
      'profiles',
    ],
    canManageAllAccounts: false,
    canCreateRoles: [],
    canManageRoles: [],
    canDeleteAccounts: false,
    canManageStudents: false,
    canDeleteStudents: false,
    canManageTeachers: false,
    canManageClasses: false,
    canDeleteClasses: false,
    canMarkAttendance: true,
    canEditGrades: true,
    canManageAcademicYears: false,
    canManageWeeklySchedule: false,
    canSetFeeSchedules: false,
    canApproveFeeSchedules: false,
    canManageFees: false,
    canPostAnnouncements: true,
    canDeleteAnnouncements: false,
    canManageHolidays: false,
  },
  student: {
    label: 'Student',
    shortLabel: 'Student',
    description: 'Views own subjects, attendance, marks, fee status, school notices, and profile.',
    navSections: [
      'overview',
      'calendar',
      'schedule',
      'courses',
      'attendance',
      'grades',
      'fees',
      'announcements',
      'profiles',
    ],
    canManageAllAccounts: false,
    canCreateRoles: [],
    canManageRoles: [],
    canDeleteAccounts: false,
    canManageStudents: false,
    canDeleteStudents: false,
    canManageTeachers: false,
    canManageClasses: false,
    canDeleteClasses: false,
    canMarkAttendance: false,
    canEditGrades: false,
    canManageAcademicYears: false,
    canManageWeeklySchedule: false,
    canSetFeeSchedules: false,
    canApproveFeeSchedules: false,
    canManageFees: false,
    canPostAnnouncements: false,
    canDeleteAnnouncements: false,
    canManageHolidays: false,
  },
  parent: {
    label: 'Parent / Guardian',
    shortLabel: 'Parent',
    description: 'Views linked student attendance, marks, fee invoices, notices, and own profile.',
    navSections: [
      'overview',
      'calendar',
      'schedule',
      'attendance',
      'grades',
      'fees',
      'announcements',
      'profiles',
    ],
    canManageAllAccounts: false,
    canCreateRoles: [],
    canManageRoles: [],
    canDeleteAccounts: false,
    canManageStudents: false,
    canDeleteStudents: false,
    canManageTeachers: false,
    canManageClasses: false,
    canDeleteClasses: false,
    canMarkAttendance: false,
    canEditGrades: false,
    canManageAcademicYears: false,
    canManageWeeklySchedule: false,
    canSetFeeSchedules: false,
    canApproveFeeSchedules: false,
    canManageFees: false,
    canPostAnnouncements: false,
    canDeleteAnnouncements: false,
    canManageHolidays: false,
  },
};

export function getRolePermissions(role: ActorRole): RolePermissions {
  return ROLE_PERMISSIONS[role];
}

export function isValidRole(value: unknown): value is ActorRole {
  return (
    typeof value === 'string' &&
    value in ROLE_PERMISSIONS
  );
}

export function canActorCreateRole(actorRole: ActorRole, targetRole: ActorRole): boolean {
  return ROLE_PERMISSIONS[actorRole].canCreateRoles.includes(targetRole);
}

export function canActorManageTargetRole(actorRole: ActorRole, targetRole: ActorRole): boolean {
  return ROLE_PERMISSIONS[actorRole].canManageRoles.includes(targetRole);
}
