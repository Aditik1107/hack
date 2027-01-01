import React, { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ChevronDown,
  ChevronUp,
  Edit2,
  ExternalLink,
  FolderGit2,
  Github,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { FormInput } from '@/components/forms/FormInput';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { useToast } from '@/components/ui/ToastProvider';
import { applicantProjectSchema } from '@/schemas/applicantSchema';
import {
  addApplicantProject,
  deleteApplicantProject,
  updateApplicantProject,
} from '@/services/applicantService';
import type { ApplicantProject, DraftProjectInput } from '@/types/applicant';

type ProjectFormValues = z.infer<typeof applicantProjectSchema>;

interface ProjectManagerProps {
  mode: 'persisted' | 'draft';
  applicantId?: string;
  projects: ApplicantProject[];
  onProjectsChange: (projects: ApplicantProject[]) => void;
}

export const ProjectManager: React.FC<ProjectManagerProps> = ({
  mode,
  applicantId,
  projects,
  onProjectsChange,
}) => {
  const { pushToast } = useToast();
  const [formOpen, setFormOpen] = useState(projects.length === 0);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(projects[0]?.id ?? null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(applicantProjectSchema),
    defaultValues: {
      project_title: '',
      project_description: '',
      technologies_input: '',
      project_url: '',
      github_url: '',
    },
  });

  const openAddForm = () => {
    setEditingProjectId(null);
    reset({
      project_title: '',
      project_description: '',
      technologies_input: '',
      project_url: '',
      github_url: '',
    });
    setFormOpen(true);
  };

  const openEditForm = (project: ApplicantProject) => {
    setEditingProjectId(project.id);
    reset({
      project_title: project.project_title,
      project_description: project.project_description,
      technologies_input: project.technologies.join(', '),
      project_url: project.project_url ?? '',
      github_url: project.github_url ?? '',
    });
    setFormOpen(true);
  };

  const onSubmit = async (values: ProjectFormValues) => {
    const technologies = values.technologies_input
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const payload: DraftProjectInput = {
      project_title: values.project_title,
      project_description: values.project_description,
      technologies,
      project_url: values.project_url ?? '',
      github_url: values.github_url ?? '',
    };

    if (mode === 'draft' || !applicantId) {
      if (editingProjectId) {
        onProjectsChange(
          projects.map((p) =>
            p.id === editingProjectId
              ? {
                  ...p,
                  project_title: payload.project_title,
                  project_description: payload.project_description,
                  technologies: payload.technologies,
                  project_url: payload.project_url || null,
                  github_url: payload.github_url || null,
                  updated_at: new Date().toISOString(),
                }
              : p
          )
        );
      } else {
        const draftProject: ApplicantProject = {
          id: `draft-proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          applicant_id: 'draft',
          project_title: payload.project_title,
          project_description: payload.project_description,
          technologies: payload.technologies,
          project_url: payload.project_url || null,
          github_url: payload.github_url || null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        onProjectsChange([draftProject, ...projects]);
        setExpandedId(draftProject.id);
      }
      setFormOpen(false);
      setEditingProjectId(null);
      reset();
      return;
    }

    if (editingProjectId) {
      const res = await updateApplicantProject(editingProjectId, applicantId, payload);
      if (res.ok && res.data) {
        onProjectsChange(projects.map((p) => (p.id === editingProjectId ? res.data! : p)));
        setFormOpen(false);
        setEditingProjectId(null);
        reset();
        pushToast({ title: 'Project updated', variant: 'success' });
      } else {
        pushToast({ title: 'Update failed', description: res.message, variant: 'warning' });
      }
      return;
    }

    const res = await addApplicantProject(applicantId, payload);
    if (res.ok && res.data) {
      onProjectsChange([res.data, ...projects]);
      setExpandedId(res.data.id);
      setFormOpen(false);
      reset();
      pushToast({ title: 'Project added', variant: 'success' });
    } else {
      pushToast({ title: 'Could not add project', description: res.message, variant: 'warning' });
    }
  };

  const handleDelete = async (project: ApplicantProject) => {
    if (mode === 'draft' || !applicantId) {
      onProjectsChange(projects.filter((p) => p.id !== project.id));
      return;
    }

    setBusyId(project.id);
    const res = await deleteApplicantProject(project.id, applicantId);
    setBusyId(null);

    if (res.ok) {
      onProjectsChange(projects.filter((p) => p.id !== project.id));
      pushToast({ title: 'Project deleted', variant: 'info' });
    } else {
      pushToast({ title: 'Delete failed', description: res.message, variant: 'warning' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-text-main">
            Projects ({projects.length})
          </p>
          <p className="text-xs text-text-muted">
            Add projects or repositories that demonstrate your skills.
          </p>
        </div>
        {!formOpen && (
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] transition hover:brightness-110"
          >
            <Plus className="h-4 w-4" />
            <span>Add Another Project</span>
          </button>
        )}
      </div>

      {formOpen && (
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-4 rounded-2xl border border-lime-600/35 dark:border-[#C8FF2E]/35 bg-bg-inset p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-text-main">
              {editingProjectId ? 'Edit Project' : 'Add Project'}
            </h3>
            {projects.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingProjectId(null);
                }}
                className="text-xs font-medium text-text-muted hover:text-text-main"
              >
                Cancel
              </button>
            )}
          </div>

          <FormInput
            label="Project Title"
            placeholder="e.g., Blind Resume Parser & Cohort Analyzer"
            error={errors.project_title?.message}
            {...register('project_title')}
          />

          <FormTextarea
            label="Project Description"
            rows={3}
            placeholder="Describe the problem, your approach, and measurable outcome..."
            error={errors.project_description?.message}
            {...register('project_description')}
          />

          <FormInput
            label="Technologies Used (comma-separated)"
            placeholder="e.g., Python, PostgreSQL, React, TypeScript"
            error={errors.technologies_input?.message}
            {...register('technologies_input')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput
              label="Live Project URL (Optional)"
              placeholder="https://your-project.vercel.app"
              error={errors.project_url?.message}
              {...register('project_url')}
            />
            <FormInput
              label="GitHub URL (Optional)"
              placeholder="https://github.com/username/repo"
              error={errors.github_url?.message}
              {...register('github_url')}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            {projects.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingProjectId(null);
                }}
                className="rounded-xl border border-line-subtle/15 bg-bg-card px-4 py-2 text-xs font-medium text-text-muted hover:text-text-main"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-[#C8FF2E] hover:ring-1 hover:ring-[#C8FF2E] dark:bg-[#C8FF2E] dark:text-[#090A0B] disabled:opacity-55"
            >
              {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{editingProjectId ? 'Update Project' : 'Save Project'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Project Cards */}
      {projects.length > 0 && (
        <div className="space-y-3">
          {projects.map((project) => {
            const expanded = expandedId === project.id;
            return (
              <div
                key={project.id}
                className="rounded-2xl border border-line-subtle/15 bg-bg-inset p-4 transition hover:border-lime-600/40 dark:hover:border-[#C8FF2E]/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : project.id)}
                    className="flex flex-1 items-center gap-3 text-left"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lime-500/12 dark:bg-[#C8FF2E]/12 text-lime-700 dark:text-[#C8FF2E]">
                      <FolderGit2 className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold text-text-main">
                        {project.project_title}
                      </p>
                      <p className="truncate text-xs text-text-muted">
                        {project.technologies.join(' • ')}
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditForm(project)}
                      aria-label={`Edit ${project.project_title}`}
                      className="rounded-lg p-1.5 text-text-muted hover:bg-line-subtle/10 hover:text-text-main"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === project.id}
                      onClick={() => void handleDelete(project)}
                      aria-label={`Delete ${project.project_title}`}
                      className="rounded-lg p-1.5 text-text-muted hover:bg-rose-500/15 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : project.id)}
                      aria-label={expanded ? 'Collapse project' : 'Expand project'}
                      className="rounded-lg p-1.5 text-text-muted hover:text-text-main"
                    >
                      {expanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="mt-3 border-t border-line-subtle/10 pt-3 text-xs leading-relaxed text-text-soft">
                    <p>{project.project_description}</p>
                    <div className="mt-3 flex flex-wrap gap-3">
                      {project.project_url && (
                        <a
                          href={project.project_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-lime-700 hover:underline dark:text-[#C8FF2E]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>Live Demo</span>
                        </a>
                      )}
                      {project.github_url && (
                        <a
                          href={project.github_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-700 hover:underline dark:text-[#A8FFCB]"
                        >
                          <Github className="h-3.5 w-3.5" />
                          <span>GitHub Repository</span>
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
