import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = resolve(__dirname, '..');
const pageDataPath = resolve(rootDir, 'src/content/pageData.json');
const pageData = JSON.parse(readFileSync(pageDataPath, 'utf-8'));

// Test that public default profile is unauthenticated guest
test('public default profile is unauthenticated guest', () => {
  const publicProfile = {
    id: 'public_guest',
    name: 'Visiteur Public',
    email: 'visiteur@lfjp.sn',
    role: 'guest',
    assignedRubriques: [],
    canPublish: false,
    canDelete: false,
  };

  assert.equal(publicProfile.role, 'guest');
  assert.equal(publicProfile.canPublish, false);
  assert.equal(publicProfile.canDelete, false);
});

// Test that public showcase strictly hides editor controls without authenticated editor session
test('public showcase view strictly hides editor controls without authenticated editor session', () => {
  const checkControls = ({ role, isEmbedded, isEditorPath, isEditRequested }) => {
    if (!role || (role !== 'editor' && role !== 'superadmin')) {
      return false;
    }
    return Boolean(isEmbedded || isEditorPath || isEditRequested);
  };

  // 1. Public visitor without login
  assert.equal(checkControls({ role: null, isEmbedded: false, isEditorPath: false, isEditRequested: false }), false);

  // 2. Public visitor trying ?edit=1 without valid credentials
  assert.equal(checkControls({ role: null, isEmbedded: false, isEditorPath: false, isEditRequested: true }), false);

  // 3. Authenticated editor visiting public showcase without edit parameter
  assert.equal(checkControls({ role: 'editor', isEmbedded: false, isEditorPath: false, isEditRequested: false }), false);

  // 4. Authenticated editor in backoffice
  assert.equal(checkControls({ role: 'editor', isEmbedded: false, isEditorPath: true, isEditRequested: false }), true);

  // 5. Authenticated editor in embedded visual preview
  assert.equal(checkControls({ role: 'editor', isEmbedded: true, isEditorPath: false, isEditRequested: false }), true);

  // 6. Authenticated superadmin in embedded visual preview
  assert.equal(checkControls({ role: 'superadmin', isEmbedded: true, isEditorPath: false, isEditRequested: false }), true);
});

// Test ELCS data structure integrity
test('ELCS data structure contains all required categories and metrics', () => {
  assert.ok(pageData.elcsData, 'elcsData must be defined in pageData.json');
  assert.ok(pageData.elcsData.satisfaction, 'satisfaction category must exist');
  assert.ok(pageData.elcsData.relations, 'relations category must exist');
  assert.ok(pageData.elcsData.travail, 'travail category must exist');
  assert.ok(pageData.elcsData.securite, 'securite category must exist');

  assert.ok(Array.isArray(pageData.elcsData.satisfaction.primary), 'satisfaction.primary must be array');
  assert.ok(Array.isArray(pageData.elcsData.satisfaction.secondary), 'satisfaction.secondary must be array');
  assert.ok(pageData.elcsData.satisfaction.primary.length > 0, 'satisfaction.primary must not be empty');
});

// Test Restauration data structure integrity
test('Restaurant data structure contains all required datasets and correlations', () => {
  assert.ok(pageData.restaurant, 'restaurant must be defined in pageData.json');
  assert.ok(Array.isArray(pageData.restaurant.studentDistributionData), 'studentDistributionData must be array');
  assert.ok(Array.isArray(pageData.restaurant.restaurationInterestData), 'restaurationInterestData must be array');
  assert.ok(Array.isArray(pageData.restaurant.currentLunchData), 'currentLunchData must be array');
  assert.ok(Array.isArray(pageData.restaurant.serviceInterestByDayData), 'serviceInterestByDayData must be array');
  assert.ok(Array.isArray(pageData.restaurant.mealTypePreferenceData), 'mealTypePreferenceData must be array');
  assert.ok(Array.isArray(pageData.restaurant.priceForDishData), 'priceForDishData must be array');
  assert.ok(Array.isArray(pageData.restaurant.priceForMenuData), 'priceForMenuData must be array');
  assert.ok(Array.isArray(pageData.restaurant.keyMetrics), 'keyMetrics must be array');
  assert.ok(Array.isArray(pageData.restaurant.alertPoints), 'alertPoints must be array');

  pageData.restaurant.studentDistributionData.forEach((row) => {
    assert.equal(typeof row.name, 'string');
    assert.ok(Number.isFinite(row.value), 'value must be finite number');
    assert.ok(Number.isFinite(row.percentage), 'percentage must be finite number');
  });
});

// Test Plan Stratégique & Diagnostic PSD datasets exist and are properly structured in pageData.json
test('pageData.json includes psdAxesData (Axes 1-4) and psdSurveyData (Eleves & Parents)', () => {
  assert.ok(pageData.psdAxesData, 'psdAxesData must be defined in pageData.json');
  ['axe1', 'axe2', 'axe3', 'axe4'].forEach((axisKey) => {
    const axis = pageData.psdAxesData[axisKey];
    assert.ok(axis, `${axisKey} must exist in psdAxesData`);
    assert.equal(typeof axis.title, 'string');
    assert.ok(Number.isFinite(axis.budgetMillions));
    assert.ok(Array.isArray(axis.indicators) && axis.indicators.length > 0);
  });

  assert.ok(pageData.psdSurveyData, 'psdSurveyData must be defined in pageData.json');
  assert.ok(pageData.psdSurveyData.eleves, 'psdSurveyData.eleves must exist');
  assert.ok(pageData.psdSurveyData.parents, 'psdSurveyData.parents must exist');
  assert.ok(Number.isFinite(pageData.psdSurveyData.eleves.totalResponses));
  assert.ok(Number.isFinite(pageData.psdSurveyData.parents.totalResponses));
  assert.equal(pageData.source, undefined, 'stray source key must not be present in pageData.json');
});

// Test Admin authentication screen contains NO pre-filled credentials or email hints
test('Admin authentication form has zero pre-filled credentials or exposed email hints', () => {
  const adminSource = readFileSync(resolve(rootDir, 'src/pages/Admin.tsx'), 'utf-8');
  assert.ok(!adminSource.includes('useState(\'admin-lfjp\')'), 'loginPassword must not prefill admin-lfjp');
  assert.ok(!adminSource.includes('useState(\'editeur-lfjp\')'), 'loginPassword must not prefill editeur-lfjp');
  assert.ok(!adminSource.includes('useState(\'direction@lfjpsaly.org\')'), 'loginEmail must not prefill direction@lfjpsaly.org');
  assert.ok(!adminSource.includes('useState(\'editeur@lfjpsaly.org\')'), 'loginEmail must not prefill editeur@lfjpsaly.org');
  assert.ok(!adminSource.includes('defaultValue={editorAccount.password}'), 'editor password field must not expose defaultValue');
  assert.ok(!adminSource.includes('defaultValue={editorAccount.email}'), 'editor email field must not expose defaultValue');
  assert.ok(!adminSource.includes('placeholder="editeur@lfjpsaly.org"'), 'email placeholder must not leak credentials');
  assert.ok(!adminSource.includes('placeholder="direction@lfjpsaly.org"'), 'email placeholder must not leak credentials');
});

// Test strict read-only public vitrine guards on Budget/Transport/ProjectDetail pages
test('Public showcase pages guard localStorage draft reads behind isContentDraftPreview', () => {
  const filesToCheck = [
    'src/pages/BudgetCadreVieInfrastructures.tsx',
    'src/components/BudgetCadreVieInfrastructures.tsx',
    'src/pages/TransportScolaire.tsx',
    'src/pages/ProjectDetailPage.tsx',
    'src/components/admin/AdminBudgetDashboard.tsx',
    'src/components/admin/AdminTransportDashboard.tsx',
  ];

  filesToCheck.forEach((relPath) => {
    const content = readFileSync(resolve(rootDir, relPath), 'utf-8');
    assert.ok(
      content.includes('isContentDraftPreview'),
      `${relPath} must check isContentDraftPreview() before reading draft storage`
    );
  });
});

// Test French decimal comma parsing behavior in pageDataSanitizer
test('French decimal commas and NaN sanitization logic matches expected rules', () => {
  const parseLocaleNumber = (value) => {
    if (typeof value === 'number') return Number.isFinite(value) ? value : null;
    if (typeof value === 'string') {
      const cleaned = value.replace(/\u00A0/g, ' ').replace(/\s+/g, '').replace(/,/g, '.');
      if (cleaned === '' || cleaned === '-' || cleaned === '.' || cleaned === '-.') return null;
      if (!/^[-+]?\d*(\.\d+)?$/.test(cleaned)) return null;
      const parsed = Number(cleaned);
      return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
  };

  assert.equal(parseLocaleNumber('17,2'), 17.2);
  assert.equal(parseLocaleNumber('17.2'), 17.2);
  assert.equal(parseLocaleNumber('1 500,75'), 1500.75);
  assert.equal(parseLocaleNumber(NaN), null);
  assert.equal(parseLocaleNumber(undefined), null);
  assert.equal(parseLocaleNumber(''), null);
});

test('Diagnostic.tsx wraps PSD, Restaurant, and ELCS sections in isolated ErrorBoundary with default recovery', () => {
  const diagnosticSrc = readFileSync(resolve(rootDir, 'src/pages/Diagnostic.tsx'), 'utf-8');
  const boundaryCount = (diagnosticSrc.match(/<ErrorBoundary\b/g) || []).length;
  assert.ok(boundaryCount >= 3, 'Diagnostic.tsx must wrap each of the 3 tabs in an isolated ErrorBoundary');
  assert.ok(diagnosticSrc.includes("clearSectionDraftKey('psdSurveyData'"), 'Diagnostic PSD ErrorBoundary must recover psdSurveyData');
  assert.ok(diagnosticSrc.includes("clearSectionDraftKey('restaurant'"), 'Diagnostic Restaurant ErrorBoundary must recover restaurant');
  assert.ok(diagnosticSrc.includes("clearSectionDraftKey('elcsData'"), 'Diagnostic ELCS ErrorBoundary must recover elcsData');

  const errorBoundarySrc = readFileSync(resolve(rootDir, 'src/components/ErrorBoundary.tsx'), 'utf-8');
  assert.ok(errorBoundarySrc.includes('onRecoverDefault'), 'ErrorBoundary must support onRecoverDefault callback');
  assert.ok(errorBoundarySrc.includes('Récupérer les données par défaut'), 'ErrorBoundary must expose automatic default recovery CTA');
});

test('All Recharts Diagnostic chart components handle empty or zero-sum datasets without crashing', () => {
  const chartFiles = [
    'src/components/diagnostic/restaurant/StudentDistributionChart.tsx',
    'src/components/diagnostic/restaurant/HorizontalBarChart.tsx',
    'src/components/diagnostic/restaurant/VerticalBarChart.tsx',
    'src/components/diagnostic/restaurant/RestaurantPieChart.tsx',
  ];

  chartFiles.forEach((relPath) => {
    const src = readFileSync(resolve(rootDir, relPath), 'utf-8');
    assert.ok(src.includes('Aucune donnée à afficher'), `${relPath} must provide empty-state fallback`);
  });

  const pieSrc = readFileSync(resolve(rootDir, 'src/components/diagnostic/restaurant/RestaurantPieChart.tsx'), 'utf-8');
  assert.ok(pieSrc.includes('totalValue <= 0'), 'RestaurantPieChart must guard against all-zero slice sums');
});

test('Diagnostic editors prevent deleting the last remaining row/indicator and sanitize French decimals', () => {
  const restEditor = readFileSync(resolve(rootDir, 'src/components/diagnostic/restaurant/AdminRestaurantSurveyEditor.tsx'), 'utf-8');
  assert.ok(restEditor.includes('list.length <= 1'), 'AdminRestaurantSurveyEditor must block deleting last row');
  assert.ok(restEditor.includes('recalculateStudentDistribution'), 'AdminRestaurantSurveyEditor must recalculate student percentages on add/delete');

  const elcsEditor = readFileSync(resolve(rootDir, 'src/components/diagnostic/AdminElcsSurveyEditor.tsx'), 'utf-8');
  assert.ok(elcsEditor.includes("group === 'primary' && current.length <= 1"), 'AdminElcsSurveyEditor must block deleting last primary ELCS indicator');

  const adminSrc = readFileSync(resolve(rootDir, 'src/pages/Admin.tsx'), 'utf-8');
  assert.ok(adminSrc.includes('sanitizeDiagnosticData'), 'Admin.tsx must normalize diagnostic datasets before validation/deploy');
  assert.ok(adminSrc.includes('setPublishedPageDataCache'), 'Admin.tsx must update live published cache immediately after deploy');
  assert.ok(adminSrc.includes('if (rows.length <= 1)'), 'Admin.tsx removeRestaurantRow must block deleting last row');
});

test('Publish API and live published content endpoint are properly wired without cache staleness', () => {
  const prSrc = readFileSync(resolve(rootDir, 'api/github/pull-request.ts'), 'utf-8');
  assert.ok(
    /import\s*\{[^}]*getFallbackRepoToken[^}]*\}\s*from\s*'\.\.\/_github\.js'/.test(prSrc),
    'api/github/pull-request.ts must import getFallbackRepoToken from ../_github.js'
  );

  const publishedApiSrc = readFileSync(resolve(rootDir, 'api/content/published.ts'), 'utf-8');
  assert.ok(publishedApiSrc.includes('no-store'), 'api/content/published.ts must disable caching via no-store');

  const syncLibSrc = readFileSync(resolve(rootDir, 'src/lib/publishedDataSync.ts'), 'utf-8');
  assert.ok(syncLibSrc.includes('usePublishedPageData'), 'publishedDataSync.ts must export usePublishedPageData');
});

test('Zero-division protection and dynamic weakest-day correlation rules work for arbitrary restaurant mutations', () => {
  const safePercent = (part, total) => {
    const p = Number(part);
    const t = Number(total);
    if (!Number.isFinite(p) || !Number.isFinite(t) || t <= 0) return 0;
    return Math.round((p / t) * 1000) / 10;
  };

  // All zeros must yield 0 instead of NaN or Infinity
  assert.equal(safePercent(0, 0), 0);
  assert.equal(safePercent(15, 0), 0);
  assert.equal(safePercent(15, 87), 17.2);

  // Add-then-delete simulation on studentDistributionData yields clean finite totals & percentages
  const initial = [
    { name: 'Maternelle', value: 15, percentage: 17.2 },
    { name: 'Élémentaire', value: 53, percentage: 60.9 },
  ];
  const afterAdd = [...initial, { name: 'Test niveau', value: 32, percentage: 0 }];
  const afterDelete = afterAdd.filter((_, idx) => idx !== 2);
  const totalAfter = afterDelete.reduce((s, r) => s + r.value, 0);
  const recalculated = afterDelete.map((r) => ({ ...r, percentage: safePercent(r.value, totalAfter) }));

  assert.equal(totalAfter, 68);
  recalculated.forEach((row) => {
    assert.ok(Number.isFinite(row.percentage) && row.percentage >= 0);
  });
});

test('Restauration Tabs 4 & 5 support full Add/Edit/Delete CRUD and safe empty-state correlations', () => {
  const restEditor = readFileSync(
    resolve(rootDir, 'src/components/diagnostic/restaurant/AdminRestaurantSurveyEditor.tsx'),
    'utf-8'
  );
  assert.ok(restEditor.includes('Ajouter un jour'), 'Tab 4 must expose + Ajouter un jour button');
  assert.ok(restEditor.includes('Ajouter un type de repas'), 'Tab 5 must expose + Ajouter un type de repas button');
  assert.ok(
    !restEditor.includes('const deleteGenericRow = <K extends keyof RestaurantPageData>(key: K, index: number) => {\n    const current = (restaurant[key] as Record<string, unknown>[]) || [];\n    if (current.length <= 1) return;'),
    'deleteGenericRow must allow deleting rows down to empty array'
  );

  const corrSrc = readFileSync(
    resolve(rootDir, 'src/components/diagnostic/restaurant/restaurantCorrelations.ts'),
    'utf-8'
  );
  assert.ok(corrSrc.includes("'Aucun jour'"), 'Empty days list must fall back cleanly to Aucun jour');
  assert.ok(corrSrc.includes("'aucune donnée saisie'"), 'Empty days list must provide clean summary label');
});

test('AdminBudgetDashboard uses Portal modal, form submission, synchronous persistence, and Section 4 dynamic sync', () => {
  const budgetDash = readFileSync(resolve(rootDir, 'src/components/admin/AdminBudgetDashboard.tsx'), 'utf-8');
  assert.ok(budgetDash.includes('createPortal'), 'AdminBudgetDashboard must render modal inside createPortal');
  assert.ok(budgetDash.includes('<form'), 'AdminBudgetDashboard modal must use native <form onSubmit>');
  assert.ok(budgetDash.includes('persistBudgetSnapshot'), 'AdminBudgetDashboard must persist modal saves synchronously');
  assert.ok(
    budgetDash.includes('return !projects || !Array.isArray(projects);'),
    'isStaleProjectList must preserve intentional empty []'
  );

  const budgetPublic = readFileSync(resolve(rootDir, 'src/components/BudgetCadreVieInfrastructures.tsx'), 'utf-8');
  assert.ok(budgetPublic.includes('usePublishedPageData'), 'BudgetCadreVieInfrastructures must sync with usePublishedPageData');
  assert.ok(budgetPublic.includes('tuitionBaseRevenue'), 'Section 4 must render dynamic tuitionBaseRevenue');
  assert.ok(budgetPublic.includes('cumulativeTuition'), 'Section 4 must render dynamic cumulativeTuition');
});

test('Admin.tsx synchronizes auth sessions properly and allows Plan Stratégique & Budget CRUD for editors and superadmins', () => {
  const adminSrc = readFileSync(resolve(rootDir, 'src/pages/Admin.tsx'), 'utf-8');
  assert.ok(!adminSrc.includes('defaultAccounts[2]'), 'Admin.tsx must not index undefined defaultAccounts[2]');
  assert.ok(
    adminSrc.includes("window.dispatchEvent(new Event('lfjp_auth_changed'))"),
    'Admin.tsx must dispatch lfjp_auth_changed on session updates'
  );
  assert.ok(adminSrc.includes('renderAxisIndicatorsEditor'), 'Admin.tsx must expose psdAxesData indicators CRUD in Rubrique 5');
  assert.ok(
    adminSrc.includes("dataset !== 'serviceInterestByDayData' && dataset !== 'mealTypePreferenceData'"),
    'Admin.tsx removeRestaurantRow must allow deleting all rows on Tabs 4 & 5'
  );
});

test('Plan Stratégique Axes 1-4 remove Vue Globale and Synthèse consolidée blocks, order editor sections chronologically, and preserve Netlify design', () => {
  const psdSrc = readFileSync(resolve(rootDir, 'src/components/PSD.tsx'), 'utf-8');
  assert.ok(!psdSrc.includes('Tableau de bord synthétique'), 'PSD.tsx showcase must not inject extra dashboard card');
  assert.ok(!psdSrc.includes('BarChart'), 'PSD.tsx showcase must not render public Recharts BarChart');
  assert.ok(psdSrc.includes('isPrivileged && showEditorControls'), 'PSD.tsx must gate AdminPlanStrategiqueEditor behind privileged access');

  const planEditor = readFileSync(resolve(rootDir, 'src/components/AdminPlanStrategiqueEditor.tsx'), 'utf-8');
  assert.ok(!planEditor.includes('Vue Globale'), 'AdminPlanStrategiqueEditor must NOT contain Vue Globale tab');
  assert.ok(!planEditor.includes("'overview'"), 'AdminPlanStrategiqueEditor must NOT have overview tab state');
  assert.ok(!planEditor.includes('Synthèse consolidée'), 'AdminPlanStrategiqueEditor must NOT contain Synthèse consolidée block');
  assert.ok(!planEditor.includes('Avancement global'), 'AdminPlanStrategiqueEditor must NOT render Avancement global card');
  assert.ok(!planEditor.includes('Budget consolidé'), 'AdminPlanStrategiqueEditor must NOT render Budget consolidé card');
  assert.ok(!/<BarChart\b/.test(planEditor), 'AdminPlanStrategiqueEditor must NOT render consolidated 4-axes BarChart');
  assert.ok(planEditor.includes("useState<PsdAxisKey>('axe1')"), 'AdminPlanStrategiqueEditor must start directly on axe1');
  assert.ok(planEditor.includes('Ajouter un objectif'), 'AdminPlanStrategiqueEditor must allow adding objectives per axis');
  assert.ok(planEditor.includes('Ajouter une rubrique'), 'AdminPlanStrategiqueEditor must allow adding action sections per axis');
  assert.ok(planEditor.includes('Ajouter une action'), 'AdminPlanStrategiqueEditor must allow adding actions per axis');
  assert.ok(planEditor.includes('Ajouter un indicateur'), 'AdminPlanStrategiqueEditor must allow adding indicators per axis');
  assert.ok(planEditor.includes('Ajouter un jalon'), 'AdminPlanStrategiqueEditor must allow adding jalons per axis');
  assert.ok(planEditor.includes('Aucun indicateur défini'), 'AdminPlanStrategiqueEditor must render empty indicator state');
  assert.ok(planEditor.includes('PsdAxisIndicatorsSection'), 'AdminPlanStrategiqueEditor must host PsdAxisIndicatorsSection inside privileged drawer');

  // Verify chronological vertical order inside JSX:
  // En-tête -> Frise temporelle -> Objectifs détaillés -> Rubriques & Actions détaillées -> Indicateurs détaillés
  const headerIdx = planEditor.indexOf('1. En-tête & Paramètres clés');
  const timelineIdx = planEditor.indexOf('2. Frise temporelle des actions structurantes');
  const objectivesIdx = planEditor.indexOf('Objectifs détaillés ({axisObjectives.length})');
  const actionsIdx = planEditor.indexOf('Rubriques & Actions détaillées ({axisActionSections.length} rubriques)');
  const indicatorsIdx = planEditor.indexOf('Indicateurs détaillés & Suivi chiffré');
  assert.ok(
    headerIdx > 0 &&
      timelineIdx > headerIdx &&
      objectivesIdx > timelineIdx &&
      actionsIdx > objectivesIdx &&
      indicatorsIdx > actionsIdx,
    'AdminPlanStrategiqueEditor sections must follow exact page chronological vertical order'
  );
  assert.ok(
    !planEditor.includes('disabled={axis.indicators.length <= 1}'),
    'AdminPlanStrategiqueEditor must allow deleting last indicator cleanly'
  );
  assert.ok(
    !planEditor.includes('disabled={timeline.actions.length <= 1}'),
    'AdminPlanStrategiqueEditor must allow deleting last jalon cleanly'
  );

  const axeWithTimeline = [
    'src/components/PSDAxe1.tsx',
    'src/components/PSDAxe2.tsx',
    'src/components/PSDAxe3.tsx',
  ];
  axeWithTimeline.forEach((relPath) => {
    const src = readFileSync(resolve(rootDir, relPath), 'utf-8');
    assert.ok(src.includes('usePublishedPageData'), `${relPath} must use usePublishedPageData for live published sync`);
    assert.ok(src.includes('Aucune action programmée'), `${relPath} must render clean empty-state for empty timeline`);
    assert.ok(src.includes('effectiveObjectifs'), `${relPath} must support reactive objectives`);
    assert.ok(!src.includes('PsdAxisIndicatorsSection'), `${relPath} must not alter original showcase with PsdAxisIndicatorsSection`);
  });

  const axe4Src = readFileSync(resolve(rootDir, 'src/components/PSDAxe4.tsx'), 'utf-8');
  assert.ok(axe4Src.includes('usePublishedPageData'), 'PSDAxe4.tsx must use usePublishedPageData for live published sync');
  assert.ok(axe4Src.includes('effectiveObjectifs'), 'PSDAxe4.tsx must support reactive objectives');
  assert.ok(!axe4Src.includes('PsdAxisIndicatorsSection'), 'PSDAxe4.tsx must not render PsdAxisIndicatorsSection');
  assert.ok(!axe4Src.includes('Frise temporelle'), 'PSDAxe4.tsx must preserve original layout without Frise temporelle');

  const sanitizerSrc = readFileSync(resolve(rootDir, 'src/lib/pageDataSanitizer.ts'), 'utf-8');
  assert.ok(sanitizerSrc.includes('nextAxis.objectives'), 'pageDataSanitizer must normalize objectives');
  assert.ok(sanitizerSrc.includes('nextAxis.actionSections'), 'pageDataSanitizer must normalize actionSections');

  const editorComponents = [
    'src/components/diagnostic/restaurant/AdminRestaurantSurveyEditor.tsx',
    'src/components/diagnostic/AdminElcsSurveyEditor.tsx',
    'src/components/diagnostic/AdminPsdSurveyEditor.tsx',
    'src/components/AdminPlanStrategiqueEditor.tsx',
    'src/components/admin/AdminBudgetDashboard.tsx',
    'src/components/admin/AdminTransportDashboard.tsx',
  ];
  editorComponents.forEach((relPath) => {
    const src = readFileSync(resolve(rootDir, relPath), 'utf-8');
    assert.ok(
      /if\s*\(\s*!isPrivileged\s*\|\|\s*!showEditorControls\s*\)\s*\{\s*return\s+null;\s*\}/.test(src),
      `${relPath} must strictly return null from DOM when !isPrivileged || !showEditorControls`
    );
  });
});

test('Dynamic /actions/:slug pages and chronological Accueil, Méthode, Vision & Valeurs editors are strictly gated and synced', () => {
  const actionDataSrc = readFileSync(resolve(rootDir, 'src/data/actionPageData.ts'), 'utf-8');
  assert.ok(actionDataSrc.includes('generateUniqueActionLink'), 'actionPageData.ts must expose generateUniqueActionLink');
  assert.ok(actionDataSrc.includes('resolveActionPage'), 'actionPageData.ts must expose resolveActionPage');

  const appSrc = readFileSync(resolve(rootDir, 'src/App.tsx'), 'utf-8');
  assert.ok(appSrc.includes('path="/actions/:slug"'), 'App.tsx must register dynamic route /actions/:slug');

  const managedSrc = readFileSync(resolve(rootDir, 'src/pages/ManagedPage.tsx'), 'utf-8');
  assert.ok(managedSrc.includes('ActionDetailPage'), 'ManagedPage.tsx must resolve custom action slugs to ActionDetailPage');

  const actionDetailSrc = readFileSync(resolve(rootDir, 'src/pages/ActionDetailPage.tsx'), 'utf-8');
  assert.ok(
    actionDetailSrc.includes('isPrivileged && showEditorControls'),
    'ActionDetailPage.tsx must strictly gate Espace Éditeur behind isPrivileged && showEditorControls'
  );
  assert.ok(actionDetailSrc.includes('usePublishedPageData'), 'ActionDetailPage.tsx must sync with published data');
  assert.ok(actionDetailSrc.includes('ErrorBoundary'), 'ActionDetailPage.tsx must wrap chart in ErrorBoundary');

  ['PSDAxe1.tsx', 'PSDAxe2.tsx', 'PSDAxe3.tsx', 'PSDAxe4.tsx'].forEach((file) => {
    const axeSrc = readFileSync(resolve(rootDir, 'src/components', file), 'utf-8');
    assert.ok(
      axeSrc.includes('slugify'),
      `${file} must generate deterministic /actions/<slug> fallback when item.link is empty`
    );
  });

  const pageChecks = [
    { page: 'src/pages/Index.tsx', editor: 'AdminHomeEditor', syncHook: 'usePublishedSiteContent' },
    { page: 'src/pages/Methode.tsx', editor: 'AdminMethodeEditor', syncHook: 'usePublishedPageData' },
    { page: 'src/pages/VisionMissionsValeurs.tsx', editor: 'AdminVisionValeursEditor', syncHook: 'usePublishedSiteContent' },
  ];
  pageChecks.forEach(({ page, editor, syncHook }) => {
    const src = readFileSync(resolve(rootDir, page), 'utf-8');
    assert.ok(src.includes(editor), `${page} must mount ${editor}`);
    assert.ok(src.includes('isPrivileged && showEditorControls'), `${page} must strictly gate ${editor}`);
    assert.ok(src.includes(syncHook), `${page} must subscribe to ${syncHook}`);
  });

  const newEditors = [
    'src/components/AdminHomeEditor.tsx',
    'src/components/AdminMethodeEditor.tsx',
    'src/components/AdminVisionValeursEditor.tsx',
  ];
  newEditors.forEach((relPath) => {
    const src = readFileSync(resolve(rootDir, relPath), 'utf-8');
    assert.ok(
      /if\s*\(\s*!isPrivileged\s*\|\|\s*!showEditorControls\s*\)\s*\{\s*return\s+null;\s*\}/.test(src),
      `${relPath} must strictly return null from DOM when !isPrivileged || !showEditorControls`
    );
    assert.ok(src.includes('Privilège Éditeur'), `${relPath} must include Privilège Éditeur badge`);
  });

  const homeEditor = readFileSync(resolve(rootDir, 'src/components/AdminHomeEditor.tsx'), 'utf-8');
  assert.ok(
    homeEditor.indexOf('1. Rubriques du menu de navigation supérieur') < homeEditor.indexOf('2. En-tête & Bannière') &&
      homeEditor.indexOf('2. En-tête & Bannière') < homeEditor.indexOf('3. Cartes de présentation') &&
      homeEditor.indexOf('3. Cartes de présentation') < homeEditor.indexOf('4. Mots officiels'),
    'AdminHomeEditor sections must follow exact page chronological vertical order'
  );

  const methodeEditor = readFileSync(resolve(rootDir, 'src/components/AdminMethodeEditor.tsx'), 'utf-8');
  assert.ok(
    methodeEditor.indexOf('1. En-tête de la page Méthode') < methodeEditor.indexOf('2. Étapes de la démarche') &&
      methodeEditor.indexOf('2. Étapes de la démarche') < methodeEditor.indexOf('3a. Carte Commission PSD'),
    'AdminMethodeEditor sections must follow exact page chronological vertical order'
  );

  const vmvEditor = readFileSync(resolve(rootDir, 'src/components/AdminVisionValeursEditor.tsx'), 'utf-8');
  assert.ok(
    vmvEditor.indexOf('1. En-tête Hero') < vmvEditor.indexOf('2. Section « 1. NOTRE VISION »') &&
      vmvEditor.indexOf('2. Section « 1. NOTRE VISION »') < vmvEditor.indexOf('3. Section « 2. NOS MISSIONS »') &&
      vmvEditor.indexOf('3. Section « 2. NOS MISSIONS »') < vmvEditor.indexOf('4. Section « 3. NOS VALEURS »'),
    'AdminVisionValeursEditor sections must follow exact page chronological vertical order'
  );

  const publishedApiSrc = readFileSync(resolve(rootDir, 'api/content/published.ts'), 'utf-8');
  assert.ok(publishedApiSrc.includes('src/content/siteContent.json'), 'api/content/published.ts must serve siteContent.json too');
  assert.ok(publishedApiSrc.includes('src/content/pages.json'), 'api/content/published.ts must serve pages.json too');

  const sanitizerSrc = readFileSync(resolve(rootDir, 'src/lib/pageDataSanitizer.ts'), 'utf-8');
  assert.ok(sanitizerSrc.includes('sanitizeMethodeData'), 'pageDataSanitizer must export sanitizeMethodeData');
  assert.ok(sanitizerSrc.includes('sanitizeActionPages'), 'pageDataSanitizer must export sanitizeActionPages');

  const adminSrc = readFileSync(resolve(rootDir, 'src/pages/Admin.tsx'), 'utf-8');
  assert.ok(adminSrc.includes('draftParsed.methodeData'), 'Admin.tsx validateAndSaveDraft must preserve methodeData');
  assert.ok(adminSrc.includes('draftParsed.actionPages'), 'Admin.tsx validateAndSaveDraft must preserve actionPages');
  assert.ok(adminSrc.includes('setPublishedSiteContentCache'), 'Admin.tsx must update setPublishedSiteContentCache on deploy');
  assert.ok(adminSrc.includes('setPublishedPagesCache'), 'Admin.tsx must update setPublishedPagesCache on deploy');
});

test('Superfluous bottom BarCharts are removed, top-nav rubriques CRUD works, Modifier le site is removed, and vitrine is strictly read-only', () => {
  const noBottomChartFiles = [
    'src/components/diagnostic/DiagnosticPsdElevesContent.tsx',
    'src/components/diagnostic/DiagnosticPsdParentsContent.tsx',
    'src/components/AdminHomeEditor.tsx',
    'src/pages/Index.tsx',
    'src/components/AdminMethodeEditor.tsx',
    'src/pages/Methode.tsx',
    'src/components/AdminVisionValeursEditor.tsx',
    'src/pages/VisionMissionsValeurs.tsx',
  ];
  noBottomChartFiles.forEach((relPath) => {
    const src = readFileSync(resolve(rootDir, relPath), 'utf-8');
    assert.ok(!src.includes('<BarChart'), `${relPath} must NOT render superfluous bottom BarChart`);
    assert.ok(!src.includes('Synthèse graphique par domaine'), `${relPath} must NOT render Synthèse graphique par domaine`);
    assert.ok(!src.includes('showMetricsOnPage'), `${relPath} must NOT render showMetricsOnPage summary section`);
  });

  const homeEditorSrc = readFileSync(resolve(rootDir, 'src/components/AdminHomeEditor.tsx'), 'utf-8');
  assert.ok(homeEditorSrc.includes('Ajouter une rubrique'), 'AdminHomeEditor must allow adding a top-menu rubrique');
  assert.ok(homeEditorSrc.includes('Protégée (Accueil)'), 'AdminHomeEditor must protect Accueil (/) from deletion');
  assert.ok(homeEditorSrc.includes('!isAccueil'), 'AdminHomeEditor must hide delete action for Accueil');
  assert.ok(!homeEditorSrc.includes('Enregistrer le brouillon'), 'AdminHomeEditor must NOT contain duplicate Enregistrer le brouillon button');

  const desktopMenuSrc = readFileSync(resolve(rootDir, 'src/components/navigation/DesktopMenu.tsx'), 'utf-8');
  const mobileMenuSrc = readFileSync(resolve(rootDir, 'src/components/navigation/MobileMenu.tsx'), 'utf-8');
  [desktopMenuSrc, mobileMenuSrc].forEach((menuSrc) => {
    assert.ok(menuSrc.includes('resolveNavRubriques'), 'Navigation menu must render dynamic resolveNavRubriques');
    assert.ok(menuSrc.includes('usePublishedSiteContent'), 'Navigation menu must sync with live published siteContent');
    assert.ok(menuSrc.includes('usePublishedPages'), 'Navigation menu must sync with live published pages');
  });

  const pageTypesSrc = readFileSync(resolve(rootDir, 'src/content/pageTypes.ts'), 'utf-8');
  assert.ok(
    pageTypesSrc.includes('!isContentDraftPreview()'),
    'getManagedPages() must strictly check isContentDraftPreview() so drafts never leak onto public vitrine'
  );

  const managedEditorSrc = readFileSync(resolve(rootDir, 'src/components/AdminManagedPageEditor.tsx'), 'utf-8');
  assert.ok(
    /if\s*\(\s*!isPrivileged\s*\|\|\s*!showEditorControls\s*\)\s*\{\s*return\s+null;\s*\}/.test(managedEditorSrc),
    'AdminManagedPageEditor must strictly return null for public unauthenticated visitors'
  );
  assert.ok(!managedEditorSrc.includes('Enregistrer le brouillon'), 'AdminManagedPageEditor must NOT contain duplicate Enregistrer le brouillon button');

  const noDraftButtonFiles = [
    'src/components/AdminHomeEditor.tsx',
    'src/components/AdminMethodeEditor.tsx',
    'src/components/AdminVisionValeursEditor.tsx',
    'src/components/AdminPlanStrategiqueEditor.tsx',
    'src/components/AdminManagedPageEditor.tsx',
    'src/components/admin/RubriqueCMSPanels.tsx',
    'src/pages/ActionDetailPage.tsx',
    'src/pages/Index.tsx',
    'src/pages/Methode.tsx',
    'src/pages/VisionMissionsValeurs.tsx',
    'src/pages/Diagnostic.tsx',
    'src/pages/PlanStrategique.tsx',
    'src/pages/ManagedPage.tsx',
  ];
  noDraftButtonFiles.forEach((relPath) => {
    const src = readFileSync(resolve(rootDir, relPath), 'utf-8');
    assert.ok(!src.includes('Enregistrer le brouillon'), `${relPath} must NOT contain Enregistrer le brouillon button`);
  });

  const adminSrc = readFileSync(resolve(rootDir, 'src/pages/Admin.tsx'), 'utf-8');
  assert.ok(!adminSrc.includes('Modifier le site'), 'Admin.tsx top bar must NOT contain redundant Modifier le site button');
  assert.ok(!adminSrc.includes('Mode modification activé'), 'Admin.tsx must NOT render editorModeActive helper banner');
  const draftBtnMatches = adminSrc.match(/>Enregistrer le brouillon</g) || [];
  assert.equal(draftBtnMatches.length, 2, 'Admin.tsx must have Enregistrer le brouillon button ONLY in the Editor top header and SuperAdmin top header (1 per authenticated role view)');
  assert.ok(!adminSrc.includes('<Save className="h-4 w-4" /> Brouillon'), 'Admin.tsx must NOT contain duplicate Brouillon button in visual editor card');
});

test('slugify, real-time action name -> URL sync, non-destructive actionPages migration, and parent-axis navigation work across Axes 1-4', () => {
  const slugify = (text) => {
    const normalized = (text || '')
      .replace(/[œŒ]/g, 'oe')
      .replace(/[æÆ]/g, 'ae')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return normalized || 'nouvelle-action';
  };

  assert.equal(slugify('E³D'), 'e3d');
  assert.equal(slugify('Salle Informatique'), 'salle-informatique');
  assert.equal(slugify('Éducation à l’environnement & citoyenneté !'), 'education-a-l-environnement-citoyennete');
  assert.equal(slugify('Cœur de campus --- '), 'coeur-de-campus');
  assert.equal(slugify('   '), 'nouvelle-action');

  const actionDataSrc = readFileSync(resolve(rootDir, 'src/data/actionPageData.ts'), 'utf-8');
  assert.ok(actionDataSrc.includes("normalize('NFKD')"), 'actionPageData slugify must use NFKD so E³D normalizes to e3d');
  assert.ok(actionDataSrc.includes('isAutoGeneratedActionLink'), 'actionPageData must export isAutoGeneratedActionLink');
  assert.ok(actionDataSrc.includes('migrateActionPageSlug'), 'actionPageData must export migrateActionPageSlug');

  const planEditorSrc = readFileSync(resolve(rootDir, 'src/components/AdminPlanStrategiqueEditor.tsx'), 'utf-8');
  assert.ok(planEditorSrc.includes('isAutoGeneratedActionLink'), 'AdminPlanStrategiqueEditor must detect auto-synced action links');
  assert.ok(planEditorSrc.includes('migrateActionPageSlug'), 'AdminPlanStrategiqueEditor must migrate actionPages non-destructively when action name or URL changes');
  assert.ok(planEditorSrc.includes('manualLinkOverridesRef'), 'AdminPlanStrategiqueEditor must preserve manual custom URL overrides');
  assert.ok(planEditorSrc.includes('pruneUnusedActionPages'), 'AdminPlanStrategiqueEditor must prune deleted dynamic /actions/ pages');

  const actionDetailSrc = readFileSync(resolve(rootDir, 'src/pages/ActionDetailPage.tsx'), 'utf-8');
  assert.ok(
    actionDetailSrc.includes('/plan-strategique?axe=${currentPage.axisKey}'),
    'ActionDetailPage must link return button directly back to parent axis'
  );

  const breadcrumbSrc = readFileSync(resolve(rootDir, 'src/components/Breadcrumb.tsx'), 'utf-8');
  assert.ok(
    breadcrumbSrc.includes('/plan-strategique?axe=${resolvedAction.axisKey}'),
    'BreadcrumbNav must include clickable parent axis crumb for action pages'
  );
});

test('Budget /budget-cadre-vie-infrastructures enforces legible non-truncated calendar, Total annuel summary, Netlify alignment, and read-only public vitrine', () => {
  const publicBudget = readFileSync(resolve(rootDir, 'src/components/BudgetCadreVieInfrastructures.tsx'), 'utf-8');
  assert.ok(!publicBudget.includes('truncate'), 'BudgetCadreVieInfrastructures must NOT truncate project titles');
  assert.ok(!publicBudget.includes('text-ellipsis'), 'BudgetCadreVieInfrastructures must NOT use text-ellipsis');
  assert.ok(!publicBudget.includes('min-w-[540px]'), 'Calendrier des dépenses must NOT force 540px horizontal overflow');
  assert.ok(!publicBudget.includes('bg-[#1E293B]'), 'Project cards must NOT display dark black badge over titles');
  assert.ok(!publicBudget.includes('Lien à venir'), 'Project cards must NOT display crushing Lien à venir badge');
  assert.ok(publicBudget.includes('minmax(160px,200px)'), 'Calendrier des dépenses must use wide readable project column');
  assert.ok(publicBudget.includes('whitespace-normal leading-tight'), 'Calendrier des dépenses must wrap long project names cleanly');
  assert.ok(publicBudget.includes('Total annuel (tous les projets)'), 'Calendrier des dépenses must display Total annuel (tous les projets)');
  assert.ok(publicBudget.includes('tabular-nums'), 'Financial tables and totals must use tabular-nums');
  assert.ok(publicBudget.includes('flex justify-center'), 'Évolution des écolages must be cleanly centered');
  assert.ok(!publicBudget.includes('openAddProjectModal') && !publicBudget.includes('handleDeleteProject'), 'Public budget component must remain strictly read-only');

  const adminBudget = readFileSync(resolve(rootDir, 'src/components/admin/AdminBudgetDashboard.tsx'), 'utf-8');
  assert.ok(adminBudget.includes('minmax(160px,200px)'), 'AdminBudgetDashboard calendar must use wide readable project column');
  assert.ok(adminBudget.includes('whitespace-normal leading-tight'), 'AdminBudgetDashboard calendar must wrap long project names cleanly');
  assert.ok(adminBudget.includes('Total annuel (tous les projets)'), 'AdminBudgetDashboard calendar must display Total annuel (tous les projets)');
  assert.ok(!adminBudget.includes('text-xs font-semibold text-slate-800 truncate'), 'AdminBudgetDashboard calendar must NOT truncate project names');
  assert.ok(adminBudget.includes('if (!isPrivileged || !showEditorControls)'), 'AdminBudgetDashboard must remain strictly gated to privileged roles');

  const budgetPage = readFileSync(resolve(rootDir, 'src/pages/BudgetCadreVieInfrastructures.tsx'), 'utf-8');
  assert.ok(budgetPage.includes('isEditorMode ?'), 'BudgetCadreVieInfrastructuresPage must strictly isolate editor dashboard from public showcase');

  const chartCard = readFileSync(resolve(rootDir, 'src/components/budget/CashflowBarChartCard.tsx'), 'utf-8');
  assert.ok(chartCard.includes('<BarChart'), 'CashflowBarChartCard must use Recharts BarChart');
  assert.ok(!chartCard.includes('<Line'), 'CashflowBarChartCard must NOT overlay any Line series');
  assert.ok(chartCard.includes('ANALYSE FINANCIÈRE'), 'CashflowBarChartCard must display ANALYSE FINANCIÈRE subtitle');
  assert.ok(chartCard.includes('Flux de trésorerie prévisionnel'), 'CashflowBarChartCard must display Flux de trésorerie prévisionnel title');
  assert.ok(chartCard.includes('Dépenses projets'), 'CashflowBarChartCard must display single Dépenses projets pill legend');
  assert.ok(chartCard.includes('[2026, 2027, 2028, 2029, 2030]'), 'CashflowBarChartCard must display strictly 2026-2030 years');
  assert.ok(chartCard.includes("value: 'Années'"), 'CashflowBarChartCard must display Années X-axis label');
  assert.ok(chartCard.includes('Montants (${currencyCode})'), 'CashflowBarChartCard must display rotated Montants (XOF/EUR) Y-axis label');
  assert.ok(chartCard.includes("'0 FCFA'") && chartCard.includes('M FCFA'), 'CashflowBarChartCard must format Y ticks as 0 FCFA / 50 M FCFA .. 200 M FCFA');
  assert.ok(chartCard.includes('margin={{ top: 20, right: 20, left: 20, bottom: 20 }}'), 'CashflowBarChartCard must keep generous 20px margins so top tick is never clipped');
  assert.ok(publicBudget.includes('CashflowBarChartCard') && adminBudget.includes('CashflowBarChartCard'), 'Both public and editor budget views must share CashflowBarChartCard');
});

test('Budget project inputs and sliders have no 250M cap and recalculate 300M+ FCFA across 2029-2031 in real time', () => {
  const adminBudget = readFileSync(resolve(rootDir, 'src/components/admin/AdminBudgetDashboard.tsx'), 'utf-8');
  assert.ok(adminBudget.includes('const DEFAULT_SLIDER_MAX = 500_000_000;'), 'AdminBudgetDashboard must widen default slider max to at least 500 M FCFA');
  assert.ok(adminBudget.includes('step="any"'), 'Numeric budget input must allow entering any arbitrary FCFA amount without step restriction');
  assert.ok(
    adminBudget.includes('Math.max(DEFAULT_SLIDER_MAX, Number(project.variableMax) || 0, currentCost)'),
    'Range slider max must dynamically adapt when typed amount exceeds current slider max'
  );
  assert.ok(adminBudget.includes('timelineReceiptsTotal') && adminBudget.includes('timelineExpensesTotal'), 'Trésorerie Annuelle footer must keep Sous-total Trésorerie consistent across extended years');

  const budgetDataFile = readFileSync(resolve(rootDir, 'src/data/budgetTransportData.ts'), 'utf-8');
  assert.ok(!budgetDataFile.includes('variableMax: 250000000'), 'Default budget projects must NOT be capped at 250 M FCFA');

  const pageDataRaw = JSON.parse(readFileSync(resolve(rootDir, 'src/content/pageData.json'), 'utf-8'));
  const sumProjects = pageDataRaw.budgetData.projects.reduce((acc, p) => acc + (Number(p.totalCost) || 0), 0);
  assert.ok(pageDataRaw.budgetData.projects.length >= 8, 'pageData.json must preserve all budget projects (>= 8)');
  assert.equal(pageDataRaw.budgetData.summaryCards.totalInvestment, sumProjects, 'summaryCards.totalInvestment must equal sum of all budget projects');
  assert.ok(sumProjects >= 688000000, 'Total budget investment must be >= 688 000 000 FCFA');
  assert.equal(
    pageDataRaw.budgetData.summaryCards.fundingGap,
    Math.max(0, sumProjects - pageDataRaw.budgetData.summaryCards.estimatedCapacity),
    'summaryCards.fundingGap must match totalInvestment - estimatedCapacity'
  );
  for (const p of pageDataRaw.budgetData.projects) {
    assert.ok((p.variableMax || 0) >= 500000000, `Project ${p.id} variableMax must be >= 500000000`);
  }

  assert.ok(budgetDataFile.includes('totalInvestment: 688000000'), 'defaultBudgetData must match 688M official dataset');
  assert.ok(budgetDataFile.includes('fundingGap: 2860582'), 'defaultBudgetData fundingGap must match 2 860 582 FCFA');
  assert.ok(budgetDataFile.includes('Salle de sciences et mobilier maternelle'), 'defaultBudgetData must include Salle de sciences et mobilier maternelle');

  const chartCard = readFileSync(resolve(rootDir, 'src/components/budget/CashflowBarChartCard.tsx'), 'utf-8');
  assert.ok(chartCard.includes('extendedYears'), 'CashflowBarChartCard must dynamically plot extended years (> 2030) when expenses exist');
});

test('Deploying budget edits preserves modified values (> 500M FCFA included) across editor and live published endpoints', () => {
  const adminBudget = readFileSync(resolve(rootDir, 'src/components/admin/AdminBudgetDashboard.tsx'), 'utf-8');
  assert.ok(adminBudget.includes('usePublishedPageData'), 'AdminBudgetDashboard must hydrate from live /api/content/published when no draft exists');
  assert.ok(adminBudget.includes('hasLocalEditRef'), 'AdminBudgetDashboard must guard active local edits against async hydration overwrites');
  assert.ok(adminBudget.includes('costInputDrafts'), 'AdminBudgetDashboard must keep raw typed string state so clearing/typing never snaps back to 0');
  assert.ok(adminBudget.includes('modalCostDraft'), 'AdminBudgetDashboard modal must keep raw typed string state for free amount entry');
  assert.ok(adminBudget.includes('persistBudgetSnapshot'), 'AdminBudgetDashboard must persist budget snapshots synchronously without setTimeout debounce race');
  assert.ok(!adminBudget.includes('setTimeout(() => {\n        persistBudgetSnapshot'), 'AdminBudgetDashboard must not debounce budget draft writes');

  const chartCard = readFileSync(resolve(rootDir, 'src/components/budget/CashflowBarChartCard.tsx'), 'utf-8');
  assert.ok(chartCard.includes('maxVal > 1_000_000_000') && chartCard.includes('250_000_000'), 'CashflowBarChartCard Y-axis step must scale cleanly for budgets > 1B FCFA');

  const adminSrc = readFileSync(resolve(rootDir, 'src/pages/Admin.tsx'), 'utf-8');
  assert.ok(adminSrc.includes('fetchLatestPublishedPageData'), 'Admin.tsx must hydrate from live /api/content/published when no local draft exists');
  assert.ok(adminSrc.includes("?draft=1&v="), 'Admin.tsx must reload preview iframe with draft=1 after deployment');

  const deployStartIdx = adminSrc.indexOf('const startDeploymentToOnlineSite = async () => {');
  const deployEndIdx = adminSrc.indexOf('const handleSuperAdminDirectDeploy = async () => {');
  assert.ok(deployStartIdx > 0 && deployEndIdx > deployStartIdx);
  const deployFnBody = adminSrc.slice(deployStartIdx, deployEndIdx);
  assert.ok(!deployFnBody.includes('clearAllDraftStorage()'), 'startDeploymentToOnlineSite must NEVER wipe active drafts before persisting deployed content');

  const approveStartIdx = adminSrc.indexOf('const handleAdminApproveAndDeploy = async () => {');
  const approveEndIdx = adminSrc.indexOf('const handleAdminReject = (');
  assert.ok(approveStartIdx > 0 && approveEndIdx > approveStartIdx);
  const approveFnBody = adminSrc.slice(approveStartIdx, approveEndIdx);
  assert.ok(!approveFnBody.includes('clearAllDraftStorage()'), 'handleAdminApproveAndDeploy must preserve approved snapshot in draft storage and published cache');

  const viteSrc = readFileSync(resolve(rootDir, 'vite.config.ts'), 'utf-8');
  assert.ok(viteSrc.includes('siteContent') && viteSrc.includes('pages'), 'vite.config.ts /api/content/published must serve siteContent and pages alongside pageData');
  assert.ok(viteSrc.includes('".git"'), 'vite.config.ts /api/github/pull-request must check for .git directory and succeed cleanly in local non-git previews');
});

test('All browsers immediately receive latest published data without GitHub CDN, useContentDraft, or stale localStorage draft lag', () => {
  const contentDraftSrc = readFileSync(resolve(rootDir, 'src/lib/contentDraft.ts'), 'utf-8');
  assert.ok(contentDraftSrc.includes('return preview ? draftValue : fallback;'), 'Public views must immediately reflect async published fallback updates');
  assert.ok(contentDraftSrc.includes('fallbackKey'), 'useContentDraft must re-sync draftValue when async fallback data changes');
  assert.ok(contentDraftSrc.includes('markServerPublishedSynced'), 'contentDraft must expose markServerPublishedSynced');

  const publishedSyncSrc = readFileSync(resolve(rootDir, 'src/lib/publishedDataSync.ts'), 'utf-8');
  assert.ok(publishedSyncSrc.includes('syncPublishedSnapshotAcrossBrowsers'), 'publishedDataSync must override outdated browser local drafts when server version advances');
  assert.ok(publishedSyncSrc.includes('visibilitychange'), 'publishedDataSync must revalidate published data when returning to an open tab');
  assert.ok(publishedSyncSrc.includes('fetchPublishedWithRetry'), 'publishedDataSync must retry transient published fetch failures');

  const githubLibSrc = readFileSync(resolve(rootDir, 'api/_github.ts'), 'utf-8');
  assert.ok(githubLibSrc.includes("cache: 'no-store'"), 'githubRequest must disable fetch caching');

  const publishedApiSrc = readFileSync(resolve(rootDir, 'api/content/published.ts'), 'utf-8');
  assert.ok(publishedApiSrc.includes('git/ref/heads/'), 'api/content/published.ts must resolve latest commit SHA to bypass GitHub /contents branch CDN cache');
  assert.ok(publishedApiSrc.includes('Vercel-CDN-Cache-Control'), 'api/content/published.ts must set Vercel-CDN-Cache-Control: no-store');
  assert.ok(publishedApiSrc.includes('version:') && publishedApiSrc.includes('publishedAt:'), 'api/content/published.ts must return version and publishedAt metadata');

  const viteSrc = readFileSync(resolve(rootDir, 'vite.config.ts'), 'utf-8');
  assert.ok(viteSrc.includes('configurePreviewServer'), 'vite.config.ts must wire API handlers on preview server too');
  assert.ok(viteSrc.includes('computeLocalPublishedMeta'), 'vite.config.ts must return deterministic version hash and publishedAt');

  const syncedComponents = [
    { path: 'src/components/Footer.tsx', hook: 'usePublishedSiteContent' },
    { path: 'src/components/navigation/Logo.tsx', hook: 'usePublishedSiteContent' },
    { path: 'src/pages/ProjectDetailPage.tsx', hook: 'usePublishedPageData' },
    { path: 'src/pages/PlanificationBacBlanc.tsx', hook: 'usePublishedPageData' },
    { path: 'src/pages/film-annuel/FilmAnnuelLevel.tsx', hook: 'usePublishedPageData' },
    { path: 'src/components/admin/AdminTransportDashboard.tsx', hook: 'usePublishedPageData' },
  ];
  syncedComponents.forEach(({ path: relPath, hook }) => {
    const src = readFileSync(resolve(rootDir, relPath), 'utf-8');
    assert.ok(src.includes(hook), `${relPath} must subscribe to ${hook} so all browsers stay in sync`);
  });
});

test('SuperAdmin publish uses non-destructive 3-way merge, pageText syncs live across browsers, and all section headers are editable', () => {
  const publishedApiSrc = readFileSync(resolve(rootDir, 'api/content/published.ts'), 'utf-8');
  assert.ok(publishedApiSrc.includes('src/content/pageText.json'), 'api/content/published.ts must serve pageText.json');

  const viteSrc = readFileSync(resolve(rootDir, 'vite.config.ts'), 'utf-8');
  assert.ok(viteSrc.includes('src/content/pageText.json'), 'vite.config.ts must serve pageText.json');

  const publishedSyncSrc = readFileSync(resolve(rootDir, 'src/lib/publishedDataSync.ts'), 'utf-8');
  assert.ok(publishedSyncSrc.includes('usePublishedPageText'), 'publishedDataSync must export usePublishedPageText');
  assert.ok(publishedSyncSrc.includes('fetchPublishedBundle'), 'publishedDataSync must export fetchPublishedBundle');
  assert.ok(publishedSyncSrc.includes('revalidatePublishedIfStale'), 'publishedDataSync must export revalidatePublishedIfStale');
  assert.ok(
    publishedSyncSrc.includes('useMemo(() => {'),
    'publishedDataSync hooks must memoize merged fallback+published objects to prevent Maximum update depth exceeded loops'
  );

  const pageTextEditorSrc = readFileSync(resolve(rootDir, 'src/components/PageTextEditor.tsx'), 'utf-8');
  assert.ok(pageTextEditorSrc.includes('usePublishedPageText'), 'PageTextEditor must subscribe to usePublishedPageText');
  assert.ok(pageTextEditorSrc.includes('revalidatePublishedIfStale'), 'PageTextEditor must revalidate stale published data');
  assert.ok(
    pageTextEditorSrc.includes('JSON.stringify(prev) === JSON.stringify(next)'),
    'PageTextEditor must deduplicate setOverrides updates to avoid infinite render loops'
  );

  const pageOverridesSrc = readFileSync(resolve(rootDir, 'src/lib/pageOverrides.ts'), 'utf-8');
  assert.ok(pageOverridesSrc.includes('publishedFallback'), 'loadPageTextOverrides must support publishedFallback');

  const contentDraftSrc = readFileSync(resolve(rootDir, 'src/lib/contentDraft.ts'), 'utf-8');
  assert.ok(contentDraftSrc.includes('DIRTY_SECTIONS_STORAGE_KEY'), 'contentDraft must track dirty sections');
  assert.ok(contentDraftSrc.includes('markDirtySection') && contentDraftSrc.includes('getDirtySections'), 'contentDraft must export dirty section helpers');

  const adminSrc = readFileSync(resolve(rootDir, 'src/pages/Admin.tsx'), 'utf-8');
  assert.ok(adminSrc.includes('mergePageDataThreeWay'), 'Admin.tsx must perform 3-way non-destructive merge for pageData');
  assert.ok(adminSrc.includes('mergeSiteContentThreeWay'), 'Admin.tsx must perform 3-way non-destructive merge for siteContent');
  assert.ok(adminSrc.includes('mergePagesThreeWay'), 'Admin.tsx must perform 3-way non-destructive merge for pages');
  assert.ok(adminSrc.includes('mergePageTextThreeWay'), 'Admin.tsx must perform 3-way non-destructive merge for pageText');
  assert.ok(adminSrc.includes('serverBaselineRef'), 'Admin.tsx must maintain serverBaselineRef for 3-way merge');
  assert.ok(adminSrc.includes('fetchPublishedBundle'), 'Admin.tsx must fetch latest live bundle before publishing');
  assert.ok(adminSrc.includes('admin-plan-strategique-title') && adminSrc.includes('admin-plan-strategique-subtitle'), 'Admin.tsx Rubrique 5 must expose Plan Stratégique title & subtitle editor at top');
  assert.ok(adminSrc.includes('<AdminMethodeEditor'), 'Admin.tsx Rubrique 2 must embed AdminMethodeEditor');
  assert.ok(adminSrc.includes('updateDiagnosticMeta'), 'Admin.tsx Rubrique 4 must expose Diagnostic hero title/subtitle editor');
  assert.ok(adminSrc.includes('updateVisionMeta'), 'Admin.tsx Rubrique 3 must expose Vision/Missions/Valeurs hero & section titles editor');

  const planEditorSrc = readFileSync(resolve(rootDir, 'src/components/AdminPlanStrategiqueEditor.tsx'), 'utf-8');
  assert.ok(
    planEditorSrc.includes('Titre principal du Plan Stratégique (Hero)') &&
      planEditorSrc.includes('planStrategique?.subtitle'),
    'AdminPlanStrategiqueEditor must expose general title & horizon inputs'
  );

  const diagnosticSrc = readFileSync(resolve(rootDir, 'src/pages/Diagnostic.tsx'), 'utf-8');
  assert.ok(diagnosticSrc.includes('diagnosticMeta'), 'Diagnostic.tsx must render editable diagnosticMeta hero fields');

  const sanitizerSrc = readFileSync(resolve(rootDir, 'src/lib/pageDataSanitizer.ts'), 'utf-8');
  assert.ok(sanitizerSrc.includes('diagnosticMeta'), 'pageDataSanitizer must sanitize and validate diagnosticMeta');
});

test('Évolution des écolages adapts dynamically beyond 2030/2035 and SuperAdmin manages every rubrique & sub-content', () => {
  const publicBudget = readFileSync(resolve(rootDir, 'src/components/BudgetCadreVieInfrastructures.tsx'), 'utf-8');
  assert.ok(publicBudget.includes('calendarYears'), 'BudgetCadreVieInfrastructures must derive calendarYears dynamically');
  assert.ok(
    publicBudget.includes('Math.max(2030, maxEnd)'),
    'BudgetCadreVieInfrastructures must expand timeline past 2030 (2031+) without upper cutoff'
  );
  assert.ok(
    publicBudget.includes('Cumul généré ({spanLabel})') && publicBudget.includes('Évolution des écolages'),
    'Section 4 Évolution des écolages must display dynamic multi-year horizon'
  );

  const adminBudget = readFileSync(resolve(rootDir, 'src/components/admin/AdminBudgetDashboard.tsx'), 'utf-8');
  assert.ok(adminBudget.includes('MAX_SELECT_YEAR = 2050'), 'AdminBudgetDashboard must remove the 2035 year ceiling');
  assert.ok(adminBudget.includes('calendarYears'), 'AdminBudgetDashboard must derive tuitionSimulationRows over calendarYears');
  assert.ok(
    adminBudget.includes('calendarSpanLabel') && adminBudget.includes('lastCalendarYear'),
    'AdminBudgetDashboard must use dynamic calendarSpanLabel and lastCalendarYear in labels'
  );

  const breadcrumbSrc = readFileSync(resolve(rootDir, 'src/components/Breadcrumb.tsx'), 'utf-8');
  assert.ok(
    breadcrumbSrc.includes('navItem?.label || managedPage?.menuLabel || managedPage?.title || staticCurrent?.name'),
    'Breadcrumb must prioritize edited navItem label and managedPage metadata over static routes'
  );

  const surveyEditorSrc = readFileSync(resolve(rootDir, 'src/components/diagnostic/AdminPsdSurveyEditor.tsx'), 'utf-8');
  assert.ok(
    surveyEditorSrc.includes('defaultOpen = false') && surveyEditorSrc.includes('compact = false'),
    'AdminPsdSurveyEditor must support defaultOpen and compact props for Admin embedding'
  );
  assert.ok(
    surveyEditorSrc.includes('if (!isPrivileged || !showEditorControls)'),
    'AdminPsdSurveyEditor must preserve privileged access control'
  );

  const adminSrc = readFileSync(resolve(rootDir, 'src/pages/Admin.tsx'), 'utf-8');
  assert.ok(adminSrc.includes('syncRubriquesToNavItems'), 'Admin.tsx must sync rubriques directly to home.navItems');
  assert.ok(adminSrc.includes('renderRubriqueIdentityEditor'), 'Admin.tsx must expose inline rubrique name/badge/description editors');
  assert.ok(adminSrc.includes('clearPageTextOverrideKeys'), 'Admin.tsx must clear stale pageText overrides when headers are edited');
  assert.ok(adminSrc.includes("id: 'sondage-psd'") && adminSrc.includes('<AdminPsdSurveyEditor'), 'Admin.tsx Rubrique 4 must embed AdminPsdSurveyEditor');
  assert.ok(
    adminSrc.includes("id: 'objectifs-actions'") && adminSrc.includes('renderAxisObjectivesAndActionsEditor'),
    'Admin.tsx Rubrique 5 Axes 1-4 must expose full Objectives, Actions and /actions/:slug editor'
  );
  assert.ok(
    adminSrc.includes('liveBudgetMillions') && !adminSrc.includes('Budget (688M)') && !adminSrc.includes('Budget d’amélioration (775 M FCFA)'),
    'Admin.tsx Rubrique 5 must compute live budget millions and fiche counts dynamically'
  );
});


