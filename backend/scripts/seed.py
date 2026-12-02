"""Repeatable fictional demonstration data seeder and database reset CLI.

Usage:
    python -m scripts.seed          # Seed if empty
    python -m scripts.seed --reset  # Drop & recreate schema and seed fresh demo data
"""
from __future__ import annotations

import argparse
from datetime import date, datetime, time, timezone
from typing import Dict, List

from sqlalchemy.orm import Session

from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.domain.enums import (
    MilestoneStatus,
    ProjectStatus,
    ProjectType,
    ProjectVisibility,
    RequestStatus,
    TopicStatus,
    UserRole,
)
from app.models.entities import (
    AuditLog,
    AvailabilitySlot,
    ConflictRestriction,
    DefenseSlot,
    Department,
    Notification,
    Professor,
    Project,
    ProjectMilestone,
    ProjectTopic,
    Room,
    Student,
    SupervisionRequest,
    SystemConfiguration,
    User,
)
from app.modules.academic_config.service import (
    backfill_cs_department_data,
    bootstrap_department_defaults,
    ensure_default_university_and_faculty,
)

DEMO_ADMIN_PASSWORD = "Admin123!"
DEMO_PROF_PASSWORD = "Prof123!"
DEMO_STUDENT_PASSWORD = "Student123!"


def seed_database(db: Session, force: bool = False) -> Dict[str, int]:
    """Populate realistic fictional Algerian CS department data."""
    if not force and db.query(User).count() > 0:
        return {
            "users": db.query(User).count(),
            "students": db.query(Student).count(),
            "professors": db.query(Professor).count(),
            "projects": db.query(Project).count(),
        }

    # 1. Default System Configurations
    configs = [
        (
            "matching_weights",
            {
                "technical_skills": 0.45,
                "semantic_similarity": 0.25,
                "academic_domain": 0.20,
                "research_interests": 0.10,
            },
        ),
        (
            "jury_config",
            {
                "required_roles": ["PRESIDENT", "EXAMINER"],
                "exclude_supervisor": True,
                "check_supervisor_slot_conflict": True,
                "enforce_department_match": False,
                "default_time_limit_seconds": 15,
                "weight_compatibility": 100,
                "weight_workload_balance": 40,
                "weight_slot_compactness": 5,
            },
        ),
        (
            "evaluation_rubric",
            {
                "criteria": [
                    {"key": "technical_quality", "label": "Qualité du travail technique", "weight": 30},
                    {"key": "innovation", "label": "Innovation & Originalité", "weight": 20},
                    {"key": "methodology", "label": "Méthodologie & Rigueur", "weight": 15},
                    {"key": "documentation", "label": "Qualité du mémoire (Documentation)", "weight": 15},
                    {"key": "presentation", "label": "Présentation orale", "weight": 10},
                    {"key": "qa_defense", "label": "Maîtrise & Réponses aux questions", "weight": 10},
                ]
            },
        ),
    ]
    for key, val in configs:
        existing = db.query(SystemConfiguration).filter_by(key=key).first()
        if not existing:
            db.add(SystemConfiguration(key=key, value=val))

    # 2. University, Faculty (Faculté des Sciences) & Primary Department (INFO)
    _, fac = ensure_default_university_and_faculty(
        db,
        faculty_name="Faculté des Sciences",
        faculty_code="FS",
    )
    dept = Department(
        name="Département d'Informatique",
        code="INFO",
        faculty_id=fac.id,
        faculty_name=fac.name,
    )
    db.add(dept)
    db.flush()
    bootstrap_department_defaults(db, dept, is_cs_reference=True)

    admin_hash = hash_password(DEMO_ADMIN_PASSWORD)
    prof_hash = hash_password(DEMO_PROF_PASSWORD)
    student_hash = hash_password(DEMO_STUDENT_PASSWORD)

    # 3. Administrator
    admin_user = User(
        full_name="M. Karim Benali [Fictif]",
        email="admin@univ-pfe.dz",
        password_hash=admin_hash,
        role=UserRole.ADMIN.value,
        department_id=dept.id,
        is_super_admin=True,
    )
    db.add(admin_user)
    db.flush()

    # 4. 12 Fictional Professors
    professors_data = [
        {
            "full_name": "Dr. Amina Mansouri [Fictif]",
            "email": "amina.mansouri@univ-pfe.dz",
            "grade": "Maître de Conférences A",
            "specialization": "Intelligence Artificielle & Vision par Ordinateur Médicale",
            "domains": ["Intelligence Artificielle", "Vision par Ordinateur", "IA Médicale"],
            "skills": ["Deep Learning", "CNN", "Computer Vision", "Explainable AI", "Image Segmentation", "Medical Imaging"],
            "languages": ["Python", "C++"],
            "frameworks": ["PyTorch", "TensorFlow", "OpenCV", "Keras", "Scikit-learn"],
            "research": ["Medical AI", "Explainable Machine Learning", "Diagnostic assisté par IA", "Grad-CAM"],
            "experience": "Plus de 8 ans en apprentissage profond appliqué à l'imagerie médicale (IRM, radiographie thoracique, détection tumorale par CNN et Vision Transformers avec explicabilité Grad-CAM).",
            "history": [
                "Classification de radiographies pulmonaires par réseaux CNN et Grad-CAM (2025)",
                "Segmentation de tumeurs cérébrales IRM via U-Net et PyTorch (2024)",
                "Détection précoce de rétinopathie diabétique par Deep Learning explicable (2023)",
            ],
            "max_sup": 4,
            "max_jury": 5,
        },
        {
            "full_name": "Pr. Yacine Boudiaf [Fictif]",
            "email": "yacine.boudiaf@univ-pfe.dz",
            "grade": "Professeur",
            "specialization": "Traitement Automatique du Langage Naturel (NLP) & Apprentissage Automatique",
            "domains": ["Intelligence Artificielle", "Traitement Automatique du Langage", "Science des Données"],
            "skills": ["NLP", "Machine Learning", "Deep Learning", "Transformers", "Text Mining", "Explainable AI"],
            "languages": ["Python"],
            "frameworks": ["PyTorch", "Hugging Face", "Scikit-learn", "spaCy", "FastAPI"],
            "research": ["NLP Arabe et Français", "LLM", "Recherche d'information", "Explainable Machine Learning"],
            "experience": "Directeur du laboratoire TALN. Encadrement de projets sur les modèles Transformers multilingues, analyse de sentiments en dialecte algérien et recherche sémantique.",
            "history": [
                "Analyse de sentiments en dialecte algérien avec AraBERT (2025)",
                "Système de résumé automatique de documents juridiques (2024)",
            ],
            "max_sup": 3,
            "max_jury": 5,
        },
        {
            "full_name": "Dr. Nabil Khelifi [Fictif]",
            "email": "nabil.khelifi@univ-pfe.dz",
            "grade": "Maître de Conférences A",
            "specialization": "Cybersécurité, Détection d'Intrusions & Réseaux",
            "domains": ["Cybersécurité", "Réseaux et Télécommunications"],
            "skills": ["Network Security", "Intrusion Detection", "Cryptography", "SIEM", "Penetration Testing", "Machine Learning"],
            "languages": ["Python", "C", "Bash"],
            "frameworks": ["Scikit-learn", "Docker", "Wireshark", "Snort"],
            "research": ["Sécurité des réseaux IoT", "Détection d'anomalies par IA", "Cryptographie appliquée"],
            "experience": "Spécialiste en sécurité réseau et systèmes de détection d'intrusions basés sur l'apprentissage automatique pour environnements critiques et IoT.",
            "history": [
                "IDS intelligent pour réseaux SDN basé sur Random Forest (2025)",
                "Audit automatisé de vulnérabilités d'applications web (2024)",
            ],
            "max_sup": 3,
            "max_jury": 5,
        },
        {
            "full_name": "Pr. Samira Ouali [Fictif]",
            "email": "samira.ouali@univ-pfe.dz",
            "grade": "Professeur",
            "specialization": "Génie Logiciel, Systèmes d'Information (SI/ISIL) & Architectures Distribuées",
            "domains": ["Génie Logiciel", "Systèmes d'Information", "Développement Web", "Cloud Computing"],
            "skills": ["Software Architecture", "Information Systems", "Microservices", "REST API", "CI/CD", "Testing", "UML"],
            "languages": ["Java", "TypeScript", "Python", "SQL"],
            "frameworks": ["Spring Boot", "React", "Docker", "PostgreSQL", "FastAPI"],
            "research": ["Qualité logicielle", "Architectures modulaires", "Ingénierie dirigée par les modèles"],
            "experience": "Responsable de la spécialité Génie Logiciel et parcours L3 ISIL/SI. Expertise en conception de systèmes d'information, ERP, tests automatisés et architectures résilientes.",
            "history": [
                "Plateforme microservices de gestion hospitalière avec Spring Boot (2025)",
                "Outil d'analyse de dette technique sur dépôts Git (2024)",
            ],
            "max_sup": 4,
            "max_jury": 5,
        },
        {
            "full_name": "Dr. Mehdi Zerrouki [Fictif]",
            "email": "mehdi.zerrouki@univ-pfe.dz",
            "grade": "Maître de Conférences B",
            "specialization": "Science des Données, Big Data & Informatique Décisionnelle",
            "domains": ["Science des Données", "Bases de Données", "Intelligence Artificielle"],
            "skills": ["Data Engineering", "Big Data", "Machine Learning", "ETL", "Data Visualization", "Time Series"],
            "languages": ["Python", "SQL", "Scala"],
            "frameworks": ["Apache Spark", "Kafka", "Pandas", "Scikit-learn", "PostgreSQL"],
            "research": ["Analyse de flux temps réel", "Prévision énergétique", "Entrepôts de données"],
            "experience": "Conception de pipelines de données massives, entrepôts analytiques et modèles prédictifs sur séries temporelles.",
            "history": [
                "Prévision de la consommation électrique nationale via Spark ML (2025)",
                "Tableau de bord temps réel de trafic urbain avec Kafka (2024)",
            ],
            "max_sup": 3,
            "max_jury": 5,
        },
        {
            "full_name": "Dr. Leila Haddad [Fictif]",
            "email": "leila.haddad@univ-pfe.dz",
            "grade": "Maître de Conférences A",
            "specialization": "Développement Web Full-Stack, Mobile & Expérience Utilisateur",
            "domains": ["Développement Web", "Développement Mobile", "Génie Logiciel"],
            "skills": ["Frontend Development", "Backend Development", "Mobile Development", "UI/UX", "REST API", "GraphQL"],
            "languages": ["TypeScript", "JavaScript", "Dart", "Python"],
            "frameworks": ["React", "React Native", "Flutter", "Node.js", "FastAPI", "Tailwind CSS"],
            "research": ["Accessibilité numérique", "Applications progressives", "Interaction Homme-Machine"],
            "experience": "Encadrement d'applications web et mobiles orientées services publics, santé numérique et e-learning.",
            "history": [
                "Application mobile Flutter de suivi patients chroniques (2025)",
                "Portail interactif d'apprentissage adaptatif en React (2024)",
            ],
            "max_sup": 4,
            "max_jury": 5,
        },
        {
            "full_name": "Pr. Farid Meziane [Fictif]",
            "email": "farid.meziane@univ-pfe.dz",
            "grade": "Professeur",
            "specialization": "Systèmes Embarqués, IoT & Edge Computing",
            "domains": ["Systèmes Embarqués et IoT", "Réseaux et Télécommunications"],
            "skills": ["Embedded Systems", "IoT", "MQTT", "Edge AI", "RTOS", "Sensors"],
            "languages": ["C", "C++", "Python"],
            "frameworks": ["Arduino", "ESP32", "Raspberry Pi", "TensorFlow Lite"],
            "research": ["Agriculture intelligente", "Edge AI basse consommation", "Réseaux de capteurs"],
            "experience": "Projets industriels et agricoles basés sur ESP32, LoRaWAN, Raspberry Pi et inférence IA embarquée.",
            "history": [
                "Système d'irrigation intelligente par capteurs LoRaWAN (2025)",
                "Détection de défauts industriels sur Raspberry Pi avec Edge AI (2024)",
            ],
            "max_sup": 3,
            "max_jury": 5,
        },
        {
            "full_name": "Dr. Sofia Benmoussa [Fictif]",
            "email": "sofia.benmoussa@univ-pfe.dz",
            "grade": "Maître de Conférences B",
            "specialization": "Cloud Computing, DevOps & Systèmes Distribués",
            "domains": ["Cloud Computing", "Systèmes Distribués", "Cybersécurité"],
            "skills": ["Cloud Architecture", "DevOps", "Containerization", "CI/CD", "Infrastructure as Code", "Observability"],
            "languages": ["Python", "Go", "Bash"],
            "frameworks": ["Docker", "Kubernetes", "Terraform", "Linux", "Prometheus"],
            "research": ["Orchestration de conteneurs", "Tolérance aux pannes", "Green Cloud Computing"],
            "experience": "Déploiement d'infrastructures cloud automatisées, pipelines CI/CD et supervision distribuée.",
            "history": [
                "Auto-scaling prédictif sur Kubernetes pour charges académiques (2025)",
                "Plateforme CI/CD sécurisée avec analyse statique intégrée (2024)",
            ],
            "max_sup": 3,
            "max_jury": 5,
        },
        {
            "full_name": "Pr. Rachid Touati [Fictif]",
            "email": "rachid.touati@univ-pfe.dz",
            "grade": "Professeur",
            "specialization": "Recherche Opérationnelle, Optimisation Combinatoire & Algorithmique",
            "domains": ["Optimisation et Recherche Opérationnelle", "Intelligence Artificielle"],
            "skills": ["Operations Research", "Constraint Programming", "Linear Programming", "Scheduling", "Algorithms", "Metaheuristics"],
            "languages": ["Python", "C++"],
            "frameworks": ["OR-Tools", "NumPy", "SciPy"],
            "research": ["Ordonnancement universitaire", "Logistique et tournées de véhicules", "Programmation par contraintes"],
            "experience": "Spécialiste CP-SAT et programmation linéaire en nombres entiers pour la planification d'emplois du temps, d'examens et de transport.",
            "history": [
                "Optimisation d'emploi du temps universitaire par CP-SAT (2025)",
                "Routage de véhicules électriques avec fenêtres temporelles (2024)",
            ],
            "max_sup": 3,
            "max_jury": 5,
        },
        {
            "full_name": "Dr. Houda Chergui [Fictif]",
            "email": "houda.chergui@univ-pfe.dz",
            "grade": "Maître de Conférences A",
            "specialization": "Vision par Ordinateur, Deep Learning & Robotique Autonome",
            "domains": ["Intelligence Artificielle", "Vision par Ordinateur", "Systèmes Embarqués et IoT"],
            "skills": ["Computer Vision", "Deep Learning", "CNN", "Object Detection", "Robotics", "SLAM"],
            "languages": ["Python", "C++"],
            "frameworks": ["PyTorch", "OpenCV", "ROS", "YOLO"],
            "research": ["Vision embarquée", "Navigation autonome", "Détection temps réel"],
            "experience": "Travaux sur la détection d'objets par CNN/YOLO et perception visuelle pour drones et robots mobiles.",
            "history": [
                "Suivi temps réel de piétons par YOLOv8 et DeepSORT (2025)",
                "Navigation autonome de robot mobile sous ROS2 (2024)",
            ],
            "max_sup": 2,
            "max_jury": 4,
        },
        {
            "full_name": "Dr. Tarek Belkacem [Fictif]",
            "email": "tarek.belkacem@univ-pfe.dz",
            "grade": "Maître de Conférences B",
            "specialization": "Blockchain, Contrats Intelligents & Sécurité Applicative",
            "domains": ["Blockchain", "Cybersécurité", "Systèmes Distribués"],
            "skills": ["Blockchain", "Smart Contracts", "Cryptography", "Distributed Ledger", "Security Auditing", "Web3"],
            "languages": ["Solidity", "TypeScript", "Python"],
            "frameworks": ["Ethereum", "Hardhat", "React", "Node.js"],
            "research": ["Traçabilité décentralisée", "Certification de diplômes", "Sécurité des smart contracts"],
            "experience": "Conception de registres distribués pour la vérification de diplômes universitaires et la traçabilité logistique.",
            "history": [
                "Vérification infalsifiable de diplômes sur Ethereum (2025)",
                "Détection de vulnérabilités dans les smart contracts Solidity (2024)",
            ],
            "max_sup": 3,
            "max_jury": 4,
        },
        {
            "full_name": "Dr. Nesrine Djebbar [Fictif]",
            "email": "nesrine.djebbar@univ-pfe.dz",
            "grade": "Maître de Conférences A",
            "specialization": "Trustworthy AI (IA de Confiance), Explicabilité, Robustesse & IA Santé",
            "domains": ["Intelligence Artificielle", "Trustworthy AI", "Science des Données", "IA Médicale"],
            "skills": ["Trustworthy AI", "Explainable AI", "Fairness & Bias Mitigation", "Adversarial Robustness", "Privacy-Preserving AI", "Federated Learning", "Machine Learning", "Deep Learning", "Bioinformatics", "Data Analysis"],
            "languages": ["Python", "R"],
            "frameworks": ["Scikit-learn", "PyTorch", "Pandas", "TensorFlow"],
            "research": ["Trustworthy AI", "Explainable Machine Learning", "Medical AI", "Équité et robustesse des modèles IA"],
            "experience": "Spécialiste en IA de confiance (Trustworthy AI) : détection et atténuation des biais algorithmiques (Fairness), défense contre les attaques adversariales, confidentialité différentielle, apprentissage fédéré et explicabilité SHAP/LIME pour l'IA clinique.",
            "history": [
                "Évaluation de la robustesse adversariale et équité de classifieurs profonds (2025)",
                "Apprentissage fédéré préservant la confidentialité pour données médicales (2025)",
                "Prédiction de réponse thérapeutique par Random Forest et SHAP (2024)",
            ],
            "max_sup": 3,
            "max_jury": 5,
        },
    ]

    professors: Dict[str, Professor] = {}
    for pdata in professors_data:
        u = User(
            full_name=pdata["full_name"],
            email=pdata["email"],
            password_hash=prof_hash,
            role=UserRole.PROFESSOR.value,
        )
        db.add(u)
        db.flush()
        prof = Professor(
            user_id=u.id,
            department_id=dept.id,
            academic_grade=pdata["grade"],
            academic_specialization=pdata["specialization"],
            domains=pdata["domains"],
            technical_skills=pdata["skills"],
            programming_languages=pdata["languages"],
            frameworks=pdata["frameworks"],
            research_interests=pdata["research"],
            previous_experience=pdata["experience"],
            supervision_history=pdata["history"],
            maximum_supervision_capacity=pdata["max_sup"],
            maximum_jury_capacity=pdata["max_jury"],
            current_supervision_count=0,
            availability=True,
            is_jury_eligible=True,
        )
        db.add(prof)
        db.flush()
        professors[pdata["email"]] = prof

    # 5. 20 Fictional Students (Algerian LMD: L3 SI, L3 ISIL, and all 6 Master 2 specialties)
    students_data = [
        ("Yasmine Amrani [Fictif]", "yasmine.amrani@univ-pfe.dz", "2026INFO001", "Master 2 — Intelligence Artificielle (IA)", "Master 2 - 2026/2027", ["Python", "PyTorch", "Deep Learning", "OpenCV"], ["Medical AI", "Computer Vision"]),
        ("Amine Bouzidi [Fictif]", "amine.bouzidi@univ-pfe.dz", "2026INFO002", "Master 2 — Sécurité Informatique", "Master 2 - 2026/2027", ["Python", "Network Security", "Linux", "Docker"], ["Intrusion Detection", "Sécurité IoT"]),
        ("Lina Cherif [Fictif]", "lina.cherif@univ-pfe.dz", "2026INFO003", "Master 2 — Génie Logiciel (GL)", "Master 2 - 2026/2027", ["Java", "Spring Boot", "React", "PostgreSQL"], ["Software Architecture", "Microservices"]),
        ("Walid Mansour [Fictif]", "walid.mansour@univ-pfe.dz", "2026INFO004", "Master 2 — Intelligence Artificielle (IA)", "Master 2 - 2026/2027", ["Python", "NLP", "Hugging Face", "FastAPI"], ["NLP Arabe et Français", "LLM"]),
        ("Ines Benkhelifa [Fictif]", "ines.benkhelifa@univ-pfe.dz", "2026INFO005", "Licence 3 — ISIL", "Licence 3 - 2026/2027", ["TypeScript", "React", "Flutter", "Node.js"], ["UI/UX", "Santé numérique"]),
        ("Rayan Saidi [Fictif]", "rayan.saidi@univ-pfe.dz", "2026INFO006", "Master 2 — Réseaux & Systèmes Distribués (RSD)", "Master 2 - 2026/2027", ["C", "C++", "ESP32", "MQTT", "IoT"], ["Agriculture intelligente", "Edge AI"]),
        ("Meriem Brahimi [Fictif]", "meriem.brahimi@univ-pfe.dz", "2026INFO007", "Master 2 — Réseaux & Systèmes Distribués (RSD)", "Master 2 - 2026/2027", ["Docker", "Kubernetes", "Terraform", "Python"], ["Cloud Architecture", "Observability"]),
        ("Bilal Ferhat [Fictif]", "bilal.ferhat@univ-pfe.dz", "2026INFO008", "Master 2 — Science des Données (Data Science)", "Master 2 - 2026/2027", ["Python", "SQL", "Apache Spark", "Pandas"], ["Big Data", "Time Series"]),
        ("Sara Kaci [Fictif]", "sara.kaci@univ-pfe.dz", "2026INFO009", "Master 2 — Systèmes d'Information (SI)", "Master 2 - 2026/2027", ["Python", "OR-Tools", "Algorithms"], ["Scheduling", "Operations Research"]),
        ("Mohamed Larbi [Fictif]", "mohamed.larbi@univ-pfe.dz", "2026INFO010", "Master 2 — Intelligence Artificielle (IA)", "Master 2 - 2026/2027", ["Python", "PyTorch", "OpenCV", "YOLO"], ["Object Detection", "Robotics"]),
        ("Nour El Houda Taleb [Fictif]", "nour.taleb@univ-pfe.dz", "2026INFO011", "Master 2 — Sécurité Informatique", "Master 2 - 2026/2027", ["Solidity", "TypeScript", "Ethereum", "React"], ["Smart Contracts", "Certification"]),
        ("Anis Djelloul [Fictif]", "anis.djelloul@univ-pfe.dz", "2026INFO012", "Master 2 — Science des Données (Data Science)", "Master 2 - 2026/2027", ["Python", "Scikit-learn", "R", "Bioinformatics"], ["Medical AI", "Data Analysis"]),
        ("Chaima Hamdi [Fictif]", "chaima.hamdi@univ-pfe.dz", "2026INFO013", "Licence 3 — ISIL", "Licence 3 - 2026/2027", ["TypeScript", "React", "FastAPI", "PostgreSQL"], ["Testing", "CI/CD"]),
        ("Adel Guendouz [Fictif]", "adel.guendouz@univ-pfe.dz", "2026INFO014", "Master 2 — Sécurité Informatique", "Master 2 - 2026/2027", ["Python", "Cryptography", "SIEM", "Bash"], ["Penetration Testing", "Network Security"]),
        ("Kenza Rahmani [Fictif]", "kenza.rahmani@univ-pfe.dz", "2026INFO015", "Licence 3 — SI", "Licence 3 - 2026/2027", ["Dart", "Flutter", "Firebase", "REST API"], ["Mobile Development", "Accessibilité"]),
        ("Hichem Belhadj [Fictif]", "hichem.belhadj@univ-pfe.dz", "2026INFO016", "Master 2 — Intelligence Artificielle (IA)", "Master 2 - 2026/2027", ["Python", "C++", "ROS", "OpenCV", "CNN"], ["Robotics", "Autonomous Systems"]),
        ("Manel Slimani [Fictif]", "manel.slimani@univ-pfe.dz", "2026INFO017", "Master 2 — Systèmes d'Information (SI)", "Master 2 - 2026/2027", ["Python", "Kafka", "Apache Spark", "SQL"], ["Data Engineering", "ETL"]),
        ("Youcef Ait Ali [Fictif]", "youcef.aitali@univ-pfe.dz", "2026INFO018", "Master 2 — Réseaux & Systèmes Distribués (RSD)", "Master 2 - 2026/2027", ["Go", "Docker", "Kubernetes", "Linux"], ["Distributed Systems", "DevOps"]),
        ("Imene Boudjemaa [Fictif]", "imene.boudjemaa@univ-pfe.dz", "2026INFO019", "Master 2 — Intelligence Artificielle (IA)", "Master 2 - 2026/2027", ["Python", "PyTorch", "Transformers", "Scikit-learn"], ["Trustworthy AI", "Explainable AI"]),
        ("Sofiane Mokhtari [Fictif]", "sofiane.mokhtari@univ-pfe.dz", "2026INFO020", "Licence 3 — SI", "Licence 3 - 2026/2027", ["C++", "Raspberry Pi", "TensorFlow Lite", "Python"], ["Edge AI", "IoT"]),
    ]

    students: Dict[str, Student] = {}
    for full_name, email, number, spec, year, skills, interests in students_data:
        u = User(
            full_name=full_name,
            email=email,
            password_hash=student_hash,
            role=UserRole.STUDENT.value,
        )
        db.add(u)
        db.flush()
        st = Student(
            user_id=u.id,
            student_number=number,
            department_id=dept.id,
            academic_year=year,
            specialization=spec,
            technical_skills=skills,
            research_interests=interests,
            profile_visibility=ProjectVisibility.PUBLIC.value,
        )
        db.add(st)
        db.flush()
        students[email] = st

    # 6. 15 PFE Projects across 7 domains
    projects_seed = [
        {
            "student_email": "amine.bouzidi@univ-pfe.dz",
            "title": "Détection d'intrusions réseau en temps réel par apprentissage automatique",
            "description": "Conception d'un système IDS intelligent analysant le trafic réseau en temps réel avec Scikit-learn et Snort pour détecter les attaques DDoS et intrusions sur un réseau universitaire.",
            "domain": "Cybersécurité",
            "subdomain": "Détection d'intrusions",
            "skills": ["Python", "Network Security", "Intrusion Detection", "Machine Learning", "Scikit-learn"],
            "tech": ["Python", "Scikit-learn", "Docker", "Snort"],
            "research": ["Détection d'anomalies par IA", "Sécurité des réseaux IoT"],
            "status": ProjectStatus.READY_FOR_DEFENSE.value,
            "supervisor_email": "nabil.khelifi@univ-pfe.dz",
            "defense_eligible": True,
            "visibility": ProjectVisibility.PUBLIC.value,
        },
        {
            "student_email": "lina.cherif@univ-pfe.dz",
            "title": "Plateforme modulaire de gestion des dossiers médicaux électroniques",
            "description": "Développement d'une architecture modulaire sécurisée avec Spring Boot, React et PostgreSQL intégrant journalisation d'audit, tests automatisés et pipeline CI/CD.",
            "domain": "Génie Logiciel",
            "subdomain": "Architectures Web",
            "skills": ["Java", "Spring Boot", "React", "PostgreSQL", "Software Architecture", "REST API", "CI/CD"],
            "tech": ["Java", "Spring Boot", "React", "Docker", "PostgreSQL"],
            "research": ["Qualité logicielle", "Architectures modulaires"],
            "status": ProjectStatus.READY_FOR_DEFENSE.value,
            "supervisor_email": "samira.ouali@univ-pfe.dz",
            "defense_eligible": True,
            "visibility": ProjectVisibility.PRIVATE.value,
        },
        {
            "student_email": "walid.mansour@univ-pfe.dz",
            "title": "Moteur de recherche sémantique multilingue pour archives académiques",
            "description": "Indexation et recherche sémantique de mémoires PFE en français, arabe et anglais à l'aide de modèles Transformers Hugging Face et d'une API FastAPI.",
            "domain": "Intelligence Artificielle",
            "subdomain": "Traitement Automatique du Langage",
            "skills": ["Python", "NLP", "Transformers", "PyTorch", "Hugging Face", "FastAPI"],
            "tech": ["Python", "PyTorch", "Hugging Face", "FastAPI"],
            "research": ["NLP Arabe et Français", "Recherche d'information"],
            "status": ProjectStatus.READY_FOR_DEFENSE.value,
            "supervisor_email": "yacine.boudiaf@univ-pfe.dz",
            "defense_eligible": True,
            "visibility": ProjectVisibility.PUBLIC.value,
        },
        {
            "student_email": "ines.benkhelifa@univ-pfe.dz",
            "title": "Application mobile de télé-suivi pour patients diabétiques",
            "description": "Conception et réalisation d'une application mobile Flutter connectée à une API FastAPI pour le suivi glycémique, alertes personnalisées et interface accessible.",
            "domain": "Développement Mobile",
            "subdomain": "Santé Numérique",
            "skills": ["Flutter", "Dart", "Mobile Development", "REST API", "UI/UX", "FastAPI"],
            "tech": ["Flutter", "FastAPI", "PostgreSQL"],
            "research": ["Accessibilité numérique", "Interaction Homme-Machine"],
            "status": ProjectStatus.READY_FOR_DEFENSE.value,
            "supervisor_email": "leila.haddad@univ-pfe.dz",
            "defense_eligible": True,
            "visibility": ProjectVisibility.PRIVATE.value,
        },
        {
            "student_email": "rayan.saidi@univ-pfe.dz",
            "title": "Système IoT d'irrigation intelligente pour serres agricoles",
            "description": "Réseau de capteurs ESP32 communiquant via MQTT avec contrôle automatique d'irrigation et supervision temps réel basse consommation.",
            "domain": "Systèmes Embarqués et IoT",
            "subdomain": "IoT Agricole",
            "skills": ["C++", "Embedded Systems", "IoT", "MQTT", "ESP32", "Sensors"],
            "tech": ["C++", "ESP32", "MQTT", "Python"],
            "research": ["Agriculture intelligente", "Réseaux de capteurs"],
            "status": ProjectStatus.READY_FOR_DEFENSE.value,
            "supervisor_email": "farid.meziane@univ-pfe.dz",
            "defense_eligible": True,
            "visibility": ProjectVisibility.PUBLIC.value,
        },
        {
            "student_email": "meriem.brahimi@univ-pfe.dz",
            "title": "Orchestration Kubernetes et observabilité automatisée pour microservices académiques",
            "description": "Déploiement Infrastructure-as-Code avec Terraform, cluster Kubernetes, pipelines CI/CD et tableaux de bord Prometheus pour la résilience de services universitaires.",
            "domain": "Cloud Computing",
            "subdomain": "DevOps & Orchestration",
            "skills": ["Docker", "Kubernetes", "Terraform", "CI/CD", "Observability", "Cloud Architecture"],
            "tech": ["Docker", "Kubernetes", "Terraform", "Prometheus"],
            "research": ["Orchestration de conteneurs", "Tolérance aux pannes"],
            "status": ProjectStatus.READY_FOR_DEFENSE.value,
            "supervisor_email": "sofia.benmoussa@univ-pfe.dz",
            "defense_eligible": True,
            "visibility": ProjectVisibility.PRIVATE.value,
        },
        {
            "student_email": "bilal.ferhat@univ-pfe.dz",
            "title": "Pipeline Big Data de prévision de la demande énergétique régionale",
            "description": "Ingestion de flux via Kafka, traitement distribué Apache Spark et modélisation de séries temporelles en Python pour anticiper les pics de consommation.",
            "domain": "Science des Données",
            "subdomain": "Big Data & Prévision",
            "skills": ["Python", "SQL", "Apache Spark", "Kafka", "Data Engineering", "Time Series"],
            "tech": ["Python", "Apache Spark", "Kafka", "PostgreSQL"],
            "research": ["Prévision énergétique", "Analyse de flux temps réel"],
            "status": ProjectStatus.READY_FOR_DEFENSE.value,
            "supervisor_email": "mehdi.zerrouki@univ-pfe.dz",
            "defense_eligible": True,
            "visibility": ProjectVisibility.PRIVATE.value,
        },
        {
            "student_email": "sara.kaci@univ-pfe.dz",
            "title": "Optimisation combinatoire des emplois du temps d'examens universitaires",
            "description": "Modélisation par programmation par contraintes avec Google OR-Tools CP-SAT pour minimiser les conflits étudiants et équilibrer la surveillance des enseignants.",
            "domain": "Optimisation et Recherche Opérationnelle",
            "subdomain": "Ordonnancement",
            "skills": ["Python", "Operations Research", "Constraint Programming", "Scheduling", "OR-Tools"],
            "tech": ["Python", "OR-Tools", "NumPy"],
            "research": ["Ordonnancement universitaire", "Programmation par contraintes"],
            "status": ProjectStatus.READY_FOR_DEFENSE.value,
            "supervisor_email": "rachid.touati@univ-pfe.dz",
            "defense_eligible": True,
            "visibility": ProjectVisibility.PUBLIC.value,
        },
        {
            "student_email": "mohamed.larbi@univ-pfe.dz",
            "title": "Détection temps réel d'obstacles pour véhicule autonome par vision profonde",
            "description": "Implémentation et quantification d'un modèle CNN/YOLO sous PyTorch et OpenCV pour la détection multi-classes d'obstacles routiers en temps réel.",
            "domain": "Intelligence Artificielle",
            "subdomain": "Vision par Ordinateur",
            "skills": ["Python", "Computer Vision", "Deep Learning", "CNN", "Object Detection", "PyTorch", "OpenCV"],
            "tech": ["Python", "PyTorch", "OpenCV", "YOLO"],
            "research": ["Vision embarquée", "Détection temps réel"],
            "status": ProjectStatus.READY_FOR_DEFENSE.value,
            "supervisor_email": "houda.chergui@univ-pfe.dz",
            "defense_eligible": True,
            "visibility": ProjectVisibility.PRIVATE.value,
        },
        {
            "student_email": "hichem.belhadj@univ-pfe.dz",
            "title": "Cartographie SLAM et navigation visuelle pour robot mobile d'intérieur",
            "description": "Développement d'un module de perception visuelle sous ROS et OpenCV combiné à des réseaux CNN pour la localisation et l'évitement d'obstacles.",
            "domain": "Intelligence Artificielle",
            "subdomain": "Vision par Ordinateur",
            "skills": ["Python", "C++", "Computer Vision", "Robotics", "SLAM", "OpenCV", "CNN"],
            "tech": ["Python", "C++", "ROS", "OpenCV"],
            "research": ["Navigation autonome", "Vision embarquée"],
            "status": ProjectStatus.IN_PROGRESS.value,
            "supervisor_email": "houda.chergui@univ-pfe.dz",
            "defense_eligible": False,
            "visibility": ProjectVisibility.PRIVATE.value,
        },
        {
            "student_email": "nour.taleb@univ-pfe.dz",
            "title": "Plateforme Blockchain de certification et vérification des diplômes universitaires",
            "description": "Smart contracts Solidity sur Ethereum avec interface React pour émettre et vérifier instantanément l'authenticité des relevés et diplômes.",
            "domain": "Blockchain",
            "subdomain": "Certification Décentralisée",
            "skills": ["Solidity", "Blockchain", "Smart Contracts", "Cryptography", "React", "TypeScript"],
            "tech": ["Solidity", "Ethereum", "React", "Node.js"],
            "research": ["Certification de diplômes", "Traçabilité décentralisée"],
            "status": ProjectStatus.IN_PROGRESS.value,
            "supervisor_email": "tarek.belkacem@univ-pfe.dz",
            "defense_eligible": False,
            "visibility": ProjectVisibility.PUBLIC.value,
        },
        {
            "student_email": "anis.djelloul@univ-pfe.dz",
            "title": "Prédiction de biomarqueurs cliniques par apprentissage statistique explicable",
            "description": "Analyse de cohortes biomédicales en Python et R utilisant Scikit-learn et méthodes d'interprétabilité pour identifier des facteurs pronostiques clés.",
            "domain": "Science des Données",
            "subdomain": "Bio-informatique",
            "skills": ["Python", "R", "Bioinformatics", "Machine Learning", "Data Analysis", "Scikit-learn"],
            "tech": ["Python", "R", "Scikit-learn", "Pandas"],
            "research": ["Medical AI", "Aide au diagnostic clinique"],
            "status": ProjectStatus.SUPERVISED.value,
            "supervisor_email": "nesrine.djebbar@univ-pfe.dz",
            "defense_eligible": False,
            "visibility": ProjectVisibility.PRIVATE.value,
        },
        {
            "student_email": "chaima.hamdi@univ-pfe.dz",
            "title": "Portail collaboratif d'évaluation continue et suivi qualité logicielle",
            "description": "Application web TypeScript/React et FastAPI automatisant la revue de code, les métriques de couverture de tests et les rapports qualité pour projets étudiants.",
            "domain": "Génie Logiciel",
            "subdomain": "Qualité Logicielle",
            "skills": ["TypeScript", "React", "FastAPI", "PostgreSQL", "CI/CD", "Testing"],
            "tech": ["TypeScript", "React", "FastAPI", "PostgreSQL"],
            "research": ["Qualité logicielle", "Architectures modulaires"],
            "status": ProjectStatus.SUBMITTED.value,
            "supervisor_email": None,
            "defense_eligible": False,
            "visibility": ProjectVisibility.PUBLIC.value,
        },
        {
            "student_email": "adel.guendouz@univ-pfe.dz",
            "title": "Plateforme SIEM légère pour la corrélation d'alertes de sécurité sur campus",
            "description": "Collecte de journaux système, corrélation d'événements suspects et détection d'anomalies par apprentissage automatique pour protéger l'infrastructure réseau du département.",
            "domain": "Cybersécurité",
            "subdomain": "Supervision de Sécurité",
            "skills": ["Python", "SIEM", "Network Security", "Intrusion Detection", "Machine Learning"],
            "tech": ["Python", "Docker", "Scikit-learn"],
            "research": ["Détection d'anomalies par IA", "Cryptographie appliquée"],
            "status": ProjectStatus.SUBMITTED.value,
            "supervisor_email": None,
            "defense_eligible": False,
            "visibility": ProjectVisibility.PUBLIC.value,
        },
        {
            "student_email": "sofiane.mokhtari@univ-pfe.dz",
            "title": "Classification acoustique embarquée sur Raspberry Pi pour maintenance prédictive",
            "description": "Déploiement d'un modèle léger TensorFlow Lite sur Raspberry Pi captant les vibrations et sons moteurs afin de détecter les pannes industrielles en périphérie (Edge AI).",
            "domain": "Systèmes Embarqués et IoT",
            "subdomain": "Edge AI",
            "skills": ["Python", "C++", "Embedded Systems", "Edge AI", "Raspberry Pi", "IoT"],
            "tech": ["Python", "C++", "Raspberry Pi", "TensorFlow Lite"],
            "research": ["Edge AI basse consommation", "Réseaux de capteurs"],
            "status": ProjectStatus.SUBMITTED.value,
            "supervisor_email": None,
            "defense_eligible": False,
            "visibility": ProjectVisibility.PUBLIC.value,
        },
    ]

    created_projects: List[Project] = []
    for pseed in projects_seed:
        st = students[pseed["student_email"]]
        sup = professors[pseed["supervisor_email"]] if pseed["supervisor_email"] else None
        proj = Project(
            student_id=st.id,
            title=pseed["title"],
            description=pseed["description"],
            domain=pseed["domain"],
            subdomain=pseed["subdomain"],
            extracted_skills=pseed["skills"],
            preferred_technologies=pseed["tech"],
            research_interests=pseed["research"],
            project_type=ProjectType.INDIVIDUAL.value,
            status=pseed["status"],
            visibility=pseed["visibility"],
            supervisor_id=sup.id if sup else None,
            defense_eligible=pseed["defense_eligible"],
        )
        db.add(proj)
        db.flush()
        created_projects.append(proj)

        if sup:
            sup.current_supervision_count += 1
            db.add(
                SupervisionRequest(
                    project_id=proj.id,
                    professor_id=sup.id,
                    status=RequestStatus.ACCEPTED.value,
                    message="Demande d'encadrement soumise après analyse de compatibilité technique.",
                    professor_response_note="Projet pertinent et bien aligné avec mes axes de recherche. Accepté.",
                    compatibility_score=91.5,
                    response_at=datetime.now(timezone.utc),
                )
            )
            is_ready = bool(pseed["defense_eligible"])
            default_milestones = [
                ("1. Proposal (Proposition)", "Document de cadrage validé avec l'encadrant", 1, date(2026, 11, 15), MilestoneStatus.APPROVED.value, 100),
                ("2. Requirements (Analyse des besoins)", "Spécifications fonctionnelles et non fonctionnelles", 2, date(2026, 12, 10), MilestoneStatus.APPROVED.value, 100),
                ("3. Design (Conception & UML)", "Architecture logicielle, diagrammes UML et modèle de données", 3, date(2027, 1, 20), MilestoneStatus.APPROVED.value if is_ready else MilestoneStatus.APPROVED.value, 100),
                ("4. Implementation (Implémentation)", "Développement du code source et versions pilotes", 4, date(2027, 4, 15), MilestoneStatus.APPROVED.value if is_ready else MilestoneStatus.IN_PROGRESS.value, 100 if is_ready else 70),
                ("5. Testing (Tests & Validation)", "Tests unitaires, validation expérimentale et benchmarks", 5, date(2027, 5, 10), MilestoneStatus.APPROVED.value if is_ready else MilestoneStatus.NOT_STARTED.value, 100 if is_ready else 0),
                ("6. Documentation (Mémoire PFE)", "Rédaction complète du mémoire et synthèse bibliographique", 6, date(2027, 5, 25), MilestoneStatus.APPROVED.value if is_ready else MilestoneStatus.IN_PROGRESS.value, 100 if is_ready else 30),
                ("7. Final Review (Validation Soutenance)", "Revue finale et autorisation de soutenance par l'encadrant", 7, date(2027, 6, 5), MilestoneStatus.APPROVED.value if is_ready else MilestoneStatus.NOT_STARTED.value, 100 if is_ready else 0),
            ]
            for m_title, m_desc, idx, due, m_status, pct in default_milestones:
                db.add(
                    ProjectMilestone(
                        project_id=proj.id,
                        title=m_title,
                        description=m_desc,
                        order_index=idx,
                        due_date=due,
                        status=m_status,
                        progress_pct=pct,
                    )
                )

    db.add(
        SupervisionRequest(
            project_id=created_projects[12].id,
            professor_id=professors["samira.ouali@univ-pfe.dz"].id,
            status=RequestStatus.PENDING.value,
            message="Madame, mon projet porte sur la qualité logicielle et les architectures web modernes. Je souhaite solliciter votre encadrement.",
            compatibility_score=89.0,
        )
    )
    db.add(
        SupervisionRequest(
            project_id=created_projects[13].id,
            professor_id=professors["nabil.khelifi@univ-pfe.dz"].id,
            status=RequestStatus.PENDING.value,
            message="Docteur, je propose un SIEM intelligent pour le réseau du campus et votre expertise en IDS correspond exactement au sujet.",
            compatibility_score=93.0,
        )
    )

    # 7. Proposed PFE Topics (Catalog)
    topics_seed = [
        {
            "prof_email": "amina.mansouri@univ-pfe.dz",
            "title": "Détection explicable d'anomalies sur radiographies thoraciques par Vision Transformers",
            "description": "Développer un pipeline de diagnostic assisté combinant architectures ViT/CNN et cartes d'explicabilité Grad-CAM++ évaluées avec des cliniciens.",
            "domain": "Intelligence Artificielle",
            "skills": ["Deep Learning", "CNN", "Computer Vision", "Explainable AI"],
            "tech": ["Python", "PyTorch", "OpenCV"],
            "objectives": "Atteindre une classification robuste et fournir une interface web d'interprétation visuelle.",
            "difficulty": "Avancé",
            "profile": "Étudiant Master 2 IA maîtrisant Python et PyTorch.",
            "capacity": 2,
        },
        {
            "prof_email": "yacine.boudiaf@univ-pfe.dz",
            "title": "Assistant d'indexation et classification automatique d'articles scientifiques bilingues",
            "description": "Exploiter des embeddings multilingues pour regrouper, résumer et recommander des articles scientifiques en français et anglais.",
            "domain": "Intelligence Artificielle",
            "skills": ["NLP", "Transformers", "Machine Learning", "Text Mining"],
            "tech": ["Python", "Hugging Face", "FastAPI"],
            "objectives": "Construire un moteur de recherche sémantique évaluable via NDCG@K.",
            "difficulty": "Intermédiaire",
            "profile": "Intérêt marqué pour le TALN et l'évaluation d'algorithmes.",
            "capacity": 1,
        },
        {
            "prof_email": "nabil.khelifi@univ-pfe.dz",
            "title": "Détection d'attaques Zero-Day dans les réseaux IoT par apprentissage non supervisé",
            "description": "Conception d'un détecteur d'anomalies basé sur auto-encodeurs pour identifier des comportements malveillants sur objets connectés.",
            "domain": "Cybersécurité",
            "skills": ["Network Security", "Intrusion Detection", "Machine Learning"],
            "tech": ["Python", "Scikit-learn", "Docker"],
            "objectives": "Évaluer le modèle sur jeux de données IoT standards (CIC-IoT) avec faible taux de faux positifs.",
            "difficulty": "Avancé",
            "profile": "Solides bases en réseaux TCP/IP et Python.",
            "capacity": 2,
        },
        {
            "prof_email": "samira.ouali@univ-pfe.dz",
            "title": "Plateforme de gestion académique des stages en entreprise avec workflow de validation",
            "description": "Conception d'un système d'information modulaire reliant étudiants, entreprises partenaires et responsables pédagogiques.",
            "domain": "Génie Logiciel",
            "skills": ["Software Architecture", "REST API", "Testing", "CI/CD"],
            "tech": ["React", "TypeScript", "FastAPI", "PostgreSQL"],
            "objectives": "Livrer une application fiable, testée automatiquement et déployable via Docker.",
            "difficulty": "Intermédiaire",
            "profile": "Bonnes pratiques en génie logiciel et développement full-stack.",
            "capacity": 2,
        },
        {
            "prof_email": "rachid.touati@univ-pfe.dz",
            "title": "Optimisation multi-objectifs de la distribution logistique urbaine",
            "description": "Formuler et résoudre un problème de tournées de véhicules avec contraintes de capacité et fenêtres horaires grâce à Google OR-Tools.",
            "domain": "Optimisation et Recherche Opérationnelle",
            "skills": ["Operations Research", "Constraint Programming", "Scheduling", "Algorithms"],
            "tech": ["Python", "OR-Tools", "React"],
            "objectives": "Comparer CP-SAT et métaheuristiques sur instances de 50 à 200 clients.",
            "difficulty": "Avancé",
            "profile": "Goût pour l'algorithmique et la modélisation mathématique.",
            "capacity": 1,
        },
        {
            "prof_email": "leila.haddad@univ-pfe.dz",
            "title": "Application web et mobile d'accessibilité campus pour étudiants à mobilité réduite",
            "description": "Cartographie interactive des accès universitaires, signalement d'obstacles et calcul d'itinéraires accessibles.",
            "domain": "Développement Mobile",
            "skills": ["Mobile Development", "Frontend Development", "UI/UX", "REST API"],
            "tech": ["Flutter", "React", "TypeScript", "FastAPI"],
            "objectives": "Offrir une expérience utilisateur accessible conforme WCAG.",
            "difficulty": "Intermédiaire",
            "profile": "Sensibilité UX et maîtrise React ou Flutter.",
            "capacity": 2,
        },
    ]

    for t in topics_seed:
        db.add(
            ProjectTopic(
                professor_id=professors[t["prof_email"]].id,
                title=t["title"],
                description=t["description"],
                domain=t["domain"],
                required_skills=t["skills"],
                required_technologies=t["tech"],
                expected_objectives=t["objectives"],
                difficulty_level=t["difficulty"],
                preferred_student_profile=t["profile"],
                available_capacity=t["capacity"],
                status=TopicStatus.OPEN.value,
            )
        )

    # 8. Rooms
    rooms_seed = [
        ("Amphi Benbadis", 120, "Bloc Central - RDC"),
        ("Salle Soutenance A1", 35, "Bloc Informatique - 1er étage"),
        ("Salle Soutenance B2", 35, "Bloc Informatique - 2e étage"),
        ("Laboratoire IA C3", 25, "Bâtiment Recherche - 1er étage"),
    ]
    for r_name, r_cap, r_loc in rooms_seed:
        db.add(Room(name=r_name, capacity=r_cap, location=r_loc, is_active=True))

    # 9. Defense Slots
    slots_seed = [
        (date(2027, 6, 15), time(9, 0), time(10, 30), "Jour 1 — Matin 1"),
        (date(2027, 6, 15), time(11, 0), time(12, 30), "Jour 1 — Matin 2"),
        (date(2027, 6, 15), time(14, 0), time(15, 30), "Jour 1 — Après-midi"),
        (date(2027, 6, 16), time(9, 0), time(10, 30), "Jour 2 — Matin 1"),
        (date(2027, 6, 16), time(11, 0), time(12, 30), "Jour 2 — Matin 2"),
        (date(2027, 6, 16), time(14, 0), time(15, 30), "Jour 2 — Après-midi"),
    ]
    for d, st_t, en_t, lbl in slots_seed:
        db.add(DefenseSlot(date=d, start_time=st_t, end_time=en_t, label=lbl))
    db.flush()

    # 10. Professor Availability Slots
    unavailable_map = {
        "amina.mansouri@univ-pfe.dz": {(date(2027, 6, 15), time(14, 0))},
        "yacine.boudiaf@univ-pfe.dz": {(date(2027, 6, 16), time(9, 0))},
        "nabil.khelifi@univ-pfe.dz": {(date(2027, 6, 15), time(9, 0))},
        "samira.ouali@univ-pfe.dz": {(date(2027, 6, 16), time(14, 0))},
        "farid.meziane@univ-pfe.dz": {(date(2027, 6, 15), time(11, 0))},
        "rachid.touati@univ-pfe.dz": {(date(2027, 6, 16), time(11, 0))},
    }
    for email, prof in professors.items():
        blocked = unavailable_map.get(email, set())
        for d, st_t, en_t, _ in slots_seed:
            db.add(
                AvailabilitySlot(
                    professor_id=prof.id,
                    date=d,
                    start_time=st_t,
                    end_time=en_t,
                    is_available=(d, st_t) not in blocked,
                )
            )

    # 11. Conflict-of-Interest Restrictions
    conflicts = [
        (
            created_projects[0].id,
            professors["sofia.benmoussa@univ-pfe.dz"].id,
            "Co-encadrement industriel antérieur avec l'étudiant (conflit d'intérêt déclaré)",
        ),
        (
            created_projects[2].id,
            professors["amina.mansouri@univ-pfe.dz"].id,
            "Collaboration directe sur la publication préliminaire du projet",
        ),
        (
            created_projects[8].id,
            professors["farid.meziane@univ-pfe.dz"].id,
            "Lien familial déclaré au comité pédagogique",
        ),
    ]
    for proj_id, prof_id, reason in conflicts:
        db.add(ConflictRestriction(project_id=proj_id, professor_id=prof_id, reason=reason))

    # 12. Initial Notifications & Audit Log
    db.add(
        Notification(
            user_id=professors["samira.ouali@univ-pfe.dz"].user_id,
            title="Nouvelle demande d'encadrement",
            message="Chaima Hamdi [Fictif] vous a envoyé une demande pour le projet « Portail collaboratif d'évaluation continue ».",
        )
    )
    db.add(
        Notification(
            user_id=professors["nabil.khelifi@univ-pfe.dz"].user_id,
            title="Nouvelle demande d'encadrement",
            message="Adel Guendouz [Fictif] vous a envoyé une demande pour le projet « Plateforme SIEM légère ».",
        )
    )
    db.add(
        AuditLog(
            user_id=admin_user.id,
            action="DATABASE_SEEDED",
            entity_type="System",
            details={"students": 20, "professors": 12, "projects": 15, "fictional": True},
        )
    )

    db.commit()
    backfill_cs_department_data(db)
    return {
        "users": db.query(User).count(),
        "students": db.query(Student).count(),
        "professors": db.query(Professor).count(),
        "projects": db.query(Project).count(),
        "topics": db.query(ProjectTopic).count(),
        "rooms": db.query(Room).count(),
        "defense_slots": db.query(DefenseSlot).count(),
        "conflicts": db.query(ConflictRestriction).count(),
    }


def reset_and_seed() -> Dict[str, int]:
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        return seed_database(db, force=True)
    finally:
        db.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed or reset PFE CONNECT demo database.")
    parser.add_argument("--reset", action="store_true", help="Drop and recreate all tables before seeding.")
    args = parser.parse_args()

    if args.reset:
        stats = reset_and_seed()
        print("Base de données réinitialisée et peuplée (données fictives) :", stats)
    else:
        Base.metadata.create_all(bind=engine)
        db = SessionLocal()
        try:
            stats = seed_database(db, force=False)
            print("Initialisation terminée :", stats)
        finally:
            db.close()


if __name__ == "__main__":
    main()
