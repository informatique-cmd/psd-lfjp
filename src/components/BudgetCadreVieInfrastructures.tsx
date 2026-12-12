import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Calendar,
  CalendarClock,
  Check,
  Clock,
  Coins,
  Euro,
  Info,
  PiggyBank,
  Sprout,
  Sun,
  Trees,
  UtensilsCrossed,
  Wind,
  Waves,
} from 'lucide-react';
import CashflowBarChartCard from '@/components/budget/CashflowBarChartCard';
import {
  defaultBudgetData,
  getProjectDetailLink,
  type BudgetData,
  type BudgetProject,
} from '@/data/budgetTransportData';
import pageDataFile from '@/content/pageData.json';
import { isContentDraftPreview } from '@/lib/contentDraft';
import { usePublishedPageData } from '@/lib/publishedDataSync';

const XOF_TO_EUR = 655.957;
const ANEFE_GRANT = 89_999_998;

export interface BudgetCadreVieInfrastructuresProps {
  onDataChange?: (data: BudgetData) => void;
}

export const getProjectCardStyle = (id: string, title?: string, color?: string) => {
  const s = `${id} ${title || ''}`.toLowerCase();
  if (s.includes('clim')) {
    return {
      bg: 'bg-gradient-to-br from-sky-100/90 to-sky-50/70',
      border: 'border-sky-200/80',
      barColor: 'bg-[#005BAC]/80',
    };
  }
  if (s.includes('couv') || s.includes('sport')) {
    return {
      bg: 'bg-gradient-to-br from-amber-100/85 to-orange-50/70',
      border: 'border-amber-200/80',
      barColor: 'bg-emerald-500/85',
    };
  }
  if (s.includes('terrain') || s.includes('foncier')) {
    return {
      bg: 'bg-gradient-to-br from-lime-100/85 to-emerald-50/70',
      border: 'border-emerald-200/80',
      barColor: 'bg-emerald-500/85',
    };
  }
  if (s.includes('cantine') || s.includes('restauration')) {
    return {
      bg: 'bg-gradient-to-br from-orange-100/85 to-amber-50/70',
      border: 'border-orange-200/80',
      barColor: 'bg-[#005BAC]/80',
    };
  }
  if (s.includes('solaire') || s.includes('solar')) {
    return {
      bg: 'bg-gradient-to-br from-emerald-100/85 to-teal-50/70',
      border: 'border-emerald-200/80',
      barColor: 'bg-[#005BAC]/80',
    };
  }
  if (s.includes('piscine') || s.includes('pool')) {
    return {
      bg: 'bg-gradient-to-br from-cyan-100/85 to-sky-50/70',
      border: 'border-cyan-200/80',
      barColor: 'bg-emerald-500/85',
    };
  }
  if (s.includes('extension')) {
    return {
      bg: 'bg-gradient-to-br from-indigo-100/85 to-blue-50/70',
      border: 'border-indigo-200/80',
      barColor: 'bg-[#005BAC]/80',
    };
  }
  if (color && color.includes('from-')) {
    return {
      bg: `bg-gradient-to-br ${color}`,
      border: 'border-slate-200/90',
      barColor: 'bg-[#005BAC]/80',
    };
  }
  return {
    bg: 'bg-gradient-to-br from-slate-100/80 to-white',
    border: 'border-slate-200/90',
    barColor: 'bg-[#005BAC]/80',
  };
};

export const getProjectIcon = (id: string, title?: string, className = 'w-4 h-4') => {
  const s = `${id} ${title || ''}`.toLowerCase();
  if (s.includes('clim')) return <Wind className={className} />;
  if (s.includes('solaire') || s.includes('solar')) return <Sun className={className} />;
  if (s.includes('piscine') || s.includes('pool')) return <Waves className={className} />;
  if (s.includes('cantine') || s.includes('restauration')) return <UtensilsCrossed className={className} />;
  if (s.includes('foncier') || s.includes('terrain')) return <Trees className={className} />;
  return <Building2 className={className} />;
};

export const BudgetCadreVieInfrastructures: React.FC<BudgetCadreVieInfrastructuresProps> = () => {
  const [currency, setCurrency] = useState<'XOF' | 'EUR'>('XOF');
  const publishedData = usePublishedPageData(pageDataFile as Record<string, unknown>);

  // Synchronized data from draft (in editor preview) or live published pageData
  const [budgetData, setBudgetData] = useState<BudgetData>(() => {
    if (isContentDraftPreview()) {
      try {
        const draft = window.localStorage.getItem('lfjp-admin-page-data-draft');
        if (draft) {
          const parsed = JSON.parse(draft);
          if (parsed?.budgetData && Array.isArray(parsed.budgetData.projects)) {
            return parsed.budgetData as BudgetData;
          }
        }
      } catch {
        // fallback
      }
    }
    const pubBudget = (publishedData as { budgetData?: BudgetData }).budgetData;
    return pubBudget || defaultBudgetData;
  });

  useEffect(() => {
    if (!isContentDraftPreview()) {
      const pubBudget = (publishedData as { budgetData?: BudgetData }).budgetData;
      if (pubBudget) {
        setBudgetData(pubBudget);
      }
    }
  }, [publishedData]);

  useEffect(() => {
    const handleSync = (e: Event) => {
      const customEvent = e as CustomEvent<{ budgetData?: BudgetData; source?: string }>;
      if (!isContentDraftPreview() && customEvent.detail?.source !== 'published_sync') return;
      if (customEvent.detail?.budgetData) {
        setBudgetData(customEvent.detail.budgetData);
      }
    };
    const handleStorage = () => {
      try {
        if (isContentDraftPreview()) {
          const draft = window.localStorage.getItem('lfjp-admin-page-data-draft');
          if (draft) {
            const parsed = JSON.parse(draft);
            if (parsed?.budgetData && Array.isArray(parsed.budgetData.projects)) {
              setBudgetData(parsed.budgetData as BudgetData);
              return;
            }
          }
        }
        const pubBudget = (publishedData as { budgetData?: BudgetData }).budgetData;
        if (pubBudget) setBudgetData(pubBudget);
      } catch {
        // ignore storage parse errors
      }
    };
    window.addEventListener('lfjp_page_data_changed', handleSync);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('lfjp_draft_cleared', handleStorage);
    return () => {
      window.removeEventListener('lfjp_page_data_changed', handleSync);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('lfjp_draft_cleared', handleStorage);
    };
  }, [publishedData]);

  const formatCurrency = useCallback(
    (amountInXOF?: number | null): string => {
      const num = typeof amountInXOF === 'number' && Number.isFinite(amountInXOF) ? Math.round(amountInXOF) : 0;
      if (currency === 'EUR') {
        const val = Math.round(num / XOF_TO_EUR);
        return `${val.toLocaleString('fr-FR').replace(/\u202F|\u00A0/g, ' ')} €`;
      }
      return `${num.toLocaleString('fr-FR').replace(/\u202F|\u00A0/g, ' ')} FCFA`;
    },
    [currency]
  );

  const activeProjects = useMemo(() => {
    const list = Array.isArray(budgetData.projects) ? budgetData.projects : defaultBudgetData.projects;
    return list.filter((p) => p && p.isActive !== false);
  }, [budgetData]);

  const groupedProjects = useMemo(() => {
    const sorted = activeProjects
      .slice()
      .sort((a, b) => (a.startYear || 2026) - (b.startYear || 2026));

    const groups: { year: number; items: BudgetProject[] }[] = [];
    sorted.forEach((project) => {
      const year = project.startYear || 2026;
      const existing = groups.find((g) => g.year === year);
      if (existing) {
        existing.items.push(project);
      } else {
        groups.push({ year, items: [project] });
      }
    });
    return groups;
  }, [activeProjects]);

  const totalInvestment = useMemo(() => {
    return activeProjects.reduce(
      (sum, p) => sum + (Number(p.totalCost) || Number(p.budget) || 0),
      0
    );
  }, [activeProjects]);

  const calendarYears = useMemo(() => {
    const minStart = activeProjects.reduce((min, p) => {
      const s = p.startYear || 2026;
      return Math.min(min, s);
    }, 2026);
    const maxEnd = activeProjects.reduce((max, p) => {
      const s = p.startYear || 2026;
      const d = p.durationYears || 1;
      return Math.max(max, s + d - 1);
    }, 2030);
    const startYear = Math.max(2025, Math.min(2026, minStart));
    const endYear = Math.max(2030, maxEnd);
    const count = endYear - startYear + 1;
    return Array.from({ length: count }, (_, i) => startYear + i);
  }, [activeProjects]);

  const firstYear = calendarYears[0] ?? 2026;
  const lastYear = calendarYears[calendarYears.length - 1] ?? 2030;
  const spanLabel = `${firstYear}–${lastYear}`;

  const timelineData = useMemo(() => {
    const tl =
      budgetData.financialTimeline && budgetData.financialTimeline.length > 0
        ? budgetData.financialTimeline
        : defaultBudgetData.financialTimeline;

    return calendarYears.map((year) => {
      const row = tl.find((r) => Number(r.year) === year);
      const baseCapXOF =
        row && typeof row.capacite === 'number'
          ? Number(row.capacite)
          : year === 2026
            ? 43_000_000
            : year === 2027
              ? 37_000_000
              : year === 2028
                ? 62_000_000
                : 54_000_000;
      const leviersXOF =
        row && typeof row.leviers === 'number'
          ? Number(row.leviers)
          : year === 2026
            ? 64_969_911
            : year < 2026
              ? 0
              : 70_042_377;
      const recettesXOF =
        row && typeof row.recettesTotales === 'number'
          ? Number(row.recettesTotales)
          : baseCapXOF + leviersXOF;

      let annualExpensesXOF = 0;
      activeProjects.forEach((p) => {
        const start = p.startYear || 2026;
        const duration = p.durationYears || 1;
        const end = start + duration - 1;
        if (year >= start && year <= end) {
          annualExpensesXOF += Math.round(
            (Number(p.totalCost) || Number(p.budget) || 0) / duration
          );
        }
      });

      const soldeXOF = recettesXOF - annualExpensesXOF;
      const convert = (val: number) => (currency === 'EUR' ? Math.round(val / XOF_TO_EUR) : val);

      return {
        year: year.toString(),
        yearNum: year,
        capaciteBase: convert(baseCapXOF),
        leviers: convert(leviersXOF),
        recettesTotales: convert(recettesXOF),
        depenses: convert(annualExpensesXOF),
        solde: convert(soldeXOF),
        baseCapXOF,
        leviersXOF,
        capaciteXOF: recettesXOF,
        depensesXOF: annualExpensesXOF,
        soldeXOF,
      };
    });
  }, [calendarYears, budgetData, activeProjects, currency]);

  const annualProjectTotals = useMemo(() => {
    return calendarYears.map((year) => {
      let total = 0;
      activeProjects.forEach((p) => {
        const s = p.startYear || 2026;
        const d = p.durationYears || 1;
        const e = s + d - 1;
        if (year >= s && year <= e) {
          total += Math.round((Number(p.totalCost) || Number(p.budget) || 0) / d);
        }
      });
      return { year, total };
    });
  }, [calendarYears, activeProjects]);

  // La capacité officielle du plan stratégique est bornée sur les 5 exercices 2026–2030 (685 139 418 FCFA)
  const annualCashFlowTotal = useMemo(() => {
    return timelineData
      .filter((r) => r.yearNum >= 2026 && r.yearNum <= 2030)
      .reduce((sum, r) => sum + r.capaciteXOF, 0);
  }, [timelineData]);

  const totalCapacity = useMemo(() => {
    return annualCashFlowTotal + ANEFE_GRANT;
  }, [annualCashFlowTotal]);

  const fundingGap = useMemo(() => {
    return Math.max(0, totalInvestment - totalCapacity);
  }, [totalInvestment, totalCapacity]);

  const cashflowChartData = useMemo(
    () =>
      timelineData.map((row) => ({
        year: row.yearNum,
        depensesXOF: row.depensesXOF,
      })),
    [timelineData]
  );

  return (
    <section className="w-full space-y-8">
      {/* Header Card aligned with Netlify reference */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 md:flex-row md:items-center md:justify-between md:p-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#005BAC]">
            Cadre de vie &amp; infrastructures
          </p>
          <h2 className="text-xl sm:text-2xl font-playfair font-bold text-slate-900">
            Budget d’amélioration
          </h2>
          <p className="text-sm text-slate-600">
            Vue synthétique des investissements, flux de trésorerie et leviers de financement sur{' '}
            {calendarYears[0]}–{calendarYears[calendarYears.length - 1]}.
          </p>
        </div>

        <div className="flex w-full flex-col items-stretch gap-2.5 text-sm sm:flex-row sm:items-center sm:justify-end md:w-auto">
          <div className="inline-flex items-center gap-2 self-start rounded-full bg-[#005BAC]/10 px-3 py-1.5 text-xs font-semibold text-[#005BAC] sm:self-auto">
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Données indicatives – à affiner avec les budgets annuels</span>
          </div>

          <div className="flex flex-col items-stretch gap-1 sm:items-end">
            <div className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-1.5 py-1 text-xs font-semibold text-slate-700 shadow-xs">
              <button
                type="button"
                onClick={() => setCurrency('XOF')}
                aria-pressed={currency === 'XOF'}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 transition cursor-pointer ${
                  currency === 'XOF'
                    ? 'bg-[#005BAC] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                <span>FCFA</span>
              </button>
              <button
                type="button"
                onClick={() => setCurrency('EUR')}
                aria-pressed={currency === 'EUR'}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 transition cursor-pointer ${
                  currency === 'EUR'
                    ? 'bg-[#005BAC] text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Euro className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Euros</span>
              </button>
            </div>
            <p className="text-left text-[11px] font-medium text-slate-500 sm:text-right" aria-live="polite">
              Montants affichés en {currency === 'XOF' ? 'franc CFA (FCFA)' : 'euros (€)'}
            </p>
          </div>
        </div>
      </div>

      {/* 3 Executive Summary KPI Cards matching Netlify */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {/* Card 1: INVESTISSEMENT TOTAL */}
        <div className="relative overflow-hidden rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-teal-50/60 p-5 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Investissement total
              </p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums whitespace-nowrap">
                {formatCurrency(totalInvestment)}
              </p>
            </div>
            <span className="rounded-xl bg-white/85 p-2.5 text-emerald-700 shadow-xs shrink-0">
              <PiggyBank className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        </div>

        {/* Card 2: MANQUE À GAGNER / BESOIN DE FINANCEMENT */}
        <div className="relative overflow-hidden rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 to-orange-50/60 p-5 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Manque à gagner / besoin de financement à l&apos;horizon {lastYear}
              </p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums whitespace-nowrap">
                {formatCurrency(fundingGap)}
              </p>
            </div>
            <span className="rounded-xl bg-white/85 p-2.5 text-amber-700 shadow-xs shrink-0">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        </div>

        {/* Card 3: CAPACITÉ TOTALE ESTIMÉE */}
        <div className="relative overflow-hidden rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50 to-blue-50/60 p-5 shadow-xs sm:col-span-2 xl:col-span-1">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Capacité totale estimée (budget + ANEFE + écolages)
              </p>
              <p className="text-2xl font-bold text-slate-900 tabular-nums whitespace-nowrap">
                {formatCurrency(totalCapacity)}
              </p>
            </div>
            <span className="rounded-xl bg-white/85 p-2.5 text-[#005BAC] shadow-xs shrink-0">
              <Coins className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        </div>
      </div>

      {/* Main Two-Column Financial Layout: Projets (4 cols) + Analyse & Calendrier (8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Projets */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center justify-between pb-1">
            <h3 className="text-lg font-bold text-slate-900">Projets</h3>
            <span className="text-xs font-semibold text-slate-500">
              {activeProjects.length} {activeProjects.length > 1 ? 'projets clés' : 'projet clé'}
            </span>
          </div>

          <div className="space-y-5">
            {groupedProjects.map(({ year, items }) => (
              <div key={year} className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase text-slate-500">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                    <Clock className="h-3.5 w-3.5 text-[#005BAC]" aria-hidden="true" />
                    {year}
                  </span>
                  <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                </div>

                {items.map((project) => {
                  const cost = Number(project.totalCost) || Number(project.budget) || 0;
                  const style = getProjectCardStyle(project.id, project.title, project.color);
                  const effectiveLink =
                    project.link && project.link.trim()
                      ? project.link.trim()
                      : getProjectDetailLink(project);
                  const isLinkVisible = project.showLink !== false && Boolean(effectiveLink);
                  const periodLabel =
                    project.period ||
                    `${project.startYear || 2026}${
                      (project.durationYears || 1) > 1
                        ? ` – ${(project.startYear || 2026) + (project.durationYears || 1) - 1}`
                        : ''
                    }`;

                  const cardBody = (
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-[15px] font-bold text-slate-900 leading-snug">
                            {project.title}
                          </h4>
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-semibold text-[#005BAC] border border-white/60">
                            <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>{periodLabel}</span>
                          </span>
                        </div>

                        {Boolean(project.description && project.description.trim()) && (
                          <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                            {project.description}
                          </p>
                        )}

                        <p className="pt-0.5 text-sm font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                          {formatCurrency(cost)}
                        </p>
                      </div>

                      {isLinkVisible && (
                        <span
                          className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/90 text-slate-600 border border-slate-200/70 shadow-xs transition group-hover:bg-[#005BAC]/10 group-hover:text-[#005BAC] shrink-0"
                          aria-hidden="true"
                        >
                          <ArrowUpRight className="h-4 w-4" />
                        </span>
                      )}
                    </div>
                  );

                  return isLinkVisible ? (
                    <Link
                      key={project.id}
                      to={effectiveLink}
                      aria-label={`Consulter la fiche détaillée de ${project.title}`}
                      className={`group block rounded-2xl border ${style.border} ${style.bg} p-4 sm:p-5 shadow-xs transition duration-150 hover:-translate-y-0.5 hover:shadow-md`}
                    >
                      {cardBody}
                    </Link>
                  ) : (
                    <div
                      key={project.id}
                      className={`rounded-2xl border ${style.border} ${style.bg} p-4 sm:p-5 shadow-xs`}
                    >
                      {cardBody}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: 4 Stacked Sections (8 cols on desktop for generous table & calendar width) */}
        <div className="lg:col-span-8 space-y-6 min-w-0">
          {/* Section 1: Flux de trésorerie prévisionnel (BarChart Dépenses projets 2026–2030) */}
          <CashflowBarChartCard
            data={cashflowChartData}
            currency={currency}
            formatCurrency={formatCurrency}
          />

          {/* Section 2: Trésorerie annuelle */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Trésorerie annuelle</h3>
                <p className="text-xs text-slate-500">Recettes, dépenses et soldes annuels</p>
              </div>
              <div className="w-7 h-7 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-200 shrink-0">
                <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-100">
              <table className="w-full divide-y divide-slate-100 text-[11px] sm:text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-2 sm:px-3 py-2.5 font-semibold">Année</th>
                    <th className="px-2 sm:px-3 py-2.5 text-right font-semibold">Capacité (base)</th>
                    <th className="px-2 sm:px-3 py-2.5 text-right font-semibold">Leviers écolages</th>
                    <th className="px-2 sm:px-3 py-2.5 text-right font-semibold text-slate-700">
                      Recettes totales
                    </th>
                    <th className="px-2 sm:px-3 py-2.5 text-right font-semibold text-rose-600">
                      Dépenses projets
                    </th>
                    <th className="px-2 sm:px-3 py-2.5 text-right font-semibold">Solde</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {timelineData.map((row) => {
                    const isPositive = row.soldeXOF >= 0;
                    return (
                      <tr key={row.year} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-2 sm:px-3 py-2.5 font-bold text-slate-900 tabular-nums">
                          {row.year}
                        </td>
                        <td className="px-2 sm:px-3 py-2.5 text-right text-slate-700 tabular-nums whitespace-nowrap">
                          {formatCurrency(row.baseCapXOF)}
                        </td>
                        <td className="px-2 sm:px-3 py-2.5 text-right text-slate-700 tabular-nums whitespace-nowrap">
                          {formatCurrency(row.leviersXOF)}
                        </td>
                        <td className="px-2 sm:px-3 py-2.5 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatCurrency(row.capaciteXOF)}
                        </td>
                        <td className="px-2 sm:px-3 py-2.5 text-right font-medium text-rose-600 tabular-nums whitespace-nowrap">
                          {formatCurrency(row.depensesXOF)}
                        </td>
                        <td
                          className={`px-2 sm:px-3 py-2.5 text-right font-bold tabular-nums whitespace-nowrap ${
                            isPositive ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {formatCurrency(row.soldeXOF)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 3: Calendrier des dépenses (Full Legibility, Zero Truncation, No Forced Scroll) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">Calendrier des dépenses</h3>
              <div className="p-2 rounded-xl bg-blue-50 text-[#005BAC] shrink-0">
                <CalendarClock className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>

            <div className="space-y-3">
              {/* Header Row */}
              <div className="hidden sm:grid sm:grid-cols-[minmax(160px,200px)_1fr] items-center gap-4 pb-2 border-b border-slate-100 text-xs font-semibold text-slate-500">
                <span>Projet</span>
                <div
                  className="grid gap-2"
                  style={{ gridTemplateColumns: `repeat(${calendarYears.length}, minmax(0, 1fr))` }}
                >
                  {calendarYears.map((y) => (
                    <span key={y} className="text-center font-bold text-slate-600 tabular-nums">
                      {y}
                    </span>
                  ))}
                </div>
              </div>

              {/* Project Rows */}
              <div className="divide-y divide-slate-100/80">
                {activeProjects.map((project, index) => {
                  const pStart = project.startYear || 2026;
                  const pDuration = project.durationYears || 1;
                  const pEnd = pStart + pDuration - 1;
                  const totalCost = Number(project.totalCost) || Number(project.budget) || 0;
                  const annualCost = Math.round(totalCost / pDuration);
                  const barTone = index % 2 === 0 ? 'bg-[#005BAC]/80' : 'bg-emerald-500/85';

                  return (
                    <div
                      key={project.id}
                      className="grid grid-cols-1 sm:grid-cols-[minmax(160px,200px)_1fr] items-center gap-2 sm:gap-4 py-2.5"
                    >
                      <div className="min-w-[160px] max-w-[200px] sm:max-w-none text-sm font-semibold text-slate-800 whitespace-normal leading-tight break-words">
                        {project.title}
                      </div>

                      <div
                        className="grid gap-2 items-center"
                        style={{
                          gridTemplateColumns: `repeat(${calendarYears.length}, minmax(0, 1fr))`,
                        }}
                      >
                        {calendarYears.map((y) => {
                          const isActiveThisYear = y >= pStart && y <= pEnd;
                          return (
                            <div
                              key={y}
                              className="flex flex-col items-center gap-1"
                              title={
                                isActiveThisYear
                                  ? `${project.title} (${y}) : ${formatCurrency(annualCost)}`
                                  : `${project.title} (${y}) : aucune dépense`
                              }
                            >
                              <span className="sm:hidden text-[10px] font-semibold text-slate-500 tabular-nums">
                                {y}
                              </span>
                              <div
                                className="relative h-2.5 w-full rounded-full bg-slate-100 overflow-hidden [print-color-adjust:exact]"
                                style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                              >
                                {isActiveThisYear && (
                                  <div
                                    className={`absolute inset-0 rounded-full ${barTone} [print-color-adjust:exact]`}
                                    style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                                  />
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Summary Row: Total annuel (tous les projets) */}
              <div className="mt-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/90 p-3.5 space-y-2.5">
                <p className="text-sm font-bold text-slate-900">
                  Total annuel (tous les projets)
                </p>
                <div
                  className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2"
                  style={
                    calendarYears.length > 5
                      ? {
                          gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))',
                        }
                      : undefined
                  }
                >
                  {annualProjectTotals.map(({ year, total }) => (
                    <div
                      key={year}
                      className="flex flex-col items-center justify-center rounded-lg border border-slate-200/70 bg-white px-2.5 py-2 text-center shadow-2xs"
                    >
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 tabular-nums">
                        {year}
                      </span>
                      <span className="mt-0.5 text-xs sm:text-[13px] font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatCurrency(total)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: Évolution des écolages (Centered Card, dynamically aligned with calendarYears) */}
          {(() => {
            const baseRev = Number(budgetData.tuitionBaseRevenue) || 1_203_146_500;
            const rawSims =
              Array.isArray(budgetData.tuitionSimulations) && budgetData.tuitionSimulations.length > 0
                ? budgetData.tuitionSimulations
                : defaultBudgetData.tuitionSimulations;

            const rateByYear = new Map<number, number>();
            rawSims.forEach((r) => {
              const yr = Number(r.year);
              if (Number.isFinite(yr)) {
                rateByYear.set(yr, Number(r.increase) || 0);
              }
            });

            let compound = baseRev;
            const simRows = calendarYears.map((yr) => {
              const existing = rawSims.find((r) => Number(r.year) === yr);
              const increase = rateByYear.get(yr) ?? 0;
              compound = compound * (1 + increase / 100);
              const revenue =
                existing &&
                typeof existing.revenue === 'number' &&
                Number.isFinite(existing.revenue) &&
                increase === (Number(existing.increase) || 0)
                  ? Number(existing.revenue)
                  : Math.round(compound - baseRev);
              return {
                year: yr,
                increase,
                revenue,
              };
            });

            const cumulativeTuition = simRows.reduce((sum, r) => sum + (Number(r.revenue) || 0), 0);

            return (
              <div className="flex justify-center pt-1">
                <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">Évolution des écolages</h3>
                      <p className="text-xs font-medium text-slate-600 mt-0.5">
                        Base revenus :{' '}
                        <span className="font-bold text-slate-900 tabular-nums">
                          {formatCurrency(baseRev)}
                        </span>
                      </p>
                    </div>
                    <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600 shrink-0">
                      <Sprout className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-slate-100">
                    <table className="min-w-full divide-y divide-slate-100 text-xs sm:text-sm text-left">
                      <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-4 py-2.5 font-semibold">Année</th>
                          <th className="px-4 py-2.5 text-right font-semibold">Augmentation</th>
                          <th className="px-4 py-2.5 text-right font-semibold">Recette suppl.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {simRows.map((row) => (
                          <tr key={row.year} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-4 py-2.5 font-bold text-slate-900 tabular-nums">
                              {row.year}
                            </td>
                            <td className="px-4 py-2.5 text-right text-slate-700 tabular-nums">
                              {Number(row.increase) || 0}%
                            </td>
                            <td className="px-4 py-2.5 text-right font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                              {formatCurrency(Number(row.revenue) || 0)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-200/70 px-4 py-3 text-sm font-semibold text-emerald-800">
                    <span>Cumul généré ({spanLabel})</span>
                    <span className="font-bold tabular-nums whitespace-nowrap">
                      {formatCurrency(cumulativeTuition)}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 leading-relaxed">
                    Hypothèses de recettes complémentaires intégrées à la trajectoire budgétaire {spanLabel}.
                  </p>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </section>
  );
};

export default BudgetCadreVieInfrastructures;
