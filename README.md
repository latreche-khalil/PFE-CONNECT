<div align="center">

# 🎓 PFE CONNECT

### *Plateforme Universitaire Intelligente de Gestion du Cycle de Vie des Projets de Fin d'Études (PFE)*

</div>

---

## 🎯 Présentation du Projet

**PFE CONNECT** est une plateforme web modulaire dédiée aux départements universitaires (**Licence** & **Master**) pour centraliser, fluidifier et automatiser tout le cycle de vie des Projets de Fin d'Études — de l'exploration des sujets par les étudiants jusqu'à l'affectation des encadrants et la planification des jurys de soutenance.

Conçue autour d'une architecture **multi-départements pilotée par base de données** (sans règles codées en dur par discipline), la plateforme s'adapte à tout département académique (niveaux, parcours, domaines, axes de recherche, pondérations de matching et ponts conceptuels).

---

## ✨ Fonctionnalités Principales

### 1. Portail Public & Moteur d'Exploration Académique (Sans compte)
- **Catalogue Public (`/catalog`)** : consultation des sujets de PFE ouverts avec filtres par département, niveau et domaine, sans exposition d'identifiants internes ni de données personnelles sensibles.
- **Matching Public Structuré (`/matching`)** : recommandation de sujets selon le profil académique et les compétences techniques, combinant similarité sémantique, alignement de domaine et couverture de compétences (IDF lissé).
- **Academic Project Discovery Engine (`/matching?mode=discover`)** :
  - Comprend des intérêts exprimés en langage naturel multilingue (**FR / EN / AR**) grâce aux embeddings neuronaux (`paraphrase-multilingual-MiniLM-L12-v2` via FastEmbed, avec repli TF-IDF).
  - Extrait les concepts académiques et domaines associés depuis le référentiel en base de données.
  - Suggère des compétences à développer à partir des sujets pertinents.
  - Distingue explicitement les **sujets réellement disponibles dans le département** (`AVAILABLE_IN_DEPARTMENT`) des **pistes exploratoires non encore proposées par un encadrant** (`EXPLORATORY_IDEA_NOT_YET_PROPOSED`).

### 2. Espaces Collaboratifs par Rôle (`/student`, `/professor`, `/admin`, `/projects/:id`)
- **Espace Étudiant** : gestion de profil, formation de binômes/équipes, candidatures aux sujets, suivi des demandes d'encadrement et espace de travail unifié du projet (livrables, jalons, documents).
- **Espace Enseignant** : publication et gestion des sujets de PFE, suivi des capacités d'encadrement, traitement des candidatures et évaluations.
- **Espace Chef de Département / Administration** : paramétrage académique complet par département (`academic_config`), supervision des projets, génération de rapports et gestion des rôles.

### 3. Optimisation Mathématique, Souveraineté & Audit
- **Planification Automatique des Soutenances** : résolution des conflits de jurys, salles et créneaux horaires par programmation par contraintes (**Google OR-Tools CP-SAT**).
- **Pré-chauffage Non Bloquant au Démarrage** : mise en cache en arrière-plan des embeddings de sujets, domaines et concepts dès le lancement de l'API FastAPI (suivi via `/health`).
- **Intégration & Traçabilité** : import/export Excel (`.xlsx`), CSV, PDF/DOCX et journal d'audit immuable protégé par chaînage **SHA-256**.

---

## 🧩 Stack Technique

| Couche | Technologies |
| :--- | :--- |
| **Backend & API** | Python 3.12 · FastAPI · SQLAlchemy · Alembic (SQLite dev / PostgreSQL ready) |
| **IA & Matching** | FastEmbed (`sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`) · Scikit-Learn (TF-IDF) |
| **Optimisation** | Google OR-Tools (CP-SAT Solver) |
| **Frontend** | React 18 · TypeScript · Vite · Tailwind CSS · Recharts · Lucide Icons |

---

## 🚀 Démarrage Rapide (Windows)

```powershell
# Initialisation automatique (si base absente) + Backend (:8001) + Frontend (:5174)
.\start.ps1
```

- **Interface Web** : `http://localhost:5174`
- **Catalogue Public** : `http://localhost:5174/catalog`
- **Matching & Discovery Engine** : `http://localhost:5174/matching`
- **Documentation API (Swagger)** : `http://127.0.0.1:8001/docs`

### Tests

```powershell
# Backend
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend
cd frontend
npx vitest run
```
