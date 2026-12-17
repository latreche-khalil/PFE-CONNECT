import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Badge, Card, EmptyState, ScoreBar } from '../components/ui';
import { LandingPage } from '../pages/LandingPage';
import { PublicCatalogPage } from '../pages/PublicCatalogPage';
import { PublicMatchingPage } from '../pages/PublicMatchingPage';
import { RegisterPage } from '../pages/RegisterPage';
import { api } from '../api/client';
import { clearPublicContext, mergePublicContext } from '../utils/publicContext';

let mockAuthUser: any = null;

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: mockAuthUser,
    loading: false,
    demoAccounts: [],
    demoMode: false,
    notifications: [],
    unreadCount: 0,
  }),
}));

describe('PFE CONNECT UI Design System', () => {
  it('renders ScoreBar with percentage and weight label', () => {
    render(<ScoreBar label="Compétences techniques" value={94} weightLabel="45%" />);
    expect(screen.getByText(/Compétences techniques/)).toBeInTheDocument();
    expect(screen.getByText('94%')).toBeInTheDocument();
  });

  it('renders Card and Badge with French labels', () => {
    render(
      <Card title="Validation indépendante" actions={<Badge variant="green">Validé</Badge>}>
        <EmptyState title="Aucun élément" description="Contenu vide" />
      </Card>
    );
    expect(screen.getByText('Validation indépendante')).toBeInTheDocument();
    expect(screen.getByText('Validé')).toBeInTheDocument();
    expect(screen.getByText('Aucun élément')).toBeInTheDocument();
  });

  it('renders PublicMatchingPage 4-step guest wizard and prompts account creation after results', async () => {
    mockAuthUser = null;
    const getSpy = vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: {
        academic_domains: ['Intelligence Artificielle', 'Cybersécurité'],
        academic_levels: ['Licence 3', 'Master 2'],
        skills: ['Python', 'PyTorch', 'CNN'],
        research_interests: ['Medical AI', 'Explainable AI'],
      },
    } as any);
    const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({
      data: {
        semantic_backend: 'tfidf_multilingual_fallback',
        academic_domain: 'Intelligence Artificielle',
        total_evaluated: 12,
        items: [
          {
            code: 'projet-111',
            title: 'Détection des anomalies médicales par CNN explicable',
            description: 'Application de Deep Learning pour imagerie médicale.',
            problem_statement: 'Améliorer la transparence des modèles CNN sur clichés radiologiques.',
            domain: 'Intelligence Artificielle',
            domains: ['Intelligence Artificielle', 'Santé Numérique'],
            required_skills: ['Python', 'CNN'],
            preferred_skills: ['Explainable AI'],
            required_technologies: ['PyTorch'],
            keywords: ['Deep Learning', 'Explainable AI'],
            expected_objectives: 'Prototype fonctionnel',
            expected_deliverables: ['État de l’art', 'Prototype expérimental', 'Mémoire de Master'],
            difficulty_level: 'Avancé',
            preferred_student_profile: 'Master 2',
            min_team_size: 1,
            max_team_size: 2,
            supervisor_name: 'Dr. Amina Mansouri',
            supervisor_specialization: 'Vision par Ordinateur',
            accepting_applications: true,
            match_score: 91.5,
            score_breakdown: {
              domain: 95,
              skills: 88,
              semantic: 90,
              research_and_fit: 100,
            },
            matched_skills: ['Python', 'CNN'],
            missing_skills: ['PyTorch'],
            skill_coverage_pct: 67,
            match_reasons: ['Compétences maîtrisées : Python, CNN'],
          },
        ],
      },
    } as any);

    render(
      <MemoryRouter>
        <PublicMatchingPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/En quelle année étudiez-vous/i)).toBeInTheDocument();
    await waitFor(() => expect(getSpy).toHaveBeenCalledWith('/public/matching/options'));

    // Step 1 -> Step 2
    fireEvent.click(screen.getByRole('button', { name: /Master 2 \(M2\)/i }));
    expect(screen.getByText(/Quel type de projet souhaitez-vous créer/i)).toBeInTheDocument();

    // Step 2 -> Step 3
    fireEvent.click(screen.getByRole('button', { name: /Système IA & Data/i }));
    expect(screen.getByText(/Sur quel domaine souhaitez-vous vous concentrer/i)).toBeInTheDocument();

    // Step 3 -> Step 4
    fireEvent.click(screen.getByRole('button', { name: /Intelligence Artificielle/i }));
    expect(screen.getByText(/Précisez vos thématiques et technologies/i)).toBeInTheDocument();

    // Step 4: select domain-adaptive specialty + language & submit
    fireEvent.click(screen.getByRole('button', { name: /^Computer Vision$/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Python$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Afficher mes sujets PFE recommandés/i }));

    await waitFor(() =>
      expect(postSpy).toHaveBeenCalledWith(
        '/public/matching/topics',
        expect.objectContaining({
          academic_domain: 'Intelligence Artificielle',
          academic_level: 'Master 2',
          skills: ['Computer Vision', 'Python'],
        })
      )
    );

    expect(
      await screen.findByText('Détection des anomalies médicales par CNN explicable')
    ).toBeInTheDocument();
    expect(screen.getByText('projet-111')).toBeInTheDocument();
    expect(screen.getAllByText('92%').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Vous souhaitez personnaliser librement vos choix/i)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Créer un compte/i }).length).toBeGreaterThanOrEqual(1);

    getSpy.mockRestore();
    postSpy.mockRestore();
  });

  it('renders PublicCatalogPage without auth and prompts login on protected apply action', async () => {
    const getSpy = vi.spyOn(api, 'get').mockImplementation((url: string) => {
      if (url === '/public/matching/options') {
        return Promise.resolve({
          data: {
            academic_domains: ['Intelligence Artificielle', 'Développement Web'],
            academic_levels: ['Licence 3', 'Master 2'],
            skills: ['Python'],
            research_interests: ['Machine Learning'],
          },
        } as any);
      }
      return Promise.resolve({
        data: {
          total: 192,
          page: 1,
          page_size: 20,
          total_pages: 10,
          items: [
            {
              code: 'projet-1',
              title: 'Routage hiérarchique économe basé sur Q-Learning',
              description: 'Amélioration énergétique des réseaux WSN par apprentissage par renforcement.',
              problem_statement: 'Optimiser la durée de vie des réseaux de capteurs.',
              domain: 'Réseaux et Télécommunications',
              domains: ['Réseaux et Télécommunications', 'Intelligence Artificielle'],
              required_skills: ['Reinforcement Learning', 'Python'],
              preferred_skills: ['Simulation'],
              required_technologies: ['NS-3'],
              keywords: ['WSN', 'Q-Learning'],
              expected_objectives: 'Simulation comparative',
              expected_deliverables: ['État de l’art', 'Mémoire de Master'],
              difficulty_level: 'Master 2',
              preferred_student_profile: 'Destiné à : master2_rsd',
              min_team_size: 1,
              max_team_size: 2,
              supervisor_name: 'Redjimi Kenza',
              supervisor_specialization: 'Réseaux & IA',
              accepting_applications: true,
            },
          ],
        },
      } as any);
    });

    render(
      <MemoryRouter>
        <PublicCatalogPage />
      </MemoryRouter>
    );

    expect(
      await screen.findByText('Routage hiérarchique économe basé sur Q-Learning')
    ).toBeInTheDocument();
    expect(screen.getByText('projet-1')).toBeInTheDocument();
    expect(screen.getByText('Redjimi Kenza')).toBeInTheDocument();

    // Clicking protected action opens login/register gate modal
    fireEvent.click(screen.getByRole('button', { name: /Postuler \(connexion requise\)/i }));
    expect(await screen.findByText(/Connexion requise pour cette action/i)).toBeInTheDocument();

    getSpy.mockRestore();
  });

  it('renders PFE CONNECT French LandingPage with catalog, matching, and login links', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/BIENVENUE SUR PFE CONNECT/i)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Explorer les sujets/i })[0]).toHaveAttribute('href', '/catalog');
    expect(screen.getAllByRole('link', { name: /Matching IA/i })[0]).toHaveAttribute('href', '/matching');
    expect(screen.getAllByRole('link', { name: /Se connecter/i })[0]).toHaveAttribute('href', '/login');
    expect(screen.getAllByText(/Université 20 Août 1955 Skikda/i)[0]).toBeInTheDocument();
  });

  it('keeps RegisterPage clean and lightweight without cluttered info banners', () => {
    clearPublicContext();
    mergePublicContext({
      academicDomain: 'Cybersécurité',
      academicLevel: 'Master 2',
      pendingTopicCode: 'projet-16',
      pendingTopicTitle: 'MedGuard-DZ',
    });

    render(
      <MemoryRouter initialEntries={['/register?topic=projet-16']}>
        <RegisterPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/INSCRIPTION ÉTUDIANT/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Créer mon compte étudiant/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Inscription enseignant/i })).toHaveAttribute(
      'href',
      '/register/professor'
    );
    expect(screen.queryByRole('button', { name: /^Enseignant$/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Continuité depuis votre exploration PFE/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Inscription rapide/i)).not.toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/Ex\. Python, React/i)).not.toBeInTheDocument();
    clearPublicContext();
  });

  it('supports Discovery Engine mode in PublicMatchingPage for authenticated users', async () => {
    mockAuthUser = { id: 1, full_name: 'Amine', email: 'amine@univ.dz', role: 'STUDENT' };
    const getSpy = vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: {
        academic_domains: ['Intelligence Artificielle', 'Cybersécurité'],
        academic_levels: ['Licence 3', 'Master 2'],
        skills: ['Python', 'PyTorch'],
        research_interests: ['Medical AI'],
      },
    } as any);
    const postSpy = vi.spyOn(api, 'post').mockResolvedValueOnce({
      data: {
        semantic_backend: 'fastembed:paraphrase-multilingual-MiniLM-L12-v2',
        interest_text: "I'm interested in AI, medicine, and neuroscience.",
        total_evaluated: 192,
        detected_concepts: ['Medical AI', 'Computer Vision', 'Explainable AI'],
        related_domains: [
          {
            domain: 'Intelligence Artificielle',
            relevance_pct: 89.0,
            available_topics_count: 14,
            sample_topic_titles: ['Explainable AI for Medical Image Classification'],
          },
        ],
        skills_to_develop: [
          {
            skill: 'PyTorch',
            frequency: 5,
            reason: "Demandée dans 5 sujet(s) proche(s) de vos centres d'intérêt",
          },
        ],
        available_topics: [
          {
            code: 'projet-32',
            title: 'Explainable AI for Medical Image Classification',
            description: 'Deep learning models with Grad-CAM explainability.',
            domain: 'Intelligence Artificielle',
            required_skills: ['Python', 'Deep Learning'],
            required_technologies: ['PyTorch'],
            expected_objectives: 'Experimental validation',
            difficulty_level: 'Avancé',
            preferred_student_profile: 'Destiné à : master2_ia',
            supervisor_name: 'Boucheham Bachir',
            supervisor_specialization: 'Intelligence Artificielle',
            accepting_applications: true,
            match_score: 76.4,
            matched_skills: ['Python'],
            missing_skills: ['Deep Learning', 'PyTorch'],
            skill_coverage_pct: 33,
            match_reasons: ['Proximité sémantique : 85%'],
            availability_status: 'AVAILABLE_IN_DEPARTMENT',
          },
        ],
        exploratory_directions: [
          {
            direction_title: 'Neuroscience & Explainable AI appliqué à Intelligence Artificielle',
            research_domain: 'Intelligence Artificielle',
            related_concepts: ['Medical AI', 'Neuroscience'],
            rationale: 'Piste exploratoire générée par croisement de vos intérêts — non encore proposée directement par un encadrant.',
            suggested_skills: ['PyTorch', 'Deep Learning'],
            availability_status: 'EXPLORATORY_IDEA_NOT_YET_PROPOSED',
          },
        ],
      },
    } as any);

    render(
      <MemoryRouter initialEntries={['/matching']}>
        <PublicMatchingPage />
      </MemoryRouter>
    );

    await waitFor(() => expect(getSpy).toHaveBeenCalledWith('/public/matching/options'));
    fireEvent.click(screen.getByRole('tab', { name: /Discovery Engine/i }));

    fireEvent.change(screen.getByLabelText(/Vos intérêts de recherche/i), {
      target: { value: "I'm interested in Artificial Intelligence, medicine, and neuroscience." },
    });
    fireEvent.click(screen.getByRole('button', { name: /Découvrir mes pistes & sujets/i }));

    await waitFor(() =>
      expect(postSpy).toHaveBeenCalledWith(
        '/public/matching/discover',
        expect.objectContaining({
          interest_text: "I'm interested in Artificial Intelligence, medicine, and neuroscience.",
        })
      )
    );

    expect(await screen.findByText('Explainable AI for Medical Image Classification')).toBeInTheDocument();
    expect(screen.getByText('Disponible dans le département')).toBeInTheDocument();
    expect(screen.getByText('Non encore proposées par un encadrant')).toBeInTheDocument();
    expect(
      screen.getByText(/Neuroscience & Explainable AI appliqué à Intelligence Artificielle/i)
    ).toBeInTheDocument();

    getSpy.mockRestore();
    postSpy.mockRestore();
    mockAuthUser = null;
  });
});
