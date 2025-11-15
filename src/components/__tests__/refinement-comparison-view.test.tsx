import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { RefinementComparisonView } from '../refinement-comparison-view';
import { RefinementResult, UserStory, Task, ContentChange } from '@/ai/types';

import { vi } from 'vitest';

// Mock the UI components
vi.mock('@/components/ui/card', () => ({
  Card: ({ children, className }: any) => <div className={className} data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div data-testid="card-content">{children}</div>,
  CardHeader: ({ children }: any) => <div data-testid="card-header">{children}</div>,
  CardTitle: ({ children }: any) => <h3 data-testid="card-title">{children}</h3>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, className, ...props }: any) => (
    <button 
      onClick={onClick} 
      disabled={disabled} 
      className={className}
      data-testid="button"
      {...props}
    >
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, className }: any) => (
    <span className={className} data-variant={variant} data-testid="badge">{children}</span>
  ),
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: () => <hr data-testid="separator" />,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, className }: any) => (
    <div className={className} data-testid="scroll-area">{children}</div>
  ),
}));

describe('RefinementComparisonView', () => {
  const mockOnAccept = vi.fn();
  const mockOnReject = vi.fn();

  const originalStory: UserStory = {
    id: 'story-1',
    title: 'Original Title',
    description: 'Original description',
    acceptanceCriteria: ['Original criteria 1', 'Original criteria 2'],
    tasks: [],
    tasksLoading: false,
    tasksLoaded: false,
    exported: false,
    priority: 'High',
    estimatedEffort: 5,
    children: [],
    level: 0,
    childrenLoading: false,
    childrenLoaded: false,
  };

  const refinedStory: UserStory = {
    ...originalStory,
    title: 'Refined Title',
    description: 'Refined description with more details',
    acceptanceCriteria: ['Refined criteria 1', 'Refined criteria 2', 'Additional criteria'],
    priority: 'Medium',
    estimatedEffort: 8,
  };

  const changes: ContentChange[] = [
    {
      field: 'title',
      originalValue: 'Original Title',
      refinedValue: 'Refined Title',
      changeType: 'modification',
    },
  ];

  const mockResult: RefinementResult<UserStory> = {
    original: originalStory,
    refined: refinedStory,
    changes,
    confidence: 0.85,
    reasoning: 'Improved clarity and added more specific acceptance criteria',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing', () => {
    const { container } = render(
      <RefinementComparisonView
        result={mockResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders with different confidence levels', () => {
    const highConfidenceResult = { ...mockResult, confidence: 0.9 };
    const { container } = render(
      <RefinementComparisonView
        result={highConfidenceResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders with processing state', () => {
    const { container } = render(
      <RefinementComparisonView
        result={mockResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
        isProcessing={true}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders with task result', () => {
    const originalTask: Task = {
      id: 'task-1',
      title: 'Original Task',
      description: 'Original task description',
      completed: false,
    };

    const refinedTask: Task = {
      ...originalTask,
      title: 'Refined Task',
      description: 'Refined task description with more details',
    };

    const taskResult: RefinementResult<Task> = {
      original: originalTask,
      refined: refinedTask,
      changes: [],
      confidence: 0.75,
      reasoning: 'Improved task clarity',
    };

    const { container } = render(
      <RefinementComparisonView
        result={taskResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );
    expect(container).toBeTruthy();
  });
});