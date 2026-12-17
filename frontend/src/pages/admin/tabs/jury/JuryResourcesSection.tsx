import React, { useMemo, useState } from 'react';
import { Building2, Calendar, Clock, Plus, Search, Trash2, X } from 'lucide-react';
import { Badge, Button, Card, EmptyState } from '../../../../components/ui';

interface Props {
  rooms: any[];
  slots: any[];
  newRoomName: string;
  newRoomCap: number;
  newRoomLoc: string;
  newSlotDate: string;
  newSlotStart: string;
  newSlotEnd: string;
  newSlotLabel: string;
  batchStartDate: string;
  batchEndDate: string;
  batchDailyStart: string;
  batchDailyEnd: string;
  batchDuration: number;
  batchBreak: number;
  generatingSlots: boolean;
  onAddRoom: (e: React.FormEvent) => void;
  onToggleRoom: (id: number) => void;
  onDeleteRoom: (id: number) => void;
  onAddSlot: (e: React.FormEvent) => void;
  onDeleteSlot: (id: number) => void;
  onBatchGenerateSlots: (e: React.FormEvent) => void;
  onNewRoomNameChange: (v: string) => void;
  onNewRoomCapChange: (v: number) => void;
  onNewRoomLocChange: (v: string) => void;
  onNewSlotDateChange: (v: string) => void;
  onNewSlotStartChange: (v: string) => void;
  onNewSlotEndChange: (v: string) => void;
  onNewSlotLabelChange: (v: string) => void;
  onBatchStartDateChange: (v: string) => void;
  onBatchEndDateChange: (v: string) => void;
  onBatchDailyStartChange: (v: string) => void;
  onBatchDailyEndChange: (v: string) => void;
  onBatchDurationChange: (v: number) => void;
  onBatchBreakChange: (v: number) => void;
}

export const JuryResourcesSection: React.FC<Props> = ({
  rooms,
  slots,
  newRoomName,
  newRoomCap,
  newRoomLoc,
  newSlotDate,
  newSlotStart,
  newSlotEnd,
  newSlotLabel,
  batchStartDate,
  batchEndDate,
  batchDailyStart,
  batchDailyEnd,
  batchDuration,
  batchBreak,
  generatingSlots,
  onAddRoom,
  onToggleRoom,
  onDeleteRoom,
  onAddSlot,
  onDeleteSlot,
  onBatchGenerateSlots,
  onNewRoomNameChange,
  onNewRoomCapChange,
  onNewRoomLocChange,
  onNewSlotDateChange,
  onNewSlotStartChange,
  onNewSlotEndChange,
  onNewSlotLabelChange,
  onBatchStartDateChange,
  onBatchEndDateChange,
  onBatchDailyStartChange,
  onBatchDailyEndChange,
  onBatchDurationChange,
  onBatchBreakChange,
}) => {
  const [showAddRoomForm, setShowAddRoomForm] = useState(false);
  const [roomSearch, setRoomSearch] = useState('');
  const [roomStatusFilter, setRoomStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [slotFormMode, setSlotFormMode] = useState<'none' | 'single' | 'batch'>('none');

  const isGrandeSalle = (r: any) =>
    Number(r?.capacity || 0) >= 60 || /amphi|grande/i.test(String(r?.name || ''));
  const selectedNewRoomIsGrande = Number(newRoomCap || 0) >= 60;

  const activeRoomsCount = useMemo(() => rooms.filter((r) => r.is_active !== false).length, [rooms]);

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    return rooms.filter((r) => {
      if (roomStatusFilter === 'ACTIVE' && r.is_active === false) return false;
      if (roomStatusFilter === 'INACTIVE' && r.is_active !== false) return false;
      if (!q) return true;
      return (
        (r.name || '').toLowerCase().includes(q) ||
        (r.location || '').toLowerCase().includes(q)
      );
    });
  }, [rooms, roomSearch, roomStatusFilter]);

  const slotsByDate = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const s of slots) {
      const key = s.date || 'Sans date';
      const arr = map.get(key) || [];
      arr.push(s);
      map.set(key, arr);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [slots]);

  const formatDateHeader = (iso: string) => {
    try {
      const dt = new Date(`${iso}T00:00:00`);
      if (Number.isNaN(dt.getTime())) return iso;
      return dt.toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Resources Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-[6px] border border-[#CFD9E6] bg-white px-4 py-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">Salles actives</div>
            <div className="mt-0.5 text-lg font-bold text-[#21385C]">
              {activeRoomsCount}{' '}
              <span className="text-xs font-normal text-slate-500">/ {rooms.length}</span>
            </div>
          </div>
          <Building2 className="h-5 w-5 text-[#2E8BC0]" />
        </div>
        <div className="flex items-center justify-between rounded-[6px] border border-[#CFD9E6] bg-white px-4 py-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">Créneaux horaires</div>
            <div className="mt-0.5 text-lg font-bold text-[#21385C]">
              {slots.length}{' '}
              <span className="text-xs font-normal text-slate-500">
                sur {slotsByDate.length} jour(s)
              </span>
            </div>
          </div>
          <Calendar className="h-5 w-5 text-[#2E8BC0]" />
        </div>
        <div className="flex items-center justify-between rounded-[6px] border border-[#CFD9E6] bg-white px-4 py-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">Créneaux-salles actifs</div>
            <div className="mt-0.5 text-lg font-bold text-emerald-700">
              {activeRoomsCount * slots.length}{' '}
              <span className="text-xs font-normal text-slate-500">salle-créneaux</span>
            </div>
          </div>
          <Clock className="h-5 w-5 text-emerald-600" />
        </div>
      </div>

      {/* Main 2-Column Organized Workspace */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Column 1: Rooms (6 cols) */}
        <div className="min-w-0 lg:col-span-6">
          <Card
            title={`Salles de soutenance (${rooms.length})`}
            actions={
              <Button
                size="sm"
                variant={showAddRoomForm ? 'secondary' : 'primary'}
                onClick={() => setShowAddRoomForm((v) => !v)}
              >
                {showAddRoomForm ? (
                  <>
                    <X className="h-3.5 w-3.5" /> Fermer
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" /> Ajouter une salle
                  </>
                )}
              </Button>
            }
          >
            <div className="space-y-3">
              {showAddRoomForm && (
                <form
                  onSubmit={onAddRoom}
                  className="space-y-2.5 rounded-[6px] border border-[#BFE4F7] bg-[#F8FAFC] p-3.5"
                >
                  <div className="text-xs font-bold text-[#21385C]">Nouvelle salle de soutenance</div>
                  <div>
                    <label className="label-field">
                      Nom de la salle <span className="text-red-600">*</span>
                    </label>
                    <input
                      required
                      value={newRoomName}
                      onChange={(e) => onNewRoomNameChange(e.target.value)}
                      placeholder="Ex. Salle Soutenance A3, Amphi..."
                      className="input-field bg-white text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="label-field">Type de salle</label>
                      <div className="mt-0.5 grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onNewRoomCapChange(30)}
                          className={`rounded-[4px] border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                            !selectedNewRoomIsGrande
                              ? 'border-[#2E8BC0] bg-[#2E8BC0] text-white'
                              : 'border-[#CFD9E6] bg-white text-[#2E415B] hover:border-[#2E8BC0]'
                          }`}
                        >
                          Salle
                        </button>
                        <button
                          type="button"
                          onClick={() => onNewRoomCapChange(100)}
                          className={`rounded-[4px] border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                            selectedNewRoomIsGrande
                              ? 'border-[#2E8BC0] bg-[#2E8BC0] text-white'
                              : 'border-[#CFD9E6] bg-white text-[#2E415B] hover:border-[#2E8BC0]'
                          }`}
                        >
                          Grande salle
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="label-field">Bâtiment / Bloc</label>
                      <input
                        value={newRoomLoc}
                        onChange={(e) => onNewRoomLocChange(e.target.value)}
                        placeholder="Bloc Informatique"
                        className="input-field bg-white text-xs"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <Button type="button" size="sm" variant="secondary" onClick={() => setShowAddRoomForm(false)}>
                      Annuler
                    </Button>
                    <Button type="submit" size="sm">
                      <Plus className="h-3.5 w-3.5" /> Enregistrer
                    </Button>
                  </div>
                </form>
              )}

              {/* Search & Status Filter */}
              {rooms.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="relative flex-1 min-w-[160px]">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      value={roomSearch}
                      onChange={(e) => setRoomSearch(e.target.value)}
                      placeholder="Rechercher une salle..."
                      className="input-field pl-8 py-1 text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'ALL', label: 'Toutes' },
                        { id: 'ACTIVE', label: 'Actives' },
                        { id: 'INACTIVE', label: 'Inactives' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setRoomStatusFilter(f.id)}
                        className={`rounded-[4px] px-2 py-1 text-[11px] font-semibold transition-colors ${
                          roomStatusFilter === f.id
                            ? 'bg-[#2E8BC0] text-white'
                            : 'bg-[#F1F5F9] text-[#2E415B] hover:bg-[#E2E8F0]'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 2-Column Clean Rooms Grid */}
              {filteredRooms.length === 0 ? (
                <EmptyState
                  title="Aucune salle trouvée"
                  description="Ajoutez une salle ou modifiez le filtre de recherche."
                />
              ) : (
                <div className="grid gap-2 sm:grid-cols-2 max-h-[420px] overflow-y-auto pr-1">
                  {filteredRooms.map((r) => (
                    <div
                      key={r.id}
                      className={`flex items-center justify-between gap-2 rounded-[5px] border px-3 py-2.5 text-xs transition-colors ${
                        r.is_active
                          ? 'border-[#DCE3EC] bg-white hover:border-[#94B8D7]'
                          : 'border-slate-200 bg-slate-50/70 opacity-75'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-[#21385C] truncate">{r.name}</span>
                          <span className="shrink-0 rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#3D4D6B]">
                            {isGrandeSalle(r) ? 'Grande salle' : 'Salle'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {r.location || 'Bloc Informatique'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleRoom(r.id)}
                          title={r.is_active ? 'Désactiver la salle' : 'Activer la salle'}
                          className="cursor-pointer"
                        >
                          <Badge variant={r.is_active ? 'green' : 'neutral'}>
                            {r.is_active ? 'Active' : 'Off'}
                          </Badge>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRoom(r.id)}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                          title="Supprimer la salle"
                          aria-label={`Supprimer la salle ${r.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Column 2: Defense Slots Grouped by Day (6 cols) */}
        <div className="min-w-0 lg:col-span-6">
          <Card
            title={`Créneaux horaires (${slots.length})`}
            actions={
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant={slotFormMode === 'single' ? 'primary' : 'secondary'}
                  onClick={() => setSlotFormMode((m) => (m === 'single' ? 'none' : 'single'))}
                >
                  <Plus className="h-3.5 w-3.5" /> 1 créneau
                </Button>
                <Button
                  size="sm"
                  variant={slotFormMode === 'batch' ? 'primary' : 'secondary'}
                  onClick={() => setSlotFormMode((m) => (m === 'batch' ? 'none' : 'batch'))}
                >
                  <Calendar className="h-3.5 w-3.5" /> Générer en lot
                </Button>
              </div>
            }
          >
            <div className="space-y-3">
              {slotFormMode === 'single' && (
                <form
                  onSubmit={onAddSlot}
                  className="space-y-2.5 rounded-[6px] border border-[#BFE4F7] bg-[#F8FAFC] p-3.5"
                >
                  <div className="text-xs font-bold text-[#21385C]">Ajouter un créneau individuel</div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <div>
                      <label className="label-field">
                        Date <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={newSlotDate}
                        onChange={(e) => onNewSlotDateChange(e.target.value)}
                        className="input-field bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="label-field">
                        Début <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="time"
                        required
                        value={newSlotStart}
                        onChange={(e) => onNewSlotStartChange(e.target.value)}
                        className="input-field bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="label-field">
                        Fin <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="time"
                        required
                        value={newSlotEnd}
                        onChange={(e) => onNewSlotEndChange(e.target.value)}
                        className="input-field bg-white text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="label-field">Libellé (optionnel)</label>
                    <input
                      value={newSlotLabel}
                      onChange={(e) => onNewSlotLabelChange(e.target.value)}
                      placeholder="Ex. Jour 1 — Matin 1"
                      className="input-field bg-white text-xs"
                    />
                  </div>
                  {newSlotStart && newSlotEnd && newSlotEnd <= newSlotStart && (
                    <div className="text-[11px] font-medium text-red-600">
                      L&apos;heure de fin doit être postérieure à l&apos;heure de début.
                    </div>
                  )}
                  <div className="flex justify-end gap-2 pt-1">
                    <Button type="button" size="sm" variant="secondary" onClick={() => setSlotFormMode('none')}>
                      Annuler
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={Boolean(newSlotStart && newSlotEnd && newSlotEnd <= newSlotStart)}
                    >
                      <Plus className="h-3.5 w-3.5" /> Ajouter
                    </Button>
                  </div>
                </form>
              )}

              {slotFormMode === 'batch' && (
                <form
                  onSubmit={onBatchGenerateSlots}
                  className="space-y-2.5 rounded-[6px] border border-[#BFE4F7] bg-[#F8FAFC] p-3.5"
                >
                  <div className="text-xs font-bold text-[#21385C]">
                    Génération automatique de créneaux (hors vendredi &amp; samedi)
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="label-field">
                        Date de début <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={batchStartDate}
                        onChange={(e) => onBatchStartDateChange(e.target.value)}
                        className="input-field bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="label-field">
                        Date de fin <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={batchEndDate}
                        onChange={(e) => onBatchEndDateChange(e.target.value)}
                        className="input-field bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="label-field">Début journée</label>
                      <input
                        type="time"
                        required
                        value={batchDailyStart}
                        onChange={(e) => onBatchDailyStartChange(e.target.value)}
                        className="input-field bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="label-field">Fin journée</label>
                      <input
                        type="time"
                        required
                        value={batchDailyEnd}
                        onChange={(e) => onBatchDailyEndChange(e.target.value)}
                        className="input-field bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="label-field">Durée créneau (min)</label>
                      <input
                        type="number"
                        min={15}
                        max={180}
                        value={batchDuration}
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          onBatchDurationChange(Number.isFinite(raw) ? Math.max(15, Math.min(180, Math.round(raw))) : 30);
                        }}
                        className="input-field bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="label-field">Pause entre créneaux (min)</label>
                      <input
                        type="number"
                        min={0}
                        max={60}
                        value={batchBreak}
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          onBatchBreakChange(Number.isFinite(raw) ? Math.max(0, Math.min(60, Math.round(raw))) : 0);
                        }}
                        className="input-field bg-white text-xs"
                      />
                    </div>
                  </div>
                  {((batchStartDate && batchEndDate && batchEndDate < batchStartDate) ||
                    (batchDailyStart && batchDailyEnd && batchDailyEnd <= batchDailyStart)) && (
                    <div className="text-[11px] font-medium text-red-600">
                      {batchStartDate && batchEndDate && batchEndDate < batchStartDate
                        ? 'La date de fin doit être postérieure ou égale à la date de début.'
                        : "L'heure de fin de journée doit être postérieure à l'heure de début."}
                    </div>
                  )}
                  <div className="flex justify-end gap-2 pt-1">
                    <Button type="button" size="sm" variant="secondary" onClick={() => setSlotFormMode('none')}>
                      Annuler
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={
                        generatingSlots ||
                        Boolean(batchStartDate && batchEndDate && batchEndDate < batchStartDate) ||
                        Boolean(batchDailyStart && batchDailyEnd && batchDailyEnd <= batchDailyStart) ||
                        batchDuration < 15
                      }
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      {generatingSlots ? 'Génération...' : 'Générer les créneaux'}
                    </Button>
                  </div>
                </form>
              )}

              {/* Grouped by Day */}
              {slotsByDate.length === 0 ? (
                <EmptyState
                  title="Aucun créneau horaire configuré"
                  description="Cliquez sur « Générer en lot » pour créer rapidement un calendrier de soutenances."
                />
              ) : (
                <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                  {slotsByDate.map(([dateKey, daySlots]) => (
                    <div
                      key={dateKey}
                      className="rounded-[5px] border border-[#DCE3EC] bg-white overflow-hidden"
                    >
                      <div className="flex items-center justify-between bg-[#F4F8FC] border-b border-[#DCE3EC] px-3 py-1.5 text-xs">
                        <span className="font-bold text-[#1E3A5F] capitalize">
                          {formatDateHeader(dateKey)}
                        </span>
                        <span className="text-[11px] font-semibold text-[#2E8BC0]">
                          {daySlots.length} créneau(x)
                        </span>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {daySlots.map((s) => (
                          <div
                            key={s.id}
                            className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-[#F8FAFC]"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="font-mono font-semibold text-[#21385C] whitespace-nowrap">
                                {s.start_time} – {s.end_time}
                              </span>
                              <span className="text-[11px] text-slate-500 truncate">{s.label}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onDeleteSlot(s.id)}
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700 shrink-0"
                              title="Supprimer le créneau"
                              aria-label={`Supprimer le créneau ${s.start_time} – ${s.end_time}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
