import React, { useMemo, useState } from 'react';
import { BookOpen, Calculator, Code2, FlaskConical, Plus, Search, X } from 'lucide-react';
import { SchoolClass, SubjectColor, Teacher } from '../types/school';

interface CoursesViewProps {
  classes: SchoolClass[];
  teachers: Teacher[];
  onAddCourse: (course: Omit<SchoolClass, 'id'>) => void;
  onUpdateProgress: (id: string, progress: number) => void;
}

const COLOR_STYLES: Record<
  SubjectColor,
  { iconBg: string; bar: string; text: string }
> = {
  blue: {
    iconBg: 'bg-emerald-700 text-white',
    bar: 'bg-emerald-700 dark:bg-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-400',
  },
  emerald: {
    iconBg: 'bg-emerald-600 text-white',
    bar: 'bg-emerald-600 dark:bg-emerald-400',
    text: 'text-emerald-600 dark:text-emerald-400',
  },
  violet: {
    iconBg: 'bg-teal-700 text-white',
    bar: 'bg-teal-700 dark:bg-teal-500',
    text: 'text-teal-700 dark:text-teal-400',
  },
  amber: {
    iconBg: 'bg-emerald-800 text-white',
    bar: 'bg-emerald-800 dark:bg-emerald-500',
    text: 'text-emerald-800 dark:text-emerald-300',
  },
};

function getSubjectIcon(color: SubjectColor) {
  switch (color) {
    case 'blue':
      return Calculator;
    case 'emerald':
      return FlaskConical;
    case 'violet':
      return BookOpen;
    case 'amber':
      return Code2;
  }
}

export const CoursesView: React.FC<CoursesViewProps> = ({
  classes,
  teachers,
  onAddCourse,
  onUpdateProgress,
}) => {
  const [query, setQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formState, setFormState] = useState({
    code: '',
    name: '',
    topic: '',
    gradeLevel: 'Grade 10 · Section A',
    room: 'Hall B · 202',
    schedule: 'Mon / Wed',
    timeSlot: 'Today · 09:30 AM',
    teacherId: teachers[0]?.id ?? '',
    capacity: '28',
    color: 'emerald' as SubjectColor,
  });

  const teacherMap = new Map(teachers.map((t) => [t.id, t]));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return classes.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.topic.toLowerCase().includes(q)
    );
  }, [classes, query]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim() || !formState.code.trim()) return;
    onAddCourse({
      code: formState.code.trim().toUpperCase(),
      name: formState.name.trim(),
      topic: formState.topic.trim() || 'Core Curriculum Unit',
      gradeLevel: formState.gradeLevel.trim(),
      room: formState.room.trim(),
      schedule: formState.schedule.trim(),
      timeSlot: formState.timeSlot.trim(),
      teacherId: formState.teacherId,
      capacity: Math.max(10, Number(formState.capacity) || 28),
      enrolledCount: 18,
      progress: 40,
      color: formState.color,
    });
    setFormState({
      code: '',
      name: '',
      topic: '',
      gradeLevel: 'Grade 10 · Section A',
      room: 'Hall B · 202',
      schedule: 'Mon / Wed',
      timeSlot: 'Today · 09:30 AM',
      teacherId: teachers[0]?.id ?? '',
      capacity: '28',
      color: 'emerald',
    });
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Courses &amp; Curriculum
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {classes.length} active sections · Adjust syllabus pacing or add a new course
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="relative w-56 sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search courses..."
              className="w-full rounded-xl border border-emerald-200/80 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Course
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {filtered.map((course) => {
          const style = COLOR_STYLES[course.color];
          const Icon = getSubjectIcon(course.color);
          const teacher = teacherMap.get(course.teacherId);

          return (
            <div
              key={course.id}
              className="rounded-2xl border border-emerald-100 bg-white p-6 transition-colors hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${style.iconBg}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                      {course.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono">{course.code}</span> · {course.gradeLevel} · {course.room}
                    </p>
                  </div>
                </div>
                <span className={`font-mono text-sm font-semibold tabular-nums ${style.text}`}>
                  {course.progress}%
                </span>
              </div>

              <div className="mt-4 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Current unit: {course.topic}</span>
                <span className="font-mono tabular-nums">
                  {course.enrolledCount}/{course.capacity} seats
                </span>
              </div>

              <div className="mt-3 space-y-2">
                <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-50 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${style.bar}`}
                    style={{ width: `${course.progress}%` }}
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Instructor: <strong className="font-medium text-slate-700 dark:text-slate-200">{teacher?.fullName ?? 'Unassigned'}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor={`progress-${course.id}`}
                      className="text-xs text-slate-400"
                    >
                      Pacing
                    </label>
                    <input
                      id={`progress-${course.id}`}
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={course.progress}
                      onChange={(e) => onUpdateProgress(course.id, Number(e.target.value))}
                      className="h-1.5 w-24 accent-emerald-600 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-2xl border border-emerald-100 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Create Course Section
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Course Code
                  </label>
                  <input
                    required
                    type="text"
                    value={formState.code}
                    onChange={(e) => setFormState({ ...formState, code: e.target.value })}
                    placeholder="BIO-10A"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Course Title
                  </label>
                  <input
                    required
                    type="text"
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    placeholder="Molecular Biology"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Current Topic
                  </label>
                  <input
                    type="text"
                    value={formState.topic}
                    onChange={(e) => setFormState({ ...formState, topic: e.target.value })}
                    placeholder="Cellular Respiration"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Green Shade Accent
                  </label>
                  <select
                    value={formState.color}
                    onChange={(e) =>
                      setFormState({ ...formState, color: e.target.value as SubjectColor })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="emerald">Emerald Green</option>
                    <option value="blue">Forest Green</option>
                    <option value="violet">Pine Teal</option>
                    <option value="amber">Deep Evergreen</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Instructor
                  </label>
                  <select
                    value={formState.teacherId}
                    onChange={(e) => setFormState({ ...formState, teacherId: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                    Room &amp; Time Slot
                  </label>
                  <input
                    type="text"
                    value={formState.timeSlot}
                    onChange={(e) => setFormState({ ...formState, timeSlot: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  Save Course
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
