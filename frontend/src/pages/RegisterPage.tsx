import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../api/client';
import { t } from '../i18n/fr';
import { AlertBanner, Button, Card, UniversityLogo } from '../components/ui';
import { mergePublicContext, readPublicContext } from '../utils/publicContext';

const LMD_TRACKS = [
  "Licence 3 — SI (Systèmes d'Information)",
  'Licence 3 — ISIL (Ingénierie des SI et du Logiciel)',
  'Master 2 — Intelligence Artificielle (IA)',
  'Master 2 — Sécurité Informatique',
  'Master 2 — Réseaux & Systèmes Distribués (RSD)',
  'Master 2 — Science des Données (Data Science)',
  'Master 2 — Génie Logiciel (GL)',
  "Master 2 — Systèmes d'Information (SI)",
];

export const RegisterPage: React.FC = () => {
  const { registerStudent } = useAuth();
  const [searchParams] = useSearchParams();
  const initialGuestCtx = readPublicContext();
  const urlTopicCode = (searchParams.get('topic') || '').trim();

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

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);
  const confirmPasswordInputRef = useRef<HTMLInputElement | null>(null);

  const [studentNumber, setStudentNumber] = useState('');
  const [specialization, setSpecialization] = useState(resolveInitialTrack);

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
        technical_skills: initialGuestCtx.skills || [],
        research_interests: initialGuestCtx.researchInterests || [],
      });
    } catch (err) {
      setError(extractErrorMessage(err, 'Échec lors de la création du compte étudiant.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F5FA] text-[#1E2D44] flex flex-col">
      <header className="univ-header text-white shadow-sm px-6 py-3">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <UniversityLogo size="md" variant="circle" />
            <div>
              <div className="font-heading text-base font-bold text-white">{t.appName}</div>
              <div className="text-xs text-slate-300">{t.appSubtitle}</div>
            </div>
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 rounded-[5px] border border-white/30 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Connexion
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-6 sm:px-6">
        <div className="mb-5 text-center">
          <h1 className="font-heading text-2xl font-bold uppercase tracking-[0.03em] text-[#21385C]">
            INSCRIPTION ÉTUDIANT
          </h1>
          <div className="mx-auto my-2.5 flex w-32 items-center justify-center">
            <span className="h-px flex-1 bg-[#B8C6D9]" />
            <span className="h-[3px] w-10 bg-[#34A4DF]" />
            <span className="h-px flex-1 bg-[#B8C6D9]" />
          </div>
        </div>

        <Card>
          {error && (
            <div className="mb-4">
              <AlertBanner type="error" message={error} onDismiss={() => setError(null)} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label-field">
                  Nom complet <span className="text-red-600">*</span>
                </label>
                <input
                  required
                  minLength={3}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ex. Aymen Benali"
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-field">
                  Adresse e-mail universitaire <span className="text-red-600">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="prenom.nom@univ-skikda.dz"
                  className="input-field"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label-field">
                  Mot de passe <span className="text-red-600">*</span> (6 caractères min.)
                </label>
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
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition-colors hover:text-[#3D4D6B]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="label-field">
                  Confirmer le mot de passe <span className="text-red-600">*</span>
                </label>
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
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition-colors hover:text-[#3D4D6B]"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {confirmPassword.length > 0 && (
                  <p
                    className={`mt-1 text-[11px] font-medium ${
                      password.trim() === confirmPassword.trim() ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {password.trim() === confirmPassword.trim()
                      ? '✓ Les deux mots de passe correspondent.'
                      : 'Les deux mots de passe ne correspondent pas encore.'}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label-field">
                  Matricule étudiant <span className="text-red-600">*</span>
                </label>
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
                <label className="label-field">
                  Parcours / Spécialité LMD <span className="text-red-600">*</span>
                </label>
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

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE3EC] pt-4">
              <div className="text-xs font-medium text-[#2E415B]">
                Vous avez déjà un compte ?{' '}
                <Link to="/login" className="font-semibold text-[#1E75AD] hover:text-[#21385C] hover:underline">
                  Se connecter
                </Link>
              </div>
              <Button type="submit" disabled={submitting}>
                <UserPlus className="h-4 w-4" />
                {submitting ? 'Création...' : 'Créer mon compte étudiant'}
              </Button>
            </div>
          </form>
        </Card>

        <div className="mt-4 text-center text-[11.5px] font-medium text-slate-500">
          Vous êtes enseignant ?{' '}
          <Link
            to="/register/professor"
            className="font-semibold text-[#3D4D6B] hover:text-[#21385C] hover:underline"
          >
            Inscription enseignant →
          </Link>
        </div>
      </main>

      <footer className="bg-[#3D4D6B] py-3.5 text-center text-xs text-slate-100">
        {t.appName} — {t.departmentDefault} · Université 20 Août 1955 Skikda
      </footer>
    </div>
  );
};
