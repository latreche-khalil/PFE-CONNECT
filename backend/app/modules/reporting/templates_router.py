"""Downloadable CSV & Excel (.xlsx) import template routes."""
from __future__ import annotations

import csv
import io

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse

from app.core.security import require_roles
from app.domain.enums import UserRole
from app.models.entities import User

router = APIRouter()


@router.get("/templates/{kind}.csv")
def download_import_template_csv(
    kind: str,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Generate CSV import template with comprehensive examples and instructions."""
    output = io.StringIO()
    output.write("\ufeff")  # UTF-8 BOM for Excel compatibility
    writer = csv.writer(output, delimiter=";")
    
    if kind == "topics":
        # Header with field descriptions
        writer.writerow(["# MODÈLE D'IMPORT - SUJETS DE PFE"])
        writer.writerow(["# Consignes : Supprimer les lignes de commentaires (commençant par #) avant l'import"])
        writer.writerow(["# Séparateur : point-virgule (;) | Encodage : UTF-8"])
        writer.writerow([])
        writer.writerow(
            [
                "title",
                "description",
                "domain",
                "professor_email",
                "required_skills",
                "required_technologies",
                "preferred_student_profile",
                "available_capacity",
            ]
        )
        writer.writerow(["# Exemples d'import :"])
        writer.writerow(
            [
                "Système de recommandation intelligent pour e-commerce",
                "Développement d'un moteur de recommandation basé sur le filtrage collaboratif et l'analyse des comportements utilisateurs. Intégration d'algorithmes de Machine Learning pour personnaliser les suggestions.",
                "Intelligence Artificielle",
                "amina.mansouri@univ-pfe.dz",
                "Python, Machine Learning, Pandas, NumPy",
                "Scikit-learn, TensorFlow, Flask, MongoDB",
                "Master 2 — Intelligence Artificielle (IA)",
                "2",
            ]
        )
        writer.writerow(
            [
                "Application mobile de gestion de santé personnelle",
                "Conception et développement d'une application mobile cross-platform permettant le suivi des données de santé (activité physique, nutrition, sommeil). Intégration avec objets connectés.",
                "Génie Logiciel",
                "samira.ouali@univ-pfe.dz",
                "React Native, JavaScript, API REST, UX/UI Design",
                "React Native, Node.js, Express, PostgreSQL",
                "Master 2 — Génie Logiciel (GL)",
                "1",
            ]
        )
        writer.writerow(
            [
                "Plateforme IoT pour agriculture intelligente",
                "Système de surveillance et d'automatisation agricole basé sur l'IoT. Collecte de données environnementales (température, humidité, qualité du sol) et contrôle intelligent de l'irrigation.",
                "Systèmes Embarqués",
                "nabil.khelifi@univ-pfe.dz",
                "IoT, Arduino/Raspberry Pi, Réseaux de capteurs, Python",
                "MQTT, Arduino, Raspberry Pi, InfluxDB, Grafana",
                "Licence 3 — Systèmes d'Information (SI)",
                "3",
            ]
        )
        fname = "modele_import_sujets_pfe.csv"
        
    elif kind == "students":
        writer.writerow(["# MODÈLE D'IMPORT - ÉTUDIANTS"])
        writer.writerow(["# Consignes : Un étudiant par ligne | Mot de passe par défaut : Student123!"])
        writer.writerow(["# Les compétences techniques doivent être séparées par des virgules"])
        writer.writerow([])
        writer.writerow(
            [
                "full_name",
                "email",
                "student_number",
                "academic_year",
                "specialization",
                "technical_skills",
            ]
        )
        writer.writerow(["# Exemples d'import :"])
        writer.writerow(
            [
                "Ahmed Benali",
                "ahmed.benali@univ-pfe.dz",
                "2026INFO001",
                "Master 2 - 2026/2027",
                "Master 2 — Intelligence Artificielle (IA)",
                "Python, Machine Learning, Deep Learning, TensorFlow, PyTorch",
            ]
        )
        writer.writerow(
            [
                "Fatima Zohra Mansouri",
                "fatima.mansouri@univ-pfe.dz",
                "2026INFO002",
                "Master 2 - 2026/2027",
                "Master 2 — Génie Logiciel (GL)",
                "Java, Spring Boot, React, PostgreSQL, Docker, Kubernetes",
            ]
        )
        writer.writerow(
            [
                "Karim Hamidi",
                "karim.hamidi@univ-pfe.dz",
                "2026INFO101",
                "Licence 3 - 2026/2027",
                "Licence 3 — Systèmes d'Information (SI)",
                "JavaScript, Node.js, Express, MongoDB, HTML/CSS",
            ]
        )
        writer.writerow(
            [
                "Amina Khelifi",
                "amina.khelifi@univ-pfe.dz",
                "2026INFO102",
                "Licence 3 - 2026/2027",
                "Licence 3 — ISIL",
                "Python, Django, Flask, SQL, Git",
            ]
        )
        fname = "modele_import_etudiants_pfe.csv"
        
    elif kind == "professors":
        writer.writerow(["# MODÈLE D'IMPORT - ENSEIGNANTS"])
        writer.writerow(["# Consignes : Un enseignant par ligne | Mot de passe par défaut : Prof123!"])
        writer.writerow(["# Les domaines et compétences doivent être séparés par des virgules"])
        writer.writerow([])
        writer.writerow(
            [
                "full_name",
                "email",
                "academic_grade",
                "academic_specialization",
                "domains",
                "technical_skills",
                "maximum_supervision_capacity",
                "maximum_jury_capacity",
            ]
        )
        writer.writerow(["# Exemples d'import :"])
        writer.writerow(
            [
                "Dr. Mohamed Belkacem",
                "mohamed.belkacem@univ-pfe.dz",
                "Maître de Conférences A",
                "Intelligence Artificielle & Machine Learning",
                "Intelligence Artificielle, Data Science, Vision par Ordinateur",
                "Python, TensorFlow, PyTorch, Scikit-learn, OpenCV, Pandas",
                "5",
                "6",
            ]
        )
        writer.writerow(
            [
                "Pr. Sarah Djebbar",
                "sarah.djebbar@univ-pfe.dz",
                "Professeur",
                "Génie Logiciel & Architectures Distribuées",
                "Génie Logiciel, Systèmes Distribués, Cloud Computing",
                "Java, Spring, Microservices, Docker, Kubernetes, AWS",
                "6",
                "8",
            ]
        )
        writer.writerow(
            [
                "Dr. Yacine Messaoudi",
                "yacine.messaoudi@univ-pfe.dz",
                "Maître de Conférences B",
                "Réseaux & Cybersécurité",
                "Réseaux Informatiques, Cybersécurité, Cryptographie",
                "Python, C, Wireshark, Metasploit, Nmap, Linux",
                "4",
                "5",
            ]
        )
        fname = "modele_import_enseignants_pfe.csv"
        
    elif kind == "rooms":
        writer.writerow(["# MODÈLE D'IMPORT - SALLES DE SOUTENANCE"])
        writer.writerow(["# Consignes : Une salle par ligne | La capacité doit être un nombre entier"])
        writer.writerow([])
        writer.writerow(["name", "capacity", "location"])
        writer.writerow(["# Exemples d'import :"])
        writer.writerow(["Amphithéâtre A", "120", "Bloc Central - Rez-de-chaussée"])
        writer.writerow(["Salle C5", "35", "Bloc Informatique - 1er étage"])
        writer.writerow(["Salle D12", "30", "Bloc Informatique - 2ème étage"])
        writer.writerow(["Salle Conseil", "25", "Administration - 1er étage"])
        writer.writerow(["Laboratoire Réseaux", "20", "Bloc Informatique - Sous-sol"])
        fname = "modele_import_salles_pfe.csv"
        
    elif kind == "groups_topics":
        writer.writerow(["# MODÈLE D'IMPORT - GROUPES, PROJETS & ENCADRANTS"])
        writer.writerow(["# Consignes : Un projet par ligne | Les noms des étudiants doivent être séparés par des virgules"])
        writer.writerow(["# Le superviseur doit être le nom complet de l'enseignant (correspondance automatique)"])
        writer.writerow([])
        writer.writerow(
            [
                "project_code",
                "project_title",
                "project_description",
                "supervisor",
                "students",
                "domain",
                "level",
            ]
        )
        writer.writerow(["# Exemples d'import :"])
        writer.writerow(
            [
                "PFE-2027-IA-001",
                "Système de détection précoce des maladies cardiaques par Deep Learning",
                "Application d'algorithmes de Deep Learning (CNN, LSTM) pour l'analyse de données médicales multi-sources (ECG, imagerie, données cliniques) afin de prédire les risques cardiovasculaires. Développement d'une interface web pour les professionnels de santé.",
                "Dr. Amina Mansouri",
                "Yasmine Amrani, Sofiane Boukhari",
                "Intelligence Artificielle",
                "Master 2",
            ]
        )
        writer.writerow(
            [
                "PFE-2027-GL-001",
                "Plateforme collaborative de gestion de projets agiles",
                "Conception et développement d'une plateforme web complète de gestion de projets avec méthodologie Scrum/Kanban. Fonctionnalités : backlog, sprints, burndown charts, collaboration temps réel, intégration Git. Architecture microservices.",
                "Dr. Samira Ouali",
                "Rania Hamdi, Mehdi Khelifi, Amina Zouaoui",
                "Génie Logiciel",
                "Master 2",
            ]
        )
        writer.writerow(
            [
                "PFE-2027-SI-001",
                "Application mobile de gestion de bibliothèque universitaire",
                "Application mobile hybride permettant la recherche de livres, réservations, prolongations, notifications et gestion du compte lecteur. Intégration avec le système de gestion existant via API REST.",
                "Dr. Nabil Khelifi",
                "Omar Benali",
                "Systèmes d'Information",
                "Licence 3",
            ]
        )
        writer.writerow(
            [
                "PFE-2027-CS-001",
                "Système de détection d'intrusions réseau basé sur l'IA",
                "Développement d'un IDS (Intrusion Detection System) utilisant le Machine Learning pour identifier les anomalies et attaques réseau en temps réel. Analyse de trafic, détection de patterns malveillants, alertes automatisées.",
                "Dr. Yacine Messaoudi",
                "Karim Ferhat, Sara Belaid",
                "Cybersécurité",
                "Master 2",
            ]
        )
        fname = "modele_import_groupes_projets_pfe.csv"
        
    else:
        raise HTTPException(
            status_code=404,
            detail="Modèle introuvable (utilisez 'topics', 'students', 'professors', 'rooms' ou 'groups_topics').",
        )
    
    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


@router.get("/templates/{kind}.xlsx")
def download_import_template_xlsx(
    kind: str,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> StreamingResponse:
    """Download a clean styled Excel (.xlsx) import template for students, professors, topics, or rooms."""
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.utils import get_column_letter

    specs = {
        "students": (
            "modele_import_etudiants.xlsx",
            ["full_name", "email", "student_number", "academic_year", "specialization", "technical_skills"],
            [
                [
                    "Amine Bouzidi",
                    "amine.bouzidi.new@univ-pfe.dz",
                    "2026INFO901",
                    "Master 2 - 2026/2027",
                    "Master 2 — Intelligence Artificielle (IA)",
                    "Python, PyTorch, SQL",
                ],
                [
                    "Ines Benali",
                    "ines.benali.new@univ-pfe.dz",
                    "2026INFO902",
                    "Licence 3 - 2026/2027",
                    "Licence 3 — ISIL (Ingénierie des SI et du Logiciel)",
                    "React, FastAPI, PostgreSQL",
                ],
            ],
            [24, 30, 16, 22, 42, 30],
        ),
        "professors": (
            "modele_import_enseignants.xlsx",
            [
                "full_name",
                "email",
                "academic_grade",
                "academic_specialization",
                "domains",
                "technical_skills",
                "maximum_supervision_capacity",
                "maximum_jury_capacity",
            ],
            [
                [
                    "Dr. Riadh Mansour",
                    "riadh.mansour@univ-pfe.dz",
                    "Maître de Conférences A",
                    "Systèmes Distribués & Cloud",
                    "Systèmes Distribués, Cloud Computing",
                    "Docker, Kubernetes, Go",
                    4,
                    5,
                ]
            ],
            [24, 28, 24, 32, 30, 28, 16, 16],
        ),
        "topics": (
            "modele_import_sujets.xlsx",
            [
                "title",
                "description",
                "domain",
                "professor_email",
                "required_skills",
                "required_technologies",
                "preferred_student_profile",
                "available_capacity",
            ],
            [
                [
                    "Plateforme d'analyse de documents académiques",
                    "Extraction de mots-clés et recherche sémantique hors-ligne pour les mémoires universitaires.",
                    "Intelligence Artificielle",
                    "amina.mansouri@univ-pfe.dz",
                    "NLP, Machine Learning",
                    "Python, FastAPI, React",
                    "Destiné à : master2_ia",
                    1,
                ]
            ],
            [36, 48, 24, 28, 26, 26, 24, 14],
        ),
        "rooms": (
            "modele_import_salles.xlsx",
            ["name", "capacity", "location"],
            [
                ["Salle C5", 35, "Bloc Informatique"],
                ["Salle de Conférences B2", 60, "Bloc Pédagogique"],
            ],
            [26, 14, 28],
        ),
        "groups_topics": (
            "modele_import_groupes_projets.xlsx",
            [
                "project_code",
                "project_title",
                "project_description",
                "supervisor",
                "students",
                "domain",
                "level",
            ],
            [
                [
                    "PFE-2027-IA-001",
                    "Système de détection précoce des maladies cardiaques par Deep Learning",
                    "Application d'algorithmes de Deep Learning (CNN, LSTM) pour l'analyse de données médicales multi-sources (ECG, imagerie, données cliniques) afin de prédire les risques cardiovasculaires. Développement d'une interface web interactive pour les professionnels de santé.",
                    "Dr. Amina Mansouri",
                    "Yasmine Amrani, Sofiane Boukhari",
                    "Intelligence Artificielle",
                    "Master 2",
                ],
                [
                    "PFE-2027-GL-001",
                    "Plateforme collaborative de gestion de projets agiles",
                    "Conception et développement d'une plateforme web complète de gestion de projets avec méthodologie Scrum/Kanban. Fonctionnalités : backlog, sprints, burndown charts, collaboration temps réel, intégration Git. Architecture microservices avec React et FastAPI.",
                    "Dr. Samira Ouali",
                    "Rania Hamdi, Mehdi Khelifi, Amina Zouaoui",
                    "Génie Logiciel",
                    "Master 2",
                ],
                [
                    "PFE-2027-SI-001",
                    "Application mobile de gestion de bibliothèque universitaire",
                    "Application mobile hybride (React Native) permettant la recherche de livres, réservations, prolongations, notifications push et gestion du compte lecteur. Intégration avec le système de gestion existant via API REST sécurisée.",
                    "Dr. Nabil Khelifi",
                    "Omar Benali",
                    "Systèmes d'Information",
                    "Licence 3",
                ],
                [
                    "PFE-2027-CS-001",
                    "Système de détection d'intrusions réseau basé sur l'Intelligence Artificielle",
                    "Développement d'un IDS (Intrusion Detection System) utilisant le Machine Learning pour identifier les anomalies et attaques réseau en temps réel. Analyse de trafic, détection de patterns malveillants, alertes automatisées et tableau de bord de monitoring.",
                    "Dr. Yacine Messaoudi",
                    "Karim Ferhat, Sara Belaid",
                    "Cybersécurité",
                    "Master 2",
                ],
            ],
            [18, 45, 70, 26, 38, 28, 14],
        ),
    }
    if kind not in specs:
        raise HTTPException(
            status_code=404,
            detail="Modèle introuvable (utilisez 'students', 'professors', 'topics', 'rooms' ou 'groups_topics').",
        )

    fname, headers, sample_rows, widths = specs[kind]
    
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill, Border, Side
    from openpyxl.utils import get_column_letter
    
    wb = Workbook()
    ws = wb.active
    
    # Determine title based on kind
    titles = {
        "students": "MODÈLE D'IMPORT - ÉTUDIANTS (L3 / M2)",
        "professors": "MODÈLE D'IMPORT - ENSEIGNANTS",
        "topics": "MODÈLE D'IMPORT - SUJETS PFE",
        "rooms": "MODÈLE D'IMPORT - SALLES DE SOUTENANCE",
        "groups_topics": "MODÈLE D'IMPORT - GROUPES, PROJETS & ENCADRANTS",
    }
    
    subtitles = {
        "students": "Format : Un étudiant par ligne  |  Mot de passe par défaut : Student123!  |  Encodage : UTF-8",
        "professors": "Format : Un enseignant par ligne  |  Mot de passe par défaut : Prof123!  |  Capacités configurables",
        "topics": "Format : Un sujet PFE par ligne  |  Domaines académiques requis  |  Compétences techniques séparées par virgules",
        "rooms": "Format : Une salle par ligne  |  Capacité en nombre d'étudiants  |  Localisation précise requise",
        "groups_topics": f"Format : Un projet par ligne  |  Étudiants séparés par virgules (1-4 max)  |  {len(sample_rows)} exemples fournis",
    }
    
    ws.title = "Import PFE"
    
    n_cols = len(headers)
    last_col = get_column_letter(n_cols)
    
    # Color scheme (matching the official export reports)
    navy_fill = PatternFill("solid", fgColor="2C4B7C")
    sub_fill = PatternFill("solid", fgColor="EFF6FF")
    head_fill = PatternFill("solid", fgColor="374A67")
    zebra_fill = PatternFill("solid", fgColor="F8FAFC")
    white_fill = PatternFill("solid", fgColor="FFFFFF")
    
    thin_side = Side(style="thin", color="CBD5E1")
    border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)
    
    # Row 1: Title banner (merged across all columns)
    ws.merge_cells(f"A1:{last_col}1")
    c1 = ws["A1"]
    c1.value = titles.get(kind, "MODÈLE D'IMPORT")
    c1.font = Font(name="Calibri", size=14, bold=True, color="FFFFFF")
    c1.fill = navy_fill
    c1.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[1].height = 32
    
    # Row 2: Subtitle/Instructions (merged across all columns)
    ws.merge_cells(f"A2:{last_col}2")
    c2 = ws["A2"]
    c2.value = subtitles.get(kind, "Modèle d'import pour PFE CONNECT")
    c2.font = Font(name="Calibri", size=10, italic=True, color="1E3A5F")
    c2.fill = sub_fill
    c2.alignment = Alignment(horizontal="center", vertical="center")
    ws.row_dimensions[2].height = 24
    
    # Row 3: Column headers
    ws.row_dimensions[3].height = 28
    for idx, h in enumerate(headers, 1):
        cell = ws.cell(row=3, column=idx, value=h)
        cell.font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
        cell.fill = head_fill
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = border
        ws.column_dimensions[get_column_letter(idx)].width = widths[idx - 1]
    
    # Data rows with zebra striping (starting from row 4)
    for r_idx, row_vals in enumerate(sample_rows, 4):
        # Alternate row colors
        row_fill = zebra_fill if r_idx % 2 == 0 else white_fill
        
        for c_idx, v in enumerate(row_vals, 1):
            cell = ws.cell(row=r_idx, column=c_idx, value=v)
            cell.font = Font(name="Calibri", size=10, color="1F2937")
            cell.alignment = Alignment(horizontal="left", vertical="top", wrap_text=True)
            cell.fill = row_fill
            cell.border = border
        
        # Adjust row height for groups_topics
        if kind == "groups_topics":
            ws.row_dimensions[r_idx].height = 65
        elif kind in ("topics", "professors"):
            ws.row_dimensions[r_idx].height = 35
        else:
            ws.row_dimensions[r_idx].height = 25
    
    # Freeze panes at row 4 (after title, subtitle, and headers)
    ws.freeze_panes = "A4"
    
    # Add auto-filter to headers
    last_data_row = 3 + len(sample_rows)
    ws.auto_filter.ref = f"A3:{last_col}{last_data_row}"

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )

