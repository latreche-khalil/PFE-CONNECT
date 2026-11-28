# PFE CONNECT — Assistant Intelligent & Souverain pour la Gestion des PFE

> **Hackathon IA — *« IA légère pour l'université algérienne »*** · **Équipe : OUTLIERS** (Université 20 Août 1955 – Skikda)  
> **Licence :** [MIT](LICENSE) · **Données :** 100 % synthétiques et pseudonymisées (`@univ-pfe.dz`) · **Documentation détaillée :** [DOCUMENTATION_TECHNIQUE.md](DOCUMENTATION_TECHNIQUE.md)

## 1. Le Problème & Notre Solution (En clair)
Dans les départements universitaires (**Licence 3** & **Master 2**), la gestion des Projets de Fin d'Études (constitution des groupes, choix du sujet, recherche d'un encadrant disponible, suivi, composition des jurys sans conflit et saisie des notes) repose encore sur des fichiers Excel dispersés et des plannings manuels.

**PFE CONNECT** réunit **étudiants, enseignants et chef de département** sur une application web locale et hors-ligne qui :
1. **Recommande et explique** les meilleurs sujets, coéquipiers et encadrants disponibles grâce à une **IA légère bilingue (FR/EN)** ;
2. **Planifie automatiquement les jurys, salles et créneaux** sans aucun conflit via **Google OR-Tools**, avec vérification par un **validateur indépendant** et suivi des notes sécurisé par **audit infalsifiable (SHA-256)** ;
3. **S'intègre sans refonte** aux habitudes du département via l'import/export **Excel (`.xlsx`), CSV et PDF**.

## 2. Légèreté, Matériel Utilisé & Résultats Mesurés
Toutes les mesures ont été réalisées hors-ligne sur un PC portable standard sans carte graphique dédiée :

| Critère mesuré | Valeur réelle vérifiée |
|---|---|
| **Processeur (CPU)** | `11th Gen Intel(R) Core(TM) i5-1145G7 @ 2.60GHz` |
| **Mémoire (RAM)** | PC : `7,73 Go` total (`~176 Mo` utilisés par le moteur IA + optimisation) |
| **GPU** | **No GPU required** (100 % CPU, hors-ligne, zéro API cloud payante) |
| **Taille du modèle IA** | **`137,9 Ko`** (modèle TF-IDF + matrice `70 × 2 864`) + `78,5 Ko` de lexique bilingue |
| **Temps de réponse** | Matching IA (70 enseignants) : **`~193 ms`** · Planification OR-Tools (15 soutenances) : **`15,59 s`** solveur (`20,56 s` complet) |
| **Précision IA mesurée** | **`NDCG@3 = 0,906`** · **`100 %` de pertinence dans le Top 3** (14 cas tests × 70 enseignants ; fallback texte libre `0,837` vs `0,156`) |
| **Planification OR-Tools** | **`15 / 15`** soutenances planifiées · **`0`** conflit horaire/salle · **`8 / 8`** contraintes strictes respectées (`FEASIBLE`, écart charge max `2`) |

**Limites assumées :** jeu de données 100 % synthétique (`100` étudiants, `70` enseignants, `180` sujets) ; benchmark évalué sur 14 cas internes avant un déploiement pilote réel en département ; encodeur neuronal `MiniLM` laissé en option désactivée par défaut pour préserver la frugalité.

## 3. Intégration Sans Refonte (Fichiers Excel, CSV & PDF)
* **Import avec prévisualisation (`VALID / DUPLICATE / ERROR`) :** importation directe des listes d'étudiants, enseignants, sujets et salles depuis **Excel (`.xlsx`)** ou **CSV** (modèles téléchargeables et exemples fournis dans [`samples/`](samples)).
* **Export officiel des résultats :** téléchargement en un clic du **PV des notes (`grades.xlsx`)**, du **planning des soutenances (`schedule.xlsx`)** et de l'état global **L3 & M2 (`all-projects-complete.xlsx`)**, ainsi que le dépôt de mémoires et grilles **PDF / DOCX**.

## 4. Bibliothèques & Modèles Open Source Utilisés
* **Backend & IA / Optimisation :** Python 3.12, **FastAPI**, **SQLAlchemy**, **Pydantic**, **Scikit-Learn** (TF-IDF bilingue local, sans modèle génératif externe), **Google OR-Tools** (solveur CP-SAT), **OpenPyXL** (Excel). *Extension optionnelle non activée par défaut : `sentence-transformers` (MiniLM).*
* **Frontend :** **React 18**, **TypeScript**, **Vite**, **Tailwind CSS**, **Recharts**, **Lucide Icons**.

## 5. Lancement Rapide & Démonstration en Direct

```powershell
# Option 1 clic (Windows hors-ligne) : lance Backend (:8001), Frontend (:5174) et le navigateur
.\start.ps1
```
* **Interface web :** `http://localhost:5174` · **Présentation Jury intégrée :** `http://localhost:5174/presentation` · **PowerPoint :** [PFE_CONNECT_Presentation_Jury_Final.pptx](PFE_CONNECT_Presentation_Jury_Final.pptx)
* **Vidéos (Démo & Présentation) :** [Démo fonctionnelle en direct (`.mp4`)](video_2026-11-28_22-43-39.mp4) · *(Vidéo de présentation du projet 2 min à ajouter)*
* **Tests automatisés vérifiés :** Backend `cd backend && pytest -q` (**15/15 validés**) · Frontend `cd frontend && npm test -- --run` (**2/2 validés**).

| Rôle de test | E-mail de démonstration | Mot de passe | Annuaire complet |
|---|---|---|---|
| **Chef de département (Admin)** | `admin@univ-pfe.dz` | `Admin123!` | [COMPTES_DEMO.md](COMPTES_DEMO.md) |
| **Enseignant (Encadrant & Jury)** | `amina.mansouri@univ-pfe.dz` | `Prof123!` | 70 profils fictifs |
| **Étudiant (L3 / M2)** | `sami.benyahia@univ-pfe.dz` / `oussama.kaddour@univ-pfe.dz` | `Student123!` | 100 profils fictifs |

> **Vision à long terme :** plateforme extensible à toutes les facultés pour former des **équipes PFE interdisciplinaires** (*Mathématiques × Informatique* en cryptographie, *Biologie × IA* en diagnostic cellulaire, *Langues × IA* en EdTech).
