import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BreakdownButton } from '../breakdown-button';
import { UserStory } from '@/ai/types';

// Mock the UI components
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>
      {children}
    </button>
  )
}));

vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: any) => <div data-testid="dropdown-menu">{children}</div>,
  DropdownMenuContent: ({ children }: any) => <div data-testid="dropdown-content">{children}</div>,
  DropdownMenuItem: ({ children, onClick }: any) => (
    <button onClick={onClick} data-testid="dropdown-item">{children}</button>
  ),
  DropdownMenuTrigger: ({ children }: any) => <div data-testid="dropdown-trigger">{children}</div>,
  DropdownMenuSeparator: () => <hr data-testid="dropdown-separator" />
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-description">{children}</div>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialog-header">{children}</div>,
  DialogTitle: ({ children }: any) => <h2 data-testid="dialog-title">{children}</h2>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, ...props }: any) => (
    <input value={value} onChange={onChange} {...props} />
  )
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, ...props }: any) => (
    <textarea value={value} onChange={onChange} {...props} />
  )
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <button onClick={() => onValueChange('3')}>Select</button>
      {children}
    </div>
  ),
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <span>Select value</span>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>
}));

describe('BreakdownButton', () => {
  const mockStory: UserStory = {
    id: 'story-1',
    title: 'Test Story',
    description: 'Test description',
    acceptanceCriteria: ['Criteria 1', 'Criteria 2'],
    tasks: [],
    tasksLoading: false,
    tasksLoaded: false,
    exported: false,
    level: 0,
    children: [],
    childrenLoading: false,
    childrenLoaded: false
  };

  const mockOnBreakdown = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders breakdown button with correct text', () => {
    render(
      <BreakdownButton
        story={mockStory}
        onBreakdown={mockOnBreakdown}
      />
    );

    expect(screen.getByText('Break Down')).toBeInTheDocument();
  });

  it('shows loading state when isLoading is true', () => {
    render(
      <BreakdownButton
        story={mockStory}
        onBreakdown={mockOnBreakdown}
        isLoading={true}
      />
    );

    expect(screen.getByText('Breaking down...')).toBeInTheDocument();
  });

  it('disables button when disabled prop is true', () => {
    render(
      <BreakdownButton
        story={mockStory}
        onBreakdown={mockOnBreakdown}
        disabled={true}
      />
    );

    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
  });

  it('opens dialog when breakdown type is selected', async () => {
    render(
      <BreakdownButton
        story={mockStory}
        onBreakdown={mockOnBreakdown}
      />
    );

    // Simulate clicking on sub-stories option
    const dropdownItems = screen.getAllByTestId('dropdown-item');
    fireEvent.click(dropdownItems[0]); // First item should be sub-stories

    await waitFor(() => {
      expect(screen.getByTestId('dialog')).toBeInTheDocument();
      expect(screen.getByText('Break Down Story: Sub-Stories')).toBeInTheDocument();
    });
  });

  it('calls onBreakdown with correct parameters when form is submitted', async () => {
    render(
      <BreakdownButton
        story={mockStory}
        onBreakdown={mockOnBreakdown}
      />
    );

    // Open dialog
    const dropdownItems = screen.getAllByTestId('dropdown-item');
    fireEvent.click(dropdownItems[0]);

    await waitFor(() => {
      expect(screen.getByTestId('dialog')).toBeInTheDocument();
    });

    // Submit form
    const generateButton = screen.getByText('Generate Sub-Stories');
    fireEvent.click(generateButton);

    await waitFor(() => {
      expect(mockOnBreakdown).toHaveBeenCalledWith(
        mockStory,
        'sub-stories',
        3,
        undefined
      );
    });
  });

  it('includes custom prompt when provided', async () => {
    render(
      <BreakdownButton
        story={mockStory}
        onBreakdown={mockOnBreakdown}
      />
    );

    // Open dialog
    const dropdownItems = screen.getAllByTestId('dropdown-item');
    fireEvent.click(dropdownItems[0]);

    await waitFor(() => {
      expect(screen.getByTestId('dialog')).toBeInTheDocument();
    });

    // Add custom prompt
    const textarea = screen.getByPlaceholderText(/Focus on user interface components/);
    fireEvent.change(textarea, { target: { value: 'Custom instructions' } });

    // Submit form
    const generateButton = screen.getByText('Generate Sub-Stories');
    fireEvent.click(generateButton);

    await waitFor(() => {
      expect(mockOnBreakdown).toHaveBeenCalledWith(
        mockStory,
        'sub-stories',
        3,
        'Custom instructions'
      );
    });
  });

  it('shows correct dialog content for tasks breakdown', async () => {
    render(
      <BreakdownButton
        story={mockStory}
        onBreakdown={mockOnBreakdown}
      />
    );

    // Click on tasks option (second dropdown item)
    const dropdownItems = screen.getAllByTestId('dropdown-item');
    fireEvent.click(dropdownItems[1]);

    await waitFor(() => {
      expect(screen.getByText('Break Down Story: Tasks')).toBeInTheDocument();
      expect(screen.getByText('Generate actionable tasks directly from this user story.')).toBeInTheDocument();
      expect(screen.getByText('Generate Tasks')).toBeInTheDocument();
    });
  });

  it('closes dialog when cancel is clicked', async () => {
    render(
      <BreakdownButton
        story={mockStory}
        onBreakdown={mockOnBreakdown}
      />
    );

    // Open dialog
    const dropdownItems = screen.getAllByTestId('dropdown-item');
    fireEvent.click(dropdownItems[0]);

    await waitFor(() => {
      expect(screen.getByTestId('dialog')).toBeInTheDocument();
    });

    // Click cancel
    const cancelButton = screen.getByText('Cancel');
    fireEvent.click(cancelButton);

    // Dialog should close (not be in document)
    await waitFor(() => {
      expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
    });
  });

  it('shows parent story information in dialog', async () => {
    const parentStory: UserStory = {
      ...mockStory,
      level: 2,
      title: 'Parent Story Title'
    };

    render(
      <BreakdownButton
        story={parentStory}
        onBreakdown={mockOnBreakdown}
      />
    );

    // Open dialog
    const dropdownItems = screen.getAllByTestId('dropdown-item');
    fireEvent.click(dropdownItems[0]);

    await waitFor(() => {
      expect(screen.getByText('Parent Story: Parent Story Title')).toBeInTheDocument();
      expect(screen.getByText('Current Level: 2 (will create level 3 items)')).toBeInTheDocument();
    });
  });

  it('handles async onBreakdown function correctly', async () => {
    const asyncOnBreakdown = vi.fn().mockResolvedValue(undefined);
    
    render(
      <BreakdownButton
        story={mockStory}
        onBreakdown={asyncOnBreakdown}
      />
    );

    // Open dialog and submit
    const dropdownItems = screen.getAllByTestId('dropdown-item');
    fireEvent.click(dropdownItems[0]);

    await waitFor(() => {
      expect(screen.getByTestId('dialog')).toBeInTheDocument();
    });

    const generateButton = screen.getByText('Generate Sub-Stories');
    fireEvent.click(generateButton);

    // Should show loading state
    await waitFor(() => {
      expect(screen.getByText('Generating...')).toBeInTheDocument();
    });

    // Wait for completion
    await waitFor(() => {
      expect(asyncOnBreakdown).toHaveBeenCalled();
    });
  });
});