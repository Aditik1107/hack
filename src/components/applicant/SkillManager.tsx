import React, { useMemo, useState } from 'react';
import { Edit2, Loader2, Plus, Search, Trash2, Check, X } from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import { SKILL_CATALOG, SKILL_PROFICIENCY_LEVELS } from '@/data/options';
import {
  addApplicantSkill,
  deleteApplicantSkill,
  updateApplicantSkill,
} from '@/services/applicantService';
import type { ApplicantSkill, DraftSkillInput, SkillProficiency } from '@/types/applicant';
import { cn } from '@/utils/cn';

interface SkillManagerProps {
  mode: 'persisted' | 'draft';
  applicantId?: string;
  skills: ApplicantSkill[];
  onSkillsChange: (skills: ApplicantSkill[]) => void;
}

export const SkillManager: React.FC<SkillManagerProps> = ({
  mode,
  applicantId,
  skills,
  onSkillsChange,
}) => {
  const { pushToast } = useToast();
  const [query, setQuery] = useState('');
  const [proficiency, setProficiency] = useState<SkillProficiency>('Intermediate');
  const [yearsInput, setYearsInput] = useState('');
  const [busy, setBusy] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editProficiency, setEditProficiency] = useState<SkillProficiency>('Intermediate');
  const [editYears, setEditYears] = useState('');

  const filteredSuggestions = useMemo(() => {
    const existing = new Set(skills.map((s) => s.skill_name.toLowerCase()));
    const q = query.trim().toLowerCase();
    return SKILL_CATALOG.filter(
      (item) => !existing.has(item.toLowerCase()) && (!q || item.toLowerCase().includes(q))
    ).slice(0, 10);
  }, [skills, query]);

  const handleAdd = async (nameOverride?: string) => {
    const name = (nameOverride ?? query).trim();
    if (!name) return;

    if (skills.some((s) => s.skill_name.toLowerCase() === name.toLowerCase())) {
      pushToast({
        title: 'Skill already added',
        description: `"${name}" is already in your skill list.`,
        variant: 'warning',
      });
      return;
    }

    const parsedYears = yearsInput.trim() ? Number(yearsInput) : null;
    if (parsedYears !== null && (Number.isNaN(parsedYears) || parsedYears < 0 || parsedYears > 50)) {
      pushToast({
        title: 'Invalid experience value',
        description: 'Years of experience must be between 0 and 50.',
        variant: 'warning',
      });
      return;
    }

    const input: DraftSkillInput = {
      skill_name: name,
      proficiency_level: proficiency,
      years_of_experience: parsedYears,
    };

    if (mode === 'draft' || !applicantId) {
      const tempSkill: ApplicantSkill = {
        id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        applicant_id: 'draft',
        skill_name: input.skill_name,
        proficiency_level: input.proficiency_level,
        years_of_experience: input.years_of_experience,
        created_at: new Date().toISOString(),
      };
      onSkillsChange([...skills, tempSkill]);
      setQuery('');
      setYearsInput('');
      return;
    }

    setBusy(true);
    const res = await addApplicantSkill(applicantId, input);
    setBusy(false);

    if (res.ok && res.data) {
      onSkillsChange([...skills, res.data]);
      setQuery('');
      setYearsInput('');
      pushToast({ title: 'Skill added', description: res.message, variant: 'success' });
    } else {
      pushToast({ title: 'Unable to add skill', description: res.message, variant: 'warning' });
    }
  };

  const handleSaveEdit = async (skill: ApplicantSkill) => {
    const parsedYears = editYears.trim() ? Number(editYears) : null;
    if (parsedYears !== null && (Number.isNaN(parsedYears) || parsedYears < 0 || parsedYears > 50)) {
      pushToast({
        title: 'Invalid experience value',
        description: 'Years of experience must be between 0 and 50.',
        variant: 'warning',
      });
      return;
    }

    if (mode === 'draft' || !applicantId) {
      onSkillsChange(
        skills.map((s) =>
          s.id === skill.id
            ? { ...s, proficiency_level: editProficiency, years_of_experience: parsedYears }
            : s
        )
      );
      setEditingId(null);
      return;
    }

    setBusy(true);
    const res = await updateApplicantSkill(skill.id, applicantId, {
      proficiency_level: editProficiency,
      years_of_experience: parsedYears,
    });
    setBusy(false);

    if (res.ok && res.data) {
      onSkillsChange(skills.map((s) => (s.id === skill.id ? res.data! : s)));
      setEditingId(null);
      pushToast({ title: 'Skill updated', variant: 'success' });
    } else {
      pushToast({ title: 'Update failed', description: res.message, variant: 'warning' });
    }
  };

  const handleDelete = async (skill: ApplicantSkill) => {
    if (mode === 'draft' || !applicantId) {
      onSkillsChange(skills.filter((s) => s.id !== skill.id));
      return;
    }

    setBusy(true);
    const res = await deleteApplicantSkill(skill.id, applicantId);
    setBusy(false);

    if (res.ok) {
      onSkillsChange(skills.filter((s) => s.id !== skill.id));
      pushToast({ title: 'Skill removed', variant: 'info' });
    } else {
      pushToast({ title: 'Remove failed', description: res.message, variant: 'warning' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-5">
          <label htmlFor="searchable-skill-input" className="block text-xs font-semibold text-text-soft">
            Search or Type Custom Skill
          </label>
          <div className="relative mt-1.5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              id="searchable-skill-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleAdd();
                }
              }}
              placeholder="e.g., Python, SQL, Communication..."
              className="w-full rounded-xl border border-line-subtle/15 bg-bg-inset py-2.5 pl-9 pr-3 text-sm text-text-main placeholder-text-muted/60 focus:border-lime-600 dark:focus:border-[#C8FF2E] focus:outline-none"
            />
          </div>
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="skill-proficiency" className="block text-xs font-semibold text-text-soft">
            Proficiency
          </label>
          <select
            id="skill-proficiency"
            value={proficiency}
            onChange={(e) => setProficiency(e.target.value as SkillProficiency)}
            className="mt-1.5 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2.5 text-sm text-text-main focus:border-lime-600 dark:focus:border-[#C8FF2E] focus:outline-none"
          >
            {SKILL_PROFICIENCY_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="skill-years" className="block text-xs font-semibold text-text-soft">
            Years (Opt.)
          </label>
          <input
            id="skill-years"
            type="number"
            min="0"
            max="50"
            step="0.5"
            value={yearsInput}
            onChange={(e) => setYearsInput(e.target.value)}
            placeholder="e.g., 1.5"
            className="mt-1.5 w-full rounded-xl border border-line-subtle/15 bg-bg-inset px-3 py-2.5 text-sm text-text-main placeholder-text-muted/60 focus:border-lime-600 dark:focus:border-[#C8FF2E] focus:outline-none"
          />
        </div>

        <div className="flex items-end sm:col-span-2">
          <button
            type="button"
            disabled={busy || !query.trim()}
            onClick={() => void handleAdd()}
            className="inline-flex h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-3 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] transition hover:brightness-110 disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            <span>Add Skill</span>
          </button>
        </div>
      </div>

      {/* Filtered Suggestions */}
      {filteredSuggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-text-muted">Suggestions:</span>
          {filteredSuggestions.map((item) => (
            <button
              key={item}
              type="button"
              disabled={busy}
              onClick={() => void handleAdd(item)}
              className="rounded-lg border border-line-subtle/15 bg-bg-inset px-2.5 py-1 text-[11px] text-text-muted transition hover:border-lime-600/50 dark:hover:border-[#C8FF2E]/50 hover:text-text-main"
            >
              + {item}
            </button>
          ))}
        </div>
      )}

      {/* Active Skills List */}
      <div className="space-y-2.5">
        {skills.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-subtle/20 bg-bg-inset p-6 text-center text-xs text-text-muted">
            No skills added yet. Search or type any technical or domain skill above.
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {skills.map((skill) => {
              const isEditing = editingId === skill.id;
              return (
                <div
                  key={skill.id}
                  className={cn(
                    'flex items-center justify-between gap-3 rounded-2xl border border-line-subtle/10 bg-bg-inset px-4 py-3 transition',
                    isEditing ? 'border-lime-600/55 dark:border-[#C8FF2E]/55' : 'hover:border-lime-600/40 dark:hover:border-[#C8FF2E]/40'
                  )}
                >
                  {isEditing ? (
                    <div className="flex w-full flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-text-main">{skill.skill_name}</span>
                      <select
                        value={editProficiency}
                        onChange={(e) => setEditProficiency(e.target.value as SkillProficiency)}
                        className="rounded-lg border border-line-subtle/15 bg-bg-card px-2 py-1 text-xs text-text-main"
                      >
                        {SKILL_PROFICIENCY_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="50"
                        value={editYears}
                        onChange={(e) => setEditYears(e.target.value)}
                        placeholder="Yrs"
                        className="w-16 rounded-lg border border-line-subtle/15 bg-bg-card px-2 py-1 text-xs text-text-main"
                      />
                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(skill)}
                          aria-label="Save skill changes"
                          className="rounded-lg bg-emerald-500/20 p-1.5 text-emerald-600 dark:text-[#A8FFCB]"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Cancel skill edit"
                          className="rounded-lg bg-line-subtle/10 p-1.5 text-text-muted"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-text-main">
                          {skill.skill_name}
                        </p>
                        <p className="text-[11px] text-text-muted">
                          {skill.proficiency_level}
                          {skill.years_of_experience !== null && skill.years_of_experience !== undefined
                            ? ` • ${skill.years_of_experience} yr${skill.years_of_experience === 1 ? '' : 's'}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(skill.id);
                            setEditProficiency(skill.proficiency_level);
                            setEditYears(
                              skill.years_of_experience !== null && skill.years_of_experience !== undefined
                                ? String(skill.years_of_experience)
                                : ''
                            );
                          }}
                          aria-label={`Edit ${skill.skill_name}`}
                          className="rounded-lg p-1.5 text-text-muted transition hover:bg-line-subtle/10 hover:text-text-main"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDelete(skill)}
                          aria-label={`Delete ${skill.skill_name}`}
                          className="rounded-lg p-1.5 text-text-muted transition hover:bg-rose-500/15 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
