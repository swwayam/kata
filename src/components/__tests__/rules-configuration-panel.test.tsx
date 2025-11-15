import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { RulesConfigurationPanel } from '../rules-configuration-panel';
import { UserRules } from '@/ai/types';

// Mock the toast hook
vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({
    toast: vi.fn()
  })
}));

const mockUserRules: UserRules = {
  userStoryRules: {
    template: 'standard',
    maxLength: 500,
    includeDefinitionOfDone: true,
    acceptanceCriteriaFormat: 'gherkin',
    priorityScheme: 'moscow',
    customTemplate: undefined
  },
  taskRules: {
    granularity: 'medium',
    estimationFormat: 'story-points',
    includeSubtasks: true,
    maxTasksPerStory: 8,
    taskCategories: ['Development', 'Testing', 'Documentation', 'Review']
  },
  testRules: {
    coverageLevel: 'comprehensive',
    includeNegativeTests: true,
    includeEdgeCases: true,
    gherkinStyle: 'standard',
    testTypes: ['functional', 'integration', 'ui', 'api']
  },
  globalPreferences: {
    preferredModel: 'openai/llama3.3-70b',
    maxRetries: 3,
    timeout: 30000
  }
};

describe('RulesConfigurationPanel', () => {
  const mockOnRulesChange = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the rules configuration panel', () => {
    render(
      <RulesConfigurationPanel
        userRules={mockUserRules}
        onRulesChange={mockOnRulesChange}
      />
    );

    expect(screen.getByText('Rules Configuration')).toBeInTheDocument();
    expect(screen.getByText('Customize how AI agents generate content for your projects.')).toBeInTheDocument();
  });

  it('displays all tabs', () => {
    render(
      <RulesConfigurationPanel
        userRules={mockUserRules}
        onRulesChange={mockOnRulesChange}
      />
    );

    expect(screen.getByRole('tab', { name: /user stories/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /tasks/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /tests/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /global/i })).toBeInTheDocument();
  });

  it('shows user story rules in the first tab', () => {
    render(
      <RulesConfigurationPanel
        userRules={mockUserRules}
        onRulesChange={mockOnRulesChange}
      />
    );

    expect(screen.getByLabelText(/story template/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/maximum length/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/acceptance criteria format/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/priority scheme/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/include definition of done/i)).toBeInTheDocument();
  });

  it('switches to tasks tab and shows task rules', async () => {
    render(
      <RulesConfigurationPanel
        userRules={mockUserRules}
        onRulesChange={mockOnRulesChange}
      />
    );

    const tasksTab = screen.getByRole('tab', { name: /tasks/i });
    fireEvent.click(tasksTab);

    await waitFor(() => {
      expect(screen.getByLabelText(/task granularity/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/estimation format/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/maximum tasks per story/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/include subtasks/i)).toBeInTheDocument();
    });
  });

  it('switches to tests tab and shows test rules', async () => {
    render(
      <RulesConfigurationPanel
        userRules={mockUserRules}
        onRulesChange={mockOnRulesChange}
      />
    );

    const testsTab = screen.getByRole('tab', { name: /tests/i });
    fireEvent.click(testsTab);

    await waitFor(() => {
      expect(screen.getByLabelText(/coverage level/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/gherkin style/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/include negative test cases/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/include edge cases/i)).toBeInTheDocument();
    });
  });

  it('switches to global tab and shows global preferences', async () => {
    render(
      <RulesConfigurationPanel
        userRules={mockUserRules}
        onRulesChange={mockOnRulesChange}
      />
    );

    const globalTab = screen.getByRole('tab', { name: /global/i });
    fireEvent.click(globalTab);

    await waitFor(() => {
      expect(screen.getByLabelText(/preferred model/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/maximum retries/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/timeout/i)).toBeInTheDocument();
    });
  });

  it('shows unsaved changes badge when rules are modified', async () => {
    render(
      <RulesConfigurationPanel
        userRules={mockUserRules}
        onRulesChange={mockOnRulesChange}
      />
    );

    // Modify a rule
    const maxLengthInput = screen.getByLabelText(/maximum length/i);
    fireEvent.change(maxLengthInput, { target: { value: '600' } });

    await waitFor(() => {
      expect(screen.getByText('Unsaved Changes')).toBeInTheDocument();
    });
  });

  it('calls onRulesChange when save button is clicked', async () => {
    render(
      <RulesConfigurationPanel
        userRules={mockUserRules}
        onRulesChange={mockOnRulesChange}
      />
    );

    // Modify a rule
    const maxLengthInput = screen.getByLabelText(/maximum length/i);
    fireEvent.change(maxLengthInput, { target: { value: '600' } });

    // Click save
    const saveButton = screen.getByRole('button', { name: /save configuration/i });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(mockOnRulesChange).toHaveBeenCalledWith(
        expect.objectContaining({
          userStoryRules: expect.objectContaining({
            maxLength: 600
          })
        })
      );
    });
  });

  it('toggles preview mode', async () => {
    render(
      <RulesConfigurationPanel
        userRules={mockUserRules}
        onRulesChange={mockOnRulesChange}
      />
    );

    const previewButton = screen.getByRole('button', { name: /preview/i });
    fireEvent.click(previewButton);

    await waitFor(() => {
      expect(screen.getByText('Configuration Preview')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /edit/i })).toBeInTheDocument();
    });
  });

  it('adds and removes task categories', async () => {
    render(
      <RulesConfigurationPanel
        userRules={mockUserRules}
        onRulesChange={mockOnRulesChange}
      />
    );

    // Switch to tasks tab
    const tasksTab = screen.getByRole('tab', { name: /tasks/i });
    fireEvent.click(tasksTab);

    await waitFor(() => {
      // Check existing categories are displayed
      expect(screen.getByText('Development')).toBeInTheDocument();
      expect(screen.getByText('Testing')).toBeInTheDocument();
    });

    // Add a new category
    const categoryInput = screen.getByPlaceholderText(/add new category/i);
    fireEvent.change(categoryInput, { target: { value: 'New Category' } });
    fireEvent.keyDown(categoryInput, { key: 'Enter' });

    await waitFor(() => {
      expect(screen.getByText('Unsaved Changes')).toBeInTheDocument();
    });
  });

  it('toggles test types', async () => {
    render(
      <RulesConfigurationPanel
        userRules={mockUserRules}
        onRulesChange={mockOnRulesChange}
      />
    );

    // Switch to tests tab
    const testsTab = screen.getByRole('tab', { name: /tests/i });
    fireEvent.click(testsTab);

    await waitFor(() => {
      const securityCheckbox = screen.getByLabelText(/security/i);
      fireEvent.click(securityCheckbox);
    });

    await waitFor(() => {
      expect(screen.getByText('Unsaved Changes')).toBeInTheDocument();
    });
  });

  it('shows custom template field when custom template is selected', async () => {
    render(
      <RulesConfigurationPanel
        userRules={mockUserRules}
        onRulesChange={mockOnRulesChange}
      />
    );

    // Change template to custom
    const templateSelect = screen.getByLabelText(/story template/i);
    fireEvent.click(templateSelect);
    
    const customOption = screen.getByText('Custom');
    fireEvent.click(customOption);

    await waitFor(() => {
      expect(screen.getByLabelText(/custom template/i)).toBeInTheDocument();
    });
  });

  it('resets to defaults when reset button is clicked', async () => {
    render(
      <RulesConfigurationPanel
        userRules={mockUserRules}
        onRulesChange={mockOnRulesChange}
      />
    );

    const resetButton = screen.getByRole('button', { name: /reset to defaults/i });
    fireEvent.click(resetButton);

    await waitFor(() => {
      expect(screen.getByText('Unsaved Changes')).toBeInTheDocument();
    });
  });

  it('handles export functionality', async () => {
    // Mock URL.createObjectURL and related functions
    global.URL.createObjectURL = vi.fn(() => 'mock-url');
    global.URL.revokeObjectURL = vi.fn();
    
    const mockLink = {
      href: '',
      download: '',
      click: vi.fn()
    };
    vi.spyOn(document, 'createElement').mockReturnValue(mockLink as any);

    render(
      <RulesConfigurationPanel
        userRules={mockUserRules}
        onRulesChange={mockOnRulesChange}
      />
    );

    const exportButton = screen.getByRole('button', { name: /export/i });
    fireEvent.click(exportButton);

    await waitFor(() => {
      expect(mockLink.click).toHaveBeenCalled();
      expect(mockLink.download).toBe('katalyst-rules.json');
    });
  });
});