"""Seed sample official department documents into pfe_connect.db if the library is empty."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.core.database import Base, SessionLocal, engine
from app.models.entities import DepartmentDocument, User

UPLOAD_ROOT = ROOT / "uploads" / "department_docs"
UPLOAD_ROOT.mkdir(parents=True, exist_ok=True)


def seed_docs() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(DepartmentDocument).count() > 0:
            print("DEPARTMENT_DOCS_ALREADY_SEEDED")
            return
        admin = db.query(User).filter(User.role == "ADMIN").first()
        admin_id = admin.id if admin else None
        admin_name = (admin.full_name.replace(" [Fictif]", "") if admin else "Responsable du département")

        samples = [
            (
                "Guide Officiel PFE 2026/2027",
                "ACADEMIC_GUIDE",
                "2026/2027",
                "ALL_USERS",
                "guide_pfe_2026_2027.txt",
                "text/plain",
                "Guide Officiel PFE 2026/2027 — Département d'Informatique\n"
                "1. Formation des groupes (Binôme/Trinôme même spécialité)\n"
                "2. Choix du sujet et validation de l'encadrant\n"
                "3. Suivi en 7 étapes officielles jusqu'à la soutenance\n",
            ),
            (
                "Modèle de Mémoire PFE (L3 & M2)",
                "TEMPLATE",
                "2026/2027",
                "ALL_USERS",
                "modele_memoire_pfe_2026.txt",
                "text/plain",
                "Modèle Officiel de Mémoire PFE — Page de garde, Résumé FR/EN, Chapitres 1–5, Bibliographie.\n",
            ),
            (
                "Instructions & Grille Jury Soutenances",
                "EVALUATION_FORM",
                "2026/2027",
                "PROFESSORS_ONLY",
                "instructions_jury_pfe_2026.txt",
                "text/plain",
                "Document réservé aux enseignants membres de jury.\n"
                "La saisie des notes s'effectue directement dans l'onglet « Mes Jurys & Notes ».\n",
            ),
            (
                "Rapport Annuel PFE 2025/2026 (Archive)",
                "ARCHIVE",
                "2025/2026",
                "ADMIN_ONLY",
                "rapport_annuel_pfe_2025_2026.txt",
                "text/plain",
                "Archive confidentielle du département : statistiques de réussite et bilan PFE 2025/2026.\n",
            ),
        ]

        for title, cat, year, vis, fname, mime, body in samples:
            p = UPLOAD_ROOT / f"seed_{fname}"
            data = body.encode("utf-8")
            p.write_bytes(data)
            db.add(
                DepartmentDocument(
                    title=title,
                    category=cat,
                    academic_year=year,
                    visibility=vis,
                    version_number=1,
                    file_name=fname,
                    stored_path=str(p),
                    file_size_bytes=len(data),
                    mime_type=mime,
                    notes="",
                    uploaded_by_user_id=admin_id,
                    uploaded_by_name=admin_name,
                )
            )
        db.commit()
        print(f"DEPARTMENT_DOCS_SEEDED: {len(samples)}")
    finally:
        db.close()


if __name__ == "__main__":
    seed_docs()
