"""Idempotent script:
1. Adds +10 pseudonymized Licence 3 students (5 L3 ISIL + 5 L3 SI).
2. Forms formal PFE teams (Binômes & Trinômes) for BOTH Licence 3 and Master 2,
   strictly respecting the same-level + same-specialization cohort rule,
   with each team linked to ONE shared PFE project + supervisor + 7 milestones.
3. Refreshes COMPTES_DEMO.md so all demo accounts and group memberships are up to date.
"""
from __future__ import annotations

import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.domain.enums import MilestoneStatus, ProjectStatus, ProjectType, ProjectVisibility, UserRole
from app.models.entities import (
    Department,
    Professor,
    Project,
    ProjectMilestone,
    ProjectTeam,
    Student,
    TeamMember,
    User,
)

NEW_L3_STUDENTS = [
    # 5 Licence 3 — ISIL
    ("Sami Benyahia [Fictif]", "sami.benyahia@univ-pfe.dz", "2026INFO301", "Licence 3 — ISIL (Ingénierie des SI et du Logiciel)", ["React", "TypeScript", "Node.js", "PostgreSQL"], ["Développement Web", "UX/UI"]),
    ("Meriem Kaci [Fictif]", "meriem.kaci@univ-pfe.dz", "2026INFO302", "Licence 3 — ISIL (Ingénierie des SI et du Logiciel)", ["FastAPI", "Python", "Docker", "Tailwind CSS"], ["Génie Logiciel", "API REST"]),
    ("Bilal Ouchene [Fictif]", "bilal.ouchene@univ-pfe.dz", "2026INFO303", "Licence 3 — ISIL (Ingénierie des SI et du Logiciel)", ["Flutter", "Dart", "Firebase", "SQLite"], ["Développement Mobile", "EdTech"]),
    ("Chanez Aissani [Fictif]", "chanez.aissani@univ-pfe.dz", "2026INFO304", "Licence 3 — ISIL (Ingénierie des SI et du Logiciel)", ["Vue.js", "Laravel", "PHP", "MySQL"], ["Applications Web", "E-Commerce"]),
    ("Fares Rahmani [Fictif]", "fares.rahmani@univ-pfe.dz", "2026INFO305", "Licence 3 — ISIL (Ingénierie des SI et du Logiciel)", ["Java", "Spring Boot", "Angular", "Git"], ["Architecture Logicielle", "Tests"]),
    # 5 Licence 3 — SI
    ("Soumaya Boudali [Fictif]", "soumaya.boudali@univ-pfe.dz", "2026INFO306", "Licence 3 — SI (Systèmes d’Information)", ["Python", "Django", "PostgreSQL", "UML"], ["Systèmes d'Information", "Santé"]),
    ("Anis Toumi [Fictif]", "anis.toumi@univ-pfe.dz", "2026INFO307", "Licence 3 — SI (Systèmes d’Information)", ["Odoo", "Python", "BPMN", "SQL"], ["ERP", "Gestion Universitaire"]),
    ("Nour El Houda Mansour [Fictif]", "nour.mansour@univ-pfe.dz", "2026INFO308", "Licence 3 — SI (Systèmes d’Information)", ["Power BI", "SQL", "Excel", "Python"], ["Business Intelligence", "Décisionnel"]),
    ("Younes Bencheikh [Fictif]", "younes.bencheikh@univ-pfe.dz", "2026INFO309", "Licence 3 — SI (Systèmes d’Information)", ["Java", "MySQL", "React", "UML"], ["Logistique", "Gestion de Stocks"]),
    ("Hadjer Ziane [Fictif]", "hadjer.ziane@univ-pfe.dz", "2026INFO310", "Licence 3 — SI (Systèmes d’Information)", ["PHP", "Laravel", "PostgreSQL", "Bootstrap"], ["GovTech", "Dématérialisation"]),
]

# Formal Licence 3 teams (using the 10 new L3 students: 2 Binômes + 2 Trinômes = 10 students)
L3_TEAMS_SPEC = [
    (
        "Binôme L3 ISIL — Portail Stages",
        ["sami.benyahia@univ-pfe.dz", "meriem.kaci@univ-pfe.dz"],
        "Plateforme web de gestion des stages et conventions L3/M2",
        "Développement d'un portail universitaire complet permettant aux entreprises de proposer des stages, aux étudiants de postuler et au département de signer numériquement les conventions.",
        "Développement Web",
        "GovTech Universitaire",
        ["React", "TypeScript", "FastAPI", "PostgreSQL"],
        ["Docker", "Tailwind CSS"],
    ),
    (
        "Trinôme L3 ISIL — Campus Mobile",
        ["bilal.ouchene@univ-pfe.dz", "chanez.aissani@univ-pfe.dz", "fares.rahmani@univ-pfe.dz"],
        "Application mobile et web de gestion de la bibliothèque et réservations campus",
        "Solution cross-platform Flutter et back-office web permettant la réservation de salles de travail, l'emprunt par QR Code et le suivi des ouvrages du département d'informatique.",
        "Développement Mobile",
        "Applications Universitaires",
        ["Flutter", "Dart", "Spring Boot", "MySQL"],
        ["Firebase", "REST API"],
    ),
    (
        "Binôme L3 SI — Clinique Numérique",
        ["soumaya.boudali@univ-pfe.dz", "hadjer.ziane@univ-pfe.dz"],
        "Système d'information de gestion de clinique et dossiers patients informatisés",
        "Conception UML et réalisation d'un SI médical couvrant rendez-vous, consultations, ordonnances électroniques, facturation et statistiques de fréquentation.",
        "Systèmes d'Information",
        "Santé Numérique",
        ["Python", "Django", "PostgreSQL", "UML"],
        ["Bootstrap", "REST API"],
    ),
    (
        "Trinôme L3 SI — ERP & BI Stocks",
        ["anis.toumi@univ-pfe.dz", "nour.mansour@univ-pfe.dz", "younes.bencheikh@univ-pfe.dz"],
        "Module ERP et tableau de bord BI pour la gestion des stocks et achats PME",
        "Intégration d'un module de gestion des stocks avec alertes de réapprovisionnement automatiques et tableaux de bord analytiques Power BI pour les PME algériennes.",
        "Systèmes d'Information",
        "ERP & Business Intelligence",
        ["Odoo", "Python", "SQL", "Power BI"],
        ["PostgreSQL", "BPMN"],
    ),
]

# Formal Master 2 teams (strictly same specialization, sharing ONE Master 2 PFE project!)
M2_TEAMS_SPEC = [
    (
        "Binôme M2 IA — Vision AgriTech",
        ["oussama.kaddour@univ-pfe.dz", "rania.messaoudi@univ-pfe.dz"],
        "Détection explicable des maladies agricoles par vision embarquée (Edge AI)",
        "Conception d'un système combinant YOLOv8 quantifié sur Edge et explications visuelles Grad-CAM/SHAP pour diagnostiquer les maladies foliaires en temps réel.",
        "Vision par Ordinateur",
        "Edge AI & Explainable AI",
        ["Python", "PyTorch", "YOLOv8", "OpenCV", "SHAP"],
        ["ONNX", "Docker", "FastAPI"],
    ),
    (
        "Binôme M2 Sécurité — DevSecOps & Post-Quantique",
        ["malak.djebbar@univ-pfe.dz", "tarek.benamara@univ-pfe.dz"],
        "Chaîne DevSecOps Zero-Trust avec signature post-quantique des artefacts",
        "Mise en place d'un pipeline sécurisé d'audit de conteneurs (Trivy, OWASP) couplé à une signature cryptographique résistante aux attaques quantiques.",
        "Cybersécurité",
        "DevSecOps & Cryptographie",
        ["OWASP", "OpenSSL", "Kubernetes", "Trivy", "PKI"],
        ["Python", "Go", "Docker"],
    ),
    (
        "Binôme M2 Data Science — Smart Grid & BioData",
        ["billel.hamrouni@univ-pfe.dz", "nourhane.taleb@univ-pfe.dz"],
        "Plateforme analytique prédictive de consommation énergétique et anomalies capteurs",
        "Pipeline de prévision des pics de charge électrique par séries temporelles (XGBoost / Prophet) avec tableau de bord interactif d'aide à la décision.",
        "Science des Données",
        "Séries Temporelles & Smart Grid",
        ["Python", "XGBoost", "Prophet", "Pandas", "SQL"],
        ["FastAPI", "Docker", "Plotly"],
    ),
    (
        "Binôme M2 GL — Qualité & EdTech Mobile",
        ["amina.ferhat@univ-pfe.dz", "yacine.khelil@univ-pfe.dz"],
        "Plateforme collaborative d'apprentissage LMD avec tests automatisés CI/CD",
        "Architecture microservices Spring Boot / Flutter offrant révision espacée hors-ligne, quiz adaptatifs et pipeline complet d'assurance qualité SonarQube.",
        "Génie Logiciel",
        "Qualité Logicielle & Mobile",
        ["Java", "Spring Boot", "Flutter", "SonarQube", "CI/CD"],
        ["Kubernetes", "GraphQL", "Docker"],
    ),
    (
        "Binôme M2 SI — ERP Laboratoires & Décisionnel",
        ["kenza.brahami@univ-pfe.dz", "sofiane.merzougui@univ-pfe.dz"],
        "Système ERP intégré et entrepôt décisionnel pour laboratoires de recherche",
        "Développement d'un module Odoo de gestion des équipements, budgets PRFU et publications couplé à un entrepôt de données analytique Power BI.",
        "Systèmes d'Information",
        "ERP & Entrepôts de Données",
        ["Odoo", "Python", "PostgreSQL", "Power BI", "ETL"],
        ["BPMN", "SQL", "REST API"],
    ),
]


def _seed_milestones(db, project_id: int) -> None:
    if db.query(ProjectMilestone).filter_by(project_id=project_id).count() > 0:
        return
    steps = [
        ("1. Proposal (Proposition)", "Document de cadrage validé avec l'encadrant", 1, date(2027, 1, 20), MilestoneStatus.APPROVED.value, 100),
        ("2. Requirements (Analyse des besoins)", "Spécifications fonctionnelles et non fonctionnelles", 2, date(2027, 2, 15), MilestoneStatus.APPROVED.value, 100),
        ("3. Design (Conception & UML)", "Architecture logicielle, diagrammes UML et modèle de données", 3, date(2027, 3, 15), MilestoneStatus.IN_PROGRESS.value, 60),
        ("4. Implementation (Implémentation)", "Développement du code source et versions pilotes", 4, date(2027, 4, 25), MilestoneStatus.IN_PROGRESS.value, 25),
        ("5. Testing (Tests & Validation)", "Tests unitaires, validation expérimentale et benchmarks", 5, date(2027, 5, 15), MilestoneStatus.NOT_STARTED.value, 0),
        ("6. Documentation (Mémoire PFE)", "Rédaction complète du mémoire et synthèse bibliographique", 6, date(2027, 5, 30), MilestoneStatus.NOT_STARTED.value, 0),
        ("7. Final Review (Validation Soutenance)", "Revue finale et autorisation de soutenance par l'encadrant", 7, date(2027, 6, 8), MilestoneStatus.NOT_STARTED.value, 0),
    ]
    for title, desc, idx, due, status, pct in steps:
        db.add(
            ProjectMilestone(
                project_id=project_id,
                title=title,
                description=desc,
                order_index=idx,
                due_date=due,
                status=status,
                progress_pct=pct,
            )
        )


def _create_team_with_project(db, spec_tuple, profs):
    team_name, member_emails, p_title, p_desc, p_domain, p_sub, p_skills, p_tech = spec_tuple
    if db.query(ProjectTeam).filter(ProjectTeam.name == team_name).first():
        return False

    students = []
    for em in member_emails:
        u = db.query(User).filter(User.email == em).first()
        if not u:
            return False
        st = db.query(Student).filter(Student.user_id == u.id).first()
        if not st:
            return False
        if db.query(TeamMember).filter(TeamMember.student_id == st.id).first():
            return False
        if db.query(Project).filter(Project.student_id == st.id).first():
            return False
        students.append((st, u))

    leader_st, leader_u = students[0]
    team = ProjectTeam(
        name=team_name,
        leader_student_id=leader_st.id,
        max_size=max(2, len(students)),
    )
    db.add(team)
    db.flush()

    for i, (st, _u) in enumerate(students):
        db.add(TeamMember(team_id=team.id, student_id=st.id, role="LEADER" if i == 0 else "MEMBER"))
    db.flush()

    # Pick an available professor matching domain (with free supervision capacity)
    dom_low = p_domain.lower()
    avail_profs = [
        pr
        for pr in profs
        if pr.availability and pr.current_supervision_count < pr.maximum_supervision_capacity
    ]
    dom_profs = [
        pr
        for pr in avail_profs
        if any(dom_low in d.lower() or d.lower() in dom_low for d in (pr.domains or []))
    ]
    chosen_prof = (dom_profs or avail_profs)[0] if (dom_profs or avail_profs) else None

    proj = Project(
        student_id=leader_st.id,
        team_id=team.id,
        supervisor_id=chosen_prof.id if chosen_prof else None,
        title=p_title,
        description=p_desc,
        domain=p_domain,
        subdomain=p_sub,
        extracted_skills=p_skills,
        preferred_technologies=p_tech,
        research_interests=[p_sub],
        project_type=ProjectType.TEAM.value,
        team_member_names=[u.full_name for _st, u in students],
        visibility=ProjectVisibility.PUBLIC.value,
        status=ProjectStatus.IN_PROGRESS.value if chosen_prof else ProjectStatus.SUBMITTED.value,
        defense_eligible=False,
    )
    db.add(proj)
    db.flush()

    if chosen_prof:
        chosen_prof.current_supervision_count += 1
        _seed_milestones(db, proj.id)
    return True


def _regenerate_accounts_doc() -> None:
    import sqlite3

    con = sqlite3.connect(str(Path(__file__).resolve().parents[1] / "pfe_connect.db"))
    cur = con.cursor()
    admins = cur.execute("SELECT full_name, email FROM users WHERE role='ADMIN' ORDER BY id").fetchall()
    profs = cur.execute(
        """
        SELECT u.full_name, u.email, p.academic_grade, p.academic_specialization,
               p.current_supervision_count, p.maximum_supervision_capacity
        FROM professors p JOIN users u ON u.id = p.user_id
        ORDER BY p.current_supervision_count DESC, u.full_name
        """
    ).fetchall()
    students = cur.execute(
        """
        SELECT u.full_name, u.email, s.student_number, s.specialization,
               COALESCE(
                   (SELECT pr.status FROM projects pr WHERE pr.student_id = s.id LIMIT 1),
                   (SELECT pr.status FROM team_members tm JOIN projects pr ON pr.team_id = tm.team_id WHERE tm.student_id = s.id LIMIT 1)
               ) as proj_status,
               (SELECT pt.name FROM team_members tm JOIN project_teams pt ON pt.id = tm.team_id WHERE tm.student_id = s.id LIMIT 1) as team_name
        FROM students s JOIN users u ON u.id = s.user_id
        ORDER BY s.specialization, u.full_name
        """
    ).fetchall()
    con.close()

    def clean(s):
        return (s or "").replace(" [Fictif]", "").strip()

    lines = [
        "# PFE CONNECT — قائمة جميع حسابات الدخول التجريبية",
        "",
        "> **ملاحظة:** جميع الحسابات التالية تجريبية وهمية (`@univ-pfe.dz`) لتجربة المنصة محليًا.",
        "",
        "## كلمات السر الموحّدة",
        "| الدور | كلمة السر | العدد |",
        "|---|---|---:|",
        f"| **Responsable du département (Admin)** | `Admin123!` | {len(admins)} |",
        f"| **Enseignant (أستاذ / مشرف / عضو لجنة)** | `Prof123!` | {len(profs)} |",
        f"| **Étudiant (طالب L3 / M2)** | `Student123!` | {len(students)} |",
        "",
        "---",
        "",
        "## 1. حساب مسؤول القسم (Responsable du département)",
        "| الاسم | البريد الإلكتروني | كلمة السر |",
        "|---|---|---|",
    ]
    for name, email in admins:
        lines.append(f"| {clean(name)} | `{email}` | `Admin123!` |")

    lines += [
        "",
        "---",
        "",
        f"## 2. حسابات الأساتذة ({len(profs)} أستاذًا) — كلمة السر: `Prof123!`",
        "| # | الاسم | البريد الإلكتروني | الرتبة | التخصص | المشاريع (حالي/أقصى) |",
        "|---:|---|---|---|---|---:|",
    ]
    for i, (name, email, grade, spec, cur_c, max_c) in enumerate(profs, 1):
        lines.append(f"| {i} | {clean(name)} | `{email}` | {grade} | {spec} | {cur_c} / {max_c} |")

    lines += [
        "",
        "---",
        "",
        f"## 3. حسابات الطلبة ({len(students)} طالبًا) — كلمة السر: `Student123!`",
        "| # | الاسم | البريد الإلكتروني | رقم التسجيل | المستوى والتخصص | الحالة (فوج / مشروع) |",
        "|---:|---|---|---|---|---|",
    ]
    for i, (name, email, mat, spec, pstat, tname) in enumerate(students, 1):
        parts = []
        if tname:
            parts.append(f"فوج: {tname}")
        if pstat:
            parts.append(f"مشروع: {pstat}")
        state = " · ".join(parts) if parts else "حر (متاح لفوج ومشروع جديد)"
        lines.append(f"| {i} | {clean(name)} | `{email}` | `{mat}` | {spec} | {state} |")

    out_path = Path(__file__).resolve().parents[2] / "COMPTES_DEMO.md"
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> None:
    db = SessionLocal()
    try:
        dept = db.query(Department).first()
        pw_hash = hash_password("Student123!")

        added_l3 = 0
        for full_name, email, mat, spec, skills, research in NEW_L3_STUDENTS:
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
                    academic_year="Licence 3 - 2026/2027",
                    specialization=spec,
                    technical_skills=skills,
                    research_interests=research,
                    profile_visibility=ProjectVisibility.PUBLIC.value,
                    bio=f"Étudiant(e) en {spec}, intéressé(e) par {', '.join(research)}.",
                )
            )
            added_l3 += 1
        db.commit()

        profs = db.query(Professor).order_by(Professor.current_supervision_count, Professor.id).all()
        added_l3_teams = 0
        for spec in L3_TEAMS_SPEC:
            if _create_team_with_project(db, spec, profs):
                added_l3_teams += 1
        added_m2_teams = 0
        for spec in M2_TEAMS_SPEC:
            if _create_team_with_project(db, spec, profs):
                added_m2_teams += 1
        db.commit()

        total_st = db.query(Student).count()
        total_teams = db.query(ProjectTeam).count()
        total_proj = db.query(Project).count()
        print(
            f"L3_AND_TEAMS_OK: +{added_l3} L3 students (total_students={total_st}), "
            f"+{added_l3_teams} L3 teams, +{added_m2_teams} M2 teams (total_teams={total_teams}), "
            f"total_projects={total_proj}"
        )
    finally:
        db.close()

    _regenerate_accounts_doc()
    print("COMPTES_DEMO_UPDATED")


if __name__ == "__main__":
    main()
