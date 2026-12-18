import React, { useState } from 'react';
import { Megaphone, Plus, Trash2, X } from 'lucide-react';
import { Announcement } from '../types/school';

interface AnnouncementsViewProps {
  announcements: Announcement[];
  authorName: string;
  canPostAnnouncements: boolean;
  canDeleteAnnouncements: boolean;
  onAddAnnouncement: (ann: Omit<Announcement, 'id'>) => void;
  onDeleteAnnouncement: (id: string) => void;
}

export const AnnouncementsView: React.FC<AnnouncementsViewProps> = ({
  announcements,
  authorName,
  canPostAnnouncements,
  canDeleteAnnouncements,
  onAddAnnouncement,
  onDeleteAnnouncement,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formState, setFormState] = useState({
    title: '',
    message: '',
    audience: 'All Teachers & Students',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPostAnnouncements || !formState.title.trim() || !formState.message.trim()) return;
    onAddAnnouncement({
      title: formState.title.trim(),
      message: formState.message.trim(),
      audience: formState.audience,
      author: authorName || 'School Office',
      date: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    });
    setFormState({
      title: '',
      message: '',
      audience: 'All Teachers & Students',
    });
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-[#E6ECE9]">
            School Notices
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8FA49C]">
            {announcements.length} active notices shared with students, parents, and teachers
          </p>
        </div>

        {canPostAnnouncements && (
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Post Notice
          </button>
        )}
      </div>

      <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:divide-[#2B3B36] dark:border-[#2B3B36] dark:bg-[#1B2623]">
        {announcements.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-[#E6ECE9]">
              No announcements published yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#8FA49C]">
              Publish a school-wide notice for students, parents, and faculty.
            </p>
          </div>
        ) : (
          announcements.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-4 p-6 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-start sm:justify-between dark:hover:bg-[#23302C]/50"
            >
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <Megaphone className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-[#8FA49C]">
                    <span>{item.audience}</span>
                    <span aria-hidden="true">·</span>
                    <span>By {item.author}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{item.date}</span>
                  </div>
                  <h2 className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-[#E6ECE9]">
                    {item.title}
                  </h2>
                  <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-600 dark:text-[#B5C6BF]">
                    {item.message}
                  </p>
                </div>
              </div>

              {canDeleteAnnouncements && (
                <button
                  type="button"
                  onClick={() => onDeleteAnnouncement(item.id)}
                  aria-label={`Delete ${item.title}`}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center self-end rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 sm:self-start dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {canPostAnnouncements && isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-[#2B3B36] dark:bg-[#1B2623]">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-[#2B3B36]">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#E6ECE9]">
                Post New School Notice
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#23302C]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Notice Title
                </label>
                <input
                  required
                  type="text"
                  value={formState.title}
                  onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                  placeholder="e.g. Holiday Notice or Exam Update"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Who Should See This?
                </label>
                <select
                  value={formState.audience}
                  onChange={(e) => setFormState({ ...formState, audience: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                >
                  <option>All Teachers &amp; Students</option>
                  <option>High School (Grades 9–10)</option>
                  <option>Preparatory (Grades 11–12)</option>
                  <option>Teachers Only</option>
                  <option>Parents &amp; Guardians</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-[#B5C6BF]">
                  Message
                </label>
                <textarea
                  required
                  rows={4}
                  value={formState.message}
                  onChange={(e) => setFormState({ ...formState, message: e.target.value })}
                  placeholder="Write a clear message for students, parents, or teachers..."
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-[#344640] dark:bg-[#131B19] dark:text-[#E6ECE9]"
                />
              </div>
              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-[#2B3B36]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#344640] dark:text-[#B5C6BF] dark:hover:bg-[#23302C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  Post Notice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
