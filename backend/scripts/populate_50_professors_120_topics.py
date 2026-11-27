"""Idempotent dataset expansion script bringing the live database to EXACTLY:
- 50 pseudonymized professors (all fictional, marked [Fictif])
- 120 unique, realistic PFE project proposals across ALL Computer Science domains & LMD levels

Builds cleanly on top of:
    1) python -m scripts.seed --reset               (12 professors, 6 topics)
    2) python -m scripts.import_catalog_pseudonyms  (+11 professors, +30 topics -> 23 profs, 36 topics)
    3) python -m scripts.populate_50_professors_120_topics (+27 profs, +84 topics -> 50 profs, 120 topics)

Usage:
    python -m scripts.populate_50_professors_120_topics
"""
from __future__ import annotations

from typing import Dict, List, Tuple

from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.domain.enums import TopicStatus, UserRole
from app.models.entities import (
    AvailabilitySlot,
    DefenseSlot,
    Department,
    Professor,
    ProjectTopic,
    User,
)

DEFAULT_PASSWORD = "Prof123!"

# 27 additional fictional pseudonymized professors covering every CS domain & niche
# (12 from seed + 11 from import_catalog_pseudonyms + 27 here = 50 professors exact)
EXTRA_27_PROFESSORS: List[Dict] = [
    # --- Intelligence Artificielle (Vision, NLP, Trustworthy AI, RL, Audio, GNN, GenAI) ---
    {
        "full_name": "Pr. Khaled Mansour [Fictif]",
        "email": "khaled.mansour@univ-pfe.dz",
        "grade": "Professeur",
        "specialization": "Apprentissage par Renforcement Profond (DRL) & Systèmes Multi-Agents",
        "domains": ["Intelligence Artificielle", "Optimisation et Recherche Opérationnelle"],
        "skills": ["Reinforcement Learning", "Deep Learning", "Machine Learning", "Algorithms"],
        "languages": ["Python", "C++"],
        "frameworks": ["PyTorch", "TensorFlow", "NumPy"],
        "research": ["Deep Reinforcement Learning", "Systèmes multi-agents", "Contrôle autonome"],
        "experience": "Conception d'agents autonomes par apprentissage par renforcement profond pour la gestion de trafic, énergie et robotique.",
        "max_sup": 4,
    },
    {
        "full_name": "Dr. Asma Belaid [Fictif]",
        "email": "asma.belaid@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "Trustworthy AI, Équité Algorithmique & Audit de Modèles LLM",
        "domains": ["Intelligence Artificielle", "Trustworthy AI", "Traitement Automatique du Langage"],
        "skills": ["Trustworthy AI", "Fairness & Bias Mitigation", "Explainable AI", "RAG & LLM", "NLP"],
        "languages": ["Python"],
        "frameworks": ["PyTorch", "Hugging Face", "Scikit-learn"],
        "research": ["Trustworthy AI", "Audit d'équité des LLM", "Détection d'hallucinations RAG"],
        "experience": "Spécialiste en IA responsable : détection de biais dans les modèles de langage, évaluation de fidélité RAG et explicabilité.",
        "max_sup": 4,
    },
    {
        "full_name": "Dr. Mourad Cherifi [Fictif]",
        "email": "mourad.cherifi@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "Vision par Ordinateur 3D, Imagerie Satellitaire & Télédétection IA",
        "domains": ["Intelligence Artificielle", "Vision par Ordinateur", "Science des Données"],
        "skills": ["Computer Vision", "Deep Learning", "CNN", "Image Segmentation", "Object Detection"],
        "languages": ["Python"],
        "frameworks": ["PyTorch", "OpenCV", "YOLO", "TensorFlow"],
        "research": ["Télédétection satellitaire", "Détection d'incendies de forêt", "Segmentation sémantique"],
        "experience": "Traitement d'images satellites et drones pour l'agriculture, la détection d'incendies et la cartographie urbaine.",
        "max_sup": 4,
    },
    {
        "full_name": "Dr. Wafa Toumi [Fictif]",
        "email": "wafa.toumi@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "Traitement de la Parole, NLP Arabe/Amazigh & Synthèse Vocale",
        "domains": ["Intelligence Artificielle", "Traitement Automatique du Langage"],
        "skills": ["NLP", "Self-Supervised Learning", "Transformers", "Deep Learning"],
        "languages": ["Python"],
        "frameworks": ["PyTorch", "Hugging Face", "FastAPI"],
        "research": ["Reconnaissance vocale dialecte algérien", "NLP Arabe et Français", "Wav2Vec2 / Whisper"],
        "experience": "Modèles de reconnaissance automatique de la parole et traduction automatique pour langues peu dotées.",
        "max_sup": 4,
    },
    {
        "full_name": "Dr. Brahim Saadi [Fictif]",
        "email": "brahim.saadi@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "Réseaux de Neurones sur Graphes (GNN) & Systèmes de Recommandation",
        "domains": ["Intelligence Artificielle", "Science des Données"],
        "skills": ["Deep Learning", "Machine Learning", "Data Mining", "Data Analysis"],
        "languages": ["Python", "SQL"],
        "frameworks": ["PyTorch", "Scikit-learn", "Pandas"],
        "research": ["Graph Neural Networks", "Détection de fraude financière", "Recommandation explicable"],
        "experience": "Apprentissage profond sur graphes sociaux et transactionnels pour la détection de fraude et la recommandation.",
        "max_sup": 4,
    },
    # --- Cybersécurité & Cryptographie ---
    {
        "full_name": "Pr. Abdelkader Rahal [Fictif]",
        "email": "abdelkader.rahal@univ-pfe.dz",
        "grade": "Professeur",
        "specialization": "Sécurité Offensive, Forensics Numérique & Analyse de Malwares",
        "domains": ["Cybersécurité", "Réseaux et Télécommunications"],
        "skills": ["Penetration Testing", "Network Security", "Intrusion Detection", "SIEM", "Machine Learning"],
        "languages": ["Python", "C", "Bash"],
        "frameworks": ["Docker", "Linux", "Scikit-learn"],
        "research": ["Analyse dynamique de ransomwares", "Forensics mémoire", "Automatisation Red Team"],
        "experience": "Investigation numérique, analyse comportementale de malwares et tests d'intrusion sur infrastructures critiques.",
        "max_sup": 4,
    },
    {
        "full_name": "Dr. Sihem Boudraa [Fictif]",
        "email": "sihem.boudraa@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "Sécurité des Applications Web, API & DevSecOps",
        "domains": ["Cybersécurité", "Génie Logiciel", "Développement Web"],
        "skills": ["Penetration Testing", "CI/CD", "REST API", "Testing", "Cryptography"],
        "languages": ["Python", "TypeScript", "Java"],
        "frameworks": ["Docker", "FastAPI", "React", "Spring Boot"],
        "research": ["Sécurité OWASP API", "Pipelines DevSecOps", "Détection statique de vulnérabilités"],
        "experience": "Intégration de la sécurité dès la conception (Security by Design) dans les architectures web et pipelines CI/CD.",
        "max_sup": 4,
    },
    {
        "full_name": "Dr. Fares Guerfi [Fictif]",
        "email": "fares.guerfi@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "Cryptographie Appliquée, Preuves Zero-Knowledge & Protection de la Vie Privée",
        "domains": ["Cybersécurité", "Blockchain"],
        "skills": ["Cryptography", "Post-Quantum Cryptography", "Privacy-Preserving AI", "Blockchain", "Smart Contracts"],
        "languages": ["Python", "C++", "Solidity"],
        "frameworks": ["Ethereum", "Docker"],
        "research": ["Zero-Knowledge Proofs", "Chiffrement homomorphe", "Identité numérique souveraine"],
        "experience": "Conception de protocoles cryptographiques préservant la confidentialité pour le vote électronique et la santé.",
        "max_sup": 3,
    },
    # --- Réseaux & Systèmes Distribués (RSD) ---
    {
        "full_name": "Pr. Djamel Aissani [Fictif]",
        "email": "djamel.aissani@univ-pfe.dz",
        "grade": "Professeur",
        "specialization": "Réseaux 5G/6G, SDN, NFV & Qualité de Service (QoS)",
        "domains": ["Réseaux et Télécommunications", "Cloud Computing"],
        "skills": ["SDN & Routing", "Network Security", "Cloud Architecture", "Observability"],
        "languages": ["Python", "C", "Bash"],
        "frameworks": ["Linux", "Docker", "Prometheus"],
        "research": ["Network Slicing 5G", "SDN intelligent", "Routage dynamique QoS"],
        "experience": "Simulation et déploiement d'architectures SDN/NFV (Mininet, ONOS, NS-3) et orchestration de tranches réseau 5G.",
        "max_sup": 4,
    },
    {
        "full_name": "Dr. Lamia Bougherara [Fictif]",
        "email": "lamia.bougherara@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "Systèmes Distribués Tolérants aux Pannes, Consensus & Edge Computing",
        "domains": ["Réseaux et Télécommunications", "Systèmes Distribués", "Cloud Computing"],
        "skills": ["Cloud Architecture", "Containerization", "Microservices", "Edge AI", "Observability"],
        "languages": ["Go", "Python", "C++"],
        "frameworks": ["Kubernetes", "Docker", "Kafka", "Prometheus"],
        "research": ["Algorithmes de consensus (Raft/PBFT)", "Fog & Edge Computing", "Réplication géo-distribuée"],
        "experience": "Architectures distribuées haute disponibilité, protocoles de consensus et déchargement de calcul en périphérie.",
        "max_sup": 4,
    },
    {
        "full_name": "Dr. Nassim Charef [Fictif]",
        "email": "nassim.charef@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "Réseaux Véhiculaires (VANET), Drones & Communications Sans Fil",
        "domains": ["Réseaux et Télécommunications", "Systèmes Embarqués et IoT"],
        "skills": ["WSN & LoRaWAN", "SDN & Routing", "IoT", "Reinforcement Learning"],
        "languages": ["C++", "Python"],
        "frameworks": ["Linux", "TensorFlow Lite"],
        "research": ["Routage VANET", "Flottes de drones FANET", "Transport intelligent V2X"],
        "experience": "Modélisation et simulation de communications V2X/VANET et routage adaptatif pour réseaux de véhicules autonomes.",
        "max_sup": 4,
    },
    # --- Science des Données & Big Data ---
    {
        "full_name": "Pr. Zoubir Hamoudi [Fictif]",
        "email": "zoubir.hamoudi@univ-pfe.dz",
        "grade": "Professeur",
        "specialization": "Big Data Lakehouse, Streaming Analytique & Entrepôts de Données",
        "domains": ["Science des Données", "Bases de Données", "Systèmes d'Information"],
        "skills": ["Big Data", "Data Engineering", "ETL", "Business Intelligence", "Data Visualization"],
        "languages": ["Python", "SQL", "Scala"],
        "frameworks": ["Apache Spark", "Kafka", "PostgreSQL", "Pandas"],
        "research": ["Architectures Lakehouse", "Gouvernance des données", "Streaming temps réel"],
        "experience": "Conception d'entrepôts de données massifs, pipelines Spark/Kafka et analytique décisionnelle.",
        "max_sup": 4,
    },
    {
        "full_name": "Dr. Rania Khelil [Fictif]",
        "email": "rania.khelil@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "Prévision de Séries Temporelles, Analytique Énergétique & MLOps",
        "domains": ["Science des Données", "Intelligence Artificielle", "Cloud Computing"],
        "skills": ["Time Series", "Machine Learning", "Deep Learning", "Data Engineering", "CI/CD"],
        "languages": ["Python", "SQL"],
        "frameworks": ["PyTorch", "Scikit-learn", "Pandas", "Docker", "FastAPI"],
        "research": ["MLOps industriel", "Prévision solaire et éolienne", "Détection de dérive de données"],
        "experience": "Industrialisation de modèles prédictifs (MLOps) appliqués aux énergies renouvelables et à la finance.",
        "max_sup": 4,
    },
    {
        "full_name": "Dr. Mounir Benkaci [Fictif]",
        "email": "mounir.benkaci@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "Fouille de Données Spatiales, SIG & Smart Cities",
        "domains": ["Science des Données", "Systèmes d'Information"],
        "skills": ["Data Mining", "Data Visualization", "Data Analysis", "Information Systems"],
        "languages": ["Python", "SQL", "TypeScript"],
        "frameworks": ["PostgreSQL", "Pandas", "React", "FastAPI"],
        "research": ["Systèmes d'Information Géographique (PostGIS)", "Mobilité urbaine", "Analytique territoriale"],
        "experience": "Analyse de données géospatiales (PostGIS) pour la planification urbaine, les transports et la gestion des risques.",
        "max_sup": 4,
    },
    # --- Génie Logiciel (GL / ISIL) ---
    {
        "full_name": "Pr. Halima Zerdoumi [Fictif]",
        "email": "halima.zerdoumi@univ-pfe.dz",
        "grade": "Professeur",
        "specialization": "Qualité Logicielle, Tests Automatisés & Vérification Formelle",
        "domains": ["Génie Logiciel", "Systèmes d'Information"],
        "skills": ["Testing", "Software Architecture", "CI/CD", "UML"],
        "languages": ["Java", "Python", "TypeScript"],
        "frameworks": ["Spring Boot", "React", "Docker"],
        "research": ["Génération automatique de tests", "Analyse statique de code", "Vérification de systèmes critiques"],
        "experience": "Méthodologies de test automatisé, mesure de maintenabilité et vérification formelle de logiciels.",
        "max_sup": 4,
    },
    {
        "full_name": "Dr. Ilyes Bouchama [Fictif]",
        "email": "ilyes.bouchama@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "Architectures Microservices, Event-Driven & Modernisation Legacy",
        "domains": ["Génie Logiciel", "Cloud Computing", "Développement Web"],
        "skills": ["Microservices", "Software Architecture", "REST API", "CI/CD", "Containerization"],
        "languages": ["Java", "TypeScript", "Go"],
        "frameworks": ["Spring Boot", "Kafka", "Docker", "Kubernetes", "PostgreSQL"],
        "research": ["Architectures orientées événements", "Migration monolithe vers microservices", "Résilience logicielle"],
        "experience": "Conception de backends distribués haute performance en Spring Boot, Kafka et Kubernetes.",
        "max_sup": 4,
    },
    {
        "full_name": "Dr. Amel Merabet [Fictif]",
        "email": "amel.merabet@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "Ingénierie Dirigée par les Modèles (MDE), Low-Code & Outils CASE",
        "domains": ["Génie Logiciel", "Systèmes d'Information"],
        "skills": ["UML", "Software Architecture", "Information Systems", "Frontend Development"],
        "languages": ["Java", "TypeScript", "Python"],
        "frameworks": ["React", "FastAPI", "PostgreSQL"],
        "research": ["Génération de code à partir de modèles UML/BPMN", "Plateformes Low-Code académiques"],
        "experience": "Développement de modeleurs visuels, générateurs de code et outils d'ingénierie des exigences.",
        "max_sup": 4,
    },
    # --- Systèmes d'Information (SI / ERP / BI) ---
    {
        "full_name": "Pr. Mustapha Kaci [Fictif]",
        "email": "mustapha.kaci@univ-pfe.dz",
        "grade": "Professeur",
        "specialization": "Systèmes d'Information Hospitaliers, Interopérabilité HL7/FHIR & SI Décisionnels",
        "domains": ["Systèmes d'Information", "Génie Logiciel", "Science des Données"],
        "skills": ["Information Systems", "Business Intelligence", "REST API", "Software Architecture"],
        "languages": ["Python", "SQL", "TypeScript"],
        "frameworks": ["PostgreSQL", "FastAPI", "React", "Docker"],
        "research": ["Interopérabilité santé FHIR", "Gouvernance des SI publics", "Tableaux de bord décisionnels"],
        "experience": "Urbanisation des systèmes d'information hospitaliers et universitaires conformes aux standards d'interopérabilité.",
        "max_sup": 4,
    },
    {
        "full_name": "Dr. Soraya Bencherif [Fictif]",
        "email": "soraya.bencherif@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "ERP Open-Source (Odoo), Gestion de Processus Métier (BPMN) & E-Administration",
        "domains": ["Systèmes d'Information", "Développement Web"],
        "skills": ["Odoo & ERP", "Information Systems", "Backend Development", "REST API"],
        "languages": ["Python", "SQL", "JavaScript"],
        "frameworks": ["PostgreSQL", "Django", "Docker", "React"],
        "research": ["Digitalisation des services publics", "Automatisation de workflows BPMN", "Modules ERP PME"],
        "experience": "Déploiement de progiciels de gestion intégrés (Odoo/Django) et dématérialisation de procédures administratives.",
        "max_sup": 4,
    },
    # --- Développement Web & Mobile (L3 SI/ISIL & M2) ---
    {
        "full_name": "Dr. Bilal Hamdaoui [Fictif]",
        "email": "bilal.hamdaoui@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "Applications Mobiles Cross-Platform (Flutter/React Native) & Mode Hors-Ligne",
        "domains": ["Développement Mobile", "Développement Web"],
        "skills": ["Mobile Development", "Frontend Development", "UI/UX", "REST API"],
        "languages": ["Dart", "TypeScript", "Python"],
        "frameworks": ["Flutter", "React Native", "FastAPI", "PostgreSQL"],
        "research": ["Applications mobiles offline-first", "Ergonomie mobile", "Services citoyens mobiles"],
        "experience": "Réalisation d'applications mobiles robustes avec synchronisation hors-ligne pour le terrain et le campus.",
        "max_sup": 5,
    },
    {
        "full_name": "Dr. Yasmine Kherroubi [Fictif]",
        "email": "yasmine.kherroubi@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "Applications Web Intelligentes (Web + IA), Accessibilité WCAG & EdTech",
        "domains": ["Développement Web", "Intelligence Artificielle", "Systèmes d'Information"],
        "skills": ["Frontend Development", "Backend Development", "UI/UX", "NLP", "RAG & LLM"],
        "languages": ["TypeScript", "Python"],
        "frameworks": ["React", "FastAPI", "PostgreSQL", "Tailwind CSS"],
        "research": ["Plateformes EdTech adaptatives", "Accessibilité numérique WCAG", "Interfaces conversationnelles web"],
        "experience": "Conception d'applications web modernes intégrant des modules d'assistance IA et personnalisation pédagogique.",
        "max_sup": 5,
    },
    # --- Cloud Computing & DevOps ---
    {
        "full_name": "Dr. Adel Bouzid [Fictif]",
        "email": "adel.bouzid@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "Plateformes Cloud-Native, Serverless, FinOps & GitOps",
        "domains": ["Cloud Computing", "Génie Logiciel", "Systèmes Distribués"],
        "skills": ["Cloud Architecture", "DevOps", "Containerization", "CI/CD", "Infrastructure as Code", "Observability"],
        "languages": ["Go", "Python", "Bash"],
        "frameworks": ["Kubernetes", "Docker", "Terraform", "Prometheus", "Linux"],
        "research": ["GitOps sur Kubernetes", "Optimisation coûts FinOps", "Observabilité OpenTelemetry"],
        "experience": "Automatisation d'infrastructures cloud hybrides, déploiement GitOps et supervision distribuée.",
        "max_sup": 4,
    },
    # --- Systèmes Embarqués, IoT & Robotique ---
    {
        "full_name": "Dr. Tewfik Gherbi [Fictif]",
        "email": "tewfik.gherbi@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "Robotique Mobile, ROS2, Capteurs LiDAR & Edge AI Embarquée",
        "domains": ["Systèmes Embarqués et IoT", "Vision par Ordinateur", "Intelligence Artificielle"],
        "skills": ["Robotics", "Embedded Systems", "Edge AI", "Computer Vision", "SLAM"],
        "languages": ["C++", "Python", "C"],
        "frameworks": ["ROS", "OpenCV", "Raspberry Pi", "TensorFlow Lite"],
        "research": ["Navigation autonome ROS2", "TinyML sur microcontrôleurs", "Robotique de service"],
        "experience": "Intégration de capteurs, algorithmes SLAM et réseaux neuronaux quantifiés sur plateformes embarquées.",
        "max_sup": 4,
    },
    {
        "full_name": "Dr. Chahrazed Boudjellal [Fictif]",
        "email": "chahrazed.boudjellal@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "IoT Industriel (IIoT), Maintenance Prédictive & Jumeaux Numériques",
        "domains": ["Systèmes Embarqués et IoT", "Science des Données", "Intelligence Artificielle"],
        "skills": ["IoT", "MQTT", "Embedded Systems", "Digital Twin", "Time Series", "Edge AI"],
        "languages": ["Python", "C++"],
        "frameworks": ["ESP32", "Raspberry Pi", "Docker", "Pandas"],
        "research": ["Maintenance prédictive Industrie 4.0", "Jumeaux numériques industriels", "Réseaux LoRaWAN"],
        "experience": "Acquisition temps réel sur équipements industriels, détection précoce de pannes et supervision MQTT.",
        "max_sup": 4,
    },
    # --- Optimisation & Recherche Opérationnelle ---
    {
        "full_name": "Dr. Lotfi Benabdelkader [Fictif]",
        "email": "lotfi.benabdelkader@univ-pfe.dz",
        "grade": "Maître de Conférences A",
        "specialization": "Optimisation Combinatoire, Logistique (VRP) & Métaheuristiques Hybrides",
        "domains": ["Optimisation et Recherche Opérationnelle", "Intelligence Artificielle"],
        "skills": ["Operations Research", "Constraint Programming", "Metaheuristics", "Scheduling", "Algorithms"],
        "languages": ["Python", "C++"],
        "frameworks": ["OR-Tools", "NumPy", "FastAPI"],
        "research": ["Tournées de véhicules durables (Green VRP)", "Ordonnancement hospitalier", "Hybridation CP-SAT / ML"],
        "experience": "Résolution de problèmes d'optimisation à grande échelle en logistique, santé et planification académique.",
        "max_sup": 4,
    },
    # --- Blockchain & Systèmes Décentralisés ---
    {
        "full_name": "Dr. Imad Eddine Tlemcani [Fictif]",
        "email": "imad.tlemcani@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "Blockchain d'Entreprise (Hyperledger), Traçabilité & Identité Décentralisée",
        "domains": ["Blockchain", "Cybersécurité", "Systèmes d'Information"],
        "skills": ["Blockchain", "Smart Contracts", "Cryptography", "Distributed Ledger", "REST API"],
        "languages": ["Solidity", "TypeScript", "Go", "Python"],
        "frameworks": ["Ethereum", "Docker", "React", "Node.js"],
        "research": ["Traçabilité agroalimentaire et pharmaceutique", "Hyperledger Fabric", "Identité auto-souveraine (SSI)"],
        "experience": "Architectures blockchain permissionnées pour la traçabilité de chaînes logistiques et la certification documentaire.",
        "max_sup": 4,
    },
    # --- IHM, Serious Games & Réalité Augmentée ---
    {
        "full_name": "Dr. Narimane Ould Ali [Fictif]",
        "email": "narimane.ouldali@univ-pfe.dz",
        "grade": "Maître de Conférences B",
        "specialization": "Interaction Homme-Machine (IHM), Serious Games & Réalité Augmentée Éducative",
        "domains": ["Développement Web", "Développement Mobile", "Intelligence Artificielle"],
        "skills": ["UI/UX", "Frontend Development", "Mobile Development", "Computer Vision"],
        "languages": ["TypeScript", "C++", "Dart"],
        "frameworks": ["React", "Flutter", "OpenCV"],
        "research": ["Jeux sérieux éducatifs", "Réalité augmentée sur mobile", "Évaluation UX centrée utilisateur"],
        "experience": "Conception d'applications interactives éducatives, jeux sérieux de rééducation et prototypes AR/VR.",
        "max_sup": 4,
    },
]


# 84 unique, realistic PFE proposals across all domains and LMD levels (L3 SI/ISIL & Master 2)
# (6 from seed + 30 from import_catalog_pseudonyms + 84 here = 120 topics exact)
EXTRA_84_TOPICS: List[Tuple[str, str, str, str, List[str], List[str], str, str]] = [
    # Tuple: (prof_email, title, description, domain, skills, tech, difficulty, target_profile)
    # 1-3: Khaled Mansour (DRL)
    ("khaled.mansour@univ-pfe.dz", "Régulation intelligente des feux de circulation urbains par Deep Reinforcement Learning", "Conception d'un contrôleur multi-agents DRL (DQN/PPO) simulé sous SUMO pour réduire les temps d'attente aux carrefours urbains.", "Intelligence Artificielle", ["Reinforcement Learning", "Deep Learning"], ["Python", "PyTorch"], "Recherche", "Destiné à : Master 2 — IA"),
    ("khaled.mansour@univ-pfe.dz", "Gestion optimale d'un micro-réseau électrique solaire par apprentissage par renforcement", "Modélisation d'un agent DRL optimisant le stockage batterie et la consommation énergétique d'un campus universitaire.", "Intelligence Artificielle", ["Reinforcement Learning", "Time Series"], ["Python", "PyTorch", "Pandas"], "Avancé", "Destiné à : Master 2 — IA / Data Science"),
    ("khaled.mansour@univ-pfe.dz", "Simulateur multi-agents d'évacuation d'urgence dans les bâtiments publics", "Développement d'un environnement multi-agents avec visualisation web comparant stratégies d'évacuation optimales.", "Intelligence Artificielle", ["Reinforcement Learning", "Algorithms"], ["Python", "React"], "Intermédiaire", "Destiné à : Licence 3 — ISIL / Master 2 — IA"),

    # 4-6: Asma Belaid (Trustworthy AI / LLM Audit)
    ("asma.belaid@univ-pfe.dz", "Audit automatisé de biais et d'équité (Fairness) dans les systèmes de recrutement IA", "Plateforme d'évaluation quantitative de biais démographiques avec métriques Fairness et atténuation pré/post-traitement.", "Intelligence Artificielle", ["Trustworthy AI", "Fairness & Bias Mitigation", "Explainable AI"], ["Python", "Scikit-learn", "FastAPI"], "Recherche", "Destiné à : Master 2 — IA"),
    ("asma.belaid@univ-pfe.dz", "Détection automatique des hallucinations dans les systèmes RAG universitaires", "Conception d'un module de vérification factuelle et d'attribution des sources pour sécuriser les réponses des LLM académiques.", "Intelligence Artificielle", ["Trustworthy AI", "RAG & LLM", "NLP"], ["Python", "PyTorch", "Hugging Face"], "Recherche", "Destiné à : Master 2 — IA"),
    ("asma.belaid@univ-pfe.dz", "Tableau de bord d'explicabilité interactive (SHAP/LIME) pour l'octroi de crédit bancaire", "Application web transparente expliquant les décisions d'un modèle de scoring crédit aux analystes et clients.", "Intelligence Artificielle", ["Explainable AI", "Trustworthy AI", "Machine Learning"], ["Python", "Scikit-learn", "React"], "Avancé", "Destiné à : Master 2 — IA / Data Science"),

    # 7-9: Mourad Cherifi (Vision 3D & Satellite)
    ("mourad.cherifi@univ-pfe.dz", "Détection précoce d'incendies de forêt par imagerie satellitaire et CNN", "Pipeline de segmentation et classification d'images Sentinel-2/drones pour alerter en temps réel sur les départs de feu.", "Vision par Ordinateur", ["Computer Vision", "Deep Learning", "CNN", "Image Segmentation"], ["Python", "PyTorch", "OpenCV"], "Avancé", "Destiné à : Master 2 — IA"),
    ("mourad.cherifi@univ-pfe.dz", "Comptage automatisé et suivi du trafic routier par vision par ordinateur (YOLOv8)", "Analyse de flux vidéo temps réel pour estimer la densité routière, les vitesses moyennes et les infractions.", "Vision par Ordinateur", ["Computer Vision", "Object Detection", "Deep Learning"], ["Python", "YOLO", "OpenCV", "FastAPI"], "Avancé", "Destiné à : Master 2 — IA"),
    ("mourad.cherifi@univ-pfe.dz", "Reconnaissance automatique de plaques d'immatriculation algériennes pour contrôle d'accès campus", "Système complet détection + OCR appliqué aux formats de plaques nationales avec interface de gestion des accès.", "Vision par Ordinateur", ["Computer Vision", "Object Detection", "Backend Development"], ["Python", "OpenCV", "PyTorch", "React"], "Intermédiaire", "Destiné à : Licence 3 — ISIL / Master 2 — IA"),

    # 10-12: Wafa Toumi (Speech & Arabic NLP)
    ("wafa.toumi@univ-pfe.dz", "Transcription automatique de cours universitaires bilingues (Français/Arabe) par Whisper", "Adaptation fine de modèles de reconnaissance vocale pour sous-titrer et indexer les conférences académiques.", "Intelligence Artificielle", ["NLP", "Self-Supervised Learning", "Transformers"], ["Python", "PyTorch", "Hugging Face"], "Recherche", "Destiné à : Master 2 — IA"),
    ("wafa.toumi@univ-pfe.dz", "Détection automatique de discours haineux et cyberharcèlement en dialecte algérien", "Constitution d'un jeu de données annoté et entraînement de modèles Transformers multilingues (AraBERT/DziriBERT).", "Intelligence Artificielle", ["NLP", "Transformers", "Deep Learning"], ["Python", "Hugging Face", "PyTorch"], "Avancé", "Destiné à : Master 2 — IA"),
    ("wafa.toumi@univ-pfe.dz", "Assistant vocal accessible pour l'orientation des étudiants malvoyants sur le portail web", "Intégration reconnaissance/synthèse vocale dans une interface web accessible conforme WCAG.", "Développement Web", ["NLP", "UI/UX", "Frontend Development"], ["TypeScript", "React", "Python", "FastAPI"], "Intermédiaire", "Destiné à : Licence 3 — ISIL / SI"),

    # 13-15: Brahim Saadi (GNN & Recommender)
    ("brahim.saadi@univ-pfe.dz", "Détection de fraude aux transactions financières par réseaux de neurones sur graphes (GNN)", "Modélisation de graphes de comptes et transactions avec GraphSAGE/GAT pour repérer les réseaux frauduleux.", "Intelligence Artificielle", ["Deep Learning", "Machine Learning", "Data Mining"], ["Python", "PyTorch", "Pandas"], "Recherche", "Destiné à : Master 2 — IA / Data Science"),
    ("brahim.saadi@univ-pfe.dz", "Système de recommandation explicable de ressources bibliographiques universitaires", "Recommandation hybride filtrage collaboratif + contenu sur graphes de citations avec justifications lisibles.", "Science des Données", ["Data Mining", "Machine Learning", "Explainable AI"], ["Python", "Scikit-learn", "FastAPI", "React"], "Avancé", "Destiné à : Master 2 — Data Science / IA"),
    ("brahim.saadi@univ-pfe.dz", "Analyse des communautés et détection de comptes bots sur réseaux sociaux par théorie des graphes", "Extraction d'indicateurs topologiques et classification supervisée pour identifier les campagnes coordonnées.", "Science des Données", ["Data Mining", "Data Analysis", "Machine Learning"], ["Python", "Scikit-learn", "Pandas"], "Avancé", "Destiné à : Master 2 — Data Science"),

    # 16-18: Abdelkader Rahal (Offensive Security & Malware)
    ("abdelkader.rahal@univ-pfe.dz", "Classification comportementale de ransomwares par apprentissage automatique en bac à sable", "Extraction de traces d'appels système et entraînement de classifieurs pour détecter précocement le chiffrement malveillant.", "Cybersécurité", ["Intrusion Detection", "Machine Learning", "Network Security"], ["Python", "Scikit-learn", "Docker", "Linux"], "Recherche", "Destiné à : Master 2 — Sécurité Informatique"),
    ("abdelkader.rahal@univ-pfe.dz", "Plateforme automatisée d'audit de sécurité et tests d'intrusion pour parcs web universitaires", "Orchestration contrôlée de scanners de vulnérabilités avec génération de rapports priorisés et plan de remédiation.", "Cybersécurité", ["Penetration Testing", "Network Security", "REST API"], ["Python", "Docker", "FastAPI", "React"], "Avancé", "Destiné à : Master 2 — Sécurité Informatique"),
    ("abdelkader.rahal@univ-pfe.dz", "Outil d'investigation numérique (Forensics) pour l'analyse automatisée de journaux Linux/Windows", "Corrélation de chronologies d'incidents et détection d'indicateurs de compromission (IoC) sur postes compromis.", "Cybersécurité", ["SIEM", "Intrusion Detection"], ["Python", "Bash", "Linux"], "Avancé", "Destiné à : Master 2 — Sécurité Informatique"),

    # 19-21: Sihem Boudraa (AppSec & DevSecOps)
    ("sihem.boudraa@univ-pfe.dz", "Pipeline DevSecOps complet intégrant SAST, DAST et analyse de dépendances conteneurs", "Chaîne CI/CD reproductible bloquant automatiquement les déploiements vulnérables avec tableau de bord de conformité.", "Cybersécurité", ["CI/CD", "DevOps", "Penetration Testing", "Testing"], ["Docker", "Python", "React"], "Avancé", "Destiné à : Master 2 — Sécurité / GL"),
    ("sihem.boudraa@univ-pfe.dz", "Passerelle de protection d'API REST contre les attaques OWASP API Top 10", "Conception d'un proxy de sécurité détectant injections, abus BOLA/IDOR et dénis de service applicatifs.", "Cybersécurité", ["REST API", "Network Security", "Penetration Testing"], ["Python", "FastAPI", "Docker"], "Avancé", "Destiné à : Master 2 — Sécurité Informatique"),
    ("sihem.boudraa@univ-pfe.dz", "Application web pédagogique d'entraînement à la sécurité applicative (CTF / OWASP Lab)", "Plateforme interactive de défis sécurité en conteneurs isolés avec suivi de progression des étudiants.", "Développement Web", ["Penetration Testing", "Frontend Development", "Backend Development"], ["React", "TypeScript", "Docker", "FastAPI"], "Intermédiaire", "Destiné à : Licence 3 — ISIL / Master 2 — Sécurité"),

    # 22-24: Fares Guerfi (Crypto & Privacy)
    ("fares.guerfi@univ-pfe.dz", "Système de vote universitaire électronique vérifiable de bout en bout par preuves Zero-Knowledge", "Protocole cryptographique garantissant l'anonymat du votant et la vérifiabilité publique du dépouillement.", "Cybersécurité", ["Cryptography", "Privacy-Preserving AI", "Blockchain"], ["Python", "Solidity", "React"], "Recherche", "Destiné à : Master 2 — Sécurité Informatique"),
    ("fares.guerfi@univ-pfe.dz", "Inférence de modèles de Machine Learning sur données chiffrées (Chiffrement Homomorphe)", "Évaluation des performances et précision d'une classification médicale préservant totalement la confidentialité des données.", "Cybersécurité", ["Cryptography", "Privacy-Preserving AI", "Machine Learning"], ["Python", "C++", "PyTorch"], "Recherche", "Destiné à : Master 2 — Sécurité / IA"),
    ("fares.guerfi@univ-pfe.dz", "Coffre-fort numérique universitaire chiffré côté client (Zero-Knowledge Storage)", "Application web de partage sécurisé de documents académiques avec gestion de clés côté navigateur.", "Cybersécurité", ["Cryptography", "Frontend Development", "Backend Development"], ["TypeScript", "React", "FastAPI", "PostgreSQL"], "Intermédiaire", "Destiné à : Licence 3 — ISIL / Master 2 — Sécurité"),

    # 25-27: Djamel Aissani (5G / SDN / QoS)
    ("djamel.aissani@univ-pfe.dz", "Orchestration dynamique de Network Slicing 5G avec garantie de QoS par SDN", "Simulation d'allocation de ressources réseau par tranches (eMBB, URLLC, mMTC) sous contrôleur SDN.", "Réseaux et Télécommunications", ["SDN & Routing", "Network Security"], ["Python", "Linux", "Docker"], "Recherche", "Destiné à : Master 2 — RSD"),
    ("djamel.aissani@univ-pfe.dz", "Équilibrage de charge adaptatif dans un réseau SDN par apprentissage automatique", "Prédiction de congestion de liens et recalcul dynamique des chemins dans Mininet avec contrôleur Ryu/ONOS.", "Réseaux et Télécommunications", ["SDN & Routing", "Machine Learning"], ["Python", "Scikit-learn", "Linux"], "Avancé", "Destiné à : Master 2 — RSD"),
    ("djamel.aissani@univ-pfe.dz", "Supervision temps réel de la qualité de service (QoS) d'un réseau de campus multi-bâtiments", "Collecte SNMP/NetFlow, détection de goulots d'étranglement et tableaux de bord d'alertes Prometheus/Grafana.", "Réseaux et Télécommunications", ["SDN & Routing", "Observability"], ["Python", "Prometheus", "Docker"], "Intermédiaire", "Destiné à : Licence 3 — SI / Master 2 — RSD"),

    # 28-30: Lamia Bougherara (Distributed Systems & Edge)
    ("lamia.bougherara@univ-pfe.dz", "Implémentation et évaluation d'un magasin clé-valeur distribué tolérant aux pannes (Raft)", "Réalisation en Go d'un service répliqué basé sur le consensus Raft avec injection de pannes réseau et benchmarks.", "Systèmes Distribués", ["Cloud Architecture", "Microservices", "Testing"], ["Go", "Docker"], "Avancé", "Destiné à : Master 2 — RSD"),
    ("lamia.bougherara@univ-pfe.dz", "Déchargement intelligent de tâches IA entre appareils mobiles et serveurs Edge (Task Offloading)", "Optimisation latence/énergie pour décider dynamiquement d'exécuter une tâche en local ou sur un nœud Edge.", "Systèmes Distribués", ["Edge AI", "Cloud Architecture", "Operations Research"], ["Python", "Docker", "Kubernetes"], "Recherche", "Destiné à : Master 2 — RSD / Cloud"),
    ("lamia.bougherara@univ-pfe.dz", "Bus d'événements distribué et traçage bout en bout pour microservices universitaires", "Architecture Kafka + OpenTelemetry permettant de diagnostiquer les latences et pannes en cascade.", "Cloud Computing", ["Microservices", "Observability", "Data Engineering"], ["Kafka", "Docker", "Prometheus", "Python"], "Avancé", "Destiné à : Master 2 — RSD / GL"),

    # 31-33: Nassim Charef (VANET / Drones)
    ("nassim.charef@univ-pfe.dz", "Routage sécurisé et faible latence dans les réseaux véhiculaires VANET pour alertes routières", "Évaluation sous NS-3/SUMO d'un protocole de diffusion d'alertes critiques résistant aux nœuds malveillants.", "Réseaux et Télécommunications", ["SDN & Routing", "WSN & LoRaWAN", "Network Security"], ["C++", "Python", "Linux"], "Recherche", "Destiné à : Master 2 — RSD"),
    ("nassim.charef@univ-pfe.dz", "Coordination de flotte de drones (FANET) pour la couverture réseau d'une zone sinistrée", "Algorithme distribué de positionnement 3D de drones relais maximisant la connectivité au sol.", "Réseaux et Télécommunications", ["WSN & LoRaWAN", "Reinforcement Learning"], ["Python", "C++"], "Recherche", "Destiné à : Master 2 — RSD / IA"),
    ("nassim.charef@univ-pfe.dz", "Système de suivi GPS temps réel et gestion de flotte pour le transport universitaire", "Application web/mobile connectée à des balises IoT affichant positions, retards et horaires estimés des bus.", "Systèmes Embarqués et IoT", ["IoT", "MQTT", "Frontend Development"], ["Python", "React", "PostgreSQL"], "Intermédiaire", "Destiné à : Licence 3 — ISIL / SI"),

    # 34-36: Zoubir Hamoudi (Big Data & BI)
    ("zoubir.hamoudi@univ-pfe.dz", "Architecture Data Lakehouse pour l'analyse décisionnelle de la réussite étudiante", "Conception d'un entrepôt analytique anonymisé (ETL Spark + PostgreSQL) alimentant des indicateurs pédagogiques.", "Science des Données", ["Big Data", "Data Engineering", "ETL", "Business Intelligence"], ["Python", "Apache Spark", "SQL", "PostgreSQL"], "Avancé", "Destiné à : Master 2 — Data Science / SI"),
    ("zoubir.hamoudi@univ-pfe.dz", "Traitement temps réel de flux e-commerce par Apache Kafka et Spark Structured Streaming", "Détection instantanée d'anomalies de ventes, calcul de KPIs temps réel et stockage analytique.", "Science des Données", ["Big Data", "Data Engineering", "Data Visualization"], ["Apache Spark", "Kafka", "Python", "SQL"], "Avancé", "Destiné à : Master 2 — Data Science"),
    ("zoubir.hamoudi@univ-pfe.dz", "Tableau de bord décisionnel (BI) pour le pilotage des achats et stocks d'une PME", "Modélisation en étoile, alimentation ETL automatisée et visualisations interactives des coûts et ruptures.", "Systèmes d'Information", ["Business Intelligence", "ETL", "Data Visualization"], ["SQL", "PostgreSQL", "Python", "React"], "Intermédiaire", "Destiné à : Licence 3 — SI / Master 2 — SI"),

    # 37-39: Rania Khelil (Time Series & MLOps)
    ("rania.khelil@univ-pfe.dz", "Prévision multi-horizons de la production photovoltaïque par Deep Learning (Temporal Fusion)", "Comparaison XGBoost, LSTM et Transformers temporels sur données météorologiques pour optimiser l'injection réseau.", "Science des Données", ["Time Series", "Deep Learning", "Machine Learning"], ["Python", "PyTorch", "Pandas", "Scikit-learn"], "Avancé", "Destiné à : Master 2 — Data Science / IA"),
    ("rania.khelil@univ-pfe.dz", "Plateforme MLOps open-source avec suivi d'expériences, registre de modèles et détection de dérive", "Automatisation du réentraînement et déploiement continu de modèles ML avec alertes de dégradation de performance.", "Cloud Computing", ["CI/CD", "Machine Learning", "DevOps", "Observability"], ["Python", "Docker", "FastAPI", "Scikit-learn"], "Avancé", "Destiné à : Master 2 — Data Science / IA"),
    ("rania.khelil@univ-pfe.dz", "Prévision de la demande hospitalière aux urgences à partir de séries temporelles historiques", "Outil prédictif d'aide à la planification des équipes médicales et lits disponibles.", "Science des Données", ["Time Series", "Data Analysis", "Machine Learning"], ["Python", "Pandas", "Scikit-learn", "React"], "Avancé", "Destiné à : Master 2 — Data Science"),

    # 40-42: Mounir Benkaci (SIG & Smart Cities)
    ("mounir.benkaci@univ-pfe.dz", "Système d'Information Géographique (SIG) web pour la cartographie des zones inondables", "Intégration PostGIS, couches cartographiques et analyse multicritère des risques urbains.", "Science des Données", ["Information Systems", "Data Visualization", "Data Analysis"], ["PostgreSQL", "Python", "React", "FastAPI"], "Avancé", "Destiné à : Master 2 — SI / Data Science"),
    ("mounir.benkaci@univ-pfe.dz", "Optimisation de la localisation des points de collecte de déchets urbains par fouille spatiale", "Clustering géospatial des volumes produits et visualisation cartographique des tournées recommandées.", "Science des Données", ["Data Mining", "Data Analysis", "Operations Research"], ["Python", "Pandas", "PostgreSQL", "React"], "Avancé", "Destiné à : Master 2 — Data Science"),
    ("mounir.benkaci@univ-pfe.dz", "Portail cartographique interactif du patrimoine touristique et culturel régional", "Application web responsive géolocalisée avec recherche filtrée, itinéraires et avis utilisateurs.", "Développement Web", ["Frontend Development", "Information Systems", "UI/UX"], ["TypeScript", "React", "FastAPI", "PostgreSQL"], "Intermédiaire", "Destiné à : Licence 3 — SI / ISIL"),

    # 43-45: Halima Zerdoumi (Software Quality & Testing)
    ("halima.zerdoumi@univ-pfe.dz", "Génération automatique de cas de tests unitaires et d'intégration assistée par analyse statique", "Outil analysant l'AST de projets Python/Java pour détecter les branches non couvertes et proposer des tests.", "Génie Logiciel", ["Testing", "Software Architecture", "Algorithms"], ["Python", "Java"], "Avancé", "Destiné à : Master 2 — GL"),
    ("halima.zerdoumi@univ-pfe.dz", "Tableau de bord d'évaluation de la dette technique et de la maintenabilité sur dépôts Git", "Extraction automatique de métriques de complexité cyclomatique, duplication et couverture sur projets multi-dépôts.", "Génie Logiciel", ["Testing", "CI/CD", "Software Architecture"], ["Python", "TypeScript", "React", "FastAPI"], "Avancé", "Destiné à : Master 2 — GL"),
    ("halima.zerdoumi@univ-pfe.dz", "Plateforme de gestion des exigences logicielles et traçabilité tests-besoins", "Application collaborative permettant de lier user stories, spécifications UML et résultats de tests automatisés.", "Génie Logiciel", ["UML", "Testing", "Information Systems"], ["Java", "Spring Boot", "React", "PostgreSQL"], "Intermédiaire", "Destiné à : Licence 3 — ISIL / Master 2 — GL"),

    # 46-48: Ilyes Bouchama (Microservices & Event-Driven)
    ("ilyes.bouchama@univ-pfe.dz", "Architecture microservices orientée événements pour une marketplace multi-vendeurs", "Conception avec Spring Boot, Apache Kafka, pattern Saga pour transactions distribuées et déploiement Docker.", "Génie Logiciel", ["Microservices", "Software Architecture", "REST API", "CI/CD"], ["Java", "Spring Boot", "Kafka", "Docker", "PostgreSQL"], "Avancé", "Destiné à : Master 2 — GL"),
    ("ilyes.bouchama@univ-pfe.dz", "Migration progressive d'un SI universitaire monolithique vers une architecture modulaire API-First", "Étude de cas complète appliquant le pattern Strangler Fig avec tests de non-régression automatisés.", "Génie Logiciel", ["Software Architecture", "Microservices", "Testing"], ["Java", "Spring Boot", "React", "Docker"], "Avancé", "Destiné à : Master 2 — GL"),
    ("ilyes.bouchama@univ-pfe.dz", "Plateforme de réservation de salles et ressources universitaires avec gestion de conflits", "Application full-stack temps réel avec calendrier interactif, règles de priorité et notifications.", "Développement Web", ["REST API", "Backend Development", "Frontend Development"], ["TypeScript", "React", "FastAPI", "PostgreSQL"], "Intermédiaire", "Destiné à : Licence 3 — ISIL / SI"),

    # 49-51: Amel Merabet (MDE & Low-Code)
    ("amel.merabet@univ-pfe.dz", "Éditeur web visuel de diagrammes UML/BPMN avec génération automatique de squelettes FastAPI", "Outil Low-Code transformant un modèle métier validé en modèles SQLAlchemy et routes CRUD prêtes à l'emploi.", "Génie Logiciel", ["UML", "Software Architecture", "Frontend Development"], ["TypeScript", "React", "Python", "FastAPI"], "Avancé", "Destiné à : Master 2 — GL / SI"),
    ("amel.merabet@univ-pfe.dz", "Générateur de formulaires dynamiques et workflows d'approbation pour l'administration universitaire", "Plateforme no-code permettant aux services pédagogiques de créer des demandes de relevés, stages et attestations.", "Systèmes d'Information", ["Information Systems", "Software Architecture", "Frontend Development"], ["TypeScript", "React", "FastAPI", "PostgreSQL"], "Intermédiaire", "Destiné à : Licence 3 — SI / ISIL"),
    ("amel.merabet@univ-pfe.dz", "Outil collaboratif de modélisation de bases de données relationnelles et génération de migrations SQL", "Conception graphique d'entités-associations avec vérification automatique des formes normales et export DDL.", "Génie Logiciel", ["UML", "Information Systems", "Backend Development"], ["TypeScript", "React", "PostgreSQL"], "Intermédiaire", "Destiné à : Licence 3 — ISIL"),

    # 52-54: Mustapha Kaci (Health IS & Interoperability)
    ("mustapha.kaci@univ-pfe.dz", "Système d'Information Hospitalier interopérable basé sur la norme HL7 FHIR", "Conception d'un noyau dossier patient partagé exposant des ressources FHIR sécurisées entre cliniques et laboratoires.", "Systèmes d'Information", ["Information Systems", "REST API", "Software Architecture"], ["Python", "FastAPI", "PostgreSQL", "React"], "Avancé", "Destiné à : Master 2 — SI"),
    ("mustapha.kaci@univ-pfe.dz", "Plateforme unifiée de gestion de la scolarité, absences et délibérations semestrielles", "SI départemental complet gérant groupes, emplois du temps, saisie des notes, moyennes et procès-verbaux.", "Systèmes d'Information", ["Information Systems", "Backend Development", "Frontend Development"], ["TypeScript", "React", "FastAPI", "PostgreSQL"], "Intermédiaire", "Destiné à : Licence 3 — SI / ISIL"),
    ("mustapha.kaci@univ-pfe.dz", "Système de gestion d'un laboratoire d'analyses médicales avec portail résultats patients", "Gestion des prélèvements, validation biologique, génération de bilans PDF sécurisés et historique patient.", "Systèmes d'Information", ["Information Systems", "REST API", "UI/UX"], ["Python", "Django", "PostgreSQL", "React"], "Intermédiaire", "Destiné à : Licence 3 — SI / ISIL"),

    # 55-57: Soraya Bencherif (Odoo / BPMN / E-Admin)
    ("soraya.bencherif@univ-pfe.dz", "Module Odoo de gestion de la maintenance préventive (GMAO) pour infrastructures universitaires", "Développement d'un module Odoo gérant équipements, tickets d'intervention, pièces de rechange et coûts.", "Systèmes d'Information", ["Odoo & ERP", "Information Systems", "Backend Development"], ["Python", "PostgreSQL", "Docker"], "Avancé", "Destiné à : Master 2 — SI"),
    ("soraya.bencherif@univ-pfe.dz", "Portail e-administration de suivi des marchés publics et bons de commande d'un établissement", "Dématérialisation complète du cycle d'achat public avec traçabilité d'audit et alertes de délais.", "Systèmes d'Information", ["Information Systems", "Backend Development", "Frontend Development"], ["Python", "Django", "PostgreSQL", "React"], "Intermédiaire", "Destiné à : Licence 3 — SI / Master 2 — SI"),
    ("soraya.bencherif@univ-pfe.dz", "Application web de gestion intégrée d'une bibliothèque universitaire et prêts numériques", "Catalogue avancé, réservation d'ouvrages, suivi des retards et statistiques d'emprunt par spécialité.", "Développement Web", ["Information Systems", "Frontend Development", "Backend Development"], ["React", "TypeScript", "FastAPI", "PostgreSQL"], "Intermédiaire", "Destiné à : Licence 3 — SI / ISIL"),

    # 58-60: Bilal Hamdaoui (Mobile Cross-Platform)
    ("bilal.hamdaoui@univ-pfe.dz", "Application mobile Flutter offline-first de relevé de terrain pour ingénieurs agronomes", "Collecte géolocalisée de mesures agricoles hors connexion avec synchronisation automatique dès retour réseau.", "Développement Mobile", ["Mobile Development", "UI/UX", "REST API"], ["Flutter", "Dart", "FastAPI", "PostgreSQL"], "Avancé", "Destiné à : Master 2 — GL / Licence 3 — ISIL"),
    ("bilal.hamdaoui@univ-pfe.dz", "Application mobile compagnon du campus universitaire (emplois du temps, alertes, plan)", "Application Flutter/React Native centralisant annonces officielles, salles d'examens et notifications ciblées.", "Développement Mobile", ["Mobile Development", "Frontend Development", "UI/UX"], ["Flutter", "Dart", "FastAPI"], "Intermédiaire", "Destiné à : Licence 3 — ISIL / SI"),
    ("bilal.hamdaoui@univ-pfe.dz", "Application mobile de covoiturage universitaire sécurisé entre étudiants et enseignants", "Mise en relation vérifiée par e-mail universitaire, trajets récurrents, géolocalisation et évaluation mutuelle.", "Développement Mobile", ["Mobile Development", "REST API", "UI/UX"], ["React Native", "TypeScript", "FastAPI", "PostgreSQL"], "Intermédiaire", "Destiné à : Licence 3 — ISIL"),

    # 61-63: Yasmine Kherroubi (Web + IA & EdTech)
    ("yasmine.kherroubi@univ-pfe.dz", "Plateforme web d'apprentissage adaptatif avec tuteur IA personnalisé pour l'algorithmique", "Application web React/FastAPI générant exercices gradués et explications ciblées selon les erreurs de l'étudiant.", "Développement Web", ["Frontend Development", "Backend Development", "RAG & LLM", "NLP"], ["TypeScript", "React", "Python", "FastAPI"], "Avancé", "Destiné à : Licence 3 — ISIL / Master 2 — IA"),
    ("yasmine.kherroubi@univ-pfe.dz", "Portail web intelligent de recherche de stages PFE avec matching CV–offres d'entreprises", "Extraction automatique de compétences depuis les CV étudiants et recommandation explicable d'offres de stages.", "Développement Web", ["Frontend Development", "Backend Development", "NLP", "Machine Learning"], ["React", "TypeScript", "Python", "FastAPI", "PostgreSQL"], "Intermédiaire", "Destiné à : Licence 3 — ISIL / SI"),
    ("yasmine.kherroubi@univ-pfe.dz", "Plateforme web d'évaluation de l'accessibilité WCAG et correction assistée de sites publics", "Audit automatisé de contraste, navigation clavier et attributs ARIA avec recommandations priorisées.", "Développement Web", ["UI/UX", "Frontend Development", "Testing"], ["TypeScript", "React", "Node.js"], "Intermédiaire", "Destiné à : Licence 3 — ISIL"),

    # 64-66: Adel Bouzid (Cloud-Native / GitOps / FinOps)
    ("adel.bouzid@univ-pfe.dz", "Plateforme PaaS universitaire légère sur Kubernetes pour l'hébergement des projets étudiants PFE", "Déploiement automatique depuis Git (GitOps) avec quotas CPU/RAM, TLS automatique et isolation par namespace.", "Cloud Computing", ["Cloud Architecture", "DevOps", "Containerization", "CI/CD"], ["Kubernetes", "Docker", "Go", "Linux"], "Avancé", "Destiné à : Master 2 — RSD / Cloud"),
    ("adel.bouzid@univ-pfe.dz", "Outil FinOps de prévision et d'optimisation des coûts d'infrastructures Cloud hybrides", "Analyse des métriques d'utilisation Prometheus pour recommander le redimensionnement et l'extinction de ressources inactives.", "Cloud Computing", ["Cloud Architecture", "Observability", "Data Analysis"], ["Python", "Prometheus", "Terraform", "React"], "Avancé", "Destiné à : Master 2 — Cloud / Data Science"),
    ("adel.bouzid@univ-pfe.dz", "Infrastructure-as-Code reproductible pour laboratoires TP informatiques virtualisés", "Provisionnement automatisé via Terraform et Docker d'environnements TP réseau/sécurité réinitialisables en un clic.", "Cloud Computing", ["Infrastructure as Code", "DevOps", "Containerization"], ["Terraform", "Docker", "Linux", "Bash"], "Intermédiaire", "Destiné à : Master 2 — RSD / Licence 3 — ISIL"),

    # 67-69: Tewfik Gherbi (Robotics / ROS2 / TinyML)
    ("tewfik.gherbi@univ-pfe.dz", "Robot mobile autonome de livraison intra-hospitalière sous ROS2 et LiDAR", "Cartographie SLAM, planification de trajectoire dynamique et évitement d'obstacles en simulation Gazebo/ROS2.", "Systèmes Embarqués et IoT", ["Robotics", "SLAM", "Embedded Systems"], ["C++", "Python", "ROS"], "Avancé", "Destiné à : Master 2 — IA / RSD"),
    ("tewfik.gherbi@univ-pfe.dz", "Détection embarquée de maladies des plantes par TinyML sur microcontrôleur ESP32-CAM", "Quantification int8 d'un modèle CNN léger sous TensorFlow Lite Micro pour diagnostic hors-ligne en plein champ.", "Systèmes Embarqués et IoT", ["Edge AI", "Embedded Systems", "Computer Vision"], ["C++", "Python", "ESP32", "TensorFlow Lite"], "Avancé", "Destiné à : Master 2 — IA / RSD"),
    ("tewfik.gherbi@univ-pfe.dz", "Système embarqué de surveillance de la qualité de l'air intérieur avec alertes automatiques", "Nœuds capteurs CO2/PM2.5 sur Raspberry Pi/ESP32 publiant en MQTT vers un tableau de bord web temps réel.", "Systèmes Embarqués et IoT", ["IoT", "MQTT", "Embedded Systems"], ["C++", "ESP32", "Python", "React"], "Intermédiaire", "Destiné à : Licence 3 — SI / ISIL"),

    # 70-72: Chahrazed Boudjellal (IIoT & Digital Twin)
    ("chahrazed.boudjellal@univ-pfe.dz", "Jumeau numérique (Digital Twin) d'une ligne de production industrielle pour maintenance prédictive", "Couplage de capteurs vibratoires MQTT, modèle de prédiction de pannes et interface de supervision 2D/3D.", "Systèmes Embarqués et IoT", ["Digital Twin", "IoT", "MQTT", "Time Series"], ["Python", "ESP32", "Docker", "React"], "Avancé", "Destiné à : Master 2 — IA / RSD"),
    ("chahrazed.boudjellal@univ-pfe.dz", "Surveillance intelligente de la chaîne du froid pharmaceutique par capteurs LoRaWAN", "Suivi continu température/humidité basse consommation avec alertes d'excursion thermique et journal d'audit.", "Systèmes Embarqués et IoT", ["WSN & LoRaWAN", "IoT", "Embedded Systems"], ["C++", "Python", "PostgreSQL"], "Avancé", "Destiné à : Master 2 — RSD / SI"),
    ("chahrazed.boudjellal@univ-pfe.dz", "Système domotique basse consommation de gestion intelligente de l'énergie domestique", "Pilotage automatisé de l'éclairage et climatisation sur Raspberry Pi/MQTT avec application de contrôle web.", "Systèmes Embarqués et IoT", ["IoT", "MQTT", "Backend Development"], ["Python", "Raspberry Pi", "React"], "Intermédiaire", "Destiné à : Licence 3 — ISIL / SI"),

    # 73-75: Lotfi Benabdelkader (OR / VRP / Scheduling)
    ("lotfi.benabdelkader@univ-pfe.dz", "Optimisation des tournées de collecte de sang et livraisons médicales urgentes (VRP avec fenêtres horaires)", "Résolution exacte (OR-Tools CP-SAT) et métaheuristique pour minimiser délais critiques et empreinte carbone.", "Optimisation et Recherche Opérationnelle", ["Operations Research", "Constraint Programming", "Metaheuristics"], ["Python", "OR-Tools", "React"], "Avancé", "Destiné à : Master 2 — IA / Recherche Opérationnelle"),
    ("lotfi.benabdelkader@univ-pfe.dz", "Planification équitable des gardes infirmières et médecins hospitaliers par programmation par contraintes", "Modèle CP-SAT respectant repos légaux, compétences requises et préférences de congés avec explications.", "Optimisation et Recherche Opérationnelle", ["Constraint Programming", "Scheduling", "Operations Research"], ["Python", "OR-Tools", "FastAPI"], "Avancé", "Destiné à : Master 2 — IA / SI"),
    ("lotfi.benabdelkader@univ-pfe.dz", "Application web d'optimisation des emplois du temps hebdomadaires d'un département universitaire", "Génération sans conflit enseignants/groupes/salles avec interface graphique d'ajustement manuel et export PDF/CSV.", "Optimisation et Recherche Opérationnelle", ["Scheduling", "Constraint Programming", "Frontend Development"], ["Python", "OR-Tools", "React", "PostgreSQL"], "Intermédiaire", "Destiné à : Licence 3 — ISIL / Master 2 — GL"),

    # 76-78: Imad Eddine Tlemcani (Enterprise Blockchain)
    ("imad.tlemcani@univ-pfe.dz", "Traçabilité de la chaîne logistique pharmaceutique sur Blockchain Hyperledger Fabric", "Enregistrement infalsifiable des lots de médicaments du fabricant à la pharmacie pour lutter contre la contrefaçon.", "Blockchain", ["Blockchain", "Smart Contracts", "Distributed Ledger"], ["Go", "TypeScript", "Docker", "React"], "Avancé", "Destiné à : Master 2 — Sécurité / SI"),
    ("imad.tlemcani@univ-pfe.dz", "Portefeuille d'identité numérique universitaire auto-souveraine (SSI / Verifiable Credentials)", "Émission et vérification cryptographique d'attestations étudiantes sans autorité centrale lors de la vérification.", "Blockchain", ["Blockchain", "Cryptography", "Smart Contracts"], ["Solidity", "TypeScript", "Ethereum", "React"], "Recherche", "Destiné à : Master 2 — Sécurité Informatique"),
    ("imad.tlemcani@univ-pfe.dz", "Système décentralisé de notarisation et d'horodatage de mémoires PFE et brevets étudiants", "Ancrage d'empreintes SHA-256 sur blockchain pour prouver l'antériorité des travaux académiques.", "Blockchain", ["Blockchain", "Cryptography", "Frontend Development"], ["Solidity", "Ethereum", "React", "FastAPI"], "Intermédiaire", "Destiné à : Licence 3 — ISIL / Master 2 — Sécurité"),

    # 79-81: Narimane Ould Ali (IHM / Serious Games / AR)
    ("narimane.ouldali@univ-pfe.dz", "Application mobile de réalité augmentée (AR) pour la visualisation 3D de structures de données et algorithmes", "Support pédagogique interactif permettant aux étudiants L1/L2 de manipuler arbres, graphes et tris en AR.", "Développement Mobile", ["Mobile Development", "UI/UX", "Computer Vision"], ["Flutter", "Dart", "OpenCV"], "Intermédiaire", "Destiné à : Licence 3 — ISIL"),
    ("narimane.ouldali@univ-pfe.dz", "Jeu sérieux (Serious Game) web de sensibilisation à la cybersécurité et au phishing", "Scénarios interactifs immersifs formant étudiants et personnel administratif aux bons réflexes sécurité.", "Développement Web", ["UI/UX", "Frontend Development", "Network Security"], ["TypeScript", "React", "FastAPI"], "Intermédiaire", "Destiné à : Licence 3 — ISIL / SI"),
    ("narimane.ouldali@univ-pfe.dz", "Plateforme interactive de rééducation cognitive pour enfants dyslexiques avec suivi orthophoniste", "Exercices ludiques adaptatifs sur tablette/web avec suivi statistique des progrès par les praticiens.", "Développement Web", ["UI/UX", "Frontend Development", "Mobile Development"], ["React", "TypeScript", "Flutter", "PostgreSQL"], "Intermédiaire", "Destiné à : Licence 3 — SI / ISIL"),

    # 82-84: 3 additional cross-domain topics for our earlier professors to hit EXACTLY 120 topics
    ("nesrine.djebbar@univ-pfe.dz", "Framework d'évaluation de la robustesse adversariale des modèles de diagnostic médical (Trustworthy AI)", "Benchmark d'attaques adversariales (FGSM, PGD) et méthodes de défense certifiée sur modèles d'imagerie clinique.", "Intelligence Artificielle", ["Trustworthy AI", "Adversarial Robustness", "Medical Imaging", "Deep Learning"], ["Python", "PyTorch"], "Recherche", "Destiné à : Master 2 — IA"),
    ("sofia.benmoussa@univ-pfe.dz", "Détection automatique d'anomalies de performance dans un cluster Kubernetes par observabilité IA", "Corrélation des métriques Prometheus et logs conteneurs pour anticiper les pannes de microservices.", "Cloud Computing", ["Cloud Architecture", "Observability", "Machine Learning", "DevOps"], ["Kubernetes", "Prometheus", "Python", "Docker"], "Avancé", "Destiné à : Master 2 — RSD / Cloud"),
    ("mehdi.zerrouki@univ-pfe.dz", "Système de veille économique et analyse prédictive des tendances du marché de l'emploi IT", "Collecte automatisée, nettoyage NLP et tableau de bord analytique des compétences les plus demandées.", "Science des Données", ["Data Engineering", "Data Visualization", "NLP", "Big Data"], ["Python", "Apache Spark", "Pandas", "React"], "Intermédiaire", "Destiné à : Licence 3 — SI / Master 2 — Data Science"),
]


def populate_50_120() -> dict:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        dept = db.query(Department).first()
        if not dept:
            dept = Department(
                name="Département d'Informatique",
                code="INFO",
                faculty_id=1,
                faculty_name="Faculté d'Informatique et des Mathématiques",
            )
            db.add(dept)
            db.flush()

        pw_hash = hash_password(DEFAULT_PASSWORD)
        defense_slots = db.query(DefenseSlot).all()

        created_profs = 0
        for pdata in EXTRA_27_PROFESSORS:
            email = pdata["email"].lower().strip()
            user = db.query(User).filter(User.email == email).first()
            if not user:
                user = User(
                    full_name=pdata["full_name"],
                    email=email,
                    password_hash=pw_hash,
                    role=UserRole.PROFESSOR.value,
                    is_active=True,
                )
                db.add(user)
                db.flush()

            prof = db.query(Professor).filter(Professor.user_id == user.id).first()
            if not prof:
                prof = Professor(
                    user_id=user.id,
                    department_id=dept.id,
                    academic_grade=pdata["grade"],
                    academic_specialization=pdata["specialization"],
                    domains=pdata["domains"],
                    technical_skills=pdata["skills"],
                    programming_languages=pdata["languages"],
                    frameworks=pdata["frameworks"],
                    research_interests=pdata["research"],
                    previous_experience=pdata["experience"],
                    supervision_history=[],
                    maximum_supervision_capacity=pdata["max_sup"],
                    maximum_jury_capacity=5,
                    current_supervision_count=0,
                    availability=True,
                    is_jury_eligible=True,
                )
                db.add(prof)
                db.flush()
                created_profs += 1

            for sl in defense_slots:
                exists_av = (
                    db.query(AvailabilitySlot)
                    .filter_by(
                        professor_id=prof.id,
                        date=sl.date,
                        start_time=sl.start_time,
                        end_time=sl.end_time,
                    )
                    .first()
                )
                if not exists_av:
                    db.add(
                        AvailabilitySlot(
                            professor_id=prof.id,
                            date=sl.date,
                            start_time=sl.start_time,
                            end_time=sl.end_time,
                            is_available=True,
                        )
                    )

        # Build lookup for ALL professors by email
        prof_map: Dict[str, Professor] = {}
        for p in db.query(Professor).all():
            u = db.query(User).filter(User.id == p.user_id).first()
            if u:
                prof_map[u.email.lower().strip()] = p

        created_topics = 0
        for prof_email, title, desc, domain, skills, tech, difficulty, profile in EXTRA_84_TOPICS:
            prof = prof_map.get(prof_email.lower().strip())
            if not prof:
                continue
            existing = (
                db.query(ProjectTopic)
                .filter(ProjectTopic.professor_id == prof.id, ProjectTopic.title == title)
                .first()
            )
            if not existing:
                db.add(
                    ProjectTopic(
                        professor_id=prof.id,
                        title=title,
                        description=desc,
                        domain=domain,
                        required_skills=skills,
                        required_technologies=tech,
                        expected_objectives=f"Concevoir, implémenter et évaluer expérimentalement la solution ({domain}).",
                        difficulty_level=difficulty,
                        preferred_student_profile=profile,
                        available_capacity=2,
                        status=TopicStatus.OPEN.value,
                    )
                )
                created_topics += 1

        db.commit()
        return {
            "added_professors": created_profs,
            "added_topics": created_topics,
            "total_professors": db.query(Professor).count(),
            "total_topics": db.query(ProjectTopic).count(),
        }
    finally:
        db.close()


if __name__ == "__main__":
    print("Expansion 50 profs / 120 sujets terminée :", populate_50_120())
