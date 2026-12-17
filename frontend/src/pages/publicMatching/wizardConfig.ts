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
    defaultResearch: ['Développement Mobile', 'Applications Mobiles'],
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
    defaultResearch: ['Développement Web', 'Plateforme Web', 'Microservices'],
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
    defaultResearch: ['Intelligence Artificielle', 'Deep Learning', 'Explainable AI'],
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
    defaultResearch: ['IoT', 'Réseaux de capteurs', 'Edge AI'],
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
    defaultResearch: ["Systèmes d'Information", 'Architecture Logicielle', 'Business Intelligence'],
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
    researchInterests: ['Cybersécurité', 'Network Security', 'Intrusion Detection', 'Cryptographie'],
  },
  {
    id: 'Intelligence Artificielle',
    title: 'Intelligence Artificielle',
    subtitle: 'Deep Learning, Vision par ordinateur, NLP (FR/EN/AR) et IA médicale.',
    researchInterests: ['Deep Learning', 'Explainable AI', 'Computer Vision', 'Medical AI'],
  },
  {
    id: 'Science des Données',
    title: 'Science des Données',
    subtitle: 'Analyse prédictive, Big Data, fouille de données et aide à la décision.',
    researchInterests: ['Big Data', 'Data Mining', 'Predictive Modeling', 'Business Intelligence'],
  },
  {
    id: 'Développement Web',
    title: 'Développement Web',
    subtitle: 'Architectures full-stack, APIs REST, plateformes collaboratives et SaaS.',
    researchInterests: ['Développement Web', 'E-Commerce', 'REST API', 'Microservices'],
  },
  {
    id: 'Développement Mobile',
    title: 'Développement Mobile',
    subtitle: 'Applications Android / iOS multi-plateformes et services mobiles connectés.',
    researchInterests: ['Développement Mobile', 'Android', 'Cross-Platform', 'Géolocalisation'],
  },
  {
    id: 'Génie Logiciel',
    title: 'Génie Logiciel',
    subtitle: 'Architecture logicielle, qualité, tests automatisés et microservices.',
    researchInterests: ['Génie Logiciel', 'Microservices', 'Clean Architecture', 'DevOps'],
  },
  {
    id: 'Réseaux et Télécommunications',
    title: 'Réseaux & Télécoms',
    subtitle: 'Réseaux sans fil, routage, 5G/SDN et systèmes distribués.',
    researchInterests: ['Réseaux de capteurs', 'Routage', 'SDN', 'Systèmes distribués'],
  },
  {
    id: 'Cloud Computing',
    title: 'Cloud Computing',
    subtitle: 'Déploiement cloud, conteneurs, orchestration et architectures scalables.',
    researchInterests: ['Cloud Computing', 'Conteneurs', 'Virtualisation', 'DevOps'],
  },
  {
    id: 'Systèmes Embarqués et IoT',
    title: 'IoT & Systèmes Embarqués',
    subtitle: 'Capteurs, Arduino/ESP32/Raspberry Pi, edge computing et temps réel.',
    researchInterests: ['IoT', 'Réseaux de capteurs', 'Edge AI', 'Systèmes embarqués'],
  },
  {
    id: "Systèmes d'Information",
    title: "Systèmes d'Information & ERP",
    subtitle: 'Odoo, bases de données relationnelles, workflows et gestion organisationnelle.',
    researchInterests: ["Systèmes d'Information", 'ERP', 'Bases de données', 'Business Intelligence'],
  },
  {
    id: 'Optimisation et Recherche Opérationnelle',
    title: 'Optimisation & Algorithmes',
    subtitle: 'Métaheuristiques, planification, graphes et recherche opérationnelle.',
    researchInterests: ['Optimisation', 'Métaheuristiques', 'Ordonnancement', 'Graphes'],
  },
];

/** Domain-adaptive specialties & research axes shown in Step 4 (directly aligned with real PFE topics). */
const THEMES_BY_DOMAIN: Record<string, string[]> = {
  'Intelligence Artificielle': [
    'Computer Vision',
    'Explainable AI',
    'Medical Imaging',
    'Image Segmentation',
    'Image Classification',
    'Medical AI',
    'Explainable Machine Learning',
    'Deep Learning',
    'NLP',
    'RAG & LLM',
    'Anomaly Detection',
    'Reinforcement Learning',
  ],
  Cybersécurité: [
    'Intrusion Detection',
    'Network Security',
    'Anomaly Detection',
    'Malware Analysis',
    'Cryptographie',
    'SIEM',
    'IoT Security',
    'Web Security',
    'Blockchain',
    'Threat Intelligence',
  ],
  'Science des Données': [
    'Predictive Modeling',
    'Data Mining',
    'Time Series Forecasting',
    'Big Data',
    'Business Intelligence',
    'Recommendation Systems',
    'Fraud Detection',
    'Sentiment Analysis',
    'Data Warehouse',
    'Machine Learning',
  ],
  'Développement Web': [
    'E-Commerce & Web Platforms',
    'Plateforme Collaboratives',
    'Microservices',
    'REST API',
    'E-Learning',
    'Dashboards & SaaS',
    'Sécurité Web',
    'Cloud Native',
    'Gestion Universitaire',
  ],
  'Développement Mobile': [
    'Applications Android',
    'Cross-Platform',
    'Géolocalisation',
    'Santé Mobile',
    'Accessibilité & Campus',
    'Temps Réel',
    'UI/UX Mobile',
    'Notifications Push',
  ],
  'Génie Logiciel': [
    'Microservices',
    'Clean Architecture',
    'Digital Twin',
    'DevOps',
    'Tests Automatisés',
    'Modélisation UML',
    'Qualité Logicielle',
    'Systèmes Distribués',
    'Fiabilité Logicielle',
  ],
  'Réseaux et Télécommunications': [
    'Réseaux de Capteurs',
    'Routage Intelligent',
    'SDN',
    '5G & Sans Fil',
    'Qualité de Service (QoS)',
    'Network Security',
    'Systèmes Distribués',
    'Q-Learning Réseau',
  ],
  'Cloud Computing': [
    'Cloud Native',
    'Orchestration Conteneurs',
    'Microservices',
    'Virtualisation',
    'Sécurité Cloud',
    'Edge-Cloud',
    'DevOps',
    'Scalabilité',
  ],
  'Systèmes Embarqués et IoT': [
    'Réseaux de Capteurs',
    'Edge AI',
    'Smart City',
    'Smart Agriculture',
    "Détection d'Incendies",
    'IoT Security',
    'Systèmes Temps Réel',
    'Monitoring Industriel',
  ],
  "Systèmes d'Information": [
    'ERP & Gestion',
    'Bases de Données',
    'Business Intelligence',
    'Aide à la Décision',
    'Gestion Hospitalière',
    'Workflows & Digitalisation',
    'Chaîne Logistique',
    'Systèmes Décisionnels',
  ],
  'Optimisation et Recherche Opérationnelle': [
    'Ordonnancement',
    'Métaheuristiques',
    'Programmation par Contraintes',
    'Tournées de Véhicules',
    'Théorie des Graphes',
    'Optimisation Multi-Objectifs',
    'Planification',
    'Algorithmes Génétiques',
  ],
};

const TECH_BY_PROJECT_TYPE: Record<WizardProjectTypeId, string[]> = {
  mobile: ['Flutter', 'Dart', 'Kotlin', 'Java', 'React Native', 'Firebase', 'REST API', 'SQLite'],
  web: ['React', 'TypeScript', 'JavaScript', 'Node.js', 'FastAPI', 'Django', 'Laravel', 'PostgreSQL', 'Spring Boot'],
  ai: ['Python', 'PyTorch', 'TensorFlow', 'Scikit-learn', 'Pandas', 'OpenCV', 'Keras', 'Hugging Face', 'Grad-CAM'],
  iot: ['C++', 'C', 'Python', 'Arduino', 'ESP32', 'Raspberry Pi', 'MQTT', 'Linux', 'Docker'],
  software: ['Python', 'Java', 'Spring Boot', 'C#', 'PostgreSQL', 'SQL', 'Odoo', 'UML', 'Docker'],
};

const TECH_BY_DOMAIN: Record<string, string[]> = {
  Cybersécurité: ['Python', 'Linux', 'Wireshark', 'Snort', 'Docker', 'Metasploit', 'Solidity', 'TensorFlow'],
  'Intelligence Artificielle': ['Python', 'PyTorch', 'TensorFlow', 'Scikit-learn', 'OpenCV', 'Keras', 'Grad-CAM', 'Hugging Face'],
  'Science des Données': ['Python', 'Pandas', 'SQL', 'Scikit-learn', 'Power BI', 'PostgreSQL', 'Spark', 'TensorFlow'],
  'Développement Web': ['React', 'TypeScript', 'Node.js', 'FastAPI', 'Laravel', 'Django', 'PostgreSQL', 'Docker'],
  'Développement Mobile': ['Flutter', 'Dart', 'Kotlin', 'React Native', 'Firebase', 'Java', 'SQLite', 'REST API'],
  'Génie Logiciel': ['Java', 'Spring Boot', 'TypeScript', 'React', 'Python', 'Docker', 'PostgreSQL', 'Git'],
  'Réseaux et Télécommunications': ['Python', 'Linux', 'Wireshark', 'NS-3', 'C++', 'Docker', 'SDN', 'Mininet'],
  'Cloud Computing': ['Docker', 'Kubernetes', 'Linux', 'Python', 'Terraform', 'PostgreSQL', 'AWS', 'CI/CD'],
  'Systèmes Embarqués et IoT': ['C++', 'Python', 'Arduino', 'ESP32', 'Raspberry Pi', 'MQTT', 'Linux', 'LoRaWAN'],
  "Systèmes d'Information": ['SQL', 'PostgreSQL', 'Odoo', 'Python', 'Java', 'UML', 'Power BI', 'React'],
  'Optimisation et Recherche Opérationnelle': ['Python', 'C++', 'Java', 'OR-Tools', 'MATLAB', 'CPLEX', 'SQL'],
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

export function getThemesForChoice(domainId: string | null): string[] {
  if (!domainId) return [];
  return THEMES_BY_DOMAIN[domainId] || [];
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
  themes: string[];
  skills: string[];
  customIdea?: string;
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

  const chosenThemes = args.themes || [];
  const chosenSkills = args.skills || [];

  // Combine selected specialty themes + atomic technologies into skills (max 25)
  const mergedSkills = Array.from(new Set([...chosenThemes, ...chosenSkills])).slice(0, 25);

  // Use chosen themes as primary research interests, falling back to curated bilingual defaults
  const research = Array.from(
    new Set(
      chosenThemes.length > 0
        ? [...chosenThemes, ...(domain?.researchInterests || []).slice(0, 2)]
        : [...(domain?.researchInterests || []), ...(projectType?.defaultResearch || [])]
    )
  ).slice(0, 10);

  const themesPhrase = chosenThemes.length > 0 ? ` axé sur ${chosenThemes.join(', ')}` : '';
  const techPhrase = chosenSkills.length > 0 ? ` utilisant ${chosenSkills.join(', ')}` : '';
  const ideaClean = (args.customIdea || '').trim();
  const baseDesc = `${projectType?.descriptionHint || 'Projet PFE'} dans le domaine ${args.domainId}${themesPhrase}${techPhrase} (${args.level}).`;
  const description = ideaClean ? `${ideaClean}. ${baseDesc}` : baseDesc;

  return {
    academic_level: args.level,
    academic_domain: args.domainId,
    skills: mergedSkills,
    research_interests: research,
    description,
    limit: 8,
  };
}
