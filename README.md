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
# 1. Cloner le dépôt (inclut la base de données pré-configurée !)
git clone https://github.com/votre-username/pfe-con.git
cd pfe-con

# 2. Lancement automatique (initialise + démarre backend + frontend)
.\start.ps1
```

> 🎉 **Avantage** : La base de données `backend/pfe_connect.db` est **incluse dans le repository** ! Pas besoin de configuration supplémentaire, vous avez instantanément :
> - ✅ Configuration académique complète
> - ✅ Comptes de test (admin, enseignants, étudiants)
> - ✅ Catalogue de 15+ sujets PFE variés
> - ✅ Projets et équipes exemples
> - ✅ Toutes les données de démonstration

Le script `start.ps1` effectue automatiquement :
- Installation des dépendances Python (backend)
- Installation des dépendances Node.js (frontend)
- Vérification de la base de données (utilise celle existante ou crée une nouvelle)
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

## 🔐 Accès & Authentification

### 🛡️ Compte Administrateur Principal

Pour accéder à l'interface d'administration :

| Champ | Valeur |
|-------|--------|
| **Email** | `admin@univ-pfe.dz` |
| **Mot de passe** | `Admin123!` |
| **Rôle** | Super Admin |

**Permissions administrateur** :
- ✅ Configuration académique complète
- ✅ Gestion des utilisateurs (étudiants, enseignants)
- ✅ Import/Export de données en masse
- ✅ Planification et affectation automatique
- ✅ Génération de rapports et statistiques
- ✅ Gestion des phases de campagne
- ✅ Configuration des salles et jurys

### 👨‍🏫 Comptes Enseignants de Test

| Email | Mot de passe | Spécialité |
|-------|--------------|------------|
| `amina.mansouri@univ-pfe.dz` | `Prof123!` | Vision par Ordinateur & IA Médicale |
| `samira.ouali@univ-pfe.dz` | `Prof123!` | Génie Logiciel |
| `nabil.khelifi@univ-pfe.dz` | `Prof123!` | Cybersécurité & Réseaux |

### 🎓 Comptes Étudiants de Test

| Email | Mot de passe | Programme |
|-------|--------------|-----------|
| `yasmine.amrani@univ-pfe.dz` | `Student123!` | Master 2 — Intelligence Artificielle |
| `chaima.hamdi@univ-pfe.dz` | `Student123!` | Master 2 — Génie Logiciel |

> **⚠️ Important** : Changez ces mots de passe par défaut en production !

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

### 💾 Base de Données Pré-configurée

Le projet inclut une **base de données SQLite complète** avec :
- ✅ Configuration académique (départements, niveaux, domaines)
- ✅ Utilisateurs de démonstration (admin, enseignants, étudiants)
- ✅ Catalogue de sujets PFE variés
- ✅ Projets et équipes exemples
- ✅ Paramètres système pré-configurés

**Fichier** : `backend/pfe_connect.db` (inclus dans le repository)

> 💡 **Astuce** : En clonant le projet, vous obtenez automatiquement une base de données prête à l'emploi avec toutes les données de test !

### 📦 Sauvegarde de la Base de Données

#### Méthode Simple (Copie du fichier)

```powershell
# Créer un dossier de sauvegardes
New-Item -ItemType Directory -Path "backend\backups" -Force

# Sauvegarder la base de données
Copy-Item backend\pfe_connect.db backend\backups\pfe_connect_$(Get-Date -Format 'yyyyMMdd_HHmmss').db

# Vérifier
Get-ChildItem backend\backups\*.db | Sort-Object LastWriteTime -Descending
```

#### Restauration d'une Sauvegarde

```powershell
# Arrêter le backend d'abord !

# Restaurer depuis une sauvegarde
Copy-Item backend\backups\pfe_connect_YYYYMMDD_HHMMSS.db backend\pfe_connect.db -Force

# Redémarrer le backend
```

### 🔄 Réinitialisation Complète

Si vous voulez repartir de zéro avec des données fraîches :

```powershell
cd backend

# Supprimer l'ancienne base
Remove-Item pfe_connect.db -Force

# Recréer et peupler
.\.venv\Scripts\Activate.ps1
alembic upgrade head
python scripts\seed.py
```

### 📊 Export des Données Critiques

```powershell
cd backend
.\.venv\Scripts\Activate.ps1

# Export Excel de tous les projets
python -c "import requests; r = requests.get('http://127.0.0.1:8001/api/v1/reporting/all-projects-complete.xlsx', headers={'Authorization': 'Bearer YOUR_TOKEN'}); open('export_projets.xlsx', 'wb').write(r.content)"
```

### 🔄 Mise à Jour du Projet

```powershell
# 1. Sauvegarder la base de données actuelle
Copy-Item backend\pfe_connect.db backend\pfe_connect_backup.db

# 2. Récupérer les dernières modifications
git pull origin main

# 3. Mettre à jour les dépendances backend
cd backend
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt --upgrade

# 4. Appliquer les migrations de base de données
alembic upgrade head

# 5. Mettre à jour les dépendances frontend
cd ..\frontend
npm install

# 6. Redémarrer les serveurs
cd ..
.\start.ps1
```

### 📋 Vérification de l'État du Système

```powershell
# Health check backend
Invoke-RestMethod -Uri http://127.0.0.1:8001/health

# Vérifier la version de la base
cd backend
.\.venv\Scripts\Activate.ps1
alembic current

# Statistiques de la base
python -c "import sqlite3; db=sqlite3.connect('pfe_connect.db'); cur=db.cursor(); print('Users:', cur.execute('SELECT COUNT(*) FROM users').fetchone()[0]); print('Projects:', cur.execute('SELECT COUNT(*) FROM projects').fetchone()[0]); print('Topics:', cur.execute('SELECT COUNT(*) FROM project_topics').fetchone()[0])"
```

### 🗑️ Nettoyage des Fichiers Temporaires

```powershell
# Nettoyer les caches Python
Get-ChildItem -Path backend -Include __pycache__,*.pyc -Recurse | Remove-Item -Recurse -Force

# Nettoyer les modules Node.js (si besoin de réinstaller)
Remove-Item frontend\node_modules -Recurse -Force
Remove-Item frontend\package-lock.json -Force
cd frontend
npm install

# Nettoyer les fichiers de build
Remove-Item frontend\dist -Recurse -Force -ErrorAction SilentlyContinue
```

---

## ❓ FAQ - Questions Fréquentes

### Installation & Configuration

<details>
<summary><strong>Q: Le script start.ps1 échoue, que faire ?</strong></summary>

**R:** Vérifiez les points suivants :
1. Python 3.12+ est installé : `python --version`
2. Node.js 18+ est installé : `node --version`
3. Exécutez PowerShell en tant qu'administrateur
4. Vérifiez les permissions : `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`

</details>

<details>
<summary><strong>Q: La base de données est corrompue ou absente</strong></summary>

**R:** Recréez la base de données :
```powershell
cd backend
Remove-Item pfe_connect.db -Force -ErrorAction SilentlyContinue
.\.venv\Scripts\Activate.ps1
alembic upgrade head
python scripts\seed.py
```

</details>

<details>
<summary><strong>Q: Comment changer le port du backend ou frontend ?</strong></summary>

**R:** 
- **Backend** : modifiez le port dans `start.ps1` ligne `uvicorn app.main:app --reload --port 8001`
- **Frontend** : modifiez `frontend/vite.config.ts` section `server.port`

</details>

### Utilisation

<details>
<summary><strong>Q: Impossible de se connecter avec admin@univ-pfe.dz</strong></summary>

**R:** Réinitialisez le mot de passe admin :
```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -c "from app.core.security import hash_password; import sqlite3; db=sqlite3.connect('pfe_connect.db'); db.execute('UPDATE users SET password_hash=? WHERE email=?', (hash_password('Admin123!'), 'admin@univ-pfe.dz')); db.commit(); print('✓ Password reset')"
```

</details>

<details>
<summary><strong>Q: Les modèles CSV téléchargés sont vides ou mal formatés</strong></summary>

**R:** Redémarrez le serveur backend pour charger les dernières modifications :
```powershell
# Arrêtez le backend (Ctrl+C), puis relancez :
cd backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --port 8001
```

</details>

<details>
<summary><strong>Q: L'import CSV échoue avec des erreurs d'encodage</strong></summary>

**R:** 
1. Assurez-vous que le fichier CSV est encodé en UTF-8
2. Utilisez le séparateur point-virgule (;)
3. Téléchargez le modèle CSV officiel depuis l'interface
4. Ouvrez avec Excel ou LibreOffice (pas Notepad)

</details>

<details>
<summary><strong>Q: Le matching sémantique ne fonctionne pas</strong></summary>

**R:** Vérifiez que les embeddings sont activés :
1. Fichier `backend/.env` doit contenir : `ENABLE_NEURAL_EMBEDDINGS=true`
2. Vérifiez le pré-chauffage : http://127.0.0.1:8001/health
3. Les embeddings se téléchargent automatiquement au premier lancement

</details>

### Performance & Données

<details>
<summary><strong>Q: Comment ajouter de vrais étudiants et enseignants ?</strong></summary>

**R:** 
1. Connectez-vous en tant qu'admin
2. Allez dans **Reports > Import Excel / CSV**
3. Téléchargez le modèle approprié (étudiants ou enseignants)
4. Remplissez le fichier Excel
5. Importez via l'interface

</details>

<details>
<summary><strong>Q: Puis-je utiliser PostgreSQL au lieu de SQLite ?</strong></summary>

**R:** Oui ! Modifiez `backend/.env` :
```env
DATABASE_URL=postgresql://user:password@localhost:5432/pfe_connect
```
Puis exécutez les migrations : `alembic upgrade head`

</details>

<details>
<summary><strong>Q: Comment sauvegarder avant une démo importante ?</strong></summary>

**R:** 
```powershell
# Sauvegarde complète
$date = Get-Date -Format 'yyyyMMdd_HHmmss'
New-Item -ItemType Directory -Path "backup_$date" -Force
Copy-Item backend\pfe_connect.db "backup_$date\"
Copy-Item backend\.env "backup_$date\" -ErrorAction SilentlyContinue
Write-Host "✓ Sauvegarde créée : backup_$date"
```

</details>

### Développement

<details>
<summary><strong>Q: Comment activer le mode debug complet ?</strong></summary>

**R:** Dans `backend/.env` ajoutez :
```env
APP_ENV=development
LOG_LEVEL=DEBUG
```

</details>

<details>
<summary><strong>Q: Où sont les logs d'erreur ?</strong></summary>

**R:** 
- Backend : affichés dans la console où uvicorn tourne
- Frontend : Console du navigateur (F12)
- Base de données : table `audit_logs`

</details>

---

## 🤝 Contribution

Les contributions sont les bienvenues ! Veuillez :

1. **Fork** le projet
2. **Créer une branche** feature (`git checkout -b feature/AmazingFeature`)
3. **Commit** vos changements (`git commit -m 'Add: amazing feature'`)
4. **Push** vers la branche (`git push origin feature/AmazingFeature`)
5. **Ouvrir une Pull Request**

### Guidelines de Contribution

- Respectez la structure du projet existante
- Ajoutez des tests pour les nouvelles fonctionnalités
- Documentez le code avec des docstrings
- Mettez à jour le README si nécessaire
- Utilisez des commits descriptifs (feat:, fix:, docs:, etc.)

---

## 📝 Changelog

### Version 2.0.0 (Décembre 2026)

**🎉 Nouveautés** :
- ✅ Interface d'import/export complètement redessinée
- ✅ Modèles CSV enrichis avec exemples multiples
- ✅ Toutes les phases de campagne accessibles
- ✅ Support multilingue complet (FR/EN/AR) pour le matching
- ✅ Moteur de discovery académique intelligent
- ✅ Base de données pré-configurée incluse dans le repo
- ✅ Documentation README complète et professionnelle

**🔧 Améliorations** :
- Meilleure gestion des erreurs d'authentification
- Performance optimisée du pré-chauffage des embeddings
- Interface utilisateur plus intuitive et moderne
- Système d'import avec prévisualisation détaillée
- Statistiques visuelles colorées (valides/doublons/erreurs)

**🐛 Corrections** :
- Fix mot de passe admin
- Fix encodage UTF-8 des fichiers CSV
- Fix affichage des caractères spéciaux

### Version 1.0.0 (Novembre 2026)

- Release initiale
- Fonctionnalités de base du système PFE

---

## 📄 Licence

Ce projet est destiné à un **usage académique et pédagogique**.

Développé dans le cadre de projets universitaires pour améliorer la gestion des PFE dans les établissements d'enseignement supérieur.

---

## 👥 Auteurs & Remerciements

**Développement** : Équipe PFE CONNECT

**Technologies utilisées** :
- FastAPI & SQLAlchemy (Backend)
- React & TypeScript (Frontend)
- FastEmbed & Sentence-Transformers (IA)
- Google OR-Tools (Optimisation)

**Remerciements** :
- Communauté open-source
- Département d'Informatique
- Contributeurs et testeurs

---

## 📧 Contact & Support

- **Issues GitHub** : Pour les bugs et demandes de fonctionnalités
- **Discussions** : Pour les questions générales
- **Email** : [À configurer selon votre établissement]

---

<div align="center">

**Développé avec ❤️ pour faciliter la gestion des PFE universitaires**

---

[![Made with Python](https://img.shields.io/badge/Made%20with-Python-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Made with React](https://img.shields.io/badge/Made%20with-React-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Made with TypeScript](https://img.shields.io/badge/Made%20with-TypeScript-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

[⬆ Retour en haut](#-pfe-connect)

</div>

<div align="center">

**Développé avec ❤️ pour faciliter la gestion des PFE universitaires**

[⬆ Retour en haut](#-pfe-connect)

</div>
