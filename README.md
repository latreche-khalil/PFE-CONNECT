# PFE CONNECT — Plateforme Intelligente de Gestion des Projets de Fin d'Études

> **Hackathon IA — « IA légère pour l'université algérienne »**  
> **Statut : Plateforme Full-Stack complète et opérationnelle (Backend + Frontend + IA hors-ligne + OR-Tools + Tests E2E)**  
> **Licence : MIT** ([LICENSE](LICENSE)) · **Données : 100 % fictives et pseudonymisées (`@univ-pfe.dz`)**

![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%2B%20SQLAlchemy-009688?style=flat-square)
![React](https://img.shields.io/badge/Frontend-React%2018%20%2B%20TypeScript%20%2B%20Tailwind-0D6EFD?style=flat-square)
![AI](https://img.shields.io/badge/IA-Hors--Ligne%20FR%2FEN%20(Sans%20GPU)-374A67?style=flat-square)
![OR-Tools](https://img.shields.io/badge/Optimisation-Google%20OR--Tools%20CP--SAT-1E6E43?style=flat-square)
![Tests](https://img.shields.io/badge/Tests-15%2F15%20Pytest%20%2B%20Vitest-2BA6E0?style=flat-square)

---

## 1. Le Problème & Notre Réponse

Dans les départements d'informatique universitaires algériens (**Licence 3 SI/ISIL** et **Master 2 IA, Sécurité, RSD, Data Science, GL, SI**), la gestion des PFE repose encore largement sur des tableurs dispersés, des e-mails manuels et des affichages papier : constitution des groupes, recherche d'encadrant disponible, suivi du mémoire, affectation sans conflit des jurys et délibérations.

**PFE CONNECT** digitalise **tout le cycle de vie du PFE** sur une plateforme institutionnelle unique qui fonctionne **100 % hors-ligne sur un PC standard (sans GPU ni API payante)**, s'intègre directement aux fichiers Excel/CSV existants du département, et combine **IA explicable** et **optimisation combinatoire** tout en laissant **100 % des décisions académiques aux enseignants et au responsable du département**.

---

## 2. Les 5 Forces Techniques du Projet

| Pilier | Ce qui est réellement implémenté |
|---|---|
| **1. IA légère, bilingue & explicable (Sans GPU)** | Moteur NLP hors-ligne FR/EN (TF-IDF + taxonomie informatique bilingue, sans hallucination) couvrant **3 matchings** : *Étudiant ↔ Sujets* (avec analyse **Skill Gap**), *Étudiant ↔ Camarades* (complémentarité de compétences), et *Projet ↔ Encadrants* (scores décomposés + comparaison côte à côte). Évalué hors-ligne : **HitRate@3 = 100 %**, **NDCG@3 = 0.922**. |
| **2. Jurys & Soutenances par OR-Tools CP-SAT** | Affectation conjointe des **jurys, salles et créneaux** sans conflit avec **nombre d'évaluateurs configurable par niveau** (par défaut : **1 évaluateur en Licence 3**, **2 en Master 2**), exclusion de l'encadrant, conflits d'intérêt, disponibilités et équilibrage de charge. Chaque planning est vérifié par un **validateur indépendant de 8 contraintes dures**. |
| **3. Gouvernance LMD rigoureuse (L3 vs M2)** | Cycles différenciés **Licence 3** et **Master 2** (calendriers officiels + Mode Strict, grilles de notation pondérées `100 %`, taille de jury). Séparation stricte **Encadrant vs Membre de Jury**, **3 indicateurs de progression distincts** (*Tâches Étudiant*, *Avancement Réel Encadrant*, *Avancement Attendu Planning*), validation par le **Président du Jury** et **motif obligatoire** pour toute modification de note. |
| **4. Audit Log Append-Only chaîné SHA-256** | Journal d'audit **tamper-evident** : chaque entrée est chaînée cryptographiquement (`previous_hash → entry_hash` en SHA-256), protégée par **triggers SQLite `BEFORE UPDATE / BEFORE DELETE`** interdisant toute altération, avec un endpoint et bouton **« Vérifier l'intégrité (SHA-256) »** recalculant toute la chaîne. |
| **5. Intégration Sans Refonte (Excel / Archives)** | Import **`.xlsx` et `.csv`** (étudiants, enseignants, sujets, salles) avec **aperçu avant confirmation et détection automatique des doublons et erreurs**. Exports **Excel natifs stylisés (`.xlsx`)** multi-onglets (tous les projets L3 & M2 + charge détaillée par enseignant, planning, PV notes). **Bibliothèque documentaire & archives** versionnées à accès contrôlé par rôle (`RBAC`). |

---

## 3. Architecture Technique

```mermaid
flowchart LR
    UI["Frontend SPA\nReact 18 · TypeScript · Tailwind"] -->|REST JSON / JWT| API["Backend FastAPI\n17 Modules Métier"]
    API --> AI["Moteur IA Hors-Ligne\nTF-IDF FR/EN · Taxonomie"]
    API --> OPT["Moteur OR-Tools CP-SAT\nJurys · Salles · Allocation"]
    OPT --> VAL["Validateur Indépendant\n8 Contraintes Dures"]
    API --> AUDIT["Audit Log Append-Only\nChaîne SHA-256 + Triggers"]
    API --> XLS["Reporting openpyxl\nImport Preview · Exports .xlsx"]
    API --> DB[("SQLite Local / PostgreSQL\nSQLAlchemy ORM")]
```

---

## 4. Parcours Complet par Rôle

### Espace Étudiant (`/student`)
- **Formation du groupe (1 à 4 étudiants) :** Monôme (individuel), Binôme, Trinôme ou Quadrinôme, limité strictement au **même niveau et même spécialité**, avec verrouillage **1 seul groupe / 1 seul projet** et suggestions IA de coéquipiers complémentaires.
- **Catalogue & Idée personnelle :** 180 sujets filtrables (niveau, domaine, compétence), recommandations IA personnalisées + *Skill Gap*, ou dépôt d'une idée personnelle analysée automatiquement.
- **Matching Encadrants & Demandes :** classement explicable des enseignants disponibles, comparaison côte à côte, envoi de demande et révision si l'enseignant demande une modification d'idée.
- **Suivi & Workspace unifié (`/projects/:id`) :** 7 étapes officielles, tâches Kanban, documents versionnés (`v1, v2...`), discussion, calendrier de soutenance et note officielle publiée.

### Espace Enseignant (`/professor`)
- **Rôle Encadrant :** publication de sujets, gestion de la capacité, acceptation/refus/demande de révision des propositions, évaluation exclusive du **pourcentage réel d'avancement** sur les 7 étapes, validation de la **Version Finale** du mémoire et autorisation de soutenance.
- **Rôle Membre de Jury (onglet séparé) :** saisie des notes selon la grille officielle du niveau (`L3` ou `M2`), motif obligatoire en cas de révision de note, et **validation de délibération** réservée au **Président du Jury**.
- **Disponibilités :** déclaration des créneaux de soutenance pris en compte comme contrainte dure par le solveur.

### Espace Responsable du Département (`/admin`)
- **Pilotage & Analytiques :** KPIs temps réel, graphiques des domaines, statuts, compétences demandées et charges d'encadrement/jury.
- **Documents & Données :** exports Excel officiels (`.xlsx`), import Excel/CSV avec aperçu des erreurs/doublons, et bibliothèque officielle / archives avec contrôle de visibilité (`Étudiants & Enseignants`, `Enseignants & Admin`, `Admin uniquement`).
- **Affectation Intelligente & Jurys :** calibration des pondérations IA, simulation d'allocation globale, paramétrage du nombre d'évaluateurs (`L3` / `M2`), gestion des salles/créneaux/conflits et lancement du solveur.
- **Notes, Paramètres & Gouvernance :** grilles de notation L3 & M2 (`100 %`), calendrier officiel L3 & M2 avec **Mode Strict**, publication officielle des résultats, impression PV PDF, matrice RBAC et **vérification d'intégrité SHA-256 du journal d'audit**.

---

## 5. Démarrage Rapide

### Option A — Lancement en 1 clic (Windows)
```powershell
.\start.ps1
```
Ouvre automatiquement le Backend sur **`http://127.0.0.1:8001`** (Swagger : `/docs`) et le Frontend sur **`http://localhost:5174`**.

### Option B — Lancement manuel (Windows / Linux / macOS)

**1. Backend (Python 3.11+)**
```bash
cd backend
python -m venv .venv
# Windows : .venv\Scripts\activate   |   Linux/macOS : source .venv/bin/activate
pip install -r requirements.txt

# Initialisation de la base de démonstration (données 100 % fictives)
python -m scripts.seed --reset
python -m scripts.import_catalog_pseudonyms
python -m scripts.populate_50_professors_120_topics
python -m scripts.expand_rich_dataset
python -m scripts.expand_wave2_dataset
python -m scripts.expand_licence_and_teams
python -m scripts.seed_department_docs

# Démarrage du serveur API
uvicorn app.main:app --host 127.0.0.1 --port 8001
```

**2. Frontend (Node.js 18+)**
```bash
cd frontend
npm install
npm run dev
```
Accédez ensuite à **`http://localhost:5174`**.

### Option C — Docker Compose (PostgreSQL + Backend + Frontend)
```bash
docker-compose up --build
```

---

## 6. Comptes de Démonstration (Données Fictives)

La base de démonstration inclut **90 étudiants (L3 & M2)**, **70 enseignants**, **180 sujets ouverts**, **54 projets PFE** et **10 groupes formels**. La liste complète est disponible dans [COMPTES_DEMO.md](COMPTES_DEMO.md).

| Rôle | Exemple d'e-mail | Mot de passe |
|---|---|---|
| **Responsable du département (Admin)** | `admin@univ-pfe.dz` | `Admin123!` |
| **Enseignant (Encadrant & Jury)** | `amina.mansouri@univ-pfe.dz` | `Prof123!` |
| **Étudiant Licence 3 (en groupe)** | `sami.benyahia@univ-pfe.dz` | `Student123!` |
| **Étudiant Master 2 (en groupe)** | `oussama.kaddour@univ-pfe.dz` | `Student123!` |
| **Étudiant libre (nouveau groupe/projet)** | `idris.cherifi@univ-pfe.dz` | `Student123!` |

---

## 7. Vérification & Tests Automatisés

```bash
# Tests Backend (15 scénarios : Auth, Matching IA, OR-Tools, Validateur, RBAC, E2E)
cd backend
pytest -q

# Tests Frontend & Build Production
cd frontend
npm test
npm run build
```

---

## 8. Structure du Dépôt

```text
pfe-con/
├── backend/
│   ├── app/
│   │   ├── ai/                    # Moteur IA hors-ligne FR/EN (NLP, TF-IDF, Matching)
│   │   ├── core/                  # Config, JWT/RBAC, Calendrier L3/M2, Audit SHA-256
│   │   ├── models/                # Modèles ORM SQLAlchemy (20+ entités)
│   │   ├── modules/               # 17 modules API (teams, projects, matching, jury, evaluations, documents, reporting...)
│   │   └── optimization_engine/   # Solveur Google OR-Tools CP-SAT & Validateur indépendant
│   ├── scripts/                   # Scripts de seed et d'enrichissement du jeu de démonstration
│   └── tests/                     # Suite de 15 tests automatisés (pytest)
├── frontend/
│   └── src/
│       ├── components/            # Design System UI, Navbar, Calendrier, Documents officiels
│       └── pages/                 # Landing, Login/Register, Dashboards (Admin/Prof/Student), Project Workspace
├── COMPTES_DEMO.md                # Annuaire complet des 161 comptes de test
├── docker-compose.yml             # Déploiement conteneurisé complet
└── start.ps1                      # Lanceur rapide Windows hors-ligne
```

---

## 9. Éthique, Sécurité & Conformité

- **IA d'aide à la décision uniquement :** l'IA recommande et explique ; **elle ne décide jamais d'une note, d'un encadrement ni d'une délibération**.
- **Protection de la vie privée :** aucune donnée personnelle réelle n'est présente dans ce dépôt ; tous les comptes et projets sont synthétiques (`@univ-pfe.dz`).
- **Gouvernance vérifiable :** RBAC strict côté serveur, journal d'audit Append-Only chaîné SHA-256 et séparation pédagogique entre administration, encadrant et jury.
