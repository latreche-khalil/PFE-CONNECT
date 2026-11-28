import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  GraduationCap,
  Presentation,
  Shield,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { t } from '../i18n/fr';

export const LandingPage: React.FC = () => {
  const { user } = useAuth();

  const dashboardPath = user
    ? user.role === 'ADMIN'
      ? '/admin'
      : user.role === 'PROFESSOR'
      ? '/professor'
      : '/student'
    : '/login';

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#223247] flex flex-col">
      {/* Official University Portal Top Navbar */}
      <header className="univ-header sticky top-0 z-30 text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 lg:px-6">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/80 bg-white text-xs font-extrabold shadow-sm">
              <span className="leading-none text-center">
                <span className="block text-[10px] text-[#374A67]">INFO</span>
                <span className="block text-[11px] text-[#1E6E43]">PFE</span>
              </span>
            </div>
            <div>
              <div className="text-sm font-bold tracking-wide text-white">{t.appName}</div>
              <div className="text-[11px] text-slate-300">{t.departmentDefault}</div>
            </div>
          </Link>

          <nav className="hidden items-center gap-5 text-[13px] md:flex">
            <a href="#accueil" className="font-semibold text-[#F5C518]">
              Accueil
            </a>
            <a href="#comment-utiliser" className="text-slate-100 hover:text-[#F5C518]">
              Comment l&apos;utiliser
            </a>
            <a href="#roles" className="text-slate-100 hover:text-[#F5C518]">
              Espaces par rôle
            </a>
            <a href="#cycle" className="text-slate-100 hover:text-[#F5C518]">
              Cycle de vie PFE
            </a>
            <Link to="/presentation" className="inline-flex items-center gap-1 font-semibold text-[#F5C518] hover:underline">
              <Presentation className="h-3.5 w-3.5" />
              Présentation
            </Link>
            <Link to="/faq" className="text-slate-100 hover:text-[#F5C518]">
              Aide &amp; FAQ
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#0D6EFD] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0B5ED7]"
              >
                Mon espace ({t.roles[user.role]})
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-[4px] border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
                >
                  Se connecter
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#0D6EFD] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0B5ED7]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Créer un compte
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="accueil" className="border-b border-[#D8DEE6] bg-white">
        <div className="mx-auto max-w-5xl px-4 py-12 text-center lg:py-16">
          <span className="univ-pill mb-3">
            Licence 3 (SI / ISIL) · Master 2 (IA, Sécurité, RSD, Data Science, GL, SI)
          </span>
          <h1 className="mt-2 text-2xl font-bold uppercase tracking-wide text-[#374A67] sm:text-3xl">
            PFE CONNECT — GESTION INTELLIGENTE DES PROJETS DE FIN D&apos;ÉTUDES
          </h1>
          <div className="mx-auto mt-3 h-[3px] w-14 rounded-full bg-[#2BA6E0]" />

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Plateforme complète de gestion du cycle PFE : choix des sujets, formation des groupes,
            matching IA étudiant–encadrant, suivi en 7 étapes, planification des jurys et notes officielles.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={user ? dashboardPath : '/login'}
              className="inline-flex items-center gap-2 rounded-[4px] bg-[#0D6EFD] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0B5ED7]"
            >
              {user ? 'Accéder à mon espace' : 'Se connecter'}
              <ArrowRight className="h-4 w-4" />
            </Link>
            {!user && (
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-[4px] border border-[#374A67]/40 bg-white px-5 py-2.5 text-sm font-semibold text-[#374A67] hover:bg-[#F0F4F8]"
              >
                <UserPlus className="h-4 w-4" />
                Créer un compte
              </Link>
            )}
            <Link
              to="/presentation"
              className="inline-flex items-center gap-2 rounded-[4px] border border-[#0D6EFD]/40 bg-[#EFF6FF] px-5 py-2.5 text-sm font-semibold text-[#0D6EFD] hover:bg-[#DBEAFE]"
            >
              <Presentation className="h-4 w-4" />
              Présentation du projet
            </Link>
          </div>

          {/* 4 Institutional Pillar Boxes */}
          <div className="mt-10 grid gap-4 text-left sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[4px] border border-[#D8DEE6] border-t-2 border-t-[#2BA6E0] bg-[#F8FAFC] p-4">
              <Sparkles className="h-5 w-5 text-[#0D6EFD]" />
              <div className="mt-2 text-sm font-bold text-[#2C4B7C]">Matching IA</div>
              <p className="mt-1 text-xs text-slate-600">
                Recommandation expliquée de sujets, binômes et encadrants selon les compétences.
              </p>
            </div>
            <div className="rounded-[4px] border border-[#D8DEE6] border-t-2 border-t-[#2BA6E0] bg-[#F8FAFC] p-4">
              <ClipboardCheck className="h-5 w-5 text-[#0D6EFD]" />
              <div className="mt-2 text-sm font-bold text-[#2C4B7C]">Suivi en 7 Étapes</div>
              <p className="mt-1 text-xs text-slate-600">
                Livrables versionnés, avancement évalué par l&apos;encadrant et suivi des délais.
              </p>
            </div>
            <div className="rounded-[4px] border border-[#D8DEE6] border-t-2 border-t-[#2BA6E0] bg-[#F8FAFC] p-4">
              <Cpu className="h-5 w-5 text-[#0D6EFD]" />
              <div className="mt-2 text-sm font-bold text-[#2C4B7C]">Jurys &amp; Planning</div>
              <p className="mt-1 text-xs text-slate-600">
                Affectation automatique des jurys, salles et créneaux sans conflit.
              </p>
            </div>
            <div className="rounded-[4px] border border-[#D8DEE6] border-t-2 border-t-[#2BA6E0] bg-[#F8FAFC] p-4">
              <Award className="h-5 w-5 text-[#0D6EFD]" />
              <div className="mt-2 text-sm font-bold text-[#2C4B7C]">Notation Officielle</div>
              <p className="mt-1 text-xs text-slate-600">
                Grille pondérée saisie par le jury et validée par le département.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How to Use — 4 Clear Steps */}
      <section id="comment-utiliser" className="mx-auto w-full max-w-6xl px-4 py-12">
        <div className="text-center">
          <h2 className="text-xl font-bold uppercase tracking-wide text-[#374A67]">
            COMMENT UTILISER LA PLATEFORME ?
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Un parcours simple en 4 étapes, de l&apos;idée initiale jusqu&apos;à la soutenance.
          </p>
          <div className="mx-auto mt-2.5 h-[2.5px] w-12 rounded-full bg-[#2BA6E0]" />
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: 'ÉTAPE 1',
              title: 'Connexion ou Inscription',
              desc: "Créez votre compte Étudiant (L3 SI/ISIL ou Master 2) ou Enseignant, ou utilisez l'accès rapide de démonstration pour tester les 3 espaces.",
            },
            {
              step: 'ÉTAPE 2',
              title: 'Sujet & Analyse IA',
              desc: "Parcourez le catalogue filtrable des sujets proposés (avec recommandation IA personnalisée) ou déposez votre propre idée analysée par NLP.",
            },
            {
              step: 'ÉTAPE 3',
              title: 'Encadrement & Suivi (7 étapes)',
              desc: "Envoyez votre demande à l'encadrant le plus compatible. Une fois accepté, déposez vos livrables et suivez l'avancement officiel évalué par votre encadrant.",
            },
            {
              step: 'ÉTAPE 4',
              title: 'Soutenance & Note Finale',
              desc: "L'administration génère les jurys et horaires via OR-Tools, les membres du jury saisissent leurs évaluations et le département publie la note.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="overflow-hidden rounded-[4px] border border-[#D8DEE6] bg-white shadow-[0_2px_8px_rgba(34,50,71,0.06)]"
            >
              <div className="bg-[#3B4C66] px-4 py-2 text-xs font-bold tracking-wider text-[#F5C518]">
                {item.step}
              </div>
              <div className="p-4">
                <h3 className="text-sm font-bold text-[#2C4B7C]">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Role Guide Section */}
      <section id="roles" className="border-y border-[#D8DEE6] bg-white py-12">
        <div className="mx-auto max-w-6xl px-4">
          <div className="text-center">
            <h2 className="text-xl font-bold uppercase tracking-wide text-[#374A67]">
              GUIDE PAR ESPACE UTILISATEUR
            </h2>
            <div className="mx-auto mt-2.5 h-[2.5px] w-12 rounded-full bg-[#2BA6E0]" />
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            {/* Student */}
            <div className="overflow-hidden rounded-[4px] border border-[#D8DEE6] bg-[#F8FAFC] shadow-sm">
              <div className="flex items-center gap-2 bg-[#3B4C66] px-5 py-3 text-white">
                <GraduationCap className="h-4 w-4 text-[#F5C518]" />
                <h3 className="text-sm font-bold">Espace Étudiant (L3 &amp; Master 2)</h3>
              </div>
              <ul className="space-y-2.5 p-5 text-xs text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D6EFD]" />
                  <span>Explorer les sujets proposés par domaine/niveau ou via recommandations IA.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D6EFD]" />
                  <span>Déposer une idée personnelle (monôme ou groupe) et lancer l&apos;analyse IA.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D6EFD]" />
                  <span>Comparer les encadrants compatibles et envoyer une demande en un clic.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D6EFD]" />
                  <span>Déposer les livrables des 7 étapes, suivre l&apos;avancement encadrant et consulter la note officielle.</span>
                </li>
              </ul>
            </div>

            {/* Professor */}
            <div className="overflow-hidden rounded-[4px] border border-[#D8DEE6] bg-[#F8FAFC] shadow-sm">
              <div className="flex items-center gap-2 bg-[#3B4C66] px-5 py-3 text-white">
                <Users className="h-4 w-4 text-[#F5C518]" />
                <h3 className="text-sm font-bold">Espace Enseignant (Encadrant &amp; Jury)</h3>
              </div>
              <ul className="space-y-2.5 p-5 text-xs text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D6EFD]" />
                  <span>Publier des sujets PFE et gérer sa capacité d&apos;encadrement et disponibilités.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D6EFD]" />
                  <span>Accepter ou refuser les demandes (capacité protégée transactionnellement).</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D6EFD]" />
                  <span>Suivre les 7 étapes des projets encadrés, valider ou demander révision.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D6EFD]" />
                  <span>Évaluer les soutenances dans l&apos;onglet séparé « Mes Jurys &amp; Notes ».</span>
                </li>
              </ul>
            </div>

            {/* Admin */}
            <div className="overflow-hidden rounded-[4px] border border-[#D8DEE6] bg-[#F8FAFC] shadow-sm">
              <div className="flex items-center gap-2 bg-[#3B4C66] px-5 py-3 text-white">
                <Shield className="h-4 w-4 text-[#F5C518]" />
                <h3 className="text-sm font-bold">Espace Administration / Département</h3>
              </div>
              <ul className="space-y-2.5 p-5 text-xs text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D6EFD]" />
                  <span>Superviser les KPIs temps réel, les capacités et les projets du département.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D6EFD]" />
                  <span>Gérer salles, créneaux, conflits d&apos;intérêt et lancer le solveur OR-Tools.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D6EFD]" />
                  <span>Vérifier la validation indépendante des 8 contraintes dures et exporter en CSV.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D6EFD]" />
                  <span>Configurer la grille de notation (100%) et approuver les notes finales.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 7-Stage PFE Lifecycle Strip */}
      <section id="cycle" className="mx-auto w-full max-w-6xl px-4 py-12">
        <div className="text-center">
          <h2 className="text-xl font-bold uppercase tracking-wide text-[#374A67]">
            CYCLE DE SUIVI DU MÉMOIRE EN 7 ÉTAPES
          </h2>
          <div className="mx-auto mt-2.5 h-[2.5px] w-12 rounded-full bg-[#2BA6E0]" />
        </div>

        <div className="mt-7 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
          {[
            ['1', 'Proposition', 'Cadrage & validation'],
            ['2', 'Cahier des charges', 'Analyse des besoins'],
            ['3', 'Conception UML', 'Architecture & Modèles'],
            ['4', 'Implémentation', 'Code & Prototypes'],
            ['5', 'Tests & Validation', 'Tests & Benchmarks'],
            ['6', 'Documentation', 'Rédaction Mémoire'],
            ['7', 'Revue Finale', 'Autorisation Jury'],
          ].map(([num, name, desc]) => (
            <div
              key={num}
              className="rounded-[4px] border border-[#D8DEE6] bg-white p-3 text-center shadow-sm"
            >
              <div className="mx-auto flex h-7 w-7 items-center justify-center rounded-full bg-[#2F7CF6] text-xs font-bold text-white">
                {num}
              </div>
              <div className="mt-2 text-xs font-bold text-[#2C4B7C]">{name}</div>
              <div className="mt-0.5 text-[11px] text-slate-500">{desc}</div>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-[4px] border border-[#D8DEE6] border-l-4 border-l-[#2BA6E0] bg-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-sm font-bold text-[#2C4B7C]">
              Prêt à découvrir PFE CONNECT en action ?
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              Connectez-vous avec un compte de démonstration en un clic ou créez votre propre compte.
            </p>
          </div>
          <div className="flex gap-2.5">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#0D6EFD] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B5ED7]"
            >
              Ouvrir le portail <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#374A67]/40 bg-white px-4 py-2 text-xs font-semibold text-[#374A67] hover:bg-[#F0F4F8]"
            >
              Créer un compte
            </Link>
          </div>
        </div>
      </section>

      <footer className="mt-auto border-t border-[#D8DEE6] bg-[#374A67] py-4 text-center text-xs text-slate-200">
        {t.appName} — {t.departmentDefault} · Plateforme Universitaire de Gestion des Projets de Fin
        d&apos;Études
      </footer>
    </div>
  );
};
