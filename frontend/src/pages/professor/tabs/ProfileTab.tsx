import React from 'react';
import { Calendar } from 'lucide-react';
import { Button, Card } from '../../../components/ui';
import { ProfessorProfile } from '../../../types';

export interface ProfessorProfileTabProps {
  profile: ProfessorProfile;
  availabilitySlots: any[];
  togglingSlotId: number | null;
  savingProfile: boolean;
  editGrade: string;
  editSpec: string;
  editDomains: string;
  editSkills: string;
  editLangs: string;
  editFrameworks: string;
  editResearch: string;
  editPrevExp: string;
  editSupHistory: string;
  editMaxSup: number;
  editMaxJury: number;
  editAvail: boolean;
  onChangeGrade: (v: string) => void;
  onChangeSpec: (v: string) => void;
  onChangeDomains: (v: string) => void;
  onChangeSkills: (v: string) => void;
  onChangeLangs: (v: string) => void;
  onChangeFrameworks: (v: string) => void;
  onChangeResearch: (v: string) => void;
  onChangePrevExp: (v: string) => void;
  onChangeSupHistory: (v: string) => void;
  onChangeMaxSup: (v: number) => void;
  onChangeMaxJury: (v: number) => void;
  onChangeAvail: (v: boolean) => void;
  onSaveProfile: (e: React.FormEvent) => void;
  onToggleAvailabilitySlot: (slot: any) => void;
}

export const ProfessorProfileTab: React.FC<ProfessorProfileTabProps> = ({
  profile,
  availabilitySlots,
  togglingSlotId,
  savingProfile,
  editGrade,
  editSpec,
  editDomains,
  editSkills,
  editLangs,
  editFrameworks,
  editResearch,
  editPrevExp,
  editSupHistory,
  editMaxSup,
  editMaxJury,
  editAvail,
  onChangeGrade,
  onChangeSpec,
  onChangeDomains,
  onChangeSkills,
  onChangeLangs,
  onChangeFrameworks,
  onChangeResearch,
  onChangePrevExp,
  onChangeSupHistory,
  onChangeMaxSup,
  onChangeMaxJury,
  onChangeAvail,
  onSaveProfile,
  onToggleAvailabilitySlot,
}) => (
  <div className="grid gap-6 lg:grid-cols-12">
    <div className="lg:col-span-7">
      <Card title="Mon profil technique & capacité d'encadrement">
        <form onSubmit={onSaveProfile} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Grade académique</label>
              <select value={editGrade} onChange={(e) => onChangeGrade(e.target.value)} className="input-field">
                <option value="">— Sélectionner —</option>
                <option value="Professeur">Professeur</option>
                <option value="MCA">MCA (Maître de Conférences A)</option>
                <option value="MCB">MCB (Maître de Conférences B)</option>
                <option value="MAA">MAA (Maître Assistant A)</option>
                <option value="MAB">MAB (Maître Assistant B)</option>
                {editGrade && !['Professeur', 'MCA', 'MCB', 'MAA', 'MAB'].includes(editGrade) && (
                  <option value={editGrade}>{editGrade}</option>
                )}
              </select>
            </div>
            <div>
              <label className="label-field">Spécialisation académique</label>
              <input value={editSpec} onChange={(e) => onChangeSpec(e.target.value)} className="input-field" />
            </div>
          </div>
          <div>
            <label className="label-field">Domaines académiques (virgules)</label>
            <input
              value={editDomains}
              onChange={(e) => onChangeDomains(e.target.value)}
              placeholder="Ex. Intelligence Artificielle, Génie Logiciel, Sécurité"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Compétences techniques (virgules)</label>
            <input value={editSkills} onChange={(e) => onChangeSkills(e.target.value)} className="input-field" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label-field">Langages de programmation</label>
              <input value={editLangs} onChange={(e) => onChangeLangs(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="label-field">Frameworks &amp; Outils</label>
              <input value={editFrameworks} onChange={(e) => onChangeFrameworks(e.target.value)} className="input-field" />
            </div>
          </div>
          <div>
            <label className="label-field">Axes de recherche</label>
            <input value={editResearch} onChange={(e) => onChangeResearch(e.target.value)} className="input-field" />
          </div>
          <div>
            <label className="label-field">Expérience antérieure &amp; bio académique</label>
            <textarea
              rows={2}
              value={editPrevExp}
              onChange={(e) => onChangePrevExp(e.target.value)}
              placeholder="Ex. 12 ans d'enseignement en apprentissage automatique et systèmes distribués..."
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Historique d&apos;encadrement (un sujet par ligne)</label>
            <textarea
              rows={3}
              value={editSupHistory}
              onChange={(e) => onChangeSupHistory(e.target.value)}
              placeholder="Ex. Détection d'anomalies réseau par Deep Learning (2025)"
              className="input-field"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label-field">Capacité max encadrement</label>
              <input
                type="number"
                min={profile.current_supervision_count}
                max={20}
                value={editMaxSup}
                onChange={(e) => onChangeMaxSup(Number(e.target.value))}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Capacité max jury</label>
              <input
                type="number"
                min={0}
                max={30}
                value={editMaxJury}
                onChange={(e) => onChangeMaxJury(Number(e.target.value))}
                className="input-field"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs font-medium text-[#2C4B7C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editAvail}
                  onChange={(e) => onChangeAvail(e.target.checked)}
                  className="h-4 w-4 accent-[#0D6EFD]"
                />
                Disponible pour encadrer
              </label>
            </div>
          </div>
          <Button type="submit" disabled={savingProfile}>
            {savingProfile ? 'Enregistrement...' : 'Enregistrer le profil'}
          </Button>
        </form>
      </Card>
    </div>

    <div className="lg:col-span-5">
      <Card title="Disponibilités pour les jurys">
        <div className="space-y-2">
          {availabilitySlots.map((sl) => (
            <div
              key={sl.defense_slot_id}
              className="flex items-center justify-between rounded border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-slate-400" />
                <div>
                  <div className="font-semibold text-[#2C4B7C]">
                    {sl.date} · {sl.start_time}–{sl.end_time}
                  </div>
                  <div className="text-[11px] text-slate-500">{sl.label}</div>
                </div>
              </div>
              <button
                type="button"
                disabled={togglingSlotId === sl.defense_slot_id}
                onClick={() => onToggleAvailabilitySlot(sl)}
                className={`rounded border px-2.5 py-1 text-xs font-medium disabled:opacity-50 ${
                  sl.is_available
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-red-300 bg-red-50 text-red-800'
                }`}
              >
                {togglingSlotId === sl.defense_slot_id
                  ? '...'
                  : sl.is_available
                  ? 'Disponible'
                  : 'Indisponible'}
              </button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  </div>
);
