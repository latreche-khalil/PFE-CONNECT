# PFE-CONNECT — Interface Web (Frontend)

> **Hackathon IA — « IA légère pour l'université algérienne »** · Licence ouverte **MIT** ([../LICENSE](../LICENSE))  
> **Avancement actuel : Phase 1 — Frontend React/TypeScript livré.** *Phase 2 (Backend FastAPI + Moteur IA hors-ligne + Solveur Google OR-Tools CP-SAT) en cours de préparation pour le prochain push.*

---

## Fonctionnalités de cette interface

- **Pages publiques** : Accueil (`/`), Connexion (`/login`), Inscription Étudiant & Enseignant (`/register`), Aide & FAQ (`/faq`).
- **Espace Étudiant (`/student`)** :
  - Formation de groupe (`Mon Groupe`) avec invitations mutuelles, restriction au même niveau & même spécialité, et verrouillage **1 groupe / 1 projet**.
  - Catalogue des sujets PFE (style portail universitaire officiel + recommandation IA + fiche détaillée).
  - Annuaire des enseignants, soumission et analyse IA d'idées, matching encadrants explicable et suivi en 7 étapes.
- **Espace Enseignant (`/professor`)** : séparation stricte entre **Encadrant (7 étapes)** et **Membre de Jury (grille pondérée `/20`)**.
- **Espace Administration (`/admin`)** : analytics, intégration sans refonte (import/export CSV/Excel), console **OR-Tools CP-SAT**, et validation officielle des notes.
- **Project Workspace unifié (`/projects/:projectId`)** : vue unique adaptée au rôle avec cycle de vie, jalons, tâches Kanban, documents versionnés (`v1/v2`), discussion et soutenance.

## Installation & Démarrage

```bash
npm install
cp .env.example .env
npm run dev       # Démarre Vite sur http://localhost:5174
```

## Scripts disponibles

- `npm run dev` — Démarre le serveur de développement (`http://localhost:5174`)
- `npm run build` — Vérifie TypeScript et génère le build de production dans `dist/`
- `npm run preview` — Prévisualise le build de production
- `npm test` — Exécute les tests unitaires Vitest

## Stack technique

React 18, TypeScript 5, Vite 5, Tailwind CSS 3, React Router v6, Axios, React Hook Form + Zod, Lucide React, Recharts, Vitest.
