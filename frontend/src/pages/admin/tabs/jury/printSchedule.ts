import { t } from '../../../../i18n/fr';
import { cleanDisplayName } from '../../../../utils/format';

export function printDefenseSchedule(
  list: any[],
  isPreviewMode: boolean,
  scopeLabel = 'Tous niveaux (Master 2 & Licence 3)',
): boolean {
  if (!list || list.length === 0) return false;

  const esc = (v: unknown) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const getLevelTag = (d: any) => ((d.academic_level || 'M2').toUpperCase() === 'L3' ? 'L3' : 'M2');
  const getProgramLabel = (d: any) =>
    (d.program_name && String(d.program_name).trim()) ||
    (getLevelTag(d) === 'L3' ? 'Licence 3' : 'Master 2');

  // Sort cleanly: Master 2 then Licence 3 -> Filière / Spécialité -> Date -> Time -> Room
  const sorted = [...list].sort((a, b) => {
    const la = getLevelTag(a) === 'M2' ? 0 : 1;
    const lb = getLevelTag(b) === 'M2' ? 0 : 1;
    if (la !== lb) return la - lb;
    const pa = getProgramLabel(a).toLowerCase();
    const pb = getProgramLabel(b).toLowerCase();
    if (pa !== pb) return pa.localeCompare(pb, 'fr');
    const da = `${a.date || ''} ${a.start_time || ''} ${a.room_name || ''}`;
    const db = `${b.date || ''} ${b.start_time || ''} ${b.room_name || ''}`;
    return da.localeCompare(db, 'fr');
  });

  // Group by program label preserving sorted order
  const groups: { label: string; items: any[] }[] = [];
  for (const item of sorted) {
    const lbl = getProgramLabel(item);
    const last = groups[groups.length - 1];
    if (last && last.label === lbl) {
      last.items.push(item);
    } else {
      groups.push({ label: lbl, items: [item] });
    }
  }

  const rowsHtml = groups
    .map((grp) => {
      const groupBanner = `
        <tr class="grp-row">
          <td colspan="4">${esc(grp.label)} — ${grp.items.length} soutenance(s)</td>
        </tr>`;
      const itemRows = grp.items
        .map((d: any) => {
          const studentsStr =
            Array.isArray(d.team_member_names) && d.team_member_names.length > 0
              ? d.team_member_names.map((n: string) => cleanDisplayName(n)).join(' / ')
              : cleanDisplayName(d.student_name);
          return `
          <tr>
            <td><strong>${esc(d.date)}</strong><br/><span>${esc(d.start_time)} – ${esc(d.end_time)}</span></td>
            <td><strong>${esc(d.room_name)}</strong></td>
            <td><strong>${esc(d.project_title)}</strong><br/><span>Étudiant(s) : ${esc(studentsStr)} · Encadrant : ${esc(cleanDisplayName(d.supervisor_name) || '—')}</span></td>
            <td>${(d.jury_members || [])
              .map((m: any) => `${esc(t.juryRole[m.role] || m.role)} : <strong>${esc(cleanDisplayName(m.professor_name))}</strong>`)
              .join('<br/>')}</td>
          </tr>`;
        })
        .join('');
      return groupBanner + itemRows;
    })
    .join('');

  const w = window.open('', '_blank', 'width=1024,height=760');
  if (!w) return false;

  w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"/><title>Planning des Soutenances PFE</title>
    <style>
      body{font-family:'Segoe UI',Arial,sans-serif;color:#1e293b;margin:24px;font-size:12px}
      .hdr{text-align:center;border-bottom:2px solid #3D4D6B;padding-bottom:10px;margin-bottom:16px}
      .hdr h1{margin:4px 0;font-size:16px;color:#21385C;text-transform:uppercase}
      .hdr p{margin:2px 0;font-size:11px;color:#475569}
      table{width:100%;border-collapse:collapse;margin-top:8px}
      th{background:#3D4D6B;color:#fff;text-align:left;padding:7px 8px;font-size:11px;border:1px solid #cbd5e1}
      td{padding:7px 8px;border:1px solid #cbd5e1;vertical-align:top;line-height:1.4}
      tr.grp-row td{background:#DCEAF7;color:#1E3A5F;font-weight:700;font-size:12px;padding:7px 10px}
      tr:not(.grp-row):nth-child(even) td{background:#f8fafc}
      span{color:#475569;font-size:11px}
      .ftr{margin-top:18px;display:flex;justify-content:space-between;font-size:11px;color:#475569}
      @media print{body{margin:12px} tr.grp-row{page-break-after:avoid}}
    </style></head><body>
    <div class="hdr">
      <p>Université 20 Août 1955 — Skikda · Département d'Informatique</p>
      <h1>Planning Officiel des Soutenances PFE (${sorted.length} soutenances)</h1>
      <p><strong>${esc(scopeLabel)}</strong> · ${isPreviewMode ? 'Aperçu de simulation (non encore publié)' : 'Planning validé'} · Édité le ${new Date().toLocaleDateString('fr-FR')}</p>
    </div>
    <table><thead><tr>
      <th style="width:15%">Date & Horaire</th>
      <th style="width:13%">Salle</th>
      <th style="width:42%">Projet, Étudiant(s) & Encadrant</th>
      <th style="width:30%">Commission du Jury</th>
    </tr></thead><tbody>${rowsHtml}</tbody></table>
    <div class="ftr"><span>Généré par PFE CONNECT</span><span>Visa du Chef de Département : ______________________</span></div>
    <script>window.onload=function(){window.print();};</script></body></html>`);
  w.document.close();
  return true;
}
