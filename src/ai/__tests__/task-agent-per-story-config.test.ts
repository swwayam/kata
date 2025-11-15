import { TaskAgent } from '../task-agent';
import { TaskRules, PerStoryTaskConfiguration, UserStory, WorkflowContext, UserRules } from '../types';

// Mock the openAIService
jest.mock('../openai-service', () => ({
  openAIService: {
    getInstance: () => ({
      generateStructuredOutput: jest.fn().mockResolvedValue({
        tasks: [
          {
            id: 'task-1',
            title: 'Test Task',
            description: 'Test task description',
            category: 'Development',
            estimatedHours: 4,
            dependencies: [],
            completed: false
          }
        ]
      })
    })
  }
}));

describe('TaskAgent Per-Story Configuration', () => {
  let taskAgent: TaskAgent;
  let globalRules: TaskRules;
  let mockUserStory: UserStory;
  let mockContext: WorkflowContext;

  beforeEach(() => {
    taskAgent = new TaskAgent();
    
    globalRules = {
      granularity: 'medium',
      estimationFormat: 'story-points',
      includeSubtasks: true,
      maxTasksPerStory: 8,
      taskCategories: ['Development', 'Testing', 'Documentation']
    };

    mockUserStory = {
      id: 'story-1',
      title: 'Test Story',
      description: 'Test story description',
      acceptanceCriteria: ['Criteria 1', 'Criteria 2'],
      tasks: [],
      tasksLoading: false,
      tasksLoaded: false,
      exported: false,
      children: [],
      level: 0,
      childrenLoading: false,
      childrenLoaded: false
    };

    mockContext = {
      requirements: 'Test requirements',
      userRules: {
        userStoryRules: {
          template: 'standard',
          maxLength: 1000,
          includeDefinitionOfDone: true,
          acceptanceCriteriaFormat: 'bullets',
          priorityScheme: 'moscow'
        },
        taskRules: globalRules,
        testRules: {
          coverageLevel: 'comprehensive',
          includeNegativeTests: true,
          includeEdgeCases: true,
          gherkinStyle: 'standard',
          testTypes: ['functional', 'integration']
        },
        globalPreferences: {
          preferredModel: 'gpt-3.5-turbo',
          maxRetries: 2,
          timeout: 60000
        }
      },
      workflowId: 'test-workflow'
    };
  });

  describe('mergeTaskRules', () => {
    it('should return global rules when no per-story config is provided', () => {
      // Access the private method through any to test it
      const mergedRules = (taskAgent as any).mergeTaskRules(globalRules);
      
      expect(mergedRules).toEqual(globalRules);
    });

    it('should return global rules when per-story config is disabled', () => {
      const storyConfig: PerStoryTaskConfiguration = {
        enabled: false,
        maxTasksPerStory: 12,
        granularity: 'fine'
      };

      const mergedRules = (taskAgent as any).mergeTaskRules(globalRules, storyConfig);
      
      expect(mergedRules).toEqual(globalRules);
    });

    it('should merge per-story config with global rules when enabled', () => {
      const storyConfig: PerStoryTaskConfiguration = {
        enabled: true,
        maxTasksPerStory: 12,
        granularity: 'fine',
        taskCategories: ['Custom', 'Categories']
      };

      const mergedRules = (taskAgent as any).mergeTaskRules(globalRules, storyConfig);
      
      expect(mergedRules).toEqual({
        granularity: 'fine', // Overridden
        estimationFormat: 'story-points', // From global
        includeSubtasks: true, // From global
        maxTasksPerStory: 12, // Overridden
        taskCategories: ['Custom', 'Categories'] // Overridden
      });
    });

    it('should use global values for undefined per-story config fields', () => {
      const storyConfig: PerStoryTaskConfiguration = {
        enabled: true,
        maxTasksPerStory: 15
        // Other fields undefined
      };

      const mergedRules = (taskAgent as any).mergeTaskRules(globalRules, storyConfig);
      
      expect(mergedRules).toEqual({
        granularity: 'medium', // From global
        estimationFormat: 'story-points', // From global
        includeSubtasks: true, // From global
        maxTasksPerStory: 15, // Overridden
        taskCategories: ['Development', 'Testing', 'Documentation'] // From global
      });
    });

    it('should handle partial overrides correctly', () => {
      const storyConfig: PerStoryTaskConfiguration = {
        enabled: true,
        granularity: 'coarse',
        estimationFormat: 'hours'
        // maxTasksPerStory, taskCategories, includeSubtasks undefined
      };

      const mergedRules = (taskAgent as any).mergeTaskRules(globalRules, storyConfig);
      
      expect(mergedRules).toEqual({
        granularity: 'coarse', // Overridden
        estimationFormat: 'hours', // Overridden
        includeSubtasks: true, // From global
        maxTasksPerStory: 8, // From global
        taskCategories: ['Development', 'Testing', 'Documentation'] // From global
      });
    });
  });

  describe('generateTasks with per-story configuration', () => {
    it('should use per-story configuration when generating tasks', async () => {
      const storyConfig: PerStoryTaskConfiguration = {
        enabled: true,
        maxTasksPerStory: 5,
        granularity: 'fine',
        taskCategories: ['Frontend', 'Backend']
      };

      mockUserStory.taskConfiguration = storyConfig;

      const result = await taskAgent.generateTasks(
        mockUserStory,
        globalRules,
        mockContext,
        [],
        'gpt-3.5-turbo'
      );

      expect(result.tasks).toBeDefined();
      expect(result.reasoning).toContain('fine granularity');
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should use global rules when no per-story configuration is set', async () => {
      // No taskConfiguration set on mockUserStory

      const result = await taskAgent.generateTasks(
        mockUserStory,
        globalRules,
        mockContext,
        [],
        'gpt-3.5-turbo'
      );

      expect(result.tasks).toBeDefined();
      expect(result.reasoning).toContain('medium granularity');
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should use global rules when per-story configuration is disabled', async () => {
      const storyConfig: PerStoryTaskConfiguration = {
        enabled: false,
        maxTasksPerStory: 15,
        granularity: 'coarse'
      };

      mockUserStory.taskConfiguration = storyConfig;

      const result = await taskAgent.generateTasks(
        mockUserStory,
        globalRules,
        mockContext,
        [],
        'gpt-3.5-turbo'
      );

      expect(result.tasks).toBeDefined();
      expect(result.reasoning).toContain('medium granularity'); // Should use global
      expect(result.confidence).toBeGreaterThan(0);
    });
  });

  describe('integration with task optimization', () => {
    it('should apply per-story rules during task optimization', async () => {
      const storyConfig: PerStoryTaskConfiguration = {
        enabled: true,
        maxTasksPerStory: 3, // Very low limit to test consolidation
        granularity: 'coarse'
      };

      mockUserStory.taskConfiguration = storyConfig;

      // Mock a response with more tasks than the limit
      const mockOpenAI = require('../openai-service').openAIService.getInstance();
      mockOpenAI.generateStructuredOutput.mockResolvedValueOnce({
        tasks: [
          { id: 'task-1', title: 'Task 1', description: 'Description 1', category: 'Development', estimatedHours: 2, dependencies: [], completed: false },
          { id: 'task-2', title: 'Task 2', description: 'Description 2', category: 'Development', estimatedHours: 3, dependencies: [], completed: false },
          { id: 'task-3', title: 'Task 3', description: 'Description 3', category: 'Testing', estimatedHours: 1, dependencies: [], completed: false },
          { id: 'task-4', title: 'Task 4', description: 'Description 4', category: 'Testing', estimatedHours: 2, dependencies: [], completed: false },
          { id: 'task-5', title: 'Task 5', description: 'Description 5', category: 'Documentation', estimatedHours: 1, dependencies: [], completed: false }
        ]
      });

      const result = await taskAgent.generateTasks(
        mockUserStory,
        globalRules,
        mockContext,
        [],
        'gpt-3.5-turbo'
      );

      // Should consolidate to 3 tasks or fewer due to maxTasksPerStory: 3
      expect(result.tasks.length).toBeLessThanOrEqual(3);
      expect(result.optimizations).toBeDefined();
    });
  });
});