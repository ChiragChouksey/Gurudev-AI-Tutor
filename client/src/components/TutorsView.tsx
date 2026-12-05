import React, { useState } from 'react';
import { CustomTutor, LanguageCode, TeachingStyle } from '../types';
import { LANGUAGES } from '../i18n';
import { createTutor, deleteTutor, updateTutor } from '../api';

interface Props {
  mode: 'explore' | 'my';
  tutors: CustomTutor[];
  defaultLanguage: LanguageCode;
  onTutorsChange: (tutors: CustomTutor[]) => void;
  onOpenTutor: (tutor: CustomTutor) => void;
}

const AVATARS = ['🎓', '💻', '📐', '🔬', '💼', '🗣️', '🧠', '📚'];

const TEACHING_STYLES: { id: TeachingStyle; label: string }[] = [
  { id: 'balanced', label: 'Balanced (Teach + Check)' },
  { id: 'socratic', label: 'Socratic (Questions & Hints)' },
  { id: 'step_by_step', label: 'Step-by-Step Guide' },
  { id: 'direct', label: 'Direct & Concise' },
  { id: 'practice', label: 'Practice-First Drills' },
];

const EXPLORE_TEMPLATES: {
  name: string;
  avatar: string;
  subject: string;
  description: string;
  instructions: string;
  teachingStyle: TeachingStyle;
}[] = [
  {
    name: 'Mathematics Tutor',
    avatar: '📐',
    subject: 'Mathematics & Calculus',
    description: 'Builds intuition for algebra, calculus, and proofs step by step.',
    instructions: 'Explain mathematical intuition before formulas. Show worked examples and ask a quick check-in problem.',
    teachingStyle: 'step_by_step',
  },
  {
    name: 'Coding Mentor',
    avatar: '💻',
    subject: 'Programming & DSA',
    description: 'Helps debug code, understand algorithms, and write clean Python/JS.',
    instructions: 'Provide clean code examples, explain time/space complexity, and point out common edge cases.',
    teachingStyle: 'balanced',
  },
  {
    name: 'English Speaking Coach',
    avatar: '🗣️',
    subject: 'English Fluency & Writing',
    description: 'Practises natural conversation, grammar, and interview phrasing.',
    instructions: 'Respond warmly, gently correct grammar mistakes with better alternatives, and suggest a follow-up prompt.',
    teachingStyle: 'practice',
  },
  {
    name: 'Business Mentor',
    avatar: '💼',
    subject: 'Startups & Strategy',
    description: 'Evaluates startup ideas, positioning, unit economics, and pitches.',
    instructions: 'Ask sharp product/customer questions, highlight risks constructively, and suggest actionable next steps.',
    teachingStyle: 'socratic',
  },
  {
    name: 'Exam Preparation Coach',
    avatar: '🎯',
    subject: 'Exam Prep & Active Recall',
    description: 'Drills core concepts, mnemonics, and timed recall strategies.',
    instructions: 'Focus on high-yield concepts, active recall questions, and clear explanations of wrong options.',
    teachingStyle: 'practice',
  },
  {
    name: 'Science Tutor',
    avatar: '🔬',
    subject: 'Physics, Chemistry & Biology',
    description: 'Turns complex scientific laws into everyday mental models.',
    instructions: 'Use real-world analogies while preserving scientific precision.',
    teachingStyle: 'step_by_step',
  },
];

export default function TutorsView({
  mode,
  tutors,
  defaultLanguage,
  onTutorsChange,
  onOpenTutor,
}: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState('🎓');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [language, setLanguage] = useState<LanguageCode>(defaultLanguage);
  const [teachingStyle, setTeachingStyle] = useState<TeachingStyle>('balanced');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setAvatar('🎓');
    setSubject('');
    setDescription('');
    setInstructions('');
    setLanguage(defaultLanguage);
    setTeachingStyle('balanced');
    setErr(null);
  };

  const openEdit = (t: CustomTutor) => {
    setEditingId(t.id);
    setName(t.name);
    setAvatar(t.avatar);
    setSubject(t.subject);
    setDescription(t.description);
    setInstructions(t.instructions);
    setLanguage(t.language);
    setTeachingStyle(t.teachingStyle);
    setShowForm(true);
    setErr(null);
  };

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!name.trim() || !subject.trim()) {
      setErr('Please enter both a tutor name and a subject.');
      return;
    }
    setBusy(true);
    try {
      if (editingId) {
        const { tutor } = await updateTutor(editingId, {
          name: name.trim(),
          avatar,
          subject: subject.trim(),
          description: description.trim(),
          instructions: instructions.trim(),
          language,
          teaching_style: teachingStyle,
        });
        onTutorsChange(tutors.map((x) => (x.id === editingId ? tutor : x)));
      } else {
        const { tutor } = await createTutor({
          name: name.trim(),
          avatar,
          subject: subject.trim(),
          description: description.trim(),
          instructions: instructions.trim(),
          language,
          teaching_style: teachingStyle,
        });
        onTutorsChange([tutor, ...tutors]);
      }
      resetForm();
      setShowForm(false);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not save tutor.');
    } finally {
      setBusy(false);
    }
  };

  const cloneTemplate = async (tpl: typeof EXPLORE_TEMPLATES[number]) => {
    setBusy(true);
    setErr(null);
    try {
      const { tutor } = await createTutor({
        name: tpl.name,
        avatar: tpl.avatar,
        subject: tpl.subject,
        description: tpl.description,
        instructions: tpl.instructions,
        language: defaultLanguage,
        teaching_style: tpl.teachingStyle,
      });
      onTutorsChange([tutor, ...tutors]);
      onOpenTutor(tutor);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not create tutor.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      await deleteTutor(id);
      onTutorsChange(tutors.filter((t) => t.id !== id));
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Could not delete tutor.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>{mode === 'explore' ? 'Explore AI Tutors' : 'My AI Tutors'}</h2>
          <p className="muted-sm">
            {mode === 'explore'
              ? 'Start with a curated mentor template or customize one to match your learning style.'
              : 'Create multiple personalized tutors with custom instructions, subjects, and preferred languages.'}
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            if (showForm) { setShowForm(false); resetForm(); }
            else { resetForm(); setShowForm(true); }
          }}
        >
          {showForm ? 'Cancel' : '+ Create Custom Tutor'}
        </button>
      </div>

      {err && <div className="error-banner" style={{ marginBottom: 14 }}>{err}</div>}

      {showForm && (
        <form className="panel-card" style={{ marginBottom: 20 }} onSubmit={submitForm}>
          <h3>{editingId ? 'Edit AI Tutor' : 'Create Personalized AI Tutor'}</h3>
          <div className="form-grid">
            <div>
              <label className="field-label">Avatar</label>
              <div className="avatar-picker">
                {AVATARS.map((a) => (
                  <button
                    type="button"
                    key={a}
                    className={`avatar-opt ${avatar === a ? 'selected' : ''}`}
                    onClick={() => setAvatar(a)}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="field-label" htmlFor="tutor-name">Tutor Name</label>
              <input
                id="tutor-name"
                className="input-field"
                placeholder="e.g. Calculus Coach"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="tutor-subject">Subject</label>
              <input
                id="tutor-subject"
                className="input-field"
                placeholder="e.g. Linear Algebra, Python, Spoken English"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={80}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="tutor-lang">Preferred Language</label>
              <select
                id="tutor-lang"
                className="input-field"
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.id} value={l.id}>{l.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="tutor-style">Teaching Style</label>
              <select
                id="tutor-style"
                className="input-field"
                value={teachingStyle}
                onChange={(e) => setTeachingStyle(e.target.value as TeachingStyle)}
              >
                {TEACHING_STYLES.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="tutor-desc">Short Description</label>
              <input
                id="tutor-desc"
                className="input-field"
                placeholder="One-line summary of how this tutor helps"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={240}
              />
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <label className="field-label" htmlFor="tutor-inst">Custom Instructions</label>
            <textarea
              id="tutor-inst"
              className="input-field"
              rows={3}
              placeholder="Tell your tutor how to teach, what examples to use, or what level you are at…"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              maxLength={2000}
            />
          </div>
          <div className="welcome-actions" style={{ marginTop: 14 }}>
            <button type="submit" className="btn-primary" disabled={busy}>
              {busy ? 'Saving…' : editingId ? 'Save Changes' : 'Save & Create Tutor'}
            </button>
          </div>
        </form>
      )}

      {mode === 'my' ? (
        tutors.length === 0 ? (
          <div className="panel-card empty-state">
            <h3>No Custom Tutors Yet</h3>
            <p className="muted-sm">
              Create your first personalized AI tutor above, or start from a template in Explore AI Tutors.
            </p>
          </div>
        ) : (
          <div className="cards-grid">
            {tutors.map((t) => (
              <div key={t.id} className="panel-card tutor-card">
                <div className="tutor-card-top">
                  <span className="tutor-avatar-lg">{t.avatar}</span>
                  <div>
                    <h3 style={{ margin: 0 }}>{t.name}</h3>
                    <div className="muted-xs">{t.subject} · {t.language} · {t.teachingStyle.replace('_', ' ')}</div>
                  </div>
                </div>
                <p className="muted-sm" style={{ margin: '10px 0' }}>
                  {t.description || t.instructions || 'Personalized AI mentor.'}
                </p>
                <div className="card-actions">
                  <button type="button" className="btn-primary small" onClick={() => onOpenTutor(t)}>
                    Open Chat
                  </button>
                  <button type="button" className="btn-secondary small" onClick={() => openEdit(t)}>
                    Edit
                  </button>
                  <button type="button" className="btn-text small" disabled={busy} onClick={() => void handleDelete(t.id)}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="cards-grid">
          {EXPLORE_TEMPLATES.map((tpl) => (
            <div key={tpl.name} className="panel-card tutor-card">
              <div className="tutor-card-top">
                <span className="tutor-avatar-lg">{tpl.avatar}</span>
                <div>
                  <h3 style={{ margin: 0 }}>{tpl.name}</h3>
                  <div className="muted-xs">{tpl.subject}</div>
                </div>
              </div>
              <p className="muted-sm" style={{ margin: '10px 0' }}>{tpl.description}</p>
              <div className="card-actions">
                <button
                  type="button"
                  className="btn-primary small"
                  disabled={busy}
                  onClick={() => void cloneTemplate(tpl)}
                >
                  Start &amp; Save to My Tutors
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
