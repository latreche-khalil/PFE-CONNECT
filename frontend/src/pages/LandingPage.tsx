import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FileText,
  FolderKanban,
  GraduationCap,
  HelpCircle,
  LifeBuoy,
  Lock,
  Menu,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { t } from '../i18n/fr';
import { Modal } from '../components/ui';
import { PublicCatalogTopic, PublicLandingOverview } from '../types';

type Lang = 'en' | 'fr';
type PreviewTab = 'matching' | 'student' | 'supervisor' | 'admin';
type InfoModalKind = null | 'contact' | 'privacy';

const COPY = {
  en: {
    identity: 'Connecting Students, Supervisors, and Academic Departments.',
    footerSubtitle: 'Academic Project Lifecycle Management',
    nav: {
      home: 'Home',
      about: 'About',
      academicUnits: 'Academic Units',
      howItWorks: 'How It Works',
      help: 'Help',
      signIn: 'Sign In',
      workspace: 'My Workspace',
    },
    hero: {
      heading: 'A Unified Platform for Academic Project Management',
      description:
        'A collaborative digital environment connecting students, supervisors, and academic departments throughout the graduation project journey — from discovering suitable topics to final evaluation and defense.',
      primaryCta: 'Explore Project Topics',
      secondaryCta: 'Sign In to Your Workspace',
      matchingLink: 'Try Public AI Matching',
      notePrefix: 'Explore project recommendations without creating an account.',
      stats: {
        topics: 'Open Topics',
        supervisors: 'Supervisors',
        domains: 'Academic Domains',
      },
      previewTitle: 'Matching Interface & Recommended Topics',
      previewBadge: 'Open Public Access',
      previewOpenCatalog: 'View all topics',
      previewTryMatching: 'Run AI Matching',
    },
    about: {
      eyebrow: 'About PFE CONNECT',
      heading: 'One Platform. A Connected Academic Journey.',
      description:
        'PFE CONNECT brings together the essential processes of graduation project management in one organized academic environment, facilitating collaboration, supervision, and coordination between students, teachers, and academic departments.',
      roles: [
        {
          title: 'Students',
          points: ['Discover topics', 'Find suitable projects', 'Collaborate with teams'],
        },
        {
          title: 'Supervisors',
          points: ['Manage supervision', 'Monitor progress', 'Provide feedback'],
        },
        {
          title: 'Departments',
          points: ['Manage academic topics', 'Coordinate projects', 'Organize evaluations'],
        },
      ],
    },
    lifecycle: {
      eyebrow: 'How It Works',
      heading: 'End-to-End Graduation Project Lifecycle',
      subtitle: 'Structured academic continuity from initial topic exploration to the final defense jury.',
      stages: [
        { code: '01', name: 'DISCOVER', desc: 'Browse open topics across domains and levels.' },
        { code: '02', name: 'MATCHING', desc: 'Align student skills with topics and supervisors.' },
        { code: '03', name: 'TEAM FORMATION', desc: 'Form project teams under department rules.' },
        { code: '04', name: 'PROJECT DEVELOPMENT', desc: 'Track milestones, tasks, and deliverables.' },
        { code: '05', name: 'SUPERVISION', desc: 'Receive ongoing feedback and stage validation.' },
        { code: '06', name: 'EVALUATION', desc: 'Apply structured rubrics and jury grading.' },
        { code: '07', name: 'FINAL DEFENSE', desc: 'Schedule conflict-free defense committees.' },
      ],
    },
    services: {
      eyebrow: 'Academic Services',
      heading: 'Core Services Across the Academic Workflow',
      subtitle: 'Public access for discovery and matching; authenticated workspaces for project execution and governance.',
      openLabel: 'Open Access',
      authLabel: 'Sign In Required',
      items: [
        {
          title: 'Topic Discovery & Matching',
          desc: 'Explore open graduation topics and compute explainable compatibility recommendations.',
          to: '/matching',
          isPublic: true,
        },
        {
          title: 'Student–Supervisor Matching',
          desc: 'Connect projects with compatible academic supervisors while respecting real capacities.',
          to: '/matching',
          isPublic: true,
        },
        {
          title: 'Team Management',
          desc: 'Create graduation teams with mutual invitation approval and cohort policy checks.',
          to: '/login',
          isPublic: false,
        },
        {
          title: 'Project Tracking',
          desc: 'Manage project stages, deliverables, tasks, and revision milestones transparently.',
          to: '/login',
          isPublic: false,
        },
        {
          title: 'Supervision & Evaluation',
          desc: 'Coordinate supervisor reviews, structured grading criteria, and jury scoring.',
          to: '/login',
          isPublic: false,
        },
        {
          title: 'Jury & Defense Management',
          desc: 'Generate conflict-free defense schedules, room assignments, and official minutes.',
          to: '/login',
          isPublic: false,
        },
      ],
    },
    units: {
      eyebrow: 'Academic Units',
      heading: 'Supporting Different Academic Disciplines',
      description:
        'A shared academic platform that adapts to the needs, structures, and project workflows of different academic departments.',
      activeBadge: 'Active Catalog',
      configuredBadge: 'Configured — Ready for Catalog',
      topicsWord: 'open topics',
      supervisorsWord: 'supervisors',
      emptyNote: 'Academic units are loaded dynamically from the platform database.',
      footnote:
        'Only registered database units are shown above. Departments without an active catalog are configured structurally and not presented as live participants.',
    },
    preview: {
      eyebrow: 'Platform Preview',
      heading: 'Inside the PFE CONNECT Environment',
      subtitle: 'Switch between core interfaces to preview how each role works inside the platform.',
      tabs: {
        matching: 'Matching Interface',
        student: 'Student Workspace',
        supervisor: 'Supervisor Dashboard',
        admin: 'Department Administration',
      },
      matching: {
        title: 'Public Topic Discovery & AI Matching',
        desc: 'Students evaluate topic fit by skills, preferred bonus skills, domain alignment, and deliverables before signing in.',
        ctaPrimary: 'Open Matching Interface',
        ctaSecondary: 'Browse Full Catalog',
      },
      student: {
        title: 'Student Project Workspace & 7-Stage Tracking',
        desc: 'Centralized view of team members, milestone progress, deliverable PDFs, and supervisor comments.',
        rows: [
          { label: '01 · Specification & Literature Review', status: 'Validated', pct: 100 },
          { label: '02 · Architecture & System Modeling', status: 'Validated', pct: 100 },
          { label: '03 · Implementation & Experimental Evaluation', status: 'In Progress', pct: 70 },
          { label: '04 · Final Thesis & Defense Submission', status: 'Pending', pct: 20 },
        ],
        bullets: [
          'Structured deliverable uploads with version history',
          'Direct supervisor validation and feedback thread',
          'Defense eligibility checklist synced with department rules',
        ],
      },
      supervisor: {
        title: 'Supervisor Portal & Topic Publishing',
        desc: 'Fast topic publication with AI metadata extraction, incoming request review, and real-time capacity protection.',
        bullets: [
          'One-click AI suggestion for skills, technologies, keywords, and deliverables',
          'Automatic enforcement of maximum supervision and jury quotas',
          'Structured milestone validation and jury grading sheet',
        ],
        stats: [
          { label: 'Topic Publishing', value: 'AI-Assisted' },
          { label: 'Quota Protection', value: 'Automatic' },
          { label: 'Jury Evaluation', value: 'Rubric-Based' },
        ],
      },
      admin: {
        title: 'Department Administration & Defense Scheduling',
        desc: 'Unified governance of academic programs, evaluation rubrics, campaign phases, and conflict-free jury planning.',
        cards: [
          { label: 'Open Topics in DB', sub: 'Synchronized with department taxonomy' },
          { label: 'Active Supervisors', sub: 'Availability & capacity monitored' },
          { label: 'Scheduling & Integrity', value: 'OR-Tools + SHA-256', sub: 'Conflict-free juries & append-only audit trail' },
        ],
      },
    },
    help: {
      eyebrow: 'Help & Support',
      heading: 'Need Help Using the Platform?',
      subtitle: 'Access role-specific guides, answers to common academic workflow questions, and technical support.',
      cards: [
        {
          title: 'Student Guide',
          desc: 'How to discover topics, run AI matching, form a team, and submit deliverables.',
          to: '/faq',
          action: 'Read Guide',
        },
        {
          title: 'Supervisor Guide',
          desc: 'How to publish structured topics, review requests, validate stages, and grade juries.',
          to: '/faq',
          action: 'Read Guide',
        },
        {
          title: 'Frequently Asked Questions',
          desc: 'Answers about public matching, L3/M2 workflows, capacities, and defense rules.',
          to: '/faq',
          action: 'View FAQs',
        },
        {
          title: 'Contact Support',
          desc: 'Reach the platform administration for account assistance or department onboarding.',
          to: '#contact',
          action: 'Contact Support',
        },
      ],
    },
    footer: {
      platform: 'Platform',
      resources: 'Resources',
      support: 'Support',
      about: 'About',
      howItWorks: 'How It Works',
      academicUnits: 'Academic Units',
      studentGuide: 'Student Guide',
      supervisorGuide: 'Supervisor Guide',
      faqs: 'FAQs',
      contact: 'Contact',
      technicalSupport: 'Technical Support',
      privacy: 'Privacy Policy',
      copyright: '© 2026 PFE CONNECT',
    },
    modals: {
      contactTitle: 'Support & Department Inquiries',
      contactBody:
        'For technical assistance, account recovery, or configuring a new academic department on PFE CONNECT, contact your department PFE coordinator or the platform technical team.',
      contactNote: 'Public browsing and AI matching never require personal account data.',
      privacyTitle: 'Privacy & Data Stewardship',
      privacyBody:
        'Public topic browsing and AI matching are stateless and do not store visitor profiles or personal identifiers. Authenticated academic records follow role-based access control and append-only audit logging.',
      close: 'Close',
    },
  },
  fr: {
    identity: 'Relier les étudiants, les encadrants et les départements académiques.',
    footerSubtitle: 'Gestion du Cycle de Vie des Projets Académiques',
    nav: {
      home: 'Accueil',
      about: 'À propos',
      academicUnits: 'Unités Académiques',
      howItWorks: 'Fonctionnement',
      help: 'Aide',
      signIn: 'Se connecter',
      workspace: 'Mon espace',
    },
    hero: {
      heading: 'Une plateforme unifiée pour la gestion des projets académiques',
      description:
        'Un environnement numérique collaboratif reliant les étudiants, les encadrants et les départements tout au long du projet de fin d’études — de la découverte des sujets jusqu’à l’évaluation finale et la soutenance.',
      primaryCta: 'Explorer les sujets PFE',
      secondaryCta: 'Accéder à mon espace',
      matchingLink: 'Essayer le Matching IA',
      notePrefix: 'Explorez les recommandations de sujets sans créer de compte.',
      stats: {
        topics: 'Sujets ouverts',
        supervisors: 'Encadrants',
        domains: 'Domaines académiques',
      },
      previewTitle: 'Interface de Matching & Sujets Recommandés',
      previewBadge: 'Accès Public Libre',
      previewOpenCatalog: 'Voir tous les sujets',
      previewTryMatching: 'Lancer le Matching IA',
    },
    about: {
      eyebrow: 'À propos de PFE CONNECT',
      heading: 'Une seule plateforme. Un parcours académique connecté.',
      description:
        'PFE CONNECT réunit les processus essentiels de gestion des projets de fin d’études dans un environnement académique structuré, facilitant la collaboration, l’encadrement et la coordination entre étudiants, enseignants et départements.',
      roles: [
        {
          title: 'Étudiants',
          points: ['Découvrir les sujets', 'Identifier les projets adaptés', 'Collaborer en équipe'],
        },
        {
          title: 'Encadrants',
          points: ['Gérer l’encadrement', 'Suivre l’avancement', 'Fournir des retours'],
        },
        {
          title: 'Départements',
          points: ['Gérer les sujets académiques', 'Coordonner les projets', 'Organiser les évaluations'],
        },
      ],
    },
    lifecycle: {
      eyebrow: 'Fonctionnement',
      heading: 'Le cycle complet du projet de fin d’études',
      subtitle: 'Une continuité académique structurée, de la découverte du sujet jusqu’au jury final.',
      stages: [
        { code: '01', name: 'DÉCOUVERTE', desc: 'Parcourir les sujets ouverts par domaine et niveau.' },
        { code: '02', name: 'MATCHING', desc: 'Aligner compétences, sujets et encadrants.' },
        { code: '03', name: 'ÉQUIPE', desc: 'Former les groupes selon les règles du département.' },
        { code: '04', name: 'RÉALISATION', desc: 'Suivre jalons, tâches et livrables.' },
        { code: '05', name: 'ENCADREMENT', desc: 'Échanger et valider chaque étape.' },
        { code: '06', name: 'ÉVALUATION', desc: 'Appliquer les grilles et barèmes du jury.' },
        { code: '07', name: 'SOUTENANCE', desc: 'Planifier les jurys sans conflits.' },
      ],
    },
    services: {
      eyebrow: 'Services Académiques',
      heading: 'Les services essentiels du cycle académique',
      subtitle: 'Accès libre pour la découverte et le matching ; espaces authentifiés pour le suivi et la gouvernance.',
      openLabel: 'Accès libre',
      authLabel: 'Connexion requise',
      items: [
        {
          title: 'Découverte & Matching de Sujets',
          desc: 'Parcourir les sujets ouverts et obtenir des recommandations explicables sans compte.',
          to: '/matching',
          isPublic: true,
        },
        {
          title: 'Matching Étudiant–Encadrant',
          desc: 'Relier chaque projet aux enseignants compatibles tout en respectant leurs quotas.',
          to: '/matching',
          isPublic: true,
        },
        {
          title: 'Gestion des Équipes',
          desc: 'Constituer des groupes PFE avec validation mutuelle et contrôle de filière.',
          to: '/login',
          isPublic: false,
        },
        {
          title: 'Suivi de Projet',
          desc: 'Piloter les étapes, livrables, tâches et demandes de révision en continu.',
          to: '/login',
          isPublic: false,
        },
        {
          title: 'Encadrement & Évaluation',
          desc: 'Structurer les validations d’étapes, barèmes départementaux et notes de jury.',
          to: '/login',
          isPublic: false,
        },
        {
          title: 'Gestion des Jurys & Soutenances',
          desc: 'Générer des plannings sans conflit, affectations de salles et procès-verbaux.',
          to: '/login',
          isPublic: false,
        },
      ],
    },
    units: {
      eyebrow: 'Unités Académiques',
      heading: 'Adapté à différentes disciplines académiques',
      description:
        'Une plateforme académique partagée qui s’adapte aux besoins, aux structures et aux workflows des différents départements.',
      activeBadge: 'Catalogue actif',
      configuredBadge: 'Configuré — en attente de catalogue',
      topicsWord: 'sujets ouverts',
      supervisorsWord: 'encadrants',
      emptyNote: 'Les unités académiques sont chargées dynamiquement depuis la base de données.',
      footnote:
        'Seules les unités enregistrées en base sont affichées. Les départements sans catalogue publié sont configurés structurellement et non présentés comme déjà déployés.',
    },
    preview: {
      eyebrow: 'Aperçu de la Plateforme',
      heading: 'Au cœur de l’environnement PFE CONNECT',
      subtitle: 'Changez d’onglet pour explorer les interfaces réelles dédiées à chaque rôle.',
      tabs: {
        matching: 'Interface Matching',
        student: 'Espace Étudiant',
        supervisor: 'Tableau Encadrant',
        admin: 'Administration Département',
      },
      matching: {
        title: 'Découverte Publique & Matching IA',
        desc: 'Les étudiants évaluent la compatibilité (compétences requises, bonus, domaines et livrables) avant toute inscription.',
        ctaPrimary: 'Ouvrir le Matching IA',
        ctaSecondary: 'Voir tout le catalogue',
      },
      student: {
        title: 'Espace Projet Étudiant & Suivi en 7 étapes',
        desc: 'Vue centralisée des membres de l’équipe, jalons, livrables PDF et commentaires de l’encadrant.',
        rows: [
          { label: '01 · Cahier des charges & État de l’art', status: 'Validé', pct: 100 },
          { label: '02 · Architecture & Modélisation', status: 'Validé', pct: 100 },
          { label: '03 · Implémentation & Évaluation expérimentale', status: 'En cours', pct: 70 },
          { label: '04 · Rédaction du mémoire & Préparation soutenance', status: 'À venir', pct: 20 },
        ],
        bullets: [
          'Dépôt versionné des livrables PDF avec téléchargement local',
          'Fil d’échanges et validations directes par l’encadrant',
          'Suivi automatique de l’éligibilité à la soutenance',
        ],
      },
      supervisor: {
        title: 'Portail Encadrant & Publication de Sujets',
        desc: 'Publication rapide avec suggestion IA des métadonnées, gestion des demandes et protection des capacités.',
        bullets: [
          'Suggestion IA en un clic pour les compétences, technologies, mots-clés et livrables',
          'Respect automatique des quotas d’encadrement et de participation aux jurys',
          'Validation des étapes et grille d’évaluation structurée',
        ],
        stats: [
          { label: 'Publication Sujets', value: 'Assistée IA' },
          { label: 'Protection Quotas', value: 'Automatique' },
          { label: 'Notation Jury', value: 'Par Barème' },
        ],
      },
      admin: {
        title: 'Administration du Département & Soutenances',
        desc: 'Gouvernance unifiée des parcours, grilles d’évaluation, calendrier de campagne et planification sans conflit.',
        cards: [
          { label: 'Sujets ouverts en base', sub: 'Synchronisés avec la taxonomie du département' },
          { label: 'Encadrants actifs', sub: 'Disponibilités et capacités suivies' },
          { label: 'Planification & Audit', value: 'OR-Tools + SHA-256', sub: 'Jurys sans conflit et journal d’audit immuable' },
        ],
      },
    },
    help: {
      eyebrow: 'Aide & Support',
      heading: 'Besoin d’aide pour utiliser la plateforme ?',
      subtitle: 'Consultez les guides par rôle, les questions fréquentes et les informations de support.',
      cards: [
        {
          title: 'Guide Étudiant',
          desc: 'Découvrir les sujets, utiliser le Matching IA, former un groupe et déposer les livrables.',
          to: '/faq',
          action: 'Consulter le guide',
        },
        {
          title: 'Guide Encadrant',
          desc: 'Publier des sujets structurés, traiter les demandes, valider les jalons et noter en jury.',
          to: '/faq',
          action: 'Consulter le guide',
        },
        {
          title: 'Foire aux Questions (FAQ)',
          desc: 'Réponses sur le matching public, les parcours L3/M2, les capacités et les soutenances.',
          to: '/faq',
          action: 'Voir la FAQ',
        },
        {
          title: 'Contacter le Support',
          desc: 'Joindre l’administration de la plateforme pour une assistance technique ou un déploiement.',
          to: '#contact',
          action: 'Contacter le support',
        },
      ],
    },
    footer: {
      platform: 'Plateforme',
      resources: 'Ressources',
      support: 'Support',
      about: 'À propos',
      howItWorks: 'Fonctionnement',
      academicUnits: 'Unités Académiques',
      studentGuide: 'Guide Étudiant',
      supervisorGuide: 'Guide Encadrant',
      faqs: 'FAQs',
      contact: 'Contact',
      technicalSupport: 'Support Technique',
      privacy: 'Politique de confidentialité',
      copyright: '© 2026 PFE CONNECT',
    },
    modals: {
      contactTitle: 'Support & Coordination Académique',
      contactBody:
        'Pour toute assistance technique, récupération d’accès ou configuration d’un nouveau département sur PFE CONNECT, veuillez contacter le coordinateur PFE de votre département ou l’équipe technique.',
      contactNote: 'La consultation publique des sujets et le Matching IA ne nécessitent aucune donnée personnelle.',
      privacyTitle: 'Confidentialité & Protection des Données',
      privacyBody:
        'Le catalogue public et le Matching IA fonctionnent sans création de compte et n’enregistrent aucun profil visiteur. Les espaces connectés appliquent un contrôle d’accès par rôle (RBAC) et un journal d’audit immuable.',
      close: 'Fermer',
    },
  },
} as const;

const LIFECYCLE_ICONS = [Search, Sparkles, Users, FolderKanban, UserCheck, Award, CalendarCheck2];
const SERVICE_ICONS = [Compass, UserCheck, Users, FolderKanban, ClipboardCheck, Scale];

const formatTeamSize = (tp: PublicCatalogTopic, lang: Lang): string => {
  const min = tp.min_team_size ?? 1;
  const max = tp.max_team_size ?? 2;
  const unit = lang === 'en' ? (max > 1 ? 'students' : 'student') : max > 1 ? 'étudiants' : 'étudiant';
  return min === max ? `${min} ${unit}` : `${min}–${max} ${unit}`;
};

export const LandingPage: React.FC = () => {
  const { user } = useAuth();
  const [lang, setLang] = useState<Lang>(() => {
    try {
      const saved = localStorage.getItem('pfe_landing_lang');
      return saved === 'fr' || saved === 'en' ? saved : 'en';
    } catch {
      return 'en';
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePreview, setActivePreview] = useState<PreviewTab>('matching');
  const [overview, setOverview] = useState<PublicLandingOverview | null>(null);
  const [infoModal, setInfoModal] = useState<InfoModalKind>(null);

  const c = COPY[lang];

  const handleSetLang = (next: Lang) => {
    setLang(next);
    try {
      localStorage.setItem('pfe_landing_lang', next);
    } catch {
      // ignore storage errors
    }
  };

  const dashboardPath = user
    ? user.role === 'ADMIN'
      ? '/admin'
      : user.role === 'PROFESSOR'
      ? '/professor'
      : '/student'
    : '/login';

  useEffect(() => {
    let active = true;
    const loadOverview = async () => {
      try {
        const res = await api.get<PublicLandingOverview>('/public/matching/overview');
        if (active) setOverview(res.data);
      } catch {
        // Keep UI clean without fabricating counts
      }
    };
    void loadOverview();
    return () => {
      active = false;
    };
  }, []);

  const previewTopics = overview?.sample_topics || [];
  const academicUnits = overview?.academic_units || [];

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* 1. HEADER — Sticky Minimal Academic Portal Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 lg:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#1E3A5F] text-xs font-extrabold tracking-tight text-white">
              PC
            </div>
            <span className="text-sm font-bold tracking-wide text-[#1E3A5F]">PFE CONNECT</span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 text-[13px] font-medium text-slate-600 lg:flex"
          >
            <a href="#home" className="transition-colors hover:text-[#1E3A5F]">
              {c.nav.home}
            </a>
            <a href="#about" className="transition-colors hover:text-[#1E3A5F]">
              {c.nav.about}
            </a>
            <a href="#academic-units" className="transition-colors hover:text-[#1E3A5F]">
              {c.nav.academicUnits}
            </a>
            <a href="#how-it-works" className="transition-colors hover:text-[#1E3A5F]">
              {c.nav.howItWorks}
            </a>
            <a href="#help" className="transition-colors hover:text-[#1E3A5F]">
              {c.nav.help}
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <div
              className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold"
              role="group"
              aria-label="Language switcher"
            >
              <button
                type="button"
                onClick={() => handleSetLang('en')}
                className={`rounded px-2 py-1 transition-colors ${
                  lang === 'en' ? 'bg-white text-[#1E3A5F] shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => handleSetLang('fr')}
                className={`rounded px-2 py-1 transition-colors ${
                  lang === 'fr' ? 'bg-white text-[#1E3A5F] shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                FR
              </button>
            </div>

            {user ? (
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#1E3A5F] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#162D4B]"
              >
                {c.nav.workspace} ({t.roles[user.role]})
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#1E3A5F] bg-[#1E3A5F] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#162D4B]"
              >
                {c.nav.signIn}
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="inline-flex items-center justify-center rounded-md border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
            <div className="flex flex-col gap-2 text-sm font-medium text-slate-700">
              <a href="#home" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-[#1E3A5F]">
                {c.nav.home}
              </a>
              <a href="#about" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-[#1E3A5F]">
                {c.nav.about}
              </a>
              <a href="#academic-units" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-[#1E3A5F]">
                {c.nav.academicUnits}
              </a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-[#1E3A5F]">
                {c.nav.howItWorks}
              </a>
              <a href="#help" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-[#1E3A5F]">
                {c.nav.help}
              </a>
              <div className="mt-2 flex gap-2 border-t border-slate-100 pt-2">
                <Link
                  to="/catalog"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-center text-xs font-semibold text-[#1E3A5F]"
                >
                  {c.hero.primaryCta}
                </Link>
                <Link
                  to="/matching"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 rounded-md bg-[#1E3A5F] px-3 py-1.5 text-center text-xs font-semibold text-white"
                >
                  {c.hero.matchingLink}
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* 2. HERO SECTION */}
        <section id="home" className="border-b border-slate-200 bg-[#F8FAFC]">
          <div className="mx-auto max-w-6xl px-4 py-14 lg:px-6 lg:py-20">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              {/* Left Institutional Value Proposition */}
              <div className="space-y-6 lg:col-span-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                  PFE CONNECT — {c.identity}
                </p>

                <h1 className="text-3xl font-extrabold tracking-tight text-[#0F2942] sm:text-4xl lg:leading-[1.15]">
                  {c.hero.heading}
                </h1>

                <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                  {c.hero.description}
                </p>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      to="/catalog"
                      className="inline-flex items-center gap-2 rounded-md bg-[#1E3A5F] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#162D4B]"
                    >
                      <BookOpen className="h-4 w-4" />
                      {c.hero.primaryCta}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to={dashboardPath}
                      className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#1E3A5F] transition-colors hover:border-[#1E3A5F]/50 hover:bg-slate-50"
                    >
                      {c.hero.secondaryCta}
                    </Link>
                  </div>

                  <p className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    <span>{c.hero.notePrefix}</span>
                    <Link
                      to="/matching"
                      className="font-semibold text-[#2563EB] underline-offset-2 hover:underline"
                    >
                      {c.hero.matchingLink} →
                    </Link>
                  </p>
                </div>

                {/* Live Database Metrics ONLY */}
                {overview && overview.open_topics_count > 0 && (
                  <div className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-5">
                    <div>
                      <div className="text-xl font-bold text-[#0F2942]">
                        {overview.open_topics_count}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500">
                        {c.hero.stats.topics}
                      </div>
                    </div>
                    <div>
                      <div className="text-xl font-bold text-[#0F2942]">
                        {overview.supervisors_count}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500">
                        {c.hero.stats.supervisors}
                      </div>
                    </div>
                    <div>
                      <div className="text-xl font-bold text-[#0F2942]">
                        {overview.domains_count}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500">
                        {c.hero.stats.domains}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Authentic Platform Interface Preview (Real DB Topics) */}
              <div className="lg:col-span-6">
                <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-200 bg-[#1E3A5F] px-4 py-2.5 text-white">
                    <span className="text-xs font-semibold">{c.hero.previewTitle}</span>
                    <span className="rounded bg-white/15 px-2 py-0.5 text-[10px] font-medium">
                      {c.hero.previewBadge}
                    </span>
                  </div>

                  <div className="space-y-3 p-4">
                    {previewTopics.length > 0 ? (
                      previewTopics.slice(0, 2).map((tp, idx) => (
                        <div
                          key={`${tp.code || tp.title}-${idx}`}
                          className="rounded-md border border-slate-200 bg-slate-50/70 p-3.5"
                        >
                          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {tp.code && (
                                <span className="rounded bg-[#1E3A5F] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                  {tp.code}
                                </span>
                              )}
                              <span className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-[#1E3A5F]">
                                {tp.domain}
                              </span>
                            </div>
                            <span className="text-[10px] font-medium text-slate-500">
                              {formatTeamSize(tp, lang)}
                            </span>
                          </div>

                          <h2 className="line-clamp-2 text-xs font-bold leading-snug text-[#0F2942] sm:text-[13px]">
                            {tp.title}
                          </h2>

                          <div className="mt-2 flex flex-wrap gap-1">
                            {tp.required_skills.slice(0, 4).map((sk) => (
                              <span
                                key={sk}
                                className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700"
                              >
                                {sk}
                              </span>
                            ))}
                          </div>

                          <div className="mt-2.5 flex items-center justify-between border-t border-slate-200/80 pt-2 text-[11px] text-slate-500">
                            <span className="flex items-center gap-1">
                              <GraduationCap className="h-3.5 w-3.5 text-slate-400" />
                              {tp.supervisor_name}
                            </span>
                            <span>{tp.difficulty_level}</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                        {c.hero.notePrefix}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs">
                      <Link
                        to="/matching"
                        className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] hover:underline"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {c.hero.previewTryMatching}
                      </Link>
                      <Link
                        to="/catalog"
                        className="font-medium text-slate-600 hover:text-[#1E3A5F]"
                      >
                        {c.hero.previewOpenCatalog} →
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. ABOUT PFE CONNECT */}
        <section id="about" className="border-b border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-6xl px-4 lg:px-6">
            <div className="mx-auto max-w-3xl text-center">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                {c.about.eyebrow}
              </div>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0F2942] sm:text-3xl">
                {c.about.heading}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                {c.about.description}
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {c.about.roles.map((roleCard, idx) => {
                const Icon = idx === 0 ? GraduationCap : idx === 1 ? Users : Building2;
                return (
                  <div
                    key={roleCard.title}
                    className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-6"
                  >
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 bg-white text-[#1E3A5F]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-[#0F2942]">{roleCard.title}</h3>
                    <ul className="mt-3 space-y-2 text-sm text-slate-600">
                      {roleCard.points.map((pt) => (
                        <li key={pt} className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. HOW IT WORKS — 7-Stage Graduation Project Lifecycle */}
        <section id="how-it-works" className="border-b border-slate-200 bg-[#F8FAFC] py-16">
          <div className="mx-auto max-w-6xl px-4 lg:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                {c.lifecycle.eyebrow}
              </div>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0F2942] sm:text-3xl">
                {c.lifecycle.heading}
              </h2>
              <p className="mt-2 text-sm text-slate-600">{c.lifecycle.subtitle}</p>
            </div>

            <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
              {c.lifecycle.stages.map((st, idx) => {
                const Icon = LIFECYCLE_ICONS[idx] || Compass;
                return (
                  <div
                    key={st.code}
                    className="relative flex flex-col rounded-lg border border-slate-200 bg-white p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#2563EB]">{st.code}</span>
                      <Icon className="h-4 w-4 text-[#1E3A5F]" />
                    </div>
                    <h3 className="mt-3 text-[11px] font-extrabold tracking-wide text-[#0F2942]">
                      {st.name}
                    </h3>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">{st.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. ACADEMIC SERVICES — 6 Core Cards */}
        <section className="border-b border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-6xl px-4 lg:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                {c.services.eyebrow}
              </div>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0F2942] sm:text-3xl">
                {c.services.heading}
              </h2>
              <p className="mt-2 text-sm text-slate-600">{c.services.subtitle}</p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {c.services.items.map((srv, idx) => {
                const Icon = SERVICE_ICONS[idx] || Compass;
                const target = srv.isPublic ? srv.to : user ? dashboardPath : '/login';
                return (
                  <Link
                    key={srv.title}
                    to={target}
                    className="group flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 transition-colors hover:border-[#1E3A5F]/40 hover:bg-[#F8FAFC]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-slate-100 text-[#1E3A5F] group-hover:bg-[#1E3A5F] group-hover:text-white transition-colors">
                          <Icon className="h-4 w-4" />
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold ${
                            srv.isPublic
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {!srv.isPublic && <Lock className="h-2.5 w-2.5" />}
                          {srv.isPublic ? c.services.openLabel : c.services.authLabel}
                        </span>
                      </div>
                      <h3 className="mt-4 text-sm font-bold text-[#0F2942]">{srv.title}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{srv.desc}</p>
                    </div>
                    <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB]">
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* 6. ACADEMIC UNITS — Dynamic Faculty -> Department Tree from Database */}
        <section id="academic-units" className="border-b border-slate-200 bg-[#F8FAFC] py-16">
          <div className="mx-auto max-w-6xl px-4 lg:px-6">
            <div className="grid items-start gap-10 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  {c.units.eyebrow}
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-[#0F2942] sm:text-3xl">
                  {c.units.heading}
                </h2>
                <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                  {c.units.description}
                </p>
                <p className="rounded-md border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-500">
                  {c.units.footnote}
                </p>
              </div>

              <div className="space-y-4 lg:col-span-7">
                {academicUnits.length > 0 ? (
                  academicUnits.map((unit) => (
                    <div
                      key={unit.faculty_code}
                      className="rounded-lg border border-slate-200 bg-white p-5"
                    >
                      <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                        <Building2 className="h-4 w-4 text-[#1E3A5F]" />
                        <h3 className="text-sm font-bold text-[#0F2942]">{unit.faculty_name}</h3>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {unit.faculty_code}
                        </span>
                      </div>
                      <ul className="mt-3 space-y-2.5">
                        {unit.departments.map((dept) => (
                          <li
                            key={dept.code}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-100 bg-[#F8FAFC] px-3.5 py-2.5 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] font-bold text-[#1E3A5F]">
                                {dept.code}
                              </span>
                              <span className="font-semibold text-slate-800">{dept.name}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {dept.has_active_catalog ? (
                                <>
                                  <span className="text-[11px] text-slate-600">
                                    <strong>{dept.open_topics_count}</strong> {c.units.topicsWord} ·{' '}
                                    <strong>{dept.supervisors_count}</strong> {c.units.supervisorsWord}
                                  </span>
                                  <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                    {c.units.activeBadge}
                                  </span>
                                </>
                              ) : (
                                <span className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500">
                                  {c.units.configuredBadge}
                                </span>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))
                ) : (
                  <div className="rounded-lg border border-slate-200 bg-white p-6 text-xs text-slate-500">
                    {c.units.emptyNote}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 7. PLATFORM PREVIEW — 4 Interactive Role Interface Tabs */}
        <section className="border-b border-slate-200 bg-white py-16">
          <div className="mx-auto max-w-6xl px-4 lg:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                {c.preview.eyebrow}
              </div>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0F2942] sm:text-3xl">
                {c.preview.heading}
              </h2>
              <p className="mt-2 text-sm text-slate-600">{c.preview.subtitle}</p>
            </div>

            <div className="mt-8 flex flex-wrap justify-center gap-2" role="tablist">
              {(['matching', 'student', 'supervisor', 'admin'] as PreviewTab[]).map((tabKey) => (
                <button
                  key={tabKey}
                  type="button"
                  role="tab"
                  aria-selected={activePreview === tabKey}
                  onClick={() => setActivePreview(tabKey)}
                  className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
                    activePreview === tabKey
                      ? 'bg-[#1E3A5F] text-white'
                      : 'border border-slate-200 bg-[#F8FAFC] text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {c.preview.tabs[tabKey]}
                </button>
              ))}
            </div>

            <div className="mt-6 overflow-hidden rounded-lg border border-slate-200 bg-[#F8FAFC]">
              {activePreview === 'matching' && (
                <div className="p-5 sm:p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#0F2942]">{c.preview.matching.title}</h3>
                      <p className="mt-0.5 text-xs text-slate-600">{c.preview.matching.desc}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        to="/matching"
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#1E3A5F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#162D4B]"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {c.preview.matching.ctaPrimary}
                      </Link>
                      <Link
                        to="/catalog"
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#1E3A5F] hover:bg-slate-50"
                      >
                        {c.preview.matching.ctaSecondary}
                      </Link>
                    </div>
                  </div>
                  <div className="grid gap-4 md:grid-cols-3">
                    {previewTopics.map((tp, idx) => (
                      <div
                        key={`${tp.code || tp.title}-${idx}`}
                        className="flex flex-col justify-between rounded-md border border-slate-200 bg-white p-4"
                      >
                        <div>
                          <div className="mb-2 flex flex-wrap items-center gap-1.5">
                            {tp.code && (
                              <span className="rounded bg-[#1E3A5F] px-1.5 py-0.5 text-[10px] font-bold text-white">
                                {tp.code}
                              </span>
                            )}
                            <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-[#1E3A5F]">
                              {tp.domain}
                            </span>
                          </div>
                          <h4 className="line-clamp-2 text-xs font-bold text-[#0F2942]">{tp.title}</h4>
                          <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-slate-600">
                            {tp.problem_statement || tp.description}
                          </p>
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                          <span>{tp.supervisor_name}</span>
                          <span>{formatTeamSize(tp, lang)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activePreview === 'student' && (
                <div className="p-5 sm:p-6">
                  <h3 className="text-sm font-bold text-[#0F2942]">{c.preview.student.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-600">{c.preview.student.desc}</p>
                  <div className="mt-4 grid gap-4 lg:grid-cols-12">
                    <div className="space-y-2.5 rounded-md border border-slate-200 bg-white p-4 lg:col-span-7">
                      {c.preview.student.rows.map((r) => (
                        <div key={r.label} className="rounded border border-slate-100 bg-[#F8FAFC] p-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-800">{r.label}</span>
                            <span className="rounded bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                              {r.status}
                            </span>
                          </div>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full rounded-full bg-[#1E3A5F]"
                              style={{ width: `${r.pct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="rounded-md border border-slate-200 bg-white p-4 lg:col-span-5">
                      <ul className="space-y-2.5 text-xs text-slate-600">
                        {c.preview.student.bullets.map((b) => (
                          <li key={b} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {activePreview === 'supervisor' && (
                <div className="p-5 sm:p-6">
                  <h3 className="text-sm font-bold text-[#0F2942]">{c.preview.supervisor.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-600">{c.preview.supervisor.desc}</p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    {c.preview.supervisor.stats.map((st) => (
                      <div key={st.label} className="rounded-md border border-slate-200 bg-white p-4">
                        <div className="text-[11px] font-semibold text-slate-500">{st.label}</div>
                        <div className="mt-1 text-base font-bold text-[#0F2942]">{st.value}</div>
                      </div>
                    ))}
                  </div>
                  <ul className="mt-4 space-y-2 rounded-md border border-slate-200 bg-white p-4 text-xs text-slate-600">
                    {c.preview.supervisor.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {activePreview === 'admin' && (
                <div className="p-5 sm:p-6">
                  <h3 className="text-sm font-bold text-[#0F2942]">{c.preview.admin.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-600">{c.preview.admin.desc}</p>
                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    <div className="rounded-md border border-slate-200 bg-white p-4">
                      <div className="text-[11px] font-semibold text-slate-500">
                        {c.preview.admin.cards[0].label}
                      </div>
                      <div className="mt-1 text-2xl font-bold text-[#0F2942]">
                        {overview?.open_topics_count ?? '—'}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {c.preview.admin.cards[0].sub}
                      </div>
                    </div>
                    <div className="rounded-md border border-slate-200 bg-white p-4">
                      <div className="text-[11px] font-semibold text-slate-500">
                        {c.preview.admin.cards[1].label}
                      </div>
                      <div className="mt-1 text-2xl font-bold text-[#0F2942]">
                        {overview?.supervisors_count ?? '—'}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {c.preview.admin.cards[1].sub}
                      </div>
                    </div>
                    <div className="rounded-md border border-slate-200 bg-white p-4">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#1E3A5F]" />
                        {c.preview.admin.cards[2].label}
                      </div>
                      <div className="mt-1 text-base font-bold text-[#0F2942]">
                        {c.preview.admin.cards[2].value}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {c.preview.admin.cards[2].sub}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 8. HELP & SUPPORT */}
        <section id="help" className="border-b border-slate-200 bg-[#F8FAFC] py-16">
          <div className="mx-auto max-w-6xl px-4 lg:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                {c.help.eyebrow}
              </div>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0F2942] sm:text-3xl">
                {c.help.heading}
              </h2>
              <p className="mt-2 text-sm text-slate-600">{c.help.subtitle}</p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {c.help.cards.map((hc, idx) => {
                const Icon = idx === 0 ? GraduationCap : idx === 1 ? FileText : idx === 2 ? HelpCircle : LifeBuoy;
                const isContact = hc.to === '#contact';
                return (
                  <div
                    key={hc.title}
                    className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5"
                  >
                    <div>
                      <div className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-slate-100 text-[#1E3A5F]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="mt-3.5 text-sm font-bold text-[#0F2942]">{hc.title}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{hc.desc}</p>
                    </div>
                    <div className="mt-4">
                      {isContact ? (
                        <button
                          type="button"
                          onClick={() => setInfoModal('contact')}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                        >
                          {hc.action}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      ) : (
                        <Link
                          to={hc.to}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                        >
                          {hc.action}
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* 9. FOOTER — Institutional Academic Portal Footer (No premature university seal) */}
      <footer className="bg-white py-12">
        <div className="mx-auto max-w-6xl px-4 lg:px-6">
          <div className="grid gap-8 border-b border-slate-200 pb-10 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-2.5 lg:col-span-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#1E3A5F] text-xs font-extrabold text-white">
                  PC
                </div>
                <span className="text-sm font-bold tracking-wide text-[#1E3A5F]">PFE CONNECT</span>
              </div>
              <p className="text-xs font-semibold text-slate-700">{c.footerSubtitle}</p>
              <p className="max-w-sm text-xs leading-relaxed text-slate-500">{c.identity}</p>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#0F2942]">
                {c.footer.platform}
              </div>
              <ul className="mt-3 space-y-2 text-xs text-slate-600">
                <li>
                  <a href="#about" className="hover:text-[#1E3A5F]">
                    {c.footer.about}
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-[#1E3A5F]">
                    {c.footer.howItWorks}
                  </a>
                </li>
                <li>
                  <a href="#academic-units" className="hover:text-[#1E3A5F]">
                    {c.footer.academicUnits}
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#0F2942]">
                {c.footer.resources}
              </div>
              <ul className="mt-3 space-y-2 text-xs text-slate-600">
                <li>
                  <Link to="/faq" className="hover:text-[#1E3A5F]">
                    {c.footer.studentGuide}
                  </Link>
                </li>
                <li>
                  <Link to="/faq" className="hover:text-[#1E3A5F]">
                    {c.footer.supervisorGuide}
                  </Link>
                </li>
                <li>
                  <Link to="/faq" className="hover:text-[#1E3A5F]">
                    {c.footer.faqs}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#0F2942]">
                {c.footer.support}
              </div>
              <ul className="mt-3 space-y-2 text-xs text-slate-600">
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoModal('contact')}
                    className="hover:text-[#1E3A5F]"
                  >
                    {c.footer.contact}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoModal('contact')}
                    className="hover:text-[#1E3A5F]"
                  >
                    {c.footer.technicalSupport}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoModal('privacy')}
                    className="hover:text-[#1E3A5F]"
                  >
                    {c.footer.privacy}
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>{c.footer.copyright}</span>
            <span>PFE CONNECT — {c.identity}</span>
          </div>
        </div>
      </footer>

      {/* Support & Privacy Information Modal */}
      <Modal
        open={infoModal !== null}
        title={infoModal === 'privacy' ? c.modals.privacyTitle : c.modals.contactTitle}
        onClose={() => setInfoModal(null)}
        maxWidth="max-w-lg"
      >
        <div className="space-y-3 text-xs leading-relaxed text-slate-600">
          <p>{infoModal === 'privacy' ? c.modals.privacyBody : c.modals.contactBody}</p>
          {infoModal === 'contact' && (
            <p className="rounded border border-slate-200 bg-slate-50 p-3 font-medium text-slate-700">
              {c.modals.contactNote}
            </p>
          )}
          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setInfoModal(null)}
              className="rounded-md bg-[#1E3A5F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#162D4B]"
            >
              {c.modals.close}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
