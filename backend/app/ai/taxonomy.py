"""Bilingual (French/English) structured Computer Science skill & domain taxonomy.

Every extraction is grounded in explicit pattern matches against the input text.
Never fabricates unmentioned skills.
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from typing import Dict, List, Set, Tuple


def normalize_text(text: str) -> str:
    """Lowercase and fold accents for robust FR/EN matching."""
    nfkd = unicodedata.normalize("NFKD", text.lower())
    return "".join(ch for ch in nfkd if not unicodedata.combining(ch))


@dataclass(frozen=True)
class TaxonomyEntry:
    canonical: str
    category: str  # "skill", "language", "framework", "research"
    domains: Tuple[str, ...]
    patterns: Tuple[str, ...]  # regex or phrase patterns (normalized)


DOMAIN_KEYWORDS: Dict[str, Tuple[str, ...]] = {
    "Intelligence Artificielle": (
        "intelligence artificielle", "artificial intelligence", "deep learning", "apprentissage profond",
        "machine learning", "apprentissage automatique", "neural network", "reseau de neurones",
        "cnn", "rnn", "transformer", "vision par ordinateur", "computer vision", "nlp",
        "traitement automatique du langage", "explainable ai", "xai", "ia medicale", "medical image",
        "imagerie medicale", "classification d'images", "image classification", "segmentation",
        "reinforcement learning", "yolo", "pytorch", "tensorflow", "trustworthy ai", "ia de confiance",
        "ia fiable", "adversarial", "fairness", "equite algorithmique", "federated learning",
        "apprentissage federe", "privacy-preserving", "biais algorithmique",
    ),
    "Réseaux et Télécommunications": (
        "reseaux", "networks", "sdn", "software defined networking", "5g", "qos", "routage",
        "routing", "tcp/ip", "mininet", "ns-3", "vpn", "vlan", "wireless", "reseaux sans fil",
        "systemes distribues", "distributed systems", "telecom", "protocoles reseau",
    ),
    "Systèmes d'Information": (
        "systemes d'information", "systeme d'information", "information systems", "erp", "crm",
        "business intelligence", "decision support", "aide a la decision", "entrepot de donnees",
        "data warehouse", "gestion academique", "gestion des stocks", "gestion hospitaliere",
        "workflow", "bpmn", "merise", "uml", "si", "isil",
    ),
    "Cybersécurité": (
        "cybersecurite", "cybersecurity", "intrusion detection", "detection d'intrusions", "ids",
        "network security", "securite reseau", "cryptographie", "cryptography", "siem",
        "penetration testing", "pentest", "vulnerabilite", "malware", "ddos", "pare-feu", "firewall",
        "zero-day", "securite applicative", "audit de securite",
    ),
    "Génie Logiciel": (
        "genie logiciel", "software engineering", "software architecture", "architecture logicielle",
        "microservices", "qualite logicielle", "dette technique", "uml", "tests automatises",
        "ci/cd", "spring boot", "gestion hospitaliere", "systeme d'information", "dossier medical",
    ),
    "Science des Données": (
        "science des donnees", "data science", "big data", "data engineering", "apache spark",
        "kafka", "etl", "series temporelles", "time series", "prevision", "bio-informatique",
        "bioinformatics", "data analysis", "analyse de donnees", "entrepot de donnees", "biomarqueur",
    ),
    "Développement Web": (
        "developpement web", "web development", "application web", "portail web", "frontend",
        "backend", "full-stack", "fullstack", "react", "angular", "vue.js", "next.js", "rest api",
        "graphql", "tailwind", "node.js", "fastapi", "django",
    ),
    "Développement Mobile": (
        "developpement mobile", "mobile development", "application mobile", "flutter", "react native",
        "android", "ios", "dart", "kotlin", "swift",
    ),
    "Systèmes Embarqués et IoT": (
        "systemes embarques", "embedded systems", "iot", "internet des objets", "internet of things",
        "mqtt", "esp32", "arduino", "raspberry pi", "lorawan", "capteurs", "sensors", "edge ai",
        "rtos", "robotique", "robotics", "slam", "ros",
    ),
    "Cloud Computing": (
        "cloud computing", "cloud architecture", "devops", "kubernetes", "docker", "terraform",
        "aws", "azure", "gcp", "observability", "observabilite", "prometheus", "conteneurs",
        "infrastructure as code", "systemes distribues", "distributed systems",
    ),
    "Optimisation et Recherche Opérationnelle": (
        "recherche operationnelle", "operations research", "optimisation", "optimization",
        "or-tools", "cp-sat", "programmation par contraintes", "constraint programming",
        "programmation lineaire", "linear programming", "ordonnancement", "scheduling",
        "emploi du temps", "metaheuristique", "metaheuristics", "tournees de vehicules",
    ),
    "Blockchain": (
        "blockchain", "smart contract", "contrat intelligent", "solidity", "ethereum", "web3",
        "registre distribue", "distributed ledger", "decentralise", "nft", "certification de diplomes",
    ),
}

SUBDOMAIN_RULES: List[Tuple[str, str, Tuple[str, ...]]] = [
    ("Intelligence Artificielle", "Trustworthy AI (IA de Confiance)", ("trustworthy ai", "trustworthy", "ia de confiance", "ia fiable", "fairness", "equite", "biais", "adversarial", "robustesse", "robustness", "federated learning", "apprentissage federe", "differential privacy", "privacy-preserving", "ethique ia", "audit ia")),
    ("Intelligence Artificielle", "Vision par Ordinateur", ("computer vision", "vision par ordinateur", "medical image", "imagerie medicale", "image classification", "classification d'images", "cnn", "opencv", "yolo", "object detection", "segmentation", "radiographie", "irm")),
    ("Intelligence Artificielle", "Traitement Automatique du Langage", ("nlp", "traitement automatique du langage", "text mining", "sentiment", "transformer", "hugging face", "bert", "llm", "semantique", "resume automatique")),
    ("Intelligence Artificielle", "IA Médicale", ("medical", "clinique", "radiographie", "irm", "tumeur", "diagnostic", "patient", "pathologie", "biomedic")),
    ("Cybersécurité", "Détection d'Intrusions & Réseaux", ("intrusion", "ids", "ddos", "siem", "reseau", "network", "snort")),
    ("Cybersécurité", "Cryptographie & Audit", ("cryptograph", "audit", "pentest", "vulnerabilite")),
    ("Réseaux et Télécommunications", "Réseaux SDN, 5G & Routage", ("sdn", "5g", "qos", "routage", "routing", "mininet", "ns-3", "reseaux sans fil")),
    ("Systèmes d'Information", "SI, ERP & Informatique Décisionnelle (BI)", ("erp", "crm", "business intelligence", "entrepot", "aide a la decision", "workflow", "bpmn", "merise")),
    ("Science des Données", "Big Data & Flux Temps Réel", ("big data", "spark", "kafka", "etl", "flux")),
    ("Science des Données", "Bio-informatique", ("bioinformat", "bio-informat", "genomique", "biomarqueur")),
    ("Systèmes Embarqués et IoT", "Edge AI & Robotique", ("edge ai", "tensorflow lite", "robot", "slam", "ros")),
    ("Systèmes Embarqués et IoT", "IoT & Capteurs", ("iot", "mqtt", "esp32", "lorawan", "capteur", "irrigation")),
    ("Cloud Computing", "DevOps & Orchestration", ("kubernetes", "docker", "terraform", "ci/cd", "prometheus", "devops")),
    ("Optimisation et Recherche Opérationnelle", "Ordonnancement & Contraintes", ("cp-sat", "or-tools", "ordonnancement", "scheduling", "emploi du temps", "contraintes")),
    ("Génie Logiciel", "Architectures & Qualité Logicielle", ("microservices", "architecture", "qualite", "tests", "spring boot", "uml")),
    ("Développement Mobile", "Applications Mobiles Multiplateformes", ("flutter", "react native", "mobile", "android", "ios")),
    ("Développement Web", "Applications Web avec IA intégrée", ("application web", "site web", "react", "fastapi", "ia", "machine learning", "recommandation")),
    ("Développement Web", "Applications Web Full-Stack", ("react", "web", "fastapi", "node.js", "graphql", "rest api")),
    ("Blockchain", "Contrats Intelligents & Traçabilité", ("solidity", "smart contract", "ethereum", "diplome", "tracabilite")),
]

# Related domains give partial domain credit (e.g., Vision par Ordinateur <-> Intelligence Artificielle)
RELATED_DOMAINS: Dict[str, Set[str]] = {
    "Intelligence Artificielle": {"Vision par Ordinateur", "Traitement Automatique du Langage", "IA Médicale", "Trustworthy AI", "Science des Données"},
    "Vision par Ordinateur": {"Intelligence Artificielle", "IA Médicale", "Systèmes Embarqués et IoT"},
    "Traitement Automatique du Langage": {"Intelligence Artificielle", "Science des Données"},
    "IA Médicale": {"Intelligence Artificielle", "Vision par Ordinateur", "Science des Données", "Trustworthy AI"},
    "Trustworthy AI": {"Intelligence Artificielle", "Cybersécurité", "IA Médicale"},
    "Science des Données": {"Intelligence Artificielle", "Bases de Données", "Systèmes d'Information", "IA Médicale"},
    "Systèmes d'Information": {"Génie Logiciel", "Bases de Données", "Science des Données", "Développement Web"},
    "Réseaux et Télécommunications": {"Cybersécurité", "Cloud Computing", "Systèmes Embarqués et IoT", "Systèmes Distribués"},
    "Cybersécurité": {"Réseaux et Télécommunications", "Blockchain", "Cloud Computing"},
    "Génie Logiciel": {"Systèmes d'Information", "Développement Web", "Développement Mobile", "Cloud Computing"},
    "Développement Web": {"Génie Logiciel", "Systèmes d'Information", "Développement Mobile"},
    "Développement Mobile": {"Développement Web", "Génie Logiciel"},
    "Cloud Computing": {"Systèmes Distribués", "Réseaux et Télécommunications", "Génie Logiciel", "Cybersécurité"},
    "Systèmes Embarqués et IoT": {"Réseaux et Télécommunications", "Vision par Ordinateur"},
    "Optimisation et Recherche Opérationnelle": {"Intelligence Artificielle", "Science des Données"},
    "Blockchain": {"Cybersécurité", "Systèmes Distribués"},
}

TAXONOMY: List[TaxonomyEntry] = [
    # Programming Languages
    TaxonomyEntry("Python", "language", ("Intelligence Artificielle", "Science des Données", "Développement Web"), (r"\bpython\b",)),
    TaxonomyEntry("Java", "language", ("Génie Logiciel",), (r"\bjava\b",)),
    TaxonomyEntry("TypeScript", "language", ("Développement Web", "Génie Logiciel"), (r"\btypescript\b",)),
    TaxonomyEntry("JavaScript", "language", ("Développement Web",), (r"\bjavascript\b", r"\bjs\b")),
    TaxonomyEntry("C++", "language", ("Systèmes Embarqués et IoT", "Optimisation et Recherche Opérationnelle"), (r"c\+\+", r"\bcpp\b")),
    TaxonomyEntry("C", "language", ("Systèmes Embarqués et IoT", "Cybersécurité"), (r"\blangage c\b", r"\bc/c\+\+\b")),
    TaxonomyEntry("SQL", "language", ("Science des Données", "Génie Logiciel"), (r"\bsql\b",)),
    TaxonomyEntry("Solidity", "language", ("Blockchain",), (r"\bsolidity\b",)),
    TaxonomyEntry("Dart", "language", ("Développement Mobile",), (r"\bdart\b",)),
    TaxonomyEntry("Go", "language", ("Cloud Computing",), (r"\bgolang\b", r"\blangage go\b")),
    TaxonomyEntry("R", "language", ("Science des Données",), (r"\blangage r\b", r"\bpython et r\b", r"\bpython and r\b")),
    TaxonomyEntry("Bash", "language", ("Cybersécurité", "Cloud Computing"), (r"\bbash\b", r"\bshell\b")),

    # Frameworks & Platforms
    TaxonomyEntry("PyTorch", "framework", ("Intelligence Artificielle",), (r"\bpytorch\b",)),
    TaxonomyEntry("TensorFlow", "framework", ("Intelligence Artificielle",), (r"\btensorflow\b",)),
    TaxonomyEntry("TensorFlow Lite", "framework", ("Systèmes Embarqués et IoT", "Intelligence Artificielle"), (r"tensorflow lite", r"\btflite\b")),
    TaxonomyEntry("Keras", "framework", ("Intelligence Artificielle",), (r"\bkeras\b",)),
    TaxonomyEntry("Scikit-learn", "framework", ("Intelligence Artificielle", "Science des Données"), (r"scikit-?learn", r"\bsklearn\b")),
    TaxonomyEntry("OpenCV", "framework", ("Intelligence Artificielle", "Vision par Ordinateur"), (r"\bopencv\b",)),
    TaxonomyEntry("Hugging Face", "framework", ("Intelligence Artificielle",), (r"hugging\s?face", r"\bbert\b", r"\barabert\b")),
    TaxonomyEntry("YOLO", "framework", ("Intelligence Artificielle", "Vision par Ordinateur"), (r"\byolo\w*\b",)),
    TaxonomyEntry("React", "framework", ("Développement Web", "Génie Logiciel"), (r"\breact\b", r"react\.js")),
    TaxonomyEntry("React Native", "framework", ("Développement Mobile",), (r"react native",)),
    TaxonomyEntry("Flutter", "framework", ("Développement Mobile",), (r"\bflutter\b",)),
    TaxonomyEntry("FastAPI", "framework", ("Développement Web", "Génie Logiciel"), (r"\bfastapi\b",)),
    TaxonomyEntry("Spring Boot", "framework", ("Génie Logiciel",), (r"spring\s?boot",)),
    TaxonomyEntry("Node.js", "framework", ("Développement Web",), (r"node\.?js",)),
    TaxonomyEntry("PostgreSQL", "framework", ("Génie Logiciel", "Science des Données"), (r"\bpostgres(?:ql)?\b",)),
    TaxonomyEntry("Docker", "framework", ("Cloud Computing", "Génie Logiciel"), (r"\bdocker\b",)),
    TaxonomyEntry("Kubernetes", "framework", ("Cloud Computing",), (r"\bkubernetes\b", r"\bk8s\b")),
    TaxonomyEntry("Terraform", "framework", ("Cloud Computing",), (r"\bterraform\b",)),
    TaxonomyEntry("Prometheus", "framework", ("Cloud Computing",), (r"\bprometheus\b",)),
    TaxonomyEntry("Apache Spark", "framework", ("Science des Données",), (r"apache spark", r"\bspark\b")),
    TaxonomyEntry("Kafka", "framework", ("Science des Données",), (r"\bkafka\b",)),
    TaxonomyEntry("Pandas", "framework", ("Science des Données",), (r"\bpandas\b",)),
    TaxonomyEntry("OR-Tools", "framework", ("Optimisation et Recherche Opérationnelle",), (r"or-?tools", r"cp-?sat")),
    TaxonomyEntry("ESP32", "framework", ("Systèmes Embarqués et IoT",), (r"\besp32\b",)),
    TaxonomyEntry("Raspberry Pi", "framework", ("Systèmes Embarqués et IoT",), (r"raspberry\s?pi",)),
    TaxonomyEntry("ROS", "framework", ("Systèmes Embarqués et IoT",), (r"\bros2?\b",)),
    TaxonomyEntry("Ethereum", "framework", ("Blockchain",), (r"\bethereum\b",)),
    TaxonomyEntry("Snort", "framework", ("Cybersécurité",), (r"\bsnort\b",)),

    # Core Technical Skills
    TaxonomyEntry("Deep Learning", "skill", ("Intelligence Artificielle",), (r"deep learning", r"apprentissage profond", r"reseau(?:x)? de neurones profonds")),
    TaxonomyEntry("Machine Learning", "skill", ("Intelligence Artificielle", "Science des Données"), (r"machine learning", r"apprentissage automatique", r"apprentissage statistique")),
    TaxonomyEntry("CNN", "skill", ("Intelligence Artificielle", "Vision par Ordinateur"), (r"\bcnn\b", r"convolutional neural network", r"reseau(?:x)? convolutif")),
    TaxonomyEntry("Computer Vision", "skill", ("Intelligence Artificielle", "Vision par Ordinateur"), (r"computer vision", r"vision par ordinateur", r"image classification", r"classification d'images?", r"medical image", r"imagerie medicale", r"vision profonde")),
    TaxonomyEntry("Explainable AI", "skill", ("Intelligence Artificielle",), (r"explainable ai", r"explainable machine learning", r"\bxai\b", r"ia explicable", r"explicabilite", r"interpretabilite", r"grad-?cam", r"\bshap\b", r"\blime\b")),
    TaxonomyEntry("Trustworthy AI", "skill", ("Intelligence Artificielle",), (r"trustworthy ai", r"trustworthy", r"ia de confiance", r"ia fiable", r"ia responsable", r"responsible ai")),
    TaxonomyEntry("Fairness & Bias Mitigation", "skill", ("Intelligence Artificielle",), (r"\bfairness\b", r"equite algorithmique", r"biais algorithmique", r"bias mitigation", r"detection de biais")),
    TaxonomyEntry("Adversarial Robustness", "skill", ("Intelligence Artificielle", "Cybersécurité"), (r"adversarial", r"robustesse", r"robustness", r"distribution shift", r"concept drift")),
    TaxonomyEntry("Federated Learning", "skill", ("Intelligence Artificielle", "Systèmes Distribués"), (r"federated learning", r"apprentissage federe")),
    TaxonomyEntry("Privacy-Preserving AI", "skill", ("Intelligence Artificielle", "Cybersécurité"), (r"privacy-?preserving", r"differential privacy", r"confidentialite differentielle", r"zero-?knowledge")),
    TaxonomyEntry("RAG & LLM", "skill", ("Intelligence Artificielle",), (r"\brag\b", r"retrieval-?augmented generation", r"\bllm\b", r"mixture-?of-?experts", r"mixture-?of-?recursions", r"adaptive computation")),
    TaxonomyEntry("Self-Supervised Learning", "skill", ("Intelligence Artificielle",), (r"self-?supervised", r"deepfake", r"audio deepfake")),
    TaxonomyEntry("Reinforcement Learning", "skill", ("Intelligence Artificielle", "Réseaux et Télécommunications"), (r"q-?learning", r"reinforcement learning", r"apprentissage par renforcement")),
    TaxonomyEntry("Data Mining", "skill", ("Science des Données", "Intelligence Artificielle"), (r"data mining", r"apriori", r"fp-?growth", r"regles d'association", r"motifs frequents", r"recommandation")),
    TaxonomyEntry("Image Retrieval", "skill", ("Intelligence Artificielle", "Vision par Ordinateur"), (r"image retrieval", r"handwritten digit", r"reconnaissance")),
    TaxonomyEntry("Post-Quantum Cryptography", "skill", ("Cybersécurité", "Systèmes Embarqués et IoT"), (r"post-?quantum", r"ml-?kem", r"ml-?dsa", r"x25519", r"ecdsa", r"pqclean")),
    TaxonomyEntry("Firewall & OPNsense", "skill", ("Cybersécurité", "Réseaux et Télécommunications"), (r"opnsense", r"pfsense", r"suricata", r"wireguard", r"crowdsec", r"wazuh", r"vlan", r"firewall")),
    TaxonomyEntry("Odoo & ERP", "skill", ("Systèmes d'Information", "Génie Logiciel"), (r"\bodoo\b", r"\berp\b", r"payroll", r"qweb")),
    TaxonomyEntry("Django", "framework", ("Développement Web", "Génie Logiciel"), (r"\bdjango\b",)),
    TaxonomyEntry("Celery & Redis", "framework", ("Développement Web", "Cloud Computing"), (r"\bcelery\b", r"\bredis\b")),
    TaxonomyEntry("WSN & LoRaWAN", "skill", ("Réseaux et Télécommunications", "Systèmes Embarqués et IoT"), (r"\bwsn\b", r"capteurs sans fil", r"lorawan", r"\bble\b")),
    TaxonomyEntry("Digital Twin", "skill", ("Intelligence Artificielle", "Systèmes d'Information"), (r"miroir numerique", r"digital twin", r"replique virtuelle", r"transport intelligent")),
    TaxonomyEntry("VM Placement & Green Cloud", "skill", ("Cloud Computing", "Optimisation et Recherche Opérationnelle"), (r"vm placement", r"virtual machine", r"data centers?", r"\bsla\b", r"energy-?efficient", r"migrations?")),
    TaxonomyEntry("Metaheuristics", "skill", ("Optimisation et Recherche Opérationnelle",), (r"metaheuristic", r"metaheuristique")),
    TaxonomyEntry("SDN & Routing", "skill", ("Réseaux et Télécommunications",), (r"\bsdn\b", r"software defined network", r"routage", r"routing", r"\bqos\b", r"\b5g\b")),
    TaxonomyEntry("Information Systems", "skill", ("Systèmes d'Information",), (r"systemes? d'information", r"information systems?", r"\bcrm\b", r"\bbpmn\b", r"\bmerise\b", r"e-?learning")),
    TaxonomyEntry("Business Intelligence", "skill", ("Systèmes d'Information", "Science des Données"), (r"business intelligence", r"informatique decisionnelle", r"entrepot de donnees", r"data warehouse", r"power bi")),
    TaxonomyEntry("Medical Imaging", "skill", ("Intelligence Artificielle", "IA Médicale"), (r"medical imag", r"imagerie medicale", r"radiograph", r"\birm\b", r"histopatholog", r"retinopath")),
    TaxonomyEntry("Image Segmentation", "skill", ("Intelligence Artificielle", "Vision par Ordinateur"), (r"segmentation", r"u-?net")),
    TaxonomyEntry("Object Detection", "skill", ("Intelligence Artificielle", "Vision par Ordinateur"), (r"object detection", r"detection d'objets?", r"detection d'obstacles?")),
    TaxonomyEntry("NLP", "skill", ("Intelligence Artificielle",), (r"\bnlp\b", r"\btaln\b", r"traitement automatique du langage", r"natural language processing", r"recherche semantique")),
    TaxonomyEntry("Transformers", "skill", ("Intelligence Artificielle",), (r"\btransformers?\b", r"vision transformer", r"\bvit\b")),
    TaxonomyEntry("Network Security", "skill", ("Cybersécurité",), (r"network security", r"securite reseau", r"trafic reseau", r"\bddos\b")),
    TaxonomyEntry("Intrusion Detection", "skill", ("Cybersécurité",), (r"intrusion detection", r"detection d'intrusions?", r"\bids\b")),
    TaxonomyEntry("Cryptography", "skill", ("Cybersécurité", "Blockchain"), (r"cryptograph", r"chiffrement")),
    TaxonomyEntry("SIEM", "skill", ("Cybersécurité",), (r"\bsiem\b", r"correlation d'alertes")),
    TaxonomyEntry("Software Architecture", "skill", ("Génie Logiciel",), (r"software architecture", r"architecture logicielle", r"architecture modulaire")),
    TaxonomyEntry("Microservices", "skill", ("Génie Logiciel", "Cloud Computing"), (r"microservices?",)),
    TaxonomyEntry("REST API", "skill", ("Développement Web", "Génie Logiciel"), (r"rest api", r"api rest", r"\bapi\b")),
    TaxonomyEntry("CI/CD", "skill", ("Cloud Computing", "Génie Logiciel"), (r"ci/cd", r"integration continue")),
    TaxonomyEntry("Testing", "skill", ("Génie Logiciel",), (r"tests automatises", r"couverture de tests", r"automated testing")),
    TaxonomyEntry("Data Engineering", "skill", ("Science des Données",), (r"data engineering", r"pipeline(?:s)? de donnees", r"pipeline big data", r"\betl\b")),
    TaxonomyEntry("Big Data", "skill", ("Science des Données",), (r"big data", r"donnees massives")),
    TaxonomyEntry("Time Series", "skill", ("Science des Données",), (r"time series", r"series? temporelles?", r"prevision")),
    TaxonomyEntry("Bioinformatics", "skill", ("Science des Données",), (r"bio-?informat", r"genomique", r"biomarqueur")),
    TaxonomyEntry("Data Analysis", "skill", ("Science des Données",), (r"data analysis", r"analyse de donnees")),
    TaxonomyEntry("Frontend Development", "skill", ("Développement Web",), (r"frontend", r"interface web", r"ui/ux")),
    TaxonomyEntry("Backend Development", "skill", ("Développement Web", "Génie Logiciel"), (r"backend",)),
    TaxonomyEntry("Mobile Development", "skill", ("Développement Mobile",), (r"mobile development", r"application mobile", r"developpement mobile")),
    TaxonomyEntry("UI/UX", "skill", ("Développement Web", "Développement Mobile"), (r"ui/ux", r"accessibilite", r"experience utilisateur")),
    TaxonomyEntry("Embedded Systems", "skill", ("Systèmes Embarqués et IoT",), (r"embedded", r"embarque")),
    TaxonomyEntry("IoT", "skill", ("Systèmes Embarqués et IoT",), (r"\biot\b", r"internet des objets", r"objets connectes")),
    TaxonomyEntry("MQTT", "skill", ("Systèmes Embarqués et IoT",), (r"\bmqtt\b",)),
    TaxonomyEntry("Edge AI", "skill", ("Systèmes Embarqués et IoT", "Intelligence Artificielle"), (r"edge ai", r"ia embarquee", r"en peripherie")),
    TaxonomyEntry("Robotics", "skill", ("Systèmes Embarqués et IoT",), (r"robot", r"\bslam\b", r"navigation autonome")),
    TaxonomyEntry("Cloud Architecture", "skill", ("Cloud Computing",), (r"cloud architecture", r"cloud computing", r"infrastructure-?as-?code")),
    TaxonomyEntry("DevOps", "skill", ("Cloud Computing",), (r"\bdevops\b",)),
    TaxonomyEntry("Observability", "skill", ("Cloud Computing",), (r"observabilit",)),
    TaxonomyEntry("Operations Research", "skill", ("Optimisation et Recherche Opérationnelle",), (r"recherche operationnelle", r"operations research", r"optimisation combinatoire")),
    TaxonomyEntry("Constraint Programming", "skill", ("Optimisation et Recherche Opérationnelle",), (r"programmation par contraintes", r"constraint programming", r"cp-?sat")),
    TaxonomyEntry("Scheduling", "skill", ("Optimisation et Recherche Opérationnelle",), (r"ordonnancement", r"scheduling", r"emploi(?:s)? du temps", r"planification")),
    TaxonomyEntry("Blockchain", "skill", ("Blockchain",), (r"\bblockchain\b", r"registre distribue")),
    TaxonomyEntry("Smart Contracts", "skill", ("Blockchain",), (r"smart contract", r"contrat(?:s)? intelligent")),

    # Research Interests
    TaxonomyEntry("Trustworthy AI", "research", ("Intelligence Artificielle",), (r"trustworthy", r"ia de confiance", r"ia fiable", r"fairness", r"biais", r"adversarial", r"differential privacy", r"federated learning")),
    TaxonomyEntry("Medical AI", "research", ("Intelligence Artificielle", "IA Médicale"), (r"medical", r"clinique", r"radiograph", r"diagnostic", r"biomedic", r"sante")),
    TaxonomyEntry("Explainable Machine Learning", "research", ("Intelligence Artificielle",), (r"explainable", r"explicab", r"interpretab", r"grad-?cam", r"\bshap\b")),
    TaxonomyEntry("NLP Arabe et Français", "research", ("Intelligence Artificielle",), (r"multilingue", r"arabe", r"dialecte", r"\bnlp\b", r"\btaln\b")),
    TaxonomyEntry("Détection d'anomalies par IA", "research", ("Cybersécurité", "Intelligence Artificielle"), (r"anomalie", r"intrusion", r"zero-day", r"siem")),
    TaxonomyEntry("Qualité logicielle", "research", ("Génie Logiciel",), (r"qualite logicielle", r"revue de code", r"couverture de tests", r"dette technique")),
    TaxonomyEntry("Agriculture intelligente", "research", ("Systèmes Embarqués et IoT",), (r"agricol", r"irrigation", r"serre")),
    TaxonomyEntry("Edge AI basse consommation", "research", ("Systèmes Embarqués et IoT",), (r"edge ai", r"basse consommation", r"embarque")),
    TaxonomyEntry("Ordonnancement universitaire", "research", ("Optimisation et Recherche Opérationnelle",), (r"emploi(?:s)? du temps", r"examens?", r"soutenance", r"ordonnancement")),
    TaxonomyEntry("Certification de diplômes", "research", ("Blockchain",), (r"diplome", r"certification", r"tracabilite")),
    TaxonomyEntry("Vision embarquée", "research", ("Intelligence Artificielle", "Systèmes Embarqués et IoT"), (r"temps reel", r"vehicule autonome", r"robot", r"drone")),
]

# Skill synonym normalization map for structured comparison (FR <-> EN & common acronyms)
SKILL_ALIASES: Dict[str, str] = {
    "deep learning": "Deep Learning",
    "dl": "Deep Learning",
    "apprentissage profond": "Deep Learning",
    "machine learning": "Machine Learning",
    "ml": "Machine Learning",
    "apprentissage automatique": "Machine Learning",
    "cnn": "CNN",
    "convolutional neural network": "CNN",
    "convolutional neural networks": "CNN",
    "computer vision": "Computer Vision",
    "cv": "Computer Vision",
    "vision par ordinateur": "Computer Vision",
    "explainable ai": "Explainable AI",
    "xai": "Explainable AI",
    "ia explicable": "Explainable AI",
    "trustworthy ai": "Trustworthy AI",
    "ia de confiance": "Trustworthy AI",
    "medical imaging": "Medical Imaging",
    "imagerie medicale": "Medical Imaging",
    "medical ai": "Medical AI",
    "ia medicale": "Medical AI",
    "nlp": "NLP",
    "taln": "NLP",
    "natural language processing": "NLP",
    "traitement automatique du langage": "NLP",
    "traitement automatique du langage naturel": "NLP",
    "traitement du langage naturel": "NLP",
    "hugging face": "Hugging Face",
    "huggingface": "Hugging Face",
    "pytorch": "PyTorch",
    "tensorflow": "TensorFlow",
    "tf": "TensorFlow",
    "tensorflow lite": "TensorFlow Lite",
    "tflite": "TensorFlow Lite",
    "scikit-learn": "Scikit-learn",
    "sklearn": "Scikit-learn",
    "opencv": "OpenCV",
    "python": "Python",
    "fastapi": "FastAPI",
    "react": "React",
    "reactjs": "React",
    "react.js": "React",
    "node.js": "Node.js",
    "nodejs": "Node.js",
    "typescript": "TypeScript",
    "ts": "TypeScript",
    "javascript": "JavaScript",
    "js": "JavaScript",
    "postgresql": "PostgreSQL",
    "postgres": "PostgreSQL",
    "docker": "Docker",
    "kubernetes": "Kubernetes",
    "k8s": "Kubernetes",
    "or-tools": "OR-Tools",
    "ortools": "OR-Tools",
    "cp-sat": "Constraint Programming",
    "constraint programming": "Constraint Programming",
    "programmation par contraintes": "Constraint Programming",
    "operations research": "Operations Research",
    "recherche operationnelle": "Operations Research",
    "ordonnancement": "Scheduling",
    "scheduling": "Scheduling",
    "network security": "Network Security",
    "securite reseau": "Network Security",
    "intrusion detection": "Intrusion Detection",
    "detection d'intrusions": "Intrusion Detection",
    "detection d intrusions": "Intrusion Detection",
    "ids": "Intrusion Detection",
    "cryptography": "Cryptography",
    "cryptographie": "Cryptography",
    "cybersecurity": "Cybersécurité",
    "cybersecurite": "Cybersécurité",
    "software engineering": "Software Engineering",
    "genie logiciel": "Software Engineering",
    "software architecture": "Software Architecture",
    "architecture logicielle": "Software Architecture",
    "microservices": "Microservices",
    "rest api": "REST API",
    "api rest": "REST API",
    "ci/cd": "CI/CD",
    "cicd": "CI/CD",
    "web development": "Frontend Development",
    "developpement web": "Frontend Development",
    "mobile development": "Mobile Development",
    "developpement mobile": "Mobile Development",
    "embedded systems": "Embedded Systems",
    "systemes embarques": "Embedded Systems",
    "iot": "IoT",
    "internet of things": "IoT",
    "internet des objets": "IoT",
    "mqtt": "MQTT",
    "edge ai": "Edge AI",
    "ia embarquee": "Edge AI",
    "blockchain": "Blockchain",
    "smart contracts": "Smart Contracts",
    "contrats intelligents": "Smart Contracts",
    "solidity": "Solidity",
    "flutter": "Flutter",
    "spring boot": "Spring Boot",
    "springboot": "Spring Boot",
    "apache spark": "Apache Spark",
    "spark": "Apache Spark",
    "kafka": "Kafka",
    "big data": "Big Data",
    "data science": "Data Analysis",
    "science des donnees": "Data Analysis",
    "time series": "Time Series",
    "series temporelles": "Time Series",
}


def canonicalize_skill(skill: str) -> str:
    norm = normalize_text(skill).strip()
    if norm in SKILL_ALIASES:
        return SKILL_ALIASES[norm]
    return skill.strip()


def compile_taxonomy() -> List[Tuple[TaxonomyEntry, List[re.Pattern]]]:
    compiled = []
    for entry in TAXONOMY:
        compiled.append((entry, [re.compile(pat, re.IGNORECASE) for pat in entry.patterns]))
    return compiled


COMPILED_TAXONOMY = compile_taxonomy()
