import React from 'react';
import { RefreshCw, UserPlus } from 'lucide-react';
import { FilterDrawer } from '../components/FilterDrawer.tsx';
import { Button, PageHeader, Panel, StatusBadge } from '../components/ui.tsx';
import { fmt, getPvStatus, pct, PV_COMBINED } from '../lib/domain.ts';
import { DIRECTOR_CAMPUS, PV_STATUSES } from '../lib/seed.ts';
import type {
  Filters,
  PostventaStatus,
  RoleId,
  StudentRecord,
  TeamTask,
  TeamTaskState,
  ZoneName,
} from '../lib/types.ts';

const PV_TONE_STYLES: Record<
  string,
  { border: string; bg: string; dot: string; active: string }
> = {
  Validado: {
    border: 'hover:border-[#245ea5]',
    bg: 'bg-white',
    dot: 'bg-[#245ea5]',
    active: 'border-[#245ea5] bg-[#eff5fd]',
  },
  Admitido: {
    border: 'hover:border-[#13705c]',
    bg: 'bg-white',
    dot: 'bg-[#13705c]',
    active: 'border-[#13705c] bg-[#eff8f4]',
  },
  Ilocalizable: {
    border: 'hover:border-[#9d641d]',
    bg: 'bg-white',
    dot: 'bg-[#9d641d]',
    active: 'border-[#9d641d] bg-[#fff8ec]',
  },
  'En riesgo de baja': {
    border: 'hover:border-[#9d641d]',
    bg: 'bg-white',
    dot: 'bg-[#9d641d]',
    active: 'border-[#9d641d] bg-[#fff8ec]',
  },
  Baja: {
    border: 'hover:border-[#a04855]',
    bg: 'bg-white',
    dot: 'bg-[#a04855]',
    active: 'border-[#a04855] bg-[#fcf2f3]',
  },
};

export function PostventaCampusView({
  role,
  rows,
  filters,
  campuses,
  pvDemoContact,
  teamTasks,
  pvCampus,
  pvSelected,
  pvPending,
  pvPage,
  onFiltersChange,
  onClearFilters,
  onCampusChange,
  onSelectStatus,
  onPageChange,
  onOpenCase,
}: {
  role: RoleId;
  rows: StudentRecord[];
  filters: Filters;
  campuses: Array<[string, ZoneName]>;
  pvDemoContact: Record<string, PostventaStatus>;
  teamTasks: Record<string, TeamTask>;
  pvCampus: string;
  pvSelected: string;
  pvPending: boolean;
  pvPage: number;
  onFiltersChange: (f: Filters) => void;
  onClearFilters: () => void;
  onCampusChange: (campus: string) => void;
  onSelectStatus: (status: string, pending?: boolean) => void;
  onPageChange: (p: number) => void;
  onOpenCase: (opp: string) => void;
}) {
  const effectiveCampus = role === 'director' ? DIRECTOR_CAMPUS : pvCampus;
  const scoped = rows.filter((r) => !effectiveCampus || r.campus === effectiveCampus);
  const availableCampuses = Array.from(new Set(rows.map((r) => r.campus))).sort((a, b) =>
    a.localeCompare(b, 'es'),
  );

  const countsByStatus = new Map<string, number>();
  for (const r of scoped) {
    const st = getPvStatus(r, pvDemoContact);
    countsByStatus.set(st, (countsByStatus.get(st) || 0) + 1);
  }

  const statuses: string[] = scoped.some(
    (r) => getPvStatus(r, pvDemoContact) === 'Sin clasificar',
  )
    ? [...PV_STATUSES, 'Sin clasificar']
    : [...PV_STATUSES];

  const ordered = [
    'Validado',
    'Admitido',
    ...statuses.filter((s) => s !== 'Validado' && s !== 'Admitido'),
  ];

  const admitted = countsByStatus.get('Admitido') || 0;
  const validated = countsByStatus.get('Validado') || 0;
  const needsReview = (r: StudentRecord) => {
    const t = teamTasks[r.opp];
    return Boolean(t && t.state !== 'Resuelta');
  };
  const pendingCount = scoped.filter(needsReview).length;

  const selected = scoped.filter((r) => {
    const st = getPvStatus(r, pvDemoContact);
    const match =
      pvSelected === PV_COMBINED
        ? st === 'Admitido' || st === 'Validado'
        : !pvSelected || st === pvSelected;
    return match && (!pvPending || needsReview(r));
  });

  const totalPages = Math.max(1, Math.ceil(selected.length / 12));
  const safePage = Math.min(pvPage, totalPages - 1);
  const pageSlice = selected.slice(safePage * 12, safePage * 12 + 12);

  return (
    <div>
      <PageHeader
        title="Postventa por campus"
        subtitle={effectiveCampus || 'Todos los campus'}
        actions={
          role !== 'director' ? (
            <label className="flex items-center gap-2 text-[12px] font-semibold text-[#5f7286]">
              <span>Campus</span>
              <select
                value={pvCampus}
                onChange={(e) => {
                  onCampusChange(e.target.value);
                  onPageChange(0);
                }}
                className="rounded-[7px] border border-[#d8e1e9] bg-white px-2.5 py-1.5 text-[13px] font-medium text-[#13283d]"
              >
                <option value="">Todos los campus</option>
                {availableCampuses.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          ) : undefined
        }
      />

      <FilterDrawer
        role={role}
        filters={filters}
        campuses={campuses}
        onChange={onFiltersChange}
        onClearAll={onClearFilters}
      />

      {/* Admission KPIs */}
      <Panel
        title="Avance de admisión"
        subtitle={`${fmt(scoped.length)} alumnos en la base filtrada`}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            aria-pressed={pvSelected === PV_COMBINED && !pvPending}
            onClick={() => onSelectStatus(PV_COMBINED, false)}
            className={`grid grid-cols-[1fr_auto] items-baseline gap-1.5 rounded-[9px] border border-l-4 border-l-[#245ea5] bg-gradient-to-r from-[#eff5fd] to-white p-4 text-left transition-colors ${
              pvSelected === PV_COMBINED
                ? 'border-[#245ea5] ring-1 ring-[#245ea5]'
                : 'border-[#e2e9f0] hover:border-[#245ea5]'
            }`}
          >
            <span className="col-span-full text-[13px] font-bold text-[#13283d]">
              {PV_COMBINED}
            </span>
            <strong className="text-[28px] font-extrabold tracking-[-0.03em] tabular-nums text-[#245ea5]">
              {pct(admitted + validated, scoped.length)}
            </strong>
            <small className="col-span-full text-[12.5px] text-[#5f7286]">
              {fmt(validated)} validados + {fmt(admitted)} admitidos de {fmt(scoped.length)} alumnos
            </small>
          </button>

          <button
            type="button"
            aria-pressed={pvSelected === 'Admitido' && !pvPending}
            onClick={() => onSelectStatus('Admitido', false)}
            className={`grid grid-cols-[1fr_auto] items-baseline gap-1.5 rounded-[9px] border border-l-4 border-l-[#13705c] bg-gradient-to-r from-[#eff8f4] to-white p-4 text-left transition-colors ${
              pvSelected === 'Admitido'
                ? 'border-[#13705c] ring-1 ring-[#13705c]'
                : 'border-[#e2e9f0] hover:border-[#13705c]'
            }`}
          >
            <span className="col-span-full text-[13px] font-bold text-[#13283d]">
              Avance de admitidos
            </span>
            <strong className="text-[28px] font-extrabold tracking-[-0.03em] tabular-nums text-[#13705c]">
              {pct(admitted, scoped.length)}
            </strong>
            <small className="col-span-full text-[12.5px] text-[#5f7286]">
              {fmt(admitted)} admitidos de {fmt(scoped.length)} alumnos
            </small>
          </button>
        </div>
      </Panel>

      {/* Postventa Status Grid */}
      <Panel
        title="Estatus de Postventa"
        subtitle={`${fmt(scoped.length)} alumnos · Selecciona un estatus para consultar los casos.`}
      >
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {ordered.map((st) => {
            const count = countsByStatus.get(st) || 0;
            const active = pvSelected === st && !pvPending;
            const tone = PV_TONE_STYLES[st] || {
              border: 'hover:border-[#64748b]',
              bg: 'bg-white',
              dot: 'bg-[#64748b]',
              active: 'border-[#64748b] bg-[#f4f6f8]',
            };
            return (
              <button
                key={st}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectStatus(st, false)}
                className={`grid grid-cols-[1fr_auto] items-baseline gap-1 rounded-[9px] border p-3 text-left transition-colors ${
                  active ? tone.active : `border-[#e2e9f0] ${tone.bg} ${tone.border}`
                }`}
              >
                <span className="col-span-full flex items-center gap-1.5 text-[12.5px] font-semibold text-[#13283d]">
                  <i className={`inline-block h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />
                  <span className="truncate">{st}</span>
                </span>
                <strong className="text-[22px] font-extrabold tabular-nums text-[#13283d]">
                  {fmt(count)}
                </strong>
                <small className="text-[11.5px] tabular-nums text-[#5f7286]">
                  {pct(count, scoped.length)}
                </small>
              </button>
            );
          })}
        </div>
      </Panel>

      {/* Case List */}
      <Panel
        id="pv-list"
        title={
          pvPending
            ? 'Avisos pendientes de Postventa'
            : pvSelected || 'Todos los alumnos'
        }
        subtitle={`${fmt(selected.length)} ${selected.length === 1 ? 'caso' : 'casos'}`}
        action={
          <>
            <Button size="sm" onClick={() => onSelectStatus('', false)}>
              Ver todos
            </Button>
            <Button
              size="sm"
              variant={pvPending ? 'primary' : 'default'}
              onClick={() => onSelectStatus('', true)}
            >
              Avisos pendientes · {pendingCount}
            </Button>
          </>
        }
      >
        <div className="mb-3 max-w-[300px]">
          <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-[#5f7286]">
            Filtrar por estatus
          </label>
          <select
            value={pvSelected}
            onChange={(e) => onSelectStatus(e.target.value, false)}
            className="w-full rounded-[7px] border border-[#d8e1e9] bg-white px-2.5 py-2 text-[13px] text-[#13283d]"
          >
            <option value="">Todos los estatus</option>
            {[PV_COMBINED, ...ordered].map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {pageSlice.length > 0 ? (
          <>
            <div className="utc-scroll overflow-x-auto">
              <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
                <thead>
                  <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                      Alumno / Matrícula
                    </th>
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Campus</th>
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                      Estatus de Postventa
                    </th>
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                      Seguimiento
                    </th>
                    <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">
                      Acción
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pageSlice.map((r) => {
                    const task = teamTasks[r.opp];
                    return (
                      <tr key={r.opp} className="hover:bg-[#f7faff]">
                        <td className="border-b border-[#edf1f5] px-3 py-2.5">
                          <div className="font-semibold text-[#13283d]">{r.name}</div>
                          <div className="font-mono text-[11.5px] text-[#5f7286]">{r.id}</div>
                        </td>
                        <td className="border-b border-[#edf1f5] px-3 py-2.5">{r.campus}</td>
                        <td className="border-b border-[#edf1f5] px-3 py-2.5">
                          {getPvStatus(r, pvDemoContact)}
                        </td>
                        <td className="border-b border-[#edf1f5] px-3 py-2.5">
                          {task ? (
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-[11.5px] font-semibold text-[#1764ce]">
                                {task.folio}
                              </span>
                              <StatusBadge value={task.state} />
                            </div>
                          ) : (
                            <span className="text-[#5f7286]">Sin avisos</span>
                          )}
                        </td>
                        <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right">
                          <Button size="sm" onClick={() => onOpenCase(r.opp)}>
                            Ver caso
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#5f7286]">
              <span className="tabular-nums">
                Página {safePage + 1} de {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={safePage === 0}
                  onClick={() => onPageChange(safePage - 1)}
                >
                  Anterior
                </Button>
                <Button
                  size="sm"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => onPageChange(safePage + 1)}
                >
                  Siguiente
                </Button>
              </div>
            </div>
          </>
        ) : (
          <p className="py-6 text-center text-[13px] text-[#5f7286]">
            Sin alumnos para esta selección.
          </p>
        )}
      </Panel>
    </div>
  );
}

const TEAM_STATES: TeamTaskState[] = ['Pendiente', 'En gestión', 'Resuelta'];

export function TeamBoardView({
  role,
  teamAdvisor,
  roster,
  teamTasks,
  boardScope,
  boardCampus,
  boardOwner,
  onBoardScopeChange,
  onBoardCampusChange,
  onBoardOwnerChange,
  onManageTeam,
  onSyncNow,
  onOpenTask,
}: {
  role: RoleId;
  teamAdvisor: string;
  roster: string[];
  teamTasks: Record<string, TeamTask>;
  boardScope: 'mine' | 'all';
  boardCampus: string;
  boardOwner: string;
  onBoardScopeChange: (scope: 'mine' | 'all') => void;
  onBoardCampusChange: (campus: string) => void;
  onBoardOwnerChange: (owner: string) => void;
  onManageTeam: () => void;
  onSyncNow: () => void;
  onOpenTask: (opp: string) => void;
}) {
  const isSupervisor = role !== 'advisor';
  const allTasks = Object.values(teamTasks);
  const taskCampuses = Array.from(new Set(allTasks.map((t) => t.campus))).sort((a, b) =>
    a.localeCompare(b, 'es'),
  );

  const visibleTasks = allTasks.filter((t) => {
    if (boardCampus && t.campus !== boardCampus) return false;
    if (!isSupervisor && boardScope === 'mine' && t.owner !== teamAdvisor) return false;
    if (isSupervisor && boardOwner && (t.owner || 'Sin asignar') !== boardOwner) return false;
    return true;
  });

  return (
    <div>
      <PageHeader
        title="Tablero de Postventa"
        subtitle={
          isSupervisor
            ? 'Concentrador de tareas del equipo de Postventa'
            : `Bandeja de asesor · ${teamAdvisor}`
        }
        actions={
          <>
            {isSupervisor && (
              <Button variant="primary" onClick={onManageTeam}>
                <UserPlus className="h-4 w-4" /> Usuarios de Postventa
              </Button>
            )}
            <Button onClick={onSyncNow}>
              <RefreshCw className="h-4 w-4" /> Actualizar
            </Button>
          </>
        }
      />

      <Panel title="Tareas" subtitle={`${visibleTasks.length} en esta vista`}>
        <div className="grid max-w-[600px] grid-cols-1 gap-3 sm:grid-cols-2">
          {isSupervisor ? (
            <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
              <span>Responsable</span>
              <select
                value={boardOwner}
                onChange={(e) => onBoardOwnerChange(e.target.value)}
                className="rounded-[7px] border border-[#bdcbd8] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
              >
                <option value="">Todos</option>
                <option value="Sin asignar">Sin asignar</option>
                {roster.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
              <span>Vista</span>
              <select
                value={boardScope}
                onChange={(e) => onBoardScopeChange(e.target.value as 'mine' | 'all')}
                className="rounded-[7px] border border-[#bdcbd8] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
              >
                <option value="mine">Mis tareas</option>
                <option value="all">Todo el equipo</option>
              </select>
            </label>
          )}

          <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#13283d]">
            <span>Campus</span>
            <select
              value={boardCampus}
              onChange={(e) => onBoardCampusChange(e.target.value)}
              className="rounded-[7px] border border-[#bdcbd8] bg-white px-3 py-2 text-[13px] font-normal text-[#13283d]"
            >
              <option value="">Todos</option>
              {taskCampuses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Panel>

      <div className="grid grid-cols-1 items-start gap-3.5 md:grid-cols-3">
        {TEAM_STATES.map((state) => {
          const group = visibleTasks.filter((t) => t.state === state).reverse();
          const borderTone =
            state === 'Resuelta'
              ? 'border-l-[#13835c]'
              : state === 'En gestión'
                ? 'border-l-[#b56d12]'
                : 'border-l-[#1764ce]';
          return (
            <section
              key={state}
              className="rounded-[12px] border border-[#e2e9f0] bg-white p-4 shadow-[0_2px_10px_rgba(19,40,61,0.04)]"
            >
              <h2 className="mt-0 mb-3 text-[15px] font-bold text-[#13283d]">
                {state} · <span className="tabular-nums">{group.length}</span>
              </h2>
              {group.length > 0 ? (
                <div className="grid gap-2">
                  {group.map((t) => (
                    <button
                      key={t.opp}
                      type="button"
                      onClick={() => onOpenTask(t.opp)}
                      className={`grid w-full gap-1 rounded-[8px] border border-[#e2e9f0] border-l-[3px] ${borderTone} bg-white p-3 text-left transition-colors hover:bg-[#f7faff]`}
                    >
                      <small className="font-mono text-[11px] text-[#5f7286]">
                        {t.folio} · {t.campus}
                      </small>
                      <strong className="text-[13.5px] font-bold text-[#13283d]">
                        {t.name}
                      </strong>
                      <span className="text-[12px] text-[#5f7286]">
                        {t.student} · {t.owner || 'Sin asignar'}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="m-0 py-4 text-[13px] text-[#5f7286]">Sin tareas</p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
