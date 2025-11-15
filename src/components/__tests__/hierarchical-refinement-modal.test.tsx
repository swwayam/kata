import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { HierarchicalRefinementModal } from '../hierarchical-refinement-modal';
import { UserStory, HierarchicalRefinementRequest } from '@/ai/types';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { it } from 'node:test';
import { beforeEach } from 'node:test';
import { describe } from 'node:test';

// Mock the UI components
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-description">{children}</div>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialog-header">{children}</div>,
  DialogTitle: ({ children }: any) => <h2 data-testid="dialog-title">{children}</h2>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, ...props }: any) => (
    <textarea 
      value={value} 
      onChange={onChange} 
      data-testid="instructions-textarea"
      {...props} 
    />
  ),
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, ...props }: any) => (
    <input 
      type="checkbox" 
      checked={checked} 
      onChange={(e) => onCheckedChange(e.target.checked)}
      {...props} 
    />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select">
      <select 
        value={value} 
        onChange={(e) => onValueChange(e.target.value)}
        data-testid="depth-select"
      >
        <option value="0">Root story only</option>
        <option value="1">One level deep</option>
        <option value="2">Two levels deep</option>
        <option value="-1">All levels</option>
      </select>
      {children}
    </div>
  ),
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <span>Select value</span>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: any) => <div data-testid="scroll-area">{children}</div>,
}));

const mockRootStory: UserStory = {
  id: 'story-1',
  title: 'Root Story',
  description: 'Root story description',
  acceptanceCriteria: ['Criteria 1', 'Criteria 2'],
  tasks: [
    {
      id: 'task-1',
      title: 'Task 1',
      description: 'Task 1 description',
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
      description: 'Child story description',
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

describe('HierarchicalRefinementModal', () => {
  const mockOnClose = vi.fn();
  const mockOnRefine = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders when open', () => {
    render(
      <HierarchicalRefinementModal
        isOpen={true}
        onClose={mockOnClose}
        rootStory={mockRootStory}
        onRefine={mockOnRefine}
      />
    );

    expect(screen.getByTestId('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('dialog-title')).toHaveTextContent('Hierarchical Refinement');
  });

  it('does not render when closed', () => {
    render(
      <HierarchicalRefinementModal
        isOpen={false}
        onClose={mockOnClose}
        rootStory={mockRootStory}
        onRefine={mockOnRefine}
      />
    );

    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('displays root story information', () => {
    render(
      <HierarchicalRefinementModal
        isOpen={true}
        onClose={mockOnClose}
        rootStory={mockRootStory}
        onRefine={mockOnRefine}
      />
    );

    expect(screen.getAllByText('Root Story')).toHaveLength(3); // Appears in multiple places
    expect(screen.getByText(/Level 0.*1 children.*1 tasks/)).toBeInTheDocument();
  });

  it('shows propagation preview with affected items', () => {
    render(
      <HierarchicalRefinementModal
        isOpen={true}
        onClose={mockOnClose}
        rootStory={mockRootStory}
        onRefine={mockOnRefine}
      />
    );

    expect(screen.getByText('Propagation Preview')).toBeInTheDocument();
    expect(screen.getByText(/3 items affected/)).toBeInTheDocument();
  });

  it('allows changing propagation depth', async () => {
    render(
      <HierarchicalRefinementModal
        isOpen={true}
        onClose={mockOnClose}
        rootStory={mockRootStory}
        onRefine={mockOnRefine}
      />
    );

    const depthSelect = screen.getByTestId('depth-select');
    fireEvent.change(depthSelect, { target: { value: '1' } });

    await waitFor(() => {
      expect(depthSelect).toHaveValue('1');
    });
  });

  it('enables/disables preserve structure option', () => {
    render(
      <HierarchicalRefinementModal
        isOpen={true}
        onClose={mockOnClose}
        rootStory={mockRootStory}
        onRefine={mockOnRefine}
      />
    );

    const preserveCheckbox = screen.getByLabelText(/preserve original structure/i);
    expect(preserveCheckbox).toBeChecked();

    fireEvent.click(preserveCheckbox);
    expect(preserveCheckbox).not.toBeChecked();
  });

  it('enables/disables selective application option', () => {
    render(
      <HierarchicalRefinementModal
        isOpen={true}
        onClose={mockOnClose}
        rootStory={mockRootStory}
        onRefine={mockOnRefine}
      />
    );

    const selectiveCheckbox = screen.getByLabelText(/allow selective application/i);
    expect(selectiveCheckbox).not.toBeChecked();

    fireEvent.click(selectiveCheckbox);
    expect(selectiveCheckbox).toBeChecked();
  });

  it('calls onRefine with correct parameters when submitted', async () => {
    render(
      <HierarchicalRefinementModal
        isOpen={true}
        onClose={mockOnClose}
        rootStory={mockRootStory}
        onRefine={mockOnRefine}
      />
    );

    const instructionsTextarea = screen.getByTestId('instructions-textarea');
    fireEvent.change(instructionsTextarea, { 
      target: { value: 'Make it more detailed' } 
    });

    const submitButton = screen.getByText('Refine Hierarchy');
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockOnRefine).toHaveBeenCalledWith({
        rootItem: mockRootStory,
        instructions: 'Make it more detailed',
        preserveStructure: true,
        propagationDepth: undefined,
        selectiveApplication: false
      });
    });
  });

  it('calls onClose when cancelled', () => {
    render(
      <HierarchicalRefinementModal
        isOpen={true}
        onClose={mockOnClose}
        rootStory={mockRootStory}
        onRefine={mockOnRefine}
      />
    );

    const cancelButton = screen.getByText('Cancel');
    fireEvent.click(cancelButton);

    expect(mockOnClose).toHaveBeenCalled();
  });

  it('disables submit button when no instructions provided', () => {
    render(
      <HierarchicalRefinementModal
        isOpen={true}
        onClose={mockOnClose}
        rootStory={mockRootStory}
        onRefine={mockOnRefine}
      />
    );

    const submitButton = screen.getByText('Refine Hierarchy');
    expect(submitButton).toBeDisabled();
  });

  it('shows processing state when isProcessing is true', () => {
    render(
      <HierarchicalRefinementModal
        isOpen={true}
        onClose={mockOnClose}
        rootStory={mockRootStory}
        onRefine={mockOnRefine}
        isProcessing={true}
      />
    );

    expect(screen.getByText('Refining Hierarchy...')).toBeInTheDocument();
  });

  it('shows warning for large operations', () => {
    const largeStory: UserStory = {
      ...mockRootStory,
      children: Array.from({ length: 12 }, (_, i) => ({
        id: `child-${i}`,
        title: `Child ${i}`,
        description: `Child ${i} description`,
        acceptanceCriteria: ['Criteria'],
        tasks: [],
        tasksLoading: false,
        tasksLoaded: false,
        exported: false,
        level: 1,
        children: [],
        childrenLoading: false,
        childrenLoaded: true,
        parentId: mockRootStory.id
      }))
    };

    render(
      <HierarchicalRefinementModal
        isOpen={true}
        onClose={mockOnClose}
        rootStory={largeStory}
        onRefine={mockOnRefine}
      />
    );

    expect(screen.getByText('Large Operation')).toBeInTheDocument();
    expect(screen.getByText(/may take several minutes/)).toBeInTheDocument();
  });

  it('calculates impact summary correctly', () => {
    render(
      <HierarchicalRefinementModal
        isOpen={true}
        onClose={mockOnClose}
        rootStory={mockRootStory}
        onRefine={mockOnRefine}
      />
    );

    expect(screen.getByText('Impact Summary')).toBeInTheDocument();
    // Check for individual parts since they are in separate elements
    expect(screen.getByText('2 stories')).toBeInTheDocument();
    expect(screen.getByText('1 tasks')).toBeInTheDocument();
  });
});