import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import { HierarchicalRefinementProgress } from '../hierarchical-refinement-progress';
import type { HierarchicalRefinementProgress as ProgressType } from '../hierarchical-refinement-progress';

// Mock the UI components
vi.mock('@/components/ui/card', () => ({
  Card: ({ children, className }: any) => <div className={className} data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div data-testid="card-content">{children}</div>,
  CardHeader: ({ children }: any) => <div data-testid="card-header">{children}</div>,
  CardTitle: ({ children }: any) => <h3 data-testid="card-title">{children}</h3>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, className }: any) => (
    <div className={className} data-testid="progress" data-value={value}>
      <div style={{ width: `${value}%` }} />
    </div>
  ),
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: any) => <div data-testid="scroll-area">{children}</div>,
}));

const mockProgressData: ProgressType = {
  status: 'processing',
  overallProgress: 60,
  currentItem: {
    id: 'story-2',
    title: 'Current Story Being Processed',
    level: 1,
    type: 'story'
  },
  completedItems: [
    {
      id: 'story-1',
      title: 'Completed Root Story',
      level: 0,
      type: 'story',
      status: 'completed',
      confidence: 0.85
    },
    {
      id: 'task-1',
      title: 'Completed Task',
      level: 0,
      type: 'task',
      status: 'completed',
      confidence: 0.75
    },
    {
      id: 'story-error',
      title: 'Failed Story',
      level: 1,
      type: 'story',
      status: 'error',
      error: 'Processing failed due to invalid input'
    }
  ],
  totalItems: 5,
  estimatedTimeRemaining: 120,
  startTime: new Date(Date.now() - 60000), // Started 1 minute ago
  message: 'Processing hierarchical refinement...',
  hierarchyMap: [
    {
      id: 'story-1',
      title: 'Root Story',
      level: 0,
      type: 'story',
      children: ['story-2', 'story-3']
    },
    {
      id: 'story-2',
      title: 'Current Story Being Processed',
      level: 1,
      type: 'story',
      parentId: 'story-1',
      children: []
    },
    {
      id: 'story-3',
      title: 'Pending Story',
      level: 1,
      type: 'story',
      parentId: 'story-1',
      children: []
    },
    {
      id: 'task-1',
      title: 'Completed Task',
      level: 0,
      type: 'task',
      children: []
    },
    {
      id: 'story-error',
      title: 'Failed Story',
      level: 1,
      type: 'story',
      children: []
    }
  ]
};

describe('HierarchicalRefinementProgress', () => {
  const mockOnCancel = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders progress information correctly', () => {
    render(
      <HierarchicalRefinementProgress
        progress={mockProgressData}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText('Hierarchical Refinement Progress')).toBeInTheDocument();
    expect(screen.getByText('processing')).toBeInTheDocument();
    expect(screen.getByText('3 of 5 items')).toBeInTheDocument();
    expect(screen.getByText('60% complete')).toBeInTheDocument();
  });

  it('displays current item being processed', () => {
    render(
      <HierarchicalRefinementProgress
        progress={mockProgressData}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText('Currently processing: Current Story Being Processed')).toBeInTheDocument();
    expect(screen.getByText('Level 1 • story')).toBeInTheDocument();
  });

  it('shows status message when provided', () => {
    render(
      <HierarchicalRefinementProgress
        progress={mockProgressData}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText('Processing hierarchical refinement...')).toBeInTheDocument();
  });

  it('displays error message when status is error', () => {
    const errorProgress: ProgressType = {
      ...mockProgressData,
      status: 'error',
      error: 'Operation failed due to network error'
    };

    render(
      <HierarchicalRefinementProgress
        progress={errorProgress}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText('Operation failed due to network error')).toBeInTheDocument();
  });

  it('shows statistics correctly', () => {
    render(
      <HierarchicalRefinementProgress
        progress={mockProgressData}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText('2')).toBeInTheDocument(); // Completed count
    expect(screen.getByText('1')).toBeInTheDocument(); // Error count
    expect(screen.getByText('2')).toBeInTheDocument(); // Remaining count (5 total - 3 completed)
  });

  it('displays estimated time remaining', () => {
    render(
      <HierarchicalRefinementProgress
        progress={mockProgressData}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText('~2m 0s remaining')).toBeInTheDocument();
  });

  it('shows elapsed time', () => {
    render(
      <HierarchicalRefinementProgress
        progress={mockProgressData}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText(/Elapsed: 1m/)).toBeInTheDocument();
  });

  it('renders hierarchical progress tree', () => {
    render(
      <HierarchicalRefinementProgress
        progress={mockProgressData}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText('Progress Tree')).toBeInTheDocument();
    expect(screen.getByText('Level 0 (Root)')).toBeInTheDocument();
    expect(screen.getByText('Level 1')).toBeInTheDocument();
  });

  it('shows different status icons for different item states', () => {
    render(
      <HierarchicalRefinementProgress
        progress={mockProgressData}
        onCancel={mockOnCancel}
      />
    );

    // Should show completed, processing, and error states
    expect(screen.getByText('Completed Root Story')).toBeInTheDocument();
    expect(screen.getByText('Current Story Being Processed')).toBeInTheDocument();
    expect(screen.getByText('Failed Story')).toBeInTheDocument();
  });

  it('displays confidence scores for completed items', () => {
    render(
      <HierarchicalRefinementProgress
        progress={mockProgressData}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText('Confidence: 85%')).toBeInTheDocument();
    expect(screen.getByText('Confidence: 75%')).toBeInTheDocument();
  });

  it('shows error messages for failed items', () => {
    render(
      <HierarchicalRefinementProgress
        progress={mockProgressData}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText('Error: Processing failed due to invalid input')).toBeInTheDocument();
  });

  it('renders cancel button when processing and onCancel provided', () => {
    render(
      <HierarchicalRefinementProgress
        progress={mockProgressData}
        onCancel={mockOnCancel}
      />
    );

    const cancelButton = screen.getByText('Cancel Operation');
    expect(cancelButton).toBeInTheDocument();

    fireEvent.click(cancelButton);
    expect(mockOnCancel).toHaveBeenCalled();
  });

  it('does not show cancel button when not processing', () => {
    const completedProgress: ProgressType = {
      ...mockProgressData,
      status: 'completed',
      overallProgress: 100
    };

    render(
      <HierarchicalRefinementProgress
        progress={completedProgress}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.queryByText('Cancel Operation')).not.toBeInTheDocument();
  });

  it('does not show cancel button when onCancel not provided', () => {
    render(
      <HierarchicalRefinementProgress
        progress={mockProgressData}
      />
    );

    expect(screen.queryByText('Cancel Operation')).not.toBeInTheDocument();
  });

  it('handles idle status correctly', () => {
    const idleProgress: ProgressType = {
      ...mockProgressData,
      status: 'idle',
      overallProgress: 0,
      currentItem: undefined,
      completedItems: [],
      message: 'Ready to start refinement'
    };

    render(
      <HierarchicalRefinementProgress
        progress={idleProgress}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText('idle')).toBeInTheDocument();
    expect(screen.getByText('Ready to start refinement')).toBeInTheDocument();
    expect(screen.queryByText('Currently processing:')).not.toBeInTheDocument();
  });

  it('handles completed status correctly', () => {
    const completedProgress: ProgressType = {
      ...mockProgressData,
      status: 'completed',
      overallProgress: 100,
      currentItem: undefined,
      message: 'Hierarchical refinement completed successfully'
    };

    render(
      <HierarchicalRefinementProgress
        progress={completedProgress}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText('completed')).toBeInTheDocument();
    expect(screen.getByText('100% complete')).toBeInTheDocument();
    expect(screen.getByText('Hierarchical refinement completed successfully')).toBeInTheDocument();
  });

  it('formats time correctly for different durations', () => {
    const shortTimeProgress: ProgressType = {
      ...mockProgressData,
      estimatedTimeRemaining: 45
    };

    render(
      <HierarchicalRefinementProgress
        progress={shortTimeProgress}
        onCancel={mockOnCancel}
      />
    );

    expect(screen.getByText('~45s remaining')).toBeInTheDocument();
  });

  it('applies custom className when provided', () => {
    render(
      <HierarchicalRefinementProgress
        progress={mockProgressData}
        onCancel={mockOnCancel}
        className="custom-class"
      />
    );

    const card = screen.getByTestId('card');
    expect(card).toHaveClass('custom-class');
  });
});