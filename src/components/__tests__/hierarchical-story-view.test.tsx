import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { HierarchicalStoryView } from '../hierarchical-story-view';
import { UserStory, Task } from '@/ai/types';

// Mock all UI components
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>
      {children}
    </button>
  )
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, onClick, ...props }: any) => (
    <input value={value} onChange={onChange} onClick={onClick} {...props} />
  )
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, ...props }: any) => (
    <textarea value={value} onChange={onChange} {...props} />
  )
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, ...props }: any) => (
    <input 
      type="checkbox" 
      checked={checked} 
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      {...props} 
    />
  )
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ className }: any) => <div className={className} data-testid="skeleton" />
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: () => <hr data-testid="separator" />
}));

vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: ({ children, open, onOpenChange }: any) => (
    <div data-testid="collapsible" data-open={open}>
      <button onClick={() => onOpenChange?.(!open)} data-testid="collapsible-trigger">
        Toggle
      </button>
      {open && <div data-testid="collapsible-content">{children}</div>}
    </div>
  ),
  CollapsibleContent: ({ children }: any) => <div>{children}</div>,
  CollapsibleTrigger: ({ children }: any) => <div>{children}</div>
}));

vi.mock('../breakdown-button', () => ({
  BreakdownButton: ({ story, onBreakdown, isLoading }: any) => (
    <button 
      onClick={() => onBreakdown(story, 'sub-stories', 3)}
      disabled={isLoading}
      data-testid="breakdown-button"
    >
      {isLoading ? 'Breaking down...' : 'Break Down'}
    </button>
  )
}));

describe('HierarchicalStoryView', () => {
  const mockTask: Task = {
    id: 'task-1',
    title: 'Test Task',
    description: 'Task description',
    completed: false
  };

  const mockStory: UserStory = {
    id: 'story-1',
    title: 'Test Story',
    description: 'Test description',
    acceptanceCriteria: ['Criteria 1', 'Criteria 2'],
    tasks: [mockTask],
    tasksLoading: false,
    tasksLoaded: true,
    exported: false,
    level: 0,
    children: [],
    childrenLoading: false,
    childrenLoaded: false
  };

  const mockChildStory: UserStory = {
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
    childrenLoaded: false
  };

  const mockProps = {
    stories: [mockStory],
    onStoryChange: vi.fn(),
    onTaskChange: vi.fn(),
    onTaskToggle: vi.fn(),
    onGenerateTasks: vi.fn(),
    onBreakdownStory: vi.fn(),
    onExportStory: vi.fn(),
    onUseStoryForBdd: vi.fn(),
    expandedItems: new Set(['story-1']),
    onToggleExpanded: vi.fn(),
    selectedStory: 'story-1',
    onSelectStory: vi.fn(),
    maxDepth: 5
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders empty state when no stories provided', () => {
    render(
      <HierarchicalStoryView
        {...mockProps}
        stories={[]}
      />
    );

    expect(screen.getByText('Your generated user stories will appear here.')).toBeInTheDocument();
  });

  it('renders story with correct title and description', () => {
    render(<HierarchicalStoryView {...mockProps} />);

    expect(screen.getByDisplayValue('Test Story')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Test description')).toBeInTheDocument();
  });

  it('shows level indicator for sub-stories', () => {
    const storyWithLevel: UserStory = {
      ...mockStory,
      level: 2
    };

    render(
      <HierarchicalStoryView
        {...mockProps}
        stories={[storyWithLevel]}
      />
    );

    expect(screen.getByText('L2')).toBeInTheDocument();
  });

  it('calls onStoryChange when story title is edited', () => {
    render(<HierarchicalStoryView {...mockProps} />);

    const titleInput = screen.getByDisplayValue('Test Story');
    fireEvent.change(titleInput, { target: { value: 'Updated Title' } });

    expect(mockProps.onStoryChange).toHaveBeenCalledWith('story-1', 'title', 'Updated Title');
  });

  it('calls onStoryChange when story description is edited', () => {
    render(<HierarchicalStoryView {...mockProps} />);

    const descriptionTextarea = screen.getByDisplayValue('Test description');
    fireEvent.change(descriptionTextarea, { target: { value: 'Updated description' } });

    expect(mockProps.onStoryChange).toHaveBeenCalledWith('story-1', 'description', 'Updated description');
  });

  it('calls onTaskToggle when task checkbox is clicked', () => {
    render(<HierarchicalStoryView {...mockProps} />);

    const taskCheckbox = screen.getByRole('checkbox');
    fireEvent.click(taskCheckbox);

    expect(mockProps.onTaskToggle).toHaveBeenCalledWith('story-1', 'task-1');
  });

  it('calls onTaskChange when task title is edited', () => {
    render(<HierarchicalStoryView {...mockProps} />);

    const taskTitleInput = screen.getByDisplayValue('Test Task');
    fireEvent.change(taskTitleInput, { target: { value: 'Updated Task' } });

    expect(mockProps.onTaskChange).toHaveBeenCalledWith('story-1', 'task-1', 'title', 'Updated Task');
  });

  it('shows breakdown button when story can be broken down', () => {
    render(<HierarchicalStoryView {...mockProps} />);

    expect(screen.getByTestId('breakdown-button')).toBeInTheDocument();
  });

  it('hides breakdown button when max depth is reached', () => {
    const deepStory: UserStory = {
      ...mockStory,
      level: 5
    };

    render(
      <HierarchicalStoryView
        {...mockProps}
        stories={[deepStory]}
        maxDepth={5}
      />
    );

    expect(screen.queryByTestId('breakdown-button')).not.toBeInTheDocument();
    expect(screen.getByText('Maximum breakdown depth reached (Level 5)')).toBeInTheDocument();
  });

  it('shows loading state for tasks', () => {
    const loadingStory: UserStory = {
      ...mockStory,
      tasksLoading: true,
      tasksLoaded: false,
      tasks: []
    };

    render(
      <HierarchicalStoryView
        {...mockProps}
        stories={[loadingStory]}
      />
    );

    expect(screen.getByText('Loading Tasks...')).toBeInTheDocument();
    expect(screen.getAllByTestId('skeleton')).toHaveLength(3);
  });

  it('shows loading state for children', () => {
    const loadingStory: UserStory = {
      ...mockStory,
      childrenLoading: true,
      children: []
    };

    render(
      <HierarchicalStoryView
        {...mockProps}
        stories={[loadingStory]}
      />
    );

    expect(screen.getByText('Loading Sub-Stories...')).toBeInTheDocument();
  });

  it('renders child stories with proper indentation', () => {
    const parentStory: UserStory = {
      ...mockStory,
      children: [mockChildStory],
      childrenLoaded: true
    };

    render(
      <HierarchicalStoryView
        {...mockProps}
        stories={[parentStory]}
      />
    );

    expect(screen.getByText('Sub-Stories (1)')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Child Story')).toBeInTheDocument();
  });

  it('calls onExportStory when export button is clicked', () => {
    render(<HierarchicalStoryView {...mockProps} />);

    const exportButton = screen.getByText(/Export Story/);
    fireEvent.click(exportButton);

    expect(mockProps.onExportStory).toHaveBeenCalledWith(mockStory);
  });

  it('disables export button when no tasks are selected', () => {
    const storyWithUnselectedTasks: UserStory = {
      ...mockStory,
      tasks: [{ ...mockTask, completed: false }]
    };

    render(
      <HierarchicalStoryView
        {...mockProps}
        stories={[storyWithUnselectedTasks]}
      />
    );

    const exportButton = screen.getByText(/Export Story/);
    expect(exportButton).toBeDisabled();
  });

  it('shows exported state when story is exported', () => {
    const exportedStory: UserStory = {
      ...mockStory,
      exported: true
    };

    render(
      <HierarchicalStoryView
        {...mockProps}
        stories={[exportedStory]}
      />
    );

    expect(screen.getByText('Exported')).toBeInTheDocument();
  });

  it('calls onUseStoryForBdd when BDD Tests button is clicked', () => {
    render(<HierarchicalStoryView {...mockProps} />);

    const bddButton = screen.getByText('BDD Tests');
    fireEvent.click(bddButton);

    expect(mockProps.onUseStoryForBdd).toHaveBeenCalledWith('Test Story');
  });

  it('calls onGenerateTasks when Generate Tasks button is clicked', () => {
    const storyWithoutTasks: UserStory = {
      ...mockStory,
      tasks: [],
      tasksLoaded: false,
      tasksLoading: false
    };

    render(
      <HierarchicalStoryView
        {...mockProps}
        stories={[storyWithoutTasks]}
      />
    );

    const generateTasksButton = screen.getByText('Generate Tasks');
    fireEvent.click(generateTasksButton);

    expect(mockProps.onGenerateTasks).toHaveBeenCalledWith(storyWithoutTasks);
  });

  it('shows task count in tasks section header', () => {
    const storyWithMultipleTasks: UserStory = {
      ...mockStory,
      tasks: [
        { ...mockTask, id: 'task-1', completed: true },
        { ...mockTask, id: 'task-2', completed: false },
        { ...mockTask, id: 'task-3', completed: true }
      ]
    };

    render(
      <HierarchicalStoryView
        {...mockProps}
        stories={[storyWithMultipleTasks]}
      />
    );

    expect(screen.getByText('Tasks (2/3 selected)')).toBeInTheDocument();
  });

  it('calls onBreakdownStory when breakdown button is clicked', async () => {
    render(<HierarchicalStoryView {...mockProps} />);

    const breakdownButton = screen.getByTestId('breakdown-button');
    fireEvent.click(breakdownButton);

    expect(mockProps.onBreakdownStory).toHaveBeenCalledWith(mockStory, 'sub-stories', 3);
  });

  it('shows no tasks message when story has no tasks', () => {
    const storyWithoutTasks: UserStory = {
      ...mockStory,
      tasks: [],
      tasksLoaded: true
    };

    render(
      <HierarchicalStoryView
        {...mockProps}
        stories={[storyWithoutTasks]}
      />
    );

    expect(screen.getByText('No tasks were generated for this story.')).toBeInTheDocument();
  });

  it('handles story selection correctly', () => {
    render(<HierarchicalStoryView {...mockProps} />);

    // The story should be rendered as selected
    const collapsible = screen.getByTestId('collapsible');
    expect(collapsible).toHaveAttribute('data-open', 'true');
  });
});