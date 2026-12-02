"""Reference declarative datasets for Faculté des Sciences (5 departments).

All items here are pure data structures seeded into database tables:
- University: Université PFE CONNECT (UNIV-PFE)
- Faculty: Faculté des Sciences (FS)
- Departments:
  1. Département d'Informatique (INFO) — Primary focus, full existing CS records preserved
  2. Département de Mathématiques (MATH)
  3. Département des Sciences de la Matière (SM)
  4. Département des Sciences Biologiques (BIO)
  5. Département des Sciences Agronomiques (AGRO)

Shared skills and project categories use `department_id = None` to avoid duplication.
"""
from __future__ import annotations

DEFAULT_UNIVERSITY = {
    "name": "Université PFE CONNECT",
    "code": "UNIV-PFE",
    "country_system": "LMD",
}

DEFAULT_FACULTY = {
    "name": "Faculté des Sciences",
    "code": "FS",
}

# Kept as alias for backward compatibility with existing imports
DEFAULT_CS_FACULTY = DEFAULT_FACULTY

DEFAULT_CS_DEPARTMENT = {
    "name": "Département d'Informatique",
    "code": "INFO",
}

CS_LEVELS = [
    {"code": "L3", "label": "Licence 3", "default_evaluators_count": 1, "display_order": 1},
    {"code": "M2", "label": "Master 2", "default_evaluators_count": 2, "display_order": 2},
]

CS_PROGRAMS = [
    {"level_code": "L3", "code": "licence3_si", "name": "Licence 3 — SI", "min_team_size": 1, "max_team_size": 3},
    {"level_code": "L3", "code": "licence3_isil", "name": "Licence 3 — ISIL", "min_team_size": 1, "max_team_size": 3},
    {"level_code": "M2", "code": "master2_ia", "name": "Master 2 — Intelligence Artificielle (IA)", "min_team_size": 1, "max_team_size": 2},
    {"level_code": "M2", "code": "master2_sec", "name": "Master 2 — Sécurité Informatique", "min_team_size": 1, "max_team_size": 2},
    {"level_code": "M2", "code": "master2_rsd", "name": "Master 2 — Réseaux & Systèmes Distribués (RSD)", "min_team_size": 1, "max_team_size": 2},
    {"level_code": "M2", "code": "master2_ds", "name": "Master 2 — Science des Données (Data Science)", "min_team_size": 1, "max_team_size": 2},
    {"level_code": "M2", "code": "master2_gl", "name": "Master 2 — Génie Logiciel (GL)", "min_team_size": 1, "max_team_size": 2},
    {"level_code": "M2", "code": "master2_glaa", "name": "Master 2 — Génie Logiciel et Architectures Avancées (GLAA)", "min_team_size": 1, "max_team_size": 2},
    {"level_code": "M2", "code": "master2_isi", "name": "Master 2 — Ingénierie des Systèmes d'Information (ISI)", "min_team_size": 1, "max_team_size": 2},
    {"level_code": "M2", "code": "master2_si", "name": "Master 2 — Systèmes d’Information (SI)", "min_team_size": 1, "max_team_size": 2},
]

# Shared skills stored ONCE (department_id = None) and reused across INFO, MATH, SM, BIO, AGRO
SHARED_SKILLS = [
    {
        "name": "Python",
        "category": "LANGUAGE",
        "aliases": ["python", "python3"],
        "patterns": [r"\bpython\b"],
        "related_domains": ["Intelligence Artificielle", "Science des Données", "Bioinformatique & Biologie Computationnelle", "Analyse Numérique & EDP"],
    },
    {
        "name": "R",
        "category": "LANGUAGE",
        "aliases": ["langage r", "r studio", "rstudio"],
        "patterns": [r"\blangage r\b", r"\brstudio\b", r"\bpython et r\b", r"\bpython and r\b"],
        "related_domains": ["Science des Données", "Probabilités & Statistique Mathématique", "Bioinformatique & Biologie Computationnelle"],
    },
    {
        "name": "MATLAB",
        "category": "TOOL",
        "aliases": ["matlab", "simulink"],
        "patterns": [r"\bmatlab\b", r"\bsimulink\b"],
        "related_domains": ["Analyse Numérique & EDP", "Physique des Matériaux & Nanotechnologies", "Physique Énergétique & Énergies Renouvelables"],
    },
    {
        "name": "Statistiques",
        "category": "METHODOLOGY",
        "aliases": ["statistics", "biostatistiques", "statistique descriptive", "analyse statistique"],
        "patterns": [r"statistiqu", r"biostatistiqu", r"statistics"],
        "related_domains": ["Probabilités & Statistique Mathématique", "Science des Données", "Biologie Moléculaire & Génétique", "Production & Amélioration Végétale"],
    },
    {
        "name": "Analyse de données",
        "category": "COMPETENCY",
        "aliases": ["data analysis", "data analytics", "traitement de donnees"],
        "patterns": [r"analyse de donnees", r"data analysis", r"traitement de donnees"],
        "related_domains": ["Science des Données", "Probabilités & Statistique Mathématique", "Agriculture Intelligente & Télédétection"],
    },
    {
        "name": "LaTeX",
        "category": "TOOL",
        "aliases": ["latex", "overleaf"],
        "patterns": [r"\blatex\b", r"\boverleaf\b"],
        "related_domains": ["Analyse Numérique & EDP", "Algèbre, Cryptographie & Théorie des Nombres"],
    },
    {
        "name": "Modélisation Mathématique",
        "category": "METHODOLOGY",
        "aliases": ["mathematical modeling", "modelisation numerique", "simulation numerique"],
        "patterns": [r"modelisation mathematique", r"mathematical model", r"simulation numerique"],
        "related_domains": ["Analyse Numérique & EDP", "Physique Énergétique & Énergies Renouvelables", "Optimisation et Recherche Opérationnelle"],
    },
    {
        "name": "SIG & Télédétection",
        "category": "TOOL",
        "aliases": ["sig", "gis", "qgis", "teledetection", "remote sensing"],
        "patterns": [r"\bqgis\b", r"\bsig\b", r"\bgis\b", r"teledetection", r"remote sensing"],
        "related_domains": ["Agriculture Intelligente & Télédétection", "Gestion des Sols, Eau & Agroécologie", "Systèmes Embarqués et IoT"],
    },
    {
        "name": "Méthodologie Expérimentale",
        "category": "METHODOLOGY",
        "aliases": ["experimental design", "plan d'experiences", "protocole experimental"],
        "patterns": [r"plan d'experiences", r"protocole experimental", r"experimental design"],
        "related_domains": ["Biologie Moléculaire & Génétique", "Chimie Analytique & Environnementale", "Production & Amélioration Végétale"],
    },
    {
        "name": "Rédaction Scientifique",
        "category": "COMPETENCY",
        "aliases": ["scientific writing", "synthese bibliographique"],
        "patterns": [r"redaction scientifique", r"scientific writing", r"synthese bibliographique"],
        "related_domains": [],
    },
]

SHARED_PROJECT_CATEGORIES = [
    {"code": "APPLIED_DEV", "name": "Réalisation Applicative & Ingénierie", "description": "Conception et mise en œuvre d'un prototype, logiciel ou système opérationnel."},
    {"code": "RESEARCH_DEV", "name": "Recherche & Modélisation Scientifique", "description": "Étude scientifique, démonstration théorique ou modélisation numérique."},
    {"code": "LAB_FIELD_STUDY", "name": "Protocole Expérimental (Laboratoire / Terrain)", "description": "Expérimentation en laboratoire, caractérisation physico-chimique ou essai agronomique."},
    {"code": "AUDIT_ANALYSIS", "name": "Étude Critique, Audit & Analyse", "description": "Diagnostic approfondi, évaluation environnementale ou étude comparative."},
]

CS_STAGE_TEMPLATES_DEFAULT = [
    {"order_index": 1, "code": "PROPOSAL", "title": "1. Proposal (Proposition)", "description": "Document de cadrage validé avec l'encadrant", "default_offset_days": 20},
    {"order_index": 2, "code": "REQUIREMENTS", "title": "2. Requirements (Analyse des besoins)", "description": "Spécifications fonctionnelles et non fonctionnelles", "default_offset_days": 45},
    {"order_index": 3, "code": "DESIGN", "title": "3. Design (Conception & UML)", "description": "Architecture logicielle, diagrammes UML et modèle de données", "default_offset_days": 75},
    {"order_index": 4, "code": "IMPLEMENTATION", "title": "4. Implementation (Implémentation)", "description": "Développement du code source et versions pilotes", "default_offset_days": 115},
    {"order_index": 5, "code": "TESTING", "title": "5. Testing (Tests & Validation)", "description": "Tests unitaires, validation expérimentale et benchmarks", "default_offset_days": 135},
    {"order_index": 6, "code": "DOCUMENTATION", "title": "6. Documentation (Mémoire PFE)", "description": "Rédaction complète du mémoire et synthèse bibliographique", "default_offset_days": 150},
    {"order_index": 7, "code": "FINAL_REVIEW", "title": "7. Final Review (Validation Soutenance)", "description": "Revue finale et autorisation de soutenance par l'encadrant", "default_offset_days": 160},
]

GENERIC_STAGE_TEMPLATES_DEFAULT = [
    {"order_index": 1, "code": "PROPOSAL", "title": "1. Cadrage & Problématique", "description": "Validation du sujet et des objectifs scientifiques", "default_offset_days": 20},
    {"order_index": 2, "code": "LITERATURE", "title": "2. État de l'art & Bibliographie", "description": "Synthèse bibliographique et cadre théorique", "default_offset_days": 50},
    {"order_index": 3, "code": "METHODOLOGY", "title": "3. Méthodologie & Protocole", "description": "Choix des méthodes analytiques ou protocole expérimental", "default_offset_days": 80},
    {"order_index": 4, "code": "EXECUTION", "title": "4. Travaux, Expérimentation & Analyse", "description": "Réalisation pratique, collecte et traitement des résultats", "default_offset_days": 120},
    {"order_index": 5, "code": "DRAFT_REPORT", "title": "5. Rédaction du Mémoire", "description": "Rédaction complète et révisions intermédiaires", "default_offset_days": 150},
    {"order_index": 6, "code": "FINAL_REVIEW", "title": "6. Validation Soutenance", "description": "Autorisation finale de dépôt et de soutenance", "default_offset_days": 165},
]

CS_RUBRIC_M2 = {
    "name": "Grille Officielle Master 2 (Informatique)",
    "level_code": "M2",
    "max_score": 20.0,
    "criteria": [
        {"code": "technical_quality", "label": "Qualité du travail technique", "weight": 30.0, "order_index": 1},
        {"code": "innovation", "label": "Innovation & Originalité", "weight": 20.0, "order_index": 2},
        {"code": "methodology", "label": "Méthodologie & Recherche", "weight": 15.0, "order_index": 3},
        {"code": "documentation", "label": "Qualité du mémoire", "weight": 15.0, "order_index": 4},
        {"code": "presentation", "label": "Présentation orale", "weight": 10.0, "order_index": 5},
        {"code": "qa_defense", "label": "Maîtrise & Questions", "weight": 10.0, "order_index": 6},
    ],
}

CS_RUBRIC_L3 = {
    "name": "Grille Officielle Licence 3 (Informatique)",
    "level_code": "L3",
    "max_score": 20.0,
    "criteria": [
        {"code": "technical_quality", "label": "Réalisation applicative", "weight": 35.0, "order_index": 1},
        {"code": "methodology", "label": "Analyse & Conception UML", "weight": 20.0, "order_index": 2},
        {"code": "documentation", "label": "Rapport de projet", "weight": 15.0, "order_index": 3},
        {"code": "presentation", "label": "Présentation orale", "weight": 15.0, "order_index": 4},
        {"code": "qa_defense", "label": "Réponses aux questions", "weight": 15.0, "order_index": 5},
    ],
}

GENERIC_RUBRIC_DEFAULT = {
    "name": "Grille Académique Standard",
    "level_code": None,
    "max_score": 20.0,
    "criteria": [
        {"code": "scientific_quality", "label": "Maîtrise scientifique & technique", "weight": 30.0, "order_index": 1},
        {"code": "methodology", "label": "Méthodologie & Rigueur", "weight": 25.0, "order_index": 2},
        {"code": "documentation", "label": "Qualité du mémoire / rapport", "weight": 20.0, "order_index": 3},
        {"code": "presentation", "label": "Présentation orale", "weight": 15.0, "order_index": 4},
        {"code": "qa_defense", "label": "Maîtrise & Réponses aux questions", "weight": 10.0, "order_index": 5},
    ],
}

DEFAULT_MENTION_THRESHOLDS = [
    {"min_score": 18.0, "label": "Excellent"},
    {"min_score": 16.0, "label": "Très Bien"},
    {"min_score": 14.0, "label": "Bien"},
    {"min_score": 12.0, "label": "Assez Bien"},
    {"min_score": 10.0, "label": "Passable"},
    {"min_score": 0.0, "label": "Ajourné"},
]

CS_DELIVERABLE_TYPES = [
    {"code": "PROPOSAL", "label": "Proposition PFE"},
    {"code": "REQUIREMENTS", "label": "Cahier des charges"},
    {"code": "DESIGN", "label": "Conception & UML"},
    {"code": "INTERIM_REPORT", "label": "Rapport intermédiaire"},
    {"code": "FINAL_REPORT", "label": "Mémoire Final PFE"},
    {"code": "CODE_REPO", "label": "Dépôt Code / Démo"},
]

GENERIC_DELIVERABLE_TYPES = [
    {"code": "PROPOSAL", "label": "Fiche de proposition"},
    {"code": "REQUIREMENTS", "label": "Protocole / Cahier des charges"},
    {"code": "INTERIM_REPORT", "label": "Rapport d'avancement"},
    {"code": "FINAL_REPORT", "label": "Mémoire Final"},
    {"code": "APPENDIX_DATA", "label": "Annexes / Données / Supports"},
]

# ---------------------------------------------------------------------------
# Sibling Departments of Faculté des Sciences (MATH, SM, BIO, AGRO)
# ---------------------------------------------------------------------------

FACULTY_OF_SCIENCES_SIBLING_DEPARTMENTS = [
    {
        "code": "MATH",
        "name": "Département de Mathématiques",
        "default_domain_name": "Mathématiques Appliquées",
        "levels": [
            {"code": "L3", "label": "Licence 3", "default_evaluators_count": 1, "display_order": 1},
            {"code": "M2", "label": "Master 2", "default_evaluators_count": 2, "display_order": 2},
        ],
        "programs": [
            {"level_code": "L3", "code": "l3_math", "name": "Licence 3 — Mathématiques", "min_team_size": 1, "max_team_size": 2},
            {"level_code": "M2", "code": "m2_math_app", "name": "Master 2 — Mathématiques Appliquées & EDP", "min_team_size": 1, "max_team_size": 2},
            {"level_code": "M2", "code": "m2_proba_stat", "name": "Master 2 — Probabilités & Statistiques", "min_team_size": 1, "max_team_size": 2},
            {"level_code": "M2", "code": "m2_algebre_crypto", "name": "Master 2 — Algèbre & Cryptographie", "min_team_size": 1, "max_team_size": 2},
        ],
        "matching_config": {
            "weight_skills": 0.30,
            "weight_semantic": 0.25,
            "weight_domain": 0.25,
            "weight_research": 0.20,
            "topic_weight_skills": 0.30,
            "topic_weight_semantic": 0.30,
            "topic_weight_domain": 0.25,
            "topic_weight_research": 0.15,
            "allow_cross_department_supervisors": True,
            "cross_department_penalty": 0.10,
        },
        "deliverable_types": [
            {"code": "PROPOSAL", "label": "Fiche de Sujet & Problématique"},
            {"code": "LITERATURE", "label": "Synthèse Bibliographique"},
            {"code": "THEORY_PROOFS", "label": "Résultats Théoriques & Démonstrations"},
            {"code": "SIMULATION", "label": "Simulations Numériques (MATLAB / Python)"},
            {"code": "FINAL_REPORT", "label": "Mémoire Final (LaTeX / PDF)"},
        ],
        "file_extensions": [".pdf", ".tex", ".docx", ".zip", ".csv", ".py", ".m"],
        "domains": [
            {
                "name": "Analyse Numérique & EDP",
                "keywords": ["edp", "equations aux derivees partielles", "elements finis", "analyse numerique", "convergence", "stabilite", "differences finies"],
                "related_domains": ["Probabilités & Statistique Mathématique", "Optimisation et Recherche Opérationnelle", "Physique Énergétique & Énergies Renouvelables"],
                "is_default": True,
            },
            {
                "name": "Probabilités & Statistique Mathématique",
                "keywords": ["probabilite", "processus stochastique", "markov", "statistique", "inference", "regression", "bayesien", "series chronologiques"],
                "related_domains": ["Analyse Numérique & EDP", "Science des Données", "Intelligence Artificielle"],
                "is_default": False,
            },
            {
                "name": "Algèbre, Cryptographie & Théorie des Nombres",
                "keywords": ["algebre", "theorie des nombres", "courbes elliptiques", "corps finis", "cryptographie", "codes correcteurs"],
                "related_domains": ["Cybersécurité", "Analyse Numérique & EDP"],
                "is_default": False,
            },
        ],
        "skills": [
            {"name": "Équations aux Dérivées Partielles (EDP)", "category": "COMPETENCY", "aliases": ["edp", "pde", "partial differential equations"], "patterns": [r"\bedp\b", r"\bpde\b", r"derivees partielles"], "related_domains": ["Analyse Numérique & EDP"]},
            {"name": "Méthode des Éléments Finis", "category": "METHODOLOGY", "aliases": ["fem", "elements finis", "finite elements"], "patterns": [r"elements finis", r"finite element", r"\bfem\b"], "related_domains": ["Analyse Numérique & EDP"]},
            {"name": "Processus Stochastiques", "category": "COMPETENCY", "aliases": ["markov", "stochastic processes", "monte carlo"], "patterns": [r"stochastiqu", r"\bmarkov\b", r"monte carlo"], "related_domains": ["Probabilités & Statistique Mathématique"]},
            {"name": "Cryptographie Algébrique", "category": "COMPETENCY", "aliases": ["courbes elliptiques", "elliptic curves", "corps finis"], "patterns": [r"courbes elliptiques", r"elliptic curve", r"corps finis"], "related_domains": ["Algèbre, Cryptographie & Théorie des Nombres"]},
            {"name": "SageMath", "category": "TOOL", "aliases": ["sagemath", "maple"], "patterns": [r"\bsagemath\b", r"\bmaple\b"], "related_domains": ["Algèbre, Cryptographie & Théorie des Nombres"]},
        ],
        "research_interests": [
            {"name": "Modélisation Mathématique des Phénomènes Biologiques", "patterns": [r"biomathematique", r"dynamique des populations", r"modele epidemiologique"], "related_domains": ["Analyse Numérique & EDP"]},
            {"name": "Statistique Bayésienne et Big Data", "patterns": [r"bayesien", r"inference statistique", r"grande dimension"], "related_domains": ["Probabilités & Statistique Mathématique"]},
            {"name": "Cryptographie Post-Quantique Algébrique", "patterns": [r"reseaux euclidiens", r"lattices", r"codes correcteurs"], "related_domains": ["Algèbre, Cryptographie & Théorie des Nombres"]},
        ],
        "concept_bridges": [
            ("equations aux derivees partielles", "partial differential equations pde"),
            ("elements finis", "finite element method fem"),
            ("processus stochastiques", "stochastic processes markov"),
            ("theorie des nombres", "number theory algebra"),
        ],
        "stages": [
            {"order_index": 1, "code": "PROPOSAL", "title": "1. Cadrage & Formulation du Problème", "description": "Définition rigoureuse de la problématique mathématique", "default_offset_days": 20},
            {"order_index": 2, "code": "LITERATURE", "title": "2. Revue Bibliographique & Préliminaires", "description": "Théorèmes de base et état de l'art", "default_offset_days": 50},
            {"order_index": 3, "code": "THEORY", "title": "3. Développement Théorique & Démonstrations", "description": "Preuves formelles, existence, unicité et convergence", "default_offset_days": 95},
            {"order_index": 4, "code": "NUMERICAL", "title": "4. Simulations Numériques & Validation", "description": "Tests numériques sous MATLAB, Python ou R", "default_offset_days": 130},
            {"order_index": 5, "code": "DOCUMENTATION", "title": "5. Rédaction du Mémoire (LaTeX)", "description": "Rédaction complète et mise en forme académique", "default_offset_days": 150},
            {"order_index": 6, "code": "FINAL_REVIEW", "title": "6. Validation Finale Soutenance", "description": "Approbation finale par l'encadrant", "default_offset_days": 165},
        ],
        "rubrics": [
            {
                "name": "Grille Master 2 (Mathématiques)",
                "level_code": "M2",
                "max_score": 20.0,
                "criteria": [
                    {"code": "mathematical_rigor", "label": "Rigueur mathématique & Démonstrations", "weight": 35.0, "order_index": 1},
                    {"code": "originality", "label": "Profondeur scientifique & Originalité", "weight": 20.0, "order_index": 2},
                    {"code": "numerical_validation", "label": "Modélisation & Simulations numériques", "weight": 15.0, "order_index": 3},
                    {"code": "documentation", "label": "Clarté & Qualité du mémoire (LaTeX)", "weight": 10.0, "order_index": 4},
                    {"code": "presentation", "label": "Exposé oral", "weight": 10.0, "order_index": 5},
                    {"code": "qa_defense", "label": "Maîtrise théorique & Réponses", "weight": 10.0, "order_index": 6},
                ],
            },
            {
                "name": "Grille Licence 3 (Mathématiques)",
                "level_code": "L3",
                "max_score": 20.0,
                "criteria": [
                    {"code": "mathematical_rigor", "label": "Maîtrise des concepts & Démonstrations", "weight": 35.0, "order_index": 1},
                    {"code": "methodology", "label": "Démarche & Applications numériques", "weight": 20.0, "order_index": 2},
                    {"code": "documentation", "label": "Qualité rédactionnelle", "weight": 15.0, "order_index": 3},
                    {"code": "presentation", "label": "Présentation orale", "weight": 15.0, "order_index": 4},
                    {"code": "qa_defense", "label": "Réponses aux questions", "weight": 15.0, "order_index": 5},
                ],
            },
        ],
    },
    {
        "code": "SM",
        "name": "Département des Sciences de la Matière",
        "default_domain_name": "Physique des Matériaux & Nanotechnologies",
        "levels": [
            {"code": "L3", "label": "Licence 3", "default_evaluators_count": 1, "display_order": 1},
            {"code": "M2", "label": "Master 2", "default_evaluators_count": 2, "display_order": 2},
        ],
        "programs": [
            {"level_code": "L3", "code": "l3_physique", "name": "Licence 3 — Physique Fondamentale", "min_team_size": 1, "max_team_size": 3},
            {"level_code": "L3", "code": "l3_chimie", "name": "Licence 3 — Chimie Analytique & Fondamentale", "min_team_size": 1, "max_team_size": 3},
            {"level_code": "M2", "code": "m2_phys_mat", "name": "Master 2 — Physique des Matériaux", "min_team_size": 1, "max_team_size": 2},
            {"level_code": "M2", "code": "m2_phys_energ", "name": "Master 2 — Physique Énergétique & Énergies Renouvelables", "min_team_size": 1, "max_team_size": 2},
            {"level_code": "M2", "code": "m2_chimie_ana", "name": "Master 2 — Chimie Analytique & Environnement", "min_team_size": 1, "max_team_size": 2},
            {"level_code": "M2", "code": "m2_chimie_org", "name": "Master 2 — Chimie Organique & Pharmaceutique", "min_team_size": 1, "max_team_size": 2},
        ],
        "matching_config": {
            "weight_skills": 0.35,
            "weight_semantic": 0.25,
            "weight_domain": 0.25,
            "weight_research": 0.15,
            "topic_weight_skills": 0.35,
            "topic_weight_semantic": 0.30,
            "topic_weight_domain": 0.25,
            "topic_weight_research": 0.10,
            "allow_cross_department_supervisors": False,
            "cross_department_penalty": 0.15,
        },
        "deliverable_types": [
            {"code": "PROPOSAL", "label": "Fiche de Sujet"},
            {"code": "LAB_PROTOCOL", "label": "Protocole Expérimental & Sécurité Labo"},
            {"code": "CHARACTERIZATION", "label": "Spectres, Mesures & Caractérisation"},
            {"code": "INTERIM_REPORT", "label": "Rapport Intermédiaire"},
            {"code": "FINAL_REPORT", "label": "Mémoire Final PFE"},
        ],
        "file_extensions": [".pdf", ".docx", ".xlsx", ".csv", ".pptx", ".zip", ".png"],
        "domains": [
            {
                "name": "Physique des Matériaux & Nanotechnologies",
                "keywords": ["materiaux", "nanomateriaux", "couches minces", "semi-conducteur", "diffraction x", "drx", "dft", "cristallographie"],
                "related_domains": ["Physique Énergétique & Énergies Renouvelables", "Chimie Analytique & Environnementale"],
                "is_default": True,
            },
            {
                "name": "Physique Énergétique & Énergies Renouvelables",
                "keywords": ["photovoltaique", "energie solaire", "thermodynamique", "transfert thermique", "stockage d'energie", "pile a combustible"],
                "related_domains": ["Physique des Matériaux & Nanotechnologies", "Analyse Numérique & EDP"],
                "is_default": False,
            },
            {
                "name": "Chimie Analytique & Environnementale",
                "keywords": ["chromatographie", "hplc", "spectroscopie", "traitement des eaux", "adsorption", "metaux lourds", "polluants"],
                "related_domains": ["Chimie Organique & Synthèse", "Gestion des Sols, Eau & Agroécologie"],
                "is_default": False,
            },
            {
                "name": "Chimie Organique & Synthèse",
                "keywords": ["synthese organique", "catalyse", "polymeres", "molecules bioactives", "rmn", "ir", "chimie pharmaceutique"],
                "related_domains": ["Chimie Analytique & Environnementale", "Biochimie & Biotechnologie"],
                "is_default": False,
            },
        ],
        "skills": [
            {"name": "Spectroscopie (UV-Vis / IR / RMN)", "category": "METHODOLOGY", "aliases": ["uv-vis", "ftir", "rmn", "spectroscopy"], "patterns": [r"spectroscop", r"\bftir\b", r"\brmn\b", r"uv-?vis"], "related_domains": ["Chimie Analytique & Environnementale", "Chimie Organique & Synthèse"]},
            {"name": "Chromatographie (HPLC / CPG)", "category": "METHODOLOGY", "aliases": ["hplc", "gc-ms", "chromatography"], "patterns": [r"\bhplc\b", r"chromatograph", r"gc-?ms"], "related_domains": ["Chimie Analytique & Environnementale"]},
            {"name": "Diffraction des Rayons X (DRX)", "category": "METHODOLOGY", "aliases": ["drx", "xrd", "x-ray diffraction"], "patterns": [r"\bdrx\b", r"\bxrd\b", r"diffraction des rayons x"], "related_domains": ["Physique des Matériaux & Nanotechnologies"]},
            {"name": "Calcul Ab-Initio (DFT)", "category": "TOOL", "aliases": ["dft", "quantum espresso", "wien2k", "vasp"], "patterns": [r"\bdft\b", r"quantum espresso", r"wien2k", r"\bvasp\b"], "related_domains": ["Physique des Matériaux & Nanotechnologies"]},
            {"name": "COMSOL Multiphysics", "category": "TOOL", "aliases": ["comsol", "ansys fluent"], "patterns": [r"\bcomsol\b", r"ansys"], "related_domains": ["Physique Énergétique & Énergies Renouvelables"]},
        ],
        "research_interests": [
            {"name": "Cellules Photovoltaïques Nouvelle Génération", "patterns": [r"photovoltaique", r"perovskite", r"cellule solaire"], "related_domains": ["Physique Énergétique & Énergies Renouvelables"]},
            {"name": "Dépollution des Eaux par Adsorption", "patterns": [r"depollution", r"adsorption", r"eaux usees", r"charbon actif"], "related_domains": ["Chimie Analytique & Environnementale"]},
            {"name": "Nanomatériaux Semi-Conducteurs", "patterns": [r"nanomateriaux", r"couches minces", r"zno", r"tio2"], "related_domains": ["Physique des Matériaux & Nanotechnologies"]},
        ],
        "concept_bridges": [
            ("couches minces", "thin films semiconductors"),
            ("diffraction des rayons x", "x-ray diffraction xrd"),
            ("traitement des eaux", "wastewater treatment adsorption"),
            ("energies renouvelables", "renewable energy photovoltaic"),
        ],
        "stages": [
            {"order_index": 1, "code": "PROPOSAL", "title": "1. Cadrage Scientifique", "description": "Validation de la problématique physico-chimique", "default_offset_days": 20},
            {"order_index": 2, "code": "LITERATURE", "title": "2. Synthèse Bibliographique", "description": "État de l'art des matériaux, réactions ou modèles", "default_offset_days": 45},
            {"order_index": 3, "code": "LAB_PROTOCOL", "title": "3. Protocole Expérimental / Modèle", "description": "Définition du montage expérimental ou de la simulation", "default_offset_days": 75},
            {"order_index": 4, "code": "LAB_WORK", "title": "4. Manipulations & Caractérisations", "description": "Synthèses, mesures spectroscopiques ou simulations", "default_offset_days": 115},
            {"order_index": 5, "code": "ANALYSIS", "title": "5. Interprétation des Résultats", "description": "Analyse des courbes, spectres et incertitudes", "default_offset_days": 135},
            {"order_index": 6, "code": "DOCUMENTATION", "title": "6. Rédaction & Validation Soutenance", "description": "Rédaction du mémoire et autorisation de soutenance", "default_offset_days": 160},
        ],
        "rubrics": [
            {
                "name": "Grille Master 2 (Sciences de la Matière)",
                "level_code": "M2",
                "max_score": 20.0,
                "criteria": [
                    {"code": "experimental_rigor", "label": "Qualité expérimentale / Simulation & Caractérisation", "weight": 35.0, "order_index": 1},
                    {"code": "scientific_analysis", "label": "Interprétation physique/chimique des résultats", "weight": 25.0, "order_index": 2},
                    {"code": "documentation", "label": "Qualité du mémoire & Bibliographie", "weight": 15.0, "order_index": 3},
                    {"code": "presentation", "label": "Présentation orale", "weight": 15.0, "order_index": 4},
                    {"code": "qa_defense", "label": "Réponses & Maîtrise disciplinaire", "weight": 10.0, "order_index": 5},
                ],
            },
            {
                "name": "Grille Licence 3 (Sciences de la Matière)",
                "level_code": "L3",
                "max_score": 20.0,
                "criteria": [
                    {"code": "experimental_rigor", "label": "Protocole & Manipulations / Étude", "weight": 30.0, "order_index": 1},
                    {"code": "scientific_analysis", "label": "Analyse & Compréhension scientifique", "weight": 25.0, "order_index": 2},
                    {"code": "documentation", "label": "Rapport de fin de cycle", "weight": 15.0, "order_index": 3},
                    {"code": "presentation", "label": "Présentation orale", "weight": 15.0, "order_index": 4},
                    {"code": "qa_defense", "label": "Questions du jury", "weight": 15.0, "order_index": 5},
                ],
            },
        ],
    },
    {
        "code": "BIO",
        "name": "Département des Sciences Biologiques",
        "default_domain_name": "Biologie Moléculaire & Génétique",
        "levels": [
            {"code": "L3", "label": "Licence 3", "default_evaluators_count": 1, "display_order": 1},
            {"code": "M2", "label": "Master 2", "default_evaluators_count": 2, "display_order": 2},
        ],
        "programs": [
            {"level_code": "L3", "code": "l3_bio_cell", "name": "Licence 3 — Biologie Cellulaire & Moléculaire", "min_team_size": 1, "max_team_size": 3},
            {"level_code": "L3", "code": "l3_microbio", "name": "Licence 3 — Microbiologie", "min_team_size": 1, "max_team_size": 3},
            {"level_code": "M2", "code": "m2_microbio_app", "name": "Master 2 — Microbiologie Appliquée", "min_team_size": 1, "max_team_size": 2},
            {"level_code": "M2", "code": "m2_biochimie", "name": "Master 2 — Biochimie & Biotechnologie", "min_team_size": 1, "max_team_size": 2},
            {"level_code": "M2", "code": "m2_bioinfo", "name": "Master 2 — Bioinformatique & Génomique", "min_team_size": 1, "max_team_size": 2},
        ],
        "matching_config": {
            "weight_skills": 0.35,
            "weight_semantic": 0.25,
            "weight_domain": 0.25,
            "weight_research": 0.15,
            "topic_weight_skills": 0.35,
            "topic_weight_semantic": 0.30,
            "topic_weight_domain": 0.25,
            "topic_weight_research": 0.10,
            "allow_cross_department_supervisors": True,
            "cross_department_penalty": 0.10,
        },
        "deliverable_types": [
            {"code": "PROPOSAL", "label": "Fiche de Projet Biologique"},
            {"code": "PROTOCOL", "label": "Protocole de Laboratoire & Biosécurité"},
            {"code": "LAB_DATA", "label": "Résultats Expérimentaux & Biostatistiques"},
            {"code": "INTERIM_REPORT", "label": "Rapport Intermédiaire"},
            {"code": "FINAL_REPORT", "label": "Mémoire Final PFE"},
        ],
        "file_extensions": [".pdf", ".docx", ".xlsx", ".csv", ".pptx", ".zip", ".png", ".fasta"],
        "domains": [
            {
                "name": "Biologie Moléculaire & Génétique",
                "keywords": ["adn", "arn", "pcr", "genetique", "expression genique", "sequencage", "biologie moleculaire", "biomarker"],
                "related_domains": ["Biochimie & Biotechnologie", "Bioinformatique & Biologie Computationnelle"],
                "is_default": True,
            },
            {
                "name": "Microbiologie & Immunologie",
                "keywords": ["microbiologie", "bacteries", "antibiogramme", "resistance aux antibiotiques", "immunologie", "fermentation", "pathogenes"],
                "related_domains": ["Biologie Moléculaire & Génétique", "Protection des Cultures & Phytopathologie"],
                "is_default": False,
            },
            {
                "name": "Biochimie & Biotechnologie",
                "keywords": ["biochimie", "enzymes", "proteines", "antioxydants", "huiles essentielles", "biotechnologie", "stress oxydatif"],
                "related_domains": ["Biologie Moléculaire & Génétique", "Chimie Organique & Synthèse"],
                "is_default": False,
            },
            {
                "name": "Bioinformatique & Biologie Computationnelle",
                "keywords": ["bioinformatique", "bioinformatics", "genomique", "alignement de sequences", "phylogenie", "docking moleculaire"],
                "related_domains": ["Biologie Moléculaire & Génétique", "Science des Données", "Intelligence Artificielle"],
                "is_default": False,
            },
        ],
        "skills": [
            {"name": "PCR & Biologie Moléculaire", "category": "METHODOLOGY", "aliases": ["pcr", "qpcr", "rt-pcr", "electrophorese"], "patterns": [r"\bq?pcr\b", r"rt-?pcr", r"electrophorese"], "related_domains": ["Biologie Moléculaire & Génétique"]},
            {"name": "Culture Microbienne & Antibiogramme", "category": "METHODOLOGY", "aliases": ["antibiogramme", "culture bacterienne", "isolement microbien"], "patterns": [r"antibiogramme", r"culture microbienne", r"culture bacterienne"], "related_domains": ["Microbiologie & Immunologie"]},
            {"name": "Dosage Biochimique & Enzymologie", "category": "METHODOLOGY", "aliases": ["enzymologie", "elisa", "dosage proteique"], "patterns": [r"\belisa\b", r"enzymolog", r"dosage biochimique"], "related_domains": ["Biochimie & Biotechnologie"]},
            {"name": "Analyse Génomique & BLAST", "category": "TOOL", "aliases": ["blast", "biopython", "rna-seq", "docking"], "patterns": [r"\bblast\b", r"biopython", r"rna-?seq", r"docking moleculaire"], "related_domains": ["Bioinformatique & Biologie Computationnelle"]},
        ],
        "research_interests": [
            {"name": "Résistance Bactérienne aux Antibiotiques", "patterns": [r"antibioresistance", r"resistance aux antibiotiques", r"bacteries multiresistantes"], "related_domains": ["Microbiologie & Immunologie"]},
            {"name": "Valorisation des Plantes Médicinales & Antioxydants", "patterns": [r"plantes medicinales", r"huiles essentielles", r"antioxydant", r"polyphenols"], "related_domains": ["Biochimie & Biotechnologie"]},
            {"name": "Biomarqueurs Génomiques et IA Clinique", "patterns": [r"biomarqueur", r"genomique", r"bioinformatique"], "related_domains": ["Bioinformatique & Biologie Computationnelle"]},
        ],
        "concept_bridges": [
            ("biologie moleculaire", "molecular biology genetics pcr"),
            ("resistance aux antibiotiques", "antimicrobial resistance microbiology"),
            ("huiles essentielles", "essential oils antioxidant biochemistry"),
            ("bioinformatique", "bioinformatics genomics sequence alignment"),
        ],
        "stages": [
            {"order_index": 1, "code": "PROPOSAL", "title": "1. Cadrage & Hypothèses Biologiques", "description": "Définition du sujet et des hypothèses scientifiques", "default_offset_days": 20},
            {"order_index": 2, "code": "LITERATURE", "title": "2. Synthèse Bibliographique", "description": "Revue de la littérature biologique et clinique", "default_offset_days": 45},
            {"order_index": 3, "code": "PROTOCOL", "title": "3. Protocole Expérimental & Échantillonnage", "description": "Validation du protocole de paillasse ou du pipeline bioinformatique", "default_offset_days": 75},
            {"order_index": 4, "code": "LAB_WORK", "title": "4. Expérimentation au Laboratoire", "description": "Collecte d'échantillons, dosages et mesures biologiques", "default_offset_days": 115},
            {"order_index": 5, "code": "BIOSTATS", "title": "5. Traitement Biostatistique & Discussion", "description": "Tests statistiques (R/Python) et interprétation biologique", "default_offset_days": 140},
            {"order_index": 6, "code": "FINAL_REVIEW", "title": "6. Rédaction & Validation Soutenance", "description": "Rédaction finale du mémoire et autorisation de soutenance", "default_offset_days": 160},
        ],
        "rubrics": [
            {
                "name": "Grille Master 2 (Sciences Biologiques)",
                "level_code": "M2",
                "max_score": 20.0,
                "criteria": [
                    {"code": "protocol_lab", "label": "Maîtrise du protocole expérimental / Bioinformatique", "weight": 30.0, "order_index": 1},
                    {"code": "results_biostats", "label": "Qualité des résultats & Analyse biostatistique", "weight": 25.0, "order_index": 2},
                    {"code": "scientific_discussion", "label": "Discussion critique & Bibliographie", "weight": 15.0, "order_index": 3},
                    {"code": "documentation", "label": "Rédaction & Présentation du mémoire", "weight": 10.0, "order_index": 4},
                    {"code": "presentation", "label": "Exposé oral", "weight": 10.0, "order_index": 5},
                    {"code": "qa_defense", "label": "Maîtrise & Réponses aux questions", "weight": 10.0, "order_index": 6},
                ],
            },
            {
                "name": "Grille Licence 3 (Sciences Biologiques)",
                "level_code": "L3",
                "max_score": 20.0,
                "criteria": [
                    {"code": "protocol_lab", "label": "Démarche expérimentale & Méthodologie", "weight": 30.0, "order_index": 1},
                    {"code": "results_biostats", "label": "Exploitation des résultats", "weight": 25.0, "order_index": 2},
                    {"code": "documentation", "label": "Rapport écrit", "weight": 15.0, "order_index": 3},
                    {"code": "presentation", "label": "Présentation orale", "weight": 15.0, "order_index": 4},
                    {"code": "qa_defense", "label": "Questions du jury", "weight": 15.0, "order_index": 5},
                ],
            },
        ],
    },
    {
        "code": "AGRO",
        "name": "Département des Sciences Agronomiques",
        "default_domain_name": "Production & Amélioration Végétale",
        "levels": [
            {"code": "L3", "label": "Licence 3", "default_evaluators_count": 1, "display_order": 1},
            {"code": "M2", "label": "Master 2", "default_evaluators_count": 2, "display_order": 2},
        ],
        "programs": [
            {"level_code": "L3", "code": "l3_prod_veg", "name": "Licence 3 — Productions Végétales", "min_team_size": 1, "max_team_size": 3},
            {"level_code": "M2", "code": "m2_prot_veg", "name": "Master 2 — Protection des Végétaux", "min_team_size": 1, "max_team_size": 2},
            {"level_code": "M2", "code": "m2_agroecologie", "name": "Master 2 — Agroécologie & Gestion des Sols et de l'Eau", "min_team_size": 1, "max_team_size": 2},
            {"level_code": "M2", "code": "m2_agro_prec", "name": "Master 2 — Agriculture de Précision & Systèmes Intelligents", "min_team_size": 1, "max_team_size": 2},
        ],
        "matching_config": {
            "weight_skills": 0.35,
            "weight_semantic": 0.25,
            "weight_domain": 0.25,
            "weight_research": 0.15,
            "topic_weight_skills": 0.35,
            "topic_weight_semantic": 0.30,
            "topic_weight_domain": 0.25,
            "topic_weight_research": 0.10,
            "allow_cross_department_supervisors": True,
            "cross_department_penalty": 0.10,
        },
        "deliverable_types": [
            {"code": "PROPOSAL", "label": "Fiche de Thème Agronomique"},
            {"code": "FIELD_PROTOCOL", "label": "Dispositif Expérimental (Champ / Serre)"},
            {"code": "FIELD_DATA", "label": "Relevés Terrain, Sol & Climat"},
            {"code": "INTERIM_REPORT", "label": "Rapport d'Avancement"},
            {"code": "FINAL_REPORT", "label": "Mémoire Final d'Agronomie"},
        ],
        "file_extensions": [".pdf", ".docx", ".xlsx", ".csv", ".pptx", ".zip", ".png", ".geojson"],
        "domains": [
            {
                "name": "Production & Amélioration Végétale",
                "keywords": ["cerealiculture", "ble dur", "amelioration vegetale", "rendement", "stress hydrique", "semences", "serre"],
                "related_domains": ["Protection des Cultures & Phytopathologie", "Gestion des Sols, Eau & Agroécologie"],
                "is_default": True,
            },
            {
                "name": "Protection des Cultures & Phytopathologie",
                "keywords": ["phytopathologie", "ravageurs", "lutte biologique", "maladies foliaires", "entomologie", "biopesticides"],
                "related_domains": ["Production & Amélioration Végétale", "Microbiologie & Immunologie"],
                "is_default": False,
            },
            {
                "name": "Gestion des Sols, Eau & Agroécologie",
                "keywords": ["pedologie", "salinite", "irrigation", "agroecologie", "fertilisation", "compostage", "ressources hydriques"],
                "related_domains": ["Production & Amélioration Végétale", "Chimie Analytique & Environnementale"],
                "is_default": False,
            },
            {
                "name": "Agriculture Intelligente & Télédétection",
                "keywords": ["agriculture intelligente", "smart agriculture", "irrigation intelligente", "ndvi", "drone agricole", "capteurs d'humidite"],
                "related_domains": ["Production & Amélioration Végétale", "Systèmes Embarqués et IoT", "Intelligence Artificielle"],
                "is_default": False,
            },
        ],
        "skills": [
            {"name": "Dispositif Expérimental & ANOVA", "category": "METHODOLOGY", "aliases": ["anova", "blocs aleatoires", "split-plot"], "patterns": [r"\banova\b", r"blocs aleatoires", r"dispositif experimental"], "related_domains": ["Production & Amélioration Végétale"]},
            {"name": "Diagnostic Phytopathologique", "category": "COMPETENCY", "aliases": ["phytopathologie", "lutte integree", "ravageurs"], "patterns": [r"phytopatholog", r"lutte biologique", r"lutte integree"], "related_domains": ["Protection des Cultures & Phytopathologie"]},
            {"name": "Analyse Physico-Chimique des Sols", "category": "METHODOLOGY", "aliases": ["pedologie", "analyse du sol", "salinite"], "patterns": [r"pedolog", r"analyse du sol", r"salinite"], "related_domains": ["Gestion des Sols, Eau & Agroécologie"]},
            {"name": "Indices Spectraux (NDVI) & Cartographie", "category": "TOOL", "aliases": ["ndvi", "sentinel-2", "imagerie satellitaire"], "patterns": [r"\bndvi\b", r"sentinel-?2", r"imagerie satellitaire"], "related_domains": ["Agriculture Intelligente & Télédétection"]},
        ],
        "research_interests": [
            {"name": "Tolérance des Céréales au Stress Hydrique", "patterns": [r"stress hydrique", r"secheresse", r"ble dur", r"cereal"], "related_domains": ["Production & Amélioration Végétale"]},
            {"name": "Lutte Biologique Durable contre les Ravageurs", "patterns": [r"lutte biologique", r"biopesticide", r"ravageur"], "related_domains": ["Protection des Cultures & Phytopathologie"]},
            {"name": "Optimisation de l'Irrigation par Capteurs et IA", "patterns": [r"irrigation intelligente", r"agriculture intelligente", r"smart farming"], "related_domains": ["Agriculture Intelligente & Télédétection"]},
        ],
        "concept_bridges": [
            ("stress hydrique", "drought stress water deficit agronomy"),
            ("lutte biologique", "biological control pest management"),
            ("agriculture intelligente", "smart agriculture precision farming iot"),
            ("gestion des sols", "soil science salinity irrigation"),
        ],
        "stages": [
            {"order_index": 1, "code": "PROPOSAL", "title": "1. Cadrage Agronomique & Objectifs", "description": "Définition de la problématique agricole et de la zone d'étude", "default_offset_days": 20},
            {"order_index": 2, "code": "LITERATURE", "title": "2. Synthèse Bibliographique", "description": "État de l'art agronomique et écologique", "default_offset_days": 45},
            {"order_index": 3, "code": "FIELD_PROTOCOL", "title": "3. Dispositif Expérimental (Champ / Serre)", "description": "Plan parcellaire, traitements et variables mesurées", "default_offset_days": 70},
            {"order_index": 4, "code": "FIELD_WORK", "title": "4. Suivi Cultural & Collecte des Données", "description": "Mesures agronomiques, prélèvements sol/plante ou capteurs", "default_offset_days": 120},
            {"order_index": 5, "code": "ANALYSIS", "title": "5. Analyse Statistique (ANOVA) & Interprétation", "description": "Traitement statistique et recommandations techniques", "default_offset_days": 140},
            {"order_index": 6, "code": "FINAL_REVIEW", "title": "6. Rédaction & Validation Soutenance", "description": "Finalisation du mémoire et autorisation de soutenance", "default_offset_days": 160},
        ],
        "rubrics": [
            {
                "name": "Grille Master 2 (Sciences Agronomiques)",
                "level_code": "M2",
                "max_score": 20.0,
                "criteria": [
                    {"code": "field_protocol", "label": "Qualité du dispositif expérimental & Terrain", "weight": 30.0, "order_index": 1},
                    {"code": "data_analysis", "label": "Analyse statistique & Pertinence agronomique", "weight": 25.0, "order_index": 2},
                    {"code": "applicability", "label": "Impact pratique & Recommandations agricoles", "weight": 15.0, "order_index": 3},
                    {"code": "documentation", "label": "Qualité du mémoire & Cartographie", "weight": 10.0, "order_index": 4},
                    {"code": "presentation", "label": "Présentation orale", "weight": 10.0, "order_index": 5},
                    {"code": "qa_defense", "label": "Maîtrise & Questions du jury", "weight": 10.0, "order_index": 6},
                ],
            },
            {
                "name": "Grille Licence 3 (Sciences Agronomiques)",
                "level_code": "L3",
                "max_score": 20.0,
                "criteria": [
                    {"code": "field_protocol", "label": "Méthodologie terrain / laboratoire", "weight": 30.0, "order_index": 1},
                    {"code": "data_analysis", "label": "Exploitation des résultats", "weight": 25.0, "order_index": 2},
                    {"code": "documentation", "label": "Rapport de fin de cycle", "weight": 15.0, "order_index": 3},
                    {"code": "presentation", "label": "Présentation orale", "weight": 15.0, "order_index": 4},
                    {"code": "qa_defense", "label": "Réponses aux questions", "weight": 15.0, "order_index": 5},
                ],
            },
        ],
    },
]
