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

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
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

  it('renders PublicMatchingPage and displays recommended topics without auth', async () => {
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

    expect(screen.getByRole('button', { name: /Find My Projects/i })).toBeInTheDocument();
    await waitFor(() => expect(getSpy).toHaveBeenCalledWith('/public/matching/options'));

    fireEvent.click(screen.getByRole('button', { name: /\+ Python/i }));
    fireEvent.click(screen.getByRole('button', { name: /Générer mes recommandations/i }));

    await waitFor(() =>
      expect(postSpy).toHaveBeenCalledWith(
        '/public/matching/topics',
        expect.objectContaining({
          academic_domain: 'Intelligence Artificielle',
          skills: ['Python'],
        })
      )
    );

    expect(
      await screen.findByText('Détection des anomalies médicales par CNN explicable')
    ).toBeInTheDocument();
    expect(screen.getByText('projet-111')).toBeInTheDocument();
    expect(screen.getByText('Santé Numérique')).toBeInTheDocument();
    expect(screen.getByText('Équipe : 1–2 étudiants')).toBeInTheDocument();
    expect(screen.getByText(/Compétences appréciées \(bonus\)/)).toBeInTheDocument();
    expect(screen.getAllByText('+ Explainable AI').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Prototype expérimental')).toBeInTheDocument();
    expect(screen.getAllByText('92%').length).toBeGreaterThanOrEqual(1);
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

  it('renders Institutional Academic Portal LandingPage with DB academic units and EN/FR toggle', async () => {
    localStorage.removeItem('pfe_landing_lang');
    const getSpy = vi.spyOn(api, 'get').mockResolvedValueOnce({
      data: {
        open_topics_count: 192,
        supervisors_count: 49,
        domains_count: 11,
        configured_disciplines: [
          { code: 'INFO', name: "Département d'Informatique" },
          { code: 'MATH', name: 'Département de Mathématiques' },
        ],
        academic_units: [
          {
            faculty_code: 'FS',
            faculty_name: 'Faculté des Sciences',
            departments: [
              {
                code: 'INFO',
                name: "Département d'Informatique",
                open_topics_count: 192,
                supervisors_count: 49,
                has_active_catalog: true,
              },
              {
                code: 'MATH',
                name: 'Département de Mathématiques',
                open_topics_count: 0,
                supervisors_count: 0,
                has_active_catalog: false,
              },
            ],
          },
        ],
        sample_topics: [
          {
            code: 'projet-1',
            title: 'Adaptive Energy-Efficient Routing with Q-Learning',
            description: 'Optimize wireless sensor networks using reinforcement learning.',
            problem_statement: 'Prolong WSN network lifetime adaptively.',
            domain: 'Réseaux et Télécommunications',
            domains: ['Réseaux et Télécommunications'],
            required_skills: ['Python', 'Reinforcement Learning'],
            preferred_skills: [],
            required_technologies: ['NS-3'],
            keywords: ['WSN', 'Q-Learning'],
            expected_objectives: 'Comparative simulation',
            expected_deliverables: ['Final Thesis'],
            difficulty_level: 'Master 2',
            preferred_student_profile: 'Destiné à : master2_rsd',
            min_team_size: 1,
            max_team_size: 2,
            supervisor_name: 'Redjimi Kenza',
            supervisor_specialization: 'Networks & AI',
            accepting_applications: true,
          },
        ],
      },
    } as any);

    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    );

    expect(
      screen.getByText(/A Unified Platform for Academic Project Management/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore Project Topics/i })).toHaveAttribute('href', '/catalog');
    expect(screen.getByRole('link', { name: /Sign In to Your Workspace/i })).toHaveAttribute('href', '/login');
    expect(screen.getByText('FINAL DEFENSE')).toBeInTheDocument();
    expect(await screen.findByText('Faculté des Sciences')).toBeInTheDocument();
    expect(screen.getByText('Active Catalog')).toBeInTheDocument();
    expect(screen.getByText('Configured — Ready for Catalog')).toBeInTheDocument();

    // 4-tab platform preview switching
    fireEvent.click(screen.getByRole('tab', { name: /Supervisor Dashboard/i }));
    expect(screen.getByText(/Supervisor Portal & Topic Publishing/i)).toBeInTheDocument();

    // Language toggle EN -> FR
    fireEvent.click(screen.getByRole('button', { name: 'FR' }));
    expect(
      screen.getByText(/Une plateforme unifiée pour la gestion des projets académiques/i)
    ).toBeInTheDocument();

    getSpy.mockRestore();
  });

  it('carries over public matching skills and selected topic into RegisterPage', () => {
    clearPublicContext();
    mergePublicContext({
      academicDomain: 'Cybersécurité',
      academicLevel: 'Master 2',
      skills: ['Python', 'OPNsense'],
      researchInterests: ['Zero-Knowledge Proofs'],
      pendingTopicCode: 'projet-16',
      pendingTopicTitle: 'MedGuard-DZ',
    });

    render(
      <MemoryRouter initialEntries={['/register?topic=projet-16']}>
        <RegisterPage />
      </MemoryRouter>
    );

    expect(screen.getByText(/Continuité depuis votre exploration PFE/i)).toBeInTheDocument();
    expect(screen.getByText('projet-16')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Python, OPNsense')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Zero-Knowledge Proofs')).toBeInTheDocument();
    clearPublicContext();
  });

  it('supports Discovery Engine mode in PublicMatchingPage distinguishing real topics vs exploratory ideas', async () => {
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
  });
});
