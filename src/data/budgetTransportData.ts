export interface BudgetProject {
  id: string;
  title: string;
  name?: string;
  description: string;
  period: string;
  budget: number;
  totalCost?: number;
  color: string;
  link?: string;
  showLink?: boolean;
  category?: 'equipment' | 'infra' | 'land';
  isActive?: boolean;
  isVariable?: boolean;
  variableMin?: number;
  variableMax?: number;
  startYear?: number;
  durationYears?: number;
}

export const slugifyProject = (text: string): string => {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    || 'projet';
};

export const getProjectDetailLink = (project: { id?: string; title?: string; name?: string; link?: string }): string => {
  if (project.link && project.link.trim()) {
    return project.link.trim();
  }
  const slug = slugifyProject(project.title || project.name || project.id || 'projet');
  return `/projets/${slug}`;
};

export interface CashFlowYear {
  year: number;
  capacite: number;
  leviers: number;
  recettesTotales: number;
  depenses: number;
}

export interface TuitionSimulation {
  year: number;
  increase: number;
  revenue: number;
}

export interface ProjectScheduleItem {
  project: string;
  start: number;
  end: number;
  annualSpend: Record<string, number>;
}

export interface BudgetData {
  summaryCards: {
    totalInvestment: number;
    fundingGap: number;
    estimatedCapacity: number;
  };
  projects: BudgetProject[];
  financialTimeline: CashFlowYear[];
  tuitionSimulations: TuitionSimulation[];
  projectSchedule: ProjectScheduleItem[];
  tuitionBaseRevenue: number;
  cumulativeTuition: number;
  studentCount?: number;
  baseCapacityAnnual?: number;
  extraCapacityFrom2028?: number;
}

export interface TransportCommune {
  ville: string;
  total: number;
  part: string;
}

export interface TransportCircuit {
  name: string;
  eleves: number;
  arrets: string;
  horaireDepart: string;
}

export interface TransportData {
  communes: TransportCommune[];
  stats: {
    totalEleves: number;
    partSaly: string;
    partPeripherie: string;
    partEloignee: string;
  };
  circuits: TransportCircuit[];
  tarifs: {
    zone: string;
    description: string;
    mensuel: number;
    annuel: number;
  }[];
  pointsCles: string[];
}

export const defaultBudgetData: BudgetData = {
  summaryCards: {
    totalInvestment: 688000000,
    fundingGap: 2860582,
    estimatedCapacity: 685139418,
  },
  projects: [
    {
      id: 'proj-clim',
      title: 'Climatisation (phases 2 & 3)',
      name: 'Climatisation (phases 2 & 3)',
      category: 'equipment',
      description: 'Déploiement progressif sur les bâtiments restants',
      period: '2026 – 2027',
      budget: 51000000,
      totalCost: 51000000,
      startYear: 2026,
      durationYears: 2,
      isActive: true,
      isVariable: true,
      variableMin: 0,
      variableMax: 500000000,
      color: 'from-sky-100 to-sky-50',
      link: '/climatisation-durable',
      showLink: true,
    },
    {
      id: 'proj-sport-couv',
      title: 'Couverture terrain de sport',
      name: 'Couverture terrain de sport',
      category: 'infra',
      description: 'Protection solaire et confort thermique pour les cours d’EPS et compétitions',
      period: '2028',
      budget: 75000000,
      totalCost: 75000000,
      startYear: 2028,
      durationYears: 1,
      isActive: true,
      isVariable: true,
      variableMin: 0,
      variableMax: 500000000,
      color: 'from-amber-100 to-orange-50',
      link: '/couverture-terrain-sport',
      showLink: true,
    },
    {
      id: 'proj-foncier',
      title: 'Acquisition terrain & réserve foncière',
      name: 'Acquisition terrain',
      category: 'land',
      description: 'Réserve foncière pour extensions futures et aménagements extérieurs',
      period: '2026',
      budget: 48000000,
      totalCost: 48000000,
      startYear: 2026,
      durationYears: 1,
      isActive: true,
      isVariable: true,
      variableMin: 0,
      variableMax: 500000000,
      color: 'from-lime-100 to-emerald-50',
      link: '/projets/acquisition-terrain',
      showLink: false,
    },
    {
      id: 'proj-cantine',
      title: 'Restauration scolaire & Cantine',
      name: 'Restauration scolaire',
      category: 'infra',
      description: 'Montée en charge cuisine, réfectoire & self-service pour 450 repas/jour',
      period: '2027 – 2028',
      budget: 99000000,
      totalCost: 99000000,
      startYear: 2027,
      durationYears: 2,
      isActive: true,
      isVariable: true,
      variableMin: 0,
      variableMax: 500000000,
      color: 'from-orange-100 to-amber-50',
      link: '/construction-cantine',
      showLink: true,
    },
    {
      id: 'proj-solaire',
      title: 'Solaire terrain de sport',
      name: 'Solaire terrain de sport',
      category: 'equipment',
      description: 'Installation photovoltaïque complémentaire pour l’autoconsommation énergétique',
      period: '2029',
      budget: 55000000,
      totalCost: 55000000,
      startYear: 2029,
      durationYears: 1,
      isActive: true,
      isVariable: true,
      variableMin: 0,
      variableMax: 500000000,
      color: 'from-emerald-100 to-emerald-50',
      link: '/projets/solaire-terrain-de-sport',
      showLink: false,
    },
    {
      id: 'proj-piscine',
      title: 'Piscine',
      name: 'Piscine',
      category: 'infra',
      description: 'Réhabilitation et sécurisation du bassin pour le parcours Savoir-nager',
      period: '2027 – 2028',
      budget: 125000000,
      totalCost: 125000000,
      startYear: 2027,
      durationYears: 2,
      isActive: true,
      isVariable: true,
      variableMin: 0,
      variableMax: 500000000,
      color: 'from-sky-100 to-blue-50',
      link: '/projets/piscine',
      showLink: false,
    },
    {
      id: 'proj-extension',
      title: 'Projet d’extension phase 1',
      name: 'Projet d’extension phase 1',
      category: 'infra',
      description: 'Création de nouvelles surfaces pédagogiques, salles de cours et laboratoires',
      period: '2029 – 2031',
      budget: 200000000,
      totalCost: 200000000,
      startYear: 2029,
      durationYears: 3,
      isActive: true,
      isVariable: true,
      variableMin: 0,
      variableMax: 500000000,
      color: 'from-indigo-100 to-indigo-50',
      link: '/projets/projet-extension-phase-1',
      showLink: false,
    },
    {
      id: 'proj-1796481308241',
      title: 'Salle de sciences et mobilier maternelle',
      name: 'Salle de sciences et mobilier maternelle',
      category: 'equipment',
      description: 'Nouvelle salle de sciences et mobilier maternelle',
      period: '2026',
      budget: 35000000,
      totalCost: 35000000,
      startYear: 2026,
      durationYears: 1,
      isActive: true,
      isVariable: true,
      variableMin: 0,
      variableMax: 500000000,
      color: 'from-sky-100 to-sky-50',
      link: '/projets/salle-de-sciences-et-mobilier-maternelle',
      showLink: false,
    },
  ],
  financialTimeline: [
    { year: 2026, capacite: 43000000, leviers: 64969911, recettesTotales: 107969911, depenses: 108500000 },
    { year: 2027, capacite: 37000000, leviers: 70042377, recettesTotales: 107042377, depenses: 137500000 },
    { year: 2028, capacite: 62000000, leviers: 70042377, recettesTotales: 132042377, depenses: 187000000 },
    { year: 2029, capacite: 54000001, leviers: 70042377, recettesTotales: 124042378, depenses: 121666667 },
    { year: 2030, capacite: 54000000, leviers: 70042377, recettesTotales: 124042377, depenses: 66666667 },
    { year: 2031, capacite: 54000000, leviers: 70042377, recettesTotales: 124042377, depenses: 66666667 },
  ],
  tuitionSimulations: [
    { year: 2026, increase: 5.4, revenue: 64969911 },
    { year: 2027, increase: 0.4, revenue: 70042377 },
    { year: 2028, increase: 0, revenue: 70042377 },
    { year: 2029, increase: 0, revenue: 70042377 },
    { year: 2030, increase: 0, revenue: 70042377 },
  ],
  projectSchedule: [
    { project: 'Climatisation (phases 2 & 3)', start: 2026, end: 2027, annualSpend: { '2026': 25500000, '2027': 25500000 } },
    { project: 'Couverture terrain de sport', start: 2028, end: 2028, annualSpend: { '2028': 75000000 } },
    { project: 'Acquisition terrain', start: 2026, end: 2026, annualSpend: { '2026': 48000000 } },
    { project: 'Restauration scolaire', start: 2027, end: 2028, annualSpend: { '2027': 49500000, '2028': 49500000 } },
    { project: 'Solaire terrain de sport', start: 2029, end: 2029, annualSpend: { '2029': 55000000 } },
    { project: 'Piscine', start: 2027, end: 2028, annualSpend: { '2027': 62500000, '2028': 62500000 } },
    { project: 'Projet d’extension phase 1', start: 2029, end: 2031, annualSpend: { '2029': 66666667, '2030': 66666667, '2031': 66666667 } },
    { project: 'Salle de sciences et mobilier maternelle', start: 2026, end: 2026, annualSpend: { '2026': 35000000 } },
  ],
  tuitionBaseRevenue: 1203146500,
  cumulativeTuition: 345139419,
};

export const defaultTransportData: TransportData = {
  communes: [
    { ville: 'Saly', total: 291, part: '49 %' },
    { ville: 'Ngaparou', total: 120, part: '20 %' },
    { ville: 'Mbour', total: 99, part: '17 %' },
    { ville: 'Somone', total: 30, part: '5 %' },
    { ville: 'Malicounda', total: 23, part: '4 %' },
    { ville: 'Nguerigne', total: 14, part: '2 %' },
    { ville: 'Autres (> 30 km)', total: 16, part: '3 %' },
  ],
  stats: {
    totalEleves: 593,
    partSaly: '49 %',
    partPeripherie: '48 %',
    partEloignee: '3 %',
  },
  circuits: [
    {
      name: 'Ligne 1 : Mbour Centre → Saly → LFJP',
      eleves: 99,
      arrets: 'Rond-Point Total Mbour, Stade Caroline Faye, Croisement Saly, Lycée',
      horaireDepart: '07h10',
    },
    {
      name: 'Ligne 2 : Somone → Ngaparou → Nguerigne → LFJP',
      eleves: 164,
      arrets: 'Somone Plage, Mairie Ngaparou, Nguerigne Bambara, Route du Lycée',
      horaireDepart: '07h15',
    },
    {
      name: 'Ligne 3 : Saly Port & Résidences → Malicounda → LFJP',
      eleves: 65,
      arrets: 'Saly Port, Golf Club, Saly Joseph, Malicounda Échangeur, Lycée',
      horaireDepart: '07h25',
    },
  ],
  tarifs: [
    {
      zone: 'Zone 1 (Saly & proximité immédiate)',
      description: 'Trajets inférieurs à 5 km',
      mensuel: 28000,
      annuel: 280000,
    },
    {
      zone: 'Zone 2 (Ngaparou / Mbour centre)',
      description: 'Trajets entre 5 et 12 km',
      mensuel: 38000,
      annuel: 380000,
    },
    {
      zone: 'Zone 3 (Somone / Malicounda / Nguerigne)',
      description: 'Trajets supérieurs à 12 km',
      mensuel: 48000,
      annuel: 480000,
    },
  ],
  pointsCles: [
    'Forte concentration : 91 % des élèves résident à moins de 15 km de l’établissement.',
    'Sujet secondaire pour 68 % des familles qui privilégient le co-voiturage ou les déplacements individuels.',
    'Levier d’attractivité ciblé pour les communes de Ngaparou, Somone et la périphérie de Mbour.',
    'Scénario préconisé : service mutualisé avec bus scolaires sécurisés et accompagnateurs formés.',
  ],
};
