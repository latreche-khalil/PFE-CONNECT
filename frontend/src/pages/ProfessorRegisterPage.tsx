import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../api/client';
import { t } from '../i18n/fr';
import { AlertBanner, Button, Card, UniversityLogo } from '../components/ui';

export const ProfessorRegisterPage: React.FC = () => {
  const { registerProfessor } = useAuth();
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

  const [academicGrade, setAcademicGrade] = useState('Maître de Conférences A');
  const [profSpec, setProfSpec] = useState('');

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
      await registerProfessor({
        full_name: fullName,
        email,
        password: rawPassword,
        academic_grade: academicGrade,
        academic_specialization: profSpec,
        domains: [],
        technical_skills: [],
        programming_languages: [],
        frameworks: [],
        research_interests: [],
        maximum_supervision_capacity: 4,
        maximum_jury_capacity: 5,
      });
    } catch (err) {
      setError(extractErrorMessage(err, 'Échec lors de la création du compte enseignant.'));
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
            INSCRIPTION ENSEIGNANT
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
                  placeholder="Ex. Dr. Karim Mansour"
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
                  Grade académique <span className="text-red-600">*</span>
                </label>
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
                <label className="label-field">
                  Spécialisation principale <span className="text-red-600">*</span>
                </label>
                <input
                  required
                  minLength={3}
                  value={profSpec}
                  onChange={(e) => setProfSpec(e.target.value)}
                  placeholder="Ex. IA, Sécurité Réseaux, Génie Logiciel..."
                  className="input-field"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE3EC] pt-4">
              <div className="text-xs font-medium text-[#2E415B]">
                Déjà inscrit ?{' '}
                <Link to="/login" className="font-semibold text-[#1E75AD] hover:text-[#21385C] hover:underline">
                  Se connecter
                </Link>
                <span className="mx-1.5 text-slate-300">·</span>
                <Link to="/register" className="font-semibold text-[#2E415B] hover:text-[#21385C] hover:underline">
                  Espace étudiant
                </Link>
              </div>
              <Button type="submit" disabled={submitting}>
                <UserPlus className="h-4 w-4" />
                {submitting ? 'Création...' : 'Créer mon compte enseignant'}
              </Button>
            </div>
          </form>
        </Card>
      </main>

      <footer className="bg-[#3D4D6B] py-3.5 text-center text-xs text-slate-100">
        {t.appName} — {t.departmentDefault} · Université 20 Août 1955 Skikda
      </footer>
    </div>
  );
};
