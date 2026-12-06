import { PublicMatchingOptions } from '../../types';

export const FALLBACK_OPTIONS: PublicMatchingOptions = {
  academic_domains: [
    'Intelligence Artificielle',
    'Cybersécurité',
    'Science des Données',
    'Génie Logiciel',
    'Développement Web',
    'Développement Mobile',
    'Cloud Computing',
    'Réseaux et Télécommunications',
    "Systèmes d'Information",
    'Systèmes Embarqués et IoT',
    'Vision par Ordinateur',
    'Traitement Automatique du Langage',
    'Blockchain',
    'Optimisation et Recherche Opérationnelle',
    'Bioinformatique',
  ],
  academic_levels: ['Licence 3', 'Master 2'],
  skills: [
    'Python',
    'React',
    'FastAPI',
    'PostgreSQL',
    'Docker',
    'TypeScript',
    'Machine Learning',
    'PyTorch',
    'Scikit-learn',
    'Deep Learning',
    'NLP',
    'Computer Vision',
    'Network Security',
    'Flutter',
    'REST API',
    'CI/CD',
  ],
  research_interests: [
    'Trustworthy AI',
    'Medical AI',
    'Edge AI',
    'Vision par Ordinateur',
    'EdTech',
    'NLP Arabe et Français',
    'Explainable AI',
    'Big Data',
    'Microservices',
    'Clean Architecture',
  ],
};

export interface QuickProfilePreset {
  id: string;
  label: string;
  level: string;
  domain: string;
  skills: string[];
  research_interests: string[];
  description: string;
  accent: string;
  icon: 'ai' | 'sec' | 'web' | 'data' | 'iot';
}

export const QUICK_PROFILES: QuickProfilePreset[] = [
  {
    id: 'ia',
    label: 'IA & Deep Learning',
    level: 'Master 2',
    domain: 'Intelligence Artificielle',
    skills: ['Python', 'Deep Learning', 'Machine Learning', 'Computer Vision', 'RAG & LLM', 'Medical AI'],
    research_interests: ['Deep Learning', 'Computer Vision', 'Medical AI', 'RAG & LLM'],
    description:
      "Conception d'un système intelligent basé sur le Deep Learning, la vision par ordinateur et les LLM/RAG pour la classification d'images médicales et l'aide à la décision.",
    accent: 'border-t-[#2BA6E0]',
    icon: 'ai',
  },
  {
    id: 'cyber',
    label: 'Cybersécurité & Réseaux',
    level: 'Master 2',
    domain: 'Cybersécurité',
    skills: ['Intrusion Detection', 'Cryptography', 'SIEM', 'Réseaux', 'Python', 'Cloud & Fog Computing'],
    research_interests: ['Cryptography', 'SOC', "Détection d'anomalies par IA", 'Réseaux'],
    description:
      "Conception et déploiement d'une architecture de cybersécurité avec SIEM, détection d'intrusions par IA, cryptographie et protection des réseaux cloud.",
    accent: 'border-t-[#2BA6E0]',
    icon: 'sec',
  },
  {
    id: 'web',
    label: 'Développement Web & GL',
    level: 'Licence 3',
    domain: 'Développement Web',
    skills: ['E-Commerce & Web Platforms', 'PHP', 'MySQL', 'Information Systems', 'REST API', 'Bootstrap'],
    research_interests: ['E-Commerce & Web Platforms', 'E-Learning & Learning Analytics', 'Microservices'],
    description:
      "Conception et réalisation d'une application web complète de gestion et de plateforme e-learning / e-commerce avec base de données MySQL et API REST.",
    accent: 'border-t-[#2BA6E0]',
    icon: 'web',
  },
  {
    id: 'data',
    label: 'Science des Données',
    level: 'Master 2',
    domain: 'Science des Données',
    skills: ['Python', 'Machine Learning', 'Data Mining', 'Data Analysis', 'Analyse de données', 'Deep Learning'],
    research_interests: ['Data Mining', 'Machine Learning', "Détection d'anomalies par IA", 'Intelligence Artificielle'],
    description:
      "Système intelligent d'analyse de données, Data Mining et apprentissage automatique pour la prédiction et la détection d'anomalies sur grands volumes de données.",
    accent: 'border-t-[#2BA6E0]',
    icon: 'data',
  },
  {
    id: 'iot',
    label: 'IoT & Systèmes Embarqués',
    level: 'Master 2',
    domain: 'Systèmes Embarqués et IoT',
    skills: ['IoT & Embedded Systems', 'IoT', 'Machine Learning', 'Réseaux', 'Python', 'Cloud & Fog Computing'],
    research_interests: ['IoT', 'Vision embarquée', 'Réseaux', "Détection d'anomalies par IA"],
    description:
      "Système embarqué et réseau de capteurs IoT intelligent combinant détection d'attaques par Machine Learning, Edge/Fog Computing et supervision temps réel.",
    accent: 'border-t-[#2BA6E0]',
    icon: 'iot',
  },
];

export const DISCOVERY_EXAMPLES = [
  {
    label: 'FR · Systèmes intelligents & IoT',
    text: "Je m'intéresse aux systèmes intelligents, à l'IoT et au Cloud Computing, et je cherche des pistes de PFE adaptées.",
  },
  {
    label: 'AR · الأمن السيبراني والشبكات',
    text: 'أهتم بالأمن السيبراني وحماية الشبكات وكشف الاختراقات لكنني لا أعرف أي مشروع تخرج أختار.',
  },
  {
    label: 'EN · AI, Medicine & Neuroscience',
    text: "I'm interested in Artificial Intelligence, medicine, and neuroscience, but I don't know exactly what project I should work on.",
  },
];

export const INITIAL_VISIBLE_SKILLS = 10;

export const extractTargetPills = (profileText?: string): string[] => {
  const cleaned = (profileText || '')
    .replace(/^Destiné à\s*:\s*/i, '')
    .replace(/\(.*?\)/g, '')
    .trim();
  if (!cleaned) return [];
  return cleaned
    .split(/[,/]+/)
    .map((s) => s.trim())
    .filter(Boolean);
};
