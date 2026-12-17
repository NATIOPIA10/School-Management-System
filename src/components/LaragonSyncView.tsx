import React, { useMemo, useState } from 'react';
import { Check, Copy, Database, Download, GitBranch } from 'lucide-react';
import { SchoolDatabase } from '../types/school';

interface LaragonSyncViewProps {
  db: SchoolDatabase;
}

function escapeSql(val: string): string {
  return val.replace(/'/g, "''");
}

export const LaragonSyncView: React.FC<LaragonSyncViewProps> = ({ db }) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [apiEndpoint, setApiEndpoint] = useState(
    'http://localhost/acadex-api/api/students.php'
  );
  const [testResult, setTestResult] = useState<{
    status: 'idle' | 'loading' | 'success' | 'error';
    message: string;
  }>({ status: 'idle', message: '' });

  const liveSqlExport = useMemo(() => {
    const teacherInserts = db.teachers
      .map(
        (t) =>
          `('${escapeSql(t.facultyCode)}', '${escapeSql(t.fullName)}', '${escapeSql(
            t.email
          )}', '${escapeSql(t.department)}', '${escapeSql(t.phone)}', '${
            t.hireDate
          }', '${t.status}')`
      )
      .join(',\n');

    const studentInserts = db.students
      .map(
        (s) =>
          `('${escapeSql(s.studentCode)}', '${escapeSql(s.fullName)}', '${escapeSql(
            s.email
          )}', '${escapeSql(s.gradeLevel)}', '${escapeSql(
            s.section
          )}', '${escapeSql(s.guardianName)}', '${escapeSql(
            s.guardianPhone
          )}', '${s.enrollmentDate}', ${s.gpa.toFixed(2)}, ${s.attendanceRate.toFixed(
            2
          )}, '${s.status}')`
      )
      .join(',\n');

    return `-- Live Acadex Export for Laragon (MySQL / MariaDB)
-- Generated ${new Date().toISOString().slice(0, 10)}

CREATE DATABASE IF NOT EXISTS \`acadex_school\`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE \`acadex_school\`;

INSERT IGNORE INTO \`teachers\`
  (\`faculty_code\`, \`full_name\`, \`email\`, \`department\`, \`phone\`, \`hire_date\`, \`status\`)
VALUES
${teacherInserts};

INSERT IGNORE INTO \`students\`
  (\`student_code\`, \`full_name\`, \`email\`, \`grade_level\`, \`section\`, \`guardian_name\`, \`guardian_phone\`, \`enrollment_date\`, \`gpa\`, \`attendance_rate\`, \`status\`)
VALUES
${studentInserts};`;
  }, [db]);

  const gitCommands = `git init
git add .
git commit -m "Initial Acadex School Management System with Laragon schema"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main`;

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadSql = () => {
    const blob = new Blob([liveSqlExport], { type: 'application/sql;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'acadex_laragon_export.sql';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleTestEndpoint = async () => {
    setTestResult({ status: 'loading', message: 'Connecting to Laragon endpoint...' });
    try {
      const res = await fetch(apiEndpoint);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      setTestResult({
        status: 'success',
        message: `Connected. Received ${Array.isArray(data.students) ? data.students.length : 0} student records from Laragon MySQL.`,
      });
    } catch (err) {
      setTestResult({
        status: 'error',
        message: `Could not reach ${apiEndpoint} from this browser preview (${
          err instanceof Error ? err.message : 'Network blocked'
        }). Run locally via npm run dev alongside Laragon Apache/MySQL.`,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Laragon MySQL &amp; GitHub Bridge
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Includes <span className="font-mono text-xs">laragon/schema.sql</span>, <span className="font-mono text-xs">laragon/config.php</span>, and <span className="font-mono text-xs">laragon/api/students.php</span> in this repository.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadSql}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
        >
          <Download className="h-4 w-4" />
          Download Live SQL
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* GitHub Remote Setup */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <GitBranch className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                GitHub Remote Repository
              </h2>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('git', gitCommands)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {copiedKey === 'git' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Commands
                </>
              )}
            </button>
          </div>

          <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
            Use the GitHub action button in chat to push this workspace directly to GitHub, or connect your cloned folder locally using:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
            {gitCommands}
          </pre>
        </section>

        {/* Local Laragon API Connection Tester */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4 dark:border-slate-800">
            <Database className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Laragon PHP / MySQL Endpoint
            </h2>
          </div>

          <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
            After importing <span className="font-mono text-xs">laragon/schema.sql</span> into HeidiSQL or phpMyAdmin and placing <span className="font-mono text-xs">laragon/</span> inside <span className="font-mono text-xs">C:\laragon\www\acadex-api\</span>, verify your local REST endpoint:
          </p>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              type="url"
              value={apiEndpoint}
              onChange={(e) => setApiEndpoint(e.target.value)}
              className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={handleTestEndpoint}
              disabled={testResult.status === 'loading'}
              className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              {testResult.status === 'loading' ? 'Testing...' : 'Test Connection'}
            </button>
          </div>

          {testResult.status !== 'idle' && (
            <p
              className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
                testResult.status === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : testResult.status === 'error'
                  ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300'
                  : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
              }`}
            >
              {testResult.message}
            </p>
          )}
        </section>
      </div>

      {/* Live SQL Preview */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Live MySQL Seed Export
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Reflects your current {db.students.length} students and {db.teachers.length} faculty records
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy('sql', liveSqlExport)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {copiedKey === 'sql' ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                Copied SQL
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy SQL
              </>
            )}
          </button>
        </div>

        <pre className="mt-4 max-h-80 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
          {liveSqlExport}
        </pre>
      </section>
    </div>
  );
};
