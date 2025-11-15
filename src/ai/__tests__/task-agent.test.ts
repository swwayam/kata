import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TaskAgent, TaskGenerationResult } from '../task-agent';
import { WorkflowContext, UserRules, UserStory, Task, TaskRules, TaskAgentInput } from '../types';
import { openAIService } from '../openai-service';

// Mock the OpenAI service
vi.mock('../openai-service', () => ({
  openAIService: {
    getInstance: vi.fn(() => ({
      generateStructuredOutput: vi.fn()
    }))
  }
}));

describe('TaskAgent', () => {
  let taskAgent: TaskAgent;
  let mockOpenAI: any;
  let mockUserStory: UserStory;
  let mockContext: WorkflowContext;
  let mockTaskRules: TaskRules;

  beforeEach(() => {
    taskAgent = new TaskAgent();
    mockOpenAI = {
      generateStructuredOutput: vi.fn()
    };
    (openAIService.getInstance as any).mockReturnValue(mockOpenAI);

    mockUserStory = {
      id: 'story-1',
      title: 'User Authentication',
      description: 'As a user, I want to log in to the system so that I can access my account',
      acceptanceCriteria: 'Given a valid username and password, when I submit the login form, then I should be logged in',
      tasks: [],
      tasksLoading: false,
      tasksLoaded: false,
      exported: false,
      priority: 'High'
    };

    mockTaskRules = {
      granularity: 'medium',
      estimationFormat: 'hours',
      includeSubtasks: false,
      maxTasksPerStory: 10,
      taskCategories: ['Development', 'Testing', 'Documentation']
    };

    mockContext = {
      requirements: 'Build a user authentication system',
      userRules: {
        userStoryRules: {
          template: 'standard',
          maxLength: 500,
          includeDefinitionOfDone: true,
          acceptanceCriteriaFormat: 'gherkin',
          priorityScheme: 'moscow'
        },
        taskRules: mockTaskRules,
        testRules: {
          coverageLevel: 'comprehensive',
          includeNegativeTests: true,
          includeEdgeCases: true,
          gherkinStyle: 'standard',
          testTypes: ['functional', 'integration']
        },
        globalPreferences: {
          preferredModel: 'gpt-3.5-turbo',
          maxRetries: 3,
          timeout: 30000
        }
      },
      workflowId: 'workflow-1',
      generatedStories: [mockUserStory]
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Constructor', () => {
    it('should initialize with correct properties', () => {
      expect(taskAgent.id).toBe('task-agent');
      expect(taskAgent.name).toBe('Task Generation Agent');
      expect(taskAgent.capabilities).toEqual([
        'task-generation',
        'task-optimization', 
        'dependency-detection',
        'task-breakdown'
      ]);
    });
  });

  describe('validateInput', () => {
    it('should validate valid input', () => {
      const input: TaskAgentInput = {
        userStory: mockUserStory
      };

      expect(taskAgent.validateInput(input)).toBe(true);
    });

    it('should reject input without user story', () => {
      const input: TaskAgentInput = {
        userStory: undefined as any
      };

      expect(taskAgent.validateInput(input)).toBe(false);
    });

    it('should reject input with incomplete user story', () => {
      const incompleteStory = {
        id: 'story-1',
        title: '',
        description: 'Description',
        acceptanceCriteria: 'Criteria',
        tasks: [],
        tasksLoading: false,
        tasksLoaded: false,
        exported: false
      };

      const input: TaskAgentInput = {
        userStory: incompleteStory
      };

      expect(taskAgent.validateInput(input)).toBe(false);
    });
  });

  describe('applyRules', () => {
    it('should apply task-specific rules', () => {
      const input: TaskAgentInput = {
        userStory: mockUserStory
      };

      const result = taskAgent.applyRules(mockContext.userRules, input);

      expect(result.model).toBe('gpt-3.5-turbo');
      expect((result as TaskAgentInput).existingTasks).toEqual([]);
    });

    it('should preserve existing model if specified', () => {
      const input: TaskAgentInput = {
        userStory: mockUserStory,
        model: 'gpt-4'
      };

      const result = taskAgent.applyRules(mockContext.userRules, input);

      expect(result.model).toBe('gpt-4');
    });
  });

  describe('execute', () => {
    it('should successfully generate tasks', async () => {
      const mockTasks = {
        tasks: [
          {
            id: 'task-1',
            title: 'Create login form',
            description: 'Design and implement the login form UI',
            category: 'Development',
            estimatedHours: 4,
            dependencies: [],
            completed: false
          },
          {
            id: 'task-2',
            title: 'Implement authentication logic',
            description: 'Create backend authentication service',
            category: 'Development',
            estimatedHours: 6,
            dependencies: ['task-1'],
            completed: false
          }
        ]
      };

      mockOpenAI.generateStructuredOutput.mockResolvedValue(mockTasks);

      const input: TaskAgentInput = {
        userStory: mockUserStory
      };

      const result = await taskAgent.execute(input, mockContext);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data!.tasks).toHaveLength(2);
      expect(result.data!.reasoning).toContain('Generated 2 tasks');
      expect(result.agentId).toBe('task-agent');
    });

    it('should handle OpenAI service errors', async () => {
      mockOpenAI.generateStructuredOutput.mockRejectedValue(new Error('API Error'));

      const input: TaskAgentInput = {
        userStory: mockUserStory
      };

      const result = await taskAgent.execute(input, mockContext);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Task generation failed');
    });

    it('should handle invalid input', async () => {
      const input: TaskAgentInput = {
        userStory: undefined as any
      };

      const result = await taskAgent.execute(input, mockContext);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid input or context provided');
    });

    it('should handle invalid context', async () => {
      const input: TaskAgentInput = {
        userStory: mockUserStory
      };

      const invalidContext = {
        ...mockContext,
        workflowId: ''
      };

      const result = await taskAgent.execute(input, invalidContext);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid input or context provided');
    });
  });

  describe('generateTasks', () => {
    it('should generate tasks with proper metadata', async () => {
      const mockTasks = {
        tasks: [
          {
            id: 'task-1',
            title: 'Create login form',
            description: 'Design and implement the login form UI',
            category: 'Development',
            estimatedHours: 4,
            dependencies: [],
            completed: false
          }
        ]
      };

      mockOpenAI.generateStructuredOutput.mockResolvedValue(mockTasks);

      const result = await taskAgent.generateTasks(
        mockUserStory,
        mockTaskRules,
        mockContext
      );

      expect(result.tasks).toHaveLength(1);
      expect(result.tasks[0].agentMetadata).toBeDefined();
      expect(result.tasks[0].agentMetadata!.generatedBy).toBe('task-agent');
      expect(result.tasks[0].agentMetadata!.parentStoryId).toBe('story-1');
      expect(result.tasks[0].agentMetadata!.contextUsed).toContain('requirements');
    });

    it('should apply granularity rules for fine granularity', async () => {
      const mockTasks = {
        tasks: [
          {
            id: 'task-1',
            title: 'Large task',
            description: 'A complex task that needs splitting',
            category: 'Development',
            estimatedHours: 12,
            dependencies: [],
            completed: false
          }
        ]
      };

      mockOpenAI.generateStructuredOutput.mockResolvedValue(mockTasks);

      const fineGranularityRules = {
        ...mockTaskRules,
        granularity: 'fine' as const
      };

      const result = await taskAgent.generateTasks(
        mockUserStory,
        fineGranularityRules,
        mockContext
      );

      // Should split the 12-hour task into multiple smaller tasks
      expect(result.tasks.length).toBeGreaterThan(1);
      expect(result.tasks.every(task => (task.estimatedHours || 0) <= 4)).toBe(true);
    });

    it('should limit tasks based on maxTasksPerStory', async () => {
      const mockTasks = {
        tasks: Array.from({ length: 15 }, (_, i) => ({
          id: `task-${i + 1}`,
          title: `Task ${i + 1}`,
          description: `Description for task ${i + 1}`,
          category: 'Development',
          estimatedHours: 2,
          dependencies: [],
          completed: false
        }))
      };

      mockOpenAI.generateStructuredOutput.mockResolvedValue(mockTasks);

      const limitedRules = {
        ...mockTaskRules,
        maxTasksPerStory: 5
      };

      const result = await taskAgent.generateTasks(
        mockUserStory,
        limitedRules,
        mockContext
      );

      expect(result.tasks.length).toBeLessThanOrEqual(5);
    });

    it('should categorize tasks when no categories are provided', async () => {
      const mockTasks = {
        tasks: [
          {
            id: 'task-1',
            title: 'Write unit tests',
            description: 'Create comprehensive unit tests',
            estimatedHours: 4,
            dependencies: [],
            completed: false
          }
        ]
      };

      mockOpenAI.generateStructuredOutput.mockResolvedValue(mockTasks);

      const noCategoryRules = {
        ...mockTaskRules,
        taskCategories: []
      };

      const result = await taskAgent.generateTasks(
        mockUserStory,
        noCategoryRules,
        mockContext
      );

      expect(result.tasks[0].category).toBe('Testing'); // Should infer from title
    });

    it('should detect dependencies between tasks', async () => {
      const mockTasks = {
        tasks: [
          {
            id: 'task-1',
            title: 'Setup database',
            description: 'Configure database connection',
            category: 'Development',
            estimatedHours: 2,
            dependencies: [],
            completed: false
          },
          {
            id: 'task-2',
            title: 'Create user model',
            description: 'Implement user data model',
            category: 'Development',
            estimatedHours: 3,
            dependencies: [],
            completed: false
          }
        ]
      };

      mockOpenAI.generateStructuredOutput.mockResolvedValue(mockTasks);

      const result = await taskAgent.generateTasks(
        mockUserStory,
        mockTaskRules,
        mockContext
      );

      // Should detect that user model depends on database setup
      const userModelTask = result.tasks.find(t => t.title.includes('user model'));
      expect(userModelTask?.dependencies).toContain('task-1');
    });

    it('should include subtasks when enabled', async () => {
      const mockTasks = {
        tasks: [
          {
            id: 'task-1',
            title: 'Complex authentication system',
            description: 'This is a very complex task that requires multiple steps and will take a long time to complete. It involves setting up authentication, authorization, user management, and security features.',
            category: 'Development',
            estimatedHours: 16,
            dependencies: [],
            completed: false
          }
        ]
      };

      const mockSubtasks = {
        tasks: [
          {
            id: 'subtask-1',
            title: 'Setup authentication middleware',
            description: 'Configure authentication middleware',
            category: 'Development',
            estimatedHours: 4,
            dependencies: [],
            completed: false
          },
          {
            id: 'subtask-2',
            title: 'Implement user sessions',
            description: 'Create session management',
            category: 'Development',
            estimatedHours: 4,
            dependencies: [],
            completed: false
          }
        ]
      };

      mockOpenAI.generateStructuredOutput
        .mockResolvedValueOnce(mockTasks)
        .mockResolvedValueOnce(mockSubtasks);

      const subtaskRules = {
        ...mockTaskRules,
        includeSubtasks: true
      };

      const result = await taskAgent.generateTasks(
        mockUserStory,
        subtaskRules,
        mockContext
      );

      expect(result.tasks.length).toBeGreaterThan(1);
      expect(result.tasks.some(task => task.id.includes('-sub-'))).toBe(true);
    });
  });

  describe('optimizeTaskBreakdown', () => {
    it('should merge similar tasks for coarse granularity', async () => {
      const tasks: Task[] = [
        {
          id: 'task-1',
          title: 'Create login component',
          description: 'Build login UI component',
          category: 'Development',
          completed: false
        },
        {
          id: 'task-2',
          title: 'Create signup component',
          description: 'Build signup UI component',
          category: 'Development',
          completed: false
        }
      ];

      const coarseRules = {
        ...mockTaskRules,
        granularity: 'coarse' as const
      };

      const result = await taskAgent.optimizeTaskBreakdown(tasks, mockContext, coarseRules);

      // Should merge similar tasks
      expect(result.length).toBeLessThan(tasks.length);
    });
  });

  describe('detectTaskDependencies', () => {
    it('should detect sequential dependencies based on categories', () => {
      const tasks: Task[] = [
        {
          id: 'task-1',
          title: 'Research authentication methods',
          description: 'Investigate different auth approaches',
          category: 'Research',
          completed: false
        },
        {
          id: 'task-2',
          title: 'Design login flow',
          description: 'Create user flow diagrams',
          category: 'Design',
          completed: false
        },
        {
          id: 'task-3',
          title: 'Implement authentication',
          description: 'Code the authentication system',
          category: 'Development',
          completed: false
        }
      ];

      const dependencies = taskAgent.detectTaskDependencies(tasks, mockContext);

      expect(dependencies.length).toBeGreaterThan(0);
      expect(dependencies.some(dep => dep.type === 'sequential')).toBe(true);
    });

    it('should detect blocking dependencies', () => {
      const tasks: Task[] = [
        {
          id: 'task-1',
          title: 'Setup database',
          description: 'Configure and initialize database',
          category: 'Development',
          completed: false
        },
        {
          id: 'task-2',
          title: 'Create user table',
          description: 'Define user data structure',
          category: 'Development',
          completed: false
        }
      ];

      const dependencies = taskAgent.detectTaskDependencies(tasks, mockContext);

      expect(dependencies.some(dep => dep.type === 'blocking')).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle subtask generation failures gracefully', async () => {
      const mockTasks = {
        tasks: [
          {
            id: 'task-1',
            title: 'Complex task with very long description that should trigger subtask generation but will fail',
            description: 'This is a very complex task that requires multiple steps and will take a long time to complete. It involves many different aspects and should be broken down into smaller pieces.',
            category: 'Development',
            estimatedHours: 16,
            dependencies: [],
            completed: false
          }
        ]
      };

      mockOpenAI.generateStructuredOutput
        .mockResolvedValueOnce(mockTasks)
        .mockRejectedValueOnce(new Error('Subtask generation failed'));

      const subtaskRules = {
        ...mockTaskRules,
        includeSubtasks: true
      };

      const result = await taskAgent.generateTasks(
        mockUserStory,
        subtaskRules,
        mockContext
      );

      // Should still return the main task even if subtask generation fails
      expect(result.tasks.length).toBe(1);
      expect(result.tasks[0].title).toContain('Complex task');
    });

    it('should handle empty task responses', async () => {
      mockOpenAI.generateStructuredOutput.mockResolvedValue({ tasks: [] });

      const result = await taskAgent.generateTasks(
        mockUserStory,
        mockTaskRules,
        mockContext
      );

      expect(result.tasks).toHaveLength(0);
      expect(result.confidence).toBeLessThan(0.8);
    });
  });

  describe('Confidence Calculation', () => {
    it('should calculate higher confidence for well-structured tasks', async () => {
      const mockTasks = {
        tasks: [
          {
            id: 'task-1',
            title: 'Implement comprehensive user authentication system',
            description: 'Create a robust authentication system with proper validation, error handling, and security measures. This includes password hashing, session management, and user verification.',
            category: 'Development',
            estimatedHours: 8,
            dependencies: [],
            completed: false
          }
        ]
      };

      mockOpenAI.generateStructuredOutput.mockResolvedValue(mockTasks);

      const result = await taskAgent.generateTasks(
        mockUserStory,
        mockTaskRules,
        mockContext
      );

      expect(result.confidence).toBeGreaterThan(0.8);
    });

    it('should calculate lower confidence for poorly structured tasks', async () => {
      const mockTasks = {
        tasks: [
          {
            id: 'task-1',
            title: 'Do stuff',
            description: 'Make it work',
            completed: false
          }
        ]
      };

      mockOpenAI.generateStructuredOutput.mockResolvedValue(mockTasks);

      const result = await taskAgent.generateTasks(
        mockUserStory,
        mockTaskRules,
        mockContext
      );

      expect(result.confidence).toBeLessThan(0.85);
    });
  });
});