import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Eye, EyeOff, GraduationCap, Shield, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorMessage } from '../api/client';
import { t } from '../i18n/fr';
import { cleanDisplayName } from '../utils/format';
import { buildTopicAuthQuery, mergePublicContext, readPublicContext } from '../utils/publicContext';
import { AlertBanner, Button, Card } from '../components/ui';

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
  const pendingTopicTitle = guestCtx.pendingTopicTitle || '';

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
          <div className="flex items-center gap-4 text-xs">
            <span className="hidden text-[#F5C518] font-semibold sm:inline">
              Département d&apos;Informatique — 2026/2027
            </span>
            <Link
              to={`/register${buildTopicAuthQuery(pendingTopicCode)}`}
              className="rounded border border-white/30 bg-white/10 px-3 py-1.5 font-medium text-white hover:bg-white/20"
            >
              Créer un compte
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-8">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold uppercase tracking-wide text-[#374A67]">
            CONNEXION — PFE CONNECT
          </h1>
          <div className="mx-auto mt-2.5 h-[2.5px] w-12 rounded-full bg-[#2BA6E0]" />
          {pendingTopicCode && (
            <div className="mx-auto mt-4 max-w-xl rounded border border-blue-200 bg-blue-50/80 px-4 py-2 text-xs text-[#1E3A5F]">
              Connexion pour accéder au sujet <strong>{pendingTopicCode}</strong>
              {pendingTopicTitle ? ` — ${pendingTopicTitle}` : ''}. Il s&apos;ouvrira
              automatiquement après connexion.
            </div>
          )}
        </div>
        <div className="grid w-full gap-8 lg:grid-cols-12 items-start">
          {/* Left Login Form + Institutional Pillars */}
          <div className="space-y-5 lg:col-span-5">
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
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition-colors hover:text-[#374A67]"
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

                <div className="border-t border-[#D8DEE6] pt-3 text-center text-xs text-slate-600">
                  Nouveau sur la plateforme ?{' '}
                  <Link to="/register" className="font-semibold text-[#0D6EFD] hover:underline">
                    Créer un compte (Étudiant ou Enseignant)
                  </Link>
                </div>
              </form>
            </Card>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-[4px] border border-[#D8DEE6] border-t-2 border-t-[#2BA6E0] bg-white p-3 shadow-[0_2px_6px_rgba(34,50,71,0.05)]">
                <GraduationCap className="mx-auto h-5 w-5 text-[#374A67]" />
                <div className="mt-1.5 text-xs font-bold text-[#2C4B7C]">Étudiants</div>
                <div className="text-[11px] text-slate-500">Projets &amp; Suivi</div>
              </div>
              <div className="rounded-[4px] border border-[#D8DEE6] border-t-2 border-t-[#2BA6E0] bg-white p-3 shadow-[0_2px_6px_rgba(34,50,71,0.05)]">
                <Users className="mx-auto h-5 w-5 text-[#374A67]" />
                <div className="mt-1.5 text-xs font-bold text-[#2C4B7C]">Enseignants</div>
                <div className="text-[11px] text-slate-500">Encadrement &amp; Jury</div>
              </div>
              <div className="rounded-[4px] border border-[#D8DEE6] border-t-2 border-t-[#2BA6E0] bg-white p-3 shadow-[0_2px_6px_rgba(34,50,71,0.05)]">
                <Shield className="mx-auto h-5 w-5 text-[#374A67]" />
                <div className="mt-1.5 text-xs font-bold text-[#2C4B7C]">Département</div>
                <div className="text-[11px] text-slate-500">Jurys &amp; Rapports</div>
              </div>
            </div>
          </div>

          {/* Right Demo Quick Access Panel — Official University Portal Table Style */}
          <div className="lg:col-span-7">
            {demoMode && demoAccounts.length > 0 ? (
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
                                  ? 'bg-[#374A67]'
                                  : acc.role === 'PROFESSOR'
                                  ? 'bg-[#0D6EFD]'
                                  : 'bg-[#198754]'
                              }`}
                            >
                              {t.roles[acc.role]}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 align-middle">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-[#2C4B7C] truncate">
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

                <div className="mt-4 rounded-[4px] border border-[#D8DEE6] border-l-4 border-l-[#2BA6E0] bg-[#F8FAFC] px-4 py-3 text-xs text-[#223247]">
                  <strong>Identifiants manuels de démonstration :</strong> Étudiants :{' '}
                  <code className="rounded bg-white px-1.5 py-0.5 border border-slate-200">Student123!</code> · Enseignants :{' '}
                  <code className="rounded bg-white px-1.5 py-0.5 border border-slate-200">Prof123!</code> · Administrateur :{' '}
                  <code className="rounded bg-white px-1.5 py-0.5 border border-slate-200">Admin123!</code>
                </div>
              </Card>
            ) : (
              <Card title="Accès sécurisé">
                <p className="text-sm text-slate-600">
                  Veuillez utiliser vos identifiants institutionnels délivrés par le département
                  d&apos;informatique pour accéder à votre espace PFE CONNECT.
                </p>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
