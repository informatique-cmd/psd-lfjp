import React, { useState, useEffect, useCallback } from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import BudgetCadreVieInfrastructures from '../components/BudgetCadreVieInfrastructures';
import { AdminBudgetDashboard } from '../components/admin/AdminBudgetDashboard';
import {
  ArrowLeft,
  Home,
  BarChart3,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import pageDataFile from '@/content/pageData.json';
import { defaultBudgetData, type BudgetData } from '@/data/budgetTransportData';
import { useSmartBack } from '@/lib/navigation';
import { usePrivilegedAccess } from '@/lib/authAccess';
import { isContentDraftPreview } from '@/lib/contentDraft';
import { usePublishedPageData } from '@/lib/publishedDataSync';

const getActiveYearRange = (budget?: BudgetData): { minYear: number; maxYear: number } => {
  const projects = (budget?.projects || defaultBudgetData.projects).filter((p) => p.isActive !== false);
  const minStart = projects.reduce((min, p) => Math.min(min, p.startYear || 2026), 2026);
  const maxEnd = projects.reduce((max, p) => {
    const s = p.startYear || 2026;
    const d = p.durationYears || 1;
    return Math.max(max, s + d - 1);
  }, 2030);
  return {
    minYear: Math.max(2025, Math.min(2026, minStart)),
    maxYear: Math.min(2035, Math.max(2030, maxEnd)),
  };
};

export const BudgetCadreVieInfrastructuresPage: React.FC = () => {
  const navigate = useNavigate();
  const handleBack = useSmartBack('/plan-strategique');
  const { isPrivileged, showEditorControls } = usePrivilegedAccess();
  const isEditorMode = isPrivileged && showEditorControls;
  const publishedData = usePublishedPageData(pageDataFile as Record<string, unknown>);

  const [yearRange, setYearRange] = useState<{ minYear: number; maxYear: number }>(() => {
    let budget = (publishedData as { budgetData?: BudgetData }).budgetData;
    if (isContentDraftPreview()) {
      try {
        const draft = window.localStorage.getItem('lfjp-admin-page-data-draft');
        if (draft) {
          const parsed = JSON.parse(draft);
          if (parsed?.budgetData) budget = parsed.budgetData;
        }
      } catch {
        // ignore
      }
    }
    return getActiveYearRange(budget);
  });

  const computeYearRange = useCallback(() => {
    try {
      let budget = (publishedData as { budgetData?: BudgetData }).budgetData;
      if (isContentDraftPreview()) {
        const draft = window.localStorage.getItem('lfjp-admin-page-data-draft');
        if (draft) {
          const parsed = JSON.parse(draft);
          if (parsed?.budgetData) budget = parsed.budgetData;
        }
      }
      setYearRange(getActiveYearRange(budget));
    } catch {
      // ignore
    }
  }, [publishedData]);

  useEffect(() => {
    computeYearRange();
  }, [computeYearRange]);

  useEffect(() => {
    window.addEventListener('storage', computeYearRange);
    window.addEventListener('lfjp_page_data_changed', computeYearRange);
    return () => {
      window.removeEventListener('storage', computeYearRange);
      window.removeEventListener('lfjp_page_data_changed', computeYearRange);
    };
  }, [computeYearRange]);

  // Handle data updates from AdminBudgetDashboard and sync to localStorage & events
  const handleBudgetChange = (updatedBudgetData: BudgetData) => {
    if (!isPrivileged || !showEditorControls) return;
    try {
      if (typeof window !== 'undefined') {
        const raw = window.localStorage.getItem('lfjp-admin-page-data-draft');
        let currentDraft: Record<string, unknown> = { ...(publishedData as Record<string, unknown>) };
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              currentDraft = parsed as Record<string, unknown>;
            }
          } catch {
            // keep publishedData fallback
          }
        }
        const merged = {
          ...currentDraft,
          budgetData: updatedBudgetData,
        };
        window.localStorage.setItem('lfjp-admin-page-data-draft', JSON.stringify(merged));
        window.dispatchEvent(
          new CustomEvent('lfjp_page_data_changed', {
            detail: { budgetData: updatedBudgetData, source: 'admin_budget_dashboard' },
          })
        );
        window.dispatchEvent(new Event('storage'));

        if (window.parent && window.parent !== window) {
          try {
            window.parent.postMessage(
              {
                type: 'lfjp_budget_data_updated',
                budgetData: updatedBudgetData,
                mergedDraft: merged,
                source: 'admin_budget_dashboard',
              },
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

        computeYearRange();
      }
    } catch (err) {
      console.error('Failed to sync budget data', err);
    }
  };

  return (
    <div className="min-h-screen flex flex-col font-raleway bg-slate-50">
      <Navbar showLogo={true} />

      {/* Hero Header Banner aligned with Netlify */}
      <header className="bg-gradient-to-r from-slate-800 via-slate-700 to-slate-900 text-white py-12 md:py-16 shadow-lg">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 flex flex-col gap-6">
          {/* Quick Breadcrumbs */}
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-200/90">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-1.5 text-slate-200 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Retour</span>
            </button>
            <span className="text-slate-400">•</span>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 text-slate-200 hover:text-white transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              <span>Accueil</span>
            </button>
          </div>

          {/* Title & Period Badge Row */}
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1.5 max-w-3xl">
              <p className="text-xs sm:text-sm font-semibold uppercase tracking-[0.15em] text-slate-300">
                Axe 1 · Cadre de vie &amp; infrastructures
              </p>
              <h1 className="text-3xl md:text-4xl font-playfair font-bold text-white tracking-tight">
                Budget d’amélioration
              </h1>
              <p className="text-base md:text-lg text-slate-200/90 leading-relaxed max-w-3xl">
                Tableau de bord financier et projection {yearRange.minYear}–{yearRange.maxYear} pour les investissements de l’axe « Cadre de vie &amp; infrastructures ».
              </p>
            </div>

            <div className="flex items-center gap-3 self-start md:self-auto shrink-0">
              <div className="flex items-center gap-3 rounded-xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-xs">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10">
                  <BarChart3 className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-200">
                    Période
                  </p>
                  <p className="text-base sm:text-lg font-semibold tabular-nums">
                    {yearRange.minYear} – {yearRange.maxYear}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main id="budget-cadre-vie" className="flex-1">
        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 py-8 md:py-12">
          {isEditorMode ? (
            <div className="rounded-[28px] border border-slate-200/80 bg-white shadow-lg shadow-slate-200/40 p-4 sm:p-7">
              <AdminBudgetDashboard onDataChange={handleBudgetChange} />
            </div>
          ) : (
            <div className="rounded-[28px] border border-slate-200/80 bg-white shadow-lg shadow-slate-200/40 p-5 sm:p-8">
              <BudgetCadreVieInfrastructures />
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default BudgetCadreVieInfrastructuresPage;
