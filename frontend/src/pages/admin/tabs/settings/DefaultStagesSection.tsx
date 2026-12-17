import React from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { Button, Card } from '../../../../components/ui';

export interface StageTemplateDraft {
  order_index: number;
  code: string;
  title: string;
  description: string;
  default_offset_days: number;
  is_required: boolean;
}

interface Props {
  defaultStages: StageTemplateDraft[];
  savingStages: boolean;
  stagesFeedback: { type: 'success' | 'error'; msg: string } | null;
  onChangeStages: (stages: StageTemplateDraft[]) => void;
  onMoveStage: (idx: number, dir: -1 | 1) => void;
  onSaveStages: (e: React.FormEvent) => void;
}

export const DefaultStagesSection: React.FC<Props> = ({
  defaultStages,
  savingStages,
  stagesFeedback,
  onChangeStages,
  onMoveStage,
  onSaveStages,
}) => (
  <Card
    title={`Étapes PFE par défaut (${defaultStages.length})`}
    subtitle="Ordre et intitulés initiaux appliqués à chaque nouveau projet (personnalisables par l'encadrant)."
  >
    <form onSubmit={onSaveStages} className="space-y-3.5">
      {stagesFeedback && (
        <div
          className={`rounded-[5px] border px-3.5 py-2.5 text-xs font-medium ${
            stagesFeedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {stagesFeedback.msg}
        </div>
      )}

      <div className="space-y-2.5">
        {defaultStages.map((st, idx) => (
          <div
            key={`${st.code}-${idx}`}
            className="rounded-[6px] border border-[#D8DEE6] bg-[#F8FAFC] p-3 text-xs space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-[#21385C]">Étape {idx + 1}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => onMoveStage(idx, -1)}
                  className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                  title="Monter"
                  aria-label="Monter l'étape"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === defaultStages.length - 1}
                  onClick={() => onMoveStage(idx, 1)}
                  className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                  title="Descendre"
                  aria-label="Descendre l'étape"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                {defaultStages.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      onChangeStages(
                        defaultStages
                          .filter((_, i) => i !== idx)
                          .map((item, i) => ({ ...item, order_index: i + 1 }))
                      )
                    }
                    className="rounded border border-slate-200 bg-white p-1 text-red-600 hover:bg-red-50"
                    title="Supprimer cette étape"
                    aria-label="Supprimer cette étape"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <input
                  required
                  minLength={2}
                  value={st.title}
                  onChange={(e) => {
                    const next = [...defaultStages];
                    next[idx] = { ...next[idx], title: e.target.value };
                    onChangeStages(next);
                  }}
                  placeholder="Titre de l'étape"
                  className="input-field bg-white text-xs font-semibold"
                />
              </div>
              <div className="sm:col-span-5">
                <input
                  value={st.description}
                  onChange={(e) => {
                    const next = [...defaultStages];
                    next[idx] = { ...next[idx], description: e.target.value };
                    onChangeStages(next);
                  }}
                  placeholder="Description courte..."
                  className="input-field bg-white text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={st.default_offset_days}
                  onChange={(e) => {
                    const raw = Number(e.target.value);
                    const next = [...defaultStages];
                    next[idx] = {
                      ...next[idx],
                      default_offset_days: Number.isFinite(raw) ? Math.max(1, Math.min(365, Math.round(raw))) : 15,
                    };
                    onChangeStages(next);
                  }}
                  title="Délai (jours)"
                  placeholder="Jours"
                  className="input-field bg-white text-xs"
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() =>
            onChangeStages([
              ...defaultStages,
              {
                order_index: defaultStages.length + 1,
                code: `STAGE_${defaultStages.length + 1}`,
                title: `${defaultStages.length + 1}. Nouvelle étape`,
                description: '',
                default_offset_days: 15,
                is_required: true,
              },
            ])
          }
        >
          <Plus className="h-3.5 w-3.5" /> Ajouter une étape
        </Button>
        <Button type="submit" size="sm" disabled={savingStages}>
          {savingStages ? 'Enregistrement...' : 'Enregistrer les étapes par défaut'}
        </Button>
      </div>
    </form>
  </Card>
);
