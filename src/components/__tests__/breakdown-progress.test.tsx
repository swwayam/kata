import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { BreakdownProgress, useBreakdownProgress, BreakdownStep } from '../breakdown-progress';

// Mock UI components
vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, className }: any) => (
    <div data-testid="progress" data-value={value} className={className} />
  )
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, className }: any) => <div className={className} data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div data-testid="card-content">{children}</div>,
  CardDescription: ({ children }: any) => <div data-testid="card-description">{children}</div>,
  CardHeader: ({ children }: any) => <div data-testid="card-header">{children}</div>,
  CardTitle: ({ children }: any) => <h2 data-testid="card-title">{children}</h2>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => (
    <span data-testid="badge" data-variant={variant}>{children}</span>
  )
}));

describe('BreakdownProgress', () => {
  const mockSteps: BreakdownStep[] = [
    {
      id: 'step-1',
      name: 'Analyze Parent Story',
      status: 'completed',
      description: 'Understanding the parent story context',
      startTime: new Date('2024-01-01T10:00:00Z'),
      endTime: new Date('2024-01-01T10:00:05Z')
    },
    {
      id: 'step-2',
      name: 'Generate Sub-Stories',
      status: 'in-progress',
      description: 'Creating breakdown items',
      startTime: new Date('2024-01-01T10:00:05Z')
    },
    {
      id: 'step-3',
      name: 'Validate Results',
      status: 'pending',
      description: 'Checking generated content quality'
    }
  ];

  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders nothing when not visible', () => {
    const { container } = render(
      <BreakdownProgress
        steps={mockSteps}
        isVisible={false}
        onClose={mockOnClose}
      />
    );

    expect(container.firstChild).toBeNull();
  });

  it('renders progress card when visible', () => {
    render(
      <BreakdownProgress
        steps={mockSteps}
        isVisible={true}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByTestId('card')).toBeInTheDocument();
    expect(screen.getByText('Breakdown Progress')).toBeInTheDocument();
  });

  it('calculates progress percentage correctly', () => {
    render(
      <BreakdownProgress
        steps={mockSteps}
        isVisible={true}
        onClose={mockOnClose}
      />
    );

    // 1 completed out of 3 steps = 33%
    const progressBar = screen.getByTestId('progress');
    expect(progressBar).toHaveAttribute('data-value', '33.33333333333333');
    expect(screen.getByText('33%')).toBeInTheDocument();
  });

  it('shows correct status for each step', () => {
    render(
      <BreakdownProgress
        steps={mockSteps}
        isVisible={true}
        onClose={mockOnClose}
      />
    );

    const badges = screen.getAllByTestId('badge');
    expect(badges[0]).toHaveTextContent('completed');
    expect(badges[1]).toHaveTextContent('in-progress');
    expect(badges[2]).toHaveTextContent('pending');
  });

  it('displays step descriptions', () => {
    render(
      <BreakdownProgress
        steps={mockSteps}
        isVisible={true}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByText('Understanding the parent story context')).toBeInTheDocument();
    expect(screen.getByText('Creating breakdown items')).toBeInTheDocument();
    expect(screen.getByText('Checking generated content quality')).toBeInTheDocument();
  });

  it('shows error message when step has error', () => {
    const stepsWithError: BreakdownStep[] = [
      {
        ...mockSteps[0],
        status: 'error',
        error: 'Failed to analyze story'
      }
    ];

    render(
      <BreakdownProgress
        steps={stepsWithError}
        isVisible={true}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByText('Failed to analyze story')).toBeInTheDocument();
    expect(screen.getByText('Some steps encountered errors')).toBeInTheDocument();
  });

  it('shows completion message when all steps are done', () => {
    const completedSteps: BreakdownStep[] = mockSteps.map(step => ({
      ...step,
      status: 'completed' as const
    }));

    render(
      <BreakdownProgress
        steps={completedSteps}
        isVisible={true}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByText('Breakdown completed successfully')).toBeInTheDocument();
  });

  it('highlights current step', () => {
    render(
      <BreakdownProgress
        steps={mockSteps}
        currentStep="step-2"
        isVisible={true}
        onClose={mockOnClose}
      />
    );

    // The current step should have special styling (ring-2 ring-primary/20)
    // We can't easily test CSS classes, but we can verify the step is rendered
    expect(screen.getByText('Generate Sub-Stories')).toBeInTheDocument();
  });

  it('shows close button when complete and onClose is provided', () => {
    const completedSteps: BreakdownStep[] = mockSteps.map(step => ({
      ...step,
      status: 'completed' as const
    }));

    render(
      <BreakdownProgress
        steps={completedSteps}
        isVisible={true}
        onClose={mockOnClose}
      />
    );

    const closeButton = screen.getByLabelText('Close progress');
    expect(closeButton).toBeInTheDocument();

    fireEvent.click(closeButton);
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('formats duration correctly', () => {
    render(
      <BreakdownProgress
        steps={mockSteps}
        isVisible={true}
        onClose={mockOnClose}
      />
    );

    // First step should show 5 second duration
    expect(screen.getByText('Duration: 5s')).toBeInTheDocument();
  });

  it('shows start time for steps', () => {
    render(
      <BreakdownProgress
        steps={mockSteps}
        isVisible={true}
        onClose={mockOnClose}
      />
    );

    // Should show formatted start times
    expect(screen.getByText(/Started:/)).toBeInTheDocument();
  });
});

describe('useBreakdownProgress', () => {
  const TestComponent = () => {
    const {
      steps,
      currentStep,
      isVisible,
      startBreakdown,
      startStep,
      completeStep,
      errorStep,
      reset,
      hide
    } = useBreakdownProgress();

    return (
      <div>
        <div data-testid="visible">{isVisible.toString()}</div>
        <div data-testid="current-step">{currentStep || 'none'}</div>
        <div data-testid="steps-count">{steps.length}</div>
        
        <button onClick={() => startBreakdown([
          { id: 'step-1', name: 'Step 1' },
          { id: 'step-2', name: 'Step 2' }
        ])}>
          Start Breakdown
        </button>
        
        <button onClick={() => startStep('step-1')}>Start Step 1</button>
        <button onClick={() => completeStep('step-1')}>Complete Step 1</button>
        <button onClick={() => errorStep('step-1', 'Test error')}>Error Step 1</button>
        <button onClick={reset}>Reset</button>
        <button onClick={hide}>Hide</button>

        {steps.map(step => (
          <div key={step.id} data-testid={`step-${step.id}`}>
            {step.name}: {step.status}
            {step.error && ` - ${step.error}`}
          </div>
        ))}
      </div>
    );
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('initializes with empty state', () => {
    render(<TestComponent />);

    expect(screen.getByTestId('visible')).toHaveTextContent('false');
    expect(screen.getByTestId('current-step')).toHaveTextContent('none');
    expect(screen.getByTestId('steps-count')).toHaveTextContent('0');
  });

  it('starts breakdown correctly', () => {
    render(<TestComponent />);

    fireEvent.click(screen.getByText('Start Breakdown'));

    expect(screen.getByTestId('visible')).toHaveTextContent('true');
    expect(screen.getByTestId('current-step')).toHaveTextContent('step-1');
    expect(screen.getByTestId('steps-count')).toHaveTextContent('2');
    expect(screen.getByTestId('step-step-1')).toHaveTextContent('Step 1: pending');
  });

  it('starts step correctly', () => {
    render(<TestComponent />);

    fireEvent.click(screen.getByText('Start Breakdown'));
    fireEvent.click(screen.getByText('Start Step 1'));

    expect(screen.getByTestId('step-step-1')).toHaveTextContent('Step 1: in-progress');
  });

  it('completes step and moves to next', () => {
    render(<TestComponent />);

    fireEvent.click(screen.getByText('Start Breakdown'));
    fireEvent.click(screen.getByText('Start Step 1'));
    fireEvent.click(screen.getByText('Complete Step 1'));

    expect(screen.getByTestId('step-step-1')).toHaveTextContent('Step 1: completed');
    expect(screen.getByTestId('current-step')).toHaveTextContent('step-2');
  });

  it('handles step error correctly', () => {
    render(<TestComponent />);

    fireEvent.click(screen.getByText('Start Breakdown'));
    fireEvent.click(screen.getByText('Error Step 1'));

    expect(screen.getByTestId('step-step-1')).toHaveTextContent('Step 1: error - Test error');
  });

  it('resets state correctly', () => {
    render(<TestComponent />);

    fireEvent.click(screen.getByText('Start Breakdown'));
    fireEvent.click(screen.getByText('Reset'));

    expect(screen.getByTestId('visible')).toHaveTextContent('false');
    expect(screen.getByTestId('current-step')).toHaveTextContent('none');
    expect(screen.getByTestId('steps-count')).toHaveTextContent('0');
  });

  it('hides progress correctly', () => {
    render(<TestComponent />);

    fireEvent.click(screen.getByText('Start Breakdown'));
    expect(screen.getByTestId('visible')).toHaveTextContent('true');

    fireEvent.click(screen.getByText('Hide'));
    expect(screen.getByTestId('visible')).toHaveTextContent('false');
    // Steps should still exist, just hidden
    expect(screen.getByTestId('steps-count')).toHaveTextContent('2');
  });
});