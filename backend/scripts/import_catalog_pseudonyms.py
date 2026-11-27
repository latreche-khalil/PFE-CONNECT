"""Idempotent importer for the 11 anonymized (pseudonymized) professors & 30 PFE proposals.

All professor names, co-supervisor references, and email addresses are fictional pseudonyms
marked [Fictif] for privacy compliance during demonstrations.

Usage:
    python -m scripts.import_catalog_pseudonyms
"""
from __future__ import annotations

from typing import Dict, List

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

PROFESSORS: List[Dict] = [
    {
        "full_name": "Dr. Nadia Saoudi [Fictif]",
        "email": "nadia.saoudi@univ-pfe.dz",
        "grade": "Maître de Conférences",
        "specialization": "Réseaux de Capteurs Sans Fil (WSN), Q-Learning, Data Mining & Développement Web",
        "domains": ["Réseaux et Télécommunications", "Intelligence Artificielle", "Science des Données", "Développement Web"],
        "skills": ["WSN & LoRaWAN", "SDN & Routing", "Reinforcement Learning", "Data Mining", "Machine Learning", "Frontend Development", "Backend Development"],
        "languages": ["Python", "JavaScript", "SQL"],
        "frameworks": ["Scikit-learn", "React", "FastAPI"],
        "research": ["Routage hiérarchique WSN", "Q-Learning", "Règles d'association (Apriori, FP-Growth, Eclat)", "Systèmes de recommandation"],
        "experience": "Encadrement en réseaux de capteurs sans fil (optimisation énergétique par Q-Learning), fouille de données (Apriori, FP-Growth, Eclat), systèmes de recommandation et développement web L3 SI/ISIL.",
        "history": [
            "Routage hiérarchique économe en énergie dans les WSN par Q-Learning",
            "Système de recommandation par règles d'association (Apriori, FP-Growth)",
        ],
        "max_sup": 5,
        "max_jury": 6,
    },
    {
        "full_name": "Pr. Mourad Hamiani [Fictif]",
        "email": "mourad.hamiani@univ-pfe.dz",
        "grade": "Professeur",
        "specialization": "Vision par Ordinateur, Classification & Recherche d'Images (CBIR)",
        "domains": ["Intelligence Artificielle", "Vision par Ordinateur"],
        "skills": ["Computer Vision", "Image Retrieval", "Deep Learning", "CNN", "Machine Learning"],
        "languages": ["Python", "C++"],
        "frameworks": ["PyTorch", "OpenCV", "Scikit-learn"],
        "research": ["Image Classification", "Image Retrieval", "Vision par Ordinateur"],
        "experience": "Spécialiste en classification d'images et recherche d'images par le contenu (Image Retrieval : méthodes et applications).",
        "history": [
            "Image Classification: Methods and Application",
            "Image Retrieval: Methods and Application",
        ],
        "max_sup": 4,
        "max_jury": 6,
    },
    {
        "full_name": "Dr. Salima Berkani [Fictif]",
        "email": "salima.berkani@univ-pfe.dz",
        "grade": "Maître de Conférences",
        "specialization": "Développement Web, Plateformes E-Learning & Systèmes d'Information (SI/ISIL)",
        "domains": ["Développement Web", "Systèmes d'Information", "Génie Logiciel"],
        "skills": ["Information Systems", "Frontend Development", "Backend Development", "REST API", "UI/UX"],
        "languages": ["JavaScript", "TypeScript", "Python", "SQL"],
        "frameworks": ["React", "Node.js", "PostgreSQL"],
        "research": ["Plateformes E-Learning", "Ingénierie Web", "Systèmes d'information"],
        "experience": "Encadrement de projets Licence 3 SI et ISIL en conception et réalisation d'applications web et plateformes d'e-learning.",
        "history": [
            "Conception et réalisation d'une plateforme d'e-learning",
            "Conception et réalisation d'applications web éducatives",
        ],
        "max_sup": 4,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Kamel Derradji [Fictif]",
        "email": "kamel.derradji@univ-pfe.dz",
        "grade": "Maître de Conférences",
        "specialization": "Intelligence Artificielle, Reconnaissance de Formes, Extraction de Connaissances & ISI/GLAA",
        "domains": ["Intelligence Artificielle", "Vision par Ordinateur", "Systèmes d'Information", "Génie Logiciel"],
        "skills": ["Image Retrieval", "Computer Vision", "Machine Learning", "Data Mining", "NLP", "Algorithms"],
        "languages": ["Python", "Java"],
        "frameworks": ["Scikit-learn", "OpenCV", "PyTorch"],
        "research": ["Reconnaissance de chiffres manuscrits", "Extraction de connaissances (Al-Qur'an)", "Traitement de courbes et jeux combinatoires"],
        "experience": "Travaux en reconnaissance d'écriture manuscrite, extraction de connaissances à partir de corpus textuels (Al-Qur'an), numérisation de courbes et analyse critique de jeux (Scrabble).",
        "history": [
            "Handwritten digit recognition",
            "Extraction of knowledge from Al-Qur'an",
            "Transformation of a curve to a table of values",
        ],
        "max_sup": 5,
        "max_jury": 6,
    },
    {
        "full_name": "Dr. Hakim Benyahia [Fictif]",
        "email": "hakim.benyahia@univ-pfe.dz",
        "grade": "Maître de Conférences",
        "specialization": "Sécurité des Infrastructures Réseau (OPNsense/pfSense) & ERP Odoo (Paie Publique)",
        "domains": ["Cybersécurité", "Réseaux et Télécommunications", "Systèmes d'Information", "Génie Logiciel"],
        "skills": ["Firewall & OPNsense", "Network Security", "Intrusion Detection", "SIEM", "Odoo & ERP", "Information Systems", "CI/CD", "Testing"],
        "languages": ["Python", "SQL", "Bash"],
        "frameworks": ["PostgreSQL", "Docker", "Linux"],
        "research": ["Architecture sécurité défense en profondeur (OPNsense, Suricata, WireGuard, Wazuh)", "Moteur de paie statutaire Odoo 19"],
        "experience": "Architectures réseau sécurisées (OPNsense, pfSense, VLAN, CARP, Suricata IDS/IPS, RADIUS/LDAP, WireGuard, CrowdSec, Wazuh/Graylog, Proxmox/GNS3) et développement ERP Odoo 19 (Python, ORM, XML, QWeb, PostgreSQL).",
        "history": [
            "Next-Generation Security Architecture Based on OPNsense",
            "Statutory Payroll Engine on Odoo 19 Community",
        ],
        "max_sup": 4,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Meriem Kaddour [Fictif]",
        "email": "meriem.kaddour@univ-pfe.dz",
        "grade": "Maître de Conférences",
        "specialization": "Cybersécurité Cloud-Native, Zero-Knowledge Santé, ERP, Miroirs Numériques & Startups",
        "domains": ["Cybersécurité", "Intelligence Artificielle", "Cloud Computing", "Systèmes d'Information", "Développement Mobile"],
        "skills": ["Privacy-Preserving AI", "SIEM", "RAG & LLM", "Cloud Architecture", "Odoo & ERP", "Digital Twin", "Mobile Development", "Network Security"],
        "languages": ["Python", "TypeScript", "Dart"],
        "frameworks": ["Docker", "Kubernetes", "Flutter", "React", "FastAPI"],
        "research": ["Partage médical Zero-Knowledge (MedGuard-DZ)", "SIEM cloud-native avec triage LLM", "Miroir numérique transport intelligent", "ERP industriel & santé mobile (HawaCare)"],
        "experience": "Encadrement de projets innovants et Startups en santé numérique sécurisée (Zero-Knowledge, HawaCare), SIEM cloud-native assisté par LLM, ERP industriel et jumeaux numériques.",
        "history": [
            "MedGuard-DZ : partage de données de santé Zero-Knowledge",
            "SIEM cloud-native avec triage par LLM sécurisé",
            "ERP portuaire & assistant mobile HawaCare",
        ],
        "max_sup": 6,
        "max_jury": 6,
    },
    {
        "full_name": "Dr. Younes Mekki [Fictif]",
        "email": "younes.mekki@univ-pfe.dz",
        "grade": "Maître de Conférences",
        "specialization": "Cryptographie Post-Quantique sur Systèmes Embarqués/IoT & Applications Web Django",
        "domains": ["Cybersécurité", "Systèmes Embarqués et IoT", "Développement Web", "Optimisation et Recherche Opérationnelle"],
        "skills": ["Post-Quantum Cryptography", "Cryptography", "Embedded Systems", "IoT", "WSN & LoRaWAN", "Scheduling", "Backend Development"],
        "languages": ["C", "Python"],
        "frameworks": ["ESP32", "Django", "PostgreSQL", "Celery & Redis", "Docker", "Pandas"],
        "research": ["Cryptographie post-quantique (ML-KEM, ML-DSA) sur ESP32 / LoRaWAN / BLE", "Ordonnancement automatique par priorité pour applications web médicales"],
        "experience": "Évaluation de la cryptographie post-quantique (ML-KEM-768, ML-DSA-44, PQClean, mbedTLS, QEMU/Wokwi) sur ESP32 et développement full-stack Django 5.2, PostgreSQL, Celery, Redis et Docker Compose.",
        "history": [
            "Cost of post-quantum cryptography on ESP32 over LoRaWAN/BLE",
            "Web application with priority-based scheduling in Django/Celery",
        ],
        "max_sup": 4,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Amine Bensaad [Fictif]",
        "email": "amine.bensaad@univ-pfe.dz",
        "grade": "Maître de Conférences",
        "specialization": "Cloud Computing Éco-énergétique, Optimisation par Métaheuristiques & Plateformes NLP",
        "domains": ["Cloud Computing", "Intelligence Artificielle", "Optimisation et Recherche Opérationnelle", "Développement Web"],
        "skills": ["VM Placement & Green Cloud", "Cloud Architecture", "Metaheuristics", "Scheduling", "NLP", "Machine Learning", "Deep Learning", "Time Series"],
        "languages": ["Python", "TypeScript"],
        "frameworks": ["Scikit-learn", "PyTorch", "TensorFlow", "React", "FastAPI"],
        "research": ["Placement prédictif de VM sous contraintes SLA (Random Forest, XGBoost, LSTM, GRU)", "Gestion intelligente de conférences scientifiques (NLP + métaheuristiques)"],
        "experience": "Spécialiste en centres de données Cloud éco-énergétiques (prédiction de charge LSTM/GRU/XGBoost et placement de VMs sous SLA) ainsi qu'en systèmes intelligents de gestion de conférences (appariement NLP et planification par métaheuristiques).",
        "history": [
            "Predictive Energy-Efficient VM Placement under SLA Constraints",
            "SmartConf: Intelligent Web Platform for Scientific Conference Management",
        ],
        "max_sup": 4,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Reda Mahdi [Fictif]",
        "email": "reda.mahdi@univ-pfe.dz",
        "grade": "Maître de Conférences",
        "specialization": "Deep Learning Efficace (Transformers, MoE, MoR), Concept Drift & Systèmes RAG",
        "domains": ["Intelligence Artificielle", "Traitement Automatique du Langage", "Science des Données"],
        "skills": ["RAG & LLM", "Transformers", "Deep Learning", "Machine Learning", "NLP", "Adversarial Robustness"],
        "languages": ["Python"],
        "frameworks": ["PyTorch", "Hugging Face", "Scikit-learn", "FastAPI"],
        "research": ["Mixture-of-Recursions & Mixture-of-Experts (MoE)", "Détection de Concept Drift", "Retrieval-Augmented Generation (RAG) académique"],
        "experience": "Recherche avancée en architectures Transformers efficaces (Mixture-of-Experts, Mixture-of-Recursions, calcul adaptatif), détection de dérive conceptuelle (Concept Drift) et assistants universitaires RAG.",
        "history": [
            "Adaptive Computation in Transformer Models Using Mixture-of-Recursions",
            "Efficient Deep Learning Using Mixture-of-Experts Architectures",
            "University Academic Assistant Based on RAG",
        ],
        "max_sup": 5,
        "max_jury": 6,
    },
    {
        "full_name": "Dr. Omar Ziane [Fictif]",
        "email": "omar.ziane@univ-pfe.dz",
        "grade": "Maître de Conférences",
        "specialization": "Applications Web & Systèmes d'Information de Gestion (L3 SI / ISIL)",
        "domains": ["Développement Web", "Systèmes d'Information", "Génie Logiciel"],
        "skills": ["Information Systems", "Frontend Development", "Backend Development", "REST API", "UI/UX"],
        "languages": ["TypeScript", "JavaScript", "Python", "SQL"],
        "frameworks": ["React", "Node.js", "PostgreSQL"],
        "research": ["Applications web de gestion universitaire", "Suivi pédagogique et budgétaire"],
        "experience": "Encadrement de projets Licence 3 SI et ISIL portant sur les applications web de gestion du budget étudiant et de suivi de l'avancement pédagogique.",
        "history": [
            "Application web de gestion du budget étudiant",
            "Application web de suivi de l'avancement pédagogique",
        ],
        "max_sup": 4,
        "max_jury": 5,
    },
    {
        "full_name": "Dr. Sabrina Lounis [Fictif]",
        "email": "sabrina.lounis@univ-pfe.dz",
        "grade": "Maître de Conférences",
        "specialization": "Trustworthy AI, Robustesse sous Distribution Shift & Détection Audio Deepfake (SSL)",
        "domains": ["Intelligence Artificielle", "Trustworthy AI"],
        "skills": ["Trustworthy AI", "Adversarial Robustness", "Self-Supervised Learning", "Deep Learning", "Machine Learning", "Explainable AI"],
        "languages": ["Python"],
        "frameworks": ["PyTorch", "Scikit-learn", "TensorFlow"],
        "research": ["Robustesse des modèles ML sous Distribution Shift", "Détection d'Audio Deepfake par Self-Supervised Learning", "Trustworthy AI"],
        "experience": "Travaux de recherche sur la robustesse des modèles d'apprentissage automatique face au changement de distribution (Distribution Shift) et la détection de deepfakes audio par apprentissage auto-supervisé (Self-Supervised Learning).",
        "history": [
            "Robustness of Machine Learning Models Under Distribution Shift",
            "Audio Deepfake Detection Using Self-Supervised Learning",
        ],
        "max_sup": 4,
        "max_jury": 5,
    },
]

TOPICS: List[Dict] = [
    # Dr. Nadia Saoudi [Fictif]
    {
        "prof_email": "nadia.saoudi@univ-pfe.dz",
        "title": "[projet-1] Amélioration adaptative d’un protocole de routage hiérarchique économe en énergie basé sur le Q-Learning dans les réseaux de capteurs sans fil",
        "description": "Ce projet vise à améliorer les performances énergétiques d’un protocole de routage hiérarchique basé sur le Q-Learning dans les réseaux de capteurs sans fil (WSN). L'objectif est de proposer une approche adaptative permettant d'optimiser la consommation d'énergie, de prolonger la durée de vie du réseau et d'améliorer ses performances. Une étude comparative avec le protocole original sera réalisée à travers des simulations.",
        "domain": "Réseaux et Télécommunications",
        "skills": ["WSN & LoRaWAN", "SDN & Routing", "Reinforcement Learning"],
        "tech": ["Python"],
        "objectives": "Optimiser la consommation énergétique des WSN et comparer expérimentalement par simulation.",
        "difficulty": "Avancé",
        "profile": "Destiné à : master2_rsd",
        "capacity": 2,
    },
    {
        "prof_email": "nadia.saoudi@univ-pfe.dz",
        "title": "[projet-2] Conception et réalisation d'un système intelligent d'analyse et de recommandation basé sur les règles d'association",
        "description": "Ce projet vise à concevoir et développer un système intelligent d'analyse de données et de recommandation basé sur les techniques de Data Mining. Le système permettra d'extraire des motifs fréquents à l'aide d'algorithmes tels qu'Apriori, FP-Growth et Eclat, de générer des règles d'association et de proposer des recommandations pertinentes à partir des connaissances extraites.",
        "domain": "Intelligence Artificielle",
        "skills": ["Data Mining", "Machine Learning"],
        "tech": ["Python", "Scikit-learn"],
        "objectives": "Comparer Apriori, FP-Growth et Eclat et évaluer la pertinence des recommandations.",
        "difficulty": "Avancé",
        "profile": "Destiné à : master2_ia",
        "capacity": 2,
    },
    {
        "prof_email": "nadia.saoudi@univ-pfe.dz",
        "title": "[projet-3] Conception et développement d'un site Web de restauration et de livraison à domicile",
        "description": "Ce projet vise à concevoir et développer un site Web permettant aux clients de consulter les menus d'un restaurant, de passer des commandes en ligne et de demander une livraison à domicile, avec un espace administrateur complet.",
        "domain": "Développement Web",
        "skills": ["Frontend Development", "Backend Development", "REST API"],
        "tech": ["React", "JavaScript", "SQL"],
        "objectives": "Livrer une plateforme complète client + administration de gestion des commandes et livraisons.",
        "difficulty": "Intermédiaire",
        "profile": "Destiné à : licence3_si, licence3_isil",
        "capacity": 2,
    },
    # Pr. Mourad Hamiani [Fictif]
    {
        "prof_email": "mourad.hamiani@univ-pfe.dz",
        "title": "[projet-5] Image Classification: Methods and Application",
        "description": "Étude approfondie des méthodes classiques et profondes de classification d'images et réalisation d'une application expérimentale (1 à 2 étudiants).",
        "domain": "Intelligence Artificielle",
        "skills": ["Computer Vision", "Deep Learning", "CNN"],
        "tech": ["Python", "PyTorch", "OpenCV"],
        "objectives": "Comparer les approches de classification d'images et déployer une application concrète.",
        "difficulty": "Avancé",
        "profile": "Destiné à : tous les master 2 (1 à 2 étudiants)",
        "capacity": 2,
    },
    {
        "prof_email": "mourad.hamiani@univ-pfe.dz",
        "title": "[projet-6] Image Retrieval : Methods and Application",
        "description": "Étude des méthodes de recherche d'images par le contenu (Image Retrieval / CBIR) et réalisation d'une application d'indexation et recherche visuelle (1 à 2 étudiants).",
        "domain": "Intelligence Artificielle",
        "skills": ["Image Retrieval", "Computer Vision", "Deep Learning"],
        "tech": ["Python", "PyTorch", "OpenCV"],
        "objectives": "Évaluer les descripteurs visuels et concevoir un moteur de recherche d'images.",
        "difficulty": "Avancé",
        "profile": "Destiné à : tous les master 2 (1 à 2 étudiants)",
        "capacity": 2,
    },
    # Dr. Salima Berkani [Fictif]
    {
        "prof_email": "salima.berkani@univ-pfe.dz",
        "title": "[projet-8] Conception et réalisation d'une plateforme d'e-learning",
        "description": "Conception et réalisation d'une plateforme d'e-learning destinée aux étudiants Licence 3 SI et ISIL. Le titre définitif sera communiqué ultérieurement.",
        "domain": "Développement Web",
        "skills": ["Information Systems", "Frontend Development", "Backend Development"],
        "tech": ["React", "Node.js", "PostgreSQL"],
        "objectives": "Fournir un environnement numérique d'apprentissage complet.",
        "difficulty": "Intermédiaire",
        "profile": "Destiné à : licence3_si, licence3_isil",
        "capacity": 2,
    },
    {
        "prof_email": "salima.berkani@univ-pfe.dz",
        "title": "[projet-9] Conception et réalisation d'une application web",
        "description": "Conception et réalisation d'une application web complète de gestion (Licence 3 SI / ISIL). Le titre définitif sera communiqué ultérieurement.",
        "domain": "Développement Web",
        "skills": ["Frontend Development", "Backend Development", "REST API"],
        "tech": ["React", "TypeScript", "SQL"],
        "objectives": "Concevoir, développer et tester une application web modulaire.",
        "difficulty": "Intermédiaire",
        "profile": "Destiné à : licence3_si, licence3_isil",
        "capacity": 2,
    },
    # Dr. Kamel Derradji [Fictif]
    {
        "prof_email": "kamel.derradji@univ-pfe.dz",
        "title": "[projet-10] Handwritten digit recognition",
        "description": "Conception et implémentation d'un système de reconnaissance automatique de chiffres manuscrits (Handwritten digit recognition).",
        "domain": "Intelligence Artificielle",
        "skills": ["Image Retrieval", "Computer Vision", "Machine Learning"],
        "tech": ["Python", "OpenCV", "Scikit-learn"],
        "objectives": "Atteindre une reconnaissance fiable de chiffres manuscrits.",
        "difficulty": "Avancé",
        "profile": "Destiné à : master2_glaa",
        "capacity": 2,
    },
    {
        "prof_email": "kamel.derradji@univ-pfe.dz",
        "title": "[projet-11] Transformation of a curve to a table of values",
        "description": "Transformation automatique d'une courbe graphique en table de valeurs numériques exploitables.",
        "domain": "Vision par Ordinateur",
        "skills": ["Computer Vision", "Algorithms"],
        "tech": ["Python", "OpenCV"],
        "objectives": "Extraire avec précision les coordonnées numériques à partir d'une image de courbe.",
        "difficulty": "Avancé",
        "profile": "Destiné à : master2_isi",
        "capacity": 2,
    },
    {
        "prof_email": "kamel.derradji@univ-pfe.dz",
        "title": "[projet-12] Extraction of knowledge from Al-Qur'an",
        "description": "Extraction automatique de connaissances structurées à partir du texte du Saint Coran (Al-Qur'an) par méthodes IA et fouille textuelle.",
        "domain": "Intelligence Artificielle",
        "skills": ["NLP", "Data Mining"],
        "tech": ["Python"],
        "objectives": "Construire une base de connaissances structurée et interrogeable.",
        "difficulty": "Recherche",
        "profile": "Destiné à : master2_ia, master2_isi",
        "capacity": 2,
    },
    {
        "prof_email": "kamel.derradji@univ-pfe.dz",
        "title": "[projet-13] Scrabble games: observations and critics",
        "description": "Étude analytique, observations et critiques algorithmiques autour des jeux de Scrabble et stratégies automatisées.",
        "domain": "Intelligence Artificielle",
        "skills": ["Algorithms", "Machine Learning"],
        "tech": ["Python", "Java"],
        "objectives": "Analyser les stratégies et mécanismes algorithmiques du jeu Scrabble.",
        "difficulty": "Intermédiaire",
        "profile": "Destiné à : master2_ia, master2_si, master2_isi",
        "capacity": 2,
    },
    # Dr. Hakim Benyahia [Fictif]
    {
        "prof_email": "hakim.benyahia@univ-pfe.dz",
        "title": "[projet-15] Design and Deployment of a Next-Generation Security Architecture Based on the Open-Source Firewall OPNsense",
        "description": "Audit a university network and design and deploy a segmented, defence-in-depth architecture on OPNsense: VLAN segmentation (administration, teaching labs, students/Wi-Fi, servers/DMZ hosting Odoo and Proxmox/Coolify), CARP high availability, Suricata IDS/IPS, captive portal with RADIUS/LDAP authentication, WireGuard VPN for remote staff, reverse proxy with automatic TLS (ACME), CrowdSec, and centralised logging and monitoring (Wazuh/Graylog, NetFlow). Validation via Proxmox/GNS3 virtual lab, Kali Linux controlled attacks, and pfSense-vs-OPNsense comparison. Report in English (LaTeX), work tracked on GitHub.",
        "domain": "Cybersécurité",
        "skills": ["Firewall & OPNsense", "Network Security", "Intrusion Detection", "SIEM"],
        "tech": ["Linux", "Docker"],
        "objectives": "Deliver hardened OPNsense security architecture, validation lab, pfSense comparison and English LaTeX report.",
        "difficulty": "Avancé",
        "profile": "Destiné à : tous les master 2 (TCP/IP, routing/VLANs, Linux, security fundamentals)",
        "capacity": 2,
    },
    {
        "prof_email": "hakim.benyahia@univ-pfe.dz",
        "title": "[projet-16] Design and Implementation of a Statutory Payroll Engine for Algerian Public Higher-Education Institutions on Odoo 19 Community",
        "description": "Design and develop a statutory payroll engine as an Odoo 19 Community module: monthly payslips (indexed base salary, allowances, CNAS and IRG deductions), retroactive recalculations after grade/index changes, legal traceability of every rule to its JORADP source, and outputs (bank transfer statement, G50 and DAS declarations, budget reports). Spec-driven development, automated tests in CI. Stack: Odoo 19 (Python, ORM, XML views, QWeb), PostgreSQL, Docker, GitHub. Report in English (LaTeX).",
        "domain": "Systèmes d'Information",
        "skills": ["Odoo & ERP", "Information Systems", "Testing", "CI/CD"],
        "tech": ["Python", "PostgreSQL", "Docker"],
        "objectives": "Deliver tested Odoo 19 Algerian public payroll engine with legal JORADP traceability and English LaTeX report.",
        "difficulty": "Avancé",
        "profile": "Destiné à : tous les master 2 (Python, databases, OOP)",
        "capacity": 2,
    },
    # Dr. Meriem Kaddour [Fictif]
    {
        "prof_email": "meriem.kaddour@univ-pfe.dz",
        "title": "[projet-20] MedGuard-DZ : Solution de partage de données de santé inter-hospitalière sans divulgation (Zero-Knowledge) centrée sur le consentement du patient",
        "description": "Projet Startup : Solution de partage de données de santé inter-hospitalière sans divulgation (Zero-Knowledge) centrée sur le consentement du patient.",
        "domain": "Cybersécurité",
        "skills": ["Privacy-Preserving AI", "Cryptography", "Information Systems"],
        "tech": ["Python", "React", "Docker"],
        "objectives": "Garantir l'échange inter-hospitalier sécurisé avec preuves Zero-Knowledge et consentement patient.",
        "difficulty": "Avancé",
        "profile": "Destiné à : master2_rsd, master2_si (Projet Startup)",
        "capacity": 2,
    },
    {
        "prof_email": "meriem.kaddour@univ-pfe.dz",
        "title": "[projet-23] SIEM cloud-native avec détection mesurée et triage par LLM sécurisé",
        "description": "SIEM cloud-native pour environnements conteneurisés et cloud, qui détecte et réagit automatiquement de manière contrôlée face aux attaques avec triage assisté par LLM sécurisé.",
        "domain": "Cybersécurité",
        "skills": ["SIEM", "Cloud Architecture", "RAG & LLM", "Intrusion Detection"],
        "tech": ["Python", "Docker", "Kubernetes"],
        "objectives": "Concevoir un SIEM cloud-native combinant détection fiable et triage LLM contrôlé.",
        "difficulty": "Avancé",
        "profile": "Destiné à : master2_ia, master2_si",
        "capacity": 2,
    },
    {
        "prof_email": "meriem.kaddour@univ-pfe.dz",
        "title": "[projet-26] Conception et réalisation d’une solution ERP pour une Entreprise Portuaire",
        "description": "L'idée du projet est de concevoir et construire une solution ERP sur mesure pour une entreprise portuaire.",
        "domain": "Systèmes d'Information",
        "skills": ["Odoo & ERP", "Information Systems", "Software Architecture"],
        "tech": ["Python", "PostgreSQL", "React"],
        "objectives": "Développer un ERP modulaire adapté aux processus métier portuaires.",
        "difficulty": "Avancé",
        "profile": "Destiné à : master2_ia, master2_rsd, master2_isi",
        "capacity": 2,
    },
    {
        "prof_email": "meriem.kaddour@univ-pfe.dz",
        "title": "[projet-27] Miroir numérique dans le transport intelligent",
        "description": "L'idée est de concevoir et simuler une réplique virtuelle (Digital Twin / Miroir numérique) dans le domaine du transport intelligent.",
        "domain": "Intelligence Artificielle",
        "skills": ["Digital Twin", "IoT", "Machine Learning"],
        "tech": ["Python", "Docker"],
        "objectives": "Modéliser et simuler un jumeau numérique pour optimiser le transport intelligent.",
        "difficulty": "Avancé",
        "profile": "Destiné à : master2_ia, master2_si",
        "capacity": 2,
    },
    {
        "prof_email": "meriem.kaddour@univ-pfe.dz",
        "title": "[projet-28] HawaCare",
        "description": "Projet Startup : HawaCare est une application mobile qui se définit comme l'assistant de santé de poche de la femme et plus spécialement la femme algérienne.",
        "domain": "Développement Mobile",
        "skills": ["Mobile Development", "UI/UX", "REST API"],
        "tech": ["Flutter", "FastAPI"],
        "objectives": "Concevoir une application mobile de santé féminine intuitive et sécurisée.",
        "difficulty": "Intermédiaire",
        "profile": "Destiné à : master2_ia, master2_glaa, master2_isi (Projet Startup)",
        "capacity": 2,
    },
    # Dr. Younes Mekki [Fictif]
    {
        "prof_email": "younes.mekki@univ-pfe.dz",
        "title": "[projet-37] Cost of post-quantum cryptography on the ESP32 microcontroller: simulation study and impact on low-data-rate IoT communications",
        "description": "Simulation study of the cost of post-quantum cryptography (ML-KEM, ML-DSA) on an ESP32 microcontroller, compared with X25519 and ECDSA, in computation time, memory and transmission time over low-data-rate IoT links (LoRaWAN, BLE). Objective: Measure instructions, memory and program size of ML-KEM-768, ML-DSA-44, X25519 and ECDSA P-256 on simulated ESP32, then compute transmission time over LoRaWAN and BLE. Tools: C, ESP-IDF, Espressif QEMU, Wokwi, PQClean, mbedTLS, Python, pandas, matplotlib.",
        "domain": "Cybersécurité",
        "skills": ["Post-Quantum Cryptography", "Cryptography", "Embedded Systems", "WSN & LoRaWAN"],
        "tech": ["C", "ESP32", "Python", "Pandas"],
        "objectives": "Benchmark ML-KEM-768/ML-DSA-44 vs X25519/ECDSA on simulated ESP32 over LoRaWAN and BLE.",
        "difficulty": "Recherche",
        "profile": "Destiné à : master2_si",
        "capacity": 2,
    },
    {
        "prof_email": "younes.mekki@univ-pfe.dz",
        "title": "[projet-39] Design and development of a web application for managing appointments in a specialist doctor’s practice, with automatic priority-based scheduling",
        "description": "Web application for managing appointments of a specialist doctor’s practice, replacing phone and notebook: online requests ranked by priority, automatic proposal of time slots, automatic reminders and waiting list to reduce no-shows. Four areas (patient, secretary, doctor, administrator) with automatic priority-based scheduling evaluated against FIFO. Tools: Python, Django 5.2, Bootstrap 5, FullCalendar, PostgreSQL, Celery, Redis, Docker Compose, Nginx.",
        "domain": "Développement Web",
        "skills": ["Scheduling", "Backend Development", "Information Systems"],
        "tech": ["Python", "Django", "PostgreSQL", "Celery & Redis", "Docker"],
        "objectives": "Deliver 4-role medical appointment platform with priority-based scheduling evaluated vs FIFO.",
        "difficulty": "Intermédiaire",
        "profile": "Destiné à : licence3_si, licence3_isil",
        "capacity": 2,
    },
    # Dr. Amine Bensaad [Fictif]
    {
        "prof_email": "amine.bensaad@univ-pfe.dz",
        "title": "[projet-40] Design and Development of an Intelligent Web Platform for Scientific Conference Management",
        "description": "SmartConf manages the full scientific conference lifecycle (paper submission, peer review, program scheduling, participants) with an NLP module matching papers to reviewers based on content/expertise while respecting workload limits and conflicts of interest, plus a metaheuristic-based scheduling module assigning coherent sessions to physical/virtual rooms.",
        "domain": "Intelligence Artificielle",
        "skills": ["NLP", "Metaheuristics", "Scheduling", "Frontend Development", "Backend Development"],
        "tech": ["Python", "React", "FastAPI"],
        "objectives": "Build SmartConf with NLP reviewer matching and metaheuristic conference scheduling.",
        "difficulty": "Avancé",
        "profile": "Destiné à : Master 2 (parcours multiples)",
        "capacity": 2,
    },
    {
        "prof_email": "amine.bensaad@univ-pfe.dz",
        "title": "[projet-41] Predictive Energy-Efficient Virtual Machine Placement under SLA Constraints with Minimized Migrations in Cloud Data Centers",
        "description": "Predictive VM placement approach based on workload forecasting using ML (Random Forest, XGBoost) and Deep Learning (LSTM, GRU) to predict CPU/memory usage of VMs and hosts, integrating predictions into consolidation to minimize energy consumption, SLA violations (SLAV), and unnecessary migrations (ESV metric) on real-world workload traces.",
        "domain": "Cloud Computing",
        "skills": ["VM Placement & Green Cloud", "Cloud Architecture", "Machine Learning", "Deep Learning", "Time Series"],
        "tech": ["Python", "Scikit-learn", "PyTorch"],
        "objectives": "Compare predictive ML/DL VM placement against reactive heuristics using MAE, RMSE, energy, SLAV and ESV.",
        "difficulty": "Recherche",
        "profile": "Destiné à : Master 2 (parcours multiples)",
        "capacity": 2,
    },
    # Dr. Reda Mahdi [Fictif]
    {
        "prof_email": "reda.mahdi@univ-pfe.dz",
        "title": "[projet-45] Adaptive Computation in Transformer Models Using Mixture-of-Recursions",
        "description": "Étude et implémentation du calcul adaptatif dans les modèles Transformers utilisant l'architecture Mixture-of-Recursions pour réduire le coût d'inférence tout en préservant la performance.",
        "domain": "Intelligence Artificielle",
        "skills": ["RAG & LLM", "Transformers", "Deep Learning"],
        "tech": ["Python", "PyTorch", "Hugging Face"],
        "objectives": "Implémenter et évaluer Mixture-of-Recursions sur benchmarks Transformers.",
        "difficulty": "Recherche",
        "profile": "Destiné à : master2_ia",
        "capacity": 2,
    },
    {
        "prof_email": "reda.mahdi@univ-pfe.dz",
        "title": "[projet-46] Efficient Deep Learning Using Mixture-of-Experts Architectures",
        "description": "Conception et évaluation d'architectures Mixture-of-Experts (MoE) pour un apprentissage profond efficace en calcul et mémoire.",
        "domain": "Intelligence Artificielle",
        "skills": ["RAG & LLM", "Transformers", "Deep Learning"],
        "tech": ["Python", "PyTorch"],
        "objectives": "Évaluer le compromis coût/précision des architectures Mixture-of-Experts.",
        "difficulty": "Recherche",
        "profile": "Destiné à : master2_ia",
        "capacity": 2,
    },
    {
        "prof_email": "reda.mahdi@univ-pfe.dz",
        "title": "[projet-47] Detecting Concept Drift in Machine Learning Systems",
        "description": "Étude et développement de mécanismes automatiques de détection de dérive conceptuelle (Concept Drift) dans les systèmes de Machine Learning en production.",
        "domain": "Intelligence Artificielle",
        "skills": ["Adversarial Robustness", "Machine Learning"],
        "tech": ["Python", "Scikit-learn"],
        "objectives": "Concevoir et évaluer un détecteur de Concept Drift sur flux de données évolutifs.",
        "difficulty": "Avancé",
        "profile": "Destiné à : master2_ia",
        "capacity": 2,
    },
    {
        "prof_email": "reda.mahdi@univ-pfe.dz",
        "title": "[projet-48] University Academic Assistant Based on Retrieval-Augmented Generation",
        "description": "Conception et réalisation d'un assistant académique universitaire basé sur l'architecture Retrieval-Augmented Generation (RAG) pour répondre de manière fiable aux questions réglementaires et pédagogiques.",
        "domain": "Intelligence Artificielle",
        "skills": ["RAG & LLM", "NLP", "Transformers"],
        "tech": ["Python", "PyTorch", "Hugging Face", "FastAPI"],
        "objectives": "Développer un pipeline RAG universitaire avec évaluation de fidélité des réponses.",
        "difficulty": "Avancé",
        "profile": "Destiné à : master2_si, master2_ia",
        "capacity": 2,
    },
    # Dr. Omar Ziane [Fictif]
    {
        "prof_email": "omar.ziane@univ-pfe.dz",
        "title": "[projet-50] Conception et réalisation d'une application web de gestion du budget étudiant",
        "description": "Conception et réalisation d'une application web complète permettant aux étudiants de planifier, suivre et analyser leur budget mensuel et leurs dépenses.",
        "domain": "Développement Web",
        "skills": ["Frontend Development", "Backend Development", "Information Systems"],
        "tech": ["React", "TypeScript", "PostgreSQL"],
        "objectives": "Livrer une application web ergonomique de suivi budgétaire étudiant.",
        "difficulty": "Intermédiaire",
        "profile": "Destiné à : licence3_si, licence3_isil",
        "capacity": 2,
    },
    {
        "prof_email": "omar.ziane@univ-pfe.dz",
        "title": "[projet-51] Conception et réalisation d’une application web de suivi de l’avancement pédagogique",
        "description": "Conception et réalisation d'une application web dédiée au suivi de l'avancement pédagogique des modules, cours et séances au sein du département.",
        "domain": "Systèmes d'Information",
        "skills": ["Information Systems", "Frontend Development", "Backend Development"],
        "tech": ["React", "Node.js", "PostgreSQL"],
        "objectives": "Fournir un tableau de bord de suivi pédagogique pour enseignants et administration.",
        "difficulty": "Intermédiaire",
        "profile": "Destiné à : licence3_si, licence3_isil",
        "capacity": 2,
    },
    # Dr. Sabrina Lounis [Fictif]
    {
        "prof_email": "sabrina.lounis@univ-pfe.dz",
        "title": "[projet-55] Robustness of Machine Learning Models Under Distribution Shift",
        "description": "Étude de la robustesse des modèles de Machine Learning face au changement de distribution (Distribution Shift). Le contenu du sujet peut être ajusté selon le niveau des étudiants.",
        "domain": "Intelligence Artificielle",
        "skills": ["Trustworthy AI", "Adversarial Robustness", "Machine Learning", "Deep Learning"],
        "tech": ["Python", "PyTorch", "Scikit-learn"],
        "objectives": "Évaluer et renforcer la robustesse de modèles ML sous différents scénarios de Distribution Shift.",
        "difficulty": "Recherche",
        "profile": "Destiné à : master2_ia",
        "capacity": 2,
    },
    {
        "prof_email": "sabrina.lounis@univ-pfe.dz",
        "title": "[projet-57] Audio Deepfake Detection Using Self-Supervised Learning",
        "description": "Conception d'un système de détection d'Audio Deepfakes exploitant l'apprentissage auto-supervisé (Self-Supervised Learning). Le contenu peut être ajusté selon le niveau des étudiants.",
        "domain": "Intelligence Artificielle",
        "skills": ["Self-Supervised Learning", "Deep Learning", "Trustworthy AI"],
        "tech": ["Python", "PyTorch"],
        "objectives": "Détecter les voix synthétiques/deepfakes avec représentations auto-supervisées.",
        "difficulty": "Recherche",
        "profile": "Destiné à : master2_ia",
        "capacity": 2,
    },
]


def import_all() -> dict:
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

        prof_by_email: Dict[str, Professor] = {}
        created_profs = 0

        for pdata in PROFESSORS:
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
                    supervision_history=pdata["history"],
                    maximum_supervision_capacity=pdata["max_sup"],
                    maximum_jury_capacity=pdata["max_jury"],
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

            prof_by_email[email] = prof

        created_topics = 0
        for tdata in TOPICS:
            prof = prof_by_email[tdata["prof_email"].lower().strip()]
            existing_topic = (
                db.query(ProjectTopic)
                .filter(ProjectTopic.professor_id == prof.id, ProjectTopic.title == tdata["title"])
                .first()
            )
            if not existing_topic:
                db.add(
                    ProjectTopic(
                        professor_id=prof.id,
                        title=tdata["title"],
                        description=tdata["description"],
                        domain=tdata["domain"],
                        required_skills=tdata["skills"],
                        required_technologies=tdata["tech"],
                        expected_objectives=tdata["objectives"],
                        difficulty_level=tdata["difficulty"],
                        preferred_student_profile=tdata["profile"],
                        available_capacity=tdata["capacity"],
                        status=TopicStatus.OPEN.value,
                    )
                )
                created_topics += 1

        db.commit()
        return {
            "created_professors": created_profs,
            "created_topics": created_topics,
            "total_professors_in_db": db.query(Professor).count(),
            "total_topics_in_db": db.query(ProjectTopic).count(),
        }
    finally:
        db.close()


if __name__ == "__main__":
    print("Import pseudonymisé terminé :", import_all())
