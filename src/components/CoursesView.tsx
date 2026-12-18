import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calculator,
  Calendar,
  ChevronDown,
  ChevronUp,
  Code2,
  FlaskConical,
  MapPin,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  buildSuggestedClassCode,
  ETHIOPIAN_CURRICULUM_SUBJECTS,
  formatGradeSectionLabel,
  getClassStreamLabel,
  GRADE_LEVEL_OPTIONS,
  matchCurriculumSubject,
  SECTION_OPTIONS,
  type CurriculumSubject,
  type PrepStream,
} from '../data/ethiopianCurriculum';
import { SchoolClass, SubjectColor, Teacher } from '../types/school';

interface CoursesViewProps {
  classes: SchoolClass[];
  teachers: Teacher[];
  canManageClasses: boolean;
  canDeleteClasses: boolean;
  canUpdateProgress: boolean;
  canViewTeacherProfiles: boolean;
  onAddCourse: (course: Omit<SchoolClass, 'id'>) => void;
  onUpdateProgress: (id: string, progress: number) => void;
  onUpdateCourse: (id: string, updated: Partial<SchoolClass>) => void;
  onDeleteCourse: (id: string) => void;
  onOpenTeacherProfile?: (teacherId: string) => void;
  onOpenWeeklySchedule?: () => void;
}

type DivisionFilter = 'All' | 'High School' | 'Preparatory';
type StreamFilter =
  | 'All'
  | 'Core Academic'
  | 'Supporting & School-Level'
  | 'Natural Science'
  | 'Social Science'
  | 'Common';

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

function getDivision(gradeLevel: string): 'High School' | 'Preparatory' {
  const lower = gradeLevel.toLowerCase();
  if (lower.includes('prep') || lower.includes('11') || lower.includes('12')) {
    return 'Preparatory';
  }
  return 'High School';
}

const EMPTY_FORM = {
  code: '',
  name: '',
  topic: '',
  gradeLevel: 'High School · Grade 10 (Sec A)',
  room: 'High School Block · Room 202',
  schedule: 'Pending Registrar',
  timeSlot: 'Not scheduled yet',
  teacherId: '',
  capacity: '35',
  enrolledCount: '28',
  progress: '0',
  color: 'emerald' as SubjectColor,
};

export const CoursesView: React.FC<CoursesViewProps> = ({
  classes,
  teachers,
  canManageClasses,
  canDeleteClasses,
  canUpdateProgress,
  canViewTeacherProfiles,
  onAddCourse,
  onUpdateProgress,
  onUpdateCourse,
  onDeleteCourse,
  onOpenTeacherProfile,
  onOpenWeeklySchedule,
}) => {
  const [query, setQuery] = useState('');
  const [divisionFilter, setDivisionFilter] = useState<DivisionFilter>('All');
  const [streamFilter, setStreamFilter] = useState<StreamFilter>('All');
  const [teacherFilter, setTeacherFilter] = useState<string>('All');
  const [showCurriculum, setShowCurriculum] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedCurriculumId, setSelectedCurriculumId] = useState<string>('math');
  const [selectedGrade, setSelectedGrade] = useState<string>('Grade 10');
  const [selectedSection, setSelectedSection] = useState<string>('A');
  const [selectedStream, setSelectedStream] = useState<PrepStream>('Common');
  const [formState, setFormState] = useState({
    ...EMPTY_FORM,
    teacherId: teachers[0]?.id ?? '',
  });

  const teacherMap = useMemo(
    () => new Map(teachers.map((t) => [t.id, t])),
    [teachers]
  );

  const subjectClassCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of classes) {
      const matched = matchCurriculumSubject(c.code, c.name);
      if (matched) {
        counts.set(matched.id, (counts.get(matched.id) ?? 0) + 1);
      }
    }
    return counts;
  }, [classes]);

  const coreSubjects = useMemo(
    () => ETHIOPIAN_CURRICULUM_SUBJECTS.filter((s) => s.category === 'Core Academic'),
    []
  );
  const supportingSubjects = useMemo(
    () =>
      ETHIOPIAN_CURRICULUM_SUBJECTS.filter(
        (s) => s.category === 'Supporting & School-Level'
      ),
    []
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return classes.filter((c) => {
      const div = getDivision(c.gradeLevel);
      const streamInfo = getClassStreamLabel(c.code, c.name, c.gradeLevel);
      const matchesDivision = divisionFilter === 'All' || div === divisionFilter;
      const matchesStream =
        streamFilter === 'All' ||
        streamInfo.category === streamFilter ||
        streamInfo.stream === streamFilter;
      const matchesTeacher =
        teacherFilter === 'All' || c.teacherId === teacherFilter;
      const teacherName = teacherMap.get(c.teacherId)?.fullName.toLowerCase() ?? '';
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.topic.toLowerCase().includes(q) ||
        c.room.toLowerCase().includes(q) ||
        streamInfo.label.toLowerCase().includes(q) ||
        teacherName.includes(q);
      return matchesDivision && matchesStream && matchesTeacher && matchesQuery;
    });
  }, [classes, divisionFilter, streamFilter, teacherFilter, query, teacherMap]);

  const stats = useMemo(() => {
    const hsCount = classes.filter((c) => getDivision(c.gradeLevel) === 'High School').length;
    const prepCount = classes.length - hsCount;
    const avgProgress =
      classes.length > 0
        ? Math.round(classes.reduce((sum, c) => sum + c.progress, 0) / classes.length)
        : 0;
    const totalStudents = classes.reduce((sum, c) => sum + c.enrolledCount, 0);
    return { hsCount, prepCount, avgProgress, totalStudents };
  }, [classes]);

  const applyCurriculumPreset = (
    subject: CurriculumSubject,
    grade: string,
    section: string,
    stream: PrepStream
  ) => {
    const gradeNum = Number(/\d+/.exec(grade)?.[0] ?? 10);
    const effectiveStream: PrepStream =
      gradeNum >= 11 ? stream : 'Common';
    const gradeLabel = formatGradeSectionLabel(grade, section, effectiveStream);
    setSelectedCurriculumId(subject.id);
    setSelectedGrade(grade);
    setSelectedSection(section);
    setSelectedStream(effectiveStream);
    setFormState((prev) => ({
      ...prev,
      code: buildSuggestedClassCode(subject.codePrefix, grade, section, effectiveStream),
      name:
        gradeNum >= 11 && effectiveStream !== 'Common'
          ? `${subject.name} (${grade} · ${effectiveStream})`
          : `${subject.name} (${grade})`,
      gradeLevel: gradeLabel,
      room: subject.defaultRoom,
      topic: subject.defaultTopic,
      color: subject.color,
    }));
  };

  const openAddModal = (presetSubject?: CurriculumSubject) => {
    setEditingId(null);
    const baseTeacherId = teachers[0]?.id ?? '';
    if (presetSubject) {
      const initialGrade =
        divisionFilter === 'Preparatory' ? 'Grade 11' : 'Grade 10';
      const initialStream = presetSubject.grades11to12Stream;
      setFormState({
        ...EMPTY_FORM,
        teacherId: baseTeacherId,
      });
      applyCurriculumPreset(presetSubject, initialGrade, 'A', initialStream);
    } else {
      setSelectedCurriculumId('');
      setSelectedGrade(divisionFilter === 'Preparatory' ? 'Grade 11' : 'Grade 10');
      setSelectedSection('A');
      setSelectedStream('Common');
      setFormState({
        ...EMPTY_FORM,
        teacherId: baseTeacherId,
      });
    }
    setIsModalOpen(true);
  };

  const openEditModal = (course: SchoolClass) => {
    setEditingId(course.id);
    setFormState({
      code: course.code,
      name: course.name,
      topic: course.topic,
      gradeLevel: course.gradeLevel,
      room: course.room,
      schedule: course.schedule,
      timeSlot: course.timeSlot,
      teacherId: course.teacherId,
      capacity: String(course.capacity),
      enrolledCount: String(course.enrolledCount),
      progress: String(course.progress),
      color: course.color,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim() || !formState.code.trim()) return;

    const capacity = Math.max(5, Number(formState.capacity) || 35);
    const enrolledCount = Math.min(capacity, Math.max(0, Number(formState.enrolledCount) || 0));
    const progress = Math.min(100, Math.max(0, Number(formState.progress) || 0));

    const payload: Omit<SchoolClass, 'id'> = {
      code: formState.code.trim().toUpperCase(),
      name: formState.name.trim(),
      topic: formState.topic.trim() || 'Core Syllabus Chapter',
      gradeLevel: formState.gradeLevel.trim(),
      room: formState.room.trim() || 'Main Block',
      schedule: editingId ? formState.schedule : 'Pending Registrar',
      timeSlot: editingId ? formState.timeSlot : 'Not scheduled yet',
      teacherId: formState.teacherId,
      capacity,
      enrolledCount,
      progress,
      color: formState.color,
    };

    if (editingId) {
      onUpdateCourse(editingId, payload);
    } else {
      onAddCourse(payload);
    }

    setIsModalOpen(false);
    setEditingId(null);
  };

  const stepProgress = (course: SchoolClass, delta: number) => {
    const next = Math.min(100, Math.max(0, course.progress + delta));
    onUpdateProgress(course.id, next);
  };

  return (
    <div className="space-y-6">
      {/* Header & Main Add Button */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#E6ECE9]">
            Subjects &amp; Classes
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8FA49C]">
            {classes.length} total classes ({stats.hsCount} High School · {stats.prepCount} Preparatory) ·{' '}
            <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {stats.avgProgress}%
            </span>{' '}
            average syllabus done
          </p>
        </div>

        {canManageClasses && (
          <button
            type="button"
            onClick={() => openAddModal()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Subject
          </button>
        )}
      </div>

      {/* Ethiopian Grades 9–12 Curriculum Reference & Coverage */}
      <section className="overflow-hidden rounded-2xl border border-emerald-100 bg-white dark:border-[#2B3B36] dark:bg-[#1B2623]">
        <button
          type="button"
          onClick={() => setShowCurriculum((prev) => !prev)}
          className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-emerald-50/40 dark:hover:bg-[#23302C]/40"
        >
          <div className="min-w-0">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#E6ECE9]">
              Ethiopian Grades 9–12 Curriculum Framework
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#8FA49C]">
              9 core academic subjects plus Citizenship/Civics, Agriculture, school languages &amp;
              Physical Education — shifting into Natural &amp; Social Science streams in Grades
              11–12.
            </p>
          </div>
          {showCurriculum ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
          )}
        </button>

        {showCurriculum && (
          <div className="grid grid-cols-1 gap-5 border-t border-slate-100 p-5 lg:grid-cols-2 dark:border-[#2B3B36]">
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-400">
                  Core Academic Subjects ({coreSubjects.length})
                </h3>
                <span className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                  Gr. 11–12 Stream Focus
                </span>
              </div>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 dark:divide-[#2B3B36] dark:border-[#2B3B36]">
                {coreSubjects.map((sub) => {
                  const count = subjectClassCounts.get(sub.id) ?? 0;
                  return (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] font-semibold text-slate-400">
                            {sub.codePrefix}
                          </span>
                          <span className="truncate font-medium text-slate-900 dark:text-[#E6ECE9]">
                            {sub.name}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8FA49C]">
                          {sub.grades11to12Stream === 'Natural Science'
                            ? 'Grades 11–12: Natural Science stream'
                            : sub.grades11to12Stream === 'Social Science'
                            ? 'Grades 11–12: Social Science stream'
                            : 'Grades 9–12: Common core across streams'}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5">
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            count > 0
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-[#6E857D]'
                          }`}
                        >
                          {count} {count === 1 ? 'class' : 'classes'}
                        </span>
                        {canManageClasses && (
                          <button
                            type="button"
                            onClick={() => openAddModal(sub)}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 px-2 py-0.5 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/60 dark:text-emerald-300 dark:hover:bg-[#23302C]"
                          >
                            <Plus className="h-3 w-3" />
                            Add
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-[#D5E0DC]">
                  Citizenship, Agriculture, Languages &amp; PE ({supportingSubjects.length})
                </h3>
                <span className="text-[11px] text-slate-500 dark:text-[#8FA49C]">
                  School-Level Offering
                </span>
              </div>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 dark:divide-[#2B3B36] dark:border-[#2B3B36]">
                {supportingSubjects.map((sub) => {
                  const count = subjectClassCounts.get(sub.id) ?? 0;
                  return (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] font-semibold text-slate-400">
                            {sub.codePrefix}
                          </span>
                          <span className="truncate font-medium text-slate-900 dark:text-[#E6ECE9]">
                            {sub.name}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8FA49C]">
                          {sub.grades9to10}
                          {sub.grades11to12Stream !== 'Common'
                            ? ` · 11–12: ${sub.grades11to12Stream}`
                            : ''}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5">
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            count > 0
                              ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-[#6E857D]'
                          }`}
                        >
                          {count} {count === 1 ? 'class' : 'classes'}
                        </span>
                        {canManageClasses && (
                          <button
                            type="button"
                            onClick={() => openAddModal(sub)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#D5E0DC] dark:hover:bg-[#23302C]"
                          >
                            <Plus className="h-3 w-3" />
                            Add
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 rounded-xl bg-[#F6FAF8] p-3 text-[11px] leading-relaxed text-slate-600 dark:bg-[#131B19] dark:text-[#8FA49C]">
                <strong className="font-semibold text-slate-800 dark:text-[#D5E0DC]">
                  Grades 11–12 Stream Shift:
                </strong>{' '}
                Natural Science emphasizes Physics, Chemistry, Biology, Mathematics &amp;
                Agriculture. Social Science emphasizes Geography, History, Economics &amp;
                Mathematics. English, IT, Citizenship/Civics, Languages &amp; PE run across
                streams.
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Easy Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-emerald-100 bg-white p-3.5 dark:border-[#2B3B36] dark:bg-[#1B2623] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#2B3B36] dark:bg-[#131B19]">
            {(
              [
                { id: 'All', label: 'All Classes' },
                { id: 'High School', label: 'High School (9–10)' },
                { id: 'Preparatory', label: 'Preparatory (11–12)' },
              ] as Array<{ id: DivisionFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDivisionFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  divisionFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#23302C] dark:text-[#E6ECE9]'
                    : 'text-slate-600 hover:text-slate-900 dark:text-[#8FA49C] dark:hover:text-[#E6ECE9]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by stream or subject group"
            value={streamFilter}
            onChange={(e) => setStreamFilter(e.target.value as StreamFilter)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none dark:border-[#2B3B36] dark:bg-[#131B19] dark:text-[#D5E0DC]"
          >
            <option value="All">All Streams &amp; Groups</option>
            <option value="Core Academic">Core Academic</option>
            <option value="Supporting & School-Level">Supporting &amp; School-Level</option>
            <option value="Natural Science">Natural Science Stream</option>
            <option value="Social Science">Social Science Stream</option>
            <option value="Common">Common (All Streams)</option>
          </select>

          <select
            aria-label="Filter by teacher"
            value={teacherFilter}
            onChange={(e) => setTeacherFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none dark:border-[#2B3B36] dark:bg-[#131B19] dark:text-[#D5E0DC]"
          >
            <option value="All">All Teachers</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search subject, code, room, or teacher..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-[#2B3B36] dark:bg-[#131B19] dark:text-[#E6ECE9]"
          />
        </div>
      </div>

      {/* Subject Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-emerald-100 bg-white px-6 py-12 text-center dark:border-[#2B3B36] dark:bg-[#1B2623]">
          <p className="text-sm font-medium text-slate-900 dark:text-[#E6ECE9]">
            No subjects match your current filter
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-[#8FA49C]">
            Clear your search or add a new High School / Preparatory subject.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setDivisionFilter('All');
              setStreamFilter('All');
              setTeacherFilter('All');
            }}
            className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#D5E0DC] dark:hover:bg-[#23302C]"
          >
            Show All Classes
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filtered.map((course) => {
            const style = COLOR_STYLES[course.color];
            const Icon = getSubjectIcon(course.color);
            const teacher = teacherMap.get(course.teacherId);
            const streamInfo = getClassStreamLabel(
              course.code,
              course.name,
              course.gradeLevel
            );
            const isDeleting = confirmDeleteId === course.id;

            return (
              <div
                key={course.id}
                className="flex flex-col justify-between rounded-2xl border border-emerald-100 bg-white p-6 transition-colors hover:border-emerald-300 dark:border-[#2B3B36] dark:bg-[#1B2623] dark:hover:border-[#3A5049]"
              >
                <div>
                  {/* Card Top: Icon, Title, Edit & Delete */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${style.iconBg}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-display truncate text-base font-semibold text-slate-900 dark:text-[#E6ECE9]">
                          {course.name}
                        </h2>
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-[#8FA49C]">
                          <span className="font-mono font-medium">{course.code}</span> ·{' '}
                          {course.gradeLevel}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          {streamInfo.category} · {streamInfo.label}
                        </p>
                      </div>
                    </div>

                    {(canManageClasses || canDeleteClasses) && (
                      <div className="flex items-center gap-1 shrink-0">
                        {canManageClasses && (
                          <button
                            type="button"
                            onClick={() => openEditModal(course)}
                            title="Edit subject details"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-emerald-50 hover:text-emerald-800 dark:border-[#344640] dark:text-[#D5E0DC] dark:hover:bg-[#23302C]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                        )}

                        {canDeleteClasses && (
                          isDeleting ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteCourse(course.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(course.id)}
                              aria-label={`Remove ${course.name}`}
                              title="Remove subject"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )
                        )}
                      </div>
                    )}
                  </div>

                  {/* Metadata Details: Room, Time, Students */}
                  <div className="mt-4 grid grid-cols-1 gap-2 rounded-xl bg-[#F6FAF8] p-3 text-xs sm:grid-cols-3 dark:bg-[#131B19]">
                    <div className="flex items-center gap-1.5 truncate text-slate-600 dark:text-[#B5C6BF]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                      <span className="truncate">{course.room}</span>
                    </div>
                    <div className="flex items-center gap-1.5 truncate text-slate-600 dark:text-[#B5C6BF]">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                      <span className="truncate font-mono">{course.timeSlot}</span>
                    </div>
                    <div className="flex items-center gap-1.5 truncate text-slate-600 dark:text-[#B5C6BF]">
                      <Users className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                      <span className="font-mono tabular-nums">
                        {course.enrolledCount}/{course.capacity} students
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 text-xs text-slate-600 dark:text-[#B5C6BF]">
                    <span className="text-slate-400 dark:text-[#8FA49C]">Current lesson: </span>
                    <span className="font-medium">{course.topic}</span>
                  </div>
                </div>

                {/* Quick Interactive Management: Teacher Reassign + Syllabus Progress */}
                <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs text-slate-500 dark:text-[#8FA49C] shrink-0">
                        Teacher:
                      </span>
                      {canManageClasses ? (
                        <select
                          aria-label={`Assign teacher for ${course.name}`}
                          value={course.teacherId}
                          onChange={(e) =>
                            onUpdateCourse(course.id, { teacherId: e.target.value })
                          }
                          className="max-w-[200px] truncate rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                        >
                          {teachers.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.fullName}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="truncate text-xs font-medium text-slate-800 dark:text-[#E6ECE9]">
                          {teacher?.fullName ?? 'Assigned Teacher'}
                        </span>
                      )}
                      {canViewTeacherProfiles && teacher && onOpenTeacherProfile && (
                        <button
                          type="button"
                          onClick={() => onOpenTeacherProfile(teacher.id)}
                          className="text-[11px] font-medium text-emerald-700 hover:underline dark:text-emerald-400 shrink-0"
                        >
                          Profile
                        </button>
                      )}
                    </div>

                    <span className={`font-mono text-xs font-semibold tabular-nums ${style.text}`}>
                      {course.progress}% syllabus done
                    </span>
                  </div>

                  {canUpdateProgress ? (
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => stepProgress(course, -5)}
                        aria-label={`Decrease syllabus progress for ${course.name}`}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>

                      <div className="relative flex-1">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-50 dark:bg-[#23302C]">
                          <div
                            className={`h-full rounded-full transition-all duration-150 ${style.bar}`}
                            style={{ width: `${course.progress}%` }}
                          />
                        </div>
                        <input
                          id={`progress-${course.id}`}
                          aria-label={`Syllabus progress for ${course.name}`}
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={course.progress}
                          onChange={(e) => onUpdateProgress(course.id, Number(e.target.value))}
                          className="absolute inset-0 h-2 w-full cursor-pointer opacity-0"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => stepProgress(course, 5)}
                        aria-label={`Increase syllabus progress for ${course.name}`}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-50 dark:bg-[#23302C]">
                      <div
                        className={`h-full rounded-full ${style.bar}`}
                        style={{ width: `${course.progress}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Subject Modal */}
      {canManageClasses && isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-emerald-100 bg-white p-6 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                {editingId ? 'Edit Subject & Class' : 'Add New Subject / Class'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingId(null);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#23302C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {!editingId && (
                <div className="rounded-xl border border-emerald-100 bg-[#F6FAF8] p-3.5 space-y-3 dark:border-[#2B3B36] dark:bg-[#131B19]">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-400">
                    Ethiopian Curriculum Quick Fill (Grades 9–12)
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Official Subject
                      </label>
                      <select
                        value={selectedCurriculumId}
                        onChange={(e) => {
                          const sub = ETHIOPIAN_CURRICULUM_SUBJECTS.find(
                            (s) => s.id === e.target.value
                          );
                          if (sub) {
                            applyCurriculumPreset(
                              sub,
                              selectedGrade,
                              selectedSection,
                              sub.grades11to12Stream
                            );
                          } else {
                            setSelectedCurriculumId('');
                          }
                        }}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                      >
                        <option value="">Choose curriculum subject...</option>
                        <optgroup label="Core Academic Subjects">
                          {coreSubjects.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="Supporting, Languages & PE">
                          {supportingSubjects.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </optgroup>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Grade
                      </label>
                      <select
                        value={selectedGrade}
                        onChange={(e) => {
                          const nextGrade = e.target.value;
                          const sub = ETHIOPIAN_CURRICULUM_SUBJECTS.find(
                            (s) => s.id === selectedCurriculumId
                          );
                          if (sub) {
                            applyCurriculumPreset(
                              sub,
                              nextGrade,
                              selectedSection,
                              Number(/\d+/.exec(nextGrade)?.[0] ?? 10) >= 11
                                ? sub.grades11to12Stream
                                : 'Common'
                            );
                          } else {
                            setSelectedGrade(nextGrade);
                            setFormState((prev) => ({
                              ...prev,
                              gradeLevel: formatGradeSectionLabel(
                                nextGrade,
                                selectedSection,
                                selectedStream
                              ),
                            }));
                          }
                        }}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                      >
                        {GRADE_LEVEL_OPTIONS.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Section
                      </label>
                      <select
                        value={selectedSection}
                        onChange={(e) => {
                          const nextSec = e.target.value;
                          const sub = ETHIOPIAN_CURRICULUM_SUBJECTS.find(
                            (s) => s.id === selectedCurriculumId
                          );
                          if (sub) {
                            applyCurriculumPreset(
                              sub,
                              selectedGrade,
                              nextSec,
                              selectedStream
                            );
                          } else {
                            setSelectedSection(nextSec);
                            setFormState((prev) => ({
                              ...prev,
                              gradeLevel: formatGradeSectionLabel(
                                selectedGrade,
                                nextSec,
                                selectedStream
                              ),
                            }));
                          }
                        }}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                      >
                        {SECTION_OPTIONS.map((sec) => (
                          <option key={sec} value={sec}>
                            Section {sec}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {(selectedGrade === 'Grade 11' || selectedGrade === 'Grade 12') && (
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-[#B5C6BF]">
                        Preparatory Stream (Grades 11–12)
                      </label>
                      <select
                        value={selectedStream}
                        onChange={(e) => {
                          const nextStream = e.target.value as PrepStream;
                          const sub = ETHIOPIAN_CURRICULUM_SUBJECTS.find(
                            (s) => s.id === selectedCurriculumId
                          );
                          if (sub) {
                            applyCurriculumPreset(
                              sub,
                              selectedGrade,
                              selectedSection,
                              nextStream
                            );
                          } else {
                            setSelectedStream(nextStream);
                            setFormState((prev) => ({
                              ...prev,
                              gradeLevel: formatGradeSectionLabel(
                                selectedGrade,
                                selectedSection,
                                nextStream
                              ),
                            }));
                          }
                        }}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#1B2623] dark:text-[#E6ECE9]"
                      >
                        <option value="Natural Science">Natural Science Stream</option>
                        <option value="Social Science">Social Science Stream</option>
                        <option value="Common">Common (Both Streams)</option>
                      </select>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Class Code
                  </label>
                  <input
                    required
                    type="text"
                    value={formState.code}
                    onChange={(e) => setFormState({ ...formState, code: e.target.value })}
                    placeholder="BIO-10A"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Subject Name
                  </label>
                  <input
                    required
                    type="text"
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    placeholder="Biology (High School · Grade 10)"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Grade &amp; Section
                  </label>
                  <input
                    required
                    type="text"
                    value={formState.gradeLevel}
                    onChange={(e) => setFormState({ ...formState, gradeLevel: e.target.value })}
                    placeholder="High School · Grade 10 (Sec A)"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Classroom / Lab
                  </label>
                  <input
                    type="text"
                    value={formState.room}
                    onChange={(e) => setFormState({ ...formState, room: e.target.value })}
                    placeholder="Science Lab · Room 302"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Current Lesson Topic
                  </label>
                  <input
                    type="text"
                    value={formState.topic}
                    onChange={(e) => setFormState({ ...formState, topic: e.target.value })}
                    placeholder="Cell Structure & Genetics"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Teacher
                  </label>
                  <select
                    value={formState.teacherId}
                    onChange={(e) => setFormState({ ...formState, teacherId: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-100 bg-[#F6FAF8] p-3.5 text-xs dark:border-[#2B3B36] dark:bg-[#131B19]">
                <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-[#E6ECE9]">
                      Class Days &amp; Period Times (Weekly Schedule)
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-600 dark:text-[#8FA49C]">
                      {editingId
                        ? `Current schedule: ${formState.schedule} · ${formState.timeSlot}. `
                        : 'Saved as Pending Registrar. '}
                      The weekly class schedule for all teachers is created and updated
                      exclusively by the Secretary / Registrar.
                    </p>
                  </div>
                  {onOpenWeeklySchedule && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsModalOpen(false);
                        setEditingId(null);
                        onOpenWeeklySchedule();
                      }}
                      className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/60 dark:bg-[#1B2623] dark:text-emerald-300 whitespace-nowrap shrink-0 self-start sm:self-center"
                    >
                      Open Weekly Schedule
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Enrolled
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={formState.enrolledCount}
                    onChange={(e) =>
                      setFormState({ ...formState, enrolledCount: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Max Seats
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={100}
                    value={formState.capacity}
                    onChange={(e) => setFormState({ ...formState, capacity: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Syllabus (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={5}
                    value={formState.progress}
                    onChange={(e) => setFormState({ ...formState, progress: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                    Card Color
                  </label>
                  <select
                    value={formState.color}
                    onChange={(e) =>
                      setFormState({ ...formState, color: e.target.value as SubjectColor })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                  >
                    <option value="emerald">Emerald Green</option>
                    <option value="blue">Forest Green</option>
                    <option value="violet">Pine Teal</option>
                    <option value="amber">Deep Evergreen</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingId(null);
                  }}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  {editingId ? 'Save Changes' : 'Save Subject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
