import React, { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const XOF_TO_EUR = 655.957;
const CHART_YEARS = [2026, 2027, 2028, 2029, 2030];

export interface CashflowBarDatum {
  year: number;
  depensesXOF: number;
}

export interface CashflowBarChartCardProps {
  data: CashflowBarDatum[];
  currency: 'XOF' | 'EUR';
  formatCurrency: (amountInXOF: number) => string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    value?: number;
    payload?: { year: string; depensesXOF: number };
  }>;
  label?: string | number;
  formatCurrency: (amountInXOF: number) => string;
}

const BarTooltip: React.FC<CustomTooltipProps> = ({
  active,
  payload,
  label,
  formatCurrency,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const xofValue = payload[0]?.payload?.depensesXOF ?? 0;

  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 shadow-md backdrop-blur-xs text-xs space-y-1">
      <p className="font-bold text-slate-900">Année {label}</p>
      <div className="flex items-center gap-2 text-slate-700">
        <span
          className="h-2.5 w-2.5 rounded-full bg-[#EF4444] shrink-0"
          aria-hidden="true"
        />
        <span>Dépenses projets :</span>
        <span className="font-bold text-slate-900 tabular-nums whitespace-nowrap">
          {formatCurrency(xofValue)}
        </span>
      </div>
    </div>
  );
};

export const CashflowBarChartCard: React.FC<CashflowBarChartCardProps> = ({
  data,
  currency,
  formatCurrency,
}) => {
  // Display 2026–2030 by default, and dynamically append any extended years (> 2030) with active expenses
  const chartRows = useMemo(() => {
    const byYear = new Map<number, number>();
    const extendedYears: number[] = [];
    data.forEach((d) => {
      const y = Number(d.year);
      const amt = Math.max(0, Number(d.depensesXOF) || 0);
      byYear.set(y, amt);
      if (y > 2030 && amt > 0 && !extendedYears.includes(y)) {
        extendedYears.push(y);
      }
    });
    extendedYears.sort((a, b) => a - b);

    const yearsToPlot = [...CHART_YEARS, ...extendedYears];
    return yearsToPlot.map((year) => {
      const depensesXOF = byYear.get(year) ?? 0;
      const depenses =
        currency === 'EUR' ? Math.round(depensesXOF / XOF_TO_EUR) : depensesXOF;
      return {
        year: String(year),
        depenses,
        depensesXOF,
      };
    });
  }, [data, currency]);

  const { yAxisMax, yAxisTicks } = useMemo(() => {
    const maxVal = chartRows.reduce((max, row) => Math.max(max, row.depenses), 0);

    if (currency === 'XOF') {
      const step =
        maxVal > 1_000_000_000
          ? 250_000_000
          : maxVal > 400_000_000
            ? 100_000_000
            : 50_000_000;
      const ceiling = Math.max(200_000_000, Math.ceil(maxVal / step) * step);
      const ticks: number[] = [];
      for (let v = 0; v <= ceiling; v += step) {
        ticks.push(v);
      }
      return { yAxisMax: ceiling, yAxisTicks: ticks };
    }

    // EUR mode: clean 75k € steps (min 300k € ≈ 200M FCFA), scaling smoothly for high budgets
    const eurStep = maxVal > 600_000 ? 150_000 : 75_000;
    const ceiling = Math.max(300_000, Math.ceil(maxVal / eurStep) * eurStep);
    const ticks: number[] = [];
    for (let v = 0; v <= ceiling; v += eurStep) {
      ticks.push(v);
    }
    return { yAxisMax: ceiling, yAxisTicks: ticks };
  }, [chartRows, currency]);

  const formatYAxisTick = (val: number): string => {
    if (currency === 'XOF') {
      if (val === 0) return '0 FCFA';
      const millions = Math.round(val / 1_000_000);
      return `${millions} M FCFA`;
    }
    if (val === 0) return '0 €';
    if (val >= 1_000_000) {
      const m = val / 1_000_000;
      return `${Number.isInteger(m) ? m : m.toFixed(1)} M €`;
    }
    return `${Math.round(val / 1_000)} k€`;
  };

  const currencyCode = currency === 'XOF' ? 'XOF' : 'EUR';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
      {/* Card Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            ANALYSE FINANCIÈRE
          </p>
          <h3 className="text-lg font-bold text-slate-900 mt-0.5">
            Flux de trésorerie prévisionnel ({currencyCode})
          </h3>
        </div>
        <div className="p-2 rounded-xl bg-blue-50 text-[#005BAC] shrink-0">
          <BarChart3 className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>

      {/* Single Pill Legend above the chart */}
      <div
        className="flex flex-wrap items-center gap-2"
        aria-label="Légende du graphique des flux de trésorerie"
      >
        <span className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 shadow-2xs">
          <span
            className="h-2.5 w-2.5 rounded-full bg-[#EF4444] shrink-0"
            aria-hidden="true"
          />
          <span>Dépenses projets</span>
        </span>
      </div>

      {/* Single-Series BarChart (2026–2030) */}
      <div
        className="h-72 sm:h-80 w-full min-w-0"
        role="img"
        aria-label={`Graphique des dépenses projets 2026–2030 (${currencyCode})`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartRows}
            margin={{ top: 20, right: 20, left: 20, bottom: 20 }}
            barCategoryGap="22%"
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis
              dataKey="year"
              tick={{ fill: '#334155', fontSize: 12, fontWeight: 600 }}
              tickLine={{ stroke: '#cbd5e1' }}
              axisLine={{ stroke: '#94a3b8' }}
              label={{
                value: 'Années',
                position: 'insideBottom',
                offset: -12,
                fill: '#475569',
                fontSize: 12,
                fontWeight: 600,
              }}
            />
            <YAxis
              width={106}
              domain={[0, yAxisMax]}
              ticks={yAxisTicks}
              tickFormatter={formatYAxisTick}
              tick={{ fill: '#334155', fontSize: 11, fontWeight: 500 }}
              tickLine={{ stroke: '#cbd5e1' }}
              axisLine={{ stroke: '#94a3b8' }}
              label={{
                value: `Montants (${currencyCode})`,
                angle: -90,
                position: 'insideLeft',
                offset: -8,
                style: {
                  textAnchor: 'middle',
                  fill: '#334155',
                  fontSize: 12,
                  fontWeight: 700,
                },
              }}
            />
            <Tooltip
              cursor={{ fill: 'rgba(226, 232, 240, 0.35)' }}
              content={<BarTooltip formatCurrency={formatCurrency} />}
            />
            <Bar
              name="Dépenses projets"
              dataKey="depenses"
              fill="#EF4444"
              radius={[6, 6, 0, 0]}
              maxBarSize={64}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default CashflowBarChartCard;
