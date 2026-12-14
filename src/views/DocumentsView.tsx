import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCheck2,
  Search,
  Send,
  X,
} from 'lucide-react';
import { FilterDrawer } from '../components/FilterDrawer.tsx';
import { Button, PageHeader, Panel, StatusBadge } from '../components/ui.tsx';
import {
  computeDocumentSummary,
  fmt,
  formatTermsAcceptedLabel,
  isTaskActiveNotice,
  pct,
} from '../lib/domain.ts';
import { DIRECTOR_CAMPUS } from '../lib/seed.ts';
import type {
  DocumentStatus,
  Filters,
  RoleId,
  StudentRecord,
  TeamTask,
  ZoneName,
} from '../lib/types.ts';

export type DocFilter = 'Todos' | DocumentStatus;
export type TermsFilter = 'Todos' | 'Aceptado' | 'Pendiente' | 'Al100' | 'Atencion';

export function DocumentsView({
  role,
  rows,
  filters,
  campuses,
  teamTasks,
  initialFilter,
  onFiltersChange,
  onClearFilters,
  onOpenStudent,
  onOpenPvCase,
  onExportCsv,
}: {
  role: RoleId;
  rows: StudentRecord[];
  filters: Filters;
  campuses: Array<[string, ZoneName]>;
  teamTasks: Record<string, TeamTask>;
  initialFilter?: { doc?: DocFilter; terms?: TermsFilter; nonce: number } | null;
  onFiltersChange: (f: Filters) => void;
  onClearFilters: () => void;
  onOpenStudent: (studentId: string) => void;
  onOpenPvCase?: (opp: string) => void;
  onExportCsv: (filteredRows: StudentRecord[]) => void;
}) {
  const [docFilter, setDocFilter] = useState<DocFilter>(initialFilter?.doc || 'Todos');
  const [termsFilter, setTermsFilter] = useState<TermsFilter>(initialFilter?.terms || 'Todos');
  const [query, setQuery] = useState('');
  const [pageIdx, setPageIdx] = useState(0);
  const [groupSort, setGroupSort] = useState<'pending' | 'ready' | 'name'>('pending');

  useEffect(() => {
    if (!initialFilter) return;
    setDocFilter(initialFilter.doc || 'Todos');
    setTermsFilter(initialFilter.terms || 'Todos');
    setQuery('');
    setPageIdx(0);
  }, [initialFilter?.nonce]);

  const summary = useMemo(() => computeDocumentSummary(rows), [rows]);

  const docShare = {
    completos: summary.total ? (summary.completos * 100) / summary.total : 0,
    incompletos: summary.total ? (summary.incompletos * 100) / summary.total : 0,
    faltantes: summary.total ? (summary.faltantes * 100) / summary.total : 0,
  };
  const termsPct = summary.total ? (summary.termsAccepted * 100) / summary.total : 0;

  // Group breakdown: by turno for Director (single campus), by campus for Operations / Supervisor / Admin
  const breakdownRows = useMemo(() => {
    const map = new Map<string, StudentRecord[]>();
    for (const r of rows) {
      const key = role === 'director' ? r.turn : r.campus;
      const list = map.get(key) || [];
      list.push(r);
      map.set(key, list);
    }
    const items = Array.from(map.entries()).map(([label, list]) => {
      const s = computeDocumentSummary(list);
      return {
        label,
        ...s,
        readyRate: s.total ? (s.readyCount * 100) / s.total : 0,
      };
    });
    items.sort((a, b) => {
      if (groupSort === 'name') return a.label.localeCompare(b.label, 'es');
      if (groupSort === 'ready') return b.readyRate - a.readyRate || b.total - a.total;
      return b.pendingActionCount - a.pendingActionCount || b.faltantes - a.faltantes;
    });
    return items;
  }, [rows, role, groupSort]);

  const qNorm = query.trim().toLowerCase();

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (docFilter !== 'Todos' && r.docStatus !== docFilter) return false;
      if (termsFilter === 'Aceptado' && !r.termsAccepted) return false;
      if (termsFilter === 'Pendiente' && r.termsAccepted) return false;
      if (termsFilter === 'Al100' && !(r.docStatus === 'Completos' && r.termsAccepted)) {
        return false;
      }
      if (termsFilter === 'Atencion' && r.docStatus === 'Completos' && r.termsAccepted) {
        return false;
      }
      if (qNorm) {
        const hay = `${r.id} ${r.name} ${r.program} ${r.turn} ${r.campus}`.toLowerCase();
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    });
  }, [rows, docFilter, termsFilter, qNorm]);

  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(pageIdx, totalPages - 1);
  const pageSlice = filteredRows.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const hasLocalFilter = docFilter !== 'Todos' || termsFilter !== 'Todos' || Boolean(qNorm);

  const resetLocalFilters = () => {
    setDocFilter('Todos');
    setTermsFilter('Todos');
    setQuery('');
    setPageIdx(0);
  };

  const toggleDocFilter = (next: DocumentStatus) => {
    setDocFilter((prev) => (prev === next ? 'Todos' : next));
    setPageIdx(0);
  };

  const toggleTermsFilter = (next: TermsFilter) => {
    setTermsFilter((prev) => (prev === next ? 'Todos' : next));
    setPageIdx(0);
  };

  const handleGroupClick = (label: string) => {
    if (role === 'director') {
      const active = filters.turn.length === 1 && filters.turn[0] === label;
      onFiltersChange({ ...filters, turn: active ? [] : [label] });
    } else {
      const active = filters.campus.length === 1 && filters.campus[0] === label;
      onFiltersChange({ ...filters, campus: active ? [] : [label] });
    }
    setPageIdx(0);
  };

  const docCards: Array<{
    key: DocumentStatus;
    label: string;
    count: number;
    valueCls: string;
    activeCls: string;
    idleCls: string;
    dotCls: string;
  }> = [
    {
      key: 'Completos',
      label: 'Completos',
      count: summary.completos,
      valueCls: 'text-[#13705c]',
      activeCls: 'border-[#13705c] bg-[#eff8f4] ring-1 ring-inset ring-[#13705c]/20',
      idleCls: 'border-[#e4ebf3] bg-[#fafcfd] hover:border-[#8cc7b4]',
      dotCls: 'bg-[#13705c]',
    },
    {
      key: 'Incompletos',
      label: 'Incompletos',
      count: summary.incompletos,
      valueCls: 'text-[#b56d12]',
      activeCls: 'border-[#c47a16] bg-[#fff8eb] ring-1 ring-inset ring-[#c47a16]/20',
      idleCls: 'border-[#e4ebf3] bg-[#fafcfd] hover:border-[#e3b56c]',
      dotCls: 'bg-[#d97706]',
    },
    {
      key: 'Faltantes',
      label: 'Faltantes',
      count: summary.faltantes,
      valueCls: 'text-[#bf3f4a]',
      activeCls: 'border-[#bf3f4a] bg-[#fef2f3] ring-1 ring-inset ring-[#bf3f4a]/20',
      idleCls: 'border-[#e4ebf3] bg-[#fafcfd] hover:border-[#e29ca3]',
      dotCls: 'bg-[#bf3f4a]',
    },
  ];

  return (
    <div>
      <PageHeader
        title="Documentos y TyC"
        subtitle={
          role === 'director'
            ? `Estatus de expediente documental y Términos y condiciones · ${DIRECTOR_CAMPUS} · Base NI`
            : 'Cumplimiento documental y aceptación de Términos y condiciones por campus · Base NI'
        }
        actions={
          <Button onClick={() => onExportCsv(filteredRows)}>
            <Download className="h-4 w-4" /> Exportar CSV
          </Button>
        }
      />

      <FilterDrawer
        role={role}
        filters={filters}
        campuses={campuses}
        onChange={(f) => {
          onFiltersChange(f);
          setPageIdx(0);
        }}
        onClearAll={() => {
          onClearFilters();
          setPageIdx(0);
        }}
      />

      {/* 1. Balanced 2-Column Executive Summary: Estatus de documentos + Términos y condiciones */}
      <div className="mb-4 grid grid-cols-1 items-stretch gap-3.5 xl:grid-cols-[1.25fr_1fr]">
        {/* Left Card: Document Status */}
        <section
          aria-label="Estatus de documentos"
          className="flex flex-col justify-between rounded-[12px] border border-[#e2e9f0] bg-white p-4 shadow-[0_2px_10px_rgba(19,40,61,0.04)]"
        >
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="m-0 text-[14.5px] font-bold text-[#13283d]">
                Estatus de documentos
              </h2>
              <p className="mt-0.5 mb-0 text-[12px] text-[#5f7286]">
                Pulsa un estatus para filtrar la lista inferior.
              </p>
            </div>
            <span className="text-[11.5px] font-semibold tabular-nums text-[#5f7286]">
              {fmt(summary.total)} NI
            </span>
          </div>

          {/* Stacked proportional composition bar */}
          <div className="mb-3.5">
            <div
              className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#edf2f7]"
              role="img"
              aria-label={`Completos ${pct(summary.completos, summary.total)}, Incompletos ${pct(summary.incompletos, summary.total)}, Faltantes ${pct(summary.faltantes, summary.total)}`}
            >
              {docShare.completos > 0 && (
                <div
                  className="h-full bg-[#13705c] transition-all"
                  style={{ width: `${docShare.completos}%` }}
                />
              )}
              {docShare.incompletos > 0 && (
                <div
                  className="h-full bg-[#d97706] transition-all"
                  style={{ width: `${docShare.incompletos}%` }}
                />
              )}
              {docShare.faltantes > 0 && (
                <div
                  className="h-full bg-[#bf3f4a] transition-all"
                  style={{ width: `${docShare.faltantes}%` }}
                />
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] tabular-nums text-[#5f7286]">
              <span>
                Completos <b className="text-[#13705c]">{pct(summary.completos, summary.total)}</b>
              </span>
              <span>
                Incompletos{' '}
                <b className="text-[#b56d12]">{pct(summary.incompletos, summary.total)}</b> ·
                Faltantes <b className="text-[#bf3f4a]">{pct(summary.faltantes, summary.total)}</b>
              </span>
            </div>
          </div>

          {/* 3 equal interactive KPI cards */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {docCards.map((card) => {
              const active = docFilter === card.key;
              return (
                <button
                  key={card.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleDocFilter(card.key)}
                  className={`flex flex-col justify-between rounded-[9px] border px-3.5 py-3 text-left transition-colors ${
                    active ? card.activeCls : card.idleCls
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[#33495f]">
                    <span className={`inline-block h-2 w-2 rounded-full ${card.dotCls}`} />
                    {card.label}
                  </span>
                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <strong
                      className={`text-[24px] font-extrabold leading-none tracking-[-0.03em] tabular-nums ${card.valueCls}`}
                    >
                      {fmt(card.count)}
                    </strong>
                    <span className="text-[11.5px] font-semibold tabular-nums text-[#5f7286]">
                      {pct(card.count, summary.total)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right Card: Terms & Conditions + Full Readiness */}
        <section
          aria-label="Términos y condiciones"
          className="flex flex-col justify-between rounded-[12px] border border-[#e2e9f0] bg-white p-4 shadow-[0_2px_10px_rgba(19,40,61,0.04)]"
        >
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="m-0 text-[14.5px] font-bold text-[#13283d]">
                Términos y condiciones
              </h2>
              <p className="mt-0.5 mb-0 text-[12px] text-[#5f7286]">
                Aceptación digital registrada en el corte.
              </p>
            </div>
            <strong className="text-[20px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[#1764ce]">
              {pct(summary.termsAccepted, summary.total)}
            </strong>
          </div>

          {/* Progress bar */}
          <div className="mb-3.5">
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#dce7f5]">
              <div
                className="h-full rounded-full bg-[#1764ce] transition-all"
                style={{ width: `${Math.min(100, termsPct)}%` }}
              />
            </div>
          </div>

          {/* Aceptados vs Pendientes */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              aria-pressed={termsFilter === 'Aceptado'}
              onClick={() => toggleTermsFilter('Aceptado')}
              className={`flex flex-col justify-between rounded-[9px] border px-3.5 py-2.5 text-left transition-colors ${
                termsFilter === 'Aceptado'
                  ? 'border-[#1764ce] bg-[#eff5fd] ring-1 ring-inset ring-[#1764ce]/20'
                  : 'border-[#e4ebf3] bg-[#f8fbff] hover:border-[#9ebde5]'
              }`}
            >
              <span className="text-[12px] font-semibold text-[#33495f]">Aceptados</span>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <strong className="text-[22px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[#1764ce]">
                  {fmt(summary.termsAccepted)}
                </strong>
                <span className="text-[11.5px] font-semibold tabular-nums text-[#5f7286]">
                  {pct(summary.termsAccepted, summary.total)}
                </span>
              </div>
            </button>

            <button
              type="button"
              aria-pressed={termsFilter === 'Pendiente'}
              onClick={() => toggleTermsFilter('Pendiente')}
              className={`flex flex-col justify-between rounded-[9px] border px-3.5 py-2.5 text-left transition-colors ${
                termsFilter === 'Pendiente'
                  ? 'border-[#c47a16] bg-[#fff8eb] ring-1 ring-inset ring-[#c47a16]/20'
                  : 'border-[#e4ebf3] bg-[#fafcfd] hover:border-[#e3b56c]'
              }`}
            >
              <span className="text-[12px] font-semibold text-[#33495f]">Pendientes</span>
              <div className="mt-1.5 flex items-baseline justify-between gap-2">
                <strong className="text-[22px] font-extrabold leading-none tracking-[-0.03em] tabular-nums text-[#b56d12]">
                  {fmt(summary.termsPending)}
                </strong>
                <span className="text-[11.5px] font-semibold tabular-nums text-[#5f7286]">
                  {pct(summary.termsPending, summary.total)}
                </span>
              </div>
            </button>
          </div>

          {/* Combined Readiness Footer */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#edf1f5] pt-2.5 text-[12px]">
            <button
              type="button"
              aria-pressed={termsFilter === 'Al100'}
              onClick={() => toggleTermsFilter('Al100')}
              className={`inline-flex items-center gap-1.5 rounded-[6px] px-2 py-1 font-semibold transition-colors ${
                termsFilter === 'Al100'
                  ? 'bg-[#e6f5ef] text-[#12664a]'
                  : 'text-[#33495f] hover:bg-[#f2f6fa]'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-[#13705c]" />
              <span>Expediente al 100%:</span>
              <strong className="tabular-nums text-[#13705c]">
                {fmt(summary.readyCount)} ({pct(summary.readyCount, summary.total)})
              </strong>
            </button>

            <button
              type="button"
              aria-pressed={termsFilter === 'Atencion'}
              onClick={() => toggleTermsFilter('Atencion')}
              className={`inline-flex items-center gap-1 rounded-[6px] px-2 py-1 font-semibold transition-colors ${
                termsFilter === 'Atencion'
                  ? 'bg-[#fff4dd] text-[#92600d]'
                  : 'text-[#5f7286] hover:bg-[#f2f6fa] hover:text-[#13283d]'
              }`}
            >
              <span>Por completar:</span>
              <strong className="tabular-nums text-[#b56d12]">
                {fmt(summary.pendingActionCount)}
              </strong>
            </button>
          </div>
        </section>
      </div>

      {/* 2. Breakdown Table: by Turno (Director) or by Campus (Operations / Supervisor / Admin) */}
      <Panel
        title={role === 'director' ? 'Cumplimiento por turno' : 'Cumplimiento por campus'}
        subtitle={
          role === 'director'
            ? 'Pulsa un turno para filtrar la tabla de alumnos.'
            : 'Pulsa un campus para acotar los indicadores y la lista de alumnos.'
        }
        action={
          <div
            role="group"
            aria-label="Ordenar resumen"
            className="inline-flex items-center rounded-[7px] border border-[#dce5ef] bg-[#edf2f7] p-0.5 text-[11.5px]"
          >
            {(
              [
                ['pending', 'Más pendientes'],
                ['ready', 'Mayor avance'],
                ['name', 'A–Z'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                aria-pressed={groupSort === k}
                onClick={() => setGroupSort(k)}
                className={`rounded-[5px] px-2.5 py-1 font-semibold whitespace-nowrap transition-colors ${
                  groupSort === k
                    ? 'bg-white text-[#1764ce] shadow-xs'
                    : 'text-[#52657b] hover:text-[#13283d]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        }
      >
        <div className="utc-scroll overflow-x-auto">
          <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
            <thead>
              <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                <th className="border-b border-[#edf1f5] px-3 py-2 text-left">
                  {role === 'director' ? 'Turno' : 'Campus'}
                </th>
                <th className="border-b border-[#edf1f5] px-3 py-2 text-right">Base NI</th>
                <th className="border-b border-[#edf1f5] px-3 py-2 text-right">Completos</th>
                <th className="border-b border-[#edf1f5] px-3 py-2 text-right">Incompletos</th>
                <th className="border-b border-[#edf1f5] px-3 py-2 text-right">Faltantes</th>
                <th className="border-b border-[#edf1f5] px-3 py-2 text-right">TyC aceptados</th>
                <th className="border-b border-[#edf1f5] px-3 py-2 text-right">Al 100%</th>
              </tr>
            </thead>
            <tbody>
              {breakdownRows.map((item) => {
                const isSelected =
                  role === 'director'
                    ? filters.turn.length === 1 && filters.turn[0] === item.label
                    : filters.campus.length === 1 && filters.campus[0] === item.label;
                return (
                  <tr
                    key={item.label}
                    className={`transition-colors ${
                      isSelected ? 'bg-[#eff5fd]' : 'hover:bg-[#f7faff]'
                    }`}
                  >
                    <td className="border-b border-[#edf1f5] px-3 py-2">
                      <button
                        type="button"
                        onClick={() => handleGroupClick(item.label)}
                        className="font-semibold text-[#1764ce] hover:underline"
                      >
                        {item.label}
                      </button>
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2 text-right font-semibold tabular-nums text-[#13283d]">
                      {fmt(item.total)}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums text-[#13705c]">
                      {fmt(item.completos)}{' '}
                      <span className="text-[11px] text-[#5f7286]">
                        ({pct(item.completos, item.total)})
                      </span>
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums text-[#b56d12]">
                      {fmt(item.incompletos)}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums font-semibold text-[#bf3f4a]">
                      {fmt(item.faltantes)}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums text-[#1764ce]">
                      {fmt(item.termsAccepted)}{' '}
                      <span className="text-[11px] text-[#5f7286]">
                        ({pct(item.termsAccepted, item.total)})
                      </span>
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2 text-right tabular-nums font-bold text-[#13283d]">
                      {pct(item.readyCount, item.total)}
                    </td>
                  </tr>
                );
              })}
              {!breakdownRows.length && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-[#5f7286]">
                    Sin alumnos para la selección actual.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* 3. Actionable Student Table */}
      <Panel
        title="Detalle de expediente por alumno"
        subtitle={
          hasLocalFilter || filteredRows.length !== rows.length
            ? `Mostrando ${fmt(filteredRows.length)} de ${fmt(rows.length)} alumnos NI`
            : `${fmt(filteredRows.length)} ${filteredRows.length === 1 ? 'alumno' : 'alumnos'} en la vista actual`
        }
        action={
          termsFilter === 'Atencion' && docFilter === 'Todos' && summary.faltantes > 0 ? (
            <Button
              size="sm"
              variant="no"
              onClick={() => {
                setDocFilter('Faltantes');
                setTermsFilter('Todos');
                setPageIdx(0);
              }}
            >
              Ver solo faltantes ({fmt(summary.faltantes)})
            </Button>
          ) : undefined
        }
      >
        {/* Compact single-row SaaS filter toolbar */}
        <div className="mb-3.5 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-[340px]">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#7a8fa6]" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPageIdx(0);
              }}
              placeholder="Buscar por matrícula, nombre o programa…"
              aria-label="Buscar alumno en Documentos y TyC"
              className="w-full rounded-[8px] border border-[#d8e1e9] bg-white py-1.5 pr-8 pl-9 text-[13px] text-[#13283d] placeholder:text-[#7c90a6] focus:border-[#1764ce] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setPageIdx(0);
                }}
                aria-label="Limpiar búsqueda"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-[#5f7286] hover:bg-[#edf2f7]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Segmented control for document status */}
            <div
              role="group"
              aria-label="Filtrar por estatus de documentos"
              className="inline-flex items-center rounded-[8px] border border-[#dce5ef] bg-[#edf2f7] p-0.5"
            >
              {(
                [
                  { id: 'Todos' as const, label: 'Todos', count: summary.total },
                  { id: 'Completos' as const, label: 'Completos', count: summary.completos },
                  { id: 'Incompletos' as const, label: 'Incompletos', count: summary.incompletos },
                  { id: 'Faltantes' as const, label: 'Faltantes', count: summary.faltantes },
                ]
              ).map((opt) => {
                const active = docFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setDocFilter(opt.id);
                      setPageIdx(0);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[12px] font-semibold whitespace-nowrap transition-all ${
                      active
                        ? 'bg-white text-[#1764ce] shadow-[0_1px_3px_rgba(28,52,82,0.12)]'
                        : 'text-[#52657b] hover:text-[#13283d]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`text-[11px] tabular-nums ${
                        active ? 'text-[#1764ce]/80' : 'text-[#7c90a6]'
                      }`}
                    >
                      {fmt(opt.count)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Dropdown for TyC & combined readiness */}
            <select
              aria-label="Filtrar por Términos y condiciones"
              value={termsFilter}
              onChange={(e) => {
                setTermsFilter(e.target.value as TermsFilter);
                setPageIdx(0);
              }}
              className={`rounded-[8px] border px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
                termsFilter !== 'Todos'
                  ? 'border-[#1764ce] bg-[#eff5fd] text-[#1055b7]'
                  : 'border-[#d8e1e9] bg-white text-[#33495f] hover:border-[#b7c7d9]'
              }`}
            >
              <option value="Todos">TyC y expediente: Todos</option>
              <option value="Aceptado">TyC: Aceptado ({fmt(summary.termsAccepted)})</option>
              <option value="Pendiente">TyC: Pendiente ({fmt(summary.termsPending)})</option>
              <option value="Al100">Expediente al 100% ({fmt(summary.readyCount)})</option>
              <option value="Atencion">Por completar ({fmt(summary.pendingActionCount)})</option>
            </select>

            {hasLocalFilter && (
              <button
                type="button"
                onClick={resetLocalFilters}
                className="inline-flex items-center gap-1 rounded-[7px] px-2 py-1.5 text-[12px] font-semibold text-[#5f7286] hover:bg-[#edf2f7] hover:text-[#13283d]"
              >
                <X className="h-3.5 w-3.5" /> Limpiar
              </button>
            )}
          </div>
        </div>

        {/* Desktop Table */}
        <div className="utc-scroll hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-[12.5px] whitespace-nowrap">
            <thead>
              <tr className="bg-[#f4f7fa] text-[10.5px] font-bold tracking-[0.04em] uppercase text-[#52657b]">
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                  Matrícula / Alumno
                </th>
                {role !== 'director' && (
                  <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Campus</th>
                )}
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                  Programa / Turno
                </th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Inscripción</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">Documentos</th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-left">
                  Términos y condiciones
                </th>
                <th className="border-b border-[#edf1f5] px-3 py-2.5 text-right">Acción</th>
              </tr>
            </thead>
            <tbody>
              {pageSlice.map((r) => {
                const task = teamTasks[r.opp];
                const activeTask = isTaskActiveNotice(task) ? task : undefined;
                const needsAttention = r.docStatus !== 'Completos' || !r.termsAccepted;
                return (
                  <tr key={r.opp} className="hover:bg-[#f7faff]">
                    <td className="border-b border-[#edf1f5] px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenStudent(r.opp)}
                        className="font-mono text-[12px] font-semibold text-[#1764ce] hover:underline"
                      >
                        {r.id}
                      </button>
                      <div className="text-[12px] text-[#13283d]">{r.name}</div>
                    </td>
                    {role !== 'director' && (
                      <td className="border-b border-[#edf1f5] px-3 py-2.5 text-[#33495f]">
                        {r.campus}
                      </td>
                    )}
                    <td className="border-b border-[#edf1f5] px-3 py-2.5">
                      <div className="font-medium text-[#13283d]">{r.program}</div>
                      <div className="text-[11.5px] text-[#5f7286]">{r.turn}</div>
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-[#455a70]">
                      {r.status}
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5">
                      <StatusBadge value={r.docStatus} />
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5">
                      <StatusBadge value={formatTermsAcceptedLabel(r.termsAccepted)} />
                    </td>
                    <td className="border-b border-[#edf1f5] px-3 py-2.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {role === 'director' && onOpenPvCase && needsAttention && (
                          <Button size="sm" onClick={() => onOpenPvCase(r.opp)}>
                            <Send className="h-3 w-3" />
                            {activeTask ? activeTask.folio : 'Avisar'}
                          </Button>
                        )}
                        <Button size="sm" onClick={() => onOpenStudent(r.opp)}>
                          Ver ficha
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!pageSlice.length && (
                <tr>
                  <td
                    colSpan={role !== 'director' ? 7 : 6}
                    className="py-10 text-center text-[#5f7286]"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <FileCheck2 className="h-5 w-5 text-[#9cb0c5]" />
                      <span>Sin alumnos que coincidan con estos filtros.</span>
                      {hasLocalFilter && (
                        <Button size="sm" onClick={resetLocalFilters}>
                          Limpiar filtros
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="grid gap-2.5 md:hidden">
          {pageSlice.map((r) => {
            const task = teamTasks[r.opp];
            const activeTask = isTaskActiveNotice(task) ? task : undefined;
            const needsAttention = r.docStatus !== 'Completos' || !r.termsAccepted;
            return (
              <article
                key={r.opp}
                className="rounded-[10px] border border-[#e2e9f0] bg-white p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <button
                      type="button"
                      onClick={() => onOpenStudent(r.opp)}
                      className="font-mono text-[13px] font-bold text-[#1764ce] hover:underline"
                    >
                      {r.id}
                    </button>
                    <div className="text-[13.5px] font-semibold text-[#13283d]">{r.name}</div>
                    <div className="text-[12px] text-[#5f7286]">
                      {role !== 'director' ? `${r.campus} · ` : ''}
                      {r.program} · {r.turn}
                    </div>
                  </div>
                  <StatusBadge value={r.docStatus} />
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#edf1f5] pt-2.5 text-[12px] text-[#5f7286]">
                  <span className="inline-flex items-center gap-1.5">
                    <span>TyC:</span>
                    <StatusBadge value={formatTermsAcceptedLabel(r.termsAccepted)} />
                  </span>
                  <div className="flex items-center gap-1.5">
                    {role === 'director' && onOpenPvCase && needsAttention && (
                      <Button size="sm" onClick={() => onOpenPvCase(r.opp)}>
                        {activeTask ? activeTask.folio : 'Avisar'}
                      </Button>
                    )}
                    <Button size="sm" onClick={() => onOpenStudent(r.opp)}>
                      Ver ficha
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
          {!pageSlice.length && (
            <div className="py-8 text-center text-[13px] text-[#5f7286]">
              Sin alumnos que coincidan con estos filtros.
            </div>
          )}
        </div>

        {/* Pagination */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#5f7286]">
          <span className="tabular-nums">
            {fmt(filteredRows.length)} alumnos · Página {safePage + 1} de {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={safePage === 0}
              onClick={() => setPageIdx(Math.max(0, safePage - 1))}
            >
              Anterior
            </Button>
            <Button
              size="sm"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPageIdx(Math.min(totalPages - 1, safePage + 1))}
            >
              Siguiente
            </Button>
          </div>
        </div>
      </Panel>
    </div>
  );
}
