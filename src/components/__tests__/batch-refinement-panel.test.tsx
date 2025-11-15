import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BatchRefinementPanel } from '../batch-refinement-panel';
import { UserStory, Task, BatchRefinementRequest, BatchRefinementResult, RefinementProgress } from '@/ai/types';

// Mock the UI components
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open, onOpenChange }: any) => 
    open ? <div data-testid="dialog" onClick={() => onOpenChange(false)}>{children}</div> : <div>{children}</div>,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-description">{children}</div>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialog-header">{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogTrigger: ({ children }: any) => <div data-testid="dialog-trigger">{children}</div>,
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

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, disabled, placeholder }: any) => (
    <textarea
      value={value}
      onChange={onChange}
      disabled={disabled}
      placeholder={placeholder}
    />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: any) => (
    <div data-testid="select" onClick={() => onValueChange('stories-only')}>
      {children}
    </div>
  ),
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <div>{placeholder}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, className }: any) => <div className={className}>{children}</div>,
  CardContent: ({ children, className }: any) => <div className={className}>{children}</div>,
  CardHeader: ({ children, className }: any) => <div className={className}>{children}</div>,
  CardTitle: ({ children, className }: any) => <div className={className}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, className }: any) => <span className={className}>{children}</span>,
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: ({ className }: any) => <hr className={className} />,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, className }: any) => <div className={className}>{children}</div>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, className }: any) => <div className={className} data-value={value}>Progress: {value}%</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

describe('BatchRefinementPanel', () => {
  const mockUserStories: UserStory[] = [
    {
      id: 'story-1',
      title: 'User Authentication',
      description: 'Implement user login and registration',
      acceptanceCriteria: ['Users can log in', 'Users can register'],
      tasks: [
        {
          id: 'task-1',
          title: 'Create login form',
          description: 'Build the login UI',
          completed: false
        },
        {
          id: 'task-2',
          title: 'Implement authentication API',
          description: 'Backend authentication logic',
          completed: false
        }
      ],
      tasksLoading: false,
      tasksLoaded: true,
      exported: false,
      children: [
        {
          id: 'story-2',
          title: 'Password Reset',
          description: 'Allow users to reset passwords',
          acceptanceCriteria: ['Users can request password reset'],
          tasks: [],
          tasksLoading: false,
          tasksLoaded: false,
          exported: false,
          children: [],
          level: 1,
          childrenLoading: false,
          childrenLoaded: false,
          parentId: 'story-1'
        }
      ],
      level: 0,
      childrenLoading: false,
      childrenLoaded: true
    }
  ];

  const mockBatchRefinementResult: BatchRefinementResult = {
    results: [
      {
        contentId: 'story-1',
        contentType: 'user-story',
        result: {
          original: mockUserStories[0],
          refined: {
            ...mockUserStories[0],
            description: 'Implement secure user login and registration with validation'
          },
          changes: [
            {
              field: 'description',
              originalValue: 'Implement user login and registration',
              refinedValue: 'Implement secure user login and registration with validation',
              changeType: 'modification'
            }
          ],
          confidence: 0.9,
          reasoning: 'Added security considerations and validation requirements'
        },
        applied: false
      }
    ],
    overallConfidence: 0.9,
    reasoning: 'Successfully refined user stories with security improvements',
    executionTime: 2500
  };

  const mockOnBatchRefine = vi.fn();
  const mockProgress = new Map<string, RefinementProgress>();

  beforeEach(() => {
    vi.clearAllMocks();
    mockOnBatchRefine.mockResolvedValue(mockBatchRefinementResult);
  });

  it('renders the batch refinement trigger button', () => {
    render(
      <BatchRefinementPanel
        userStories={mockUserStories}
        onBatchRefine={mockOnBatchRefine}
        progress={mockProgress}
      />
    );

    expect(screen.getByText('Batch Refine')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument(); // Badge showing total items
  });

  it('disables the button when no items are available', () => {
    render(
      <BatchRefinementPanel
        userStories={[]}
        onBatchRefine={mockOnBatchRefine}
        progress={mockProgress}
      />
    );

    const button = screen.getByText('Batch Refine').closest('button');
    expect(button).toBeDisabled();
  });

  it('opens the dialog when trigger button is clicked', async () => {
    render(
      <BatchRefinementPanel
        userStories={mockUserStories}
        onBatchRefine={mockOnBatchRefine}
        progress={mockProgress}
      />
    );

    fireEvent.click(screen.getByText('Batch Refine'));
    
    await waitFor(() => {
      expect(screen.getByTestId('dialog')).toBeInTheDocument();
      expect(screen.getByText('Batch Refinement')).toBeInTheDocument();
    });
  });

  it('displays all selectable items in the dialog', async () => {
    render(
      <BatchRefinementPanel
        userStories={mockUserStories}
        onBatchRefine={mockOnBatchRefine}
        progress={mockProgress}
      />
    );

    fireEvent.click(screen.getByText('Batch Refine'));
    
    await waitFor(() => {
      expect(screen.getByText('User Authentication')).toBeInTheDocument();
      expect(screen.getByText('Password Reset')).toBeInTheDocument();
      expect(screen.getByText('Create login form')).toBeInTheDocument();
      expect(screen.getByText('Implement authentication API')).toBeInTheDocument();
    });
  });

  it('handles select all functionality', async () => {
    render(
      <BatchRefinementPanel
        userStories={mockUserStories}
        onBatchRefine={mockOnBatchRefine}
        progress={mockProgress}
      />
    );

    fireEvent.click(screen.getByText('Batch Refine'));
    
    await waitFor(() => {
      const selectAllButton = screen.getByText('Select All');
      fireEvent.click(selectAllButton);
      
      // Check that the selected count is updated
      expect(screen.getByText('4 selected')).toBeInTheDocument();
    });
  });

  it('handles clear all functionality', async () => {
    render(
      <BatchRefinementPanel
        userStories={mockUserStories}
        onBatchRefine={mockOnBatchRefine}
        progress={mockProgress}
      />
    );

    fireEvent.click(screen.getByText('Batch Refine'));
    
    await waitFor(() => {
      // First select all
      fireEvent.click(screen.getByText('Select All'));
      expect(screen.getByText('4 selected')).toBeInTheDocument();
      
      // Then clear all
      fireEvent.click(screen.getByText('Clear All'));
      expect(screen.getByText('0 selected')).toBeInTheDocument();
    });
  });

  it('handles stories only selection', async () => {
    render(
      <BatchRefinementPanel
        userStories={mockUserStories}
        onBatchRefine={mockOnBatchRefine}
        progress={mockProgress}
      />
    );

    fireEvent.click(screen.getByText('Batch Refine'));
    
    await waitFor(() => {
      fireEvent.click(screen.getByText('Stories Only'));
      // Should select only the 2 stories, not the tasks
      expect(screen.getByText('2 selected')).toBeInTheDocument();
    });
  });

  it('handles tasks only selection', async () => {
    render(
      <BatchRefinementPanel
        userStories={mockUserStories}
        onBatchRefine={mockOnBatchRefine}
        progress={mockProgress}
      />
    );

    fireEvent.click(screen.getByText('Batch Refine'));
    
    await waitFor(() => {
      fireEvent.click(screen.getByText('Tasks Only'));
      // Should select only the 2 tasks, not the stories
      expect(screen.getByText('2 selected')).toBeInTheDocument();
    });
  });

  it('handles individual item selection', async () => {
    render(
      <BatchRefinementPanel
        userStories={mockUserStories}
        onBatchRefine={mockOnBatchRefine}
        progress={mockProgress}
      />
    );

    fireEvent.click(screen.getByText('Batch Refine'));
    
    await waitFor(() => {
      const checkboxes = screen.getAllByRole('checkbox');
      fireEvent.click(checkboxes[0]); // Select first item
      expect(screen.getByText('1 selected')).toBeInTheDocument();
    });
  });

  it('validates instructions input', async () => {
    render(
      <BatchRefinementPanel
        userStories={mockUserStories}
        onBatchRefine={mockOnBatchRefine}
        progress={mockProgress}
      />
    );

    fireEvent.click(screen.getByText('Batch Refine'));
    
    await waitFor(() => {
      // Select an item
      fireEvent.click(screen.getByText('Select All'));
      
      // Try to submit without instructions
      const refineButton = screen.getByText('Refine 4 Items');
      expect(refineButton).toBeDisabled();
      
      // Add instructions
      const textarea = screen.getByPlaceholderText(/Example:/);
      fireEvent.change(textarea, { target: { value: 'Add security features' } });
      
      expect(refineButton).not.toBeDisabled();
    });
  });

  it('handles batch refinement submission', async () => {
    render(
      <BatchRefinementPanel
        userStories={mockUserStories}
        onBatchRefine={mockOnBatchRefine}
        progress={mockProgress}
      />
    );

    fireEvent.click(screen.getByText('Batch Refine'));
    
    await waitFor(() => {
      // Select items and add instructions
      fireEvent.click(screen.getByText('Select All'));
      const textarea = screen.getByPlaceholderText(/Example:/);
      fireEvent.change(textarea, { target: { value: 'Add security features' } });
      
      // Submit
      fireEvent.click(screen.getByText('Refine 4 Items'));
    });

    await waitFor(() => {
      expect(mockOnBatchRefine).toHaveBeenCalledWith({
        items: expect.arrayContaining([
          expect.objectContaining({
            contentId: 'story-1',
            contentType: 'user-story'
          })
        ]),
        instructions: 'Add security features',
        preserveStructure: true,
        propagateToChildren: false,
        selectiveApplication: true
      });
    });
  });

  it('displays progress when items are being processed', () => {
    const progressMap = new Map<string, RefinementProgress>();
    progressMap.set('story-1', {
      status: 'processing',
      progress: 50,
      message: 'Refining user story...',
      currentItem: 'User Authentication'
    });

    render(
      <BatchRefinementPanel
        userStories={mockUserStories}
        onBatchRefine={mockOnBatchRefine}
        progress={progressMap}
      />
    );

    fireEvent.click(screen.getByText('Batch Refine'));
    
    expect(screen.getByText('Processing batch refinement...')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
  });

  it('handles preserve structure option', async () => {
    render(
      <BatchRefinementPanel
        userStories={mockUserStories}
        onBatchRefine={mockOnBatchRefine}
        progress={mockProgress}
      />
    );

    fireEvent.click(screen.getByText('Batch Refine'));
    
    await waitFor(() => {
      const preserveCheckbox = screen.getByLabelText('Preserve original structure and format');
      expect(preserveCheckbox).toBeChecked(); // Default is true
      
      fireEvent.click(preserveCheckbox);
      expect(preserveCheckbox).not.toBeChecked();
    });
  });

  it('handles propagate to children option', async () => {
    render(
      <BatchRefinementPanel
        userStories={mockUserStories}
        onBatchRefine={mockOnBatchRefine}
        progress={mockProgress}
      />
    );

    fireEvent.click(screen.getByText('Batch Refine'));
    
    await waitFor(() => {
      const propagateCheckbox = screen.getByLabelText('Apply similar changes to child items');
      expect(propagateCheckbox).not.toBeChecked(); // Default is false
      
      fireEvent.click(propagateCheckbox);
      expect(propagateCheckbox).toBeChecked();
    });
  });

  it('handles selective application option', async () => {
    render(
      <BatchRefinementPanel
        userStories={mockUserStories}
        onBatchRefine={mockOnBatchRefine}
        progress={mockProgress}
      />
    );

    fireEvent.click(screen.getByText('Batch Refine'));
    
    await waitFor(() => {
      const selectiveCheckbox = screen.getByLabelText('Allow selective application of results');
      expect(selectiveCheckbox).toBeChecked(); // Default is true
      
      fireEvent.click(selectiveCheckbox);
      expect(selectiveCheckbox).not.toBeChecked();
    });
  });

  it('disables controls when processing', () => {
    const progressMap = new Map<string, RefinementProgress>();
    progressMap.set('story-1', {
      status: 'processing',
      progress: 50,
      message: 'Processing...'
    });

    render(
      <BatchRefinementPanel
        userStories={mockUserStories}
        onBatchRefine={mockOnBatchRefine}
        progress={progressMap}
        disabled={true}
      />
    );

    const button = screen.getByText('Batch Refine').closest('button');
    expect(button).toBeDisabled();
  });
});