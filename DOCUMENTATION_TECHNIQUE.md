# PFE CONNECT — Guide Technique Complet & Dossier Scientifique

> **Complément technique du [README.md](README.md) (1 page)**  
> **Équipe : OUTLIERS** · **Université 20 Août 1955 – Skikda** · **Hackathon IA : *« IA légère pour l'université algérienne »***

---

## 1. Le Problème & Notre Réponse

Un même parcours de Projet de Fin d'Études (**Licence 3** & **Master 2**) confronte trois acteurs à des défis quotidiens différents :

| Acteur | Difficultés observées sur le terrain |
|---|---|
| **Étudiant** | Difficulté à identifier un sujet adapté à ses compétences ; risque d'encadrement hors domaine d'expertise ; manque de visibilité sur l'avancement, les échéances et les retours. |
| **Enseignant** | Projets reçus ne correspondant pas à ses axes de recherche ; répartition déséquilibrée de la charge d'encadrement ; suivi des livrables et corrections dispersé entre e-mails et outils variés. |
| **Administration** | Coordination complexe des affectations et jurys ; appariement difficile des compétences des jurys avec les sujets ; planification manuelle des salles/créneaux sujette aux conflits ; suivi fragmenté des règles L3 / M2. |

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

---

## 3. Espaces & Fonctionnalités par Acteur

### Espace Étudiant (`/student`) — L3 & M2
* **Avant de commencer le travail sur le mémoire :**
  - Créer ou rejoindre une équipe (**1 à 4 étudiants** de même niveau et spécialité, avec suggestions IA de coéquipiers).
  - Explorer le catalogue (**180 sujets**) avec analyse **Skill Gap** ou proposer une idée libre.
  - Recevoir des recommandations IA classées et explicables de sujets et d'encadrants disponibles.
  - Envoyer une demande d'encadrement, suivre son statut et réviser l'idée si demandé.
* **Pendant et après le travail sur le mémoire :**
  - Gérer les jalons officiels, tâches Kanban, dépôts de livrables versionnés (`v1, v2...`), réunions et dépôt du mémoire.
  - Consulter son planning de soutenance, les retours de l'encadrant, les notes publiées et la bibliothèque documentaire.

### Espace Enseignant (`/professor`) — Deux Rôles Séparés
* **En tant qu'encadrant :** publication de sujets, gestion de capacité, acceptation/refus/révision des propositions, confirmation exclusive du **pourcentage d'avancement réel** et autorisation de soutenance.
* **En tant que membre de jury (onglet dédié) :** déclaration des disponibilités, évaluation selon la grille officielle (`L3` ou `M2`), et **validation de délibération** réservée au **Président du Jury**.

### Espace Administration (`/admin`) — Chef de Département
* Configuration des campagnes, calendriers (Mode Strict) et grilles `L3` / `M2`.
* Import/Export **Excel & CSV**, pilotage temps réel, paramétrage **OR-Tools CP-SAT**, gestion **RBAC**, bibliothèque documentaire et vérification d'intégrité **SHA-256**.

---

## 4. Cœur Scientifique & Preuves Mesurées

### 4.1 Moteur d'IA Légère, Hybride & Explicable (*Frugal AI*)
* **Critères pondérés :** Compétences structurées IDF (`45 %`), Similarité textuelle FR/EN par TF-IDF (`25 %`), Domaine & sous-spécialité (`20 %`), Axes de recherche & historique (`10 %`) + filtre indépendant de capacité d'encadrement.
* **Exemple réel :** *Dr. Amina Mansouri* (`90,9 %` — Compétences `100 %`, Texte `63,6 %`, Domaine `100 %`, Recherche `100 %`).
* **Taille du modèle :** Modèle TF-IDF sérialisé + matrice `70 × 2 864` = **`137,9 Ko`** (+ `78,5 Ko` de taxonomie bilingue FR/EN). Extension `MiniLM` activable en option (`ENABLE_SENTENCE_TRANSFORMERS=true`).

#### Évaluation & Étude d'Ablation (`14 requêtes PFE × 70 enseignants`, `k = 3`, `python -m scripts.benchmark_matching`)
| Scénario d'entrée | Compétences structurées seules (`NDCG@3` / `Hit@3`) | TF-IDF seul (`NDCG@3` / `Hit@3`) | **Moteur Hybride Combiné (`NDCG@3` / `Hit@3`)** |
|---|---|---|---|
| **1. Profil structuré complet** | `0.8921` / `100 %` | `0.8671` / `100 %` | **`0.9060`** / **`100 %`** *(Recall@3 = `0.7381`, Precision@3 = `0.3810`)* |
| **2. Compétences génériques partielles** | `0.6911` / `92.86 %` | `0.8929` / `100 %` | **`0.8831`** / **`100 %`** |
| **3. Description textuelle seule (0 tag)** | `0.1560` / `35.71 %` | `0.8369` / `100 %` | **`0.8369`** / **`100 %`** |

### 4.2 Planification des Soutenances par Google OR-Tools CP-SAT
Modélisé dans `backend/app/optimization_engine/jury_scheduler.py` et vérifié post-résolution par `backend/app/optimization_engine/validator.py` :
1. Unicité salle & créneau par PFE · 2. Zéro chevauchement de salle · 3. Zéro enseignant dédoublé · 4. Encadrant présent · 5. Encadrant exclu de l'évaluation de son projet · 6. Composition `L3=1 / M2=2` (paramétrable `1..4`) · 7. Disponibilités respectées · 8. Plafonds de charge & conflits d'intérêts.  
**Résultat scénario de test :** `15/15` soutenances planifiées, `0` conflit, `8/8` contraintes respectées, statut `FEASIBLE`, écart maximal de charge `2`, adéquation scientifique moyenne `60 %`.

### 4.3 Gouvernance LMD & Audit Log Tamper-Evident (SHA-256)
* Cycles `L3`/`M2` séparés, 3 métriques d'avancement, motif obligatoire de révision de note, validation présidentielle.
* Journal d'audit chaîné **SHA-256** protégé par triggers SQLite `BEFORE UPDATE / BEFORE DELETE`.

### 4.4 Intégration Sans Refonte : Import Excel/CSV & Export des Résultats
Implémenté dans `backend/app/modules/reporting/router.py` et `/admin` :
* **Import `.xlsx` / `.csv` avec prévisualisation (`VALID`, `DUPLICATE`, `ERROR`) :** `students`, `professors`, `topics`, `rooms` (`/reporting/import/{kind}/preview` → `/confirm`), modèles téléchargeables (`/reporting/templates/{kind}.xlsx`), et exemples dans `samples/`.
* **Export des Résultats & Rapports :** PV des notes (`grades.xlsx` / `.csv`), Planning des soutenances (`schedule.xlsx` / `.csv`), Liste complète L3/M2 + charge enseignants (`all-projects-complete.xlsx`), Synthèse (`supervision-summary.csv`).

---

## 5. Architecture, Banc d'Essai Matériel & Tests

```mermaid
flowchart LR
    UI["Frontend SPA\nReact 18 · TypeScript · Tailwind"] -->|REST JSON / JWT RBAC| API["Backend FastAPI\n18 Modules Métier"]
    API --> AI["Moteur IA Frugale (137.9 Ko)\nIDF · TF-IDF FR/EN · Taxonomie"]
    API --> OPT["Solveur OR-Tools CP-SAT\nJurys · Salles · Créneaux"]
    OPT --> VAL["Validateur Indépendant\n8 Contraintes Strictes"]
    API --> AUDIT["Audit Log Append-Only\nChaîne SHA-256 + Triggers SQL"]
    API --> XLS["Reporting OpenPyXL\nImport Preview · Exports .xlsx"]
    API --> DB[("SQLite Local / PostgreSQL\nSQLAlchemy ORM")]
```

* **CPU :** `11th Gen Intel(R) Core(TM) i5-1145G7 @ 2.60GHz`
* **RAM :** `7,73 Go` total (`7,33 Go` utilisée OS / `0,40 Go` libre) · Empreinte du processus moteur : **`~176 Mo`**
* **GPU :** **`No GPU required`**
* **Temps de réponse mesurés :** Matching IA (`70` profs) **`~193 ms`** en moyenne (`114 – 244 ms`) · OR-Tools (`15` soutenances) **`15,59 s`** solveur / **`20,56 s`** bout-en-bout.
* **Tests vérifiés :** `15/15` `pytest -q` (Backend) · `2/2` `vitest run` + `tsc --noEmit` + `vite build` (Frontend).

---

## 6. Vision Inter-Facultés & Transparence

* **Limites assumées :** données 100 % synthétiques (`@univ-pfe.dz`) ; évaluation sur 14 cas internes en attendant un pilote départemental réel ; `MiniLM` et prédiction ML de retard réservés aux futures phases avec historiques réels.
* **Ambition interdisciplinaire :** extension paramétrable à toutes les facultés pour créer des **équipes PFE mixtes** :
  - **Mathématiques × Informatique** : conception d'algorithmes de chiffrement robustes.
  - **Biologie × IA** : détection précoce de maladies rares cellulaires.
  - **Langues × IA** : plateforme intelligente d'apprentissage adaptatif des langues.

---

## 7. Installation Complète depuis Git & Lancement Manuel

En cas de clonage sur un poste vierge (Windows / Linux / macOS) :

**1. Backend (Python 3.11+)**
```bash
cd backend
python -m venv .venv
# Windows : .venv\Scripts\activate   |   Linux/macOS : source .venv/bin/activate
pip install -r requirements.txt

# Initialisation de la base de démonstration (données 100 % synthétiques)
python -m scripts.seed --reset
python -m scripts.import_catalog_pseudonyms
python -m scripts.populate_50_professors_120_topics
python -m scripts.expand_rich_dataset
python -m scripts.expand_wave2_dataset
python -m scripts.expand_licence_and_teams
python -m scripts.seed_department_docs

# Démarrage de l'API (port 8001)
uvicorn app.main:app --host 127.0.0.1 --port 8001
```

**2. Frontend (Node.js 18+)**
```bash
cd frontend
npm install
npm run dev
```
Accédez ensuite à **`http://localhost:5174`** (Matching public sans compte : **`http://localhost:5174/matching`**).

**3. Vérification & Benchmarks Reproductibles**
```bash
# Tests Backend (15/15) & Benchmark IA (14 requêtes × 70 enseignants)
cd backend
pytest -q
python -m scripts.benchmark_matching
python -m scripts.benchmark_scale

# Tests Frontend (2/2) & Build Production
cd frontend
npm test -- --run
npx tsc --noEmit
npm run build
```
