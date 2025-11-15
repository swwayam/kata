import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { BatchRefinementProgress } from '../batch-refinement-progress';
import { RefinementProgress } from '@/ai/types';

// Mock the UI components
vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, className }: any) => (
    <div data-testid="progress" data-value={value} className={className}>
      Progress: {value}%
    </div>
  ),
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, className }: any) => (
    <div data-testid="scroll-area" className={className}>
      {children}
    </div>
  ),
}));

describe('BatchRefinementProgress', () => {
  const mockItemTitles = new Map<string, string>([
    ['story-1', 'User Authentication'],
    ['story-2', 'Password Reset'],
    ['task-1', 'Create login form'],
    ['task-2', 'Implement API']
  ]);

  const mockItemTypes = new Map<string, 'user-story' | 'task'>([
    ['story-1', 'user-story'],
    ['story-2', 'user-story'],
    ['task-1', 'task'],
    ['task-2', 'task']
  ]);

  it('renders nothing when no progress data is provided', () => {
    const emptyProgress = new Map<string, RefinementProgress>();
    
    const { container } = render(
      <BatchRefinementProgress
        progress={emptyProgress}
        itemTitles={mockItemTitles}
        itemTypes={mockItemTypes}
      />
    );

    expect(container.firstChild).toBeNull();
  });

  it('displays overall progress correctly', () => {
    const progress = new Map<string, RefinementProgress>([
      ['story-1', { status: 'processing', progress: 50, message: 'Refining story...' }],
      ['task-1', { status: 'completed', progress: 100 }]
    ]);

    render(
      <BatchRefinementProgress
        progress={progress}
        itemTitles={mockItemTitles}
        itemTypes={mockItemTypes}
      />
    );

    expect(screen.getByText('Batch Refinement Progress')).toBeInTheDocument();
    expect(screen.getByText('1/2 completed')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument(); // (50 + 100) / 2
  });

  it('displays status summary badges', () => {
    const progress = new Map<string, RefinementProgress>([
      ['story-1', { status: 'processing', progress: 50 }],
      ['story-2', { status: 'completed', progress: 100 }],
      ['task-1', { status: 'error', progress: 0, error: 'API error' }],
      ['task-2', { status: 'fallback_to_manual', progress: 0 }]
    ]);

    render(
      <BatchRefinementProgress
        progress={progress}
        itemTitles={mockItemTitles}
        itemTypes={mockItemTypes}
      />
    );

    expect(screen.getByText('1 processing')).toBeInTheDocument();
    expect(screen.getByText('1 completed')).toBeInTheDocument();
    expect(screen.getByText('1 failed')).toBeInTheDocument();
    expect(screen.getByText('1 manual fallback')).toBeInTheDocument();
  });

  it('displays individual item progress', () => {
    const progress = new Map<string, RefinementProgress>([
      ['story-1', { 
        status: 'processing', 
        progress: 75, 
        message: 'Analyzing content...',
        currentItem: 'User Authentication'
      }],
      ['task-1', { status: 'completed', progress: 100 }]
    ]);

    render(
      <BatchRefinementProgress
        progress={progress}
        itemTitles={mockItemTitles}
        itemTypes={mockItemTypes}
      />
    );

    expect(screen.getByText('User Authentication')).toBeInTheDocument();
    expect(screen.getByText('Create login form')).toBeInTheDocument();
    expect(screen.getByText('Story')).toBeInTheDocument();
    expect(screen.getByText('Task')).toBeInTheDocument();
  });

  it('shows processing status with message and current item', () => {
    const progress = new Map<string, RefinementProgress>([
      ['story-1', { 
        status: 'processing', 
        progress: 60, 
        message: 'Refining acceptance criteria...',
        currentItem: 'User Authentication'
      }]
    ]);

    render(
      <BatchRefinementProgress
        progress={progress}
        itemTitles={mockItemTitles}
        itemTypes={mockItemTypes}
      />
    );

    expect(screen.getByText('Refining acceptance criteria...')).toBeInTheDocument();
    expect(screen.getByText('Processing: User Authentication')).toBeInTheDocument();
    expect(screen.getByText('60%')).toBeInTheDocument();
  });

  it('shows error status with error message', () => {
    const progress = new Map<string, RefinementProgress>([
      ['story-1', { 
        status: 'error', 
        progress: 0, 
        error: 'Network timeout occurred'
      }]
    ]);

    render(
      <BatchRefinementProgress
        progress={progress}
        itemTitles={mockItemTitles}
        itemTypes={mockItemTypes}
      />
    );

    expect(screen.getByText('Error: Network timeout occurred')).toBeInTheDocument();
    expect(screen.getByText('error')).toBeInTheDocument();
  });

  it('shows fallback to manual status', () => {
    const progress = new Map<string, RefinementProgress>([
      ['story-1', { 
        status: 'fallback_to_manual', 
        progress: 0,
        fallbackToManual: true
      }]
    ]);

    render(
      <BatchRefinementProgress
        progress={progress}
        itemTitles={mockItemTitles}
        itemTypes={mockItemTypes}
      />
    );

    expect(screen.getByText('Automatic refinement failed. Manual editing required.')).toBeInTheDocument();
    expect(screen.getByText('fallback to manual')).toBeInTheDocument();
  });

  it('shows attempts used when multiple attempts were made', () => {
    const progress = new Map<string, RefinementProgress>([
      ['story-1', { 
        status: 'completed', 
        progress: 100,
        attemptsUsed: 3
      }]
    ]);

    render(
      <BatchRefinementProgress
        progress={progress}
        itemTitles={mockItemTitles}
        itemTypes={mockItemTypes}
      />
    );

    expect(screen.getByText('Attempts used: 3')).toBeInTheDocument();
  });

  it('applies correct styling for different statuses', () => {
    const progress = new Map<string, RefinementProgress>([
      ['story-1', { status: 'processing', progress: 50 }],
      ['story-2', { status: 'completed', progress: 100 }],
      ['task-1', { status: 'error', progress: 0 }],
      ['task-2', { status: 'fallback_to_manual', progress: 0 }]
    ]);

    render(
      <BatchRefinementProgress
        progress={progress}
        itemTitles={mockItemTitles}
        itemTypes={mockItemTypes}
      />
    );

    // Check that different status colors are applied
    const processingItem = screen.getByText('User Authentication').closest('div');
    const completedItem = screen.getByText('Password Reset').closest('div');
    const errorItem = screen.getByText('Create login form').closest('div');
    const fallbackItem = screen.getByText('Implement API').closest('div');

    expect(processingItem).toHaveClass('bg-blue-50', 'border-blue-200');
    expect(completedItem).toHaveClass('bg-green-50', 'border-green-200');
    expect(errorItem).toHaveClass('bg-red-50', 'border-red-200');
    expect(fallbackItem).toHaveClass('bg-yellow-50', 'border-yellow-200');
  });

  it('handles unknown item titles gracefully', () => {
    const progress = new Map<string, RefinementProgress>([
      ['unknown-item', { status: 'processing', progress: 50 }]
    ]);

    const emptyTitles = new Map<string, string>();
    const emptyTypes = new Map<string, 'user-story' | 'task'>();

    render(
      <BatchRefinementProgress
        progress={progress}
        itemTitles={emptyTitles}
        itemTypes={emptyTypes}
      />
    );

    expect(screen.getByText('Unknown Item')).toBeInTheDocument();
    expect(screen.getByText('Story')).toBeInTheDocument(); // Default type
  });

  it('displays correct item type icons', () => {
    const progress = new Map<string, RefinementProgress>([
      ['story-1', { status: 'processing', progress: 50 }],
      ['task-1', { status: 'processing', progress: 50 }]
    ]);

    render(
      <BatchRefinementProgress
        progress={progress}
        itemTitles={mockItemTitles}
        itemTypes={mockItemTypes}
      />
    );

    // Should show different badges for stories and tasks
    const storyBadges = screen.getAllByText('Story');
    const taskBadges = screen.getAllByText('Task');
    
    expect(storyBadges).toHaveLength(1);
    expect(taskBadges).toHaveLength(1);
  });

  it('calculates overall progress correctly with mixed statuses', () => {
    const progress = new Map<string, RefinementProgress>([
      ['story-1', { status: 'completed', progress: 100 }],
      ['story-2', { status: 'processing', progress: 50 }],
      ['task-1', { status: 'error', progress: 0 }],
      ['task-2', { status: 'idle', progress: 0 }]
    ]);

    render(
      <BatchRefinementProgress
        progress={progress}
        itemTitles={mockItemTitles}
        itemTypes={mockItemTypes}
      />
    );

    // Overall progress should be (100 + 50 + 0 + 0) / 4 = 37.5, rounded to 38
    expect(screen.getByText('38%')).toBeInTheDocument();
  });
});