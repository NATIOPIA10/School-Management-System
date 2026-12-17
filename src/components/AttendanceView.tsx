import React, { useMemo, useState } from 'react';
import { AttendanceRecord, AttendanceStatus, SchoolClass, Student } from '../types/school';

interface AttendanceViewProps {
  students: Student[];
  classes: SchoolClass[];
  attendance: AttendanceRecord[];
  onSetAttendance: (studentId: string, classCode: string, date: string, status: AttendanceStatus) => void;
}

const STATUS_OPTIONS: AttendanceStatus[] = ['Present', 'Late', 'Excused', 'Absent'];

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  students,
  classes,
  attendance,
  onSetAttendance,
}) => {
  const [selectedDate, setSelectedDate] = useState('2026-12-17');
  const [selectedClass, setSelectedClass] = useState('All');

  const classMap = new Map(classes.map((c) => [c.code, c]));

  const rows = useMemo(() => {
    return students
      .map((student) => {
        const record = attendance.find(
          (a) => a.studentId === student.id && a.date === selectedDate
        );
        const classCode = record?.classCode ?? classes[0]?.code ?? 'MATH-11A';
        return {
          student,
          classCode,
          status: record?.status ?? ('Present' as AttendanceStatus),
          note: record?.note,
        };
      })
      .filter((row) => selectedClass === 'All' || row.classCode === selectedClass);
  }, [students, attendance, classes, selectedDate, selectedClass]);

  const counts = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        acc[r.status] += 1;
        return acc;
      },
      { Present: 0, Late: 0, Excused: 0, Absent: 0 } as Record<AttendanceStatus, number>
    );
  }, [rows]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#E6ECE9]">
            Daily Attendance
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8FA49C]">
            Click a button for each student to record attendance · {counts.Present} Present · {counts.Late} Late · {counts.Excused} Excused · {counts.Absent} Absent
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="date"
            aria-label="Attendance date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#2B3B36] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
          />
          <select
            aria-label="Filter by class"
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-[#2B3B36] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
          >
            <option value="All">All Classes</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.code}>
                {cls.code} — {cls.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#2B3B36] dark:bg-[#1B2623]">
        {rows.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-[#E6ECE9]">
              No students found for this class on {selectedDate}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#8FA49C]">
              Select &ldquo;All Classes&rdquo; or pick another date to view students.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-[#2B3B36] dark:text-[#8FA49C]">
                  <th className="px-6 py-3">Student</th>
                  <th className="px-4 py-3">Class &amp; Subject</th>
                  <th className="px-4 py-3">Overall Rate</th>
                  <th className="px-6 py-3 text-right">Today&apos;s Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#2B3B36]">
                {rows.map(({ student, classCode, status }) => {
                  const cls = classMap.get(classCode);
                  return (
                    <tr
                      key={student.id}
                      className="transition-colors hover:bg-slate-50/80 dark:hover:bg-[#23302C]/50"
                    >
                      <td className="px-6 py-3">
                        <div className="font-medium text-slate-900 dark:text-[#E6ECE9]">
                          {student.fullName}
                        </div>
                        <div className="font-mono text-xs text-slate-500 dark:text-[#8FA49C]">
                          {student.studentCode} · {student.gradeLevel}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-[#B5C6BF]">
                        <span className="font-mono">{classCode}</span>
                        {cls ? ` · ${cls.name}` : ''}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700 dark:text-[#B5C6BF]">
                        {student.attendanceRate.toFixed(1)}%
                      </td>
                      <td className="px-6 py-3">
                        <div className="flex justify-end gap-1">
                          {STATUS_OPTIONS.map((opt) => {
                            const active = status === opt;
                            let activeStyle =
                              'bg-emerald-600 text-white border-emerald-600';
                            if (active && opt === 'Present') {
                              activeStyle = 'bg-emerald-600 text-white border-emerald-600';
                            } else if (active && opt === 'Late') {
                              activeStyle = 'bg-amber-600 text-white border-amber-600';
                            } else if (active && opt === 'Absent') {
                              activeStyle = 'bg-rose-600 text-white border-rose-600';
                            } else if (active && opt === 'Excused') {
                              activeStyle = 'bg-slate-700 text-white border-slate-700';
                            }

                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  onSetAttendance(student.id, classCode, selectedDate, opt)
                                }
                                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                  active
                                    ? activeStyle
                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
