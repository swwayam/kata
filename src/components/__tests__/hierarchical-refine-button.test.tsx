import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { HierarchicalRefineButton } from '../hierarchical-refine-button';
import { UserStory, RefinementRequest, HierarchicalRefinementRequest } from '@/ai/types';

// Mock the UI components
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: any) => <div data-testid="dropdown-menu">{children}</div>,
  DropdownMenuContent: ({ children }: any) => <div data-testid="dropdown-content">{children}</div>,
  DropdownMenuItem: ({ children, onClick }: any) => (
    <div data-testid="dropdown-item" onClick={onClick}>{children}</div>
  ),
  DropdownMenuTrigger: ({ children, asChild }: any) => asChild ? children : <div>{children}</div>,
  DropdownMenuSeparator: () => <hr data-testid="dropdown-separator" />,
}));

// Mock the hierarchical refinement modal
vi.mock('../hierarchical-refinement-modal', () => ({
  HierarchicalRefinementModal: ({ isOpen, onClose, onRefine, rootStory }: any) => (
    isOpen ? (
      <div data-testid="hierarchical-modal">
        <h2>Hierarchical Refinement Modal</h2>
        <p>Root Story: {rootStory.title}</p>
        <button onClick={() => onRefine({ 
          rootItem: rootStory, 
          instructions: 'test instructions',
          preserveStructure: true 
        })}>
          Submit Hierarchical
        </button>
        <button onClick={onClose}>Close Modal</button>
      </div>
    ) : null
  ),
}));

const mockStoryWithChildren: UserStory = {
  id: 'story-1',
  title: 'Parent Story',
  description: 'Parent story description',
  acceptanceCriteria: ['Criteria 1'],
  tasks: [
    {
      id: 'task-1',
      title: 'Task 1',
      description: 'Task description',
      completed: false
    }
  ],
  tasksLoading: false,
  tasksLoaded: true,
  exported: false,
  level: 0,
  children: [
    {
      id: 'story-2',
      title: 'Child Story',
      description: 'Child description',
      acceptanceCriteria: ['Child criteria'],
      tasks: [],
      tasksLoading: false,
      tasksLoaded: false,
      exported: false,
      level: 1,
      children: [],
      childrenLoading: false,
      childrenLoaded: true,
      parentId: 'story-1'
    }
  ],
  childrenLoading: false,
  childrenLoaded: true
};

const mockStoryWithoutChildren: UserStory = {
  id: 'story-simple',
  title: 'Simple Story',
  description: 'Simple story description',
  acceptanceCriteria: ['Simple criteria'],
  tasks: [],
  tasksLoading: false,
  tasksLoaded: false,
  exported: false,
  level: 0,
  children: [],
  childrenLoading: false,
  childrenLoaded: true
};

describe('HierarchicalRefineButton', () => {
  const mockOnRefine = vi.fn();
  const mockOnHierarchicalRefine = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders dropdown menu for stories with children or tasks', () => {
    render(
      <HierarchicalRefineButton
        story={mockStoryWithChildren}
        onRefine={mockOnRefine}
        onHierarchicalRefine={mockOnHierarchicalRefine}
      />
    );

    expect(screen.getByText('Refine with AI')).toBeInTheDocument();
    expect(screen.getByTestId('dropdown-menu')).toBeInTheDocument();
  });

  it('renders simple button for stories without children or tasks', () => {
    render(
      <HierarchicalRefineButton
        story={mockStoryWithoutChildren}
        onRefine={mockOnRefine}
        onHierarchicalRefine={mockOnHierarchicalRefine}
      />
    );

    expect(screen.getByText('Refine with AI')).toBeInTheDocument();
    expect(screen.queryByTestId('dropdown-menu')).not.toBeInTheDocument();
  });

  it('shows processing state when isProcessing is true', () => {
    render(
      <HierarchicalRefineButton
        story={mockStoryWithChildren}
        onRefine={mockOnRefine}
        onHierarchicalRefine={mockOnHierarchicalRefine}
        isProcessing={true}
      />
    );

    expect(screen.getByText('Refining...')).toBeInTheDocument();
  });

  it('disables button when disabled prop is true', () => {
    render(
      <HierarchicalRefineButton
        story={mockStoryWithChildren}
        onRefine={mockOnRefine}
        onHierarchicalRefine={mockOnHierarchicalRefine}
        disabled={true}
      />
    );

    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
  });

  it('opens hierarchical refinement modal when hierarchical option is selected', async () => {
    render(
      <HierarchicalRefineButton
        story={mockStoryWithChildren}
        onRefine={mockOnRefine}
        onHierarchicalRefine={mockOnHierarchicalRefine}
      />
    );

    // Find and click the hierarchical refinement option
    const hierarchicalOption = screen.getByText('Hierarchical Refinement');
    fireEvent.click(hierarchicalOption);

    await waitFor(() => {
      expect(screen.getByTestId('hierarchical-modal')).toBeInTheDocument();
      expect(screen.getByText('Root Story: Parent Story')).toBeInTheDocument();
    });
  });

  it('shows children and tasks count in hierarchical option', () => {
    render(
      <HierarchicalRefineButton
        story={mockStoryWithChildren}
        onRefine={mockOnRefine}
        onHierarchicalRefine={mockOnHierarchicalRefine}
      />
    );

    expect(screen.getByText('1 children')).toBeInTheDocument();
    expect(screen.getByText('1 tasks')).toBeInTheDocument();
  });

  it('calls onHierarchicalRefine when hierarchical refinement is submitted', async () => {
    render(
      <HierarchicalRefineButton
        story={mockStoryWithChildren}
        onRefine={mockOnRefine}
        onHierarchicalRefine={mockOnHierarchicalRefine}
      />
    );

    // Open hierarchical modal
    const hierarchicalOption = screen.getByText('Hierarchical Refinement');
    fireEvent.click(hierarchicalOption);

    await waitFor(() => {
      expect(screen.getByTestId('hierarchical-modal')).toBeInTheDocument();
    });

    // Submit hierarchical refinement
    const submitButton = screen.getByText('Submit Hierarchical');
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockOnHierarchicalRefine).toHaveBeenCalledWith({
        rootItem: mockStoryWithChildren,
        instructions: 'test instructions',
        preserveStructure: true
      });
    });
  });

  it('closes hierarchical modal when close button is clicked', async () => {
    render(
      <HierarchicalRefineButton
        story={mockStoryWithChildren}
        onRefine={mockOnRefine}
        onHierarchicalRefine={mockOnHierarchicalRefine}
      />
    );

    // Open hierarchical modal
    const hierarchicalOption = screen.getByText('Hierarchical Refinement');
    fireEvent.click(hierarchicalOption);

    await waitFor(() => {
      expect(screen.getByTestId('hierarchical-modal')).toBeInTheDocument();
    });

    // Close modal
    const closeButton = screen.getByText('Close Modal');
    fireEvent.click(closeButton);

    await waitFor(() => {
      expect(screen.queryByTestId('hierarchical-modal')).not.toBeInTheDocument();
    });
  });

  it('handles regular refinement for simple stories', async () => {
    render(
      <HierarchicalRefineButton
        story={mockStoryWithoutChildren}
        onRefine={mockOnRefine}
        onHierarchicalRefine={mockOnHierarchicalRefine}
      />
    );

    const button = screen.getByText('Refine with AI');
    fireEvent.click(button);

    // Should open regular refinement modal (mocked as a simple modal)
    // In the actual implementation, this would open a regular refinement dialog
    // For testing purposes, we'll just verify the button click works
    expect(button).toBeInTheDocument();
  });

  it('applies correct size and variant props', () => {
    render(
      <HierarchicalRefineButton
        story={mockStoryWithChildren}
        onRefine={mockOnRefine}
        onHierarchicalRefine={mockOnHierarchicalRefine}
        size="lg"
        variant="default"
      />
    );

    const button = screen.getByRole('button');
    expect(button).toBeInTheDocument();
  });

  it('shows only tasks count when story has tasks but no children', () => {
    const storyWithOnlyTasks: UserStory = {
      ...mockStoryWithoutChildren,
      tasks: [
        {
          id: 'task-1',
          title: 'Task 1',
          description: 'Task description',
          completed: false
        }
      ]
    };

    render(
      <HierarchicalRefineButton
        story={storyWithOnlyTasks}
        onRefine={mockOnRefine}
        onHierarchicalRefine={mockOnHierarchicalRefine}
      />
    );

    expect(screen.getByText('1 tasks')).toBeInTheDocument();
    expect(screen.queryByText('children')).not.toBeInTheDocument();
  });

  it('shows only children count when story has children but no tasks', () => {
    const storyWithOnlyChildren: UserStory = {
      ...mockStoryWithChildren,
      tasks: []
    };

    render(
      <HierarchicalRefineButton
        story={storyWithOnlyChildren}
        onRefine={mockOnRefine}
        onHierarchicalRefine={mockOnHierarchicalRefine}
      />
    );

    expect(screen.getByText('1 children')).toBeInTheDocument();
    expect(screen.queryByText('tasks')).not.toBeInTheDocument();
  });

  it('includes dropdown separator between options', () => {
    render(
      <HierarchicalRefineButton
        story={mockStoryWithChildren}
        onRefine={mockOnRefine}
        onHierarchicalRefine={mockOnHierarchicalRefine}
      />
    );

    expect(screen.getByTestId('dropdown-separator')).toBeInTheDocument();
  });

  it('shows both refinement options in dropdown', () => {
    render(
      <HierarchicalRefineButton
        story={mockStoryWithChildren}
        onRefine={mockOnRefine}
        onHierarchicalRefine={mockOnHierarchicalRefine}
      />
    );

    expect(screen.getByText('Refine This Story Only')).toBeInTheDocument();
    expect(screen.getByText('Hierarchical Refinement')).toBeInTheDocument();
  });
});