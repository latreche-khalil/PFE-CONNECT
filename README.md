# PFE CONNECT — Plateforme Intelligente de Gestion du Cycle de Vie des PFE

> **Équipe : OUTLIERS** · **Université 20 Août 1955 – Skikda**  
> **Hackathon IA — *« IA légère pour l'université algérienne »***  
> **Statut : Plateforme Full-Stack opérationnelle** (FastAPI + React 18 + IA Hors-Ligne FR/EN + Google OR-Tools CP-SAT + Audit SHA-256)  
> **Licence :** [MIT](LICENSE) · **Données :** 100 % synthétiques et pseudonymisées (`@univ-pfe.dz`)

![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%2B%20SQLAlchemy-009688?style=flat-square)
![React](https://img.shields.io/badge/Frontend-React%2018%20%2B%20TypeScript%20%2B%20Tailwind-0D6EFD?style=flat-square)
![AI](https://img.shields.io/badge/IA-Frugale%20Hors--Ligne%20FR%2FEN%20(CPU)-374A67?style=flat-square)
![OR-Tools](https://img.shields.io/badge/Optimisation-Google%20OR--Tools%20CP--SAT-1E6E43?style=flat-square)
![Security](https://img.shields.io/badge/Audit-Cha%C3%AEne%20SHA--256%20%2B%20Triggers-6D28D9?style=flat-square)
![Tests](https://img.shields.io/badge/Tests-15%2F15%20Pytest%20%2B%202%2F2%20Vitest-2BA6E0?style=flat-square)

---

## Sommaire

1. [Le Problème & Notre Réponse](#1-le-problème--notre-réponse)
2. [Cycle de Vie Complet en 7 Étapes](#2-cycle-de-vie-complet-en-7-étapes-l3--m2)
3. [Espaces & Fonctionnalités par Acteur](#3-espaces--fonctionnalités-par-acteur)
4. [Cœur Scientifique & Innovations Techniques](#4-cœur-scientifique--innovations-techniques)
   - [4.1 Moteur d'IA Légère, Hybride & Explicable](#41-moteur-dia-légère-hybride--explicable-frugal-ai)
   - [4.2 Planification des Soutenances par OR-Tools CP-SAT](#42-planification-des-soutenances-par-google-or-tools-cp-sat)
   - [4.3 Gouvernance LMD & Journal d'Audit SHA-256](#43-gouvernance-lmd--journal-daudit-tamper-evident-sha-256)
5. [Architecture Technique](#5-architecture-technique)
6. [Transparence Scientifique & Limites Assumées](#6-transparence-scientifique--limites-assumées)
7. [Vision & Ambition : Plateforme Inter-Facultés & PFE Interdisciplinaires](#7-vision--ambition--plateforme-inter-facultés--pfe-interdisciplinaires)
8. [Démarrage Rapide & Comptes de Démonstration](#8-démarrage-rapide--comptes-de-démonstration)
9. [Vérification & Tests Automatisés](#9-vérification--tests-automatisés)
10. [Structure du Dépôt & Éthique](#10-structure-du-dépôt--éthique)

---

## 1. Le Problème & Notre Réponse

Un même parcours de Projet de Fin d'Études (**Licence 3** & **Master 2**) confronte trois acteurs à des défis quotidiens différents :

| Acteur | Difficultés observées sur le terrain |
|---|---|
| **Étudiant** | Difficulté à identifier un sujet adapté à ses compétences ; risque d'encadrement hors domaine d'expertise ; manque de visibilité sur l'avancement, les échéances et les retours. |
| **Enseignant** | Projets reçus ne correspondant pas à ses axes de recherche ; répartition déséquilibrée de la charge d'encadrement ; suivi des livrables et corrections dispersé entre e-mails et outils variés. |
| **Administration** | Coordination complexe des affectations et jurys ; appariement difficile des compétences des jurys avec les sujets ; planification manuelle des salles/créneaux sujette aux conflits ; suivi fragmenté des règles L3 / M2. |

**PFE CONNECT** réunit ces trois acteurs sur **une seule plateforme institutionnelle**, **100 % hors-ligne sur CPU standard (zéro GPU, zéro API externe payante)**, intégrant **IA frugale explicable**, **optimisation par contraintes (OR-Tools CP-SAT)**, **gouvernance LMD stricte** et **traçabilité cryptographique SHA-256**.

---

## 2. Cycle de Vie Complet en 7 Étapes (L3 & M2)

```text
01. CONSTITUTION       02. CHOIX DU SUJET     03. MATCHING IA        04. VALIDATION
DES ÉQUIPES            Catalogue ou           Recommandation         Demandes, capacités
1 à 4 étudiants   ──▶  proposition libre ──▶  sujet–étudiant    ──▶  et quotas vérifiés
                                              –encadrant
                                                                             │
07. ÉVALUATION &       06. PLANIFICATION      05. ESPACE DE SUIVI            ▼
ARCHIVAGE              DES JURYS              Jalons • Tâches
Notes • PV         ◀── OR-Tools CP-SAT   ◀──  Livrables • 3 indicateurs ◀────┘
Audit SHA-256          Contraintes vérifiées  de progression
```

**Trois piliers fondateurs :**
1. **Plateforme Unifiée** — Un environnement unique pour étudiants, enseignants et administration.
2. **IA Légère + Optimisation** — Recommandations explicables et planification automatisée vérifiée.
3. **Gouvernance & Traçabilité** — Règles L3 / M2 configurables et audit chaîné par SHA-256.

---

## 3. Espaces & Fonctionnalités par Acteur

### Espace Étudiant (`/student`) — L3 & M2
Parcours structuré en **deux phases distinctes** :

* **Avant de commencer le travail sur le mémoire :**
  - Créer ou rejoindre une équipe (**1 à 4 étudiants** de même niveau et spécialité, avec suggestions IA de coéquipiers).
  - Explorer le catalogue (**180 sujets**) avec analyse **Skill Gap** ou proposer une idée libre.
  - Recevoir des recommandations IA classées et explicables de sujets et d'encadrants disponibles.
  - Envoyer une demande d'encadrement, suivre son statut et réviser l'idée si demandé.

* **Pendant et après le travail sur le mémoire :**
  - Gérer les jalons officiels, tâches Kanban, dépôts de livrables versionnés (`v1, v2...`), réunions et dépôt du mémoire.
  - Consulter son planning de soutenance, les retours de l'encadrant, les notes publiées et la bibliothèque documentaire.

### Espace Enseignant (`/professor`) — Deux Rôles Séparés
* **En tant qu'encadrant :**
  - Publier des sujets et définir sa capacité maximale d'encadrement.
  - Accepter, refuser ou demander une modification sur les propositions étudiantes.
  - Suivre les jalons, commenter les livrables et confirmer exclusivement le **pourcentage d'avancement réel** avant d'autoriser la soutenance.
* **En tant que membre de jury (onglet dédié) :**
  - Déclarer ses disponibilités (contraintes dures du solveur) et consulter son planning de soutenance.
  - Évaluer les projets selon la grille officielle pondérée (`100 %`) adaptée au niveau (`L3` ou `M2`).
  - **En tant que Président du jury :** vérifier et valider officiellement les délibérations.

### Espace Administration (`/admin`) — Chef de Département
- Configurer les campagnes, calendriers (Mode Strict) et grilles `L3` / `M2`.
- Importer les données **Excel / CSV** (`.xlsx`, `.csv`) avec aperçu préalable (`VALID`, `DUPLICATE`, `ERROR`).
- Paramétrer le solveur **OR-Tools CP-SAT** (`L3` / `M2`, salles, créneaux, conflits) et générer les jurys.
- Piloter les indicateurs temps réel, gérer les droits (`RBAC`) et la bibliothèque documentaire à visibilité contrôlée.
- Exporter les rapports **Excel multi-onglets** / **PV PDF** et vérifier l'intégrité du journal d'audit **SHA-256**.

---

## 4. Cœur Scientifique & Innovations Techniques

### 4.1 Moteur d'IA Légère, Hybride & Explicable (*Frugal AI*)

Le moteur de matching fonctionne **100 % localement sur CPU standard** en quelques millisecondes, sans GPU ni API cloud payante. Chaque score de compatibilité est décomposé de façon transparente sur **4 critères pondérés** plus un **filtre indépendant d'éligibilité** :

| Critère | Poids | Rôle dans le scoring |
|---|---|---|
| **Compétences structurées (IDF)** | **45 %** | Valorise les compétences rares et discriminantes (*CNN, Snort, OR-Tools, PyTorch, Solidity*…). |
| **Similarité textuelle FR/EN (TF-IDF)** | **25 %** | Vecteurs TF-IDF locaux enrichis d'une taxonomie bilingue français/anglais. |
| **Domaine & sous-spécialité** | **20 %** | Alignement exact entre spécialité du sujet et domaine de l'enseignant. |
| **Axes de recherche & historique** | **10 %** | Recoupement avec les thèmes de recherche et anciens PFE encadrés. |
| **Filtre indépendant** | **Strict** | Exclusion automatique des enseignants indisponibles ou à capacité saturée. |

**Exemple réel de sortie explicable :**
> **Dr. Amina Mansouri** *(IA • Vision par ordinateur)* — **90,9 % de compatibilité**  
> Compétences : **100 %** · Similarité textuelle : **63,6 %** · Domaine : **100 %** · Recherche : **100 %**  
> *Compétences correspondantes :* `Deep Learning` · `CNN` · `PyTorch` · `Explainable AI` — **Capacité disponible ✓**

#### Évaluation & Étude d'Ablation (`14 requêtes PFE × 70 enseignants`, `k = 3`)
Reproductible localement via `python -m scripts.benchmark_matching` (`backend/app/ai/evaluator.py`) :

| Scénario d'entrée | Compétences structurées seules (`NDCG@3` / `Hit@3`) | TF-IDF seul (`NDCG@3` / `Hit@3`) | **Moteur Hybride Combiné (`NDCG@3` / `Hit@3`)** |
|---|---|---|---|
| **1. Profil structuré complet** | `0.8921` / `100 %` | `0.8671` / `100 %` | **`0.9060`** / **`100 %`** *(Recall@3 = `0.7381`, Precision@3 = `0.3810`)* |
| **2. Compétences génériques partielles** | `0.6911` / `92.86 %` | `0.8929` / `100 %` | **`0.8831`** / **`100 %`** |
| **3. Description textuelle seule (0 tag)** | `0.1560` / `35.71 %` *(effondrement)* | `0.8369` / `100 %` | **`0.8369`** / **`100 %`** |

* **Choix d'ingénierie *Frugal AI* :** Le moteur atteint `NDCG@3 = 0.906` sans nécessiter ~2 Go de dépendances PyTorch/Transformers. L'architecture reste toutefois extensible : l'encodeur `MiniLM` est activable optionnellement par simple variable d'environnement (`ENABLE_SENTENCE_TRANSFORMERS=true`) si l'établissement dispose d'un serveur dédié.

---

### 4.2 Planification des Soutenances par Google OR-Tools CP-SAT

La génération des jurys et du calendrier des soutenances est modélisée comme un **problème de satisfaction et d'optimisation sous contraintes** (`backend/app/optimization_engine/jury_scheduler.py`), vérifié systématiquement après résolution par un **validateur indépendant** (`backend/app/optimization_engine/validator.py`).

```text
[Entrées : Enseignants, Projets, Salles, Créneaux, Disponibilités, Règles L3/M2]
                                      │
                                      ▼
                     [Solveur Google OR-Tools CP-SAT]
           8 contraintes strictes + Fonction objectif d'équilibrage
                                      │
                                      ▼
                [Validateur Indépendant Post-Solve ✓]
```

**Les 8 contraintes strictes modélisées :**
1. **Unicité salle & créneau :** chaque PFE est affecté à exactement un créneau et une salle.
2. **Zéro chevauchement de salle :** une salle n'accueille qu'une seule soutenance par créneau.
3. **Zéro enseignant dédoublé :** aucun enseignant ne siège à deux soutenances simultanées (en tant que jury ou encadrant).
4. **Encadrant présent :** présence obligatoire de l'encadrant dans son créneau disponible.
5. **Séparation des rôles :** l'encadrant est exclu de l'évaluation de son propre projet.
6. **Composition configurable L3 / M2 :** quota exact d'évaluateurs par niveau *(paramètres actuels : `L3 = 1 évaluateur`, `M2 = 2 évaluateurs`, configurables de `1` à `4`)*.
7. **Disponibilités respectées :** respect strict des créneaux déclarés par chaque enseignant.
8. **Plafonds de charge & conflits d'intérêts :** respect de la capacité maximale de jurys par enseignant et des exclusions déclarées.

**Optimisation complémentaire (Fonction objectif) :** maximisation de la compatibilité thématique jury ↔ projet, minimisation de l'écart maximal de charge (`max_load - min_load`) et compacité des créneaux.

**Résultats vérifiés sur le scénario de test :**
- **15 / 15** soutenances planifiées · **0** conflit horaire ou de salle · **8 / 8** contraintes respectées
- Statut du solveur : **`FEASIBLE`** · Écart maximal de charge entre enseignants : **`2`** · Score moyen d'adéquation scientifique des jurys : **`60 %`**

---

### 4.3 Gouvernance LMD & Journal d'Audit Tamper-Evident (SHA-256)

- **Cycles L3 / M2 indépendants :** calendriers officiels séparés, Mode Strict configurable et grilles de notation pondérées à `100 %`.
- **Suivi à 3 indicateurs distincts :** *Avancement Tâches (Étudiant)*, *Avancement Réel (Encadrant)* et *Avancement Attendu (Planning)*.
- **Workflow d'évaluation traçable :** motif obligatoire lors de toute modification de note, historisation ancien/nouveau score et validation finale par le Président du Jury (`PRESIDENT_VERIFIED`).
- **Audit Log Append-Only SHA-256 :** chaque action sensible est chaînée cryptographiquement (`previous_hash → entry_hash`) et protégée par des **triggers SQLite `BEFORE UPDATE / BEFORE DELETE`** empêchant toute falsification rétroactive. Un contrôle en un clic vérifie l'intégrité de l'ensemble de la chaîne.

---

## 5. Architecture Technique

```mermaid
flowchart LR
    UI["Frontend SPA\nReact 18 · TypeScript · Tailwind"] -->|REST JSON / JWT RBAC| API["Backend FastAPI\n18 Modules Métier"]
    API --> AI["Moteur IA Frugale\nIDF · TF-IDF FR/EN · Taxonomie"]
    API --> OPT["Solveur OR-Tools CP-SAT\nJurys · Salles · Créneaux"]
    OPT --> VAL["Validateur Indépendant\nContrôle Post-Solve"]
    API --> AUDIT["Audit Log Append-Only\nChaîne SHA-256 + Triggers SQL"]
    API --> XLS["Reporting OpenPyXL\nImport Preview · Exports .xlsx"]
    API --> DB[("SQLite Local / PostgreSQL\nSQLAlchemy ORM")]
```

| Couche | Technologies utilisées |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Vitest |
| **Backend & IA / OR** | Python 3.12, FastAPI, Pydantic, Scikit-Learn, Google OR-Tools CP-SAT |
| **Persistance & Sécurité** | SQLAlchemy ORM, SQLite (prêt PostgreSQL), JWT + RBAC strict, OpenPyXL, Triggers SHA-256 |

---

## 6. Transparence Scientifique & Limites Assumées

Dans une démarche d'ingénierie rigoureuse, nous distinguons clairement ce qui est prouvé aujourd'hui des prochaines étapes terrain :

| Dimension | État actuel vérifié | Prochaine étape prévue |
|---|---|---|
| **Jeu de données** | Base complète pseudonymisée (`100` étudiants, `70` enseignants, `180` sujets, `66` PFE). | Déploiement pilote sur données réelles d'un département universitaire. |
| **Évaluation IA** | Évaluée sur `14` requêtes annotées en interne (`NDCG@3 = 0.906`). | Validation terrain qualitative avec un panel d'enseignants encadrants. |
| **Sémantique avancée** | TF-IDF bilingue local sans PyTorch (frugalité CPU). | Activation optionnelle de `MiniLM` sur serveur doté de ressources dédiées. |
| **Prédiction de retard** | Suivi actuel par 3 indicateurs déterministes (sans ML spéculatif). | Entraînement d'un classifieur ML uniquement après collecte d'historiques réels multi-années. |

---

## 7. Vision & Ambition : Plateforme Inter-Facultés & PFE Interdisciplinaires

L'ambition de **PFE CONNECT** dépasse le cadre d'un seul département : grâce à ses règles L3/M2, grilles et référentiels configurables, la plateforme est conçue pour s'étendre à **l'ensemble des facultés de l'université** (Sciences Exactes, Sciences de la Nature et de la Vie, Technologie, Lettres et Langues, Sciences Économiques…) et surtout pour **briser les silos entre spécialités** en permettant la création d'**équipes PFE interdisciplinaires** :

| Synergie Interdisciplinaire | Projet Exemple | Complémentarité des Étudiants |
|---|---|---|
| **Mathématiques × Informatique** | *Conception d'un nouvel algorithme de chiffrement* | L'étudiant en **Mathématiques** conçoit la modélisation algébrique et les preuves de robustesse ; l'étudiant en **Informatique** implémente, optimise et teste la sécurité du protocole. |
| **Biologie × Intelligence Artificielle** | *Détection précoce de maladies rares cellulaires* | L'étudiant en **Biologie** apporte l'expertise microscopique et l'annotation des cellules ; l'équipe **IA** entraîne des modèles de vision par ordinateur pour assister le diagnostic. |
| **Langues × Intelligence Artificielle** | *Plateforme intelligente d'apprentissage des langues* | L'étudiant en **Langues** définit les méthodes pédagogiques optimales et la progression linguistique ; l'étudiant en **Informatique** développe le tuteur adaptatif par IA. |

---

## 8. Démarrage Rapide & Comptes de Démonstration

### Option A — Lancement en 1 clic (Windows)
```powershell
.\start.ps1
```
* Backend FastAPI : **`http://127.0.0.1:8001`** *(Documentation Swagger : `http://127.0.0.1:8001/docs`)*
* Frontend React : **`http://localhost:5174`**
* Présentation Jury Interactive intégrée : **`http://localhost:5174/presentation`**
* Support PowerPoint exporté : [PFE_CONNECT_Presentation_Jury_Final.pptx](PFE_CONNECT_Presentation_Jury_Final.pptx)

### Option B — Lancement manuel (Windows / Linux / macOS)

**1. Backend (Python 3.11+)**
```bash
cd backend
python -m venv .venv
# Windows : .venv\Scripts\activate   |   Linux/macOS : source .venv/bin/activate
pip install -r requirements.txt

# (Optionnel si pfe_connect.db n'est pas déjà présent) Réinitialisation du jeu de démo :
python -m scripts.seed --reset
python -m scripts.import_catalog_pseudonyms
python -m scripts.populate_50_professors_120_topics
python -m scripts.expand_rich_dataset
python -m scripts.expand_wave2_dataset
python -m scripts.expand_licence_and_teams
python -m scripts.seed_department_docs

# Démarrer l'API
uvicorn app.main:app --host 127.0.0.1 --port 8001
```

**2. Frontend (Node.js 18+)**
```bash
cd frontend
npm install
npm run dev
```

### Option C — Docker Compose (PostgreSQL + Backend + Frontend)
```bash
docker-compose up --build
```

### Comptes de Démonstration (Données Fictives)
La base active contient **171 utilisateurs** (`1` Admin, `70` Enseignants, `100` Étudiants L3/M2), **180 sujets**, **66 projets**, **12 équipes formelles** et **48 logs SHA-256**. L'annuaire détaillé des comptes initiaux est disponible dans [COMPTES_DEMO.md](COMPTES_DEMO.md).

| Rôle | Exemple d'e-mail | Mot de passe |
|---|---|---|
| **Responsable du département (Admin)** | `admin@univ-pfe.dz` | `Admin123!` |
| **Enseignant (Encadrant & Jury)** | `amina.mansouri@univ-pfe.dz` | `Prof123!` |
| **Étudiant Licence 3 (en groupe)** | `sami.benyahia@univ-pfe.dz` | `Student123!` |
| **Étudiant Master 2 (en groupe)** | `oussama.kaddour@univ-pfe.dz` | `Student123!` |
| **Étudiant libre (nouveau groupe/projet)** | `idris.cherifi@univ-pfe.dz` | `Student123!` |

---

## 9. Vérification & Tests Automatisés

Toutes les suites de tests et benchmarks peuvent être exécutées localement pour vérification :

```bash
# 1. Tests Backend (15/15 validés : Auth, IA Matching, OR-Tools, Validateur, RBAC, Audit SHA-256, E2E)
cd backend
pytest -q

# 2. Benchmark Scientifique du Moteur IA (14 requêtes × 70 enseignants)
python -m scripts.benchmark_matching

# 3. Tests Frontend (2/2 Vitest) & Build Production Strict TypeScript
cd frontend
npm test -- --run
npx tsc --noEmit
npm run build
```

---

## 10. Structure du Dépôt & Éthique

```text
pfe-con/
├── backend/
│   ├── app/
│   │   ├── ai/                    # Moteur IA frugale FR/EN (NLP, IDF, TF-IDF, Évaluation & Ablation)
│   │   ├── core/                  # Configuration, JWT/RBAC, Calendrier L3/M2, Audit chaîné SHA-256
│   │   ├── models/                # Modèles ORM SQLAlchemy (29 tables)
│   │   ├── modules/               # 18 modules API (teams, projects, matching, jury, evaluations, documents, reporting...)
│   │   └── optimization_engine/   # Solveur Google OR-Tools CP-SAT & Validateur indépendant post-solve
│   ├── scripts/                   # Scripts de seed, enrichissement et benchmarks reproductibles
│   └── tests/                     # Suite de 15 tests automatisés (pytest)
├── frontend/
│   └── src/
│       ├── components/            # Design System UI, Navbar, Calendrier, Documents officiels
│       └── pages/                 # Landing, Login, Dashboards (Admin/Prof/Student), Workspace, PresentationPage
├── samples/                       # Fichiers CSV de démonstration pour l'import départemental
├── COMPTES_DEMO.md                # Annuaire complet des comptes de test
├── PFE_CONNECT_Presentation_Jury_Final.pptx  # Support de présentation (12 slides)
├── docker-compose.yml             # Déploiement conteneurisé complet
└── start.ps1                      # Lanceur rapide Windows hors-ligne
```

### Éthique, Souveraineté & Conformité
- **Aide à la décision uniquement :** l'IA recommande et explique ; **elle ne décide jamais d'une note, d'un encadrement ni d'une délibération**.
- **Souveraineté des données :** exécution 100 % locale sur matériel universitaire standard ; aucune donnée étudiante ni enseignant ne quitte l'établissement.
- **Protection de la vie privée :** toutes les données présentes dans ce dépôt sont 100 % synthétiques et pseudonymisées (`@univ-pfe.dz`).
- **Gouvernance vérifiable :** séparation stricte des rôles (`RBAC`), validation humaine obligatoire et journal d'audit inaltérable chaîné par SHA-256.
