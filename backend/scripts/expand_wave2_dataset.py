"""Idempotent Wave 2 dataset expansion: +20 pseudonymized students across all 8 LMD tracks,
+20 diverse PFE topics across varied CS domains, and +6 active student projects.

All records are strictly fictional (@univ-pfe.dz, password Student123!) and safe to re-run.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.domain.enums import ProjectStatus, ProjectType, ProjectVisibility, TopicStatus, UserRole
from app.models.entities import Department, Professor, Project, ProjectTopic, Student, User

NEW_STUDENTS = [
    # Master 2 — IA (3)
    ("Hiba Belkacem [Fictif]", "hiba.belkacem@univ-pfe.dz", "2026INFO201", "Master 2 - 2026/2027", "Master 2 — Intelligence Artificielle (IA)", ["Python", "PyTorch", "HuggingFace", "RAG", "LangChain", "FastAPI"], ["LLM", "NLP Arabe", "Trustworthy AI"]),
    ("Oussama Kaddour [Fictif]", "oussama.kaddour@univ-pfe.dz", "2026INFO202", "Master 2 - 2026/2027", "Master 2 — Intelligence Artificielle (IA)", ["Python", "OpenCV", "YOLO", "TensorRT", "C++", "Docker"], ["Vision par Ordinateur", "Edge AI", "Robotique"]),
    ("Rania Messaoudi [Fictif]", "rania.messaoudi@univ-pfe.dz", "2026INFO203", "Master 2 - 2026/2027", "Master 2 — Intelligence Artificielle (IA)", ["Python", "Scikit-learn", "SHAP", "PyTorch", "SQL", "Streamlit"], ["Explainable AI", "IA Médicale", "Apprentissage Fédéré"]),
    # Master 2 — Sécurité Informatique (3)
    ("Zinedine Boukhalfa [Fictif]", "zinedine.boukhalfa@univ-pfe.dz", "2026INFO204", "Master 2 - 2026/2027", "Master 2 — Sécurité Informatique", ["Kali Linux", "Wireshark", "Python", "SIEM", "Suricata", "Docker"], ["Cybersécurité", "Détection d'Intrusions", "SOC"]),
    ("Malak Djebbar [Fictif]", "malak.djebbar@univ-pfe.dz", "2026INFO205", "Master 2 - 2026/2027", "Master 2 — Sécurité Informatique", ["C", "Python", "OpenSSL", "Solidity", "PKI", "Linux"], ["Cryptographie Post-Quantique", "Blockchain", "Zero Trust"]),
    ("Tarek Benamara [Fictif]", "tarek.benamara@univ-pfe.dz", "2026INFO206", "Master 2 - 2026/2027", "Master 2 — Sécurité Informatique", ["Burp Suite", "OWASP", "Go", "Kubernetes", "Terraform", "Trivy"], ["DevSecOps", "Sécurité Cloud", "Pentesting Web"]),
    # Master 2 — RSD (2)
    ("Wissam Chergui [Fictif]", "wissam.chergui@univ-pfe.dz", "2026INFO207", "Master 2 - 2026/2027", "Master 2 — Réseaux & Systèmes Distribués (RSD)", ["Cisco", "Mininet", "Python", "SDN", "Docker", "Linux"], ["Réseaux 5G", "SDN/NFV", "Edge Computing"]),
    ("Adem Saadaoui [Fictif]", "adem.saadaoui@univ-pfe.dz", "2026INFO208", "Master 2 - 2026/2027", "Master 2 — Réseaux & Systèmes Distribués (RSD)", ["C++", "MQTT", "LoRaWAN", "ESP32", "Kafka", "Kubernetes"], ["IoT Industriel", "Systèmes Distribués", "AgriTech"]),
    # Master 2 — Data Science (3)
    ("Syrine Lahmar [Fictif]", "syrine.lahmar@univ-pfe.dz", "2026INFO209", "Master 2 - 2026/2027", "Master 2 — Science des Données (Data Science)", ["Python", "Spark", "Airflow", "dbt", "PostgreSQL", "Power BI"], ["Data Engineering", "Big Data", "Business Intelligence"]),
    ("Billel Hamrouni [Fictif]", "billel.hamrouni@univ-pfe.dz", "2026INFO210", "Master 2 - 2026/2027", "Master 2 — Science des Données (Data Science)", ["Python", "XGBoost", "Prophet", "Pandas", "FastAPI", "Docker"], ["Séries Temporelles", "Smart Grid", "Prévision Energétique"]),
    ("Nourhane Taleb [Fictif]", "nourhane.taleb@univ-pfe.dz", "2026INFO211", "Master 2 - 2026/2027", "Master 2 — Science des Données (Data Science)", ["R", "Python", "BioPython", "Scikit-learn", "Plotly", "SQL"], ["Bioinformatique", "Analyse Génomique", "Santé Numérique"]),
    # Master 2 — Génie Logiciel (3)
    ("Ishak Boudiaf [Fictif]", "ishak.boudiaf@univ-pfe.dz", "2026INFO212", "Master 2 - 2026/2027", "Master 2 — Génie Logiciel (GL)", ["TypeScript", "React", "NestJS", "PostgreSQL", "Docker", "GitHub Actions"], ["Microservices", "Clean Architecture", "DevOps"]),
    ("Amina Ferhat [Fictif]", "amina.ferhat@univ-pfe.dz", "2026INFO213", "Master 2 - 2026/2027", "Master 2 — Génie Logiciel (GL)", ["Java", "Spring Boot", "Angular", "SonarQube", "JUnit", "Kubernetes"], ["Qualité Logicielle", "Tests Automatisés", "CI/CD"]),
    ("Yacine Khelil [Fictif]", "yacine.khelil@univ-pfe.dz", "2026INFO214", "Master 2 - 2026/2027", "Master 2 — Génie Logiciel (GL)", ["Flutter", "Dart", "Firebase", "GraphQL", "Node.js", "Figma"], ["Développement Mobile", "UX/UI", "EdTech"]),
    # Master 2 — SI (2)
    ("Kenza Brahami [Fictif]", "kenza.brahami@univ-pfe.dz", "2026INFO215", "Master 2 - 2026/2027", "Master 2 — Systèmes d’Information (SI)", ["Odoo", "Python", "PostgreSQL", "BPMN", "UML", "REST API"], ["ERP", "Transformation Digitale", "GovTech"]),
    ("Sofiane Merzougui [Fictif]", "sofiane.merzougui@univ-pfe.dz", "2026INFO216", "Master 2 - 2026/2027", "Master 2 — Systèmes d’Information (SI)", ["SQL", "Talend", "Power BI", "Python", "Oracle", "DAX"], ["Entrepôts de Données", "Décisionnel", "Gouvernance SI"]),
    # Licence 3 — ISIL (2)
    ("Dalia Gacem [Fictif]", "dalia.gacem@univ-pfe.dz", "2026INFO217", "Licence 3 - 2026/2027", "Licence 3 — ISIL (Ingénierie des SI et du Logiciel)", ["React", "TypeScript", "Tailwind CSS", "FastAPI", "PostgreSQL"], ["Développement Web", "UX/UI", "Applications Universitaires"]),
    ("Walid Mokhtari [Fictif]", "walid.mokhtari@univ-pfe.dz", "2026INFO218", "Licence 3 - 2026/2027", "Licence 3 — ISIL (Ingénierie des SI et du Logiciel)", ["Laravel", "PHP", "Vue.js", "MySQL", "Docker", "Git"], ["Génie Logiciel", "E-Commerce", "FinTech"]),
    # Licence 3 — SI (2)
    ("Ines Zerrouki [Fictif]", "ines.zerrouki@univ-pfe.dz", "2026INFO219", "Licence 3 - 2026/2027", "Licence 3 — SI (Systèmes d’Information)", ["Python", "Django", "SQL", "HTML/CSS", "Bootstrap", "UML"], ["Systèmes d'Information", "Santé", "Gestion Hospitalière"]),
    ("Riadh Benali [Fictif]", "riadh.benali@univ-pfe.dz", "2026INFO220", "Licence 3 - 2026/2027", "Licence 3 — SI (Systèmes d’Information)", ["Java", "Spring Boot", "MySQL", "React", "REST API"], ["Logistique", "Suivi de Stocks", "Applications de Gestion"]),
    ("Lamis Bouzid [Fictif]", "lamis.bouzid@univ-pfe.dz", "2026INFO221", "Master 2 - 2026/2027", "Master 2 — Intelligence Artificielle (IA)", ["Python", "PyTorch", "ONNX", "FastAPI", "Docker"], ["Edge AI", "Vision par Ordinateur", "IA Médicale"]),
    ("Nassim Khelfaoui [Fictif]", "nassim.khelfaoui@univ-pfe.dz", "2026INFO222", "Licence 3 - 2026/2027", "Licence 3 — ISIL (Ingénierie des SI et du Logiciel)", ["TypeScript", "Next.js", "PostgreSQL", "Tailwind CSS", "Git"], ["Développement Web", "GovTech", "UX/UI"]),
]

NEW_TOPICS = [
    ("Assistant juridique et administratif universitaire par RAG hors-ligne (Arabe/Français)", "Conception d'un assistant RAG local capable de répondre aux règlements LMD et arrêtés ministériels en arabe et français avec citations exactes des articles.", "Traitement Automatique du Langage", ["NLP", "RAG", "LLM", "Embeddings"], ["Python", "FastAPI", "FAISS", "HuggingFace"], "Prototype RAG évalué sur 200 questions réelles avec taux de fidélité > 90%.", "Avancé", "Destiné à : Master 2 IA (master2_ia)"),
    ("Détection temps réel des maladies des cultures par drone et Edge AI (AgriTech)", "Déploiement d'un modèle léger de vision par ordinateur sur Raspberry Pi / Jetson pour détecter précocement le mildiou et le stress hydrique sur parcelles agricoles.", "Vision par Ordinateur", ["Computer Vision", "Edge AI", "Deep Learning"], ["Python", "PyTorch", "YOLOv8", "ONNX", "OpenCV"], "Modèle quantifié < 15 Mo atteignant > 25 FPS sur carte embarquée.", "Avancé", "Destiné à : Master 2 IA, Master 2 RSD (master2_ia, master2_rsd)"),
    ("Plateforme SOC intelligente avec détection d'anomalies réseau et corrélation SIEM", "Mise en place d'une architecture de détection d'intrusions hybride combinant Suricata, Elastic SIEM et apprentissage non supervisé pour réduire les faux positifs.", "Cybersécurité", ["SIEM", "IDS/IPS", "Anomaly Detection"], ["Python", "Suricata", "Elasticsearch", "Docker"], "Tableau de bord d'alertes corrélées testé sur jeux de données CIC-IDS.", "Avancé", "Destiné à : Master 2 Sécurité (master2_sec)"),
    ("Protocole de signature électronique post-quantique pour diplômes universitaires", "Étude et implémentation d'un système de vérification cryptographique de diplômes résistant aux attaques quantiques (Dilithium / Kyber) avec QR Code hors-ligne.", "Cybersécurité", ["Cryptographie Post-Quantique", "PKI", "Sécurité Applicative"], ["Python", "C", "OpenSSL", "FastAPI"], "Service de signature et portail de vérification instantanée des attestations.", "Recherche", "Destiné à : Master 2 Sécurité (master2_sec)"),
    ("Jumeau numérique (Digital Twin) pour l'optimisation énergétique d'un campus universitaire", "Collecte de capteurs IoT simulés (température, éclairage, consommation électrique) via MQTT et prévision de pics énergétiques par séries temporelles.", "Systèmes Embarqués et IoT", ["IoT", "Digital Twin", "Time Series"], ["Python", "MQTT", "InfluxDB", "Grafana", "Docker"], "Tableau de bord temps réel et algorithme de réduction de consommation.", "Avancé", "Destiné à : Master 2 RSD, Master 2 Data Science (master2_rsd, master2_ds)"),
    ("Orchestration SDN adaptative pour priorisation du trafic télémédecine sur réseaux 5G", "Simulation Mininet/OpenFlow d'un contrôleur SDN intelligent garantissant une faible latence aux flux médicaux critiques sous congestion réseau.", "Réseaux et Télécommunications", ["SDN", "OpenFlow", "QoS", "5G"], ["Python", "Mininet", "Ryu", "Linux"], "Comparaison expérimentale de latence et perte de paquets sous charge.", "Avancé", "Destiné à : Master 2 RSD (master2_rsd)"),
    ("Pipeline Lakehouse Big Data pour l'analyse de la réussite académique LMD", "Construction d'un pipeline ETL/ELT moderne (Spark, Airflow, dbt) anonymisé permettant d'identifier les modules à fort taux d'échec et les facteurs de décrochage.", "Science des Données", ["Data Engineering", "Big Data", "Analytics"], ["Python", "Apache Spark", "Airflow", "PostgreSQL", "Power BI"], "Entrepôt analytique complet et tableaux de bord décisionnels.", "Avancé", "Destiné à : Master 2 Data Science (master2_ds)"),
    ("Analyse bioinformatique de variants génétiques par apprentissage automatique explicable", "Classification de variants pathogènes à partir de bases publiques (ClinVar) avec explications SHAP compréhensibles par les chercheurs biologistes.", "Science des Données", ["Bioinformatique", "Machine Learning", "Explainable AI"], ["Python", "BioPython", "XGBoost", "SHAP", "Streamlit"], "Pipeline reproductible et interface web d'exploration des variants.", "Recherche", "Destiné à : Master 2 Data Science, Master 2 IA (master2_ds, master2_ia)"),
    ("Plateforme DevSecOps automatisée pour l'audit continu des microservices universitaires", "Intégration SAST, DAST, scan de conteneurs Trivy et politiques OPA dans une chaîne CI/CD GitHub Actions / Kubernetes avec scoring de sécurité.", "Cloud Computing", ["DevSecOps", "CI/CD", "Sécurité Cloud", "Microservices"], ["Docker", "Kubernetes", "Terraform", "Trivy", "GitHub Actions"], "Pipeline clé en main bloquant automatiquement les vulnérabilités critiques.", "Avancé", "Destiné à : Master 2 GL, Master 2 Sécurité (master2_gl, master2_sec)"),
    ("Moteur de tests automatisés et d'analyse de qualité logicielle pour projets étudiants", "Développement d'une plateforme d'évaluation continue analysant couverture de tests, dette technique, complexité cyclomatique et respect Clean Architecture.", "Génie Logiciel", ["Qualité Logicielle", "Tests Automatisés", "Analyse Statique"], ["TypeScript", "React", "FastAPI", "SonarQube", "Docker"], "Portail enseignant générant automatiquement un rapport qualité par dépôt Git.", "Intermédiaire", "Destiné à : Master 2 GL, Licence 3 ISIL (master2_gl, licence3_isil)"),
    ("Application mobile EdTech hors-ligne avec révision espacée adaptative (Algérie LMD)", "Application cross-platform Flutter permettant aux étudiants de réviser leurs modules informatiques sans connexion avec algorithme adaptatif SM-2 et quiz générés.", "Développement Mobile", ["Mobile", "Offline-First", "EdTech"], ["Flutter", "Dart", "SQLite", "FastAPI"], "Application Android/Web fonctionnelle avec synchronisation différée.", "Intermédiaire", "Destiné à : Licence 3 ISIL, Master 2 GL (licence3_isil, master2_gl)"),
    ("Traçabilité Blockchain de la chaîne du froid pharmaceutique (Smart Contracts)", "Architecture Ethereum/Hyperledger enregistrant automatiquement les relevés de température des vaccins et médicaments avec alertes immuables en cas de rupture.", "Blockchain", ["Blockchain", "Smart Contracts", "Supply Chain"], ["Solidity", "Node.js", "React", "PostgreSQL", "Docker"], "DApp complète avec simulation de capteurs et audit de traçabilité.", "Avancé", "Destiné à : Master 2 Sécurité, Master 2 GL (master2_sec, master2_gl)"),
    ("Module ERP Open-Source (Odoo) pour la gestion intégrée des laboratoires de recherche", "Conception d'un module Odoo gérant équipements scientifiques, réservations, budgets de projets PRFU, publications et stocks de consommables.", "Systèmes d'Information", ["ERP", "Odoo", "Modélisation SI", "BPMN"], ["Python", "Odoo", "PostgreSQL", "XML"], "Module installable avec workflows de validation et tableaux de bord.", "Intermédiaire", "Destiné à : Master 2 SI, Licence 3 SI (master2_si, licence3_si)"),
    ("Portail GovTech de dématérialisation des demandes administratives étudiantes", "Système complet de suivi de dossiers (relevés, conventions de stage, transferts) avec workflow paramétrable, notifications temps réel et signature QR.", "Développement Web", ["Full-Stack", "Workflow", "GovTech"], ["React", "TypeScript", "FastAPI", "PostgreSQL"], "Plateforme déployable réduisant les délais de traitement de 80%.", "Intermédiaire", "Destiné à : Licence 3 ISIL, Licence 3 SI (licence3_isil, licence3_si)"),
    ("Optimisation mathématique des emplois du temps d'examens universitaires (CP-SAT)", "Modélisation par programmation par contraintes pour planifier examens, surveillants et amphithéâtres sans conflit étudiant ni surcharge enseignante.", "Optimisation et Recherche Opérationnelle", ["Optimisation Combinatoire", "CP-SAT", "Algorithmique"], ["Python", "OR-Tools", "FastAPI", "React"], "Solveur interactif avec diagnostic d'infaisabilité et export PDF/CSV.", "Avancé", "Destiné à : Master 2 IA, Master 2 GL (master2_ia, master2_gl)"),
    ("Plateforme FinTech de détection de fraude bancaire par graphes et Machine Learning", "Analyse de réseaux de transactions financières pour repérer les schémas de fraude coordonnée (anneaux de fraude) via Graph Neural Networks / XGBoost.", "Intelligence Artificielle", ["Graph ML", "FinTech", "Fraud Detection"], ["Python", "PyTorch Geometric", "Scikit-learn", "FastAPI"], "Benchmark comparatif et API temps réel de scoring de risque.", "Avancé", "Destiné à : Master 2 IA, Master 2 Data Science (master2_ia, master2_ds)"),
    ("Système de gestion hospitalière et prise de rendez-vous intelligente (Santé Numérique)", "Conception d'un SI médical gérant dossiers patients, triage des urgences, planning des médecins et gestion de pharmacie interne.", "Systèmes d'Information", ["SI Santé", "Bases de Données", "UML"], ["Python", "Django", "PostgreSQL", "React"], "Application complète conforme aux bonnes pratiques de confidentialité.", "Intermédiaire", "Destiné à : Licence 3 SI, Master 2 SI (licence3_si, master2_si)"),
    ("Robotique autonome de cartographie intérieure (SLAM) sous ROS2 et simulation Gazebo", "Développement d'un module de navigation autonome et d'évitement d'obstacles pour robot mobile de livraison hospitalière en environnement simulé.", "Systèmes Embarqués et IoT", ["Robotique", "ROS2", "SLAM", "Navigation Autonome"], ["C++", "Python", "ROS2", "Gazebo", "Linux"], "Simulation complète avec métriques de précision de trajectoire.", "Recherche", "Destiné à : Master 2 RSD, Master 2 IA (master2_rsd, master2_ia)"),
    ("Application de réalité augmentée WebXR pour la visite interactive du campus universitaire", "Expérience web mobile guidant les nouveaux étudiants dans les blocs, laboratoires et amphithéâtres avec fiches pédagogiques superposées.", "Développement Web", ["WebXR", "3D", "UX/UI", "Frontend"], ["TypeScript", "React", "Three.js", "Tailwind CSS"], "WebApp responsive testable sur smartphone sans installation.", "Intermédiaire", "Destiné à : Licence 3 ISIL (licence3_isil)"),
    ("Système décisionnel BI de pilotage logistique et prévision de rupture de stocks", "Création d'un entrepôt de données et d'un tableau de bord prédictif pour anticiper les ruptures de stock dans une entreprise algérienne de distribution.", "Systèmes d'Information", ["Business Intelligence", "ETL", "Prévision"], ["SQL", "Python", "Power BI", "PostgreSQL"], "Tableau de bord KPI et modèle de réapprovisionnement automatique.", "Intermédiaire", "Destiné à : Licence 3 SI, Master 2 SI (licence3_si, master2_si)"),
]

NEW_PROJECTS = [
    ("hiba.belkacem@univ-pfe.dz", "Assistant RAG bilingue Arabe/Français pour l'orientation académique LMD", "Conception d'un moteur RAG hors-ligne en Python et FastAPI combinant recherche hybride BM25 + embeddings multilingues pour répondre aux questions réglementaires des étudiants.", "Traitement Automatique du Langage", "RAG & NLP Bilingue", ["NLP", "RAG", "LLM", "Embeddings"], ["Python", "FastAPI", "HuggingFace"], ["LLM", "NLP Arabe"]),
    ("zinedine.boukhalfa@univ-pfe.dz", "Détection intelligente d'intrusions réseau hybride SIEM + Machine Learning", "Architecture de supervision sécurité associant Suricata, Elastic SIEM et détection d'anomalies non supervisée sur trafic d'entreprise.", "Cybersécurité", "Détection d'Intrusions", ["SIEM", "IDS/IPS", "Anomaly Detection"], ["Python", "Suricata", "Docker"], ["Cybersécurité", "SOC"]),
    ("syrine.lahmar@univ-pfe.dz", "Plateforme Lakehouse anonymisée d'analyse du parcours étudiant LMD", "Pipeline Spark + Airflow + dbt consolidant les résultats semestriels anonymisés pour détecter les facteurs de décrochage universitaire.", "Science des Données", "Data Engineering & BI", ["Data Engineering", "Big Data", "Analytics"], ["Python", "Spark", "Airflow", "PostgreSQL"], ["Big Data", "Business Intelligence"]),
    ("ishak.boudiaf@univ-pfe.dz", "Plateforme CI/CD d'évaluation automatisée de la qualité logicielle des PFE", "Outil microservices analysant automatiquement la qualité de code, les tests unitaires et la sécurité des dépôts étudiants.", "Génie Logiciel", "Qualité Logicielle & DevOps", ["Microservices", "CI/CD", "Clean Architecture"], ["TypeScript", "React", "NestJS", "Docker"], ["DevOps", "Qualité Logicielle"]),
    ("wissam.chergui@univ-pfe.dz", "Contrôleur SDN adaptatif pour flux télémédecine critiques sur réseaux 5G", "Simulation Mininet d'un routage dynamique garantissant la qualité de service (QoS) des flux médicaux temps réel.", "Réseaux et Télécommunications", "SDN & 5G", ["SDN", "OpenFlow", "QoS"], ["Python", "Mininet", "Linux"], ["Réseaux 5G", "SDN/NFV"]),
    ("dalia.gacem@univ-pfe.dz", "Portail web moderne de dématérialisation des conventions de stage L3/M2", "Application web full-stack avec génération PDF, QR code de vérification et suivi en temps réel des signatures départementales.", "Développement Web", "GovTech Universitaire", ["Full-Stack", "Workflow", "UX/UI"], ["React", "TypeScript", "FastAPI", "PostgreSQL"], ["Développement Web", "Applications Universitaires"]),
]


def main() -> None:
    db = SessionLocal()
    try:
        dept = db.query(Department).first()
        if not dept:
            raise RuntimeError("Department not found — seed DB first.")

        pw_hash = hash_password("Student123!")
        added_students = 0
        for full_name, email, mat, year, spec, skills, research in NEW_STUDENTS:
            if db.query(User).filter(User.email == email).first():
                continue
            if db.query(Student).filter(Student.student_number == mat).first():
                continue
            u = User(
                full_name=full_name,
                email=email,
                password_hash=pw_hash,
                role=UserRole.STUDENT.value,
                is_active=True,
            )
            db.add(u)
            db.flush()
            db.add(
                Student(
                    user_id=u.id,
                    student_number=mat,
                    department_id=dept.id,
                    academic_year=year,
                    specialization=spec,
                    technical_skills=skills,
                    research_interests=research,
                    profile_visibility=ProjectVisibility.PUBLIC.value,
                    bio=f"Étudiant(e) en {spec}, passionné(e) par {', '.join(research[:2])}.",
                )
            )
            added_students += 1
        db.commit()

        # Assign new topics to domain-matching professors evenly
        profs = db.query(Professor).order_by(Professor.id).all()
        added_topics = 0
        for idx, (title, desc, dom, skills, tech, obj, diff, profile_str) in enumerate(NEW_TOPICS):
            if db.query(ProjectTopic).filter(ProjectTopic.title == title).first():
                continue
            dom_low = dom.lower()
            matching_profs = [
                p
                for p in profs
                if any(dom_low in d.lower() or d.lower() in dom_low for d in (p.domains or []))
            ]
            chosen_prof = (matching_profs or profs)[idx % len(matching_profs or profs)]
            db.add(
                ProjectTopic(
                    professor_id=chosen_prof.id,
                    title=title,
                    description=desc,
                    domain=dom,
                    required_skills=skills,
                    required_technologies=tech,
                    expected_objectives=obj,
                    difficulty_level=diff,
                    preferred_student_profile=profile_str,
                    available_capacity=2,
                    status=TopicStatus.OPEN.value,
                )
            )
            added_topics += 1
        db.commit()

        # Add 6 new diverse student projects (awaiting supervisor — great for Matching IA & Allocation!)
        added_projects = 0
        for email, title, desc, dom, sub, skills, tech, research in NEW_PROJECTS:
            u = db.query(User).filter(User.email == email).first()
            if not u:
                continue
            st = db.query(Student).filter(Student.user_id == u.id).first()
            if not st:
                continue
            if db.query(Project).filter(Project.student_id == st.id).first():
                continue
            db.add(
                Project(
                    student_id=st.id,
                    title=title,
                    description=desc,
                    domain=dom,
                    subdomain=sub,
                    extracted_skills=skills,
                    preferred_technologies=tech,
                    research_interests=research,
                    project_type=ProjectType.INDIVIDUAL.value,
                    visibility=ProjectVisibility.PUBLIC.value,
                    status=ProjectStatus.SUBMITTED.value,
                    defense_eligible=False,
                )
            )
            added_projects += 1
        db.commit()

        total_st = db.query(Student).count()
        total_pr = db.query(Professor).count()
        total_tp = db.query(ProjectTopic).count()
        total_pj = db.query(Project).count()
        print(
            f"WAVE2_OK: +{added_students} students (total={total_st}), "
            f"+{added_topics} topics (total={total_tp}), "
            f"+{added_projects} projects (total={total_pj}), professors={total_pr}"
        )
    finally:
        db.close()


if __name__ == "__main__":
    main()
