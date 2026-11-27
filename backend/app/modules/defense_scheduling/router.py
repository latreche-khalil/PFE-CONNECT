"""Defense Scheduling resource management: rooms, defense slots, availability, and conflicts."""
from __future__ import annotations

from datetime import date, time
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.domain.enums import UserRole
from app.models.entities import (
    AuditLog,
    AvailabilitySlot,
    ConflictRestriction,
    DefenseSlot,
    Professor,
    Project,
    Room,
    User,
)

router = APIRouter(prefix="/scheduling", tags=["Ressources de Soutenance"])


class RoomCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    capacity: int = Field(default=30, ge=5, le=500)
    location: str = Field(default="Bloc Informatique", max_length=160)
    is_active: bool = True


class DefenseSlotCreate(BaseModel):
    date: date
    start_time: time
    end_time: time
    label: Optional[str] = Field(default=None, max_length=120)


class ConflictCreate(BaseModel):
    project_id: int
    professor_id: int
    reason: str = Field(min_length=3, max_length=240)


class AdminAvailabilityToggle(BaseModel):
    professor_id: int
    date: date
    start_time: time
    end_time: time
    is_available: bool


@router.get("/rooms")
def list_rooms(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> list:
    rooms = db.query(Room).order_by(Room.name).all()
    return [
        {
            "id": r.id,
            "name": r.name,
            "capacity": r.capacity,
            "location": r.location,
            "is_active": r.is_active,
        }
        for r in rooms
    ]


@router.post("/rooms", status_code=201)
def create_room(
    payload: RoomCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    if db.query(Room).filter(Room.name == payload.name.strip()).first():
        raise HTTPException(status_code=409, detail="Une salle portant ce nom existe déjà.")
    room = Room(
        name=payload.name.strip(),
        capacity=payload.capacity,
        location=payload.location.strip(),
        is_active=payload.is_active,
    )
    db.add(room)
    db.flush()
    db.add(AuditLog(user_id=admin.id, action="ROOM_CREATED", entity_type="Room", entity_id=room.id))
    db.commit()
    return {"id": room.id, "name": room.name, "capacity": room.capacity, "location": room.location, "is_active": room.is_active}


@router.patch("/rooms/{room_id}/toggle")
def toggle_room(
    room_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Salle introuvable.")
    room.is_active = not room.is_active
    db.commit()
    return {"id": room.id, "is_active": room.is_active}


@router.delete("/rooms/{room_id}", status_code=204)
def delete_room(
    room_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> None:
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Salle introuvable.")
    db.delete(room)
    db.commit()


@router.get("/slots")
def list_defense_slots(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> list:
    slots = db.query(DefenseSlot).order_by(DefenseSlot.date, DefenseSlot.start_time).all()
    return [
        {
            "id": s.id,
            "date": s.date.isoformat(),
            "start_time": s.start_time.strftime("%H:%M"),
            "end_time": s.end_time.strftime("%H:%M"),
            "label": s.label or f"{s.date.isoformat()} {s.start_time.strftime('%H:%M')}",
        }
        for s in slots
    ]


@router.post("/slots", status_code=201)
def create_defense_slot(
    payload: DefenseSlotCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    if payload.end_time <= payload.start_time:
        raise HTTPException(status_code=400, detail="L'heure de fin doit être postérieure à l'heure de début.")
    existing = (
        db.query(DefenseSlot)
        .filter_by(date=payload.date, start_time=payload.start_time, end_time=payload.end_time)
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="Ce créneau de soutenance existe déjà.")

    slot = DefenseSlot(
        date=payload.date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        label=payload.label or f"{payload.date.isoformat()} {payload.start_time.strftime('%H:%M')}",
    )
    db.add(slot)
    db.flush()

    # Initialize default available entries for all professors on this new slot
    for prof in db.query(Professor).all():
        exists_av = (
            db.query(AvailabilitySlot)
            .filter_by(
                professor_id=prof.id,
                date=payload.date,
                start_time=payload.start_time,
                end_time=payload.end_time,
            )
            .first()
        )
        if not exists_av:
            db.add(
                AvailabilitySlot(
                    professor_id=prof.id,
                    date=payload.date,
                    start_time=payload.start_time,
                    end_time=payload.end_time,
                    is_available=True,
                )
            )

    db.add(AuditLog(user_id=admin.id, action="DEFENSE_SLOT_CREATED", entity_type="DefenseSlot", entity_id=slot.id))
    db.commit()
    return {
        "id": slot.id,
        "date": slot.date.isoformat(),
        "start_time": slot.start_time.strftime("%H:%M"),
        "end_time": slot.end_time.strftime("%H:%M"),
        "label": slot.label,
    }


@router.delete("/slots/{slot_id}", status_code=204)
def delete_defense_slot(
    slot_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> None:
    slot = db.query(DefenseSlot).filter(DefenseSlot.id == slot_id).first()
    if not slot:
        raise HTTPException(status_code=404, detail="Créneau introuvable.")
    db.delete(slot)
    db.commit()


@router.get("/conflicts")
def list_conflicts(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> list:
    items = (
        db.query(ConflictRestriction)
        .options(
            joinedload(ConflictRestriction.project),
            joinedload(ConflictRestriction.professor).joinedload(Professor.user),
        )
        .order_by(ConflictRestriction.created_at.desc())
        .all()
    )
    return [
        {
            "id": c.id,
            "project_id": c.project_id,
            "project_title": c.project.title,
            "professor_id": c.professor_id,
            "professor_name": c.professor.user.full_name,
            "reason": c.reason,
        }
        for c in items
    ]


@router.post("/conflicts", status_code=201)
def create_conflict(
    payload: ConflictCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    if not db.query(Project).filter(Project.id == payload.project_id).first():
        raise HTTPException(status_code=404, detail="Projet introuvable.")
    if not db.query(Professor).filter(Professor.id == payload.professor_id).first():
        raise HTTPException(status_code=404, detail="Enseignant introuvable.")
    if db.query(ConflictRestriction).filter_by(project_id=payload.project_id, professor_id=payload.professor_id).first():
        raise HTTPException(status_code=409, detail="Cette restriction de conflit existe déjà.")

    c = ConflictRestriction(
        project_id=payload.project_id,
        professor_id=payload.professor_id,
        reason=payload.reason.strip(),
    )
    db.add(c)
    db.flush()
    db.add(AuditLog(user_id=admin.id, action="CONFLICT_ADDED", entity_type="ConflictRestriction", entity_id=c.id))
    db.commit()
    return {"id": c.id, "project_id": c.project_id, "professor_id": c.professor_id, "reason": c.reason}


@router.delete("/conflicts/{conflict_id}", status_code=204)
def delete_conflict(
    conflict_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> None:
    c = db.query(ConflictRestriction).filter(ConflictRestriction.id == conflict_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Restriction introuvable.")
    db.delete(c)
    db.commit()


@router.put("/availability")
def admin_update_professor_availability(
    payload: AdminAvailabilityToggle,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> dict:
    existing = (
        db.query(AvailabilitySlot)
        .filter_by(
            professor_id=payload.professor_id,
            date=payload.date,
            start_time=payload.start_time,
            end_time=payload.end_time,
        )
        .first()
    )
    if existing:
        existing.is_available = payload.is_available
    else:
        db.add(AvailabilitySlot(**payload.model_dump()))
    db.commit()
    return {"updated": True}
