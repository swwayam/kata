import React from 'react';
import { render, screen } from '@testing-library/react';
import { RefinementProgressIndicator, RefinementProgressBadge } from '../refinement-progress';
import { RefinementProgress } from '@/ai/types';

import { vi } from 'vitest';

// Mock the UI components
vi.mock('@/components/ui/card', () => ({
  Card: ({ children, className }: any) => <div className={className} data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div data-testid="card-content">{children}</div>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, className }: any) => (
    <div className={className} data-testid="progress" data-value={value}>
      Progress: {value}%
    </div>
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant }: any) => (
    <div data-testid="alert" data-variant={variant}>{children}</div>
  ),
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

describe('RefinementProgressIndicator', () => {
  it('renders nothing when status is idle', () => {
    const progress: RefinementProgress = {
      status: 'idle',
      progress: 0,
    };

    const { container } = render(<RefinementProgressIndicator progress={progress} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders processing state with progress bar', () => {
    const progress: RefinementProgress = {
      status: 'processing',
      progress: 45,
      message: 'Analyzing content...',
    };

    render(<RefinementProgressIndicator progress={progress} />);

    expect(screen.getByText('Refining content...')).toBeInTheDocument();
    expect(screen.getByTestId('progress')).toHaveAttribute('data-value', '45');
    expect(screen.getByText('45% complete')).toBeInTheDocument();
    expect(screen.getByText('Analyzing content...')).toBeInTheDocument();
  });

  it('renders completed state', () => {
    const progress: RefinementProgress = {
      status: 'completed',
      progress: 100,
      message: 'Refinement successful',
    };

    render(<RefinementProgressIndicator progress={progress} />);

    expect(screen.getByText('Refinement completed')).toBeInTheDocument();
    expect(screen.getByText('Refinement successful')).toBeInTheDocument();
    expect(screen.queryByTestId('progress')).not.toBeInTheDocument();
  });

  it('renders error state with error message', () => {
    const progress: RefinementProgress = {
      status: 'error',
      progress: 0,
      error: 'Failed to connect to AI service',
    };

    render(<RefinementProgressIndicator progress={progress} />);

    expect(screen.getByText('Refinement failed')).toBeInTheDocument();
    expect(screen.getByText('Failed to connect to AI service')).toBeInTheDocument();
    expect(screen.getByTestId('alert')).toHaveAttribute('data-variant', 'destructive');
  });

  it('applies custom className', () => {
    const progress: RefinementProgress = {
      status: 'processing',
      progress: 30,
    };

    render(<RefinementProgressIndicator progress={progress} className="custom-class" />);

    const card = screen.getByTestId('card');
    expect(card).toHaveClass('custom-class');
  });

  it('shows correct border colors for different states', () => {
    const processingProgress: RefinementProgress = {
      status: 'processing',
      progress: 50,
    };

    const { rerender } = render(<RefinementProgressIndicator progress={processingProgress} />);
    let card = screen.getByTestId('card');
    expect(card).toHaveClass('border-blue-200', 'bg-blue-50');

    const completedProgress: RefinementProgress = {
      status: 'completed',
      progress: 100,
    };

    rerender(<RefinementProgressIndicator progress={completedProgress} />);
    card = screen.getByTestId('card');
    expect(card).toHaveClass('border-green-200', 'bg-green-50');

    const errorProgress: RefinementProgress = {
      status: 'error',
      progress: 0,
      error: 'Error occurred',
    };

    rerender(<RefinementProgressIndicator progress={errorProgress} />);
    card = screen.getByTestId('card');
    expect(card).toHaveClass('border-red-200', 'bg-red-50');
  });
});

describe('RefinementProgressBadge', () => {
  it('renders nothing when status is idle', () => {
    const progress: RefinementProgress = {
      status: 'idle',
      progress: 0,
    };

    const { container } = render(<RefinementProgressBadge progress={progress} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders processing badge with progress percentage', () => {
    const progress: RefinementProgress = {
      status: 'processing',
      progress: 65,
    };

    render(<RefinementProgressBadge progress={progress} />);

    expect(screen.getByText('Refining... 65%')).toBeInTheDocument();
  });

  it('renders completed badge', () => {
    const progress: RefinementProgress = {
      status: 'completed',
      progress: 100,
    };

    render(<RefinementProgressBadge progress={progress} />);

    expect(screen.getByText('Refined')).toBeInTheDocument();
  });

  it('renders error badge', () => {
    const progress: RefinementProgress = {
      status: 'error',
      progress: 0,
      error: 'Something went wrong',
    };

    render(<RefinementProgressBadge progress={progress} />);

    expect(screen.getByText('Failed')).toBeInTheDocument();
  });

  it('has correct styling classes', () => {
    const progress: RefinementProgress = {
      status: 'processing',
      progress: 40,
    };

    render(<RefinementProgressBadge progress={progress} />);

    const badge = screen.getByText('Refining... 40%').parentElement;
    expect(badge).toHaveClass(
      'inline-flex',
      'items-center',
      'gap-2',
      'px-2',
      'py-1',
      'rounded-md',
      'text-xs',
      'bg-blue-50',
      'text-blue-700',
      'border',
      'border-blue-200'
    );
  });

  it('shows spinning loader icon for processing state', () => {
    const progress: RefinementProgress = {
      status: 'processing',
      progress: 25,
    };

    render(<RefinementProgressBadge progress={progress} />);

    // Check for the loader icon (mocked as Loader2)
    const container = screen.getByText('Refining... 25%').parentElement;
    expect(container?.querySelector('[data-testid="loader"]')).toBeTruthy();
  });

  it('shows check icon for completed state', () => {
    const progress: RefinementProgress = {
      status: 'completed',
      progress: 100,
    };

    render(<RefinementProgressBadge progress={progress} />);

    // Check for the check icon (mocked as CheckCircle)
    const container = screen.getByText('Refined').parentElement;
    expect(container?.querySelector('[data-testid="check"]')).toBeTruthy();
  });

  it('shows error icon for error state', () => {
    const progress: RefinementProgress = {
      status: 'error',
      progress: 0,
      error: 'Network error',
    };

    render(<RefinementProgressBadge progress={progress} />);

    // Check for the error icon (mocked as XCircle)
    const container = screen.getByText('Failed').parentElement;
    expect(container?.querySelector('[data-testid="error"]')).toBeTruthy();
  });
});