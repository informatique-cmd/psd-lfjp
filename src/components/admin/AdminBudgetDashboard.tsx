import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Coins,
  Euro,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  Info,
  Layers,
  MousePointerClick,
  Pencil,
  PiggyBank,
  Plus,
  Sun,
  Trash2,
  Trees,
  TrendingUp,
  UtensilsCrossed,
  Wallet,
  Waves,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import CashflowBarChartCard from '@/components/budget/CashflowBarChartCard';
import {
  defaultBudgetData,
  slugifyProject,
  getProjectDetailLink,
  type BudgetData,
  type BudgetProject,
} from '@/data/budgetTransportData';
import pageDataFile from '@/content/pageData.json';
import { usePrivilegedAccess } from '@/lib/authAccess';
import { isContentDraftPreview, markLocalDraftDirty } from '@/lib/contentDraft';
import { usePublishedPageData } from '@/lib/publishedDataSync';

const XOF_TO_EUR = 655.957;
const YEARS = [2026, 2027, 2028, 2029, 2030];
const DEFAULT_BASE_REVENUE = 1_203_146_500;
const DEFAULT_SLIDER_MIN = 0;
const DEFAULT_SLIDER_MAX = 500_000_000;
const MAX_SELECT_YEAR = 2050;

export const getProjectIcon = (id: string, title?: string, className = 'w-3 h-3') => {
  const s = `${id} ${title || ''}`.toLowerCase();
  if (s.includes('clim')) return <Wind className={className} />;
  if (s.includes('solaire') || s.includes('solar')) return <Sun className={className} />;
  if (s.includes('piscine') || s.includes('pool')) return <Waves className={className} />;
  if (s.includes('cantine') || s.includes('restauration')) return <UtensilsCrossed className={className} />;
  if (s.includes('foncier') || s.includes('terrain')) return <Trees className={className} />;
  return <Building2 className={className} />;
};

export interface AdminBudgetDashboardProps {
  onDataChange?: (data: BudgetData) => void;
}

export const AdminBudgetDashboard: React.FC<AdminBudgetDashboardProps> = ({
  onDataChange,
}) => {
  const { isPrivileged, showEditorControls } = usePrivilegedAccess();
  const [currency, setCurrency] = useState<'XOF' | 'EUR'>('XOF');
  const [editingProject, setEditingProject] = useState<BudgetProject | null>(null);
  const [isAddingNew, setIsAddingNew] = useState<boolean>(false);
  const [costInputDrafts, setCostInputDrafts] = useState<Record<string, string>>({});
  const [modalCostDraft, setModalCostDraft] = useState<string | null>(null);
  const publishedData = usePublishedPageData(pageDataFile as Record<string, unknown>);
  const hasLocalEditRef = useRef(false);

  // Helper to detect invalid/missing project arrays (preserving intentional empty arrays [])
  const isStaleProjectList = useCallback((projects?: BudgetProject[]): boolean => {
    return !projects || !Array.isArray(projects);
  }, []);

  // Load initial budget data from draft or live published pageData, prioritizing official dataset
  const initialData = useMemo<BudgetData>(() => {
    if (isContentDraftPreview()) {
      try {
        const saved = window.localStorage.getItem('lfjp-admin-page-data-draft');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.budgetData?.projects && Array.isArray(parsed.budgetData.projects)) {
            return parsed.budgetData as BudgetData;
          }
        }
      } catch {
        // fallback
      }
    }
    const pageDataBudget = (publishedData as { budgetData?: BudgetData }).budgetData;
    if (pageDataBudget?.projects && Array.isArray(pageDataBudget.projects)) {
      return pageDataBudget;
    }
    return defaultBudgetData;
  }, [publishedData]);

  // Normalization: Ensure all projects have required interactive fields while preserving empty arrays []
  const normalizeProjects = useCallback((rawProjects?: BudgetProject[]): BudgetProject[] => {
    const list = !isStaleProjectList(rawProjects)
      ? (rawProjects as BudgetProject[])
      : defaultBudgetData.projects;

    return list.map((p, idx) => {
      const defaultMatch = defaultBudgetData.projects.find((dp) => dp.id === p.id || dp.title === p.title);
      const isClim = p.id.includes('clim') || p.title.toLowerCase().includes('climatisation');
      const isSportCover = p.id.includes('sport_cover') || p.id.includes('sport-couv') || p.title.toLowerCase().includes('couverture');
      const isSolar = p.id.includes('solar') || p.id.includes('solaire');
      const isPool = p.id.includes('pool') || p.id.includes('piscine');
      const isCantine = p.id.includes('cantine') || p.id.includes('restauration');
      const isLand = p.id.includes('terrain') || p.id.includes('foncier');

      const category: 'equipment' | 'infra' | 'land' = p.category || (isLand ? 'land' : (isClim || isSolar ? 'equipment' : 'infra'));
      let startYear = p.startYear;
      let durationYears = p.durationYears;

      if (!startYear || !durationYears) {
        if (defaultMatch?.startYear && defaultMatch?.durationYears) {
          startYear = defaultMatch.startYear;
          durationYears = defaultMatch.durationYears;
        } else {
          const matches = (p.period || '').match(/\b(20\d{2})\b/g);
          if (matches && matches.length > 0) {
            const nums = matches.map((m) => parseInt(m, 10)).sort((a, b) => a - b);
            startYear = nums[0];
            const endYear = nums[nums.length - 1];
            durationYears = Math.max(1, endYear - startYear + 1);
          } else {
            startYear = 2026;
            durationYears = 1;
          }
        }
      }

      const rawCost = p.totalCost ?? p.budget ?? defaultMatch?.budget ?? 50_000_000;
      const budgetVal = Number.isFinite(Number(rawCost)) ? Math.max(0, Number(rawCost)) : 50_000_000;
      const isVar = p.isVariable ?? (defaultMatch?.isVariable ?? true);
      const varMin = DEFAULT_SLIDER_MIN;
      const varMax = Math.max(DEFAULT_SLIDER_MAX, Number(p.variableMax) || 0, budgetVal);

      const finalTitle = p.title || p.name || defaultMatch?.title || 'Projet';
      const effectiveLink = p.link && p.link.trim() ? p.link.trim() : (defaultMatch?.link || getProjectDetailLink({ id: p.id, title: finalTitle }));
      const isShowLink = p.showLink !== undefined ? p.showLink : (defaultMatch?.showLink ?? true);

      return {
        ...p,
        id: p.id || defaultMatch?.id || `proj-${idx}`,
        title: finalTitle,
        name: p.name || finalTitle,
        category,
        isActive: p.isActive !== false,
        isVariable: isVar,
        variableMin: varMin,
        variableMax: varMax,
        startYear: Math.max(2025, Math.min(MAX_SELECT_YEAR, startYear)),
        durationYears: Math.max(1, Math.min(25, durationYears)),
        totalCost: budgetVal,
        budget: budgetVal,
        description: p.description || defaultMatch?.description || '',
        period: p.period || `${startYear}${durationYears > 1 ? ` – ${startYear + durationYears - 1}` : ''}`,
        color: p.color || defaultMatch?.color || 'from-sky-100 to-sky-50',
        link: effectiveLink,
        showLink: isShowLink,
      };
    });
  }, [isStaleProjectList]);

  const [projectsList, setProjectsList] = useState<BudgetProject[]>(() =>
    normalizeProjects(initialData.projects)
  );

  const projectsRef = useRef(projectsList);
  useEffect(() => {
    projectsRef.current = projectsList;
  }, [projectsList]);

  // Fee rates for each year (default: 2026 => 5.4%, 2027 => 0.4%, others => 0%)
  const [feeRates, setFeeRates] = useState<Record<number, number>>(() => {
    const rates: Record<number, number> = { 2026: 5.4, 2027: 0.4, 2028: 0.0, 2029: 0.0, 2030: 0.0 };
    if (initialData.tuitionSimulations && initialData.tuitionSimulations.length > 0) {
      initialData.tuitionSimulations.forEach((sim) => {
        rates[sim.year] = Number(sim.increase) || 0;
      });
    }
    return rates;
  });

  const feeRatesRef = useRef(feeRates);
  useEffect(() => {
    feeRatesRef.current = feeRates;
  }, [feeRates]);

  const baseRevenue = initialData.tuitionBaseRevenue || DEFAULT_BASE_REVENUE;

  // Hydrate from async publishedData when no local draft exists and user has not edited yet
  useEffect(() => {
    if (hasLocalEditRef.current) return;
    if (typeof window !== 'undefined' && isContentDraftPreview()) {
      try {
        const saved = window.localStorage.getItem('lfjp-admin-page-data-draft');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.budgetData?.projects && Array.isArray(parsed.budgetData.projects)) {
            return;
          }
        }
      } catch {
        // ignore
      }
    }
    const pubBudget = (publishedData as { budgetData?: BudgetData }).budgetData;
    if (pubBudget?.projects && Array.isArray(pubBudget.projects)) {
      const normalized = normalizeProjects(pubBudget.projects);
      projectsRef.current = normalized;
      setProjectsList(normalized);
      if (Array.isArray(pubBudget.tuitionSimulations) && pubBudget.tuitionSimulations.length > 0) {
        const nextRates: Record<number, number> = { 2026: 5.4, 2027: 0.4, 2028: 0.0, 2029: 0.0, 2030: 0.0 };
        pubBudget.tuitionSimulations.forEach((sim) => {
          nextRates[sim.year] = Number(sim.increase) || 0;
        });
        feeRatesRef.current = nextRates;
        setFeeRates(nextRates);
      }
    }
  }, [publishedData, normalizeProjects]);

  // Sync with global custom events, messages, or local storage changes without infinite loops
  useEffect(() => {
    const buildSig = (list: BudgetProject[]) =>
      list
        .map(
          (p) =>
            `${p.id}:${p.title}:${p.isActive}:${p.totalCost ?? p.budget ?? 0}:${p.startYear}:${p.durationYears}:${p.category}:${p.description}:${p.link}:${p.showLink}`
        )
        .join('|');

    const applyIncomingBudget = (incoming?: BudgetData) => {
      if (!incoming) return;
      if (Array.isArray(incoming.projects)) {
        const nextList = normalizeProjects(incoming.projects);
        if (buildSig(projectsRef.current) !== buildSig(nextList)) {
          projectsRef.current = nextList;
          setProjectsList(nextList);
        }
      }
      if (Array.isArray(incoming.tuitionSimulations)) {
        const nextRates: Record<number, number> = { ...feeRatesRef.current };
        let changed = false;
        incoming.tuitionSimulations.forEach((sim: { year: number; increase: number }) => {
          const val = Number(sim.increase) || 0;
          if (nextRates[sim.year] !== val) {
            nextRates[sim.year] = val;
            changed = true;
          }
        });
        if (changed) {
          feeRatesRef.current = nextRates;
          setFeeRates(nextRates);
        }
      }
    };

    const handleUpdate = () => {
      if (!isContentDraftPreview()) return;
      try {
        const saved = window.localStorage.getItem('lfjp-admin-page-data-draft');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.budgetData) {
            applyIncomingBudget(parsed.budgetData as BudgetData);
          }
        }
      } catch {
        // ignore
      }
    };

    const handleCustom = (event: Event) => {
      const customEvt = event as CustomEvent;
      if (customEvt.detail?.source === 'admin_budget_dashboard') {
        return;
      }
      if (customEvt.detail?.source === 'published_sync') {
        hasLocalEditRef.current = false;
      }
      if (customEvt.detail?.budgetData) {
        applyIncomingBudget(customEvt.detail.budgetData as BudgetData);
      }
    };

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === 'lfjp-page-data-update' && event.data?.data?.budgetData) {
        applyIncomingBudget(event.data.data.budgetData as BudgetData);
      }
    };

    window.addEventListener('storage', handleUpdate);
    window.addEventListener('lfjp_page_data_changed', handleCustom);
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('storage', handleUpdate);
      window.removeEventListener('lfjp_page_data_changed', handleCustom);
      window.removeEventListener('message', handleMessage);
    };
  }, [normalizeProjects]);

  // Currency Formatter Helper matching official screenshots (e.g. 688 000 000 FCFA)
  const formatCurrency = useCallback(
    (value: number, curr?: 'XOF' | 'EUR') => {
      const targetCurr = curr || currency;
      if (targetCurr === 'EUR') {
        const eur = Math.round(value / XOF_TO_EUR);
        return `${new Intl.NumberFormat('fr-FR').format(eur)} €`;
      }
      return `${new Intl.NumberFormat('fr-FR').format(Math.round(value))} FCFA`;
    },
    [currency]
  );

  const compactTickFormatter = useCallback(
    (value: number) => {
      if (currency === 'EUR') {
        const eurVal = value / XOF_TO_EUR;
        return `${(eurVal / 1_000).toFixed(0)}k €`;
      }
      return `${(value / 1_000_000).toFixed(0)}M`;
    },
    [currency]
  );

  // Financial Calculations based on official psd-lfjp base capacities
  const baseCapacities: Record<number, number> = useMemo(() => ({
    2026: 43_000_000,
    2027: 37_000_000,
    2028: 62_000_000,
    2029: 54_000_001,
    2030: 54_000_000,
  }), []);

  const computeBudgetSnapshot = useCallback(
    (projects: BudgetProject[], rates: Record<number, number>): BudgetData => {
      const minStart = projects.reduce((min, p) => Math.min(min, p.startYear || 2026), 2026);
      const maxEnd = projects.reduce((max, p) => {
        const s = p.startYear || 2026;
        const d = p.durationYears || 1;
        return Math.max(max, s + d - 1);
      }, 2030);
      const startYear = Math.max(2025, Math.min(2026, minStart));
      const endYear = Math.min(MAX_SELECT_YEAR, Math.max(2030, maxEnd));
      const years = Array.from({ length: endYear - startYear + 1 }, (_, i) => startYear + i);

      let compoundTuition = baseRevenue;
      const timeline = years.map((year) => {
        const baseCap = baseCapacities[year] || 54_000_000;
        const rate = rates[year] || 0;
        compoundTuition = compoundTuition * (1 + rate / 100);
        const feeRevenue = Math.round(compoundTuition - baseRevenue);
        const investmentCapacity = baseCap + feeRevenue;

        let projectCosts = 0;
        projects.forEach((p) => {
          const start = p.startYear || 2026;
          const duration = p.durationYears || 1;
          const end = start + duration - 1;
          if (p.isActive && year >= start && year <= end) {
            projectCosts += Math.round((Number(p.totalCost) || Number(p.budget) || 0) / duration);
          }
        });

        return {
          year,
          capacite: baseCap,
          leviers: feeRevenue,
          recettesTotales: investmentCapacity,
          depenses: projectCosts,
          solde: investmentCapacity - projectCosts,
        };
      });

      const totalInvestment = projects
        .filter((p) => p.isActive)
        .reduce((sum, p) => sum + (Number(p.totalCost) || Number(p.budget) || 0), 0);

      const annualCashFlowTotal = timeline
        .filter((r) => YEARS.includes(r.year))
        .reduce((sum, r) => sum + r.recettesTotales, 0);

      const ANEFE_GRANT = 89_999_998;
      const totalCapacity = annualCashFlowTotal + ANEFE_GRANT;
      const fundingGap = Math.max(0, totalInvestment - totalCapacity);

      let simCompound = baseRevenue;
      const tuitionSimulations = years.map((year) => {
        const rate = rates[year] || 0;
        simCompound = simCompound * (1 + rate / 100);
        return {
          year,
          increase: rate,
          revenue: Math.round(simCompound - baseRevenue),
        };
      });

      const cumulativeTuition = tuitionSimulations.reduce((sum, r) => sum + r.revenue, 0);

      return {
        summaryCards: {
          totalInvestment,
          fundingGap,
          estimatedCapacity: totalCapacity,
        },
        projects,
        financialTimeline: timeline,
        tuitionSimulations,
        projectSchedule: projects.map((p) => {
          const start = p.startYear || 2026;
          const duration = p.durationYears || 1;
          const annualSpend: Record<string, number> = {};
          const spendPerYear = Math.round((Number(p.totalCost) || Number(p.budget) || 0) / duration);
          for (let y = start; y <= start + duration - 1; y++) {
            annualSpend[String(y)] = spendPerYear;
          }
          return {
            project: p.name || p.title,
            start,
            end: start + duration - 1,
            annualSpend,
          };
        }),
        tuitionBaseRevenue: baseRevenue,
        cumulativeTuition,
      };
    },
    [baseRevenue, baseCapacities]
  );

  const persistBudgetSnapshot = useCallback(
    (nextProjects: BudgetProject[], nextRates: Record<number, number>) => {
      if (!isPrivileged || !showEditorControls) return;
      try {
        const updatedBudgetData = computeBudgetSnapshot(nextProjects, nextRates);
        if (typeof window !== 'undefined') {
          const raw = window.localStorage.getItem('lfjp-admin-page-data-draft');
          let current: Record<string, unknown> = publishedData as Record<string, unknown>;
          if (raw) {
            try {
              const parsedRaw = JSON.parse(raw);
              if (parsedRaw && typeof parsedRaw === 'object' && !Array.isArray(parsedRaw)) {
                current = parsedRaw as Record<string, unknown>;
              }
            } catch {
              // keep fallback
            }
          }
          const merged = {
            ...current,
            budgetData: updatedBudgetData,
          };
          window.localStorage.setItem('lfjp-admin-page-data-draft', JSON.stringify(merged));
          markLocalDraftDirty();
          window.dispatchEvent(
            new CustomEvent('lfjp_page_data_changed', {
              detail: { budgetData: updatedBudgetData, source: 'admin_budget_dashboard' },
            })
          );
          window.dispatchEvent(new Event('storage'));

          if (window.parent && window.parent !== window) {
            try {
              window.parent.postMessage(
                { type: 'lfjp_budget_data_updated', budgetData: updatedBudgetData, source: 'admin_budget_dashboard' },
                window.location.origin
              );
              window.parent.dispatchEvent(
                new CustomEvent('lfjp_page_data_changed', {
                  detail: { budgetData: updatedBudgetData, source: 'admin_budget_dashboard' },
                })
              );
            } catch {
              // ignore cross-origin/frame errors
            }
          }
        }
        if (onDataChange) {
          onDataChange(updatedBudgetData);
        }
      } catch (err) {
        console.error('Error saving budget draft:', err);
      }
    },
    [isPrivileged, showEditorControls, computeBudgetSnapshot, onDataChange, publishedData]
  );

  const commitProjectListChange = useCallback(
    (updater: (prev: BudgetProject[]) => BudgetProject[]) => {
      hasLocalEditRef.current = true;
      const nextList = updater(projectsRef.current);
      projectsRef.current = nextList;
      setProjectsList(nextList);
      persistBudgetSnapshot(nextList, feeRatesRef.current);
    },
    [persistBudgetSnapshot]
  );

  // Project Handlers (persist synchronously so deploy button never reads stale draft)
  const toggleProject = useCallback(
    (id: string) => {
      commitProjectListChange((prev) =>
        prev.map((p) => (p.id === id ? { ...p, isActive: !p.isActive } : p))
      );
    },
    [commitProjectListChange]
  );

  const updateProjectCost = useCallback(
    (id: string, newCost: number) => {
      commitProjectListChange((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const val = Number.isFinite(newCost) ? Math.max(0, newCost) : 0;
          const vMin = DEFAULT_SLIDER_MIN;
          const vMax = Math.max(DEFAULT_SLIDER_MAX, Number(p.variableMax) || 0, val);
          return {
            ...p,
            totalCost: val,
            budget: val,
            variableMin: vMin,
            variableMax: vMax,
          };
        })
      );
    },
    [commitProjectListChange]
  );

  const updateProjectCategory = useCallback(
    (id: string, newCategory: 'equipment' | 'infra' | 'land') => {
      const colorMap: Record<'equipment' | 'infra' | 'land', string> = {
        equipment: 'from-sky-100 to-sky-50',
        infra: 'from-blue-100 to-indigo-50',
        land: 'from-lime-100 to-emerald-50',
      };
      commitProjectListChange((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, category: newCategory, color: colorMap[newCategory] || p.color } : p
        )
      );
    },
    [commitProjectListChange]
  );

  const updateProjectPeriod = useCallback(
    (id: string, startYear: number, endYear: number) => {
      const s = Math.max(2025, Math.min(MAX_SELECT_YEAR, startYear));
      const e = Math.max(s, Math.min(MAX_SELECT_YEAR, endYear));
      const duration = e - s + 1;
      commitProjectListChange((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
                ...p,
                startYear: s,
                durationYears: duration,
                period: `${s}${duration > 1 ? ` – ${e}` : ''}`,
              }
            : p
        )
      );
    },
    [commitProjectListChange]
  );

  const handleCalendarCellClick = useCallback(
    (project: BudgetProject, year: number) => {
      const currentStart = project.startYear || 2026;
      const currentEnd = currentStart + (project.durationYears || 1) - 1;

      let nextStart = currentStart;
      let nextEnd = currentEnd;

      if (year < currentStart) {
        nextStart = year;
      } else if (year > currentEnd) {
        nextEnd = year;
      } else if (year === currentStart && currentStart < currentEnd) {
        nextStart = currentStart + 1;
      } else if (year === currentEnd && currentEnd > currentStart) {
        nextEnd = currentEnd - 1;
      } else {
        toggleProject(project.id);
        return;
      }

      updateProjectPeriod(project.id, nextStart, nextEnd);
    },
    [toggleProject, updateProjectPeriod]
  );

  const handleRateChange = useCallback(
    (year: number, rate: number) => {
      hasLocalEditRef.current = true;
      const nextRates = {
        ...feeRatesRef.current,
        [year]: rate,
      };
      feeRatesRef.current = nextRates;
      setFeeRates(nextRates);
      persistBudgetSnapshot(projectsRef.current, nextRates);
    },
    [persistBudgetSnapshot]
  );

  const toggleProjectLinkVisibility = useCallback(
    (id: string) => {
      commitProjectListChange((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const currentShow = p.showLink !== false;
          const updatedLink = p.link && p.link.trim() ? p.link : getProjectDetailLink(p);
          return { ...p, showLink: !currentShow, link: updatedLink };
        })
      );
    },
    [commitProjectListChange]
  );

  const openAddProjectModal = useCallback(() => {
    const newId = `proj-${Date.now()}`;
    const newProject: BudgetProject = {
      id: newId,
      title: '',
      name: '',
      category: 'infra',
      description: '',
      period: '2026 – 2027',
      budget: 50_000_000,
      totalCost: 50_000_000,
      startYear: 2026,
      durationYears: 2,
      isActive: true,
      isVariable: true,
      variableMin: DEFAULT_SLIDER_MIN,
      variableMax: DEFAULT_SLIDER_MAX,
      color: 'from-blue-100 to-indigo-50',
      link: '/projets/nouveau-projet',
      showLink: true,
    };
    setModalCostDraft(null);
    setEditingProject(newProject);
    setIsAddingNew(true);
  }, []);

  const openEditProjectModal = useCallback((project: BudgetProject) => {
    const effectiveLink = project.link && project.link.trim() ? project.link.trim() : getProjectDetailLink(project);
    setModalCostDraft(null);
    setEditingProject({
      ...project,
      link: effectiveLink,
      showLink: project.showLink !== false,
    });
    setIsAddingNew(false);
  }, []);

  const saveModalProject = useCallback((projectToSave: BudgetProject) => {
    const s = Math.max(2025, Math.min(MAX_SELECT_YEAR, projectToSave.startYear || 2026));
    const duration = Math.max(1, projectToSave.durationYears || 1);
    const e = Math.min(MAX_SELECT_YEAR, s + duration - 1);
    const finalDuration = e - s + 1;
    const periodStr = `${s}${finalDuration > 1 ? ` – ${e}` : ''}`;
    const budgetVal = Math.max(0, Number(projectToSave.totalCost ?? projectToSave.budget ?? 0) || 0);

    const colorMap: Record<'equipment' | 'infra' | 'land', string> = {
      equipment: 'from-sky-100 to-sky-50',
      infra: 'from-blue-100 to-indigo-50',
      land: 'from-lime-100 to-emerald-50',
    };
    const cat = projectToSave.category || 'infra';
    const finalTitle = (projectToSave.title || projectToSave.name || '').trim() || 'Nouveau projet';
    const finalLink = projectToSave.link && projectToSave.link.trim()
      ? projectToSave.link.trim()
      : getProjectDetailLink({ id: projectToSave.id, title: finalTitle });

    const normalized: BudgetProject = {
      ...projectToSave,
      id: projectToSave.id || `proj-${Date.now()}`,
      title: finalTitle,
      name: finalTitle,
      category: cat,
      color: colorMap[cat] || 'from-blue-100 to-indigo-50',
      startYear: s,
      durationYears: finalDuration,
      period: periodStr,
      budget: budgetVal,
      totalCost: budgetVal,
      isVariable: true,
      variableMin: DEFAULT_SLIDER_MIN,
      variableMax: Math.max(DEFAULT_SLIDER_MAX, Number(projectToSave.variableMax) || 0, budgetVal),
      isActive: projectToSave.isActive ?? true,
      link: finalLink,
      showLink: projectToSave.showLink !== false,
    };

    const prev = projectsRef.current;
    const exists = prev.some((p) => p.id === normalized.id);
    const nextList = exists
      ? prev.map((p) => (p.id === normalized.id ? normalized : p))
      : [...prev, normalized];

    hasLocalEditRef.current = true;
    projectsRef.current = nextList;
    setProjectsList(nextList);
    setCostInputDrafts((prevDrafts) => {
      if (!(normalized.id in prevDrafts)) return prevDrafts;
      const copy = { ...prevDrafts };
      delete copy[normalized.id];
      return copy;
    });
    setModalCostDraft(null);
    setEditingProject(null);
    setIsAddingNew(false);
    persistBudgetSnapshot(nextList, feeRatesRef.current);
    toast.success(exists ? `Projet « ${finalTitle} » mis à jour.` : `Projet « ${finalTitle} » ajouté au budget.`);
  }, [persistBudgetSnapshot]);

  const handleDeleteProject = useCallback((id: string) => {
    hasLocalEditRef.current = true;
    const nextList = projectsRef.current.filter((p) => p.id !== id);
    projectsRef.current = nextList;
    setProjectsList(nextList);
    if (editingProject?.id === id) {
      setEditingProject(null);
      setModalCostDraft(null);
    }
    persistBudgetSnapshot(nextList, feeRatesRef.current);
    toast.success('Projet supprimé du budget.');
  }, [editingProject, persistBudgetSnapshot]);

  const calendarYears = useMemo(() => {
    const minStart = projectsList.reduce((min, p) => Math.min(min, p.startYear || 2026), 2026);
    const maxEnd = projectsList.reduce((max, p) => {
      const s = p.startYear || 2026;
      const d = p.durationYears || 1;
      return Math.max(max, s + d - 1);
    }, 2030);
    const startYear = Math.max(2025, Math.min(2026, minStart));
    const endYear = Math.min(MAX_SELECT_YEAR, Math.max(2030, maxEnd));
    const count = endYear - startYear + 1;
    return Array.from({ length: count }, (_, i) => startYear + i);
  }, [projectsList]);

  const selectableYears = useMemo(() => {
    const maxCal = calendarYears[calendarYears.length - 1] || 2030;
    const modalEnd = editingProject
      ? (editingProject.startYear || 2026) + (editingProject.durationYears || 1) - 1
      : 2030;
    const maxOpt = Math.min(MAX_SELECT_YEAR, Math.max(2035, maxCal + 5, modalEnd + 2));
    return Array.from({ length: maxOpt - 2025 + 1 }, (_, i) => 2025 + i);
  }, [calendarYears, editingProject]);

  const firstCalendarYear = calendarYears[0] ?? 2026;
  const lastCalendarYear = calendarYears[calendarYears.length - 1] ?? 2030;
  const calendarSpanLabel = `${firstCalendarYear}–${lastCalendarYear}`;

  const financialData = useMemo(() => {
    let accumulatedBalance = 0;
    let compoundTuition = baseRevenue;

    const timeline = calendarYears.map((year) => {
      const baseCap = baseCapacities[year] || 54_000_000;
      const rate = feeRates[year] || 0;
      compoundTuition = compoundTuition * (1 + rate / 100);
      const feeRevenue = Math.round(compoundTuition - baseRevenue);
      const investmentCapacity = baseCap + feeRevenue;

      let projectCosts = 0;
      const activeProjectNames: string[] = [];

      projectsList.forEach((p) => {
        const start = p.startYear || 2026;
        const duration = p.durationYears || 1;
        const end = start + duration - 1;
        if (p.isActive && year >= start && year <= end) {
          const annualCost = Math.round((Number(p.totalCost) || Number(p.budget) || 0) / duration);
          projectCosts += annualCost;
          activeProjectNames.push(p.name || p.title);
        }
      });

      const balance = investmentCapacity - projectCosts;
      accumulatedBalance += balance;

      return {
        year,
        label: year.toString(),
        baseCapacity: baseCap,
        feeRevenue,
        investmentCapacity,
        projectCosts,
        balance,
        accumulatedBalance,
        activeProjects: activeProjectNames,
      };
    });

    const totalInvestment = projectsList
      .filter((p) => p.isActive)
      .reduce((sum, p) => sum + (Number(p.totalCost) || Number(p.budget) || 0), 0);

    // Cumul des flux annuels d'exploitation (socle LFJP + leviers écolages) pour le plan stratégique 2026–2030
    const annualCashFlowTotal = timeline
      .filter((r) => YEARS.includes(r.year))
      .reduce((sum, r) => sum + r.investmentCapacity, 0);

    const timelineReceiptsTotal = timeline.reduce((sum, r) => sum + r.investmentCapacity, 0);
    const timelineExpensesTotal = timeline.reduce((sum, r) => sum + r.projectCosts, 0);

    // Dotation & subvention officielle ANEFE + réserves foncières (alignement officiel Netlify : 685 139 418 FCFA)
    const ANEFE_GRANT = 89_999_998;
    const totalCapacity = annualCashFlowTotal + ANEFE_GRANT;

    // Manque à gagner / besoin net de financement à combler à l'horizon 2030
    const fundingGap = Math.max(0, totalInvestment - totalCapacity);
    const yearsWithDeficit = timeline.filter((r) => r.balance < 0).length;

    return {
      timeline,
      annualCashFlowTotal,
      timelineReceiptsTotal,
      timelineExpensesTotal,
      ANEFE_GRANT,
      totalInvestment,
      totalCapacity,
      fundingGap,
      yearsWithDeficit,
    };
  }, [projectsList, feeRates, baseRevenue, baseCapacities, calendarYears]);

  const tuitionSimulationRows = useMemo(() => {
    let compound = baseRevenue;
    return calendarYears.map((year) => {
      const rate = feeRates[year] || 0;
      compound = compound * (1 + rate / 100);
      const extraRevenue = Math.round(compound - baseRevenue);
      return {
        year,
        rate,
        extraRevenue,
      };
    });
  }, [baseRevenue, feeRates, calendarYears]);

  const cumulativeTuitionExtra = useMemo(() => {
    return tuitionSimulationRows.reduce((sum, r) => sum + r.extraRevenue, 0);
  }, [tuitionSimulationRows]);

  if (!isPrivileged || !showEditorControls) {
    return null;
  }

  return (
    <div
      id="admin-budget-dashboard"
      data-currency={currency}
      className="w-full max-w-full overflow-x-hidden min-w-0 font-raleway text-slate-800 space-y-6"
    >
      {/* Top Action Bar without 'LFJP Invest' and without '630 élèves' */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-200 gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">
            Modulation des investissements {calendarSpanLabel}
          </span>
          <span className="text-xs text-slate-400 hidden sm:inline">•</span>
          <span className="text-xs text-emerald-700 font-semibold bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
            Données officielles LFJP
          </span>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Currency Toggle */}
          <button
            type="button"
            onClick={() => setCurrency((curr) => (curr === 'XOF' ? 'EUR' : 'XOF'))}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 transition-colors border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer"
            title="Changer la devise (FCFA / EUR)"
          >
            {currency === 'XOF' ? (
              <Coins className="w-4 h-4 text-blue-600" />
            ) : (
              <Euro className="w-4 h-4 text-emerald-600" />
            )}
            <span>{currency === 'XOF' ? 'FCFA' : 'EUR'}</span>
          </button>
        </div>
      </div>

      {/* 3 Executive Summary KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
        {/* Total Investment */}
        <div
          className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-xs transition hover:shadow-md min-w-0"
          data-summary-field="totalInvestment"
        >
          <div className="flex justify-between items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider mb-1">
                Investissement Total
              </p>
              <p
                className="text-lg sm:text-xl xl:text-2xl font-bold font-playfair text-slate-900 tracking-tight whitespace-nowrap"
                data-currency-amount={financialData.totalInvestment}
              >
                {formatCurrency(financialData.totalInvestment)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 font-medium">
                {projectsList.filter((p) => p.isActive).length} projets actifs programmés
              </p>
            </div>
            <div className="p-1.5 bg-blue-50 rounded-lg text-blue-600 border border-blue-100 shrink-0">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
        </div>

        {/* Funding Gap */}
        <div
          className={`p-3.5 sm:p-4 rounded-xl border shadow-xs transition hover:shadow-md min-w-0 ${
            financialData.fundingGap > 0
              ? 'bg-white border-red-200 ring-1 ring-red-50'
              : 'bg-white border-emerald-200 ring-1 ring-emerald-50'
          }`}
          data-summary-field="fundingGap"
        >
          <div className="flex justify-between items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider mb-1">
                Manque à gagner (Fin {lastCalendarYear})
              </p>
              <p
                className={`text-lg sm:text-xl xl:text-2xl font-bold font-playfair tracking-tight whitespace-nowrap ${
                  financialData.fundingGap > 0 ? 'text-red-600' : 'text-emerald-600'
                }`}
                data-currency-amount={financialData.fundingGap}
              >
                {formatCurrency(financialData.fundingGap)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 font-medium">
                {financialData.fundingGap > 0
                  ? 'Besoin net de financement à combler'
                  : 'Capacité d’autofinancement excédentaire'}
              </p>
            </div>
            <div
              className={`p-1.5 rounded-lg border shrink-0 ${
                financialData.fundingGap > 0
                  ? 'bg-red-50 text-red-600 border-red-100'
                  : 'bg-emerald-50 text-emerald-600 border-emerald-100'
              }`}
            >
              {financialData.fundingGap > 0 ? (
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              )}
            </div>
          </div>
        </div>

        {/* Total Capacity */}
        <div
          className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-xs transition hover:shadow-md min-w-0"
          data-summary-field="estimatedCapacity"
        >
          <div className="flex justify-between items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider mb-1">
                Capacité Totale
              </p>
              <p
                className="text-lg sm:text-xl xl:text-2xl font-bold font-playfair text-emerald-600 tracking-tight whitespace-nowrap"
                data-currency-amount={financialData.totalCapacity}
              >
                {formatCurrency(financialData.totalCapacity)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1 font-medium">
                Inclut budget base + ANEFE + % Écolages
              </p>
            </div>
            <div className="p-1.5 bg-emerald-50 rounded-lg text-emerald-600 border border-emerald-100 shrink-0">
              <Wallet className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>

      {/* 3 Columns Layout: Projects (col-3), Financial Analysis (col-6), Funding / Tuition (col-3) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start w-full min-w-0">
        {/* ===================== COLUMN 1 : PROJETS (XL:COL-SPAN-3) ===================== */}
        <div className="xl:col-span-3 space-y-4 min-w-0 w-full">
          <div className="flex items-center justify-between gap-1.5 pb-1">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-1 min-w-0 shrink-0">
              <FolderKanban className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Projets ({projectsList.length})</span>
            </h2>
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                {projectsList.filter((p) => p.isActive).length} actifs
              </span>
              <button
                type="button"
                onClick={openAddProjectModal}
                className="inline-flex items-center gap-1 h-5 px-1.5 text-[10px] font-bold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
                title="Ajouter un nouveau projet d’investissement"
              >
                <Plus className="w-2.5 h-2.5 stroke-[2.5]" />
                <span>Ajouter</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-3.5">
            {projectsList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-5 text-center space-y-2">
                <p className="text-xs font-medium text-slate-600">
                  Aucun projet d&apos;investissement configuré.
                </p>
                <button
                  type="button"
                  onClick={openAddProjectModal}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter un projet</span>
                </button>
              </div>
            ) : projectsList.map((project) => {
              const startY = project.startYear || 2026;
              const durationY = project.durationYears || 1;
              const endY = startY + durationY - 1;
              const rawProjectCost = project.totalCost ?? project.budget ?? 0;
              const currentCost = Number.isFinite(Number(rawProjectCost)) ? Math.max(0, Number(rawProjectCost)) : 0;
              const sliderMin = DEFAULT_SLIDER_MIN;
              const sliderMax = Math.max(DEFAULT_SLIDER_MAX, Number(project.variableMax) || 0, currentCost);
              const effectiveLink = project.link && project.link.trim() ? project.link.trim() : getProjectDetailLink(project);
              const isLinkShown = project.showLink !== false;

              return (
                <div
                  key={project.id}
                  data-project-id={project.id}
                  className={`p-3 sm:p-3.5 rounded-xl border transition-all duration-200 ${
                    project.isActive
                      ? 'bg-white border-slate-200 shadow-xs'
                      : 'bg-slate-50/80 border-slate-200 opacity-70'
                  }`}
                >
                  {/* Top Row: Mini Icon + Title & actions + Ultra-compact Switch */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <div
                        className={`w-5 h-5 rounded flex items-center justify-center shrink-0 ${
                          project.isActive ? 'bg-slate-100 text-slate-700' : 'bg-slate-200 text-slate-400'
                        }`}
                      >
                        {getProjectIcon(project.id, project.title, 'w-2.5 h-2.5')}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1 flex-wrap">
                          <h3 className="font-bold text-slate-800 text-xs sm:text-[13px] leading-tight">
                            {project.name || project.title}
                          </h3>
                          <button
                            type="button"
                            onClick={() => openEditProjectModal(project)}
                            className="text-slate-400 hover:text-blue-600 p-0.5 rounded transition cursor-pointer"
                            title="Modifier ce projet"
                          >
                            <Pencil className="w-2.5 h-2.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProject(project.id)}
                            className="text-slate-400 hover:text-red-600 p-0.5 rounded transition cursor-pointer"
                            title="Supprimer ce projet"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Compact toggle switch cocher / décocher (non-rebounding button) */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={project.isActive}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleProject(project.id);
                      }}
                      className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors duration-200 ease-in-out focus:outline-hidden ${
                        project.isActive ? 'bg-blue-600' : 'bg-slate-300'
                      }`}
                      title={project.isActive ? 'Projet actif (cliquer pour décocher)' : 'Projet inactif (cliquer pour cocher)'}
                    >
                      <span
                        className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                          project.isActive ? 'translate-x-3' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <p className="text-xs text-slate-500 mb-3 line-clamp-2">
                    {project.description}
                  </p>

                  {/* Period Start & End with floating labels */}
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div className="relative">
                      <label className="absolute -top-2 left-2 bg-white px-1 text-[10px] font-medium text-slate-500 z-10">
                        Début
                      </label>
                      <select
                        value={startY}
                        disabled={!project.isActive}
                        onChange={(e) => {
                          const newStart = Number(e.target.value);
                          updateProjectPeriod(project.id, newStart, Math.max(newStart, endY));
                        }}
                        className="w-full px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100 disabled:text-slate-400 cursor-pointer"
                      >
                        {selectableYears.map((y) => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                    </div>

                    <div className="relative">
                      <label className="absolute -top-2 left-2 bg-white px-1 text-[10px] font-medium text-slate-500 z-10">
                        Fin
                      </label>
                      <select
                        value={endY}
                        disabled={!project.isActive}
                        onChange={(e) => {
                          const newEnd = Number(e.target.value);
                          updateProjectPeriod(project.id, Math.min(startY, newEnd), newEnd);
                        }}
                        className="w-full px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100 disabled:text-slate-400 cursor-pointer"
                      >
                        {selectableYears.filter((y) => y >= startY).map((y) => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Budget Allocation: Slider for variable, total cost for fixed */}
                  {project.isVariable ? (
                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      <div className="flex justify-between items-center gap-2 text-xs">
                        <span className="text-slate-500 font-medium whitespace-nowrap">Budget alloué :</span>
                        <div className="flex items-center gap-1 font-mono font-bold text-slate-800">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={
                              costInputDrafts[project.id] !== undefined
                                ? costInputDrafts[project.id]
                                : String(currentCost)
                            }
                            disabled={!project.isActive}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setCostInputDrafts((prev) => ({ ...prev, [project.id]: raw }));
                              if (raw.trim() === '') {
                                return;
                              }
                              const parsed = Number(raw);
                              if (Number.isFinite(parsed)) {
                                updateProjectCost(project.id, Math.max(0, parsed));
                              }
                            }}
                            onBlur={() => {
                              const draftVal = costInputDrafts[project.id];
                              if (draftVal !== undefined && draftVal.trim() === '') {
                                updateProjectCost(project.id, 0);
                              }
                              setCostInputDrafts((prev) => {
                                if (!(project.id in prev)) return prev;
                                const copy = { ...prev };
                                delete copy[project.id];
                                return copy;
                              });
                            }}
                            aria-label={`Budget alloué (FCFA) pour ${project.name || project.title}`}
                            className="w-28 sm:w-32 px-2 py-0.5 text-xs font-mono font-bold text-blue-700 bg-blue-50/60 border border-blue-200 rounded text-right focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                            title="Saisir librement le montant exact en FCFA (sans plafond)"
                          />
                          <span className="text-[10px] text-slate-500 font-bold">FCFA</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={sliderMin}
                        max={sliderMax}
                        step={sliderMax > 1_000_000_000 ? 5_000_000 : 1_000_000}
                        value={currentCost}
                        disabled={!project.isActive}
                        onChange={(e) => {
                          setCostInputDrafts((prev) => {
                            if (!(project.id in prev)) return prev;
                            const copy = { ...prev };
                            delete copy[project.id];
                            return copy;
                          });
                          updateProjectCost(project.id, Number(e.target.value));
                        }}
                        aria-label={`Curseur budget pour ${project.name || project.title}`}
                        className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600 disabled:opacity-50"
                      />
                      <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                        <span>{formatCurrency(sliderMin)}</span>
                        <span>{formatCurrency(sliderMax)}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-between items-center text-xs pt-2 border-t border-slate-100">
                      <span className="text-slate-500 font-medium">Coût total :</span>
                      <span className="font-mono font-bold text-slate-800">{formatCurrency(currentCost)}</span>
                    </div>
                  )}

                  <div className="mt-2.5 pt-2 border-t border-slate-100/70 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleProjectLinkVisibility(project.id)}
                      className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-md transition cursor-pointer ${
                        isLinkShown
                          ? 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                          : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                      title={isLinkShown ? "Lien visible (cliquer pour masquer)" : "Lien masqué (cliquer pour afficher)"}
                    >
                      {isLinkShown ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      <span>{isLinkShown ? 'Lien affiché' : 'Lien masqué'}</span>
                    </button>

                    {isLinkShown ? (
                      <Link
                        to={effectiveLink}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                        title="Consulter la fiche détaillée du projet"
                      >
                        Consulter la fiche détaillée
                        <ArrowUpRight className="w-3 h-3" />
                      </Link>
                    ) : (
                      <span className="text-[10px] text-slate-400 italic">
                        Fiche masquée sur le site
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ===================== COLUMN 2 : ANALYSE FINANCIÈRE (XL:COL-SPAN-6) ===================== */}
        <div className="xl:col-span-6 space-y-6 min-w-0 w-full overflow-hidden">
          <div className="flex items-center justify-between pb-1">
            <h2 className="text-base sm:text-lg font-bold text-slate-800 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-slate-400 shrink-0" />
              Analyse Financière
            </h2>
            <span className="text-xs font-semibold text-slate-500 hidden sm:inline tabular-nums">
              Exercices {calendarYears[0]}–{calendarYears[calendarYears.length - 1]} (Capacité {compactTickFormatter(financialData.totalCapacity)} vs Dépenses {compactTickFormatter(financialData.totalInvestment)})
            </span>
          </div>

          {/* 1. BarChart : Flux de trésorerie prévisionnel (Dépenses projets 2026–2030) */}
          <CashflowBarChartCard
            data={financialData.timeline.map((row) => ({
              year: row.year,
              depensesXOF: row.projectCosts,
            }))}
            currency={currency}
            formatCurrency={formatCurrency}
          />

          {/* 2. Table : Trésorerie Annuelle */}
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100 bg-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-800 text-sm">Trésorerie Annuelle</h3>
                <p className="text-xs text-slate-400">Recettes, dépenses et soldes annuels</p>
              </div>
              <div className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shrink-0">
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left border-collapse">
                <thead className="bg-slate-50 text-slate-500 font-semibold uppercase text-[10px] tracking-wider border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3">Année</th>
                    <th className="px-4 py-3 text-right">Capacité (Base)</th>
                    <th className="px-4 py-3 text-right text-orange-600">Levier Écolages</th>
                    <th className="px-4 py-3 text-right font-bold text-slate-700">Recettes Totales</th>
                    <th className="px-4 py-3 text-right text-red-500">Dépenses Projets</th>
                    <th className="px-4 py-3 text-right">Solde</th>
                    <th className="px-4 py-3 text-right">Cumul</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {financialData.timeline.map((row) => (
                    <tr
                      key={row.year}
                      className="hover:bg-slate-50/80 transition-colors"
                      data-budget-year={row.year}
                    >
                      <td className="px-4 py-3 font-bold text-slate-800 whitespace-nowrap">{row.label}</td>
                      <td className="px-4 py-3 text-right text-slate-600 whitespace-nowrap">
                        {formatCurrency(row.baseCapacity)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${
                          row.feeRevenue < 0 ? 'text-red-500' : 'text-orange-600'
                        }`}
                      >
                        {row.feeRevenue > 0 ? '+' : ''}
                        {formatCurrency(row.feeRevenue)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900 whitespace-nowrap">
                        {formatCurrency(row.investmentCapacity)}
                      </td>
                      <td className="px-4 py-3 text-right text-red-500 font-semibold whitespace-nowrap">
                        {formatCurrency(row.projectCosts)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold whitespace-nowrap ${
                          row.balance >= 0 ? 'text-emerald-600' : 'text-red-500'
                        }`}
                      >
                        {formatCurrency(row.balance)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${
                          row.accumulatedBalance >= 0 ? 'text-slate-600' : 'text-red-500'
                        }`}
                      >
                        {formatCurrency(row.accumulatedBalance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 border-t-2 border-slate-200 text-xs font-semibold tabular-nums">
                  <tr>
                    <td className="px-4 py-2.5 font-bold text-slate-800">Sous-total Trésorerie</td>
                    <td className="px-4 py-2.5 text-right text-slate-700 whitespace-nowrap">
                      {formatCurrency(financialData.timeline.reduce((s, r) => s + r.baseCapacity, 0))}
                    </td>
                    <td className="px-4 py-2.5 text-right text-orange-600 font-bold whitespace-nowrap">
                      +{formatCurrency(financialData.timeline.reduce((s, r) => s + r.feeRevenue, 0))}
                    </td>
                    <td className="px-4 py-2.5 text-right font-extrabold text-slate-900 whitespace-nowrap">
                      {formatCurrency(financialData.timelineReceiptsTotal)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-red-500 font-extrabold whitespace-nowrap">
                      {formatCurrency(financialData.timelineExpensesTotal)}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-bold whitespace-nowrap ${
                        financialData.timelineReceiptsTotal - financialData.timelineExpensesTotal >= 0
                          ? 'text-emerald-600'
                          : 'text-red-600'
                      }`}
                    >
                      {formatCurrency(financialData.timelineReceiptsTotal - financialData.timelineExpensesTotal)}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-semibold whitespace-nowrap ${
                        (financialData.timeline[financialData.timeline.length - 1]?.accumulatedBalance ?? 0) >= 0
                          ? 'text-emerald-600'
                          : 'text-slate-600'
                      }`}
                    >
                      {formatCurrency(financialData.timeline[financialData.timeline.length - 1]?.accumulatedBalance ?? 0)}
                    </td>
                  </tr>
                  <tr className="bg-emerald-50/50 text-emerald-900">
                    <td colSpan={3} className="px-4 py-2 font-bold text-emerald-800">
                      + Dotation &amp; Subvention ANEFE / Réserves foncières
                    </td>
                    <td className="px-4 py-2 text-right font-extrabold text-emerald-700 whitespace-nowrap">
                      +{formatCurrency(financialData.ANEFE_GRANT)}
                    </td>
                    <td className="px-4 py-2 text-right text-xs text-slate-500 whitespace-nowrap">
                      Capacité totale : {formatCurrency(financialData.totalCapacity)}
                    </td>
                    <td className="px-4 py-2 text-right font-extrabold text-emerald-700 whitespace-nowrap">
                      +{formatCurrency(financialData.ANEFE_GRANT)}
                    </td>
                    <td className="px-4 py-2 text-right font-extrabold text-emerald-700 whitespace-nowrap">
                      +{formatCurrency(financialData.ANEFE_GRANT)}
                    </td>
                  </tr>
                  <tr className="bg-slate-100/90 text-slate-900 font-bold">
                    <td colSpan={3} className="px-4 py-2.5 uppercase tracking-wider text-[11px] text-slate-700">
                      Bilan Net à l&apos;horizon {lastCalendarYear} (Besoin de Financement Résiduel)
                    </td>
                    <td className="px-4 py-2.5 text-right font-extrabold text-emerald-700 whitespace-nowrap">
                      {formatCurrency(financialData.totalCapacity)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-extrabold text-blue-600 whitespace-nowrap">
                      {formatCurrency(financialData.totalInvestment)}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-extrabold whitespace-nowrap ${
                        financialData.totalCapacity >= financialData.totalInvestment
                          ? 'text-emerald-600'
                          : 'text-red-600'
                      }`}
                    >
                      {financialData.totalCapacity >= financialData.totalInvestment
                        ? `+${formatCurrency(financialData.totalCapacity - financialData.totalInvestment)}`
                        : `-${formatCurrency(financialData.fundingGap)}`}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-extrabold whitespace-nowrap ${
                        financialData.totalCapacity >= financialData.totalInvestment
                          ? 'text-emerald-600'
                          : 'text-red-600'
                      }`}
                    >
                      {financialData.totalCapacity >= financialData.totalInvestment
                        ? `+${formatCurrency(financialData.totalCapacity - financialData.totalInvestment)}`
                        : `-${formatCurrency(financialData.fundingGap)}`}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* 3. Interactive Expense Schedule Table */}
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-indigo-600" />
                <h3 className="font-bold text-slate-800 text-sm">
                  Calendrier des Dépenses Interactif ({currency === 'XOF' ? 'FCFA' : 'EUR'})
                </h3>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-slate-500 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-full font-medium">
                <MousePointerClick className="w-3 h-3 text-indigo-500" />
                <span>Cliquez sur les cases pour modifier</span>
              </div>
            </div>

            <div className="space-y-3">
              {/* Header row: wide project column + flexible year grid */}
              <div className="hidden sm:grid sm:grid-cols-[minmax(160px,200px)_1fr] items-center gap-3 pb-1.5 border-b border-slate-100">
                <span className="text-xs font-semibold text-slate-500">Projet</span>
                <div
                  className="grid gap-1.5 text-center"
                  style={{ gridTemplateColumns: `repeat(${calendarYears.length}, minmax(0, 1fr))` }}
                >
                  {calendarYears.map((y) => (
                    <div key={y} className="text-xs font-bold text-slate-600 bg-slate-100/80 py-1 rounded tabular-nums">
                      {y}
                    </div>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {projectsList.map((project) => {
                  const start = project.startYear || 2026;
                  const duration = project.durationYears || 1;
                  const end = start + duration - 1;
                  const cost = Number(project.totalCost) || Number(project.budget) || 0;
                  const annualSpend = duration > 0 ? Math.round(cost / duration) : cost;

                  return (
                    <div
                      key={project.id}
                      className={`grid grid-cols-1 sm:grid-cols-[minmax(160px,200px)_1fr] items-center gap-2 sm:gap-3 py-2 transition-opacity ${
                        project.isActive ? 'opacity-100' : 'opacity-50 hover:opacity-75'
                      }`}
                    >
                      <div className="flex items-start gap-2 min-w-[160px] max-w-[200px] sm:max-w-none">
                        <div
                          className={`mt-1 w-2 h-2 rounded-full shrink-0 ${project.isActive ? 'bg-emerald-500' : 'bg-slate-300'}`}
                        />
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-slate-800 whitespace-normal leading-tight break-words block">
                            {project.name || project.title}
                          </span>
                          {!project.isActive && (
                            <span className="text-[10px] text-slate-400 italic">Inactif</span>
                          )}
                        </div>
                      </div>

                      <div
                        className="grid gap-1.5 min-h-[32px] bg-slate-50 rounded-md p-1 border border-slate-100"
                        style={{ gridTemplateColumns: `repeat(${calendarYears.length}, minmax(0, 1fr))` }}
                      >
                        {calendarYears.map((y) => {
                          const isActiveYear = project.isActive && y >= start && y <= end;
                          let cellBg = 'bg-blue-500';
                          if (project.category === 'equipment') cellBg = 'bg-orange-500';
                          if (project.category === 'land') cellBg = 'bg-emerald-600';

                          return (
                            <div
                              key={y}
                              onClick={() => handleCalendarCellClick(project, y)}
                              style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
                              className={`relative flex items-center justify-center px-1 py-1 text-[10px] font-bold tabular-nums rounded cursor-pointer transition-all [print-color-adjust:exact] ${
                                isActiveYear
                                  ? `${cellBg} text-white shadow-xs hover:brightness-110`
                                  : 'hover:bg-slate-200/70 text-slate-300'
                              }`}
                              title={`${project.name || project.title} (${y}) : ${
                                isActiveYear ? formatCurrency(annualSpend) : 'Cliquer pour activer'
                              }`}
                            >
                              {isActiveYear ? compactTickFormatter(annualSpend) : '·'}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/90 p-3 space-y-2">
                <p className="text-xs font-bold text-slate-800">
                  Total annuel (tous les projets)
                </p>
                <div
                  className="grid gap-1.5 text-center"
                  style={{ gridTemplateColumns: `repeat(${financialData.timeline.length}, minmax(0, 1fr))` }}
                >
                  {financialData.timeline.map((row) => (
                    <div
                      key={row.year}
                      className="p-2 rounded-lg bg-white border border-slate-200/80 shadow-2xs"
                    >
                      <span className="block text-[10px] font-semibold text-slate-500 tabular-nums">
                        {row.year}
                      </span>
                      <span className="block text-xs font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                        {compactTickFormatter(row.projectCosts)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ===================== COLUMN 3 : FINANCEMENT & ÉCOLAGES (XL:COL-SPAN-3) ===================== */}
        <div className="xl:col-span-3 min-w-0 w-full sticky top-20">
          <div className="space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-slate-800 flex items-center gap-1.5">
              <PiggyBank className="w-4 h-4 text-slate-400 shrink-0" />
              Financement & Écolages
            </h2>

            {/* Simulation Ecolages Card */}
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 overflow-hidden flex flex-col">
              <div className="p-4 bg-gradient-to-r from-amber-50 to-orange-50 border-b border-orange-100">
                <div className="flex items-center gap-2 mb-1">
                  <div className="p-1 bg-orange-100 text-orange-600 rounded-md shrink-0">
                    <Coins className="w-3.5 h-3.5" />
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm">Simulation Écolages</h3>
                </div>
                <p className="text-xs text-slate-600">
                  Base revenus :{' '}
                  <span className="font-mono font-bold text-slate-900">
                    {formatCurrency(baseRevenue)}
                  </span>
                </p>
              </div>

              <div className="p-4 space-y-3">
                {tuitionSimulationRows.map((item) => (
                  <div
                    key={item.year}
                    className="flex items-center gap-2.5 text-xs sm:text-sm"
                  >
                    <div className="w-12 font-bold text-slate-700">{item.year}</div>
                    <div className="flex-1 bg-slate-50 rounded-lg p-1.5 flex items-center gap-1.5 border border-slate-200 focus-within:border-orange-400 focus-within:ring-2 focus-within:ring-orange-100 transition-all">
                      <input
                        type="number"
                        min="-20"
                        max="30"
                        step="0.1"
                        value={item.rate}
                        onChange={(e) =>
                          handleRateChange(item.year, parseFloat(e.target.value) || 0)
                        }
                        className={`w-14 bg-transparent font-bold text-right outline-hidden text-xs sm:text-sm ${
                          item.rate < 0 ? 'text-red-500' : 'text-slate-900'
                        }`}
                      />
                      <span className="text-slate-400 font-semibold">%</span>
                    </div>
                    <div
                      className={`text-right font-mono font-bold text-xs shrink-0 ${
                        item.extraRevenue >= 0 ? 'text-orange-600' : 'text-red-500'
                      }`}
                    >
                      {item.extraRevenue > 0 ? '+' : ''}
                      {formatCurrency(item.extraRevenue)}
                    </div>
                  </div>
                ))}

                <div className="mt-4 pt-3.5 border-t border-slate-100">
                  <div className="flex justify-between items-center bg-orange-50/80 p-3 rounded-xl border border-orange-100">
                    <div>
                      <span className="text-xs font-semibold text-orange-900 block">
                        Cumul généré
                      </span>
                      <span className="text-[10px] text-orange-700">{calendarSpanLabel}</span>
                    </div>
                    <span className="font-mono font-bold text-sm sm:text-base text-orange-700">
                      +{formatCurrency(cumulativeTuitionExtra)}
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-slate-500 leading-relaxed">
                    Ajustez les pourcentages d’augmentation pour simuler l’impact direct sur la capacité de trésorerie et la résorption du gap d’investissement.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 text-xs space-y-2">
              <div className="flex items-center gap-1.5 text-french-blue font-bold">
                <Info className="w-4 h-4 shrink-0" />
                <span>Règles de modélisation</span>
              </div>
              <ul className="list-disc pl-4 space-y-1 text-slate-600">
                <li>Capacité annuelle socle : 43M (2026), 37M (2027), 62M (2028), 54M (2029-2030).</li>
                <li>Les leviers écolages s’ajoutent en cumul annuel pour financer les grands équipements.</li>
                <li>Dépenses réparties uniformément sur la durée d’exécution du projet.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Edit / Add Project Modal Dialog rendered cleanly via Portal */}
      {editingProject &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveModalProject(editingProject);
              }}
              className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-white">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                    <FolderKanban className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-slate-900">
                      {isAddingNew ? 'Ajouter un nouveau projet' : 'Modifier le projet d’investissement'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Planification budgétaire et programmation pluriannuelle {calendarSpanLabel}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingProject(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                  title="Fermer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 space-y-4 text-xs overflow-y-auto flex-1">
                {/* Statut d'activation du projet */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`inline-block w-3 h-3 rounded-full ${
                        editingProject.isActive ? 'bg-emerald-500 ring-4 ring-emerald-100' : 'bg-slate-300'
                      }`}
                    />
                    <div>
                      <p className="font-bold text-xs text-slate-800">
                        {editingProject.isActive ? 'Projet actif dans le budget' : 'Projet désactivé (hors budget)'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {editingProject.isActive
                          ? 'Inclus dans les totaux, flux de trésorerie et graphiques.'
                          : 'Exclu des totaux, graphiques et simulations.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingProject({ ...editingProject, isActive: !editingProject.isActive })}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                      editingProject.isActive ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                    aria-label="Activer ou désactiver le projet"
                    title={editingProject.isActive ? 'Désactiver ce projet' : 'Activer ce projet'}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                        editingProject.isActive ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Titre */}
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Titre du projet <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingProject.title || editingProject.name || ''}
                    onChange={(e) => {
                      const newTitle = e.target.value;
                      const autoSlug = `/projets/${slugifyProject(newTitle)}`;
                      const shouldAutoUpdateLink = isAddingNew || !editingProject.link || editingProject.link.startsWith('/projets/');
                      setEditingProject({
                        ...editingProject,
                        title: newTitle,
                        name: newTitle,
                        link: shouldAutoUpdateLink ? autoSlug : editingProject.link,
                      });
                    }}
                    placeholder="ex: Restauration scolaire, Climatisation phases 2 & 3..."
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-medium"
                  />
                </div>

                {/* Catégorie */}
                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">
                    Catégorie de l&apos;investissement
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'infra', label: 'Infrastructure', desc: 'Bâtiments, préaux, sport', icon: Building2, color: 'border-blue-300 bg-blue-50/50 text-blue-800' },
                      { id: 'equipment', label: 'Équipement', desc: 'Climatisation, solaire, tech', icon: Wrench, color: 'border-orange-300 bg-orange-50/50 text-orange-800' },
                      { id: 'land', label: 'Foncier', desc: 'Terrains, réserves foncières', icon: Trees, color: 'border-emerald-300 bg-emerald-50/50 text-emerald-800' },
                    ].map((c) => {
                      const Icon = c.icon;
                      const isSelected = (editingProject.category || 'infra') === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setEditingProject({ ...editingProject, category: c.id as 'infra' | 'equipment' | 'land' })}
                          className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between cursor-pointer ${
                            isSelected ? `${c.color} ring-2 ring-blue-500 font-bold shadow-xs` : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <Icon className="w-4 h-4" />
                            {isSelected && <Check className="w-3.5 h-3.5 text-blue-600" />}
                          </div>
                          <div>
                            <p className="font-bold text-xs">{c.label}</p>
                            <p className="text-[10px] text-slate-500 font-normal">{c.desc}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Budget Total */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-700">
                      Budget prévisionnel total (FCFA) <span className="text-red-500">*</span>
                    </label>
                    <span className="font-mono text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                      {formatCurrency(Number(editingProject.totalCost ?? editingProject.budget ?? 0) || 0)}
                    </span>
                  </div>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={
                      modalCostDraft !== null
                        ? modalCostDraft
                        : String(Number(editingProject.totalCost ?? editingProject.budget ?? 0))
                    }
                    onChange={(e) => {
                      const raw = e.target.value;
                      setModalCostDraft(raw);
                      if (raw.trim() === '') {
                        return;
                      }
                      const parsed = Number(raw);
                      if (!Number.isFinite(parsed)) {
                        return;
                      }
                      const val = Math.max(0, parsed);
                      setEditingProject({
                        ...editingProject,
                        budget: val,
                        totalCost: val,
                        variableMin: DEFAULT_SLIDER_MIN,
                        variableMax: Math.max(DEFAULT_SLIDER_MAX, Number(editingProject.variableMax) || 0, val),
                      });
                    }}
                    onBlur={() => {
                      if (modalCostDraft !== null && modalCostDraft.trim() === '') {
                        setEditingProject((prev) =>
                          prev
                            ? {
                                ...prev,
                                budget: 0,
                                totalCost: 0,
                              }
                            : prev
                        );
                      }
                      setModalCostDraft(null);
                    }}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500 font-mono font-semibold"
                  />
                  {/* Quick amount shortcuts */}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <span className="text-[10px] text-slate-400 self-center mr-1">Raccourcis :</span>
                    {[25_000_000, 50_000_000, 75_000_000, 100_000_000, 150_000_000, 200_000_000, 300_000_000, 500_000_000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => {
                          setModalCostDraft(null);
                          setEditingProject({
                            ...editingProject,
                            budget: amt,
                            totalCost: amt,
                            variableMin: DEFAULT_SLIDER_MIN,
                            variableMax: Math.max(DEFAULT_SLIDER_MAX, Number(editingProject.variableMax) || 0, amt),
                          });
                        }}
                        className="px-2 py-0.5 text-[10px] rounded-md bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-blue-800 transition font-mono cursor-pointer"
                      >
                        {(amt / 1_000_000).toFixed(0)} M
                      </button>
                    ))}
                  </div>
                </div>

                {/* Période Début - Fin */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Année de début
                    </label>
                    <select
                      value={editingProject.startYear || 2026}
                      onChange={(e) => {
                        const s = Number(e.target.value);
                        const curEnd = (editingProject.startYear || 2026) + (editingProject.durationYears || 1) - 1;
                        const newEnd = Math.max(s, curEnd);
                        setEditingProject({
                          ...editingProject,
                          startYear: s,
                          durationYears: newEnd - s + 1,
                        });
                      }}
                      className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg font-semibold bg-white cursor-pointer"
                    >
                      {selectableYears.map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Année de fin
                    </label>
                    <select
                      value={(editingProject.startYear || 2026) + (editingProject.durationYears || 1) - 1}
                      onChange={(e) => {
                        const end = Number(e.target.value);
                        const s = editingProject.startYear || 2026;
                        setEditingProject({
                          ...editingProject,
                          durationYears: Math.max(1, end - s + 1),
                        });
                      }}
                      className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg font-semibold bg-white cursor-pointer"
                    >
                      {selectableYears.filter((y) => y >= (editingProject.startYear || 2026)).map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Description de l&apos;action ou des travaux
                  </label>
                  <textarea
                    rows={2}
                    value={editingProject.description || ''}
                    onChange={(e) => setEditingProject({ ...editingProject, description: e.target.value })}
                    placeholder="Précisez le périmètre des investissements..."
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Fiche détaillée & Lien de consultation */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                        <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                        Lien de consultation de la fiche détaillée
                      </label>
                      <p className="text-[10px] text-slate-500">
                        Généré automatiquement pour chaque projet • Possibilité d&apos;afficher ou masquer le lien
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={editingProject.showLink !== false}
                      onClick={() =>
                        setEditingProject({
                          ...editingProject,
                          showLink: editingProject.showLink === false,
                        })
                      }
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors duration-200 ease-in-out focus:outline-hidden ${
                        editingProject.showLink !== false ? 'bg-blue-600' : 'bg-slate-300'
                      }`}
                      title={editingProject.showLink !== false ? 'Lien visible sur la fiche (cliquer pour masquer)' : 'Lien masqué sur la fiche (cliquer pour afficher)'}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                          editingProject.showLink !== false ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] mb-1 font-semibold text-slate-600">
                      <span>URL de la fiche détaillée :</span>
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${editingProject.showLink !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                        {editingProject.showLink !== false ? 'Lien affiché' : 'Lien masqué'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editingProject.link || ''}
                        onChange={(e) =>
                          setEditingProject({
                            ...editingProject,
                            link: e.target.value,
                          })
                        }
                        placeholder="/projets/mon-projet"
                        className="flex-1 px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500 bg-white"
                      />
                      {Boolean(editingProject.link && editingProject.link.trim()) && (
                        <Link
                          to={editingProject.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 text-xs rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold flex items-center gap-1 transition"
                          title="Prévisualiser la fiche détaillée du projet"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          <span>Tester</span>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-between p-4 border-t border-slate-100 bg-slate-50">
                {!isAddingNew ? (
                  <button
                    type="button"
                    onClick={() => {
                      handleDeleteProject(editingProject.id);
                    }}
                    className="px-3 py-2 rounded-lg text-red-600 hover:bg-red-50 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Supprimer</span>
                  </button>
                ) : <div />}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingProject(null)}
                    className="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-200 text-xs font-semibold transition cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>{isAddingNew ? 'Ajouter le projet' : 'Enregistrer les modifications'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
};

export default AdminBudgetDashboard;
