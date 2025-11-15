import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BatchRefinementPreview } from '../batch-refinement-preview';
import { BatchRefinementResult, UserStory, Task } from '@/ai/types';

// Mock the UI components
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open, onOpenChange }: any) => 
    open ? <div data-testid="dialog" onClick={() => onOpenChange(false)}>{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-description">{children}</div>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialog-header">{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, disabled }: any) => (
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onCheckedChange(e.target.checked)}
      disabled={disabled}
    />
  ),
}));

describe('BatchRefinementPreview', () => {
  const mockUserStory: UserStory = {
    id: 'story-1',
    title: 'User Authentication',
    description: 'Implement user login and registration',
    acceptanceCriteria: ['Users can log in', 'Users can register'],
    tasks: [],
    tasksLoading: false,
    tasksLoaded: false,
    exported: false,
    children: [],
    level: 0,
    childrenLoading: false,
    childrenLoaded: false
  };

  const mockTask: Task = {
    id: 'task-1',
    title: 'Create login form',
    description: 'Build the login UI',
    completed: false
  };

  const mockBatchResult: BatchRefinementResult = {
    results: [
      {
        contentId: 'story-1',
        contentType: 'user-story',
        result: {
          original: mockUserStory,
          refined: {
            ...mockUserStory,
            description: 'Implement secure user login and registration with validation',
            acceptanceCriteria: [
              'Users can log in securely',
              'Users can register with validation',
              'Passwords must meet security requirements'
            ]
          },
          changes: [
            {
              field: 'description',
              originalValue: 'Implement user login and registration',
              refinedValue: 'Implement secure user login and registration with validation',
              changeType: 'modification'
            },
            {
              field: 'acceptanceCriteria',
              originalValue: 'Users can log in, Users can register',
              refinedValue: 'Users can log in securely, Users can register with validation, Passwords must meet security requirements',
              changeType: 'addition'
            }
          ],
          confidence: 0.9,
          reasoning: 'Added security considerations and validation requirements'
        },
        applied: false
      },
      {
        contentId: 'task-1',
        contentType: 'task',
        result: {
          original: mockTask,
          refined: {
            ...mockTask,
            description: 'Build the secure login UI with input validation'
          },
          changes: [
            {
              field: 'description',
              originalValue: 'Build the login UI',
              refinedValue: 'Build the secure login UI with input validation',
              changeType: 'modification'
            }
          ],
          confidence: 0.8,
          reasoning: 'Enhanced with security and validation requirements'
        },
        applied: false
      }
    ],
    overallConfidence: 0.85,
    reasoning: 'Successfully enhanced all items with security improvements',
    executionTime: 3000
  };

  const mockOnApplySelected = vi.fn();
  const mockOnApplyAll = vi.fn();
  const mockOnRejectAll = vi.fn();
  const mockOnOpenChange = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the preview dialog when open', () => {
    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={mockBatchResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    expect(screen.getByTestId('dialog')).toBeInTheDocument();
    expect(screen.getByText('Batch Refinement Preview')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    render(
      <BatchRefinementPreview
        isOpen={false}
        onOpenChange={mockOnOpenChange}
        result={mockBatchResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('displays refinement summary correctly', () => {
    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={mockBatchResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    expect(screen.getByText('2 of 2 selected')).toBeInTheDocument();
    expect(screen.getByText('85% overall confidence')).toBeInTheDocument();
    expect(screen.getByText('Successfully enhanced all items with security improvements')).toBeInTheDocument();
  });

  it('displays confidence statistics', () => {
    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={mockBatchResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    expect(screen.getByText('1 high confidence')).toBeInTheDocument();
    expect(screen.getByText('1 medium confidence')).toBeInTheDocument();
  });

  it('displays all refinement results', () => {
    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={mockBatchResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    expect(screen.getByText('User Authentication')).toBeInTheDocument();
    expect(screen.getByText('Create login form')).toBeInTheDocument();
    expect(screen.getByText('90% confidence')).toBeInTheDocument();
    expect(screen.getByText('80% confidence')).toBeInTheDocument();
  });

  it('shows change badges for each result', () => {
    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={mockBatchResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    // Should show change type badges
    expect(screen.getByText('~ description')).toBeInTheDocument();
    expect(screen.getByText('+ acceptanceCriteria')).toBeInTheDocument();
  });

  it('handles select all functionality', async () => {
    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={mockBatchResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    const selectAllButton = screen.getByText('Select All');
    fireEvent.click(selectAllButton);

    // All checkboxes should be checked
    const checkboxes = screen.getAllByRole('checkbox');
    checkboxes.forEach(checkbox => {
      expect(checkbox).toBeChecked();
    });
  });

  it('handles select none functionality', async () => {
    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={mockBatchResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    const selectNoneButton = screen.getByText('Select None');
    fireEvent.click(selectNoneButton);

    // All checkboxes should be unchecked
    const checkboxes = screen.getAllByRole('checkbox');
    checkboxes.forEach(checkbox => {
      expect(checkbox).not.toBeChecked();
    });
  });

  it('handles individual item selection', async () => {
    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={mockBatchResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    const checkboxes = screen.getAllByRole('checkbox');
    
    // Uncheck first item
    fireEvent.click(checkboxes[0]);
    expect(checkboxes[0]).not.toBeChecked();
    expect(checkboxes[1]).toBeChecked(); // Second should still be checked
  });

  it('expands and collapses item details', async () => {
    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={mockBatchResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    const showDetailsButtons = screen.getAllByText('Show Details');
    fireEvent.click(showDetailsButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('Added security considerations and validation requirements')).toBeInTheDocument();
      expect(screen.getByText('Hide Details')).toBeInTheDocument();
    });
  });

  it('shows detailed field comparisons when expanded', async () => {
    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={mockBatchResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    const showDetailsButtons = screen.getAllByText('Show Details');
    fireEvent.click(showDetailsButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('Original')).toBeInTheDocument();
      expect(screen.getByText('Refined')).toBeInTheDocument();
      expect(screen.getByText('Implement user login and registration')).toBeInTheDocument();
      expect(screen.getByText('Implement secure user login and registration with validation')).toBeInTheDocument();
    });
  });

  it('handles apply selected action', async () => {
    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={mockBatchResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    // Uncheck one item
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);

    const applySelectedButton = screen.getByText('Apply Selected (1)');
    fireEvent.click(applySelectedButton);

    expect(mockOnApplySelected).toHaveBeenCalledWith(['task-1']);
  });

  it('handles apply all action', async () => {
    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={mockBatchResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    const applyAllButton = screen.getByText('Apply All Changes');
    fireEvent.click(applyAllButton);

    expect(mockOnApplyAll).toHaveBeenCalled();
  });

  it('handles reject all action', async () => {
    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={mockBatchResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    const rejectAllButton = screen.getByText('Reject All');
    fireEvent.click(rejectAllButton);

    expect(mockOnRejectAll).toHaveBeenCalled();
  });

  it('disables apply selected when no items are selected', async () => {
    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={mockBatchResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    // Uncheck all items
    fireEvent.click(screen.getByText('Select None'));

    const applySelectedButton = screen.getByText('Apply Selected (0)');
    expect(applySelectedButton).toBeDisabled();
  });

  it('disables all buttons when applying', () => {
    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={mockBatchResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
        isApplying={true}
      />
    );

    expect(screen.getByText('Reject All')).toBeDisabled();
    expect(screen.getByText('Apply Selected (2)')).toBeDisabled();
    expect(screen.getByText('Apply All Changes')).toBeDisabled();
  });

  it('handles results with no changes', () => {
    const resultWithNoChanges: BatchRefinementResult = {
      ...mockBatchResult,
      results: [
        {
          contentId: 'story-1',
          contentType: 'user-story',
          result: {
            original: mockUserStory,
            refined: mockUserStory, // Same as original
            changes: [], // No changes
            confidence: 0.9,
            reasoning: 'Content was already optimal'
          },
          applied: false
        }
      ]
    };

    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={resultWithNoChanges}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    expect(screen.getByText('No changes')).toBeInTheDocument();
  });

  it('shows warning for low confidence results', () => {
    const lowConfidenceResult: BatchRefinementResult = {
      ...mockBatchResult,
      results: [
        {
          contentId: 'story-1',
          contentType: 'user-story',
          result: {
            ...mockBatchResult.results[0].result,
            confidence: 0.5 // Low confidence
          },
          applied: false
        }
      ],
      overallConfidence: 0.5
    };

    render(
      <BatchRefinementPreview
        isOpen={true}
        onOpenChange={mockOnOpenChange}
        result={lowConfidenceResult}
        onApplySelected={mockOnApplySelected}
        onApplyAll={mockOnApplyAll}
        onRejectAll={mockOnRejectAll}
      />
    );

    expect(screen.getByText('50% confidence')).toBeInTheDocument();
    // Should show warning icon for low confidence
    const warningIcons = screen.getAllByTestId('alert-triangle');
    expect(warningIcons.length).toBeGreaterThan(0);
  });
});