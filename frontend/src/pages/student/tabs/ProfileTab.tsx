import React from 'react';
import { Badge, Button, Card } from '../../../components/ui';

const LMD_TRACKS = [
  "Licence 3 — SI (Systèmes d'Information)",
  "Licence 3 — ISIL (Ingénierie des SI et du Logiciel)",
  'Master 2 — Intelligence Artificielle (IA)',
  'Master 2 — Sécurité Informatique',
  'Master 2 — Réseaux & Systèmes Distribués (RSD)',
  'Master 2 — Science des Données (Data Science)',
  'Master 2 — Génie Logiciel (GL)',
  "Master 2 — Systèmes d'Information (SI)",
];

interface Props {
  studentProfile: any;
  user: { full_name: string; email?: string } | null;
  teamState: any;
  editFullName: string;
  editSpec: string;
  editSkills: string;
  editResearch: string;
  editBio: string;
  editProfileVisibility: 'PUBLIC' | 'PRIVATE';
  savingProfile: boolean;
  onFullNameChange: (v: string) => void;
  onSpecChange: (v: string) => void;
  onSkillsChange: (v: string) => void;
  onResearchChange: (v: string) => void;
  onBioChange: (v: string) => void;
  onVisibilityChange: (v: 'PUBLIC' | 'PRIVATE') => void;
  onSaveProfile: (e: React.FormEvent) => void;
}

export const ProfileTab: React.FC<Props> = ({
  studentProfile, user, teamState,
  editFullName, editSpec, editSkills, editResearch, editBio, editProfileVisibility,
  savingProfile,
  onFullNameChange, onSpecChange, onSkillsChange, onResearchChange,
  onBioChange, onVisibilityChange, onSaveProfile,
}) => {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <Card title="Mon profil">
          <form onSubmit={onSaveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field">Nom complet <span className="text-red-600">*</span></label>
                <input required minLength={3} value={editFullName}
                  onChange={(e) => onFullNameChange(e.target.value)} className="input-field" />
              </div>
              <div>
                <label className="label-field">Parcours / Spécialité LMD <span className="text-red-600">*</span></label>
                <select value={editSpec} disabled={Boolean(teamState?.in_team)}
                  onChange={(e) => onSpecChange(e.target.value)}
                  className="input-field disabled:bg-slate-100 disabled:text-slate-500">
                  {editSpec && !LMD_TRACKS.includes(editSpec) && (
                    <option value={editSpec}>{editSpec}</option>
                  )}
                  {LMD_TRACKS.map((tr) => <option key={tr} value={tr}>{tr}</option>)}
                </select>
                {teamState?.in_team && (
                  <p className="mt-1 text-[11px] text-amber-700">
                    Verrouillée car vous faites partie du groupe « {teamState.team.name} ».
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="label-field">Compétences techniques (séparées par des virgules)</label>
              <input value={editSkills} onChange={(e) => onSkillsChange(e.target.value)}
                placeholder="Ex. Python, PyTorch, React, FastAPI, Docker, SQL" className="input-field" />
              {editSkills.trim() && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {editSkills.split(',').map((s) => s.trim()).filter(Boolean).map((s) => (
                    <Badge key={s} variant="teal">{s}</Badge>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="label-field">Centres d&apos;intérêt &amp; axes de recherche (séparés par des virgules)</label>
              <input value={editResearch} onChange={(e) => onResearchChange(e.target.value)}
                placeholder="Ex. Trustworthy AI, Vision par Ordinateur, Cybersécurité, Cloud" className="input-field" />
            </div>

            <div>
              <label className="label-field">Présentation / Biographie courte</label>
              <textarea rows={3} value={editBio} onChange={(e) => onBioChange(e.target.value)}
                placeholder="Décrivez brièvement votre parcours, vos projets antérieurs ou vos objectifs de PFE..."
                className="input-field" />
            </div>

            <div>
              <label className="label-field">Visibilité de mon profil</label>
              <select value={editProfileVisibility}
                onChange={(e) => onVisibilityChange(e.target.value as 'PUBLIC' | 'PRIVATE')}
                className="input-field max-w-md">
                <option value="PUBLIC">Public (visible par les enseignants et camarades)</option>
                <option value="PRIVATE">Privé (visible uniquement sur demande)</option>
              </select>
            </div>

            <div className="flex justify-end border-t border-slate-200 pt-4">
              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? 'Enregistrement...' : 'Enregistrer mon profil'}
              </Button>
            </div>
          </form>
        </Card>
      </div>

      <div className="space-y-4 lg:col-span-4">
        <Card title="Carte Étudiant Universitaire">
          <div className="space-y-3 text-xs">
            <div className="rounded border border-[#D8DEE6] bg-[#F8FAFC] p-3">
              <div className="text-[11px] uppercase font-bold text-[#3D4D6B]">Identité</div>
              <div className="mt-1 text-sm font-bold text-[#21385C]">
                {(studentProfile?.full_name || user?.full_name || '').replace(' [Fictif]', '')}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-600">
                {studentProfile?.email || user?.email}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded border border-[#D8DEE6] bg-white p-2.5">
                <div className="text-[10px] uppercase text-slate-500">Matricule</div>
                <div className="mt-0.5 font-mono font-bold text-[#1E2D44]">{studentProfile?.student_number || '—'}</div>
              </div>
              <div className="rounded border border-[#D8DEE6] bg-white p-2.5">
                <div className="text-[10px] uppercase text-slate-500">Année</div>
                <div className="mt-0.5 font-semibold text-[#1E2D44]">{studentProfile?.academic_year || '—'}</div>
              </div>
            </div>
            <div className="rounded border border-[#D8DEE6] bg-white p-2.5">
              <div className="text-[10px] uppercase text-slate-500">Département</div>
              <div className="mt-0.5 font-semibold text-[#1E2D44]">
                {studentProfile?.department_name || "Département d'Informatique"}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};
