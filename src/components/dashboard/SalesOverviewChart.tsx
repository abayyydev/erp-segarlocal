'use client';

import { useState } from 'react';
import { formatRupiah } from '@/lib/format';

export interface SalesPoint {
  label: string;
  date_key: string;
  total_sales: number;
  total_transactions: number;
}

interface SalesOverviewChartProps {
  data: SalesPoint[];
  chartType: 'bar' | 'line';
  periodLabel: string;
}

function formatCompactRp(value: number): string {
  if (value >= 1_000_000_000) {
    return `Rp ${(value / 1_000_000_000).toFixed(1).replace('.0', '')} M`;
  }
  if (value >= 1_000_000) {
    return `Rp ${(value / 1_000_000).toFixed(1).replace('.0', '')} jt`;
  }
  if (value >= 1_000) {
    return `Rp ${(value / 1_000).toFixed(0)} rb`;
  }
  return `Rp ${value}`;
}

export default function SalesOverviewChart({
  data,
  chartType,
  periodLabel,
}: SalesOverviewChartProps) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const maxRaw = Math.max(0, ...data.map((d) => d.total_sales));
  const yMax = maxRaw > 0 ? Math.ceil(maxRaw * 1.15) : 100000;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(yMax * r));

  const width = 760;
  const height = 270;
  const padLeft = 68;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 36;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const count = Math.max(1, data.length);
  const stepX = chartW / count;

  const points = data.map((d, idx) => {
    const x = padLeft + idx * stepX + stepX / 2;
    const ratio = yMax > 0 ? d.total_sales / yMax : 0;
    const y = padTop + chartH - ratio * chartH;
    return { ...d, x, y, idx };
  });

  const linePath =
    points.length > 0
      ? points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
      : '';
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${padTop + chartH} L ${points[0].x} ${padTop + chartH} Z`
      : '';

  const hovered = activeIdx !== null ? points[activeIdx] : null;

  return (
    <div className="w-full">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A6D5E]">
        <span>Periode: {periodLabel || '-'}</span>
        {hovered ? (
          <span className="rounded-full bg-[#EDF7EE] px-3 py-1 font-semibold text-[#2E7D32]">
            {hovered.label}: {formatRupiah(hovered.total_sales)} ({hovered.total_transactions} transaksi)
          </span>
        ) : (
          <span className="text-[11px] text-[#7A8C7E]">
            Ketuk atau arahkan kursor pada grafik untuk detail
          </span>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-60 w-full min-w-[460px] sm:h-72"
          role="img"
          aria-label={`Grafik Sales Overview ${periodLabel}`}
        >
          <defs>
            <linearGradient id="segarAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2E7D32" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#2E7D32" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="segarBarGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#52B748" />
              <stop offset="100%" stopColor="#2E7D32" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid & Y-Axis Labels */}
          {ticks.map((val, i) => {
            const y = padTop + chartH - (i / (ticks.length - 1)) * chartH;
            return (
              <g key={i}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E3ECE4"
                  strokeWidth="1"
                  strokeDasharray={i === 0 ? undefined : '4 4'}
                />
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#5A6D5E"
                >
                  {formatCompactRp(val)}
                </text>
              </g>
            );
          })}

          {/* Bar Mode */}
          {chartType === 'bar' &&
            points.map((p) => {
              const barW = Math.min(44, stepX * 0.52);
              const barH = Math.max(p.total_sales > 0 ? 4 : 0, padTop + chartH - p.y);
              const isSelected = activeIdx === p.idx;
              return (
                <g
                  key={p.date_key}
                  className="cursor-pointer"
                  onMouseEnter={() => setActiveIdx(p.idx)}
                  onMouseLeave={() => setActiveIdx(null)}
                  onClick={() =>
                    setActiveIdx((prev) => (prev === p.idx ? null : p.idx))
                  }
                >
                  {/* Invisible wider hit area for touch */}
                  <rect
                    x={p.x - stepX / 2}
                    y={padTop}
                    width={stepX}
                    height={chartH}
                    fill={isSelected ? '#EDF7EE' : 'transparent'}
                    opacity={isSelected ? 0.55 : 1}
                    rx="6"
                  />
                  <rect
                    x={p.x - barW / 2}
                    y={padTop + chartH - barH}
                    width={barW}
                    height={barH}
                    rx="8"
                    fill="url(#segarBarGrad)"
                    opacity={activeIdx === null || isSelected ? 1 : 0.55}
                  />
                </g>
              );
            })}

          {/* Line Mode */}
          {chartType === 'line' && points.length > 0 && (
            <>
              <path d={areaPath} fill="url(#segarAreaGrad)" />
              <path
                d={linePath}
                fill="none"
                stroke="#2E7D32"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {points.map((p) => {
                const isSelected = activeIdx === p.idx;
                return (
                  <g
                    key={p.date_key}
                    className="cursor-pointer"
                    onMouseEnter={() => setActiveIdx(p.idx)}
                    onMouseLeave={() => setActiveIdx(null)}
                    onClick={() =>
                      setActiveIdx((prev) => (prev === p.idx ? null : p.idx))
                    }
                  >
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={16}
                      fill="transparent"
                    />
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={isSelected ? 6.5 : 4.5}
                      fill="#FFFFFF"
                      stroke="#2E7D32"
                      strokeWidth="3"
                    />
                  </g>
                );
              })}
            </>
          )}

          {/* X-Axis Labels */}
          {points.map((p) => (
            <text
              key={`lbl-${p.date_key}`}
              x={p.x}
              y={height - 12}
              textAnchor="middle"
              fontSize="11"
              fontWeight={activeIdx === p.idx ? '700' : '500'}
              fill={activeIdx === p.idx ? '#2E7D32' : '#5A6D5E'}
            >
              {p.label}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}
