"""Idempotent rich dataset expansion for PFE CONNECT (100% pseudonymized / synthetic data).

Adds on top of the base seeded database:
- +20 fictional professors across emerging & classical CS domains (50 -> 70 total)
- +40 fictional students across all 8 Algerian LMD tracks (20 -> 60 total)
- +25 diverse PFE projects with 7-stage milestones, tasks, and comments (15 -> 40 total)
- +40 diverse open PFE topics (120 -> 160 total)

Usage:
    cd backend
    .venv\\Scripts\\python.exe -m scripts.expand_rich_dataset
"""
from __future__ import annotations

from datetime import date
from typing import Dict, List, Tuple

from sqlalchemy.orm import Session

from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.domain.enums import (
    MilestoneStatus,
    ProjectStatus,
    ProjectType,
    ProjectVisibility,
    TopicStatus,
    UserRole,
)
from app.models.entities import (
    Department,
    Professor,
    Project,
    ProjectComment,
    ProjectMilestone,
    ProjectTask,
    ProjectTopic,
    Student,
    User,
)
from scripts.seed import DEMO_PROF_PASSWORD, DEMO_STUDENT_PASSWORD

EXTRA_PROFESSORS: List[dict] = [
    {
        "full_name": "Pr. Abdelaziz Ferhani [Fictif]",
        "email": "abdelaziz.ferhani@univ-pfe.dz",
        "grade": "Professeur",
        "specialization": "IA Générative, Modèles de Langage (LLM) & Systèmes RAG",
        "domains": ["Intelligence Artificielle", "Traitement Automatique du Langage"],
        "skills": ["LLM", "RAG", "Transformers", "NLP", "Deep Learning", "Prompt Engineering"],
        "languages": ["Python"],
        "frameworks": ["PyTorch", "Hugging Face", "FastAPI", "LangChain"],
        "research": ["RAG Souverain", "LLM Légers Quantifiés", "NLP Arabe & Français"],
        "experience": "Spécialiste des architectures RAG hors-ligne et de la quantification de modèles de langage pour environnements académiques sans GPU.",
        "history": ["Assistant RAG hors-ligne pour règlements universitaires (2025)", "Quantification 4-bit de modèles francophones sur CPU (2024)"],
        "max_sup": 4,
        "max_jury": 6,
    },
    {
        "full_name": "Dr. Meriem Kaddouri [Fictif]",
        "email": "meriem.kaddouri@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "Bioinformatique, Génomique & IA pour la Santé",
        "domains": ["Bioinformatique", "Science des Données", "Intelligence Artificielle"],
        "skills": ["Bioinformatics", "Machine Learning", "Data Analysis", "Deep Learning", "Statistics"],
        "languages": ["Python", "R"],
        "frameworks": ["Scikit-learn", "PyTorch", "Pandas", "Biopython"],
        "research": ["Prédiction de structures protéiques", "Diagnostic génomique", "Medical AI"],
        "experience": "Chercheuse en bioinformatique computationnelle et apprentissage supervisé sur données omiques et cliniques.",
        "history": ["Classification de biomarqueurs cancéreux par forêts aléatoires (2025)"],
        "max_sup": 4,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Oussama Belkheir [Fictif]",
        "email": "oussama.belkheir@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "Robotique Autonome, Drones & SLAM",
        "domains": ["Robotique et Systèmes Autonomes", "Vision par Ordinateur", "Systèmes Embarqués et IoT"],
        "skills": ["ROS", "SLAM", "Computer Vision", "Embedded Systems", "Path Planning", "YOLO"],
        "languages": ["C++", "Python"],
        "frameworks": ["ROS2", "OpenCV", "Gazebo", "PyTorch"],
        "research": ["Navigation autonome par drones", "Fusion multi-capteurs", "Edge AI"],
        "experience": "Encadrement de projets de robotique mobile, cartographie SLAM et inspection agricole par drones autonomes.",
        "history": ["Navigation SLAM d'un robot mobile sous ROS2 (2025)", "Détection d'obstacles temps réel par caméra stéréo (2024)"],
        "max_sup": 3,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Soraya Benali [Fictif]",
        "email": "soraya.benali@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "Cryptographie Post-Quantique & Sécurité Matérielle",
        "domains": ["Cybersécurité", "Cryptographie"],
        "skills": ["Cryptography", "Post-Quantum Cryptography", "Network Security", "PKI", "Zero Trust"],
        "languages": ["C", "C++", "Python", "Rust"],
        "frameworks": ["OpenSSL", "Docker", "Linux"],
        "research": ["Algorithmes NIST Kyber/Dilithium", "Sécurité des protocoles TLS", "Cryptographie légère IoT"],
        "experience": "Travaux sur la transition vers la cryptographie post-quantique (ML-KEM, ML-DSA) et l'audit de protocoles sécurisés.",
        "history": ["Implémentation comparative de Kyber sur microcontrôleurs ARM (2025)"],
        "max_sup": 3,
        "max_jury": 5,
    },
    {
        "full_name": "Pr. Kamel Bouabdallah [Fictif]",
        "email": "kamel.bouabdallah@univ-pfe.dz",
        "grade": "Professeur",
        "specialization": "Villes Intelligentes, Jumeaux Numériques & IoT",
        "domains": ["Villes Intelligentes", "Systèmes Embarqués et IoT", "Réseaux et Télécommunications"],
        "skills": ["Digital Twin", "IoT", "MQTT", "LoRaWAN", "Smart Grid", "Sensors"],
        "languages": ["Python", "C++", "JavaScript"],
        "frameworks": ["Node-RED", "FastAPI", "InfluxDB", "Grafana"],
        "research": ["Jumeaux numériques urbains", "Optimisation du trafic routier", "Réseaux LPWAN"],
        "experience": "Responsable d'équipe Smart Cities & IoT urbain : télégestion d'éclairage public, qualité de l'air et mobilité.",
        "history": ["Jumeau numérique pour la gestion énergétique d'un campus (2025)"],
        "max_sup": 4,
        "max_jury": 6,
    },
    {
        "full_name": "Dr. Amel Ziani [Fictif]",
        "email": "amel.ziani@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "Réalité Virtuelle, Réalité Augmentée & Serious Games",
        "domains": ["Réalité Virtuelle et Jeux Vidéo", "Interaction Homme-Machine", "Infographie"],
        "skills": ["Unity", "VR/AR", "3D Modeling", "Computer Graphics", "UI/UX", "Gamification"],
        "languages": ["C#", "C++", "TypeScript"],
        "frameworks": ["Unity3D", "Unreal Engine", "Three.js", "WebXR"],
        "research": ["Serious Games éducatifs", "Rééducation motrice en VR", "Patrimoine numérique 3D"],
        "experience": "Conception d'environnements virtuels immersifs pour la formation médicale, l'architecture et l'apprentissage interactif.",
        "history": ["Laboratoire virtuel de chimie en WebXR (2025)", "Jeu sérieux d'apprentissage de l'algorithmique (2024)"],
        "max_sup": 4,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Bilal Saoudi [Fictif]",
        "email": "bilal.saoudi@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "FinTech, Détection de Fraude & Graphes de Connaissances",
        "domains": ["Science des Données", "Intelligence Artificielle", "Systèmes d'Information"],
        "skills": ["Graph Neural Networks", "Anomaly Detection", "Machine Learning", "SQL", "Data Engineering"],
        "languages": ["Python", "SQL", "Java"],
        "frameworks": ["PyTorch Geometric", "Neo4j", "Scikit-learn", "Apache Kafka"],
        "research": ["Détection de fraude bancaire par GNN", "Knowledge Graphs", "Scoring de crédit explicable"],
        "experience": "Spécialiste des bases de données orientées graphes et de la détection d'anomalies financières temps réel.",
        "history": ["Détection de transactions frauduleuses par GraphSAGE et Neo4j (2025)"],
        "max_sup": 3,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Hanane Mebarki [Fictif]",
        "email": "hanane.mebarki@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "EdTech, Apprentissage Adaptatif & Fouille de Données Éducatives",
        "domains": ["Technologies Éducatives (EdTech)", "Intelligence Artificielle", "Développement Web"],
        "skills": ["Recommender Systems", "Educational Data Mining", "Machine Learning", "React", "REST API"],
        "languages": ["Python", "TypeScript"],
        "frameworks": ["FastAPI", "React", "Scikit-learn", "PostgreSQL"],
        "research": ["Tuteurs intelligents", "Prédiction du décrochage universitaire", "Personnalisation pédagogique"],
        "experience": "Conception de plateformes d'apprentissage adaptatif et d'analytique pédagogique (Learning Analytics).",
        "history": ["Système de recommandation d'exercices adaptatifs pour L1 Informatique (2025)"],
        "max_sup": 4,
        "max_jury": 5,
    },
    {
        "full_name": "Pr. Djamel Eddine Lakhal [Fictif]",
        "email": "djamel.lakhal@univ-pfe.dz",
        "grade": "Professeur",
        "specialization": "Calcul Haute Performance (HPC), GPU & Parallélisme",
        "domains": ["Calcul Haute Performance", "Systèmes Distribués", "Intelligence Artificielle"],
        "skills": ["CUDA", "OpenMP", "MPI", "Parallel Computing", "Algorithms", "Performance Optimization"],
        "languages": ["C", "C++", "Python"],
        "frameworks": ["CUDA", "OpenCL", "Slurm", "PyTorch"],
        "research": ["Accélération GPU de simulations physiques", "Calcul distribué hybride", "Green HPC"],
        "experience": "Directeur d'équipe HPC : parallélisation d'algorithmes scientifiques et optimisation mémoire sur architectures multi-cœurs.",
        "history": ["Parallélisation hybride MPI/OpenMP d'un solveur de graphes massifs (2025)"],
        "max_sup": 3,
        "max_jury": 6,
    },
    {
        "full_name": "Dr. Lynda Khelifa [Fictif]",
        "email": "lynda.khelifa@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "Forensique Numérique, Threat Intelligence & SOC",
        "domains": ["Cybersécurité", "Réseaux et Télécommunications"],
        "skills": ["Digital Forensics", "SIEM", "Malware Analysis", "Incident Response", "Network Security"],
        "languages": ["Python", "Bash", "C"],
        "frameworks": ["Wazuh", "ELK Stack", "Wireshark", "YARA"],
        "research": ["Analyse comportementale de ransomwares", "Automatisation SOC (SOAR)", "Cyber Threat Intelligence"],
        "experience": "Experte en réponse aux incidents, corrélation SIEM et analyse forensique de systèmes Linux/Windows.",
        "history": ["Déploiement d'un mini-SOC open-source Wazuh + règles YARA (2025)"],
        "max_sup": 3,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Tarek Benamara [Fictif]",
        "email": "tarek.benamara@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "TinyML, Edge AI & Systèmes Temps Réel Embarqués",
        "domains": ["Systèmes Embarqués et IoT", "Intelligence Artificielle"],
        "skills": ["TinyML", "Edge AI", "Embedded Systems", "ESP32", "Signal Processing", "Deep Learning"],
        "languages": ["C", "C++", "Python"],
        "frameworks": ["TensorFlow Lite", "ONNX", "Arduino", "FreeRTOS"],
        "research": ["Inférence neuronale sur microcontrôleurs", "Maintenance prédictive industrielle", "Compression de modèles"],
        "experience": "Déploiement de réseaux de neurones ultra-légers (< 256 Ko) sur microcontrôleurs ESP32 et STM32.",
        "history": ["Détection acoustique d'anomalies moteur sur ESP32 avec TinyML (2025)"],
        "max_sup": 4,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Yasmine Bouchenak [Fictif]",
        "email": "yasmine.bouchenak@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "Méthodes Formelles, Vérification Logicielle & Compilateurs",
        "domains": ["Génie Logiciel", "Optimisation et Recherche Opérationnelle"],
        "skills": ["Formal Verification", "Compilers", "Static Analysis", "Testing", "Software Architecture"],
        "languages": ["Rust", "OCaml", "Java", "Python"],
        "frameworks": ["Z3 SMT", "LLVM", "JUnit", "GitHub Actions"],
        "research": ["Vérification de smart contracts par SMT", "Analyse statique de sécurité", "Génération automatique de tests"],
        "experience": "Spécialiste des méthodes formelles, solveurs SMT (Z3) et fiabilité des logiciels critiques.",
        "history": ["Vérification formelle de protocoles d'authentification avec Z3 (2025)"],
        "max_sup": 3,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Redouane Benameur [Fictif]",
        "email": "redouane.benameur@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "Cloud Native, FinOps, SRE & Architectures Microservices",
        "domains": ["Cloud Computing", "Génie Logiciel", "Réseaux et Télécommunications"],
        "skills": ["Kubernetes", "Docker", "Microservices", "CI/CD", "Observability", "Terraform"],
        "languages": ["Go", "Python", "TypeScript", "Bash"],
        "frameworks": ["Kubernetes", "Prometheus", "Grafana", "Helm", "FastAPI"],
        "research": ["Auto-scaling prédictif", "Green Cloud & FinOps", "Résilience Chaos Engineering"],
        "experience": "Architecture de plateformes cloud résilientes, pipelines GitOps et observabilité distribuée.",
        "history": ["Auto-scaling prédictif de microservices sur Kubernetes par séries temporelles (2025)"],
        "max_sup": 4,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Salima Djebli [Fictif]",
        "email": "salima.djebli@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "Santé Numérique, Interopérabilité HL7/FHIR & Dossier Patient",
        "domains": ["Systèmes d'Information", "Développement Web", "Cybersécurité"],
        "skills": ["HL7/FHIR", "REST API", "Database Design", "Security", "React", "PostgreSQL"],
        "languages": ["TypeScript", "Python", "SQL"],
        "frameworks": ["FastAPI", "React", "PostgreSQL", "Docker"],
        "research": ["Interopérabilité hospitalière", "Confidentialité des données de santé", "Télémédecine"],
        "experience": "Conception de systèmes d'information hospitaliers interopérables et sécurisés.",
        "history": ["Passerelle d'échange de dossiers patients conforme HL7 FHIR (2025)"],
        "max_sup": 4,
        "max_jury": 5,
    },
    {
        "full_name": "Pr. Mustapha Khelil [Fictif]",
        "email": "mustapha.khelil@univ-pfe.dz",
        "grade": "Professeur",
        "specialization": "Systèmes de Recommandation, Web Sémantique & Ontologies",
        "domains": ["Intelligence Artificielle", "Systèmes d'Information", "Science des Données"],
        "skills": ["Recommender Systems", "Semantic Web", "Ontologies", "Information Retrieval", "NLP"],
        "languages": ["Python", "Java", "SPARQL"],
        "frameworks": ["Scikit-learn", "RDFLib", "Neo4j", "FastAPI"],
        "research": ["Recommandation hybride explicable", "Ontologies académiques", "Recherche d'information"],
        "experience": "Plus de 15 ans de recherche sur les ontologies, graphes de connaissances et moteurs de recommandation.",
        "history": ["Moteur de recommandation hybride explicable pour ressources documentaires (2025)"],
        "max_sup": 4,
        "max_jury": 6,
    },
    {
        "full_name": "Dr. Nabila Charef [Fictif]",
        "email": "nabila.charef@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "Traitement de la Parole, Audio IA & Accessibilité",
        "domains": ["Intelligence Artificielle", "Traitement Automatique du Langage", "Développement Mobile"],
        "skills": ["Speech Recognition", "Deep Learning", "Audio Processing", "NLP", "Flutter"],
        "languages": ["Python", "Dart"],
        "frameworks": ["PyTorch", "Whisper", "Librosa", "Flutter"],
        "research": ["Reconnaissance vocale arabe/darija", "Synthèse vocale accessible", "Aides pour malvoyants"],
        "experience": "Développement de systèmes ASR légers et d'applications mobiles inclusives pour personnes en situation de handicap.",
        "history": ["Transcription vocale hors-ligne de cours universitaires avec Whisper-tiny (2025)"],
        "max_sup": 3,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Fethi Benyamina [Fictif]",
        "email": "fethi.benyamina@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "Agriculture Intelligente (AgriTech) & Télédétection Satellitaire",
        "domains": ["Vision par Ordinateur", "Systèmes Embarqués et IoT", "Science des Données"],
        "skills": ["Remote Sensing", "Computer Vision", "GIS", "IoT", "Machine Learning"],
        "languages": ["Python", "C++"],
        "frameworks": ["PyTorch", "OpenCV", "QGIS", "Scikit-learn"],
        "research": ["Analyse d'images Sentinel-2", "Détection de stress hydrique", "Agriculture de précision"],
        "experience": "Combinaison d'imagerie satellitaire et de capteurs terrain pour l'agriculture durable en zones semi-arides.",
        "history": ["Cartographie du stress hydrique par imagerie Sentinel-2 et CNN (2025)"],
        "max_sup": 3,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Zineb Rahal [Fictif]",
        "email": "zineb.rahal@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "Développement Mobile Multiplateforme, PWA & UX Design",
        "domains": ["Développement Mobile", "Développement Web", "Interaction Homme-Machine"],
        "skills": ["Flutter", "React Native", "UI/UX", "Mobile Development", "PWA", "REST API"],
        "languages": ["Dart", "TypeScript", "JavaScript"],
        "frameworks": ["Flutter", "React", "Tailwind CSS", "Firebase"],
        "research": ["Ergonomie mobile hors-ligne", "Accessibilité WCAG", "Design Systems"],
        "experience": "Encadrement de projets mobiles offline-first à fort impact social et éducatif.",
        "history": ["Application mobile offline-first de gestion de bibliothèque universitaire (2025)"],
        "max_sup": 4,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Sofiane Benkaci [Fictif]",
        "email": "sofiane.benkaci@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "Logistique Intelligente, Routage de Véhicules (VRP) & Métaheuristiques",
        "domains": ["Optimisation et Recherche Opérationnelle", "Science des Données"],
        "skills": ["OR-Tools", "Operations Research", "Metaheuristics", "Algorithms", "Scheduling", "VRP"],
        "languages": ["Python", "C++"],
        "frameworks": ["OR-Tools", "NetworkX", "NumPy", "FastAPI"],
        "research": ["Vehicle Routing Problem (VRP)", "Algorithmes génétiques", "Optimisation logistique urbaine"],
        "experience": "Résolution de problèmes combinatoires NP-difficiles par programmation par contraintes et métaheuristiques.",
        "history": ["Optimisation des tournées de transport universitaire par OR-Tools (2025)"],
        "max_sup": 4,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Lamia Haddadi [Fictif]",
        "email": "lamia.haddadi@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "ERP Open-Source, Gouvernance SI & Transformation Digitale",
        "domains": ["Systèmes d'Information", "Génie Logiciel", "Développement Web"],
        "skills": ["Odoo", "ERP", "PostgreSQL", "BPMN", "Software Architecture", "REST API"],
        "languages": ["Python", "SQL", "TypeScript"],
        "frameworks": ["Odoo", "FastAPI", "React", "PostgreSQL"],
        "research": ["Urbanisation des SI", "Process Mining", "Digitalisation administrative"],
        "experience": "Spécialiste ERP Odoo, modélisation BPMN et intégration de systèmes d'information d'entreprise et universitaires.",
        "history": ["Module Odoo de gestion des achats et inventaires de laboratoires (2025)"],
        "max_sup": 4,
        "max_jury": 5,
    },
]

# 40 diverse students across all 8 Algerian LMD tracks (5 per track!)
EXTRA_STUDENTS: List[Tuple[str, str, str, str, str, List[str], List[str]]] = [
    # Master 2 — Intelligence Artificielle (IA) (5)
    ("Aymen Bencherif [Fictif]", "aymen.bencherif@univ-pfe.dz", "2026INFO021", "Master 2 — Intelligence Artificielle (IA)", "Master 2 - 2026/2027", ["Python", "PyTorch", "LLM", "RAG", "FastAPI"], ["IA Générative", "NLP Arabe"]),
    ("Syrine Boudia [Fictif]", "syrine.boudia@univ-pfe.dz", "2026INFO022", "Master 2 — Intelligence Artificielle (IA)", "Master 2 - 2026/2027", ["Python", "Computer Vision", "YOLO", "OpenCV", "Deep Learning"], ["Vision par Ordinateur", "AgriTech"]),
    ("Nassim Khelfaoui [Fictif]", "nassim.khelfaoui@univ-pfe.dz", "2026INFO023", "Master 2 — Intelligence Artificielle (IA)", "Master 2 - 2026/2027", ["Python", "PyTorch", "Speech Recognition", "NLP", "Whisper"], ["Traitement de la Parole", "Accessibilité"]),
    ("Feriel Meziani [Fictif]", "feriel.meziani@univ-pfe.dz", "2026INFO024", "Master 2 — Intelligence Artificielle (IA)", "Master 2 - 2026/2027", ["Python", "Scikit-learn", "Explainable AI", "Deep Learning", "Pandas"], ["Medical AI", "Trustworthy AI"]),
    ("Zaki Boualem [Fictif]", "zaki.boualem@univ-pfe.dz", "2026INFO025", "Master 2 — Intelligence Artificielle (IA)", "Master 2 - 2026/2027", ["Python", "ROS", "OpenCV", "Reinforcement Learning", "C++"], ["Robotique", "Drones Autonomes"]),
    # Master 2 — Sécurité Informatique (5)
    ("Ilyes Mokrani [Fictif]", "ilyes.mokrani@univ-pfe.dz", "2026INFO026", "Master 2 — Sécurité Informatique", "Master 2 - 2026/2027", ["Python", "SIEM", "Wazuh", "Linux", "Network Security"], ["SOC", "Threat Intelligence"]),
    ("Rima Tebboune [Fictif]", "rima.tebboune@univ-pfe.dz", "2026INFO027", "Master 2 — Sécurité Informatique", "Master 2 - 2026/2027", ["C", "Rust", "Cryptography", "OpenSSL", "Linux"], ["Cryptographie Post-Quantique", "TLS"]),
    ("Houssem Bouziane [Fictif]", "houssem.bouziane@univ-pfe.dz", "2026INFO028", "Master 2 — Sécurité Informatique", "Master 2 - 2026/2027", ["Python", "Penetration Testing", "Docker", "REST API", "Bash"], ["Sécurité API", "Audit Web"]),
    ("Wissam Gharbi [Fictif]", "wissam.gharbi@univ-pfe.dz", "2026INFO029", "Master 2 — Sécurité Informatique", "Master 2 - 2026/2027", ["Solidity", "Python", "Formal Verification", "Z3 SMT", "Blockchain"], ["Smart Contracts", "Vérification Formelle"]),
    ("Taha Benyoussef [Fictif]", "taha.benyoussef@univ-pfe.dz", "2026INFO030", "Master 2 — Sécurité Informatique", "Master 2 - 2026/2027", ["Python", "Digital Forensics", "Wireshark", "YARA", "Linux"], ["Forensique", "Malware Analysis"]),
    # Master 2 — Réseaux & Systèmes Distribués (RSD) (5)
    ("Abderrahmane Chikhi [Fictif]", "abderrahmane.chikhi@univ-pfe.dz", "2026INFO031", "Master 2 — Réseaux & Systèmes Distribués (RSD)", "Master 2 - 2026/2027", ["Go", "Kubernetes", "Docker", "Prometheus", "Terraform"], ["Cloud Native", "SRE"]),
    ("Nesrine Boughanem [Fictif]", "nesrine.boughanem@univ-pfe.dz", "2026INFO032", "Master 2 — Réseaux & Systèmes Distribués (RSD)", "Master 2 - 2026/2027", ["C++", "ESP32", "MQTT", "LoRaWAN", "TinyML"], ["Villes Intelligentes", "Edge AI"]),
    ("Sami Khelil [Fictif]", "sami.khelil@univ-pfe.dz", "2026INFO033", "Master 2 — Réseaux & Systèmes Distribués (RSD)", "Master 2 - 2026/2027", ["C", "C++", "MPI", "OpenMP", "Linux"], ["Calcul Haute Performance", "Systèmes Distribués"]),
    ("Meryem Toumi [Fictif]", "meryem.toumi@univ-pfe.dz", "2026INFO034", "Master 2 — Réseaux & Systèmes Distribués (RSD)", "Master 2 - 2026/2027", ["Python", "SDN", "Mininet", "QoS", "Docker"], ["Réseaux 5G", "Routage Intelligent"]),
    ("Farouk Mansouri [Fictif]", "farouk.mansouri@univ-pfe.dz", "2026INFO035", "Master 2 — Réseaux & Systèmes Distribués (RSD)", "Master 2 - 2026/2027", ["C++", "FreeRTOS", "ESP32", "IoT", "TensorFlow Lite"], ["Maintenance Prédictive", "IoT Industriel"]),
    # Master 2 — Science des Données (Data Science) (5)
    ("Dounia Zeroual [Fictif]", "dounia.zeroual@univ-pfe.dz", "2026INFO036", "Master 2 — Science des Données (Data Science)", "Master 2 - 2026/2027", ["Python", "R", "Bioinformatics", "Scikit-learn", "Pandas"], ["Bioinformatique", "Santé"]),
    ("Khalil Benmerad [Fictif]", "khalil.benmerad@univ-pfe.dz", "2026INFO037", "Master 2 — Science des Données (Data Science)", "Master 2 - 2026/2027", ["Python", "Neo4j", "Graph Neural Networks", "SQL", "PyTorch"], ["FinTech", "Détection de Fraude"]),
    ("Asma Boutaleb [Fictif]", "asma.boutaleb@univ-pfe.dz", "2026INFO038", "Master 2 — Science des Données (Data Science)", "Master 2 - 2026/2027", ["Python", "Apache Spark", "Kafka", "SQL", "Machine Learning"], ["Big Data", "Time Series"]),
    ("Yacine Merzougui [Fictif]", "yacine.merzougui@univ-pfe.dz", "2026INFO039", "Master 2 — Science des Données (Data Science)", "Master 2 - 2026/2027", ["Python", "GIS", "QGIS", "OpenCV", "Scikit-learn"], ["Télédétection", "AgriTech"]),
    ("Ikram Bellili [Fictif]", "ikram.bellili@univ-pfe.dz", "2026INFO040", "Master 2 — Science des Données (Data Science)", "Master 2 - 2026/2027", ["Python", "Recommender Systems", "NLP", "FastAPI", "SQL"], ["EdTech", "Learning Analytics"]),
    # Master 2 — Génie Logiciel (GL) (5)
    ("Oussama Hachemi [Fictif]", "oussama.hachemi@univ-pfe.dz", "2026INFO041", "Master 2 — Génie Logiciel (GL)", "Master 2 - 2026/2027", ["Java", "Spring Boot", "React", "Docker", "CI/CD"], ["Microservices", "Qualité Logicielle"]),
    ("Malak Bendjebbar [Fictif]", "malak.bendjebbar@univ-pfe.dz", "2026INFO042", "Master 2 — Génie Logiciel (GL)", "Master 2 - 2026/2027", ["TypeScript", "React", "FastAPI", "PostgreSQL", "Testing"], ["Architectures Web", "Clean Architecture"]),
    ("Reda Boukhelifa [Fictif]", "reda.boukhelifa@univ-pfe.dz", "2026INFO043", "Master 2 — Génie Logiciel (GL)", "Master 2 - 2026/2027", ["Rust", "Python", "Static Analysis", "Z3 SMT", "Testing"], ["Vérification Formelle", "Compilateurs"]),
    ("Celia Amara [Fictif]", "celia.amara@univ-pfe.dz", "2026INFO044", "Master 2 — Génie Logiciel (GL)", "Master 2 - 2026/2027", ["C#", "Unity", "TypeScript", "Three.js", "UI/UX"], ["Serious Games", "WebXR"]),
    ("Billel Aissaoui [Fictif]", "billel.aissaoui@univ-pfe.dz", "2026INFO045", "Master 2 — Génie Logiciel (GL)", "Master 2 - 2026/2027", ["Dart", "Flutter", "TypeScript", "REST API", "PostgreSQL"], ["Mobile Offline-First", "Accessibilité"]),
    # Master 2 — Systèmes d'Information (SI) (5)
    ("Nourhane Kaci [Fictif]", "nourhane.kaci@univ-pfe.dz", "2026INFO046", "Master 2 — Systèmes d'Information (SI)", "Master 2 - 2026/2027", ["Python", "Odoo", "PostgreSQL", "BPMN", "SQL"], ["ERP", "Transformation Digitale"]),
    ("Hamza Boudjemline [Fictif]", "hamza.boudjemline@univ-pfe.dz", "2026INFO047", "Master 2 — Systèmes d'Information (SI)", "Master 2 - 2026/2027", ["Python", "OR-Tools", "Algorithms", "FastAPI", "SQL"], ["Logistique VRP", "Recherche Opérationnelle"]),
    ("Sonia Belaidi [Fictif]", "sonia.belaidi@univ-pfe.dz", "2026INFO048", "Master 2 — Systèmes d'Information (SI)", "Master 2 - 2026/2027", ["TypeScript", "React", "HL7/FHIR", "FastAPI", "PostgreSQL"], ["Santé Numérique", "Interopérabilité"]),
    ("Mehdi Ghezali [Fictif]", "mehdi.ghezali@univ-pfe.dz", "2026INFO049", "Master 2 — Systèmes d'Information (SI)", "Master 2 - 2026/2027", ["Python", "RDFLib", "Neo4j", "SPARQL", "Ontologies"], ["Web Sémantique", "Systèmes de Recommandation"]),
    ("Amina Laroui [Fictif]", "amina.laroui@univ-pfe.dz", "2026INFO050", "Master 2 — Systèmes d'Information (SI)", "Master 2 - 2026/2027", ["Python", "SQL", "Power BI", "ETL", "FastAPI"], ["Business Intelligence", "Gouvernance SI"]),
    # Licence 3 — ISIL (5)
    ("Anes Bouzid [Fictif]", "anes.bouzid@univ-pfe.dz", "2026INFO051", "Licence 3 — ISIL", "Licence 3 - 2026/2027", ["TypeScript", "React", "Node.js", "PostgreSQL"], ["Développement Web", "UX Design"]),
    ("Marwa Benali [Fictif]", "marwa.benali@univ-pfe.dz", "2026INFO052", "Licence 3 — ISIL", "Licence 3 - 2026/2027", ["Dart", "Flutter", "Firebase", "UI/UX"], ["Développement Mobile", "EdTech"]),
    ("Idris Cherifi [Fictif]", "idris.cherifi@univ-pfe.dz", "2026INFO053", "Licence 3 — ISIL", "Licence 3 - 2026/2027", ["Python", "FastAPI", "React", "Docker"], ["Applications SaaS", "API REST"]),
    ("Lilia Medjdoub [Fictif]", "lilia.medjdoub@univ-pfe.dz", "2026INFO054", "Licence 3 — ISIL", "Licence 3 - 2026/2027", ["Java", "Spring Boot", "SQL", "React"], ["Gestion Scolaire", "Génie Logiciel"]),
    ("Rami Benmoussa [Fictif]", "rami.benmoussa@univ-pfe.dz", "2026INFO055", "Licence 3 — ISIL", "Licence 3 - 2026/2027", ["C#", "Unity", "JavaScript", "Three.js"], ["Serious Games", "3D Web"]),
    # Licence 3 — SI (5)
    ("Selma Khelifi [Fictif]", "selma.khelifi@univ-pfe.dz", "2026INFO056", "Licence 3 — SI", "Licence 3 - 2026/2027", ["Python", "SQL", "Odoo", "HTML/CSS"], ["ERP", "Gestion Administrative"]),
    ("Younes Bougherra [Fictif]", "younes.bougherra@univ-pfe.dz", "2026INFO057", "Licence 3 — SI", "Licence 3 - 2026/2027", ["Python", "Scikit-learn", "Pandas", "FastAPI"], ["Analyse de Données", "IA Légère"]),
    ("Hiba Rahmouni [Fictif]", "hiba.rahmouni@univ-pfe.dz", "2026INFO058", "Licence 3 — SI", "Licence 3 - 2026/2027", ["TypeScript", "React", "PostgreSQL", "REST API"], ["Portail Universitaire", "Systèmes d'Information"]),
    ("Adem Saadaoui [Fictif]", "adem.saadaoui@univ-pfe.dz", "2026INFO059", "Licence 3 — SI", "Licence 3 - 2026/2027", ["C++", "ESP32", "MQTT", "Python"], ["IoT Campus", "Capteurs"]),
    ("Ines Djebbar [Fictif]", "ines.djebbar@univ-pfe.dz", "2026INFO060", "Licence 3 — SI", "Licence 3 - 2026/2027", ["Python", "SQL", "React", "UI/UX"], ["Accessibilité", "Santé Numérique"]),
]

# 25 diverse PFE projects (leaving 15+ new students completely FREE for Mon Groupe testing!)
EXTRA_PROJECTS: List[dict] = [
    {
        "student_email": "aymen.bencherif@univ-pfe.dz",
        "supervisor_email": "abdelaziz.ferhani@univ-pfe.dz",
        "title": "Assistant RAG souverain hors-ligne pour règlements pédagogiques universitaires",
        "description": "Conception d'un moteur RAG léger fonctionnant sans GPU sur CPU pour interroger les arrêtés LMD, règlements d'examens et guides PFE avec citations vérifiées.",
        "domain": "Intelligence Artificielle",
        "subdomain": "Traitement Automatique du Langage",
        "skills": ["LLM", "RAG", "NLP", "Python", "FastAPI"],
        "tech": ["Python", "PyTorch", "Hugging Face", "FastAPI"],
        "research": ["RAG Souverain", "LLM Légers Quantifiés"],
        "status": ProjectStatus.READY_FOR_DEFENSE.value,
        "defense_eligible": True,
        "progress_stage": 6,
    },
    {
        "student_email": "syrine.boudia@univ-pfe.dz",
        "supervisor_email": "fethi.benyamina@univ-pfe.dz",
        "title": "Détection précoce des maladies foliaires par Vision par Ordinateur et drones",
        "description": "Classification d'images de cultures agricoles (oliviers et agrumes) via YOLOv8 léger et analyse multispectrale pour guider l'agriculture de précision.",
        "domain": "Vision par Ordinateur",
        "subdomain": "AgriTech",
        "skills": ["Computer Vision", "YOLO", "Deep Learning", "Remote Sensing"],
        "tech": ["Python", "PyTorch", "OpenCV"],
        "research": ["Agriculture de précision", "Détection d'objets"],
        "status": ProjectStatus.IN_PROGRESS.value,
        "defense_eligible": False,
        "progress_stage": 4,
    },
    {
        "student_email": "nassim.khelfaoui@univ-pfe.dz",
        "supervisor_email": "nabila.charef@univ-pfe.dz",
        "title": "Sous-titrage automatique hors-ligne de cours universitaires (Français / Arabe)",
        "description": "Pipeline de reconnaissance vocale légère basé sur Whisper-tiny quantifié pour rendre les amphithéâtres accessibles aux étudiants malentendants.",
        "domain": "Intelligence Artificielle",
        "subdomain": "Traitement de la Parole",
        "skills": ["Speech Recognition", "Audio Processing", "NLP", "Deep Learning"],
        "tech": ["Python", "PyTorch", "Whisper", "Flutter"],
        "research": ["Reconnaissance vocale arabe/darija", "Accessibilité"],
        "status": ProjectStatus.IN_PROGRESS.value,
        "defense_eligible": False,
        "progress_stage": 4,
    },
    {
        "student_email": "zaki.boualem@univ-pfe.dz",
        "supervisor_email": "oussama.belkheir@univ-pfe.dz",
        "title": "Navigation autonome SLAM d'un drone d'inspection en environnement intérieur",
        "description": "Système de cartographie 3D et évitement d'obstacles sous ROS2 et Gazebo combinant odométrie visuelle et planification de trajectoire temps réel.",
        "domain": "Robotique et Systèmes Autonomes",
        "subdomain": "Navigation Autonome",
        "skills": ["ROS", "SLAM", "Computer Vision", "Path Planning"],
        "tech": ["C++", "Python", "ROS2", "OpenCV"],
        "research": ["Navigation autonome par drones", "Fusion multi-capteurs"],
        "status": ProjectStatus.READY_FOR_DEFENSE.value,
        "defense_eligible": True,
        "progress_stage": 6,
    },
    {
        "student_email": "ilyes.mokrani@univ-pfe.dz",
        "supervisor_email": "lynda.khelifa@univ-pfe.dz",
        "title": "Mini-SOC open-source avec corrélation d'alertes Wazuh et règles YARA",
        "description": "Déploiement d'un centre opérationnel de sécurité léger pour réseau de campus détectant les comportements ransomware et mouvements latéraux.",
        "domain": "Cybersécurité",
        "subdomain": "SOC & Forensique",
        "skills": ["SIEM", "Digital Forensics", "Incident Response", "Network Security"],
        "tech": ["Python", "Wazuh", "ELK Stack", "YARA"],
        "research": ["Automatisation SOC (SOAR)", "Malware Analysis"],
        "status": ProjectStatus.READY_FOR_DEFENSE.value,
        "defense_eligible": True,
        "progress_stage": 6,
    },
    {
        "student_email": "rima.tebboune@univ-pfe.dz",
        "supervisor_email": "soraya.benali@univ-pfe.dz",
        "title": "Évaluation des performances de la cryptographie post-quantique ML-KEM sur TLS",
        "description": "Benchmark complet des algorithmes NIST Kyber et Dilithium intégrés dans OpenSSL pour sécuriser les échanges universitaires face à la menace quantique.",
        "domain": "Cybersécurité",
        "subdomain": "Cryptographie Post-Quantique",
        "skills": ["Cryptography", "Post-Quantum Cryptography", "PKI", "Network Security"],
        "tech": ["C", "Rust", "OpenSSL", "Python"],
        "research": ["Algorithmes NIST Kyber/Dilithium", "Sécurité TLS"],
        "status": ProjectStatus.IN_PROGRESS.value,
        "defense_eligible": False,
        "progress_stage": 5,
    },
    {
        "student_email": "houssem.bouziane@univ-pfe.dz",
        "supervisor_email": None,
        "title": "Scanner automatisé hors-ligne de vulnérabilités OWASP API Top 10",
        "description": "Outil d'audit de sécurité testant l'authentification JWT, le contrôle d'accès RBAC et les injections sur les API REST universitaires.",
        "domain": "Cybersécurité",
        "subdomain": "Sécurité Applicative",
        "skills": ["Penetration Testing", "Network Security", "REST API", "Docker"],
        "tech": ["Python", "FastAPI", "Docker"],
        "research": ["Audit de sécurité Web"],
        "status": ProjectStatus.SUBMITTED.value,
        "defense_eligible": False,
        "progress_stage": 0,
    },
    {
        "student_email": "abderrahmane.chikhi@univ-pfe.dz",
        "supervisor_email": "redouane.benameur@univ-pfe.dz",
        "title": "Auto-scaling prédictif et observabilité FinOps pour clusters Kubernetes",
        "description": "Prévision de charge des microservices par séries temporelles et pilotage automatique Kubernetes afin de réduire la consommation énergétique.",
        "domain": "Cloud Computing",
        "subdomain": "Cloud Native & SRE",
        "skills": ["Kubernetes", "Docker", "Observability", "Microservices", "Terraform"],
        "tech": ["Go", "Kubernetes", "Prometheus", "Grafana"],
        "research": ["Auto-scaling prédictif", "Green Cloud & FinOps"],
        "status": ProjectStatus.READY_FOR_DEFENSE.value,
        "defense_eligible": True,
        "progress_stage": 6,
    },
    {
        "student_email": "nesrine.boughanem@univ-pfe.dz",
        "supervisor_email": "kamel.bouabdallah@univ-pfe.dz",
        "title": "Jumeau numérique IoT pour le suivi énergétique et thermique des salles de TP",
        "description": "Réseau de capteurs LoRaWAN/MQTT couplé à un tableau de bord temps réel pour optimiser le chauffage, la climatisation et l'éclairage du département.",
        "domain": "Villes Intelligentes",
        "subdomain": "Jumeaux Numériques",
        "skills": ["Digital Twin", "IoT", "MQTT", "LoRaWAN", "Sensors"],
        "tech": ["Python", "C++", "InfluxDB", "Grafana"],
        "research": ["Jumeaux numériques urbains", "Smart Grid"],
        "status": ProjectStatus.IN_PROGRESS.value,
        "defense_eligible": False,
        "progress_stage": 4,
    },
    {
        "student_email": "sami.khelil@univ-pfe.dz",
        "supervisor_email": "djamel.lakhal@univ-pfe.dz",
        "title": "Parallélisation hybride OpenMP/MPI d'algorithmes de détection de communautés",
        "description": "Accélération sur architectures multi-cœurs de l'algorithme de Louvain appliqué à des graphes sociaux et académiques de plusieurs millions d'arêtes.",
        "domain": "Calcul Haute Performance",
        "subdomain": "Calcul Parallèle",
        "skills": ["OpenMP", "MPI", "Parallel Computing", "Algorithms"],
        "tech": ["C++", "OpenMP", "MPI", "Linux"],
        "research": ["Calcul distribué hybride", "Optimisation mémoire"],
        "status": ProjectStatus.SUPERVISED.value,
        "defense_eligible": False,
        "progress_stage": 2,
    },
    {
        "student_email": "farouk.mansouri@univ-pfe.dz",
        "supervisor_email": "tarek.benamara@univ-pfe.dz",
        "title": "Maintenance prédictive acoustique par TinyML embarqué sur ESP32",
        "description": "Détection temps réel de vibrations et sons anormaux sur équipements industriels à l'aide d'un modèle TensorFlow Lite Micro de moins de 200 Ko.",
        "domain": "Systèmes Embarqués et IoT",
        "subdomain": "TinyML & Edge AI",
        "skills": ["TinyML", "Edge AI", "Embedded Systems", "ESP32", "Signal Processing"],
        "tech": ["C++", "TensorFlow Lite", "FreeRTOS", "Python"],
        "research": ["Inférence neuronale sur microcontrôleurs", "Maintenance prédictive"],
        "status": ProjectStatus.IN_PROGRESS.value,
        "defense_eligible": False,
        "progress_stage": 5,
    },
    {
        "student_email": "dounia.zeroual@univ-pfe.dz",
        "supervisor_email": "meriem.kaddouri@univ-pfe.dz",
        "title": "Classification de biomarqueurs génomiques par apprentissage explicable",
        "description": "Sélection de gènes discriminants sur données transcriptomiques avec Random Forest, SHAP et validation croisée rigoureuse.",
        "domain": "Bioinformatique",
        "subdomain": "Génomique Computationnelle",
        "skills": ["Bioinformatics", "Machine Learning", "Statistics", "Data Analysis"],
        "tech": ["Python", "R", "Scikit-learn", "Pandas"],
        "research": ["Diagnostic génomique", "Medical AI"],
        "status": ProjectStatus.READY_FOR_DEFENSE.value,
        "defense_eligible": True,
        "progress_stage": 6,
    },
    {
        "student_email": "khalil.benmerad@univ-pfe.dz",
        "supervisor_email": "bilal.saoudi@univ-pfe.dz",
        "title": "Détection de fraude bancaire temps réel par Graph Neural Networks et Neo4j",
        "description": "Modélisation des transactions financières en graphe hétérogène et détection d'anneaux de fraude via GraphSAGE avec alertes explicables.",
        "domain": "Science des Données",
        "subdomain": "FinTech & Graphes",
        "skills": ["Graph Neural Networks", "Anomaly Detection", "Machine Learning", "SQL"],
        "tech": ["Python", "PyTorch Geometric", "Neo4j", "Apache Kafka"],
        "research": ["Détection de fraude bancaire par GNN", "Knowledge Graphs"],
        "status": ProjectStatus.IN_PROGRESS.value,
        "defense_eligible": False,
        "progress_stage": 4,
    },
    {
        "student_email": "ikram.bellili@univ-pfe.dz",
        "supervisor_email": "hanane.mebarki@univ-pfe.dz",
        "title": "Tuteur intelligent adaptatif pour l'apprentissage de l'algorithmique en L1",
        "description": "Plateforme EdTech recommandant automatiquement des exercices gradués selon les erreurs détectées et le profil de progression de chaque étudiant.",
        "domain": "Technologies Éducatives (EdTech)",
        "subdomain": "Apprentissage Adaptatif",
        "skills": ["Recommender Systems", "Educational Data Mining", "Machine Learning", "REST API"],
        "tech": ["Python", "FastAPI", "React", "Scikit-learn"],
        "research": ["Tuteurs intelligents", "Personnalisation pédagogique"],
        "status": ProjectStatus.IN_PROGRESS.value,
        "defense_eligible": False,
        "progress_stage": 3,
    },
    {
        "student_email": "oussama.hachemi@univ-pfe.dz",
        "supervisor_email": None,
        "title": "Plateforme CI/CD de contrôle qualité et dette technique pour projets étudiants",
        "description": "Tableau de bord automatisé analysant la couverture de tests, la complexité cyclomatique et les vulnérabilités des dépôts Git.",
        "domain": "Génie Logiciel",
        "subdomain": "Qualité Logicielle",
        "skills": ["Java", "Spring Boot", "React", "Docker", "CI/CD"],
        "tech": ["Java", "Spring Boot", "React", "Docker"],
        "research": ["Qualité logicielle", "Microservices"],
        "status": ProjectStatus.SUBMITTED.value,
        "defense_eligible": False,
        "progress_stage": 0,
    },
    {
        "student_email": "reda.boukhelifa@univ-pfe.dz",
        "supervisor_email": "yasmine.bouchenak@univ-pfe.dz",
        "title": "Vérification formelle automatisée de contrats intelligents Solidity via Z3 SMT",
        "description": "Analyseur statique traduisant des contrats Solidity en formules SMT pour prouver l'absence de réentrance et de dépassements arithmétiques.",
        "domain": "Génie Logiciel",
        "subdomain": "Méthodes Formelles",
        "skills": ["Formal Verification", "Static Analysis", "Testing", "Compilers"],
        "tech": ["Rust", "Python", "Z3 SMT"],
        "research": ["Vérification de smart contracts par SMT", "Analyse statique"],
        "status": ProjectStatus.IN_PROGRESS.value,
        "defense_eligible": False,
        "progress_stage": 4,
    },
    {
        "student_email": "celia.amara@univ-pfe.dz",
        "supervisor_email": "amel.ziani@univ-pfe.dz",
        "title": "Laboratoire virtuel immersif en WebXR pour travaux pratiques de réseaux",
        "description": "Simulation 3D interactive dans le navigateur permettant de câbler et configurer des routeurs et commutateurs sans matériel physique.",
        "domain": "Réalité Virtuelle et Jeux Vidéo",
        "subdomain": "Serious Games & WebXR",
        "skills": ["VR/AR", "Unity", "3D Modeling", "UI/UX", "Gamification"],
        "tech": ["TypeScript", "Three.js", "WebXR", "C#"],
        "research": ["Serious Games éducatifs", "Environnements immersifs"],
        "status": ProjectStatus.READY_FOR_DEFENSE.value,
        "defense_eligible": True,
        "progress_stage": 6,
    },
    {
        "student_email": "nourhane.kaci@univ-pfe.dz",
        "supervisor_email": "lamia.haddadi@univ-pfe.dz",
        "title": "Module ERP Odoo open-source pour la gestion des laboratoires de recherche",
        "description": "Digitalisation des commandes d'équipements, inventaires scientifiques, missions et budgets de laboratoires universitaires sous Odoo.",
        "domain": "Systèmes d'Information",
        "subdomain": "ERP & Gouvernance SI",
        "skills": ["Odoo", "ERP", "PostgreSQL", "BPMN", "REST API"],
        "tech": ["Python", "Odoo", "PostgreSQL"],
        "research": ["Urbanisation des SI", "Digitalisation administrative"],
        "status": ProjectStatus.IN_PROGRESS.value,
        "defense_eligible": False,
        "progress_stage": 5,
    },
    {
        "student_email": "hamza.boudjemline@univ-pfe.dz",
        "supervisor_email": "sofiane.benkaci@univ-pfe.dz",
        "title": "Optimisation des tournées de bus universitaires par OR-Tools VRP",
        "description": "Résolution du problème de tournées de véhicules avec fenêtres horaires et capacités pour réduire le temps d'attente des étudiants.",
        "domain": "Optimisation et Recherche Opérationnelle",
        "subdomain": "Logistique VRP",
        "skills": ["OR-Tools", "Operations Research", "VRP", "Algorithms", "Scheduling"],
        "tech": ["Python", "OR-Tools", "FastAPI", "NetworkX"],
        "research": ["Vehicle Routing Problem (VRP)", "Optimisation logistique urbaine"],
        "status": ProjectStatus.READY_FOR_DEFENSE.value,
        "defense_eligible": True,
        "progress_stage": 6,
    },
    {
        "student_email": "sonia.belaidi@univ-pfe.dz",
        "supervisor_email": "salima.djebli@univ-pfe.dz",
        "title": "Passerelle interopérable HL7/FHIR pour l'échange sécurisé de bilans médicaux",
        "description": "API REST sécurisée et tableau de bord clinique facilitant le partage normalisé d'examens entre laboratoires d'analyses et hôpitaux.",
        "domain": "Systèmes d'Information",
        "subdomain": "Santé Numérique",
        "skills": ["HL7/FHIR", "REST API", "Database Design", "Security", "React"],
        "tech": ["TypeScript", "React", "FastAPI", "PostgreSQL"],
        "research": ["Interopérabilité hospitalière", "Confidentialité médicale"],
        "status": ProjectStatus.IN_PROGRESS.value,
        "defense_eligible": False,
        "progress_stage": 4,
    },
    {
        "student_email": "mehdi.ghezali@univ-pfe.dz",
        "supervisor_email": "mustapha.khelil@univ-pfe.dz",
        "title": "Ontologie et moteur de recommandation explicable pour archives de mémoires",
        "description": "Construction d'un graphe de connaissances académique (RDF/Neo4j) reliant domaines, compétences, enseignants et anciens PFE.",
        "domain": "Intelligence Artificielle",
        "subdomain": "Web Sémantique",
        "skills": ["Ontologies", "Semantic Web", "Recommender Systems", "Information Retrieval"],
        "tech": ["Python", "RDFLib", "Neo4j", "FastAPI"],
        "research": ["Recommandation hybride explicable", "Ontologies académiques"],
        "status": ProjectStatus.SUPERVISED.value,
        "defense_eligible": False,
        "progress_stage": 2,
    },
    {
        "student_email": "anes.bouzid@univ-pfe.dz",
        "supervisor_email": "zineb.rahal@univ-pfe.dz",
        "title": "Application PWA offline-first de gestion des emplois du temps et rattrapages",
        "description": "Portail étudiant installable sur mobile avec synchronisation hors-ligne des séances, salles libres et avis du département.",
        "domain": "Développement Web",
        "subdomain": "PWA & UX",
        "skills": ["React", "TypeScript", "PWA", "UI/UX", "REST API"],
        "tech": ["TypeScript", "React", "Node.js", "PostgreSQL"],
        "research": ["Ergonomie mobile hors-ligne"],
        "status": ProjectStatus.IN_PROGRESS.value,
        "defense_eligible": False,
        "progress_stage": 3,
    },
    {
        "student_email": "marwa.benali@univ-pfe.dz",
        "supervisor_email": "zineb.rahal@univ-pfe.dz",
        "title": "Application mobile Flutter d'entraide et de révision collaborative par quiz",
        "description": "Application mobile multiplateforme proposant des fiches de révision, quiz chronométrés et mode hors-ligne pour les modules de Licence.",
        "domain": "Développement Mobile",
        "subdomain": "EdTech Mobile",
        "skills": ["Flutter", "Mobile Development", "UI/UX", "REST API"],
        "tech": ["Dart", "Flutter", "Firebase"],
        "research": ["Accessibilité WCAG", "Ergonomie mobile"],
        "status": ProjectStatus.SUPERVISED.value,
        "defense_eligible": False,
        "progress_stage": 2,
    },
    {
        "student_email": "selma.khelifi@univ-pfe.dz",
        "supervisor_email": "lamia.haddadi@univ-pfe.dz",
        "title": "Système de gestion des stages en entreprise et conventions de fin d'études",
        "description": "Application web de suivi des conventions de stage, évaluations tuteur entreprise et génération automatique d'attestations.",
        "domain": "Systèmes d'Information",
        "subdomain": "Gestion Administrative",
        "skills": ["Odoo", "PostgreSQL", "SQL", "Python"],
        "tech": ["Python", "Odoo", "PostgreSQL"],
        "research": ["Digitalisation administrative"],
        "status": ProjectStatus.IN_PROGRESS.value,
        "defense_eligible": False,
        "progress_stage": 3,
    },
    {
        "student_email": "younes.bougherra@univ-pfe.dz",
        "supervisor_email": None,
        "title": "Tableau de bord prédictif de réussite académique par apprentissage léger",
        "description": "Analyse statistique et modèles interprétables (arbre de décision, régression logistique) sur données anonymisées pour détecter tôt les difficultés.",
        "domain": "Science des Données",
        "subdomain": "Learning Analytics",
        "skills": ["Machine Learning", "Data Analysis", "Python", "FastAPI"],
        "tech": ["Python", "Scikit-learn", "Pandas", "FastAPI"],
        "research": ["Prédiction du décrochage"],
        "status": ProjectStatus.SUBMITTED.value,
        "defense_eligible": False,
        "progress_stage": 0,
    },
]

# 40 diverse open PFE topics (2 per new professor -> 120 + 40 = 160 total!)
EXTRA_TOPICS: List[Tuple[str, str, str, str, List[str], List[str], str]] = [
    ("abdelaziz.ferhani@univ-pfe.dz", "[projet-121] Moteur RAG hors-ligne pour interrogation de polycopiés de cours", "Indexation vectorielle locale et génération sourcée sur CPU sans GPU pour assister les étudiants dans la révision.", "Intelligence Artificielle", ["LLM", "RAG", "NLP"], ["Python", "Hugging Face", "FastAPI"], "Destiné à : master2_ia"),
    ("abdelaziz.ferhani@univ-pfe.dz", "[projet-122] Benchmark de petits modèles de langage (SLM) quantifiés sur PC modeste", "Évaluation comparative de précision, latence et empreinte RAM de modèles open-source 1B–3B sur matériel universitaire standard.", "Intelligence Artificielle", ["LLM", "Deep Learning", "NLP"], ["Python", "PyTorch"], "Destiné à : master2_ia, master2_ds"),
    ("meriem.kaddouri@univ-pfe.dz", "[projet-123] Prédiction de résistance aux antibiotiques par Machine Learning", "Analyse de séquences génomiques et modèles interprétables SHAP pour anticiper les profils d'antibiorésistance.", "Bioinformatique", ["Bioinformatics", "Machine Learning", "Statistics"], ["Python", "Scikit-learn", "Pandas"], "Destiné à : master2_ds, master2_ia"),
    ("meriem.kaddouri@univ-pfe.dz", "[projet-124] Pipeline de clustering et visualisation interactive de données cliniques", "Outil web léger permettant aux chercheurs en biologie d'explorer des cohortes anonymisées par UMAP et clustering hiérarchique.", "Bioinformatique", ["Bioinformatics", "Data Analysis", "Machine Learning"], ["Python", "R", "FastAPI"], "Destiné à : master2_ds"),
    ("oussama.belkheir@univ-pfe.dz", "[projet-125] Planification de trajectoire multi-drones pour cartographie agricole", "Algorithmes de couverture optimale et simulation ROS2/Gazebo avec contraintes d'autonomie batterie.", "Robotique et Systèmes Autonomes", ["ROS", "Path Planning", "SLAM"], ["C++", "Python", "ROS2"], "Destiné à : master2_ia, master2_rsd"),
    ("oussama.belkheir@univ-pfe.dz", "[projet-126] Détection et suivi temps réel de piétons pour robot de campus", "Fusion caméra RGB et détection légère YOLO embarquée sur carte Raspberry Pi / Jetson.", "Robotique et Systèmes Autonomes", ["Computer Vision", "YOLO", "Embedded Systems"], ["Python", "OpenCV", "PyTorch"], "Destiné à : master2_ia"),
    ("soraya.benali@univ-pfe.dz", "[projet-127] Signature numérique post-quantique pour diplômes universitaires", "Protocole de signature et vérification hors-ligne basé sur ML-DSA (Dilithium) résistant aux ordinateurs quantiques.", "Cybersécurité", ["Post-Quantum Cryptography", "Cryptography", "PKI"], ["Python", "Rust", "OpenSSL"], "Destiné à : master2_sec"),
    ("soraya.benali@univ-pfe.dz", "[projet-128] Architecture Zero Trust légère pour laboratoires informatiques", "Micro-segmentation réseau et authentification mutuelle mTLS entre postes de TP et serveurs pédagogiques.", "Cybersécurité", ["Zero Trust", "Network Security", "Cryptography"], ["Linux", "Docker", "OpenSSL"], "Destiné à : master2_sec, master2_rsd"),
    ("kamel.bouabdallah@univ-pfe.dz", "[projet-129] Réseau de capteurs LoRaWAN pour la qualité de l'air urbain", "Collecte basse consommation de mesures PM2.5/CO2 avec cartographie temps réel et alertes de dépassement.", "Villes Intelligentes", ["IoT", "LoRaWAN", "MQTT", "Sensors"], ["C++", "Python", "InfluxDB", "Grafana"], "Destiné à : master2_rsd"),
    ("kamel.bouabdallah@univ-pfe.dz", "[projet-130] Jumeau numérique de gestion intelligente du stationnement campus", "Simulation et supervision temps réel des places disponibles avec prédiction d'affluence horaire.", "Villes Intelligentes", ["Digital Twin", "IoT", "Smart Grid"], ["Python", "FastAPI", "React"], "Destiné à : master2_rsd, licence3_si"),
    ("amel.ziani@univ-pfe.dz", "[projet-131] Visite virtuelle 3D interactive du patrimoine historique algérien (WebXR)", "Modélisation 3D légère accessible dans un navigateur standard sans casque coûteux avec narration pédagogique.", "Réalité Virtuelle et Jeux Vidéo", ["VR/AR", "3D Modeling", "UI/UX"], ["TypeScript", "Three.js", "WebXR"], "Destiné à : licence3_isil, master2_gl"),
    ("amel.ziani@univ-pfe.dz", "[projet-132] Serious Game d'initiation à la cybersécurité pour étudiants", "Jeu interactif par scénarios (phishing, mots de passe, injections SQL) avec suivi des scores et badges.", "Réalité Virtuelle et Jeux Vidéo", ["Gamification", "Unity", "UI/UX"], ["C#", "Unity3D", "TypeScript"], "Destiné à : licence3_isil, master2_gl"),
    ("bilal.saoudi@univ-pfe.dz", "[projet-133] Détection d'anomalies dans les marchés publics par graphes de connaissances", "Modélisation Neo4j des relations fournisseurs/appels d'offres et détection de schémas atypiques par GNN.", "Science des Données", ["Graph Neural Networks", "Anomaly Detection", "SQL"], ["Python", "Neo4j", "PyTorch Geometric"], "Destiné à : master2_ds, master2_ia"),
    ("bilal.saoudi@univ-pfe.dz", "[projet-134] Moteur de scoring de risque de crédit explicable pour PME", "Modèles de classification supervisée avec explications locales SHAP conformes aux exigences de transparence.", "Science des Données", ["Machine Learning", "Data Engineering", "Anomaly Detection"], ["Python", "Scikit-learn", "FastAPI"], "Destiné à : master2_ds"),
    ("hanane.mebarki@univ-pfe.dz", "[projet-135] Analytique d'apprentissage et alerte précoce de décrochage (Moodle CSV)", "Outil léger se branchant sur les exports CSV Moodle pour repérer les étudiants en difficulté dès la 4e semaine.", "Technologies Éducatives (EdTech)", ["Educational Data Mining", "Machine Learning", "Recommender Systems"], ["Python", "Scikit-learn", "React"], "Destiné à : master2_ds, master2_si"),
    ("hanane.mebarki@univ-pfe.dz", "[projet-136] Générateur adaptatif de QCM et grilles d'auto-évaluation hors-ligne", "Plateforme pédagogique proposant des parcours de révision personnalisés selon le taux de maîtrise par chapitre.", "Technologies Éducatives (EdTech)", ["Recommender Systems", "REST API", "React"], ["TypeScript", "React", "FastAPI"], "Destiné à : licence3_isil, master2_gl"),
    ("djamel.lakhal@univ-pfe.dz", "[projet-137] Accélération OpenMP/CUDA d'un moteur de recherche de plus courts chemins", "Comparaison CPU séquentiel, OpenMP multi-cœurs et GPU sur réseaux routiers de grande taille.", "Calcul Haute Performance", ["CUDA", "OpenMP", "Parallel Computing", "Algorithms"], ["C++", "CUDA", "OpenMP"], "Destiné à : master2_rsd, master2_ia"),
    ("djamel.lakhal@univ-pfe.dz", "[projet-138] Ordonnanceur éco-énergétique de tâches scientifiques sur cluster local", "Optimisation de la répartition de jobs calculatoires pour minimiser temps d'exécution et consommation électrique.", "Calcul Haute Performance", ["MPI", "Parallel Computing", "Performance Optimization"], ["C", "Python", "Linux"], "Destiné à : master2_rsd"),
    ("lynda.khelifa@univ-pfe.dz", "[projet-139] Collecteur forensique automatisé pour postes Linux compromis", "Script et tableau de bord d'analyse post-incident extrayant processus, connexions, logs et artefacts suspects.", "Cybersécurité", ["Digital Forensics", "Incident Response", "Network Security"], ["Python", "Bash", "Linux"], "Destiné à : master2_sec"),
    ("lynda.khelifa@univ-pfe.dz", "[projet-140] Détection automatisée de campagnes de phishing par analyse d'en-têtes", "Classifieur léger hors-ligne analysant SPF/DKIM/DMARC et contenu textuel d'e-mails académiques.", "Cybersécurité", ["SIEM", "Malware Analysis", "Network Security"], ["Python", "Scikit-learn", "FastAPI"], "Destiné à : master2_sec, master2_ia"),
    ("tarek.benamara@univ-pfe.dz", "[projet-141] Reconnaissance de gestes par accéléromètre et TinyML sur ESP32", "Classification temps réel de gestes de la main embarquée sur microcontrôleur pour interfaces sans contact.", "Systèmes Embarqués et IoT", ["TinyML", "Edge AI", "ESP32", "Signal Processing"], ["C++", "TensorFlow Lite", "Python"], "Destiné à : master2_rsd, master2_ia"),
    ("tarek.benamara@univ-pfe.dz", "[projet-142] Moniteur intelligent de consommation électrique domestique (NILM léger)", "Désagrégation légère des appareils électriques sur microcontrôleur pour sensibiliser à l'efficacité énergétique.", "Systèmes Embarqués et IoT", ["Embedded Systems", "Signal Processing", "TinyML"], ["C", "C++", "Python"], "Destiné à : master2_rsd"),
    ("yasmine.bouchenak@univ-pfe.dz", "[projet-143] Génération automatique de tests unitaires par exécution symbolique", "Prototype d'analyse de code Python/Java générant des cas de tests maximisant la couverture de branches.", "Génie Logiciel", ["Formal Verification", "Testing", "Static Analysis"], ["Python", "Z3 SMT", "Java"], "Destiné à : master2_gl"),
    ("yasmine.bouchenak@univ-pfe.dz", "[projet-144] Analyseur statique de détection de fuites de données personnelles dans le code", "Vérification automatisée en CI/CD détectant les logs sensibles, secrets en dur et requêtes SQL non paramétrées.", "Génie Logiciel", ["Static Analysis", "Compilers", "Software Architecture"], ["Rust", "Python", "GitHub Actions"], "Destiné à : master2_gl, master2_sec"),
    ("redouane.benameur@univ-pfe.dz", "[projet-145] Plateforme GitOps légère pour déploiement de projets étudiants", "Automatisation Docker/Kubernetes avec quotas CPU/RAM et tableau de bord Prometheus/Grafana.", "Cloud Computing", ["Kubernetes", "Docker", "CI/CD", "Observability"], ["Go", "Docker", "Kubernetes", "Prometheus"], "Destiné à : master2_rsd, master2_gl"),
    ("redouane.benameur@univ-pfe.dz", "[projet-146] Simulateur de Chaos Engineering pour tester la résilience de microservices", "Injection contrôlée de latences et pannes réseau avec mesure automatique de récupération (MTTR).", "Cloud Computing", ["Microservices", "Observability", "Kubernetes"], ["Go", "Python", "Docker"], "Destiné à : master2_rsd"),
    ("salima.djebli@univ-pfe.dz", "[projet-147] Carnet de vaccination numérique interopérable conforme HL7/FHIR", "Application web/mobile sécurisée avec rappels de doses et export PDF officiel pour centres de santé.", "Systèmes d'Information", ["HL7/FHIR", "REST API", "PostgreSQL", "React"], ["TypeScript", "React", "FastAPI", "PostgreSQL"], "Destiné à : master2_si, licence3_isil"),
    ("salima.djebli@univ-pfe.dz", "[projet-148] Plateforme de gestion des rendez-vous et files d'attente hospitalières", "Réduction des temps d'attente en clinique par prise de rendez-vous intelligente et suivi temps réel.", "Systèmes d'Information", ["Database Design", "REST API", "Security"], ["Python", "FastAPI", "React", "PostgreSQL"], "Destiné à : licence3_si, licence3_isil"),
    ("mustapha.khelil@univ-pfe.dz", "[projet-149] Recherche sémantique fédérée dans les bibliothèques universitaires", "Moteur hybride combinant ontologies SKOS et TF-IDF multilingue pour explorer thèses et ouvrages.", "Intelligence Artificielle", ["Semantic Web", "Ontologies", "Information Retrieval", "NLP"], ["Python", "RDFLib", "FastAPI"], "Destiné à : master2_ia, master2_si"),
    ("mustapha.khelil@univ-pfe.dz", "[projet-150] Recommandation explicable de formations et MOOCs selon le CV", "Extraction de compétences d'un CV PDF et suggestion transparente de parcours de montée en compétence.", "Intelligence Artificielle", ["Recommender Systems", "NLP", "Information Retrieval"], ["Python", "Scikit-learn", "FastAPI"], "Destiné à : master2_ia, master2_ds"),
    ("nabila.charef@univ-pfe.dz", "[projet-151] Lecteur vocal intelligent de documents administratifs pour malvoyants", "Application mobile combinant OCR léger et synthèse vocale hors-ligne en français et arabe.", "Intelligence Artificielle", ["Speech Recognition", "Audio Processing", "Flutter"], ["Python", "Dart", "Flutter"], "Destiné à : master2_ia, licence3_isil"),
    ("nabila.charef@univ-pfe.dz", "[projet-152] Détection automatique de troubles de la prononciation par IA audio", "Analyse acoustique légère pour accompagner l'orthophonie pédiatrique avec exercices ludiques.", "Intelligence Artificielle", ["Audio Processing", "Deep Learning", "Speech Recognition"], ["Python", "PyTorch", "Librosa"], "Destiné à : master2_ia"),
    ("fethi.benyamina@univ-pfe.dz", "[projet-153] Suivi satellitaire de la désertification et couverture végétale (NDVI)", "Traitement automatisé d'images Sentinel-2 sur 5 ans avec détection de changements et cartographie GIS.", "Vision par Ordinateur", ["Remote Sensing", "GIS", "Machine Learning"], ["Python", "QGIS", "OpenCV"], "Destiné à : master2_ds, master2_ia"),
    ("fethi.benyamina@univ-pfe.dz", "[projet-154] Comptage automatique de palmiers et arbres fruitiers par imagerie drone", "Détection d'objets haute précision et estimation de rendement agricole par Deep Learning léger.", "Vision par Ordinateur", ["Computer Vision", "Remote Sensing", "Machine Learning"], ["Python", "PyTorch", "OpenCV"], "Destiné à : master2_ia"),
    ("zineb.rahal@univ-pfe.dz", "[projet-155] Application mobile offline-first de covoiturage étudiant sécurisé", "Mise en relation de trajets domicile-campus entre étudiants vérifiés avec carte légère et alertes.", "Développement Mobile", ["Flutter", "Mobile Development", "UI/UX", "REST API"], ["Dart", "Flutter", "FastAPI"], "Destiné à : licence3_isil, master2_gl"),
    ("zineb.rahal@univ-pfe.dz", "[projet-156] Design System accessible (WCAG AA) pour portails publics universitaires", "Bibliothèque de composants React/Tailwind testés pour lecteurs d'écran, contraste et navigation clavier.", "Développement Web", ["UI/UX", "PWA", "React Native"], ["TypeScript", "React", "Tailwind CSS"], "Destiné à : licence3_isil"),
    ("sofiane.benkaci@univ-pfe.dz", "[projet-157] Planification optimale des examens et surveillances sans conflit (CP-SAT)", "Résolution par Google OR-Tools garantissant zéro chevauchement d'étudiants et équité de surveillance.", "Optimisation et Recherche Opérationnelle", ["OR-Tools", "Scheduling", "Operations Research"], ["Python", "OR-Tools", "FastAPI"], "Destiné à : master2_si, master2_ia"),
    ("sofiane.benkaci@univ-pfe.dz", "[projet-158] Optimisation des tournées de collecte sélective des déchets urbains", "Modélisation VRP multi-véhicules avec contraintes de capacité et visualisation des itinéraires optimaux.", "Optimisation et Recherche Opérationnelle", ["VRP", "Metaheuristics", "Algorithms", "OR-Tools"], ["Python", "OR-Tools", "NetworkX"], "Destiné à : master2_si, master2_ds"),
    ("lamia.haddadi@univ-pfe.dz", "[projet-159] Portail de gestion des budgets et inventaires de département (Odoo)", "Extension open-source pour suivre le matériel informatique des salles de TP, pannes et maintenances.", "Systèmes d'Information", ["Odoo", "ERP", "PostgreSQL", "BPMN"], ["Python", "Odoo", "PostgreSQL"], "Destiné à : licence3_si, master2_si"),
    ("lamia.haddadi@univ-pfe.dz", "[projet-160] Analyse de processus administratifs (Process Mining) à partir de logs", "Découverte automatique des goulots d'étranglement dans le traitement des demandes étudiantes.", "Systèmes d'Information", ["BPMN", "Software Architecture", "PostgreSQL"], ["Python", "SQL", "FastAPI"], "Destiné à : master2_si, master2_ds"),
]


def _seed_milestones_for_stage(db: Session, project_id: int, stage: int) -> None:
    if stage <= 0:
        return
    defs = [
        ("1. Proposal (Proposition)", "Document de cadrage validé avec l'encadrant", 1, date(2027, 1, 20)),
        ("2. Requirements (Analyse des besoins)", "Spécifications fonctionnelles et non fonctionnelles", 2, date(2027, 2, 15)),
        ("3. Design (Conception & UML)", "Architecture logicielle, diagrammes UML et modèle de données", 3, date(2027, 3, 15)),
        ("4. Implementation (Implémentation)", "Développement du code source et versions pilotes", 4, date(2027, 4, 25)),
        ("5. Testing (Tests & Validation)", "Tests unitaires, validation expérimentale et benchmarks", 5, date(2027, 5, 15)),
        ("6. Documentation (Mémoire PFE)", "Rédaction complète du mémoire et synthèse bibliographique", 6, date(2027, 5, 30)),
        ("7. Final Review (Validation Soutenance)", "Revue finale et autorisation de soutenance par l'encadrant", 7, date(2027, 6, 8)),
    ]
    for title, desc, idx, due in defs:
        if idx < stage:
            st, pct, fb = MilestoneStatus.APPROVED.value, 100, "Étape validée."
        elif idx == stage:
            st, pct, fb = MilestoneStatus.IN_PROGRESS.value, 65, "Avancement conforme, poursuivre les tests."
        else:
            st, pct, fb = MilestoneStatus.NOT_STARTED.value, 0, None
        db.add(
            ProjectMilestone(
                project_id=project_id,
                title=title,
                description=desc,
                order_index=idx,
                due_date=due,
                status=st,
                progress_pct=pct,
                professor_feedback=fb,
            )
        )


def expand_rich_dataset(db: Session) -> Dict[str, int]:
    dept = db.query(Department).first()
    if not dept:
        raise RuntimeError("Base non initialisée : exécutez d'abord scripts.seed.")

    prof_hash = hash_password(DEMO_PROF_PASSWORD)
    student_hash = hash_password(DEMO_STUDENT_PASSWORD)

    added_profs = 0
    profs_by_email: Dict[str, Professor] = {
        p.user.email.lower(): p for p in db.query(Professor).join(User).all()
    }
    for pdata in EXTRA_PROFESSORS:
        email = pdata["email"].lower()
        if email in profs_by_email:
            continue
        u = User(
            full_name=pdata["full_name"],
            email=email,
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
        profs_by_email[email] = prof
        added_profs += 1

    added_students = 0
    students_by_email: Dict[str, Student] = {
        s.user.email.lower(): s for s in db.query(Student).join(User).all()
    }
    for full_name, email, number, spec, year, skills, interests in EXTRA_STUDENTS:
        em = email.lower()
        if em in students_by_email:
            continue
        u = User(
            full_name=full_name,
            email=em,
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
        students_by_email[em] = st
        added_students += 1

    added_projects = 0
    existing_proj_titles = {t[0] for t in db.query(Project.title).all()}
    for pdata in EXTRA_PROJECTS:
        if pdata["title"] in existing_proj_titles:
            continue
        st = students_by_email.get(pdata["student_email"].lower())
        if not st:
            continue
        sup = profs_by_email.get(pdata["supervisor_email"].lower()) if pdata["supervisor_email"] else None
        proj = Project(
            student_id=st.id,
            title=pdata["title"],
            description=pdata["description"],
            domain=pdata["domain"],
            subdomain=pdata["subdomain"],
            extracted_skills=pdata["skills"],
            preferred_technologies=pdata["tech"],
            research_interests=pdata["research"],
            project_type=ProjectType.INDIVIDUAL.value,
            team_member_names=[],
            status=pdata["status"],
            visibility=ProjectVisibility.PUBLIC.value,
            supervisor_id=sup.id if sup else None,
            defense_eligible=pdata["defense_eligible"],
        )
        db.add(proj)
        db.flush()
        if sup:
            sup.current_supervision_count += 1
        _seed_milestones_for_stage(db, proj.id, pdata["progress_stage"])
        # Seed 2 sample workspace tasks & 1 welcome comment on supervised projects
        if sup:
            db.add(ProjectTask(project_id=proj.id, title="Finaliser l'état de l'art & spécifications", assignee_name=st.user.full_name, status="DONE"))
            db.add(ProjectTask(project_id=proj.id, title="Préparer les tests et métriques expérimentales", assignee_name=st.user.full_name, status="IN_PROGRESS"))
            db.add(
                ProjectComment(
                    project_id=proj.id,
                    author_user_id=sup.user_id,
                    author_role_label="Encadrant",
                    content="Bon démarrage sur le cadrage. Merci de déposer la prochaine version du document dans l'onglet Documents.",
                )
            )
        existing_proj_titles.add(pdata["title"])
        added_projects += 1

    added_topics = 0
    existing_topic_titles = {t[0] for t in db.query(ProjectTopic.title).all()}
    for prof_email, title, desc, domain, skills, tech, target_profile in EXTRA_TOPICS:
        if title in existing_topic_titles:
            continue
        prof = profs_by_email.get(prof_email.lower())
        if not prof:
            continue
        db.add(
            ProjectTopic(
                professor_id=prof.id,
                title=title,
                description=desc,
                domain=domain,
                required_skills=skills,
                required_technologies=tech,
                preferred_student_profile=target_profile,
                available_capacity=1,
                status=TopicStatus.OPEN.value,
            )
        )
        existing_topic_titles.add(title)
        added_topics += 1

    db.commit()
    return {
        "added_professors": added_profs,
        "added_students": added_students,
        "added_projects": added_projects,
        "added_topics": added_topics,
        "total_professors": db.query(Professor).count(),
        "total_students": db.query(Student).count(),
        "total_projects": db.query(Project).count(),
        "total_topics": db.query(ProjectTopic).count(),
    }


def main() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        summary = expand_rich_dataset(db)
        print("Expansion complète des données terminée :", summary)
    finally:
        db.close()


if __name__ == "__main__":
    main()
