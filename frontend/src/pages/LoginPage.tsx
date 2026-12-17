import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../api/client';
import { t } from '../i18n/fr';
import { cleanDisplayName } from '../utils/format';
import { buildTopicAuthQuery, mergePublicContext, readPublicContext } from '../utils/publicContext';
import { AlertBanner, Button, Card, UniversityLogo } from '../components/ui';

const loginSchema = z.object({
  email: z.string().email('Veuillez saisir une adresse e-mail valide.'),
  password: z.string().min(4, 'Le mot de passe doit contenir au moins 4 caractères.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { login, demoLogin, demoMode, demoAccounts } = useAuth();
  const [searchParams] = useSearchParams();
  const urlTopicCode = (searchParams.get('topic') || '').trim();
  const guestCtx = readPublicContext();
  const pendingTopicCode = urlTopicCode || guestCtx.pendingTopicCode || '';

  useEffect(() => {
    if (urlTopicCode) {
      mergePublicContext({ pendingTopicCode: urlTopicCode });
    }
  }, [urlTopicCode]);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setError(null);
    setSubmitting(true);
    try {
      await login(values.email, values.password);
    } catch (err) {
      setError(extractErrorMessage(err, 'Échec de connexion. Vérifiez vos identifiants.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoClick = async (email: string) => {
    setError(null);
    setSubmitting(true);
    try {
      await demoLogin(email);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const hasDemoPanel = demoMode && demoAccounts.length > 0;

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
          <div className="flex items-center gap-4 text-xs">
            <span className="hidden text-[#F5C518] font-semibold sm:inline">
              Département d&apos;Informatique — 2025/2026
            </span>
            <Link
              to={`/register${buildTopicAuthQuery(pendingTopicCode)}`}
              className="rounded-[5px] border border-white/30 bg-white/10 px-3.5 py-1.5 font-semibold text-white hover:bg-white/20"
            >
              Créer un compte
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6">
        <div className="mb-6 text-center">
          <h1 className="font-heading text-2xl font-bold uppercase tracking-[0.03em] text-[#21385C]">
            CONNEXION — PFE CONNECT
          </h1>
          <div className="mx-auto my-2.5 flex w-32 items-center justify-center">
            <span className="h-px flex-1 bg-[#B8C6D9]" />
            <span className="h-[3px] w-10 bg-[#34A4DF]" />
            <span className="h-px flex-1 bg-[#B8C6D9]" />
          </div>
        </div>

        <div
          className={
            hasDemoPanel
              ? 'grid w-full gap-8 lg:grid-cols-12 items-start'
              : 'mx-auto w-full max-w-md'
          }
        >
          {/* Login Form Card */}
          <div className={hasDemoPanel ? 'lg:col-span-5' : 'w-full'}>
            <Card title="Connexion">
              {error && (
                <div className="mb-4">
                  <AlertBanner type="error" message={error} onDismiss={() => setError(null)} />
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <label className="label-field" htmlFor="email">
                    Adresse e-mail universitaire
                  </label>
                  <input
                    id="email"
                    type="email"
                    placeholder="prenom.nom@univ-pfe.dz"
                    className="input-field"
                    {...register('email')}
                  />
                  {errors.email && (
                    <p className="mt-1 text-xs text-red-700">{errors.email.message}</p>
                  )}
                </div>

                <div>
                  <label className="label-field" htmlFor="password">
                    Mot de passe
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="••••••••"
                      className="input-field pr-10"
                      {...register('password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                      title={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition-colors hover:text-[#3D4D6B]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="mt-1 text-xs text-red-700">{errors.password.message}</p>
                  )}
                </div>

                <Button type="submit" disabled={submitting} className="w-full">
                  {submitting ? 'Connexion en cours...' : 'Se connecter'}
                  <ArrowRight className="h-4 w-4" />
                </Button>

                <div className="border-t border-[#DCE3EC] pt-3 text-center text-xs font-medium text-[#2E415B] space-y-1">
                  <div>
                    Nouvel étudiant ?{' '}
                    <Link
                      to={`/register${buildTopicAuthQuery(pendingTopicCode)}`}
                      className="font-semibold text-[#1E75AD] hover:text-[#21385C] hover:underline"
                    >
                      Créer un compte étudiant
                    </Link>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Vous êtes enseignant ?{' '}
                    <Link
                      to="/register/professor"
                      className="font-semibold text-[#3D4D6B] hover:text-[#21385C] hover:underline"
                    >
                      Inscription enseignant
                    </Link>
                  </div>
                </div>
              </form>
            </Card>
          </div>

          {/* Demo Quick Access Panel (only when demoMode is explicitly enabled) */}
          {hasDemoPanel && (
            <div className="lg:col-span-7">
              <Card title="Accès rapide — Comptes de démonstration">
                <div className="overflow-hidden rounded-[4px] border border-[#D8DEE6]">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="univ-table-head text-white">
                        <th className="w-32 border-r border-white/20 px-3 py-2.5 text-center text-xs font-bold">
                          Rôle
                        </th>
                        <th className="px-4 py-2.5 text-left text-xs font-bold">
                          Compte &amp; Scénario de Démonstration
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D8DEE6]">
                      {demoAccounts.map((acc, idx) => (
                        <tr
                          key={acc.email}
                          className={idx % 2 === 0 ? 'bg-[#EFEFEF]' : 'bg-white'}
                        >
                          <td className="border-r border-[#D8DEE6] px-3 py-3.5 text-center align-middle">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white ${
                                acc.role === 'ADMIN'
                                  ? 'bg-[#3D4D6B]'
                                  : acc.role === 'PROFESSOR'
                                  ? 'bg-[#2896D3]'
                                  : 'bg-[#198754]'
                              }`}
                            >
                              {t.roles[acc.role]}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 align-middle">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-[#21385C] truncate">
                                  {cleanDisplayName(acc.full_name)}
                                </div>
                                <div className="mt-0.5 text-xs italic text-slate-600">
                                  {acc.scenario_label}
                                </div>
                                <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                                  {acc.email}
                                </div>
                              </div>
                              <Button
                                size="sm"
                                disabled={submitting}
                                onClick={() => handleDemoClick(acc.email)}
                              >
                                Ouvrir la session
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 rounded-[4px] border border-[#D8DEE6] border-l-4 border-l-[#34A4DF] bg-[#F8FAFC] px-4 py-3 text-xs text-[#1E2D44]">
                  <strong>Identifiants manuels de démonstration :</strong> Étudiants :{' '}
                  <code className="rounded bg-white px-1.5 py-0.5 border border-slate-200">Student123!</code> · Enseignants :{' '}
                  <code className="rounded bg-white px-1.5 py-0.5 border border-slate-200">Prof123!</code> · Administrateur :{' '}
                  <code className="rounded bg-white px-1.5 py-0.5 border border-slate-200">Admin123!</code>
                </div>
              </Card>
            </div>
          )}
        </div>
      </main>

      <footer className="bg-[#3D4D6B] py-3.5 text-center text-xs text-slate-100">
        {t.appName} — {t.departmentDefault} · Université 20 Août 1955 Skikda
      </footer>
    </div>
  );
};
