<div align="center">

# 🎓 PFE CONNECT

### *Plateforme Universitaire Intelligente de Gestion du Cycle de Vie des Projets de Fin d'Études*

[![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-009688?logo=fastapi)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18.0+-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Python](https://img.shields.io/badge/Python-3.12+-3776AB?logo=python&logoColor=white)](https://www.python.org/)

**Une solution complète pour la gestion des projets de fin d'études universitaires**

[Démarrage Rapide](#-démarrage-rapide) · [Fonctionnalités](#-fonctionnalités-principales) · [Documentation](#-documentation) · [Architecture](#-architecture-technique)

</div>

---

## 📋 Table des Matières

- [À Propos](#-à-propos)
- [Fonctionnalités Principales](#-fonctionnalités-principales)
- [Architecture Technique](#-architecture-technique)
- [Démarrage Rapide](#-démarrage-rapide)
- [Configuration](#️-configuration)
- [Comptes de Démonstration](#-comptes-de-démonstration)
- [Documentation](#-documentation)
- [Structure du Projet](#-structure-du-projet)

---

## 🎯 À Propos

**PFE CONNECT** est une plateforme web complète dédiée à la gestion du cycle de vie des Projets de Fin d'Études (PFE) dans les établissements universitaires. Elle automatise et fluidifie l'ensemble du processus, de la proposition de sujets jusqu'à la planification des soutenances.

### Pourquoi PFE CONNECT ?

- **🔄 Automatisation complète** : réduction du travail administratif manuel
- **🤖 Intelligence artificielle** : recommandation intelligente de sujets et d'encadrants
- **🎓 Multi-niveaux** : support Licence et Master avec règles personnalisables
- **🏢 Multi-départements** : configuration par base de données sans code en dur
- **🌍 Multilingue** : support FR/EN/AR pour le matching sémantique
- **📊 Traçabilité totale** : audit complet avec chaînage cryptographique SHA-256

### Utilisateurs Cibles

- **Étudiants** : exploration de sujets, formation d'équipes, suivi de projet
- **Enseignants** : proposition de sujets, gestion d'encadrement, évaluation
- **Administrateurs** : configuration académique, planification, reporting

---

## ✨ Fonctionnalités Principales

### 🌐 Portail Public (Sans Authentification)

#### Catalogue de Sujets
- Consultation publique des sujets disponibles
- Filtres avancés par département, niveau, domaine
- Aucune donnée personnelle exposée

#### Moteur de Matching Intelligent
- **Matching Structuré** : recommandation basée sur profil et compétences
- **Discovery Engine** : compréhension du langage naturel (FR/EN/AR)
- **Extraction de concepts** : identification automatique des domaines académiques
- **Suggestions de compétences** : recommandations basées sur les sujets pertinents
- **Classification claire** :
  - `AVAILABLE_IN_DEPARTMENT` : sujets réellement disponibles
  - `EXPLORATORY_IDEA_NOT_YET_PROPOSED` : pistes exploratoires

### 👨‍🎓 Espace Étudiant

- **Profil académique** : compétences, intérêts de recherche, spécialisation
- **Formation d'équipe** : création et gestion de binômes (1-4 étudiants)
- **Exploration de sujets** : découverte et filtrage intelligent
- **Candidatures** : demandes d'encadrement avec suivi en temps réel
- **Espace projet** : documents, jalons, livrables, commentaires
- **Matching personnalisé** : recommandations adaptées au profil

### 👨‍🏫 Espace Enseignant

- **Gestion de sujets** : création, modification, archivage
- **Taxonomie académique** : domaines, compétences, intérêts de recherche
- **Capacités d'encadrement** : limites configurables par type de projet
- **Traitement des demandes** : acceptation/refus avec notifications
- **Suivi des projets** : supervision, évaluation, commentaires
- **Disponibilités jury** : gestion des créneaux de soutenance

### 🛡️ Espace Administrateur

- **Configuration académique** :
  - Niveaux, programmes, domaines par département
  - Règles d'encadrement (min/max étudiants, contraintes)
  - Pondérations de matching personnalisées
  - Ponts conceptuels entre domaines
  
- **Gestion des campagnes** :
  - Activation/désactivation des phases (formation équipes, sélection sujets, etc.)
  - Calendrier avec deadlines configurables
  - Contrôle d'accès par phase

- **Planification automatique** :
  - Affectation optimale encadrant-étudiant
  - Génération de jurys (président, examinateurs)
  - Planning de soutenances (salles, créneaux, conflits)
  - Résolution par contraintes (OR-Tools CP-SAT)

- **Import/Export** :
  - Étudiants, enseignants (Excel/CSV)
  - Catalogue de sujets
  - Documents officiels (PDF/DOCX)

- **Audit & Reporting** :
  - Journal immuable des opérations critiques
  - Statistiques et tableaux de bord
  - Rapports Excel exportables

---

## 🏗️ Architecture Technique

### Stack Technologique

| Couche | Technologies |
|--------|-------------|
| **Backend** | Python 3.12 · FastAPI · SQLAlchemy · Alembic |
| **Base de données** | SQLite (dev) · PostgreSQL ready (production) |
| **IA & NLP** | FastEmbed · Sentence-Transformers · Scikit-Learn |
| **Optimisation** | Google OR-Tools (CP-SAT Solver) |
| **Frontend** | React 18 · TypeScript · Vite |
| **UI** | Tailwind CSS · Headless UI · Lucide Icons |
| **Visualisation** | Recharts |
| **Authentification** | JWT (José) · Passlib (bcrypt) |

### Architecture Multi-Départements

```
┌─────────────────────────────────────────────────────────┐
│          Configuration Base de Données                   │
├─────────────────────────────────────────────────────────┤
│  • Départements · Facultés · Universités                │
│  • Niveaux académiques · Programmes · Spécialisations   │
│  • Domaines · Compétences · Intérêts de recherche      │
│  • Règles d'encadrement · Contraintes de jury          │
│  • Pondérations de matching · Ponts conceptuels        │
└─────────────────────────────────────────────────────────┘
```

**Avantage** : ajout de nouveaux départements sans modification du code

### Modèle de Matching Hybride

```
Score Final = (α × Similarité Sémantique) + 
              (β × Alignement Domaine) + 
              (γ × Couverture Compétences) +
              (δ × Alignement Intérêts)
```

- **Similarité Sémantique** : embeddings neuronaux multilingues
- **Alignement Domaine** : correspondance taxonomie académique
- **Couverture Compétences** : TF-IDF avec pondération IDF lissée
- **Fallback** : repli automatique sur TF-IDF si embeddings indisponibles

---

## 🚀 Démarrage Rapide

### Prérequis

- **Python** 3.12+
- **Node.js** 18+ et npm
- **Git**
- **PowerShell** (Windows)

### Installation et Lancement

```powershell
# 1. Cloner le dépôt
git clone https://github.com/votre-username/pfe-con.git
cd pfe-con

# 2. Lancement automatique (initialise + démarre backend + frontend)
.\start.ps1
```

Le script `start.ps1` effectue automatiquement :
- Installation des dépendances Python (backend)
- Installation des dépendances Node.js (frontend)
- Création de la base de données et migrations
- Peuplement avec données de démonstration
- Lancement du serveur backend sur port 8001
- Lancement du serveur frontend sur port 5174

### URLs d'Accès

- **🌐 Application Web** : http://localhost:5174
- **📚 Catalogue Public** : http://localhost:5174/catalog
- **🔍 Matching Engine** : http://localhost:5174/matching
- **📖 API Documentation** : http://127.0.0.1:8001/docs
- **❤️ Health Check** : http://127.0.0.1:8001/health

### Lancement Manuel

#### Backend

```powershell
cd backend

# Installation
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# Base de données
python -m alembic upgrade head
python scripts/seed.py

# Démarrage
uvicorn app.main:app --reload --port 8001
```

#### Frontend

```powershell
cd frontend

# Installation
npm install

# Démarrage
npm run dev
```

---

## ⚙️ Configuration

### Variables d'Environnement (Backend)

Créez un fichier `backend/.env` :

```env
# Environnement
APP_ENV=development

# Mode démo (comptes de test)
DEMO_MODE=true

# Sécurité JWT
SECRET_KEY=votre_clé_secrète_très_longue_et_aléatoire

# IA & Embeddings
ENABLE_NEURAL_EMBEDDINGS=true
EMBEDDING_MODEL_NAME=sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2

# Base de données (optionnel)
DATABASE_URL=sqlite:///./pfe_connect.db
```

### Configuration Académique

L'administration peut configurer via l'interface web :

1. **Départements** : création et gestion
2. **Taxonomie** : domaines, niveaux, programmes
3. **Règles d'encadrement** : contraintes min/max
4. **Phases de campagne** : activation/désactivation
5. **Pondérations matching** : ajustement des coefficients

---

## 🔐 Comptes de Démonstration

Après le seeding, utilisez ces comptes pour tester :

### Administrateur
- **Email** : `admin@univ-pfe.dz`
- **Mot de passe** : `Admin123!`
- **Accès** : configuration, planification, reporting

### Enseignants
- **Email** : `amina.mansouri@univ-pfe.dz`
- **Mot de passe** : `Prof123!`
- **Spécialité** : Vision par Ordinateur & IA Médicale

- **Email** : `samira.ouali@univ-pfe.dz`
- **Mot de passe** : `Prof123!`
- **Spécialité** : Génie Logiciel

### Étudiants
- **Email** : `yasmine.amrani@univ-pfe.dz`
- **Mot de passe** : `Student123!`
- **Programme** : Master 2 IA

- **Email** : `chaima.hamdi@univ-pfe.dz`
- **Mot de passe** : `Student123!`
- **Programme** : Master 2 Génie Logiciel

---

## 📚 Documentation

### Tests

#### Backend (Pytest)
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
.\.venv\Scripts\pytest.exe --cov=app tests/
```

#### Frontend (Vitest)
```powershell
cd frontend
npm run test
npm run test:coverage
```

### Scripts Utiles

```powershell
# Backend : génération de migration
cd backend
alembic revision --autogenerate -m "description"

# Backend : réinitialiser la base
python scripts/seed.py

# Frontend : build production
cd frontend
npm run build

# Frontend : preview production
npm run preview
```

---

## 📂 Structure du Projet

```
pfe-con/
├── backend/
│   ├── app/
│   │   ├── core/           # Configuration, sécurité, database
│   │   ├── domain/         # Enums, DTOs, business logic
│   │   ├── models/         # Modèles SQLAlchemy
│   │   ├── modules/        # Modules fonctionnels (auth, students, etc.)
│   │   └── main.py         # Point d'entrée FastAPI
│   ├── alembic/            # Migrations de base de données
│   ├── scripts/            # Scripts utilitaires (seed, import)
│   ├── tests/              # Tests unitaires et d'intégration
│   ├── requirements.txt    # Dépendances Python
│   └── pfe_connect.db      # Base SQLite (dev)
│
├── frontend/
│   ├── src/
│   │   ├── components/     # Composants réutilisables
│   │   ├── pages/          # Pages par rôle (admin, student, professor)
│   │   ├── services/       # API client
│   │   ├── types/          # Types TypeScript
│   │   └── App.tsx         # Composant racine
│   ├── public/             # Assets statiques
│   ├── package.json        # Dépendances Node.js
│   └── vite.config.ts      # Configuration Vite
│
├── start.ps1               # Script de démarrage automatique
└── README.md               # Ce fichier
```

---

## 🎯 Phases de la Campagne PFE

Le système gère 5 phases configurables :

1. **Formation des équipes** (`team_formation_open`)
   - Création de binômes/groupes (1-4 étudiants)
   - Invitations et acceptations

2. **Sélection des sujets** (`topic_selection_open`)
   - Exploration du catalogue
   - Matching intelligent

3. **Sélection des encadrants** (`supervisor_selection_open`)
   - Demandes d'encadrement
   - Validation par l'enseignant

4. **Planification des soutenances** (`defense_scheduling_open`)
   - Affectation des jurys
   - Attribution des salles et créneaux
   - Résolution automatique des conflits

5. **Évaluation** (`grading_open`)
   - Saisie des notes
   - Génération des PV
   - Délibérations

---

## 🔄 Workflow Complet

```mermaid
graph TD
    A[Étudiant explore sujets] --> B{Matching IA}
    B --> C[Candidature encadrant]
    C --> D{Validation enseignant}
    D -->|Accepté| E[Projet actif]
    D -->|Refusé| A
    E --> F[Suivi & jalons]
    F --> G[Planification soutenance]
    G --> H{Optimisation OR-Tools}
    H --> I[Jury + Salle + Créneau]
    I --> J[Soutenance]
    J --> K[Évaluation & PV]
```

---

## 🛠️ Maintenance & Administration

### Sauvegarde de la Base de Données

```powershell
# Sauvegarde SQLite
Copy-Item backend\pfe_connect.db backend\backups\pfe_connect_$(Get-Date -Format 'yyyyMMdd_HHmmss').db

# Export des données critiques
python backend\scripts\export_data.py
```

### Mise à Jour

```powershell
# Backend
cd backend
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt --upgrade
alembic upgrade head

# Frontend
cd frontend
npm install
npm update
```

### Logs

```powershell
# Les logs sont affichés dans la console
# Pour production, configurez un système de logging approprié
```

---

## 🤝 Contribution

Les contributions sont les bienvenues ! Veuillez :

1. Fork le projet
2. Créer une branche feature (`git checkout -b feature/AmazingFeature`)
3. Commit vos changements (`git commit -m 'Add: amazing feature'`)
4. Push vers la branche (`git push origin feature/AmazingFeature`)
5. Ouvrir une Pull Request

---

## 📝 Changelog

### Version Actuelle

**Nouveautés** :
- ✅ Ouverture de toutes les phases de campagne
- ✅ Accès complet au workflow étudiant/enseignant
- ✅ Réinitialisation du mot de passe admin
- ✅ Support multilingue complet (FR/EN/AR)
- ✅ Moteur de discovery académique
- ✅ Optimisation du matching sémantique

**Améliorations** :
- 🔧 Meilleure gestion des erreurs d'authentification
- 🔧 Performance du pré-chauffage des embeddings
- 🔧 Interface utilisateur plus intuitive

---

## 📄 Licence

Ce projet est destiné à un usage académique et pédagogique.

---

## 📧 Contact & Support

Pour toute question ou problème technique, veuillez ouvrir une issue sur GitHub.

---

<div align="center">

**Développé avec ❤️ pour faciliter la gestion des PFE universitaires**

[⬆ Retour en haut](#-pfe-connect)

</div>
