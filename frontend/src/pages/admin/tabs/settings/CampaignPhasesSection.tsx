import React from 'react';
import { Lock, Unlock } from 'lucide-react';
import { Badge, Button, Card } from '../../../../components/ui';
import { CampaignPhasesState } from '../../../../types';

export const CAMPAIGN_PHASE_ITEMS = [
  {
    key: 'team_formation_open' as const,
    label: '1. Formation des groupes',
    desc: 'Autoriser la création des équipes et les invitations entre étudiants.',
  },
  {
    key: 'topic_selection_open' as const,
    label: '2. Choix / dépôt des sujets',
    desc: 'Autoriser la soumission de sujets et le choix sur la plateforme.',
  },
  {
    key: 'supervisor_selection_open' as const,
    label: "3. Choix de l'encadrant",
    desc: 'Autoriser les demandes et validations d’encadrement.',
  },
  {
    key: 'defense_scheduling_open' as const,
    label: '4. Dates & Jurys',
    desc: 'Autoriser la planification des soutenances et l’affectation des jurys.',
  },
  {
    key: 'grading_open' as const,
    label: '5. Saisie des notes',
    desc: 'Autoriser l’évaluation des jurys et la publication officielle des notes.',
  },
];

interface Props {
  campaignPhases: CampaignPhasesState;
  savingPhases: boolean;
  onSavePhases: (phases: CampaignPhasesState) => void;
}

export const CampaignPhasesSection: React.FC<Props> = ({
  campaignPhases,
  savingPhases,
  onSavePhases,
}) => (
  <Card
    title="Pilotage des phases actives de la campagne PFE"
    actions={
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={savingPhases}
          onClick={() =>
            onSavePhases({
              team_formation_open: true,
              topic_selection_open: true,
              supervisor_selection_open: true,
              defense_scheduling_open: true,
              grading_open: true,
            })
          }
        >
          <Unlock className="h-3.5 w-3.5" /> Tout ouvrir
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={savingPhases}
          onClick={() =>
            onSavePhases({
              team_formation_open: false,
              topic_selection_open: false,
              supervisor_selection_open: true,
              defense_scheduling_open: true,
              grading_open: true,
            })
          }
        >
          <Lock className="h-3.5 w-3.5" /> Mode Soutenances
        </Button>
      </div>
    }
  >
    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
      {CAMPAIGN_PHASE_ITEMS.map((item) => {
        const checked = Boolean(campaignPhases[item.key]);
        return (
          <label
            key={item.key}
            title={item.desc}
            className={`flex items-center justify-between gap-3 rounded-[6px] border px-3.5 py-2.5 text-xs cursor-pointer transition-colors ${
              checked
                ? 'border-emerald-200 bg-emerald-50/50 text-emerald-950'
                : 'border-amber-200 bg-amber-50/60 text-amber-950'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="font-bold text-[#21385C]">{item.label}</span>
              <Badge variant={checked ? 'green' : 'amber'}>
                {checked ? 'Ouverte' : 'Verrouillée'}
              </Badge>
            </div>
            <input
              type="checkbox"
              checked={checked}
              disabled={savingPhases}
              onChange={(e) => onSavePhases({ ...campaignPhases, [item.key]: e.target.checked })}
              className="h-4 w-4 shrink-0 accent-[#3D4D6B]"
            />
          </label>
        );
      })}
    </div>
  </Card>
);
