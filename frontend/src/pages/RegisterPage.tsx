import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, GraduationCap, UserPlus, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../api/client';
import { t } from '../i18n/fr';
import { AlertBanner, Badge, Button, Card } from '../components/ui';
import { mergePublicContext, readPublicContext } from '../utils/publicContext';

const LMD_TRACKS = [
  'Licence 3 — SI (Systèmes d’Information)',
  'Licence 3 — ISIL (Ingénierie des SI et du Logiciel)',
  'Master 2 — Intelligence Artificielle (IA)',
  'Master 2 — Sécurité Informatique',
  'Master 2 — Réseaux & Systèmes Distribués (RSD)',
  'Master 2 — Science des Données (Data Science)',
  'Master 2 — Génie Logiciel (GL)',
  'Master 2 — Systèmes d’Information (SI)',
];

const ALL_DOMAINS = [
  'Intelligence Artificielle',
  'Trustworthy AI',
  'Vision par Ordinateur',
  'Traitement Automatique du Langage',
  'Cybersécurité',
  'Réseaux et Télécommunications',
  'Science des Données',
  'Génie Logiciel',
  "Systèmes d'Information",
  'Développement Web',
  'Développement Mobile',
  'Cloud Computing',
  'Systèmes Embarqués et IoT',
  'Optimisation et Recherche Opérationnelle',
  'Blockchain',
];

export const RegisterPage: React.FC = () => {
  const { registerStudent, registerProfessor } = useAuth();
  const [searchParams] = useSearchParams();
  const initialGuestCtx = readPublicContext();
  const urlTopicCode = (searchParams.get('topic') || '').trim();
  const pendingTopicCode = urlTopicCode || initialGuestCtx.pendingTopicCode || '';
  const pendingTopicTitle = initialGuestCtx.pendingTopicTitle || '';

  const resolveInitialTrack = (): string => {
    const lvl = (initialGuestCtx.academicLevel || '').toLowerCase();
    const dom = (initialGuestCtx.academicDomain || '').toLowerCase();
    if (lvl.includes('licence') || lvl.includes('l3')) {
      return dom.includes('logiciel') || dom.includes('web') ? LMD_TRACKS[1] : LMD_TRACKS[0];
    }
    if (dom.includes('sécur') || dom.includes('secur') || dom.includes('cyber')) return LMD_TRACKS[3];
    if (dom.includes('réseau') || dom.includes('reseau')) return LMD_TRACKS[4];
    if (dom.includes('donnée') || dom.includes('donnee') || dom.includes('data')) return LMD_TRACKS[5];
    if (dom.includes('logiciel')) return LMD_TRACKS[6];
    if (dom.includes('information')) return LMD_TRACKS[7];
    return LMD_TRACKS[2];
  };

  useEffect(() => {
    if (urlTopicCode) {
      mergePublicContext({ pendingTopicCode: urlTopicCode });
    }
  }, [urlTopicCode]);

  const [role, setRole] = useState<'STUDENT' | 'PROFESSOR'>('STUDENT');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Common fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);
  const confirmPasswordInputRef = useRef<HTMLInputElement | null>(null);

  // Student fields (pre-filled from public matching context when available)
  const [studentNumber, setStudentNumber] = useState('');
  const [specialization, setSpecialization] = useState(resolveInitialTrack);
  const [studentSkills, setStudentSkills] = useState((initialGuestCtx.skills || []).join(', '));
  const [studentResearch, setStudentResearch] = useState(
    (initialGuestCtx.researchInterests || []).join(', ')
  );
  const hasCarriedContext = Boolean(
    pendingTopicCode || (initialGuestCtx.skills && initialGuestCtx.skills.length > 0)
  );

  // Professor fields
  const [academicGrade, setAcademicGrade] = useState('Maître de Conférences A');
  const [profSpec, setProfSpec] = useState('');
  const [selectedDomains, setSelectedDomains] = useState<string[]>(['Intelligence Artificielle']);
  const [profSkills, setProfSkills] = useState('');
  const [profLangs, setProfLangs] = useState('');
  const [profFrameworks, setProfFrameworks] = useState('');
  const [profResearch, setProfResearch] = useState('');
  const [maxSup, setMaxSup] = useState(4);
  const [maxJury, setMaxJury] = useState(5);

  const csv = (v: string) =>
    v
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const toggleDomain = (d: string) => {
    setSelectedDomains((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const rawPassword = (passwordInputRef.current?.value ?? password).trim();
    const rawConfirm = (confirmPasswordInputRef.current?.value ?? confirmPassword).trim();

    if (rawPassword.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (rawPassword !== rawConfirm) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setSubmitting(true);
    try {
      if (role === 'STUDENT') {
        const academicYear = specialization.startsWith('Licence 3')
          ? 'Licence 3 - 2026/2027'
          : 'Master 2 - 2026/2027';
        await registerStudent({
          full_name: fullName,
          email,
          password: rawPassword,
          student_number: studentNumber,
          academic_year: academicYear,
          specialization,
          technical_skills: csv(studentSkills),
          research_interests: csv(studentResearch),
        });
      } else {
        if (selectedDomains.length === 0) {
          setError('Veuillez sélectionner au moins un domaine académique.');
          setSubmitting(false);
          return;
        }
        await registerProfessor({
          full_name: fullName,
          email,
          password: rawPassword,
          academic_grade: academicGrade,
          academic_specialization: profSpec,
          domains: selectedDomains,
          technical_skills: csv(profSkills),
          programming_languages: csv(profLangs),
          frameworks: csv(profFrameworks),
          research_interests: csv(profResearch),
          maximum_supervision_capacity: Number(maxSup),
          maximum_jury_capacity: Number(maxJury),
        });
      }
    } catch (err) {
      setError(extractErrorMessage(err, "Échec lors de la création du compte."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FA] flex flex-col">
      <header className="univ-header text-white shadow-sm px-6 py-3">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/80 bg-white text-xs font-extrabold shadow-sm">
              <span className="leading-none text-center">
                <span className="block text-[10px] text-[#374A67]">INFO</span>
                <span className="block text-[11px] text-[#1E6E43]">PFE</span>
              </span>
            </div>
            <div>
              <div className="text-base font-bold text-white">{t.appName}</div>
              <div className="text-xs text-slate-300">{t.appSubtitle}</div>
            </div>
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 rounded border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Retour à la connexion
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-8">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold uppercase tracking-wide text-[#374A67]">
            CRÉATION DE COMPTE UNIVERSITAIRE
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Inscrivez-vous en tant qu&apos;étudiant (L3 SI/ISIL ou Master 2) ou enseignant-chercheur.
          </p>
          <div className="mx-auto mt-2.5 h-[2.5px] w-12 rounded-full bg-[#2BA6E0]" />
        </div>
        <Card
          title="Formulaire d'inscription"
          actions={<Badge variant="teal">Département d&apos;Informatique</Badge>}
        >
          {/* Role Selector */}
          <div className="mb-5 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setRole('STUDENT')}
              className={`flex items-center justify-center gap-2 rounded border px-4 py-3 text-sm font-semibold transition-colors ${
                role === 'STUDENT'
                  ? 'border-[#0D6EFD] bg-[#EFF6FF] text-[#0D6EFD]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <GraduationCap className="h-4 w-4" /> Compte Étudiant
            </button>
            <button
              type="button"
              onClick={() => setRole('PROFESSOR')}
              className={`flex items-center justify-center gap-2 rounded border px-4 py-3 text-sm font-semibold transition-colors ${
                role === 'PROFESSOR'
                  ? 'border-[#0D6EFD] bg-[#EFF6FF] text-[#0D6EFD]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Users className="h-4 w-4" /> Compte Enseignant
            </button>
          </div>

          {hasCarriedContext && role === 'STUDENT' && (
            <div className="mb-4 rounded border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-xs text-slate-700">
              <div className="font-semibold text-[#1E3A5F]">
                Continuité depuis votre exploration PFE
              </div>
              <p className="mt-0.5 text-[11px] text-slate-600">
                {pendingTopicCode ? (
                  <>
                    Sujet sélectionné : <strong>{pendingTopicCode}</strong>
                    {pendingTopicTitle ? ` — ${pendingTopicTitle}` : ''}. Il s&apos;ouvrira
                    automatiquement dans votre espace étudiant dès l&apos;inscription.
                  </>
                ) : (
                  <>Vos compétences et préférences de matching ont été pré-remplies automatiquement.</>
                )}
              </p>
            </div>
          )}

          {error && (
            <div className="mb-4">
              <AlertBanner type="error" message={error} onDismiss={() => setError(null)} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label-field">Nom complet *</label>
                <input
                  required
                  minLength={3}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={role === 'STUDENT' ? 'Ex. Aymen Benali' : 'Ex. Dr. Karim Mansour'}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-field">Adresse e-mail universitaire *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="prenom.nom@univ-pfe.dz"
                  className="input-field"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label-field">Mot de passe * (6 caractères min.)</label>
                <div className="relative">
                  <input
                    ref={passwordInputRef}
                    name="new-password"
                    autoComplete="new-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="••••••••"
                    className="input-field pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition-colors hover:text-[#374A67]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="label-field">Confirmer le mot de passe *</label>
                <div className="relative">
                  <input
                    ref={confirmPasswordInputRef}
                    name="confirm-password"
                    autoComplete="new-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="••••••••"
                    className="input-field pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={
                      showConfirmPassword
                        ? 'Masquer la confirmation du mot de passe'
                        : 'Afficher la confirmation du mot de passe'
                    }
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition-colors hover:text-[#374A67]"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {confirmPassword.length > 0 && (
                  <p
                    className={`mt-1 text-[11px] font-medium ${
                      password.trim() === confirmPassword.trim()
                        ? 'text-emerald-700'
                        : 'text-rose-600'
                    }`}
                  >
                    {password.trim() === confirmPassword.trim()
                      ? '✓ Les deux mots de passe correspondent.'
                      : 'Les deux mots de passe ne correspondent pas encore.'}
                  </p>
                )}
              </div>
            </div>

            {role === 'STUDENT' ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label-field">Matricule étudiant *</label>
                    <input
                      required
                      minLength={4}
                      value={studentNumber}
                      onChange={(e) => setStudentNumber(e.target.value)}
                      placeholder="Ex. 2026INFO105"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-field">Parcours / Spécialité LMD *</label>
                    <select
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                      className="input-field"
                    >
                      {LMD_TRACKS.map((tr) => (
                        <option key={tr} value={tr}>
                          {tr}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label-field">Compétences techniques (virgules)</label>
                    <input
                      value={studentSkills}
                      onChange={(e) => setStudentSkills(e.target.value)}
                      placeholder="Ex. Python, React, PyTorch, SQL"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-field">Centres d&apos;intérêt / Recherche</label>
                    <input
                      value={studentResearch}
                      onChange={(e) => setStudentResearch(e.target.value)}
                      placeholder="Ex. Trustworthy AI, Cybersécurité, Cloud"
                      className="input-field"
                    />
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label-field">Grade académique *</label>
                    <select
                      value={academicGrade}
                      onChange={(e) => setAcademicGrade(e.target.value)}
                      className="input-field"
                    >
                      <option value="Professeur">Professeur</option>
                      <option value="Maître de Conférences A">Maître de Conférences A</option>
                      <option value="Maître de Conférences B">Maître de Conférences B</option>
                      <option value="Maître Assistant A">Maître Assistant A</option>
                    </select>
                  </div>
                  <div>
                    <label className="label-field">Spécialisation principale *</label>
                    <input
                      required
                      minLength={3}
                      value={profSpec}
                      onChange={(e) => setProfSpec(e.target.value)}
                      placeholder="Ex. Trustworthy AI, Sécurité Réseaux, Génie Logiciel..."
                      className="input-field"
                    />
                  </div>
                </div>

                <div>
                  <label className="label-field">Domaines d&apos;expertise *</label>
                  <div className="flex flex-wrap gap-1.5 rounded border border-slate-200 bg-[#F8FAFC] p-2.5">
                    {ALL_DOMAINS.map((d) => {
                      const active = selectedDomains.includes(d);
                      return (
                        <button
                          type="button"
                          key={d}
                          onClick={() => toggleDomain(d)}
                          className={`rounded border px-2 py-1 text-xs font-medium transition-colors ${
                            active
                              ? 'border-[#0D6EFD] bg-[#0D6EFD] text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label-field">Compétences techniques (virgules)</label>
                    <input
                      value={profSkills}
                      onChange={(e) => setProfSkills(e.target.value)}
                      placeholder="Ex. Deep Learning, RAG, OPNsense, Odoo"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-field">Langages & Frameworks (virgules)</label>
                    <input
                      value={profLangs}
                      onChange={(e) => setProfLangs(e.target.value)}
                      placeholder="Ex. Python, C++, Java"
                      className="input-field"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label-field">Frameworks / Outils</label>
                    <input
                      value={profFrameworks}
                      onChange={(e) => setProfFrameworks(e.target.value)}
                      placeholder="Ex. PyTorch, React, Docker"
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-field">Capacité max encadrement</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={maxSup}
                      onChange={(e) => setMaxSup(Number(e.target.value))}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-field">Capacité max jury</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={maxJury}
                      onChange={(e) => setMaxJury(Number(e.target.value))}
                      className="input-field"
                    />
                  </div>
                </div>

                <div>
                  <label className="label-field">Axes de recherche (virgules)</label>
                  <input
                    value={profResearch}
                    onChange={(e) => setProfResearch(e.target.value)}
                    placeholder="Ex. Trustworthy AI, Sécurité IoT, Cloud éco-énergétique"
                    className="input-field"
                  />
                </div>
              </>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <div className="text-xs text-slate-600">
                Vous avez déjà un compte ?{' '}
                <Link to="/login" className="font-semibold text-[#0D6EFD] hover:underline">
                  Se connecter
                </Link>
              </div>
              <Button type="submit" disabled={submitting}>
                <UserPlus className="h-4 w-4" />
                {submitting ? 'Création du compte...' : 'Créer mon compte'}
              </Button>
            </div>
          </form>
        </Card>
      </main>
    </div>
  );
};
