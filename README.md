<div align="center">

# 🎓 PFE CONNECT
### *Plateforme Intelligente, Frugale & Souveraine de Gestion du Cycle de Vie des PFE*

**Hackathon IA — *« IA légère pour l'université algérienne »*** · **Équipe : `OUTLIERS`** *(Université 20 Août 1955 – Skikda)*

[![IA Frugale](https://img.shields.io/badge/IA_Frugale-100%25_Hors--Ligne-0EA5E9?style=for-the-badge&logo=python&logoColor=white)](DOCUMENTATION_TECHNIQUE.md)
[![No GPU](https://img.shields.io/badge/GPU-No_GPU_Required-10B981?style=for-the-badge)](DOCUMENTATION_TECHNIQUE.md)
[![Taille Modèle](https://img.shields.io/badge/Modèle_IA-137.9_Ko-6366F1?style=for-the-badge)](DOCUMENTATION_TECHNIQUE.md)
[![NDCG](https://img.shields.io/badge/NDCG%403-0.906_(Hit_100%25)-2563EB?style=for-the-badge)](DOCUMENTATION_TECHNIQUE.md)
[![OR-Tools](https://img.shields.io/badge/OR--Tools_CP--SAT-15%2F15_(0_Conflit)-059669?style=for-the-badge)](DOCUMENTATION_TECHNIQUE.md)
[![Audit](https://img.shields.io/badge/Audit-SHA--256_Immuable-7C3AED?style=for-the-badge)](DOCUMENTATION_TECHNIQUE.md)
[![Tests](https://img.shields.io/badge/Tests-15%2F15_Pytest_%2B_2%2F2_Vitest-0284C7?style=for-the-badge)](DOCUMENTATION_TECHNIQUE.md)
[![License: MIT](https://img.shields.io/badge/Licence-MIT-334155?style=for-the-badge)](LICENSE)

[**🎬 Voir la Démo Vidéo (`.mp4`)**](https://github.com/latreche-khalil/PFE-CONNECT/raw/main/video_2026-11-28_22-43-39.mp4) · [**📊 Support Jury (`.pptx`)**](PFE_CONNECT_Presentation_Jury_Final.pptx) · [**📘 Guide Technique Complet**](DOCUMENTATION_TECHNIQUE.md) · [**🔑 Comptes Démo**](COMPTES_DEMO.md)

</div>

---

> [!NOTE]
> ### 🎯 Le Problème & Notre Réponse (En clair)
> Dans les départements universitaires (**Licence 3** & **Master 2**), la gestion des PFE (groupes, sujets, encadrants disponibles, suivi et jurys) repose encore sur des fichiers Excel dispersés et des plannings manuels sources de conflits.
>
> **PFE CONNECT** réunit **étudiants, enseignants et administration** sur une plateforme **100 % hors-ligne** qui :
> 1. **Recommande et explique** sujets, coéquipiers et encadrants disponibles via une **IA légère bilingue (FR/EN)** ;
> 2. **Planifie automatiquement jurys, salles et créneaux** sans conflit avec **Google OR-Tools**, vérifié par un **validateur indépendant** et sécurisé par un **journal d'audit SHA-256** ;
> 3. **S'intègre sans refonte** directement aux fichiers **Excel (`.xlsx`), CSV et PDF** déjà utilisés par le département.

---

### ⚡ Légèreté, Matériel Utilisé & Résultats Mesurés

> [!TIP]
> **Mesuré sur PC portable ordinaire sans carte graphique** · Données **100 % synthétiques** (`100` étudiants, `70` enseignants, `180` sujets — `@univ-pfe.dz`).

| Critère | Mesure réelle vérifiée | Impact / Preuve |
| :--- | :--- | :--- |
| 🖥️ **Processeur (CPU)** | `11th Gen Intel(R) Core(TM) i5-1145G7 @ 2.60GHz` | PC bureautique universitaire standard |
| 🧠 **Mémoire (RAM)** | Machine : `7,73 Go` · Moteur IA + OR : **`~176 Mo`** | Évite ~2 Go de dépendances PyTorch |
| 🎮 **GPU** | ![No GPU](https://img.shields.io/badge/No_GPU_Required-100%25_CPU-10B981?style=flat-square) | Zéro API payante · 100 % autonome |
| 📦 **Taille du modèle IA** | **`137,9 Ko`** *(TF-IDF + matrice `70×2864`)* + `78,5 Ko` lexique | Ultra-léger, zéro hallucination |
| ⏱️ **Temps de réponse** | Matching IA : **`~193 ms`** · OR-Tools (15 PFE) : **`15,59 s`** solveur | `20,56 s` bout-en-bout avec validateur |
| 🎯 **Précision IA** | **`NDCG@3 = 0,906`** · **`HitRate@3 = 100 %`** *(14 cas × 70 profs)* | Texte libre seul : `0,837` *(vs `0,156` structuré)* |
| 📅 **Optimisation Jurys** | **`15 / 15`** soutenances · **`0`** conflit · **`8 / 8`** contraintes OK | Statut `FEASIBLE` · Écart de charge max : `2` |

---

### 🔄 Intégration Sans Refonte & Limites Assumées

> [!IMPORTANT]
> * **Import Excel/CSV avec aperçu (`VALID / DUPLICATE / ERROR`) :** importation directe d'étudiants, enseignants, sujets et salles ([modèles & exemples `samples/`](samples)).
> * **Export officiel des résultats :** téléchargement en un clic du **PV des notes (`grades.xlsx`)**, du **planning (`schedule.xlsx`)** et de l'état **L3 & M2 (`all-projects-complete.xlsx`)**, plus gestion de documents **PDF / DOCX**.
> * **Limites assumées :** données synthétiques avant pilote réel en département ; benchmark interne sur 14 requêtes ; encodeur neuronal `MiniLM` gardé en option future (`ENABLE_SENTENCE_TRANSFORMERS`).

---

### 🧩 Bibliothèques & Modèles Open Source Cités

| Couche | Technologies & Modèles Open Source |
| :--- | :--- |
| **Backend, IA & Optimisation** | `Python 3.12` · `FastAPI` · `SQLAlchemy` · `Pydantic` · **`Scikit-Learn`** *(TF-IDF FR/EN local)* · **`Google OR-Tools`** *(CP-SAT)* · `OpenPyXL` |
| **Frontend Interface** | `React 18` · `TypeScript` · `Vite` · `Tailwind CSS` · `Recharts` · `Lucide Icons` |

---

### 🚀 Lancement Rapide, Vidéos & Comptes de Démonstration

```powershell
# Lancement 1 clic (Windows hors-ligne) : Backend (:8001) + Frontend (:5174)
.\start.ps1
```

| Accès & Livrables | Lien / Identifiants |
| :--- | :--- |
| 🌐 **Application & Slides Live** | `http://localhost:5174` · Slides Jury : `http://localhost:5174/presentation` |
| 🎬 **Vidéos** | [Démo fonctionnelle en direct (`.mp4`)](https://github.com/latreche-khalil/PFE-CONNECT/raw/main/video_2026-11-28_22-43-39.mp4) · *(Vidéo de présentation 2 min à ajouter)* |
| 🧪 **Tests Automatisés** | `cd backend && pytest -q` (**15/15 ✓**) · `cd frontend && npm test -- --run` (**2/2 ✓**) |
| 🛡️ **Admin / Chef Dépt.** | `admin@univ-pfe.dz` / `Admin123!` |
| 👨‍🏫 **Enseignant (70 profils)** | `amina.mansouri@univ-pfe.dz` / `Prof123!` *(voir [COMPTES_DEMO.md](COMPTES_DEMO.md))* |
| 🎓 **Étudiant L3 / M2 (100 profils)** | `sami.benyahia@univ-pfe.dz` / `Student123!` *(ou `oussama.kaddour@univ-pfe.dz`)* |

> [!NOTE]
> **🚀 Vision à long terme :** plateforme extensible à toutes les facultés pour former des **équipes PFE interdisciplinaires** (*Mathématiques × Informatique* en cryptographie, *Biologie × IA* en diagnostic cellulaire, *Langues × IA* en EdTech).
