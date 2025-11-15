import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { HierarchicalRefinementPreview } from '../hierarchical-refinement-preview';
import { HierarchicalRefinementResult, UserStory, ContentChange } from '@/ai/types';

// Mock the UI components
vi.mock('@/components/ui/card', () => ({
  Card: ({ children, className }: any) => <div className={className} data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div data-testid="card-content">{children}</div>,
  CardHeader: ({ children }: any) => <div data-testid="card-header">{children}</div>,
  CardTitle: ({ children }: any) => <h3 data-testid="card-title">{children}</h3>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>
      {children}
    </button>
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

vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: ({ children, open }: any) => <div data-testid="collapsible">{open && children}</div>,
  CollapsibleContent: ({ children }: any) => <div data-testid="collapsible-content">{children}</div>,
  CollapsibleTrigger: ({ children, asChild }: any) => asChild ? children : <div data-testid="collapsible-trigger">{children}</div>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: any) => <div data-testid="scroll-area">{children}</div>,
}));

const mockOriginalStory: UserStory = {
  id: 'story-1',
  title: 'Original Story Title',
  description: 'Original story description',
  acceptanceCriteria: ['Original criteria 1', 'Original criteria 2'],
  tasks: [],
  tasksLoading: false,
  tasksLoaded: false,
  exported: false,
  level: 0,
  children: [],
  childrenLoading: false,
  childrenLoaded: true
};

const mockRefinedStory: UserStory = {
  id: 'story-1',
  title: 'Refined Story Title',
  description: 'Refined story description with more details',
  acceptanceCriteria: ['Refined criteria 1', 'Refined criteria 2', 'New criteria 3'],
  tasks: [],
  tasksLoading: false,
  tasksLoaded: false,
  exported: false,
  level: 0,
  children: [],
  childrenLoading: false,
  childrenLoaded: true
};

const mockChanges: ContentChange[] = [
  {
    field: 'title',
    originalValue: 'Original Story Title',
    refinedValue: 'Refined Story Title',
    changeType: 'modification'
  },
  {
    field: 'description',
    originalValue: 'Original story description',
    refinedValue: 'Refined story description with more details',
    changeType: 'modification'
  },
  {
    field: 'acceptanceCriteria',
    originalValue: 'Original criteria 1, Original criteria 2',
    refinedValue: 'Refined criteria 1, Refined criteria 2, New criteria 3',
    changeType: 'addition'
  }
];

const mockHierarchicalResult: HierarchicalRefinementResult = {
  rootResult: {
    original: mockOriginalStory,
    refined: mockRefinedStory,
    changes: mockChanges,
    confidence: 0.85,
    reasoning: 'Enhanced the story with more specific details and clearer acceptance criteria'
  },
  childResults: [
    {
      level: 1,
      parentId: 'story-1',
      result: {
        original: {
          ...mockOriginalStory,
          id: 'story-2',
          title: 'Child Story',
          level: 1,
          parentId: 'story-1'
        },
        refined: {
          ...mockRefinedStory,
          id: 'story-2',
          title: 'Refined Child Story',
          level: 1,
          parentId: 'story-1'
        },
        changes: [
          {
            field: 'title',
            originalValue: 'Child Story',
            refinedValue: 'Refined Child Story',
            changeType: 'modification'
          }
        ],
        confidence: 0.75,
        reasoning: 'Updated child story to align with parent improvements'
      },
      applied: false
    }
  ],
  propagationSummary: {
    totalItems: 2,
    itemsRefined: 2,
    levelsAffected: 2
  },
  overallConfidence: 0.8,
  reasoning: 'Applied hierarchical refinement to improve story clarity and consistency',
  executionTime: 5000
};

describe('HierarchicalRefinementPreview', () => {
  const mockOnAccept = vi.fn();
  const mockOnReject = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders hierarchical refinement results', () => {
    render(
      <HierarchicalRefinementPreview
        result={mockHierarchicalResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );

    expect(screen.getByText('Hierarchical Refinement Results')).toBeInTheDocument();
    expect(screen.getByText('80% overall confidence')).toBeInTheDocument();
  });

  it('displays operation summary', () => {
    render(
      <HierarchicalRefinementPreview
        result={mockHierarchicalResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );

    expect(screen.getByText('2')).toBeInTheDocument(); // Total Items
    expect(screen.getByText('2')).toBeInTheDocument(); // Items Refined
    expect(screen.getByText('2')).toBeInTheDocument(); // Levels Affected
  });

  it('shows selection controls', () => {
    render(
      <HierarchicalRefinementPreview
        result={mockHierarchicalResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );

    expect(screen.getByText('Selection Controls')).toBeInTheDocument();
    expect(screen.getByText('Select All')).toBeInTheDocument();
    expect(screen.getByText('Select None')).toBeInTheDocument();
    expect(screen.getByText('High Confidence Only')).toBeInTheDocument();
  });

  it('displays root story with changes', () => {
    render(
      <HierarchicalRefinementPreview
        result={mockHierarchicalResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );

    expect(screen.getByText('Original Story Title')).toBeInTheDocument();
    expect(screen.getByText('85%')).toBeInTheDocument(); // Confidence
    expect(screen.getByText('3 changes')).toBeInTheDocument();
  });

  it('displays child stories with proper level indicators', () => {
    render(
      <HierarchicalRefinementPreview
        result={mockHierarchicalResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );

    expect(screen.getByText('Child Story')).toBeInTheDocument();
    expect(screen.getByText('L1')).toBeInTheDocument(); // Level indicator
    expect(screen.getByText('75%')).toBeInTheDocument(); // Child confidence
  });

  it('allows selecting and deselecting items', () => {
    render(
      <HierarchicalRefinementPreview
        result={mockHierarchicalResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(2); // Root + 1 child

    // Initially, high confidence items should be selected
    expect(checkboxes[0]).toBeChecked(); // Root story (85% confidence)
    expect(checkboxes[1]).not.toBeChecked(); // Child story (75% confidence, below 80% threshold)

    // Toggle selection
    fireEvent.click(checkboxes[1]);
    expect(checkboxes[1]).toBeChecked();
  });

  it('updates selection count when items are selected/deselected', () => {
    render(
      <HierarchicalRefinementPreview
        result={mockHierarchicalResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );

    expect(screen.getByText('1 of 2 items selected')).toBeInTheDocument();

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[1]); // Select child story

    expect(screen.getByText('2 of 2 items selected')).toBeInTheDocument();
  });

  it('calls onAccept with selected item IDs', async () => {
    render(
      <HierarchicalRefinementPreview
        result={mockHierarchicalResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );

    const acceptButton = screen.getByText(/Apply Selected Changes/);
    fireEvent.click(acceptButton);

    await waitFor(() => {
      expect(mockOnAccept).toHaveBeenCalledWith(['root']);
    });
  });

  it('calls onReject when keep original is clicked', () => {
    render(
      <HierarchicalRefinementPreview
        result={mockHierarchicalResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );

    const rejectButton = screen.getByText('Keep Original');
    fireEvent.click(rejectButton);

    expect(mockOnReject).toHaveBeenCalled();
  });

  it('disables accept button when no items selected', () => {
    render(
      <HierarchicalRefinementPreview
        result={mockHierarchicalResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );

    const selectNoneButton = screen.getByText('Select None');
    fireEvent.click(selectNoneButton);

    const acceptButton = screen.getByText(/Apply Selected Changes/);
    expect(acceptButton).toBeDisabled();
  });

  it('selects all items when Select All is clicked', () => {
    render(
      <HierarchicalRefinementPreview
        result={mockHierarchicalResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );

    const selectAllButton = screen.getByText('Select All');
    fireEvent.click(selectAllButton);

    expect(screen.getByText('2 of 2 items selected')).toBeInTheDocument();
  });

  it('selects only high confidence items when High Confidence Only is clicked', () => {
    render(
      <HierarchicalRefinementPreview
        result={mockHierarchicalResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );

    const selectAllButton = screen.getByText('Select All');
    fireEvent.click(selectAllButton); // First select all

    const highConfidenceButton = screen.getByText('High Confidence Only');
    fireEvent.click(highConfidenceButton);

    expect(screen.getByText('1 of 2 items selected')).toBeInTheDocument();
  });

  it('shows processing state when isProcessing is true', () => {
    render(
      <HierarchicalRefinementPreview
        result={mockHierarchicalResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
        isProcessing={true}
      />
    );

    const acceptButton = screen.getByText(/Apply Selected Changes/);
    const rejectButton = screen.getByText('Keep Original');
    
    expect(acceptButton).toBeDisabled();
    expect(rejectButton).toBeDisabled();
  });

  it('displays AI reasoning for each item', () => {
    render(
      <HierarchicalRefinementPreview
        result={mockHierarchicalResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );

    expect(screen.getByText('Enhanced the story with more specific details and clearer acceptance criteria')).toBeInTheDocument();
    expect(screen.getByText('Updated child story to align with parent improvements')).toBeInTheDocument();
  });

  it('shows content comparisons for changed fields', () => {
    render(
      <HierarchicalRefinementPreview
        result={mockHierarchicalResult}
        onAccept={mockOnAccept}
        onReject={mockOnReject}
      />
    );

    // Should show original and refined content
    expect(screen.getByText('Original Story Title')).toBeInTheDocument();
    expect(screen.getByText('Refined Story Title')).toBeInTheDocument();
    expect(screen.getByText('Original story description')).toBeInTheDocument();
    expect(screen.getByText('Refined story description with more details')).toBeInTheDocument();
  });
});