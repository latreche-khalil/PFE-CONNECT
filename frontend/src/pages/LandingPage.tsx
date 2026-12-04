import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  ArrowRight, 
  BookOpen, 
  Users, 
  FolderKanban,
  Search,
  CheckCircle,
  Award
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { UniversityLogo } from '../components/ui';

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [overviewStats, setOverviewStats] = useState<{
    open_topics_count: number;
    supervisors_count: number;
    domains_count: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    api
      .get('/public/matching/overview')
      .then((res) => {
        if (!active || !res.data) return;
        setOverviewStats({
          open_topics_count: Number(res.data.open_topics_count ?? 0),
          supervisors_count: Number(res.data.supervisors_count ?? 0),
          domains_count: Number(res.data.domains_count ?? 0),
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const dashboardPath = user
    ? user.role === 'ADMIN'
      ? '/admin'
      : user.role === 'PROFESSOR'
      ? '/professor'
      : '/student'
    : '/login';

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-4">
          <div className="flex items-center justify-between">
            <Link to="/" className="flex items-center gap-3">
              <UniversityLogo size="nav" variant="rounded" />
              <div>
                <div className="text-lg font-bold text-[#1E3A5F]">PFE CONNECT</div>
                <div className="text-xs text-gray-500">Gestion des Projets de Fin d'Études</div>
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-6">
              <a href="#fonctionnalites" className="text-sm text-gray-600 hover:text-[#1E3A5F]">Fonctionnalités</a>
              <a href="#processus" className="text-sm text-gray-600 hover:text-[#1E3A5F]">Processus</a>
              <Link to="/faq" className="text-sm text-gray-600 hover:text-[#1E3A5F]">Aide</Link>
            </nav>

            <div className="flex items-center gap-3">
              {user ? (
                <Link
                  to={dashboardPath}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-medium text-white hover:bg-[#162D4B]"
                >
                  Mon Espace
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/catalog"
                    className="text-sm font-medium text-gray-700 hover:text-[#1E3A5F]"
                  >
                    Catalogue
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-medium text-white hover:bg-[#162D4B]"
                  >
                    Se connecter
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-to-b from-[#F8FAFC] to-white py-20">
        <div className="mx-auto max-w-7xl px-4">
          <div className="grid gap-12 lg:grid-cols-2 lg:gap-16 items-center">
            <div>
              <div className="inline-block rounded-full bg-blue-50 px-4 py-1.5 text-sm font-medium text-[#1E3A5F] mb-6">
                Plateforme Universitaire Complète
              </div>
              <h1 className="text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl mb-6">
                Gérez vos projets de fin d'études{' '}
                <span className="text-[#1E3A5F]">de A à Z</span>
              </h1>
              <p className="text-lg text-gray-600 mb-8 leading-relaxed">
                Une solution complète pour les départements universitaires : découverte de sujets, 
                formation d'équipes, encadrement, suivi de l'avancement et planification des soutenances.
              </p>

              <div className="flex flex-wrap gap-4 mb-12">
                <Link
                  to="/catalog"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1E3A5F] px-6 py-3 text-base font-semibold text-white hover:bg-[#162D4B]"
                >
                  <Search className="h-5 w-5" />
                  Explorer les sujets
                </Link>
                <Link
                  to="/matching"
                  className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-6 py-3 text-base font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Matching IA
                  <ArrowRight className="h-5 w-5" />
                </Link>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-6 border-t border-gray-200 pt-8">
                <div>
                  <div className="text-3xl font-bold text-[#1E3A5F]">
                    {overviewStats ? overviewStats.open_topics_count : '—'}
                  </div>
                  <div className="text-sm text-gray-600">Sujets Ouverts</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-[#1E3A5F]">
                    {overviewStats ? overviewStats.supervisors_count : '—'}
                  </div>
                  <div className="text-sm text-gray-600">Enseignants</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-[#1E3A5F]">
                    {overviewStats ? overviewStats.domains_count : '—'}
                  </div>
                  <div className="text-sm text-gray-600">Domaines</div>
                </div>
              </div>
            </div>

            <div className="relative">
              <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-xl">
                <div className="mb-6">
                  <div className="inline-block rounded-lg bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                    Accès Public
                  </div>
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-4">
                  Découverte & Matching Intelligent
                </h3>
                <p className="text-sm text-gray-600 mb-6">
                  Explorez les sujets disponibles et obtenez des recommandations personnalisées basées sur vos compétences.
                </p>
                <div className="space-y-3 mb-6">
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-gray-50">
                    <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-gray-700">
                      Matching sémantique multilingue (FR/EN/AR)
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-gray-50">
                    <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-gray-700">
                      Recommandations basées sur vos compétences
                    </div>
                  </div>
                  <div className="flex items-start gap-3 p-3 rounded-lg bg-gray-50">
                    <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-gray-700">
                      Aucun compte requis pour explorer
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => navigate('/matching')}
                  className="w-full rounded-lg bg-[#1E3A5F] px-4 py-3 text-sm font-semibold text-white hover:bg-[#162D4B]"
                >
                  Essayer le Matching IA
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="fonctionnalites" className="py-20 bg-white">
        <div className="mx-auto max-w-7xl px-4">
          <div className="text-center mb-16">
            <div className="inline-block rounded-full bg-blue-50 px-4 py-1.5 text-sm font-medium text-[#1E3A5F] mb-4">
              Fonctionnalités
            </div>
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              Tout ce dont vous avez besoin
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              De la découverte des sujets jusqu'à la soutenance finale
            </p>
          </div>

          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {/* Feature 1 */}
            <div className="rounded-xl border border-gray-200 bg-white p-6 hover:shadow-lg transition-shadow">
              <div className="mb-4 inline-flex items-center justify-center rounded-lg bg-blue-50 p-3">
                <Search className="h-6 w-6 text-[#1E3A5F]" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Découverte de Sujets
              </h3>
              <p className="text-sm text-gray-600">
                Parcourez un catalogue structuré de sujets PFE avec filtres par domaine, niveau académique et encadrant.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="rounded-xl border border-gray-200 bg-white p-6 hover:shadow-lg transition-shadow">
              <div className="mb-4 inline-flex items-center justify-center rounded-lg bg-green-50 p-3">
                <Users className="h-6 w-6 text-green-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Formation d'Équipes
              </h3>
              <p className="text-sm text-gray-600">
                Constituez des binômes ou groupes (1-4 étudiants) avec validation mutuelle et contrôles académiques.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="rounded-xl border border-gray-200 bg-white p-6 hover:shadow-lg transition-shadow">
              <div className="mb-4 inline-flex items-center justify-center rounded-lg bg-purple-50 p-3">
                <FolderKanban className="h-6 w-6 text-purple-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Suivi de Projet
              </h3>
              <p className="text-sm text-gray-600">
                Gérez les jalons, tâches, livrables et commentaires dans un espace centralisé et transparent.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="rounded-xl border border-gray-200 bg-white p-6 hover:shadow-lg transition-shadow">
              <div className="mb-4 inline-flex items-center justify-center rounded-lg bg-orange-50 p-3">
                <BookOpen className="h-6 w-6 text-orange-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Encadrement
              </h3>
              <p className="text-sm text-gray-600">
                Validation des étapes, retours structurés et suivi de l'avancement en temps réel par l'encadrant.
              </p>
            </div>

            {/* Feature 5 */}
            <div className="rounded-xl border border-gray-200 bg-white p-6 hover:shadow-lg transition-shadow">
              <div className="mb-4 inline-flex items-center justify-center rounded-lg bg-red-50 p-3">
                <Award className="h-6 w-6 text-red-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Évaluation
              </h3>
              <p className="text-sm text-gray-600">
                Grilles d'évaluation personnalisables, notation de jury et génération automatique de procès-verbaux.
              </p>
            </div>

            {/* Feature 6 */}
            <div className="rounded-xl border border-gray-200 bg-white p-6 hover:shadow-lg transition-shadow">
              <div className="mb-4 inline-flex items-center justify-center rounded-lg bg-cyan-50 p-3">
                <CheckCircle className="h-6 w-6 text-cyan-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Planification
              </h3>
              <p className="text-sm text-gray-600">
                Génération automatique des plannings de soutenance sans conflits avec affectation optimale des jurys.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Process Section */}
      <section id="processus" className="py-20 bg-gray-50">
        <div className="mx-auto max-w-7xl px-4">
          <div className="text-center mb-16">
            <div className="inline-block rounded-full bg-blue-50 px-4 py-1.5 text-sm font-medium text-[#1E3A5F] mb-4">
              Processus
            </div>
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              Le cycle complet du PFE
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              De la découverte initiale jusqu'à la soutenance finale
            </p>
          </div>

          <div className="relative">
            {/* Timeline line */}
            <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gray-200 hidden md:block" />

            <div className="space-y-8">
              {[
                { step: '01', title: 'Découverte', desc: 'Explorer les sujets disponibles par domaine et niveau' },
                { step: '02', title: 'Matching', desc: 'Obtenir des recommandations basées sur les compétences' },
                { step: '03', title: 'Équipe', desc: 'Former un binôme ou groupe selon les règles' },
                { step: '04', title: 'Encadrement', desc: 'Validation de l\'encadrant et démarrage du projet' },
                { step: '05', title: 'Réalisation', desc: 'Suivi des jalons, livrables et avancement' },
                { step: '06', title: 'Évaluation', desc: 'Validation finale et préparation de la soutenance' },
                { step: '07', title: 'Soutenance', desc: 'Présentation devant jury et obtention de la note' },
              ].map((item, idx) => (
                <div key={idx} className="relative flex items-start gap-6">
                  <div className="flex-shrink-0 relative z-10">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-[#1E3A5F] text-white font-bold">
                      {item.step}
                    </div>
                  </div>
                  <div className="flex-1 pt-2">
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">{item.title}</h3>
                    <p className="text-gray-600">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-[#1E3A5F]">
        <div className="mx-auto max-w-4xl px-4 text-center">
          <h2 className="text-3xl font-bold text-white mb-4">
            Prêt à commencer ?
          </h2>
          <p className="text-lg text-blue-100 mb-8">
            Explorez les sujets disponibles ou connectez-vous à votre espace
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link
              to="/catalog"
              className="inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 text-base font-semibold text-[#1E3A5F] hover:bg-gray-100"
            >
              <Search className="h-5 w-5" />
              Parcourir le catalogue
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-lg border-2 border-white bg-transparent px-6 py-3 text-base font-semibold text-white hover:bg-white/10"
            >
              Se connecter
              <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-200 bg-white py-12">
        <div className="mx-auto max-w-7xl px-4">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <div className="flex items-center gap-3 mb-4">
                <UniversityLogo size="nav" variant="rounded" />
                <div>
                  <div className="font-bold text-[#1E3A5F]">PFE CONNECT</div>
                  <div className="text-xs text-gray-500">Gestion des Projets de Fin d'Études</div>
                </div>
              </div>
              <p className="text-sm text-gray-600 mb-4">
                Une plateforme complète pour faciliter la gestion des projets de fin d'études 
                dans les établissements universitaires.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-gray-900 mb-3">Plateforme</h3>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><Link to="/catalog" className="hover:text-[#1E3A5F]">Catalogue</Link></li>
                <li><Link to="/matching" className="hover:text-[#1E3A5F]">Matching IA</Link></li>
                <li><Link to="/login" className="hover:text-[#1E3A5F]">Se connecter</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="font-semibold text-gray-900 mb-3">Support</h3>
              <ul className="space-y-2 text-sm text-gray-600">
                <li><Link to="/faq" className="hover:text-[#1E3A5F]">FAQ</Link></li>
                <li><Link to="/faq" className="hover:text-[#1E3A5F]">Aide</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-8 border-t border-gray-200 pt-8 text-center text-sm text-gray-500">
            © 2026 PFE CONNECT. Développé pour les établissements universitaires.
          </div>
        </div>
      </footer>
    </div>
  );
};
