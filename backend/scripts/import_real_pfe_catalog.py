"""Import the complete official Computer Science PFE catalog (real topics & supervisors).

Replaces old fictional/pseudonymized topics in `project_topics` with the official
department catalog from `scripts/data/real_pfe_catalog.json`, creates/updates real
supervisor profiles, extracts grounded skills/technologies/domains, links M:N
taxonomies & target academic programs, and preserves existing projects & AuditLog chain.

Usage:
    python -m scripts.import_real_pfe_catalog
"""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Dict, List, Set

from app.ai.analyzer import ProjectAnalyzer
from app.ai.taxonomy import normalize_text
from app.core.audit_integrity import register_audit_log_hooks
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.domain.enums import TopicStatus, UserRole
from app.models.entities import (
    AcademicLevel,
    AcademicProgram,
    AuditLog,
    Department,
    Professor,
    ProjectTopic,
    User,
)
from app.modules.academic_config.service import (
    bootstrap_department_defaults,
    ensure_default_university_and_faculty,
    load_department_taxonomy,
    sync_professor_taxonomies,
    sync_topic_taxonomies,
)

DATA_FILE = Path(__file__).resolve().parent / "data" / "real_pfe_catalog.json"
DEFAULT_PROF_PASSWORD = "Prof123!"

EXTRA_TECH_PATTERNS = [
    ("Laravel", r"\blaravel\b"),
    ("PHP", r"\bphp\b"),
    ("Django", r"\bdjango\b"),
    ("Flask", r"\bflask\b"),
    ("Odoo", r"\bodoo\b"),
    ("OPNsense", r"\bopnsense\b"),
    ("Suricata", r"\bsuricata\b"),
    ("Wazuh", r"\bwazuh\b"),
    ("WireGuard", r"\bwireguard\b"),
    ("Proxmox", r"\bproxmox\b"),
    ("C#", r"c#|c sharp"),
    (".NET MAUI", r"\.net maui|\bmaui\b"),
    ("MySQL", r"\bmysql\b"),
    ("SQLite", r"\bsqlite\b"),
    ("Redis", r"\bredis\b"),
    ("Celery", r"\bcelery\b"),
    ("Nginx", r"\bnginx\b"),
    ("NestJS", r"\bnestjs\b"),
    ("HTML/CSS", r"\bhtml5?\b|\bcss3?\b"),
    ("Bootstrap", r"\bbootstrap\b"),
    ("Firebase", r"\bfirebase\b"),
    ("Android", r"\bandroid\b"),
    ("iOS", r"\bios\b"),
    ("Arduino", r"\barduino\b"),
    ("Ollama", r"\bollama\b"),
    ("LangChain", r"\blangchain\b"),
    ("LlamaIndex", r"\bllamaindex\b"),
    ("ChromaDB", r"\bchromadb\b"),
    ("Streamlit", r"\bstreamlit\b"),
    ("MATLAB", r"\bmatlab\b|\bmathlab\b"),
    ("CloudSim", r"\bcloudsim\b"),
    ("Gazebo", r"\bgazebo\b"),
    ("PX4", r"\bpx4\b"),
    ("Git", r"\bgit\b|\bgithub\b"),
    ("SPARQL", r"\bsparql\b"),
    ("WebGIS", r"\bwebgis\b|\bsig\b"),
    ("LoRaWAN", r"\blorawan\b"),
    ("RFID", r"\brfid\b"),
    ("QR Code", r"qr\s?code"),
]

EXTRA_SKILL_PATTERNS = [
    ("RAG & LLM", r"\brag\b|\bllm\b|language model|langage naturel"),
    ("Multi-Agent Systems", r"multi-?agent|agentic|ia agentique"),
    ("Knowledge Graphs", r"graphe(?:s)? de connaissances|knowledge graph|ontologie|sparql"),
    ("Digital Twin", r"jumeau numerique|miroir numerique|digital twin"),
    ("Zero-Knowledge Proofs", r"zero-?knowledge|\bzk\b|elgamal|vote electronique"),
    ("Cryptography", r"cryptograph|prng|collatz|hachage|chacha20|\baes\b"),
    ("Time Series Forecasting", r"series temporelles|time series|forecasting|prediction de la consommation|\blstm\b"),
    ("Metaheuristics", r"metaheuristi|genetic algorithm|grey wolf|differential evolution"),
    ("Reinforcement Learning", r"q-?learning|reinforcement learning|\bppo\b"),
    ("Few-Shot Learning", r"few-?shot"),
    ("E-Learning & Learning Analytics", r"e-?learning|formation en ligne|traces d'apprentissage|fluid learning"),
    ("E-Commerce & Web Platforms", r"e-?commerce|marketplace|site web|application web|plateforme web"),
    ("ERP & Information Systems", r"\berp\b|systeme d'information|gestion des ressources|payroll|paie"),
    ("Microservices", r"microservice"),
    ("IDS / IPS & Network Security", r"\bids\b|\bips\b|firewall|pare-?feu|brute force|malware|backdoor|audit en securite"),
    ("SDN & Routing", r"\bsdn\b|routage|routing|wsn|capteurs sans fil|5g|6g"),
    ("Cloud & Fog Computing", r"multi-?cloud|fog-?cloud|cloud data center|vm placement|cloud"),
    ("Distributed Systems", r"\bcrdt\b|systemes distribues|plateforme distribuee|devs|pdevs"),
    ("Computer Vision", r"yolo|image classification|image retrieval|denoising|reconnaissance faciale|gestes|handwritten|vision artificielle"),
    ("IoT & Embedded Systems", r"\biot\b|domotique|esp32|raspberry pi|quadcopter|drone|rfid"),
    ("Formal Verification", r"verification formelle|nets within nets"),
]


def _make_email(full_name: str) -> str:
    norm = normalize_text(full_name).strip()
    parts = [re.sub(r"[^a-z0-9]", "", p) for p in norm.split() if p]
    if len(parts) >= 2:
        local = f"{parts[1]}.{parts[0]}"
    elif parts:
        local = parts[0]
    else:
        local = "enseignant"
    return f"{local}@univ-skikda.dz"


def _format_target_profile(raw_target: str) -> tuple[str, List[str], bool]:
    """Normalize target string into display text, program codes, and is_l3 flag."""
    raw = (raw_target or "").strip()
    norm = raw.lower()
    if "25/27/26/12/11" in norm or "tous les master 2" in norm:
        return (
            "Destiné à : tous les Master 2 (IA, RSD, SI, GLAA, ISI)",
            ["master2_ia", "master2_rsd", "master2_si", "master2_glaa", "master2_isi"],
            False,
        )
    codes = [tok.strip() for tok in norm.split() if tok.strip()]
    is_l3 = any("licence" in c or "l3" in c for c in codes)
    return f"Destiné à : {' '.join(codes)}", codes, is_l3


DOMAIN_SIGNAL_RULES = [
    ("Cybersécurité", ("opnsense", "firewall", "malware", "brute force", "backdoor", "cryptograph", "collatz", "elgamal", "vote electronique", "siem", "audit en securite", "loi 18-07", "cybersecurite", "zero-knowledge", "intrusion", "ids", "ips", "chiffrement", "securite")),
    ("Réseaux et Télécommunications", ("sdn", "wsn", "capteurs sans fil", "5g", "6g", "routage", "routing", "crdt", "trafic reseaux", "reseau", "lorawan")),
    ("Cloud Computing", ("multi-cloud", "fog-cloud", "vm placement", "cloud data center", "cloud", "docker", "kubernetes", "proxmox", "conteneur")),
    ("Systèmes Embarqués et IoT", ("esp32", "raspberry pi", "domotique", "quadcopter", "drone", "rfid", "iot", "robot", "cyber-physique", "cyberphysique", "arduino", "capteur")),
    ("Génie Logiciel", ("microservice", "dette technique", "gitvision", "c#", ".net maui", "odoo", "nets within nets", "self-adaptive", "devs", "architecture", "test logiciel", "uml", "devops")),
    ("Développement Mobile", ("application mobile", "ios", "android", "hawacare", "flutter", "react native")),
    ("Systèmes d'Information", ("erp", "systeme d'information", "imprimerie", "oeuvres sociales", "ressources humaines", "fonction publique", "enquetes employeur", "transit douanier", "moyens generaux", "ecole de formation", "gestion documentaire", "document management", "ged", "suivi des enseignements")),
    ("Intelligence Artificielle", ("llm", "rag", "deep learning", "machine learning", "q-learning", "yolo", "image classification", "image retrieval", "denoising", "few-shot", "graphe de connaissances", "sparql", "gmm", "lstm", "explainable", "deepfake", "transformer", "mixture-of", "concept drift", "intelligence artificielle", "recommandation", "prediction", "metaheurist", "optimisation", "optimization", "data mining")),
    ("Développement Web", ("site web", "application web", "plateforme web", "e-commerce", "marketplace", "laravel", "e-learning", "restaurant", "hotel", "bibliotheque virtuelle", "coiffure", "dons", "budget", "portail")),
]

PLACEHOLDER_DESC_MARKERS = (
    "no observation",
    "no actual observation",
    "le titre definitif sera communique",
    "aucune observation",
    "pas d'observation",
)


def _signal_matches(sig: str, norm_text: str) -> bool:
    if len(sig) <= 4:
        return bool(re.search(rf"(?<!\w){re.escape(sig)}(?!\w)", norm_text))
    return sig in norm_text


def _infer_domains(norm_text: str, analyzer_domain: str) -> tuple[str, List[str]]:
    """Return (primary_domain, secondary_domains) from grounded multi-domain signals."""
    matched: List[str] = []
    for dom_name, signals in DOMAIN_SIGNAL_RULES:
        if any(_signal_matches(sig, norm_text) for sig in signals):
            matched.append(dom_name)
    if not matched:
        return (analyzer_domain or "Informatique Générale"), []
    primary = matched[0]
    secondary = [d for d in matched[1:3] if d != primary]
    if analyzer_domain and analyzer_domain != primary and analyzer_domain not in secondary and len(secondary) < 2:
        secondary.append(analyzer_domain)
    return primary, secondary


def _parse_team_bounds(norm_text: str, is_l3: bool) -> tuple[int, int]:
    """Extract (min_team_size, max_team_size) from real PFE descriptions with LMD defaults."""
    if re.search(r"binome\s*\([^)]*trinome|2\s*a\s*3\s*etudiant|binome\s+ou\s+trinome", norm_text):
        return (2, 3)
    if re.search(r"\btrinome\b|3\s*etudiants", norm_text):
        return (2, 3)
    if re.search(r"1\s*(?:a|ou|-)\s*2\s*etudiant|1\s*a\s*2\s*personne", norm_text):
        return (1, 2)
    if re.search(r"\b(?:one|1)\s*student\b|\b1\s*etudiant\b|\bmonome\b|un\s+seul\s+etudiant", norm_text):
        return (1, 1)
    if re.search(r"\bbinome\b|\b2\s*etudiants\b|\btwo\s*students\b", norm_text):
        return (2, 2)
    return (1, 3) if is_l3 else (1, 2)


def _extract_problem_statement(title: str, desc: str, domain: str) -> str:
    """Build a crisp problem statement from the real description or title+domain fallback."""
    cleaned_desc = re.sub(r"\s+", " ", (desc or "").strip())
    norm_desc = normalize_text(cleaned_desc)
    is_placeholder = (
        len(cleaned_desc) < 35
        or any(marker in norm_desc for marker in PLACEHOLDER_DESC_MARKERS)
    )
    if is_placeholder:
        return f"Étudier, concevoir et mettre en œuvre une solution adaptée au sujet « {title} » dans le domaine {domain}."
    sentences = re.split(r"(?<=[.!?])\s+", cleaned_desc)
    first_substantive = next((s.strip() for s in sentences if len(s.strip()) >= 30), cleaned_desc)
    return first_substantive[:360]


def _build_deliverables(norm_text: str, is_l3: bool) -> List[str]:
    is_research = any(
        k in norm_text
        for k in ("etude comparative", "simulation", "metaheurist", "deep learning", "q-learning", "llm", "rag", "formal", "evaluation", "algorithme", "optimisation", "optimization")
    )
    if is_l3:
        return [
            "Cahier des charges et analyse des besoins",
            "Conception UML et base de données",
            "Implémentation de l'application",
            "Tests et mémoire de Licence",
        ]
    if is_research:
        return [
            "État de l'art",
            "Conception de l'approche / algorithme",
            "Implémentation expérimentale",
            "Évaluation comparative et benchmarks",
            "Mémoire de Master",
        ]
    return [
        "État de l'art et analyse des besoins",
        "Architecture logicielle et conception",
        "Prototype fonctionnel et tests",
        "Validation expérimentale",
        "Mémoire de Master",
    ]


def import_real_catalog() -> dict:
    register_audit_log_hooks()
    raw_items = json.loads(DATA_FILE.read_text(encoding="utf-8"))

    db = SessionLocal()
    try:
        _, fac = ensure_default_university_and_faculty(db, faculty_name="Faculté des Sciences", faculty_code="FS")
        dept = db.query(Department).filter(Department.code == "INFO").first()
        if not dept:
            dept = Department(
                name="Département d'Informatique",
                code="INFO",
                faculty_id=fac.id,
                faculty_name=fac.name,
            )
            db.add(dept)
            db.flush()

        levels = bootstrap_department_defaults(db, dept, is_cs_reference=True)
        m2_level = levels.get("M2") or db.query(AcademicLevel).filter_by(department_id=dept.id, code="M2").first()

        # Ensure GLAA & ISI programs exist in DB for INFO department
        for code, name in (
            ("master2_glaa", "Master 2 — Génie Logiciel et Architectures Avancées (GLAA)"),
            ("master2_isi", "Master 2 — Ingénierie des Systèmes d'Information (ISI)"),
        ):
            if m2_level and not db.query(AcademicProgram).filter_by(department_id=dept.id, code=code).first():
                db.add(
                    AcademicProgram(
                        department_id=dept.id,
                        level_id=m2_level.id,
                        code=code,
                        name=name,
                        min_team_size=1,
                        max_team_size=2,
                    )
                )
        db.flush()

        programs_by_code: Dict[str, AcademicProgram] = {
            p.code: p for p in db.query(AcademicProgram).filter_by(department_id=dept.id).all()
        }
        db_taxonomy = load_department_taxonomy(db, dept.id)
        analyzer = ProjectAnalyzer()
        pw_hash = hash_password(DEFAULT_PROF_PASSWORD)

        # 1. Clear old fictional/pseudonymized topics cleanly before importing the official real catalog
        deleted_old_topics = db.query(ProjectTopic).filter(
            (ProjectTopic.department_id == dept.id) | (ProjectTopic.department_id.is_(None))
        ).delete(synchronize_session=False)
        db.flush()

        # 2. Group metadata per supervisor so each real professor profile is richly populated
        prof_agg: Dict[str, Dict[str, Set[str]]] = {}
        enriched_rows = []
        for item in raw_items:
            code = item["code"].strip()
            title = item["title"].strip()
            desc = item["description"].strip()
            sup_name = item["supervisor"].strip()
            sup_email = (item.get("supervisor_email") or _make_email(sup_name)).lower().strip()
            profile_text, prog_codes, is_l3 = _format_target_profile(item.get("target", ""))
            is_assigned = bool(item.get("assigned", False))

            analysis = analyzer.analyze(title, desc, db_taxonomy=db_taxonomy)
            norm_full = normalize_text(f"{title} {desc}")
            domain, secondary_domains = _infer_domains(norm_full, analysis.main_domain)
            min_team_size, max_team_size = _parse_team_bounds(norm_full, is_l3)
            problem_statement = _extract_problem_statement(title, desc, domain)
            expected_deliverables = _build_deliverables(norm_full, is_l3)

            all_skills: List[str] = list(analysis.technical_skills)
            for label, pat in EXTRA_SKILL_PATTERNS:
                if re.search(pat, norm_full) and label not in all_skills:
                    all_skills.append(label)

            techs: List[str] = list(dict.fromkeys(analysis.programming_languages + analysis.frameworks))
            for label, pat in EXTRA_TECH_PATTERNS:
                if re.search(pat, norm_full) and label not in techs:
                    techs.append(label)

            if not all_skills:
                all_skills = [domain]

            required_skills = all_skills[:5]
            preferred_candidates = list(all_skills[5:]) + [
                r for r in (analysis.research_areas or []) if r not in required_skills
            ]
            preferred_skills = list(dict.fromkeys(preferred_candidates))[:5]
            keywords = list(
                dict.fromkeys(
                    [domain]
                    + secondary_domains
                    + (analysis.research_areas or [])[:3]
                    + required_skills[:3]
                    + techs[:2]
                )
            )[:8]

            difficulty = "Intermédiaire" if is_l3 else ("Avancé" if any(w in norm_full for w in ("deep learning", "llm", "zero-knowledge", "post-quantum", "formal", "opnsense", "metaheurist")) else "Master 2")

            agg = prof_agg.setdefault(
                sup_email,
                {"name": sup_name, "domains": set(), "skills": set(), "techs": set(), "research": set()},
            )
            agg["domains"].add(domain)
            agg["domains"].update(secondary_domains)
            agg["skills"].update(required_skills[:5])
            agg["techs"].update(techs[:6])
            agg["research"].update(analysis.research_areas[:4])

            enriched_rows.append(
                {
                    "code": code,
                    "title": title[:220],
                    "description": desc,
                    "problem_statement": problem_statement,
                    "domain": domain,
                    "secondary_domains": secondary_domains,
                    "required_skills": required_skills,
                    "preferred_skills": preferred_skills,
                    "techs": techs[:10],
                    "keywords": keywords,
                    "expected_deliverables": expected_deliverables,
                    "min_team_size": min_team_size,
                    "max_team_size": max_team_size,
                    "profile_text": profile_text,
                    "prog_codes": prog_codes,
                    "difficulty": difficulty,
                    "sup_name": sup_name,
                    "sup_email": sup_email,
                    "is_assigned": is_assigned,
                }
            )

        # 3. Upsert real supervisors (User + Professor)
        profs_by_email: Dict[str, Professor] = {}
        created_profs = 0
        for sup_email, meta in prof_agg.items():
            user = db.query(User).filter(User.email == sup_email).first()
            if not user:
                user = User(
                    full_name=meta["name"],
                    email=sup_email,
                    password_hash=pw_hash,
                    role=UserRole.PROFESSOR.value,
                    department_id=dept.id,
                )
                db.add(user)
                db.flush()

            prof = db.query(Professor).filter(Professor.user_id == user.id).first()
            domains_list = sorted(meta["domains"]) or ["Informatique Générale"]
            skills_list = sorted(meta["skills"])[:14]
            techs_list = sorted(meta["techs"])[:12]
            research_list = sorted(meta["research"])[:8] or domains_list[:2]

            if not prof:
                prof = Professor(
                    user_id=user.id,
                    department_id=dept.id,
                    academic_grade="Enseignant-Chercheur",
                    academic_specialization=" & ".join(domains_list[:2])[:160],
                    domains=domains_list,
                    technical_skills=skills_list,
                    programming_languages=[],
                    frameworks=techs_list,
                    research_interests=research_list,
                    previous_experience=f"Encadrant du Département d'Informatique (Faculté des Sciences) — {', '.join(domains_list)}.",
                    supervision_history=[],
                    maximum_supervision_capacity=6,
                    maximum_jury_capacity=8,
                    current_supervision_count=0,
                    availability=True,
                    is_jury_eligible=True,
                )
                db.add(prof)
                db.flush()
                created_profs += 1
            else:
                prof.domains = sorted(set(prof.domains or []) | set(domains_list))
                prof.technical_skills = sorted(set(prof.technical_skills or []) | set(skills_list))[:18]
                prof.frameworks = sorted(set(prof.frameworks or []) | set(techs_list))[:14]
                prof.research_interests = sorted(set(prof.research_interests or []) | set(research_list))[:10]

            sync_professor_taxonomies(db, prof)
            profs_by_email[sup_email] = prof

        # 4. Assign clean sequential codes (projet-1..N for open topics, followed by filled topics)
        ordered_rows = [r for r in enriched_rows if not r["is_assigned"]] + [
            r for r in enriched_rows if r["is_assigned"]
        ]
        for seq_idx, row in enumerate(ordered_rows, start=1):
            row["code"] = f"projet-{seq_idx}"

        # Insert all real official PFE topics with M:N program, domain & skill links
        open_count = 0
        filled_count = 0
        for row in ordered_rows:
            prof = profs_by_email[row["sup_email"]]
            status = TopicStatus.FILLED.value if row["is_assigned"] else TopicStatus.OPEN.value
            cap = 0 if row["is_assigned"] else 1
            if row["is_assigned"]:
                filled_count += 1
            else:
                open_count += 1

            topic = ProjectTopic(
                code=row["code"],
                professor_id=prof.id,
                department_id=dept.id,
                title=row["title"],
                description=row["description"],
                problem_statement=row["problem_statement"],
                domain=row["domain"],
                required_skills=row["required_skills"],
                preferred_skills=row["preferred_skills"],
                required_technologies=row["techs"],
                keywords=row["keywords"],
                expected_objectives=(
                    "Analyse des besoins, conception, réalisation expérimentale et rédaction du mémoire PFE."
                ),
                expected_deliverables=row["expected_deliverables"],
                difficulty_level=row["difficulty"],
                preferred_student_profile=row["profile_text"],
                min_team_size=row["min_team_size"],
                max_team_size=row["max_team_size"],
                available_capacity=cap,
                status=status,
            )
            db.add(topic)
            db.flush()

            linked_progs = [programs_by_code[c] for c in row["prog_codes"] if c in programs_by_code]
            if linked_progs:
                topic.target_programs = linked_progs
            sync_topic_taxonomies(db, topic, secondary_domains=row["secondary_domains"])

        db.add(
            AuditLog(
                user_id=None,
                action="REAL_PFE_CATALOG_IMPORTED",
                entity_type="ProjectTopic",
                details={
                    "replaced_old_topics": deleted_old_topics,
                    "imported_real_topics": len(enriched_rows),
                    "open_topics": open_count,
                    "filled_topics": filled_count,
                    "supervisors_count": len(profs_by_email),
                    "new_supervisors_created": created_profs,
                },
            )
        )
        db.commit()
        return {
            "replaced_old_topics": deleted_old_topics,
            "imported_real_topics": len(enriched_rows),
            "open_topics": open_count,
            "filled_topics": filled_count,
            "supervisors_count": len(profs_by_email),
            "new_supervisors_created": created_profs,
        }
    finally:
        db.close()


if __name__ == "__main__":
    summary = import_real_catalog()
    print("Import du catalogue réel PFE terminé :", json.dumps(summary, ensure_ascii=False, indent=2))
