# PFE-CONNECT — IA légère pour la gestion des PFE à l'université algérienne

> **Hackathon IA — « IA légère pour l'université algérienne »** · Licence ouverte **MIT** ([LICENSE](LICENSE))  
> **État d'avancement : Phase 1 — Interface Web (Frontend) livrée** · *Phase 2 (Backend FastAPI, moteur IA hors-ligne & solveur Google OR-Tools CP-SAT) en cours de finalisation pour le prochain push.*

---

## 1. Le problème réel du département
Chaque année, les départements d'informatique (Licence 3 SI/ISIL et Master 2) gèrent manuellement par fichiers Excel et affichages papier : la formation des binômes par spécialité, l'orientation vers un encadrant disponible, le suivi des mémoires et la planification sans conflit des jurys et salles de soutenance.

## 2. Avancement actuel du dépôt

### Phase 1 — Interface Web Frontend (Disponible dans `frontend/`)
- **Design System institutionnel** (`#374A67`, `#0D6EFD`, `#2BA6E0`, `#F4F7FA`) inspiré du portail officiel du département.
- **Pages publiques** : Accueil (`/`) expliquant le cycle de vie PFE, Connexion (`/login`), Inscription Étudiant & Enseignant (`/register`), Aide & FAQ (`/faq`).
- **Espace Étudiant (`/student`)** :
  - Formation de groupe **Binôme / Trinôme** avec invitations mutuelles, restriction stricte au **même niveau et même spécialité**, et verrouillage **1 groupe / 1 projet**.
  - Catalogue structuré des sujets PFE (filtres par niveau/domaine/compétence, fiche détaillée et recommandation IA).
  - Annuaire & fiches biographiques des enseignants, soumission d'idée avec analyse IA, matching explicable et comparaison côte à côte.
  - Suivi des 7 étapes officielles, calendrier de soutenance et note finale validée.
- **Espace Enseignant (`/professor`)** : séparation stricte entre **Encadrant** (suivi des 7 étapes, révisions, autorisation soutenance) et **Membre de Jury** (saisie des notes sur grille pondérée `/20`).
- **Espace Administration (`/admin`)** : tableaux de bord analytiques, **intégration sans refonte** (import/export CSV/Excel), console de planification des jurys **OR-Tools CP-SAT**, et validation des notes.
- **Project Workspace unifié (`/projects/:projectId`)** : vue centrale adaptée dynamiquement au rôle (`Étudiant`, `Encadrant`, `Jury`, `Administration`) regroupant cycle de vie, 7 jalons, tâches Kanban, documents versionnés (`v1/v2`), discussion et soutenance.

### Phase 2 — Services Backend & Moteurs IA / Optimisation *(prochain push)*
- API modulaire **FastAPI** + base locale hors-ligne (SQLite/PostgreSQL).
- Moteur IA léger sans GPU (TF-IDF multilingue FR/EN + taxonomie bilingue, **HitRate@3 = 100 %**, **NDCG@3 = 0.922**).
- Solveur **Google OR-Tools CP-SAT** avec validateur indépendant à 8 contraintes dures et suite de 14 tests E2E.

---

## 3. Démarrage rapide du Frontend (Phase 1)
```bash
cd frontend
npm install
cp .env.example .env
npm run dev       # http://localhost:5174
```

**Vérification & Build :**
```bash
cd frontend
npm test          # Exécute les tests unitaires Vitest
npm run build     # Compile TypeScript et génère le bundle de production
```

## 4. Stack Open-Source & Données sans risque
- **Frontend :** React 18, TypeScript 5, Vite 5, Tailwind CSS 3, React Router v6, Axios, React Hook Form + Zod, Lucide React, Recharts, Vitest.
- **Données sans risque :** aucune donnée personnelle réelle du département (profils et jeux de démonstration 100 % pseudonymisés `@univ-pfe.dz`).
