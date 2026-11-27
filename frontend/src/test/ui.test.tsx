import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Badge, Card, EmptyState, ScoreBar } from '../components/ui';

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
});
