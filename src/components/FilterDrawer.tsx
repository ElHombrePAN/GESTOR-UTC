import React, { useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { FILTER_LABELS, getFilterOptions } from '../lib/domain.ts';
import type { FilterKey, Filters, RoleId, ZoneName } from '../lib/types.ts';
import { Modal } from './Modal.tsx';
import { Button } from './ui.tsx';

export function FilterDrawer({
  role,
  filters,
  campuses,
  onChange,
  onClearAll,
  defaultOpen = false,
}: {
  role: RoleId;
  filters: Filters;
  campuses: Array<[string, ZoneName]>;
  onChange: (next: Filters) => void;
  onClearAll: () => void;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [activeKey, setActiveKey] = useState<FilterKey | null>(null);
  const [searchText, setSearchText] = useState('');
  const [draftSelection, setDraftSelection] = useState<string[]>([]);

  const keys: FilterKey[] =
    role === 'director'
      ? ['period', 'level', 'turn', 'status', 'program']
      : role === 'operations'
        ? ['zone', 'campus', 'period', 'level', 'turn', 'status', 'program']
        : ['zone', 'campus', 'period', 'level', 'turn', 'status', 'program', 'advisor'];

  const activeEntries = keys.filter((k) => filters[k].length > 0);
  const title = role === 'director' ? 'Filtros académicos' : 'Filtros de operación';
  const context = role === 'director' ? 'Campus ECATEPEC · ' : '';
  const statusText = activeEntries.length
    ? `${activeEntries.length} ${activeEntries.length === 1 ? 'filtro activo' : 'filtros activos'}`
    : 'Sin filtros activos';

  const openPicker = (k: FilterKey) => {
    setActiveKey(k);
    setSearchText('');
    setDraftSelection([...filters[k]]);
  };

  const applyPicker = () => {
    if (!activeKey) return;
    const next: Filters = { ...filters, [activeKey]: draftSelection };
    if (activeKey === 'zone') {
      const validCampuses = getFilterOptions('campus', next, campuses);
      next.campus = next.campus.filter((c) => validCampuses.includes(c));
    }
    onChange(next);
    setActiveKey(null);
  };

  const clearSingle = (k: FilterKey) => {
    const next: Filters = { ...filters, [k]: [] };
    if (k === 'zone') next.campus = [];
    onChange(next);
  };

  const pickerOptions = activeKey
    ? getFilterOptions(activeKey, filters, campuses)
    : [];
  const visibleOptions = pickerOptions.filter((opt) =>
    opt.toLowerCase().includes(searchText.trim().toLowerCase()),
  );

  return (
    <div className="mb-4">
      <div
        className={`overflow-hidden rounded-[12px] border shadow-[0_2px_10px_rgba(19,40,61,0.04)] transition-colors ${
          activeEntries.length > 0
            ? 'border-[#b5d0f2] bg-[#f8fbff]'
            : 'border-[#e2e9f0] bg-white'
        }`}
      >
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors hover:bg-[#f2f7fe]"
        >
          <span>
            <strong className="block text-[13.5px] font-bold text-[#13283d]">
              {title}
            </strong>
            <small
              className={`block text-[12px] ${
                activeEntries.length > 0 ? 'font-semibold text-[#1055b7]' : 'text-[#5f7286]'
              }`}
            >
              {context}
              {statusText}
            </small>
          </span>
          <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#1764ce]">
            {open ? (
              <>
                Ocultar filtros <ChevronUp className="h-4 w-4" />
              </>
            ) : (
              <>
                Mostrar filtros <ChevronDown className="h-4 w-4" />
              </>
            )}
          </span>
        </button>

        {activeEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[#dbe7f6] bg-[#eef5fe]/60 px-4 py-2">
            <span className="mr-1 text-[11.5px] font-semibold text-[#355575]">
              Mostrando solo:
            </span>
            {activeEntries.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => clearSingle(k)}
                aria-label={`Quitar filtro ${FILTER_LABELS[k]}`}
                className="inline-flex max-w-full items-center gap-1.5 rounded-[6px] border border-[#9ec2ef] bg-white px-2 py-0.5 text-[12px] font-semibold text-[#1055b7] hover:bg-[#e5f0ff]"
              >
                <span className="truncate">
                  {FILTER_LABELS[k]}: {filters[k].join(', ')}
                </span>
                <X className="h-3 w-3 shrink-0" />
              </button>
            ))}
            <button
              type="button"
              onClick={onClearAll}
              className="ml-auto text-[12px] font-semibold text-[#1764ce] hover:underline"
            >
              Quitar todos
            </button>
          </div>
        )}

        {open && (
          <div className="grid grid-cols-2 gap-2.5 border-t border-[#e2e9f0] bg-white p-4 sm:grid-cols-3 lg:grid-cols-6">
            {role === 'director' && (
              <div className="flex min-w-0 flex-col gap-1">
                <label className="text-[10px] font-bold tracking-[0.04em] uppercase text-[#5f7286]">
                  Campus asignado
                </label>
                <input
                  value="ECATEPEC"
                  disabled
                  className="w-full rounded-[7px] border border-[#d8e1e9] bg-[#f4f7fa] px-2.5 py-2 text-[13px] text-[#5f7286]"
                />
              </div>
            )}
            {keys.map((k) => {
              const chosen = filters[k];
              const labelText = chosen.length
                ? chosen.length === 1
                  ? chosen[0]
                  : `${chosen.length} seleccionados`
                : 'Todos';
              return (
                <div key={k} className="flex min-w-0 flex-col gap-1">
                  <label className="text-[10px] font-bold tracking-[0.04em] uppercase text-[#5f7286]">
                    {FILTER_LABELS[k]}
                  </label>
                  <button
                    type="button"
                    onClick={() => openPicker(k)}
                    className={`flex w-full min-w-0 items-center justify-between gap-1.5 rounded-[7px] border px-2.5 py-2 text-left text-[13px] transition-colors ${
                      chosen.length
                        ? 'border-[#8db9f0] bg-[#f3f8ff] font-semibold text-[#1055b7]'
                        : 'border-[#d8e1e9] bg-white text-[#13283d] hover:border-[#1764ce]'
                    }`}
                  >
                    <span className="truncate">{labelText}</span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#5f7286]" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={activeKey !== null}
        title={activeKey ? `Filtrar · ${FILTER_LABELS[activeKey]}` : ''}
        onClose={() => setActiveKey(null)}
        maxWidth="max-w-[560px]"
        footer={
          <>
            <Button onClick={() => setActiveKey(null)}>Cancelar</Button>
            <Button variant="primary" onClick={applyPicker}>
              Aplicar filtros
            </Button>
          </>
        }
      >
        <p className="mt-0 mb-3 text-[13px] text-[#5f7286]">
          Selecciona una o varias opciones. Sin selección = todos.
        </p>
        <input
          type="text"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Buscar opción…"
          className="mb-3 w-full rounded-[7px] border border-[#d8e1e9] px-3 py-2 text-[13px] text-[#13283d]"
        />
        <div className="mb-3 flex gap-2">
          <Button
            size="sm"
            onClick={() =>
              setDraftSelection((prev) =>
                Array.from(new Set([...prev, ...visibleOptions])),
              )
            }
          >
            Marcar todos
          </Button>
          <Button
            size="sm"
            onClick={() =>
              setDraftSelection((prev) =>
                prev.filter((item) => !visibleOptions.includes(item)),
              )
            }
          >
            Desmarcar todos
          </Button>
        </div>
        <div className="utc-scroll grid max-h-[45vh] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
          {visibleOptions.map((opt) => {
            const checked = draftSelection.includes(opt);
            return (
              <label
                key={opt}
                className={`flex cursor-pointer items-center gap-2 rounded-[8px] border px-3 py-2.5 text-[13px] transition-colors ${
                  checked
                    ? 'border-[#8db9f0] bg-[#f3f8ff] font-semibold text-[#1055b7]'
                    : 'border-[#e2e9f0] bg-white text-[#13283d] hover:bg-[#f8fbff]'
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setDraftSelection((prev) => [...prev, opt]);
                    } else {
                      setDraftSelection((prev) => prev.filter((x) => x !== opt));
                    }
                  }}
                  className="h-4 w-4 accent-[#1764ce]"
                />
                <span className="truncate">{opt}</span>
              </label>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}
