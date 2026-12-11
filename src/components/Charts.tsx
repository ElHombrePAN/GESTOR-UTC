import React from 'react';
import { fmt, pct } from '../lib/domain.ts';

export const CHART_COLORS = [
  '#2563eb',
  '#0f9f89',
  '#e2a33d',
  '#df6672',
  '#64748b',
  '#8259ca',
  '#4da1ca',
  '#a3aab7',
];

export function ChartLegend({
  labels,
  colors = CHART_COLORS,
}: {
  labels: string[];
  colors?: string[];
}) {
  return (
    <div className="mb-3 flex flex-wrap gap-3.5 text-[11px] text-[#5f7286]">
      {labels.map((label, i) => (
        <span key={label} className="inline-flex items-center gap-1.5">
          <i
            className="inline-block h-2.5 w-2.5 rounded-[2px]"
            style={{ backgroundColor: colors[i] || CHART_COLORS[i % CHART_COLORS.length] }}
          />
          {label}
        </span>
      ))}
    </div>
  );
}

export interface BarRowData {
  label: string;
  values: number[];
  names?: string[];
  colors?: string[];
  onClick?: () => void;
}

export function BarChart({
  rows,
  max,
  unit = '',
  stack = false,
}: {
  rows: BarRowData[];
  max?: number;
  unit?: string;
  stack?: boolean;
}) {
  if (!rows.length) {
    return (
      <div className="py-8 text-center text-[13px] text-[#5f7286]">
        Sin datos para los filtros seleccionados.
      </div>
    );
  }

  const top =
    max ??
    Math.max(
      1,
      ...rows.map((r) =>
        stack ? r.values.reduce((a, b) => a + b, 0) : Math.max(0, ...r.values),
      ),
    );

  return (
    <div className="utc-scroll grid max-h-[370px] gap-2.5 overflow-auto pr-1">
      {rows.map((r) => {
        const content = (
          <>
            <span
              className="truncate font-semibold text-[#13283d]"
              title={r.label}
            >
              {r.label}
            </span>
            {stack ? (
              <div className="flex h-3 min-w-0 overflow-hidden rounded-[5px] bg-[#eaf0f5] gap-px">
                {r.values.map((v, i) => (
                  <div
                    key={i}
                    className="h-3 flex-none"
                    style={{ width: `${(v / top) * 100}%` }}
                  >
                    <div
                      className="h-full w-full"
                      style={{
                        backgroundColor: r.colors?.[i] || CHART_COLORS[i % CHART_COLORS.length],
                      }}
                      title={`${r.names?.[i] || r.label}: ${v}${unit}`}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex min-w-0 flex-col gap-1">
                {r.values.map((v, i) => (
                  <div
                    key={i}
                    className="h-2 overflow-hidden rounded-[5px] bg-[#eaf0f5]"
                  >
                    <div
                      className="h-full rounded-[4px]"
                      style={{
                        width: `${Math.min(100, (v / top) * 100)}%`,
                        backgroundColor: r.colors?.[i] || CHART_COLORS[i % CHART_COLORS.length],
                      }}
                      title={`${r.names?.[i] || r.label}: ${v}${unit}`}
                    />
                  </div>
                ))}
              </div>
            )}
            <span className="text-right font-bold whitespace-nowrap tabular-nums text-[#13283d]">
              {r.values
                .map((v) =>
                  unit === '%'
                    ? `${v.toFixed(1)}%`
                    : `${Number.isInteger(v) ? fmt(v) : v.toFixed(1)}${unit}`,
                )
                .join(' / ')}
            </span>
          </>
        );

        const rowCls =
          'grid w-full grid-cols-[minmax(88px,1fr)_minmax(60px,1.5fr)_minmax(48px,auto)] items-center gap-3 py-1 text-left text-[12px]';

        if (r.onClick) {
          return (
            <button
              key={r.label}
              type="button"
              onClick={r.onClick}
              className={`${rowCls} rounded-[6px] px-1 -mx-1 transition-colors hover:bg-[#f2f6fd]`}
            >
              {content}
            </button>
          );
        }

        return (
          <div key={r.label} className={rowCls}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

export interface DonutSlice {
  label: string;
  v: number;
  color: string;
  onClick?: () => void;
}

export function DonutChart({
  rows,
  centerLabel = 'Total',
}: {
  rows: DonutSlice[];
  centerLabel?: string;
}) {
  const total = rows.reduce((sum, r) => sum + r.v, 0);
  let offset = 0;
  const stops = rows
    .filter((r) => r.v > 0)
    .map((r) => {
      const start = offset;
      offset += (r.v / total) * 100;
      return `${r.color} ${start}% ${offset}%`;
    });

  return (
    <div className="flex flex-wrap items-center gap-5">
      <div
        role="img"
        aria-label={rows.map((r) => `${r.label}: ${r.v}`).join(', ')}
        className="grid h-[136px] w-[136px] shrink-0 place-items-center rounded-full"
        style={{
          background: total ? `conic-gradient(${stops.join(',')})` : '#e8eef4',
        }}
      >
        <div className="flex h-[102px] w-[102px] flex-col items-center justify-center rounded-full bg-white leading-tight">
          <b className="text-[26px] font-extrabold tracking-[-0.03em] tabular-nums text-[#13283d]">
            {fmt(total)}
          </b>
          <small className="text-[11px] text-[#5f7286]">{centerLabel}</small>
        </div>
      </div>
      <div className="grid min-w-[165px] flex-1 gap-0.5">
        {rows.map((r) => {
          const inner = (
            <>
              <i
                className="h-2.5 w-2.5 rounded-[3px]"
                style={{ backgroundColor: r.color }}
              />
              <span className="truncate text-[#13283d]">{r.label}</span>
              <b className="tabular-nums text-[#13283d]">{fmt(r.v)}</b>
              <small className="min-w-[38px] text-right text-[10.5px] tabular-nums text-[#5f7286]">
                {pct(r.v, total)}
              </small>
            </>
          );
          const cls =
            'grid w-full grid-cols-[10px_1fr_auto_auto] items-center gap-2 px-1.5 py-1.5 text-left text-[11.5px]';

          if (r.onClick) {
            return (
              <button
                key={r.label}
                type="button"
                onClick={r.onClick}
                className={`${cls} rounded-[6px] transition-colors hover:bg-[#f2f6fd]`}
              >
                {inner}
              </button>
            );
          }
          return (
            <div key={r.label} className={cls}>
              {inner}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface ColumnGroupData {
  label: string;
  values: number[];
  onClick?: () => void;
}

export function ColumnChart({
  rows,
  labels,
  max,
  unit = '',
  colors = CHART_COLORS,
}: {
  rows: ColumnGroupData[];
  labels: string[];
  max?: number;
  unit?: string;
  colors?: string[];
}) {
  if (!rows.length) {
    return (
      <div className="py-8 text-center text-[13px] text-[#5f7286]">
        Sin datos para los filtros seleccionados.
      </div>
    );
  }

  const top = max ?? Math.max(1, ...rows.flatMap((r) => r.values));

  return (
    <div>
      <ChartLegend labels={labels} colors={colors} />
      <div className="flex h-[230px] min-w-0 gap-2.5 pt-3">
        <div className="flex h-[calc(100%-28px)] shrink-0 flex-col justify-between text-right text-[10px] tabular-nums text-[#5f7286]">
          {[1, 0.75, 0.5, 0.25, 0].map((tick) => (
            <span key={tick}>
              {Math.round(top * tick)}
              {unit}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div className="pointer-events-none absolute inset-x-0 top-0 bottom-[28px] flex flex-col justify-between">
            {[0, 1, 2, 3, 4].map((i) => (
              <i key={i} className="block border-t border-[#e4eaf0]" />
            ))}
          </div>
          <div className="relative flex h-full items-stretch justify-around gap-1.5">
            {rows.map((r) => {
              const inner = (
                <>
                  <div className="flex h-[calc(100%-28px)] min-h-0 w-full items-end justify-center gap-1">
                    {r.values.map((v, i) => (
                      <div
                        key={i}
                        className="relative max-w-[44px] flex-1 rounded-t-[5px]"
                        style={{
                          height: `${Math.max(2, (v / top) * 100)}%`,
                          backgroundColor: colors[i] || CHART_COLORS[i % CHART_COLORS.length],
                        }}
                        title={`${r.label} · ${labels[i] || ''}: ${v}${unit}`}
                      >
                        <span className="absolute bottom-full left-1/2 mb-0.5 -translate-x-1/2 text-[9.5px] font-bold whitespace-nowrap tabular-nums text-[#34465a]">
                          {Number.isInteger(v) ? v : v.toFixed(1)}
                          {unit}
                        </span>
                      </div>
                    ))}
                  </div>
                  <small className="flex h-[28px] items-center text-center text-[10px] leading-tight text-[#5f7286]">
                    {r.label}
                  </small>
                </>
              );

              if (r.onClick) {
                return (
                  <button
                    key={r.label}
                    type="button"
                    onClick={r.onClick}
                    className="flex min-w-0 flex-1 flex-col items-center justify-end rounded px-0.5 hover:bg-[#f2f6fd]/70"
                  >
                    {inner}
                  </button>
                );
              }
              return (
                <div
                  key={r.label}
                  className="flex min-w-0 flex-1 flex-col items-center justify-end px-0.5"
                >
                  {inner}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
