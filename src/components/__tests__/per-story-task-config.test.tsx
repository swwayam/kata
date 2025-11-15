import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PerStoryTaskConfig } from '../per-story-task-config';
import { PerStoryTaskConfiguration } from '@/ai/types';

const mockGlobalDefaults = {
  maxTasksPerStory: 8,
  taskCategories: ['Development', 'Testing', 'Documentation'],
  granularity: 'medium' as const,
  estimationFormat: 'story-points' as const,
  includeSubtasks: true
};

const mockOnConfigChange = jest.fn();

describe('PerStoryTaskConfig', () => {
  beforeEach(() => {
    mockOnConfigChange.mockClear();
  });

  it('renders with default configuration', () => {
    render(
      <PerStoryTaskConfig
        storyId="story-1"
        storyTitle="Test Story"
        globalDefaults={mockGlobalDefaults}
        onConfigChange={mockOnConfigChange}
      />
    );

    expect(screen.getByText('Task Configuration')).toBeInTheDocument();
    expect(screen.getByText('Using global defaults')).toBeInTheDocument();
  });

  it('shows custom badge when configuration is enabled', () => {
    const customConfig: PerStoryTaskConfiguration = {
      enabled: true,
      maxTasksPerStory: 10,
      taskCategories: ['Custom Category'],
      granularity: 'fine',
      estimationFormat: 'hours',
      includeSubtasks: false
    };

    render(
      <PerStoryTaskConfig
        storyId="story-1"
        storyTitle="Test Story"
        currentConfig={customConfig}
        globalDefaults={mockGlobalDefaults}
        onConfigChange={mockOnConfigChange}
      />
    );

    expect(screen.getByText('Custom')).toBeInTheDocument();
    expect(screen.getByText('Using custom settings')).toBeInTheDocument();
  });

  it('enables custom configuration when checkbox is clicked', async () => {
    render(
      <PerStoryTaskConfig
        storyId="story-1"
        storyTitle="Test Story"
        globalDefaults={mockGlobalDefaults}
        onConfigChange={mockOnConfigChange}
      />
    );

    // Click to expand the configuration panel
    fireEvent.click(screen.getByText('Task Configuration'));

    // Find and click the enable checkbox
    const enableCheckbox = screen.getByLabelText('Use custom task configuration for this story');
    fireEvent.click(enableCheckbox);

    await waitFor(() => {
      expect(mockOnConfigChange).toHaveBeenCalledWith('story-1', expect.objectContaining({
        enabled: true
      }));
    });
  });

  it('updates max tasks per story when input changes', async () => {
    const customConfig: PerStoryTaskConfiguration = {
      enabled: true,
      maxTasksPerStory: 8
    };

    render(
      <PerStoryTaskConfig
        storyId="story-1"
        storyTitle="Test Story"
        currentConfig={customConfig}
        globalDefaults={mockGlobalDefaults}
        onConfigChange={mockOnConfigChange}
      />
    );

    // Click to expand the configuration panel
    fireEvent.click(screen.getByText('Task Configuration'));

    // Find and update the max tasks input
    const maxTasksInput = screen.getByDisplayValue('8');
    fireEvent.change(maxTasksInput, { target: { value: '12' } });

    await waitFor(() => {
      expect(mockOnConfigChange).toHaveBeenCalledWith('story-1', expect.objectContaining({
        enabled: true,
        maxTasksPerStory: 12
      }));
    });
  });

  it('adds new task category when button is clicked', async () => {
    const customConfig: PerStoryTaskConfiguration = {
      enabled: true,
      taskCategories: ['Development']
    };

    render(
      <PerStoryTaskConfig
        storyId="story-1"
        storyTitle="Test Story"
        currentConfig={customConfig}
        globalDefaults={mockGlobalDefaults}
        onConfigChange={mockOnConfigChange}
      />
    );

    // Click to expand the configuration panel
    fireEvent.click(screen.getByText('Task Configuration'));

    // Add a new category
    const categoryInput = screen.getByPlaceholderText('Add category...');
    fireEvent.change(categoryInput, { target: { value: 'New Category' } });
    
    const addButton = screen.getByRole('button', { name: '' }); // Plus icon button
    fireEvent.click(addButton);

    await waitFor(() => {
      expect(mockOnConfigChange).toHaveBeenCalledWith('story-1', expect.objectContaining({
        enabled: true,
        taskCategories: ['Development', 'New Category']
      }));
    });
  });

  it('removes task category when X is clicked', async () => {
    const customConfig: PerStoryTaskConfiguration = {
      enabled: true,
      taskCategories: ['Development', 'Testing']
    };

    render(
      <PerStoryTaskConfig
        storyId="story-1"
        storyTitle="Test Story"
        currentConfig={customConfig}
        globalDefaults={mockGlobalDefaults}
        onConfigChange={mockOnConfigChange}
      />
    );

    // Click to expand the configuration panel
    fireEvent.click(screen.getByText('Task Configuration'));

    // Find and click the X button for Testing category
    const testingBadge = screen.getByText('Testing').closest('.flex');
    const removeButton = testingBadge?.querySelector('svg');
    if (removeButton) {
      fireEvent.click(removeButton);
    }

    await waitFor(() => {
      expect(mockOnConfigChange).toHaveBeenCalledWith('story-1', expect.objectContaining({
        enabled: true,
        taskCategories: ['Development']
      }));
    });
  });

  it('resets to defaults when reset button is clicked', async () => {
    const customConfig: PerStoryTaskConfiguration = {
      enabled: true,
      maxTasksPerStory: 15,
      taskCategories: ['Custom'],
      granularity: 'fine',
      estimationFormat: 'hours',
      includeSubtasks: false
    };

    render(
      <PerStoryTaskConfig
        storyId="story-1"
        storyTitle="Test Story"
        currentConfig={customConfig}
        globalDefaults={mockGlobalDefaults}
        onConfigChange={mockOnConfigChange}
      />
    );

    // Click to expand the configuration panel
    fireEvent.click(screen.getByText('Task Configuration'));

    // Click reset button
    const resetButton = screen.getByText('Reset to Global Defaults');
    fireEvent.click(resetButton);

    await waitFor(() => {
      expect(mockOnConfigChange).toHaveBeenCalledWith('story-1', {
        enabled: true,
        maxTasksPerStory: mockGlobalDefaults.maxTasksPerStory,
        taskCategories: mockGlobalDefaults.taskCategories,
        granularity: mockGlobalDefaults.granularity,
        estimationFormat: mockGlobalDefaults.estimationFormat,
        includeSubtasks: mockGlobalDefaults.includeSubtasks
      });
    });
  });

  it('updates granularity when select value changes', async () => {
    const customConfig: PerStoryTaskConfiguration = {
      enabled: true,
      granularity: 'medium'
    };

    render(
      <PerStoryTaskConfig
        storyId="story-1"
        storyTitle="Test Story"
        currentConfig={customConfig}
        globalDefaults={mockGlobalDefaults}
        onConfigChange={mockOnConfigChange}
      />
    );

    // Click to expand the configuration panel
    fireEvent.click(screen.getByText('Task Configuration'));

    // Find and click the granularity select
    const granularitySelect = screen.getByDisplayValue('Medium (4-8h)');
    fireEvent.click(granularitySelect);

    // Select fine granularity
    const fineOption = screen.getByText('Fine (1-4h)');
    fireEvent.click(fineOption);

    await waitFor(() => {
      expect(mockOnConfigChange).toHaveBeenCalledWith('story-1', expect.objectContaining({
        enabled: true,
        granularity: 'fine'
      }));
    });
  });
});