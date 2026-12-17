import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Play,
  Printer,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../../../api/client';
import { Badge, Button, Card, EmptyState } from '../../../../components/ui';
import { t } from '../../../../i18n/fr';
import { printDefenseSchedule } from './printSchedule';

type LevelScope = 'ALL' | 'M2' | 'L3';

interface Props {
  onDownloadTemplate: (path: string, filename: string) => void;
}

const PAGE_SIZE = 25;

export const JuryStandaloneFileSection: React.FC<Props> = ({
  onDownloadTemplate,
}) => {
  // Independent uploaded files ONLY (completely decoupled from platform database)
  const [projectsFile, setProjectsFile] = useState<File | null>(null);
  const [professorsFile, setProfessorsFile] = useState<File | null>(null);
  const projectsInputRef = useRef<HTMLInputElement | null>(null);
  const professorsInputRef = useRef<HTMLInputElement | null>(null);

  // Independent session parameters
  const [roomsText, setRoomsText] = useState('Salle 10, Salle 11, Salle 12, Salle 13, Salle 14, Salle 15');
  const [startDate, setStartDate] = useState('2027-06-15');
  const [daysCount, setDaysCount] = useState(5);
  const [slotsPerDay, setSlotsPerDay] = useState(3);

  // Rules
  const [licenceEval, setLicenceEval] = useState(1);
  const [masterEval, setMasterEval] = useState(2);
  const [licenceMaxPerRoom, setLicenceMaxPerRoom] = useState(1);
  const [masterMaxPerRoom, setMasterMaxPerRoom] = useState(1);
  const [defaultJuryCap, setDefaultJuryCap] = useState(12);
  const [excludeSup, setExcludeSup] = useState(true);

  // Execution & result state
  const [solving, setSolving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [standaloneResp, setStandaloneResp] = useState<any>(null);

  // Result filters
  const [levelFilter, setLevelFilter] = useState<LevelScope>('ALL');
  const [programFilter, setProgramFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const getLevelTag = (d: any): 'M2' | 'L3' =>
    ((d?.academic_level || 'M2').toUpperCase() === 'L3' ? 'L3' : 'M2');

  const getProgramLabel = (d: any): string =>
    (d?.program_name && String(d.program_name).trim()) ||
    (getLevelTag(d) === 'L3' ? 'Licence 3' : 'Master 2');

  const allDefenses: any[] = standaloneResp?.result?.scheduled_defenses || [];

  const levelCounts = useMemo(() => {
    let m2 = 0;
    let l3 = 0;
    for (const d of allDefenses) {
      if (getLevelTag(d) === 'L3') l3 += 1;
      else m2 += 1;
    }
    return { all: allDefenses.length, m2, l3 };
  }, [allDefenses]);

  const availablePrograms = useMemo(() => {
    const map = new Map<string, { label: string; level: 'M2' | 'L3'; count: number }>();
    for (const d of allDefenses) {
      const lvl = getLevelTag(d);
      if (levelFilter !== 'ALL' && lvl !== levelFilter) continue;
      const lbl = getProgramLabel(d);
      const prev = map.get(lbl);
      if (prev) prev.count += 1;
      else map.set(lbl, { label: lbl, level: lvl, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.level !== b.level) return a.level === 'M2' ? -1 : 1;
      return a.label.localeCompare(b.label, 'fr');
    });
  }, [allDefenses, levelFilter]);

  const filteredDefenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allDefenses.filter((d) => {
      const lvl = getLevelTag(d);
      if (levelFilter !== 'ALL' && lvl !== levelFilter) return false;
      const progLbl = getProgramLabel(d);
      if (programFilter !== 'ALL' && progLbl !== programFilter) return false;
      if (!q) return true;
      const teamNames = Array.isArray(d.team_member_names) ? d.team_member_names.join(' ') : '';
      return (
        (d.project_title || '').toLowerCase().includes(q) ||
        (d.student_name || '').toLowerCase().includes(q) ||
        teamNames.toLowerCase().includes(q) ||
        progLbl.toLowerCase().includes(q) ||
        (d.supervisor_name || '').toLowerCase().includes(q) ||
        (d.room_name || '').toLowerCase().includes(q) ||
        (d.jury_members || []).some((m: any) => (m.professor_name || '').toLowerCase().includes(q))
      );
    });
    return [...list].sort((a, b) => {
      const la = getLevelTag(a) === 'M2' ? 0 : 1;
      const lb = getLevelTag(b) === 'M2' ? 0 : 1;
      if (la !== lb) return la - lb;
      const pa = getProgramLabel(a).toLowerCase();
      const pb = getProgramLabel(b).toLowerCase();
      if (pa !== pb) return pa.localeCompare(pb, 'fr');
      return `${a.date || ''} ${a.start_time || ''} ${a.room_name || ''}`.localeCompare(
        `${b.date || ''} ${b.start_time || ''} ${b.room_name || ''}`,
        'fr'
      );
    });
  }, [allDefenses, levelFilter, programFilter, searchQuery]);

  const programTotalsInFiltered = useMemo(() => {
    const map = new Map<string, number>();
    for (const d of filteredDefenses) {
      const lbl = getProgramLabel(d);
      map.set(lbl, (map.get(lbl) || 0) + 1);
    }
    return map;
  }, [filteredDefenses]);

  const totalPages = Math.max(1, Math.ceil(filteredDefenses.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedDefenses = filteredDefenses.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const parsedRoomsCount = useMemo(() => {
    const uniq = new Set(
      roomsText
        .replace(/\n/g, ',')
        .replace(/;/g, ',')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    );
    return uniq.size;
  }, [roomsText]);

  const handleSolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectsFile) {
      setErrorMsg('Veuillez téléverser le fichier des projets PFE (.xlsx ou .csv).');
      return;
    }
    if (!professorsFile) {
      setErrorMsg('Veuillez téléverser le fichier des enseignants (.xlsx ou .csv).');
      return;
    }
    if (parsedRoomsCount === 0) {
      setErrorMsg('Veuillez saisir au moins une salle de soutenance.');
      return;
    }
    setSolving(true);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.append('projects_file', projectsFile);
      fd.append('professors_file', professorsFile);
      fd.append('use_db_professors', 'false');
      fd.append('use_db_rooms', 'false');
      fd.append('use_db_slots', 'false');
      fd.append('rooms_text', roomsText);
      fd.append('start_date', startDate);
      fd.append('days_count', String(daysCount));
      fd.append('slots_per_day', String(slotsPerDay));
      fd.append('licence_evaluators_count', String(licenceEval));
      fd.append('master_evaluators_count', String(masterEval));
      fd.append('max_defenses_per_room_slot', String(Math.max(licenceMaxPerRoom, masterMaxPerRoom)));
      fd.append('licence_max_defenses_per_room_slot', String(licenceMaxPerRoom));
      fd.append('master_max_defenses_per_room_slot', String(masterMaxPerRoom));
      fd.append('default_jury_capacity', String(defaultJuryCap));
      fd.append('exclude_supervisor', String(excludeSup));
      fd.append('time_limit_seconds', '20');

      const { data } = await api.post('/jury/standalone/solve', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setStandaloneResp(data);
      setLevelFilter('ALL');
      setProgramFilter('ALL');
      setSearchQuery('');
      setPage(1);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    } finally {
      setSolving(false);
    }
  };

  const handleExportStandalone = async (ext: 'xlsx' | 'csv') => {
    if (allDefenses.length === 0) return;
    setExporting(true);
    setErrorMsg(null);
    try {
      const resp = await api.post(
        `/jury/standalone/export.${ext}`,
        {
          scheduled_defenses: allDefenses,
          level: levelFilter,
          program: programFilter === 'ALL' ? null : programFilter,
        },
        { responseType: 'blob' }
      );
      const fallbackType =
        ext === 'xlsx'
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : 'text/csv;charset=utf-8';
      const rawCt = resp.headers?.['content-type'];
      const contentType = typeof rawCt === 'string' && rawCt ? rawCt : fallbackType;
      const blob = new Blob([resp.data], { type: contentType });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      const suffix = levelFilter === 'M2' ? '_master2' : levelFilter === 'L3' ? '_licence3' : '_tous';
      try {
        a.href = url;
        a.download = `planning_autonome${suffix}.${ext}`;
        document.body.appendChild(a);
        a.click();
      } finally {
        a.remove();
        window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      }
    } catch (err: any) {
      if (err?.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const parsed = JSON.parse(text);
          setErrorMsg(typeof parsed?.detail === 'string' ? parsed.detail : extractErrorMessage(err));
        } catch {
          setErrorMsg(extractErrorMessage(err));
        }
      } else {
        setErrorMsg(extractErrorMessage(err));
      }
    } finally {
      setExporting(false);
    }
  };

  const scopeLabel =
    levelFilter === 'M2'
      ? 'Master 2 uniquement (Mode autonome)'
      : levelFilter === 'L3'
      ? 'Licence 3 uniquement (Mode autonome)'
      : 'Tous niveaux — Master 2 & Licence 3 (Mode autonome)';

  return (
    <div className="space-y-4">
      {/* Form: Templates & Files + Session Settings */}
      <form onSubmit={handleSolve} className="space-y-4">
        <div className="grid gap-4 lg:grid-cols-2">
          {/* File 1: Projects Template & Upload */}
          <Card
            title="1. Fichier des projets PFE"
            actions={
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onDownloadTemplate('/jury/standalone/templates/projects.xlsx', 'modele_autonome_projets_pfe.xlsx')
                  }
                >
                  <Download className="h-3.5 w-3.5" /> Excel (.xlsx)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onDownloadTemplate('/jury/standalone/templates/projects.csv', 'modele_autonome_projets_pfe.csv')
                  }
                >
                  <Download className="h-3.5 w-3.5" /> CSV (.csv)
                </Button>
              </div>
            }
          >
            <div className="space-y-3 text-xs">
              <label className="label-field">
                Fichier Projets (Excel .xlsx ou CSV) <span className="text-red-600">*</span>
              </label>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[6px] border border-dashed border-[#B8C7D9] bg-[#F8FAFC] px-4 py-5 text-center transition-colors hover:border-[#2E8BC0] hover:bg-white">
                <Upload className="h-5 w-5 text-[#2E8BC0]" />
                <span className="font-semibold text-[#21385C]">
                  {projectsFile ? projectsFile.name : 'Téléverser le fichier des projets'}
                </span>
                <span className="text-[11px] text-slate-500">
                  Niveau, Filière, Titre du projet, Étudiants (1 à 3), Domaine, Compétences, Encadrant
                </span>
                <input
                  ref={projectsInputRef}
                  type="file"
                  accept=".xlsx,.xlsm,.csv"
                  className="hidden"
                  onChange={(e) => {
                    setProjectsFile(e.target.files?.[0] || null);
                    e.target.value = '';
                  }}
                />
              </label>

              {projectsFile && (
                <div className="flex items-center justify-between rounded border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-[11px] text-emerald-900">
                  <span className="inline-flex items-center gap-1.5 font-medium truncate">
                    <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    {projectsFile.name} ({Math.max(1, Math.round(projectsFile.size / 1024))} Ko)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setProjectsFile(null);
                      if (projectsInputRef.current) projectsInputRef.current.value = '';
                    }}
                    className="ml-2 font-semibold text-emerald-800 hover:text-red-700"
                  >
                    Retirer
                  </button>
                </div>
              )}
            </div>
          </Card>

          {/* File 2: Professors Template & Upload */}
          <Card
            title="2. Fichier des enseignants évaluateurs"
            actions={
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onDownloadTemplate(
                      '/jury/standalone/templates/professors.xlsx',
                      'modele_autonome_enseignants.xlsx'
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" /> Excel (.xlsx)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onDownloadTemplate(
                      '/jury/standalone/templates/professors.csv',
                      'modele_autonome_enseignants.csv'
                    )
                  }
                >
                  <Download className="h-3.5 w-3.5" /> CSV (.csv)
                </Button>
              </div>
            }
          >
            <div className="space-y-3 text-xs">
              <label className="label-field">
                Fichier Enseignants (Excel .xlsx ou CSV) <span className="text-red-600">*</span>
              </label>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[6px] border border-dashed border-[#B8C7D9] bg-[#F8FAFC] px-4 py-5 text-center transition-colors hover:border-[#2E8BC0] hover:bg-white">
                <Upload className="h-5 w-5 text-[#2E8BC0]" />
                <span className="font-semibold text-[#21385C]">
                  {professorsFile ? professorsFile.name : 'Téléverser le fichier des enseignants'}
                </span>
                <span className="text-[11px] text-slate-500">
                  Nom complet, Grade, Spécialité, Domaines, Compétences, Capacité jury
                </span>
                <input
                  ref={professorsInputRef}
                  type="file"
                  accept=".xlsx,.xlsm,.csv"
                  className="hidden"
                  onChange={(e) => {
                    setProfessorsFile(e.target.files?.[0] || null);
                    e.target.value = '';
                  }}
                />
              </label>

              {professorsFile && (
                <div className="flex items-center justify-between rounded border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-[11px] text-emerald-900">
                  <span className="inline-flex items-center gap-1.5 font-medium truncate">
                    <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    {professorsFile.name} ({Math.max(1, Math.round(professorsFile.size / 1024))} Ko)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setProfessorsFile(null);
                      if (professorsInputRef.current) professorsInputRef.current.value = '';
                    }}
                    className="ml-2 font-semibold text-emerald-800 hover:text-red-700"
                  >
                    Retirer
                  </button>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Step 3: Independent Session Settings & Launch */}
        <Card
          title="3. Paramètres de planification & exécution"
          actions={
            <div className="flex items-center gap-2">
              {standaloneResp && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setStandaloneResp(null);
                    setErrorMsg(null);
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Effacer le résultat
                </Button>
              )}
              <Button type="submit" size="sm" disabled={solving || !projectsFile || !professorsFile}>
                <Play className="h-3.5 w-3.5" />
                {solving ? 'Calcul en cours...' : "Lancer l'affectation"}
              </Button>
            </div>
          }
        >
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 text-xs">
            {/* Rooms */}
            <div className="space-y-2 rounded-[6px] border border-[#DCE3EC] bg-[#F8FAFC] p-3">
              <label className="label-field">
                Salles disponibles ({parsedRoomsCount}) <span className="text-red-600">*</span>
              </label>
              <textarea
                rows={3}
                value={roomsText}
                onChange={(e) => setRoomsText(e.target.value)}
                placeholder="Salle 10, Salle 11, Salle 12..."
                className="input-field bg-white text-xs resize-none"
              />
              <p className="text-[10px] text-slate-500">Séparez les noms par une virgule ou un retour à la ligne.</p>
            </div>

            {/* Calendar */}
            <div className="space-y-2 rounded-[6px] border border-[#DCE3EC] bg-[#F8FAFC] p-3">
              <div className="font-bold text-[#21385C]">Calendrier des soutenances</div>
              <div>
                <label className="text-[10px] font-semibold text-slate-600">
                  Date de début <span className="text-red-600">*</span>
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="input-field bg-white text-xs py-1 mt-0.5"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-semibold text-slate-600">Nb jours</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={daysCount}
                    onChange={(e) => setDaysCount(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                    className="input-field bg-white text-xs py-1 mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-slate-600">Créneaux / jour</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={slotsPerDay}
                    onChange={(e) => setSlotsPerDay(Math.max(1, Math.min(5, Number(e.target.value) || 1)))}
                    className="input-field bg-white text-xs py-1 mt-0.5"
                  />
                </div>
              </div>
            </div>

            {/* Jury Composition */}
            <div className="space-y-2 rounded-[6px] border border-[#DCE3EC] bg-[#F8FAFC] p-3">
              <div className="font-bold text-[#21385C]">Composition des jurys</div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-semibold text-slate-600">Évaluateurs L3</label>
                  <input
                    type="number"
                    min={1}
                    max={4}
                    value={licenceEval}
                    onChange={(e) => setLicenceEval(Math.max(1, Math.min(4, Number(e.target.value) || 1)))}
                    className="input-field bg-white text-xs py-1 mt-0.5"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-slate-600">Évaluateurs M2</label>
                  <input
                    type="number"
                    min={1}
                    max={4}
                    value={masterEval}
                    onChange={(e) => setMasterEval(Math.max(1, Math.min(4, Number(e.target.value) || 1)))}
                    className="input-field bg-white text-xs py-1 mt-0.5"
                  />
                </div>
              </div>
              <div>
                <label className="text-[10px] font-semibold text-slate-600">Capacité par défaut / prof</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={defaultJuryCap}
                  onChange={(e) => setDefaultJuryCap(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                  className="input-field bg-white text-xs py-1 mt-0.5"
                />
              </div>
            </div>

            {/* Parallelism & Exclusion */}
            <div className="space-y-2 rounded-[6px] border border-[#DCE3EC] bg-[#F8FAFC] p-3">
              <div className="font-bold text-[#21385C]">Soutenances / salle (M2 / L3)</div>
              <div>
                <label className="text-[10px] font-semibold text-slate-600">Master 2 (recommandé : 1)</label>
                <div className="mt-0.5 grid grid-cols-3 gap-1">
                  {[1, 2, 3].map((v) => (
                    <button
                      key={`st-m2-${v}`}
                      type="button"
                      onClick={() => setMasterMaxPerRoom(v)}
                      className={`rounded py-1 text-[11px] font-semibold border transition-colors ${
                        masterMaxPerRoom === v
                          ? 'border-[#2E8BC0] bg-[#2E8BC0] text-white'
                          : 'border-[#CFD9E6] bg-white text-[#2E415B] hover:border-[#2E8BC0]'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-[10px] font-semibold text-slate-600">Licence 3 (1, 2 ou 3)</label>
                <div className="mt-0.5 grid grid-cols-3 gap-1">
                  {[1, 2, 3].map((v) => (
                    <button
                      key={`st-l3-${v}`}
                      type="button"
                      onClick={() => setLicenceMaxPerRoom(v)}
                      className={`rounded py-1 text-[11px] font-semibold border transition-colors ${
                        licenceMaxPerRoom === v
                          ? 'border-[#2E8BC0] bg-[#2E8BC0] text-white'
                          : 'border-[#CFD9E6] bg-white text-[#2E415B] hover:border-[#2E8BC0]'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-2 pt-1 text-[11px] font-semibold text-[#21385C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={excludeSup}
                  onChange={(e) => setExcludeSup(e.target.checked)}
                  className="h-4 w-4 accent-[#2E8BC0]"
                />
                Exclure l&apos;encadrant du jury
              </label>
              <div className="text-[11px] text-slate-500">
                Créneaux-salles : <strong className="text-[#21385C]">{parsedRoomsCount * daysCount * slotsPerDay}</strong>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="mt-3 flex items-center gap-2 rounded-[5px] border border-red-200 bg-red-50/70 px-3 py-2 text-xs text-red-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-700" />
              <span>{errorMsg}</span>
            </div>
          )}
        </Card>
      </form>

      {/* Results Card */}
      {standaloneResp && (
        <Card
          title={`Résultat de l'affectation (${filteredDefenses.length} / ${standaloneResp.parsed_projects_count} soutenances)`}
          actions={
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                disabled={exporting || filteredDefenses.length === 0}
                onClick={() => handleExportStandalone('xlsx')}
              >
                <Download className="h-3.5 w-3.5" /> Excel ({levelFilter === 'ALL' ? 'Tous' : levelFilter})
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={exporting || filteredDefenses.length === 0}
                onClick={() => handleExportStandalone('csv')}
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={filteredDefenses.length === 0}
                onClick={() => {
                  const opened = printDefenseSchedule(filteredDefenses, true, scopeLabel);
                  if (!opened) {
                    setErrorMsg('Impossible d’ouvrir la fenêtre d’impression : autorisez les fenêtres pop-up pour ce site.');
                  }
                }}
              >
                <Printer className="h-3.5 w-3.5" /> Imprimer / PDF
              </Button>
            </div>
          }
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge variant={standaloneResp.result?.validation_report?.is_valid ? 'green' : 'amber'}>
                {standaloneResp.result?.validation_report?.is_valid ? 'Contraintes validées ✓' : 'Attention'}
              </Badge>
              <Badge variant="navy">
                Solveur : {standaloneResp.result?.solver_status} ({standaloneResp.result?.execution_time_seconds}s)
              </Badge>
              <span className="text-slate-600">
                {standaloneResp.parsed_professors_count} enseignants (fichier) · {standaloneResp.rooms_count} salles ·{' '}
                {standaloneResp.slots_count} créneaux
              </span>
              {standaloneResp.result?.objective_breakdown?.average_jury_compatibility_pct !== undefined && (
                <span className="font-semibold text-emerald-700">
                  · Compatibilité moy. : {standaloneResp.result.objective_breakdown.average_jury_compatibility_pct}%
                </span>
              )}
            </div>

            {standaloneResp.warnings?.length > 0 && (
              <div className="rounded border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900">
                {standaloneResp.warnings.map((w: string, idx: number) => (
                  <div key={idx}>• {w}</div>
                ))}
              </div>
            )}

            {standaloneResp.result?.diagnostics?.length > 0 && (
              <div className="rounded border border-red-200 bg-red-50/70 px-3 py-2 text-xs text-red-900">
                <div className="font-bold">Impossible de planifier avec ces paramètres :</div>
                <ul className="mt-1 list-disc pl-5">
                  {standaloneResp.result.diagnostics.map((d: string, i: number) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
            )}

            {allDefenses.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[5px] border border-[#DCE3EC] bg-[#F8FAFC] px-3 py-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'ALL', label: 'Tous (M2 & L3)', count: levelCounts.all },
                      { id: 'M2', label: 'Master 2 uniquement', count: levelCounts.m2 },
                      { id: 'L3', label: 'Licence 3 uniquement', count: levelCounts.l3 },
                    ] as const
                  ).map((opt) => {
                    const active = levelFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setLevelFilter(opt.id);
                          setProgramFilter('ALL');
                          setPage(1);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-[#2E8BC0] text-white'
                            : 'bg-white text-[#2E415B] border border-[#CFD9E6] hover:bg-[#EDF2F7]'
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                            active ? 'bg-white/20 text-white' : 'bg-[#F1F5F9] text-[#21385C]'
                          }`}
                        >
                          {opt.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {availablePrograms.length > 1 && (
                    <select
                      value={programFilter}
                      onChange={(e) => {
                        setProgramFilter(e.target.value);
                        setPage(1);
                      }}
                      className="input-field h-8 py-0 px-2 text-xs w-auto max-w-[260px]"
                    >
                      <option value="ALL">Toutes les filières ({availablePrograms.length})</option>
                      {availablePrograms.map((p) => (
                        <option key={p.label} value={p.label}>
                          {p.label} ({p.count})
                        </option>
                      ))}
                    </select>
                  )}
                  <input
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Rechercher projet, étudiant, jury..."
                    className="input-field h-8 py-0 px-2.5 text-xs w-52"
                  />
                </div>
              </div>
            )}

            {filteredDefenses.length === 0 ? (
              <EmptyState
                title="Aucune soutenance à afficher"
                description="Ajustez vos filtres ou augmentez les salles / jours si la planification a échoué."
              />
            ) : (
              <>
                <div className="overflow-x-auto rounded-[4px] border border-[#CFD9E6]">
                  <table className="w-full min-w-[720px] text-left text-xs">
                    <thead>
                      <tr className="univ-table-head text-white">
                        <th className="p-2.5 w-36">Date &amp; Horaire</th>
                        <th className="p-2.5 w-32">Salle</th>
                        <th className="p-2.5">Projet, Filière &amp; Étudiant(s)</th>
                        <th className="p-2.5 min-w-[240px]">Commission du jury</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#D8DEE6]">
                      {pagedDefenses.map((d, idx) => {
                        const progLbl = getProgramLabel(d);
                        const prevLbl = idx > 0 ? getProgramLabel(pagedDefenses[idx - 1]) : null;
                        const showHdr = progLbl !== prevLbl;
                        const studentsText =
                          Array.isArray(d.team_member_names) && d.team_member_names.length > 0
                            ? d.team_member_names.join(' / ')
                            : d.student_name;
                        return (
                          <React.Fragment key={d.project_id}>
                            {showHdr && (
                              <tr className="bg-[#EAF3FB] border-y border-[#C6DCF0]">
                                <td colSpan={4} className="px-3 py-1.5 text-xs font-bold text-[#1E3A5F]">
                                  <div className="flex items-center justify-between">
                                    <span>{progLbl}</span>
                                    <span className="text-[11px] font-semibold text-[#2E8BC0]">
                                      {programTotalsInFiltered.get(progLbl) || 0} soutenance(s)
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            )}
                            <tr className={idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFC]/60'}>
                              <td className="p-2.5 align-top whitespace-nowrap">
                                <div className="font-semibold text-[#1E2D44]">{d.date}</div>
                                <div className="text-[11px] font-mono text-slate-500">
                                  {d.start_time} – {d.end_time}
                                </div>
                              </td>
                              <td className="p-2.5 align-top font-medium text-[#21385C] whitespace-nowrap">
                                {d.room_name}
                              </td>
                              <td className="p-2.5 align-top">
                                <div className="font-semibold text-[#1E2D44]">{d.project_title}</div>
                                <div className="mt-1 text-[11px] text-slate-600">
                                  Étudiant(s) : <strong>{studentsText}</strong> · Encadrant :{' '}
                                  <strong>{d.supervisor_name || '—'}</strong>
                                </div>
                              </td>
                              <td className="p-2.5 align-top">
                                <div className="space-y-1">
                                  {(d.jury_members || []).map((m: any) => (
                                    <div
                                      key={`${d.project_id}-${m.professor_id}`}
                                      className="flex items-baseline justify-between gap-2 text-xs"
                                    >
                                      <span>
                                        <span className="text-[11px] text-slate-500">
                                          {t.juryRole[m.role] || m.role} :
                                        </span>{' '}
                                        <strong className="text-[#21385C]">{m.professor_name}</strong>
                                      </span>
                                      <span className="font-mono text-[11px] text-slate-500">
                                        {Number(m.compatibility_score || 0).toFixed(0)}%
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
                    <span>
                      Affichage {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredDefenses.length)} sur {filteredDefenses.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="secondary" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)}>
                        <ChevronLeft className="h-3.5 w-3.5" /> Précédent
                      </Button>
                      <span className="font-semibold text-[#21385C]">
                        Page {safePage} / {totalPages}
                      </span>
                      <Button size="sm" variant="secondary" disabled={safePage >= totalPages} onClick={() => setPage((p) => p + 1)}>
                        Suivant <ChevronRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </Card>
      )}
    </div>
  );
};
