import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Cpu, HelpCircle, Lock, Scale, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { t } from '../i18n/fr';

const FAQS = [
  {
    q: 'Comment fonctionne la formation de groupe (Binôme / Trinôme) ?',
    a: "Dans l'onglet « Mon Groupe », un étudiant crée un groupe (Binôme max 2 ou Trinôme max 3) puis invite un camarade inscrit sur la plateforme. Dès que le camarade accepte, les deux comptes sont verrouillés ensemble : aucun ne peut rejoindre un autre groupe ni créer un second projet, et ils partagent le même Project Workspace, le même encadrant, les 7 étapes et la note finale.",
  },
  {
    q: "Comment l'Intelligence Artificielle est-elle utilisée dans PFE CONNECT ?",
    a: "L'IA intervient uniquement là où elle apporte une valeur réelle et explicable : (1) extraction des compétences et du domaine à partir de votre description, (2) recommandation de sujets adaptés à votre profil, et (3) matching pondéré entre votre projet et les 70 enseignants (45% compétences, 25% sémantique, 20% domaine, 10% axes de recherche) avec filtrage strict de la capacité d'encadrement.",
  },
  {
    q: "L'IA décide-t-elle de la note finale de soutenance ?",
    a: "Non, jamais. Chaque membre du jury (Président, Examinateurs) saisit ses propres notes (/20) selon la grille officielle pondérée configurée par le département. Le système calcule la moyenne pondérée avec journal d'audit complet, et la note n'est publiée à l'étudiant qu'après validation officielle du Chef de Département / Administration.",
  },
  {
    q: 'Comment sont formés les jurys et planifiées les soutenances ?',
    a: "Le moteur d'optimisation Google OR-Tools CP-SAT affecte automatiquement les jurys, les salles et les créneaux horaires en garantissant 8 règles dures vérifiées indépendamment : aucun chevauchement d'enseignant ou de salle, interdiction d'affecter l'encadrant comme président/examinateur, respect des conflits d'intérêts et équilibrage de la charge.",
  },
  {
    q: "Qu'est-ce que le Project Workspace unifié ?",
    a: "Chaque projet dispose d'un espace centralisé unique (/projects/:id) dont l'affichage s'adapte au rôle : les étudiants y gèrent leurs tâches et déposent leurs livrables versionnés (v1, v2...) ; l'encadrant y définit seul le pourcentage d'avancement (%), valide les étapes et commente ; le jury y consulte les livrables ; l'administration y supervise l'état et l'éligibilité en lecture seule pédagogique.",
  },
];

export const HelpFaqPage: React.FC = () => (
  <div className="min-h-screen bg-[#F4F7FA] text-[#223247] flex flex-col">
    <header className="univ-header sticky top-0 z-30 text-white shadow-sm">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 lg:px-6">
        <Link to="/" className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/80 bg-white text-xs font-extrabold">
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
        <div className="flex items-center gap-2.5">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/30 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Accueil
          </Link>
          <Link
            to="/login"
            className="rounded-[4px] bg-[#0D6EFD] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0B5ED7]"
          >
            Se connecter
          </Link>
        </div>
      </div>
    </header>

    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 lg:px-6 space-y-8">
      <div className="text-center">
        <h1 className="text-2xl font-bold uppercase tracking-wide text-[#374A67]">
          À PROPOS DE PFE CONNECT — AIDE &amp; FAQ
        </h1>
        <div className="mx-auto mt-2.5 h-[3px] w-14 rounded-full bg-[#2BA6E0]" />
        <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600">
          Architecture académique transparente combinant Matching IA explicable, optimisation
          Google OR-Tools CP-SAT et gouvernance universitaire stricte.
        </p>
      </div>

      {/* Pillars */}
      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            icon: <Sparkles className="h-5 w-5 text-[#0D6EFD]" />,
            title: 'IA Explicable & Transparente',
            desc: 'Scores décomposés en 4 axes vérifiables sans jamais inventer de compétences ni attribuer de notes.',
          },
          {
            icon: <Cpu className="h-5 w-5 text-[#0D6EFD]" />,
            title: 'OR-Tools CP-SAT Certifié',
            desc: 'Planification des soutenances et jurys vérifiée par un validateur indépendant à 8 contraintes dures.',
          },
          {
            icon: <ShieldCheck className="h-5 w-5 text-[#0D6EFD]" />,
            title: 'Gouvernance & Séparation des Rôles',
            desc: 'Séparation stricte Encadrant vs Membre du Jury, verrouillage de groupe et audit complet.',
          },
        ].map((p) => (
          <div key={p.title} className="rounded-[4px] border border-[#D8DEE6] bg-white p-5 shadow-sm">
            <div className="mb-2.5 inline-flex rounded bg-[#EFF6FF] p-2">{p.icon}</div>
            <h3 className="text-sm font-bold text-[#2C4B7C]">{p.title}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{p.desc}</p>
          </div>
        ))}
      </div>

      {/* FAQ Table/Cards */}
      <div className="overflow-hidden rounded-[4px] border border-slate-300 bg-white shadow-sm">
        <div className="univ-table-head flex items-center gap-2 px-5 py-3 text-sm font-bold text-white">
          <HelpCircle className="h-4 w-4 text-[#F5C518]" />
          Questions Fréquentes (FAQ)
        </div>
        <div className="divide-y divide-slate-200">
          {FAQS.map((item, idx) => (
            <div key={idx} className={`p-5 ${idx % 2 === 0 ? 'bg-[#EFEFEF]/60' : 'bg-white'}`}>
              <h4 className="text-sm font-bold text-[#2C4B7C]">{item.q}</h4>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{item.a}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Users className="h-3.5 w-3.5 text-[#0D6EFD]" /> 5 rôles supportés
        </span>
        <span className="inline-flex items-center gap-1">
          <Lock className="h-3.5 w-3.5 text-[#0D6EFD]" /> 1 groupe &amp; 1 projet par étudiant
        </span>
        <span className="inline-flex items-center gap-1">
          <Scale className="h-3.5 w-3.5 text-[#0D6EFD]" /> Grille d&apos;évaluation configurable (100%)
        </span>
      </div>
    </main>
  </div>
);
