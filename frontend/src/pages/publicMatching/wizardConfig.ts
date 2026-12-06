export type WizardLevelId = 'Licence 3' | 'Master 2';

export type WizardProjectTypeId = 'mobile' | 'web' | 'ai' | 'iot' | 'software';

export interface WizardLevelOption {
  id: WizardLevelId;
  title: string;
  subtitle: string;
  badge: string;
}

export interface WizardProjectTypeOption {
  id: WizardProjectTypeId;
  title: string;
  subtitle: string;
  defaultResearch: string[];
  descriptionHint: string;
  topDomains: string[];
}

export interface WizardDomainOption {
  id: string;
  title: string;
  subtitle: string;
  researchInterests: string[];
}

export const WIZARD_LEVELS: WizardLevelOption[] = [
  {
    id: 'Licence 3',
    title: 'Licence 3 (L3)',
    subtitle: 'Projet de fin de cycle Licence axé sur la conception et la réalisation pratique.',
    badge: 'Cycle Licence',
  },
  {
    id: 'Master 2',
    title: 'Master 2 (M2)',
    subtitle: 'Mémoire de fin d’études approfondi (recherche appliquée, IA, sécurité ou ingénierie).',
    badge: 'Cycle Master',
  },
];

export const WIZARD_PROJECT_TYPES: WizardProjectTypeOption[] = [
  {
    id: 'mobile',
    title: 'Application Mobile',
    subtitle: 'Android, iOS, Flutter ou React Native pour des usages terrain et quotidiens.',
    defaultResearch: ['Mobile Computing', 'UX Mobile'],
    descriptionHint: "Développement d'une application mobile moderne et ergonomique",
    topDomains: [
      'Développement Mobile',
      'Intelligence Artificielle',
      'Cybersécurité',
      'Développement Web',
      'Systèmes Embarqués et IoT',
      'Génie Logiciel',
    ],
  },
  {
    id: 'web',
    title: 'Application Web / Plateforme',
    subtitle: 'Site web, plateforme SaaS, portail universitaire, e-learning ou tableau de bord.',
    defaultResearch: ['Web Engineering', 'Microservices'],
    descriptionHint: "Conception et développement d'une plateforme web complète",
    topDomains: [
      'Développement Web',
      'Génie Logiciel',
      'Cybersécurité',
      'Intelligence Artificielle',
      "Systèmes d'Information",
      'Cloud Computing',
    ],
  },
  {
    id: 'ai',
    title: 'Système IA & Data',
    subtitle: 'Machine Learning, Deep Learning, Vision par ordinateur, NLP ou prédiction.',
    defaultResearch: ['Explainable AI', 'Deep Learning'],
    descriptionHint: "Conception d'un modèle d'intelligence artificielle et d'analyse de données",
    topDomains: [
      'Intelligence Artificielle',
      'Science des Données',
      'Cybersécurité',
      'Optimisation et Recherche Opérationnelle',
      'Développement Web',
      'Systèmes Embarqués et IoT',
    ],
  },
  {
    id: 'iot',
    title: 'IoT, Embarqué & Réseaux',
    subtitle: 'Capteurs intelligents, objets connectés, Cloud, réseaux et sécurité infrastructure.',
    defaultResearch: ['Edge AI', 'Smart Systems'],
    descriptionHint: "Conception d'un système connecté IoT, embarqué ou orienté réseaux",
    topDomains: [
      'Systèmes Embarqués et IoT',
      'Réseaux et Télécommunications',
      'Cybersécurité',
      'Cloud Computing',
      'Intelligence Artificielle',
      'Optimisation et Recherche Opérationnelle',
    ],
  },
  {
    id: 'software',
    title: 'Logiciel, ERP & Systèmes d’Info',
    subtitle: 'Outils métiers, Odoo, bases de données, simulation et automatisation.',
    defaultResearch: ['Clean Architecture', 'Business Intelligence'],
    descriptionHint: "Développement d'un logiciel métier, ERP ou système d'information structuré",
    topDomains: [
      "Systèmes d'Information",
      'Génie Logiciel',
      'Science des Données',
      'Optimisation et Recherche Opérationnelle',
      'Développement Web',
      'Cybersécurité',
    ],
  },
];

export const WIZARD_DOMAINS: WizardDomainOption[] = [
  {
    id: 'Cybersécurité',
    title: 'Cybersécurité',
    subtitle: "Sécurité réseaux, cryptographie, détection d'intrusions et protection des données.",
    researchInterests: ['Network Security', 'Intrusion Detection', 'Cryptography'],
  },
  {
    id: 'Intelligence Artificielle',
    title: 'Intelligence Artificielle',
    subtitle: 'Deep Learning, Vision par ordinateur, NLP (FR/EN/AR) et IA médicale.',
    researchInterests: ['Deep Learning', 'Explainable AI', 'Computer Vision'],
  },
  {
    id: 'Science des Données',
    title: 'Science des Données',
    subtitle: 'Analyse prédictive, Big Data, fouille de données et aide à la décision.',
    researchInterests: ['Big Data', 'Data Analytics', 'Predictive Modeling'],
  },
  {
    id: 'Développement Web',
    title: 'Développement Web',
    subtitle: 'Architectures full-stack, APIs REST, plateformes collaboratives et SaaS.',
    researchInterests: ['Full-Stack Web', 'REST API', 'Cloud Native'],
  },
  {
    id: 'Développement Mobile',
    title: 'Développement Mobile',
    subtitle: 'Applications Android / iOS multi-plateformes et services mobiles connectés.',
    researchInterests: ['Mobile Apps', 'Cross-Platform', 'Geolocation'],
  },
  {
    id: 'Génie Logiciel',
    title: 'Génie Logiciel',
    subtitle: 'Architecture logicielle, qualité, tests automatisés et microservices.',
    researchInterests: ['Clean Architecture', 'Microservices', 'DevOps'],
  },
  {
    id: 'Réseaux et Télécommunications',
    title: 'Réseaux & Télécoms',
    subtitle: 'Réseaux sans fil, routage, 5G/SDN et systèmes distribués.',
    researchInterests: ['Network Optimization', 'SDN', 'Distributed Systems'],
  },
  {
    id: 'Cloud Computing',
    title: 'Cloud Computing',
    subtitle: 'Déploiement cloud, conteneurs, orchestration et architectures scalables.',
    researchInterests: ['Cloud Architecture', 'Virtualization', 'DevOps'],
  },
  {
    id: 'Systèmes Embarqués et IoT',
    title: 'IoT & Systèmes Embarqués',
    subtitle: 'Capteurs, Arduino/ESP32/Raspberry Pi, edge computing et temps réel.',
    researchInterests: ['IoT', 'Edge AI', 'Embedded Systems'],
  },
  {
    id: "Systèmes d'Information",
    title: "Systèmes d'Information & ERP",
    subtitle: 'Odoo, bases de données relationnelles, workflows et gestion organisationnelle.',
    researchInterests: ['ERP', 'Information Systems', 'Databases'],
  },
  {
    id: 'Optimisation et Recherche Opérationnelle',
    title: 'Optimisation & Algorithmes',
    subtitle: 'Métaheuristiques, planification, graphes et recherche opérationnelle.',
    researchInterests: ['Optimization', 'Metaheuristics', 'Scheduling'],
  },
];

const TECH_BY_PROJECT_TYPE: Record<WizardProjectTypeId, string[]> = {
  mobile: ['Flutter', 'Dart', 'Kotlin', 'Java', 'React Native', 'Firebase', 'REST API', 'SQLite'],
  web: ['React', 'TypeScript', 'JavaScript', 'Node.js', 'FastAPI', 'Django', 'Laravel', 'PostgreSQL', 'HTML / CSS'],
  ai: ['Python', 'PyTorch', 'TensorFlow', 'Scikit-learn', 'Pandas', 'Deep Learning', 'NLP', 'Computer Vision', 'OpenCV'],
  iot: ['C / C++', 'Python', 'Arduino / ESP32', 'Raspberry Pi', 'MQTT', 'Linux', 'Docker', 'Réseaux TCP/IP'],
  software: ['Python', 'Java', 'C#', 'PostgreSQL', 'SQL', 'Odoo', 'UML', 'Git', 'Docker'],
};

const TECH_BY_DOMAIN: Record<string, string[]> = {
  Cybersécurité: ['Python', 'Linux', 'Network Security', 'Cryptographie', 'Wireshark', 'Pentesting', 'Docker', 'SIEM'],
  'Intelligence Artificielle': ['Python', 'Machine Learning', 'Deep Learning', 'PyTorch', 'TensorFlow', 'NLP', 'Computer Vision', 'Scikit-learn'],
  'Science des Données': ['Python', 'Pandas', 'SQL', 'Scikit-learn', 'Power BI', 'PostgreSQL', 'Machine Learning', 'Spark'],
  'Développement Web': ['React', 'TypeScript', 'Node.js', 'FastAPI', 'Laravel', 'Django', 'PostgreSQL', 'REST API'],
  'Développement Mobile': ['Flutter', 'Dart', 'Kotlin', 'React Native', 'Firebase', 'Java', 'REST API', 'SQL'],
  'Génie Logiciel': ['Java', 'TypeScript', 'Python', 'Docker', 'CI/CD', 'Git', 'REST API', 'PostgreSQL'],
  'Réseaux et Télécommunications': ['Linux', 'Python', 'Wireshark', 'Réseaux TCP/IP', 'Network Security', 'Docker', 'C / C++', 'NS-3'],
  'Cloud Computing': ['Docker', 'Kubernetes', 'Linux', 'Python', 'CI/CD', 'REST API', 'PostgreSQL', 'AWS / Cloud'],
  'Systèmes Embarqués et IoT': ['C / C++', 'Python', 'Arduino / ESP32', 'Raspberry Pi', 'MQTT', 'Linux', 'Edge AI', 'Capteurs'],
  "Systèmes d'Information": ['SQL', 'PostgreSQL', 'Odoo', 'Python', 'Java', 'UML', 'REST API', 'Power BI'],
  'Optimisation et Recherche Opérationnelle': ['Python', 'C / C++', 'Java', 'OR-Tools', 'Algorithmes', 'Machine Learning', 'MATLAB', 'SQL'],
};

export function getOrderedDomainsForProjectType(projectTypeId: WizardProjectTypeId): WizardDomainOption[] {
  const projectType = WIZARD_PROJECT_TYPES.find((p) => p.id === projectTypeId);
  if (!projectType) return WIZARD_DOMAINS;

  const priorityMap = new Map(projectType.topDomains.map((d, idx) => [d, idx]));
  return [...WIZARD_DOMAINS].sort((a, b) => {
    const pa = priorityMap.has(a.id) ? (priorityMap.get(a.id) as number) : 99;
    const pb = priorityMap.has(b.id) ? (priorityMap.get(b.id) as number) : 99;
    return pa - pb;
  });
}

export function getTechnologiesForChoice(
  projectTypeId: WizardProjectTypeId | null,
  domainId: string | null
): string[] {
  const domainTechs = domainId ? TECH_BY_DOMAIN[domainId] || [] : [];
  const typeTechs = projectTypeId ? TECH_BY_PROJECT_TYPE[projectTypeId] || [] : [];

  const merged: string[] = [];
  const seen = new Set<string>();
  for (const item of [...domainTechs, ...typeTechs]) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged.slice(0, 12);
}

export function buildWizardMatchPayload(args: {
  level: WizardLevelId;
  projectTypeId: WizardProjectTypeId;
  domainId: string;
  skills: string[];
}): {
  academic_level: string;
  academic_domain: string;
  skills: string[];
  research_interests: string[];
  description: string;
  limit: number;
} {
  const projectType = WIZARD_PROJECT_TYPES.find((p) => p.id === args.projectTypeId);
  const domain = WIZARD_DOMAINS.find((d) => d.id === args.domainId);

  const research = Array.from(
    new Set([...(domain?.researchInterests || []), ...(projectType?.defaultResearch || [])])
  ).slice(0, 6);

  const skillsStr = args.skills.length > 0 ? ` avec ${args.skills.join(', ')}` : '';
  const description = `${projectType?.descriptionHint || 'Projet PFE'} orienté ${args.domainId} pour le niveau ${args.level}${skillsStr}.`;

  return {
    academic_level: args.level,
    academic_domain: args.domainId,
    skills: args.skills,
    research_interests: research,
    description,
    limit: 8,
  };
}
