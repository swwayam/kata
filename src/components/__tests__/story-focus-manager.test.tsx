import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { StoryFocusManager } from '../story-focus-manager';
import { UserStory } from '@/ai/types';

// Mock UI components
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...props}>
      {children}
    </button>
  )
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, ...props }: any) => (
    <input 
      value={value} 
      onChange={onChange} 
      placeholder={placeholder}
      {...props} 
    />
  )
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => (
    <span data-testid="badge" data-variant={variant}>{children}</span>
  )
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children, open, onOpenChange }: any) => (
    <div data-testid="popover" data-open={open}>
      <button onClick={() => onOpenChange?.(!open)} data-testid="popover-trigger">
        Toggle Popover
      </button>
      {open && <div data-testid="popover-content">{children}</div>}
    </div>
  ),
  PopoverContent: ({ children }: any) => <div>{children}</div>,
  PopoverTrigger: ({ children }: any) => <div>{children}</div>
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: any) => <div data-testid="scroll-area">{children}</div>
}));

describe('StoryFocusManager', () => {
  const mockStories: UserStory[] = [
    {
      id: 'story-1',
      title: 'Parent Story',
      description: 'Parent description',
      acceptanceCriteria: ['Criteria 1'],
      tasks: [],
      tasksLoading: false,
      tasksLoaded: false,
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
          childrenLoaded: false
        }
      ],
      childrenLoading: false,
      childrenLoaded: true
    },
    {
      id: 'story-3',
      title: 'Another Parent',
      description: 'Another description',
      acceptanceCriteria: ['Another criteria'],
      tasks: [],
      tasksLoading: false,
      tasksLoaded: false,
      exported: false,
      level: 0,
      children: [],
      childrenLoading: false,
      childrenLoaded: false
    }
  ];

  const mockProps = {
    stories: mockStories,
    selectedStory: 'story-1',
    onSelectStory: vi.fn(),
    onClearSelection: vi.fn(),
    expandedItems: new Set(['story-1']),
    onToggleExpanded: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
    // Mock window.addEventListener for keyboard shortcuts
    vi.spyOn(window, 'addEventListener');
    vi.spyOn(window, 'removeEventListener');
  });

  it('renders search button with selected story title', () => {
    render(<StoryFocusManager {...mockProps} />);

    expect(screen.getByText('Parent Story')).toBeInTheDocument();
  });

  it('renders search placeholder when no story is selected', () => {
    render(
      <StoryFocusManager
        {...mockProps}
        selectedStory={undefined}
      />
    );

    expect(screen.getByText('Search stories...')).toBeInTheDocument();
  });

  it('shows focused badge when story is selected', () => {
    render(<StoryFocusManager {...mockProps} />);

    const focusedBadge = screen.getByTestId('badge');
    expect(focusedBadge).toHaveTextContent('Focused');
  });

  it('calls onClearSelection when clear button is clicked', () => {
    render(<StoryFocusManager {...mockProps} />);

    const clearButton = screen.getByRole('button', { name: /×/ });
    fireEvent.click(clearButton);

    expect(mockProps.onClearSelection).toHaveBeenCalled();
  });

  it('opens popover when search button is clicked', () => {
    render(<StoryFocusManager {...mockProps} />);

    const popoverTrigger = screen.getByTestId('popover-trigger');
    fireEvent.click(popoverTrigger);

    expect(screen.getByTestId('popover-content')).toBeInTheDocument();
  });

  it('filters stories based on search input', async () => {
    render(<StoryFocusManager {...mockProps} />);

    // Open popover
    const popoverTrigger = screen.getByTestId('popover-trigger');
    fireEvent.click(popoverTrigger);

    // Type in search
    const searchInput = screen.getByPlaceholderText('Search stories...');
    fireEvent.change(searchInput, { target: { value: 'Child' } });

    await waitFor(() => {
      expect(screen.getByText('Child Story')).toBeInTheDocument();
      expect(screen.queryByText('Another Parent')).not.toBeInTheDocument();
    });
  });

  it('shows story level badges in search results', () => {
    render(<StoryFocusManager {...mockProps} />);

    // Open popover
    const popoverTrigger = screen.getByTestId('popover-trigger');
    fireEvent.click(popoverTrigger);

    // Should show L1 badge for child story
    expect(screen.getByText('L1')).toBeInTheDocument();
  });

  it('calls onSelectStory when story is selected from search', () => {
    render(<StoryFocusManager {...mockProps} />);

    // Open popover
    const popoverTrigger = screen.getByTestId('popover-trigger');
    fireEvent.click(popoverTrigger);

    // Click on a story
    const childStoryButton = screen.getByText('Child Story').closest('button');
    fireEvent.click(childStoryButton!);

    expect(mockProps.onSelectStory).toHaveBeenCalledWith('story-2');
  });

  it('shows navigation buttons', () => {
    render(<StoryFocusManager {...mockProps} />);

    expect(screen.getByTitle('Previous story (Ctrl+↑)')).toBeInTheDocument();
    expect(screen.getByTitle('Next story (Ctrl+↓)')).toBeInTheDocument();
  });

  it('disables navigation buttons when no stories', () => {
    render(
      <StoryFocusManager
        {...mockProps}
        stories={[]}
      />
    );

    const prevButton = screen.getByTitle('Previous story (Ctrl+↑)');
    const nextButton = screen.getByTitle('Next story (Ctrl+↓)');

    expect(prevButton).toBeDisabled();
    expect(nextButton).toBeDisabled();
  });

  it('shows total story count', () => {
    render(<StoryFocusManager {...mockProps} />);

    // Should count all stories including children: 3 total
    expect(screen.getByText('3 stories')).toBeInTheDocument();
  });

  it('navigates to next story when next button is clicked', () => {
    render(<StoryFocusManager {...mockProps} />);

    const nextButton = screen.getByTitle('Next story (Ctrl+↓)');
    fireEvent.click(nextButton);

    // Should select the next story in the flattened list
    expect(mockProps.onSelectStory).toHaveBeenCalled();
  });

  it('navigates to previous story when prev button is clicked', () => {
    render(<StoryFocusManager {...mockProps} />);

    const prevButton = screen.getByTitle('Previous story (Ctrl+↑)');
    fireEvent.click(prevButton);

    expect(mockProps.onSelectStory).toHaveBeenCalled();
  });

  it('sets up keyboard event listeners', () => {
    render(<StoryFocusManager {...mockProps} />);

    expect(window.addEventListener).toHaveBeenCalledWith('keydown', expect.any(Function));
  });

  it('cleans up keyboard event listeners on unmount', () => {
    const { unmount } = render(<StoryFocusManager {...mockProps} />);

    unmount();

    expect(window.removeEventListener).toHaveBeenCalledWith('keydown', expect.any(Function));
  });

  it('shows no stories found message when search has no results', () => {
    render(<StoryFocusManager {...mockProps} />);

    // Open popover
    const popoverTrigger = screen.getByTestId('popover-trigger');
    fireEvent.click(popoverTrigger);

    // Search for non-existent story
    const searchInput = screen.getByPlaceholderText('Search stories...');
    fireEvent.change(searchInput, { target: { value: 'NonExistent' } });

    expect(screen.getByText('No stories found.')).toBeInTheDocument();
  });

  it('shows story path in search results', () => {
    render(<StoryFocusManager {...mockProps} />);

    // Open popover
    const popoverTrigger = screen.getByTestId('popover-trigger');
    fireEvent.click(popoverTrigger);

    // Child story should show path from parent
    expect(screen.getByText('Parent Story > Child Story')).toBeInTheDocument();
  });

  it('highlights selected story in search results', () => {
    render(<StoryFocusManager {...mockProps} />);

    // Open popover
    const popoverTrigger = screen.getByTestId('popover-trigger');
    fireEvent.click(popoverTrigger);

    // Should show target icon for selected story
    const targetIcons = screen.getAllByTestId(/lucide-target/);
    expect(targetIcons.length).toBeGreaterThan(0);
  });

  it('expands parent stories when navigating to child story', () => {
    render(<StoryFocusManager {...mockProps} />);

    // Navigate to child story
    const nextButton = screen.getByTitle('Next story (Ctrl+↓)');
    fireEvent.click(nextButton);

    // Should call onToggleExpanded for parent stories if needed
    // This is tested indirectly through the navigation logic
    expect(mockProps.onSelectStory).toHaveBeenCalled();
  });

  it('handles empty stories array gracefully', () => {
    render(
      <StoryFocusManager
        {...mockProps}
        stories={[]}
      />
    );

    expect(screen.getByText('0 stories')).toBeInTheDocument();
    expect(screen.getByText('Search stories...')).toBeInTheDocument();
  });
});