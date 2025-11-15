import { describe, it, expect } from 'vitest';
import { 
  AgentResponse, 
  AgentInput, 
  WorkflowContext, 
  UserRules,
  UserStoryRules,
  TaskRules,
  TestRules,
  GlobalPreferences,
  UserStory,
  Task
} from '../types';

describe('Type Definitions', () => {
  describe('AgentResponse', () => {
    it('should allow creation of successful response', () => {
      const response: AgentResponse<string> = {
        data: 'test data',
        agentId: 'test-agent',
        executionTime: 100,
        reasoning: 'Test reasoning',
        success: true
      };

      expect(response.data).toBe('test data');
      expect(response.success).toBe(true);
      expect(response.error).toBeUndefined();
    });

    it('should allow creation of error response', () => {
      const response: AgentResponse = {
        error: 'Test error',
        agentId: 'test-agent',
        executionTime: 50,
        success: false
      };

      expect(response.error).toBe('Test error');
      expect(response.success).toBe(false);
      expect(response.data).toBeUndefined();
    });

    it('should allow generic type parameter', () => {
      const numberResponse: AgentResponse<number> = {
        data: 42,
        agentId: 'test-agent',
        executionTime: 25,
        success: true
      };

      const objectResponse: AgentResponse<{ count: number }> = {
        data: { count: 5 },
        agentId: 'test-agent',
        executionTime: 75,
        success: true
      };

      expect(numberResponse.data).toBe(42);
      expect(objectResponse.data?.count).toBe(5);
    });
  });

  describe('AgentInput', () => {
    it('should allow creation with all optional fields', () => {
      const input: AgentInput = {
        requirements: 'Test requirements',
        context: { key: 'value' },
        model: 'gpt-4',
        options: { temperature: 0.7 }
      };

      expect(input.requirements).toBe('Test requirements');
      expect(input.context?.key).toBe('value');
      expect(input.model).toBe('gpt-4');
      expect(input.options?.temperature).toBe(0.7);
    });

    it('should allow creation with minimal fields', () => {
      const input: AgentInput = {};
      expect(input).toBeDefined();
    });
  });

  describe('WorkflowContext', () => {
    it('should require essential fields', () => {
      const context: WorkflowContext = {
        requirements: 'Test requirements',
        userRules: {} as UserRules,
        workflowId: 'test-workflow-123'
      };

      expect(context.requirements).toBe('Test requirements');
      expect(context.workflowId).toBe('test-workflow-123');
    });

    it('should allow optional fields', () => {
      const context: WorkflowContext = {
        requirements: 'Test requirements',
        userRules: {} as UserRules,
        workflowId: 'test-workflow-123',
        generatedStories: [],
        generatedTasks: [],
        generatedTests: 'test scenarios',
        metadata: { version: '1.0' }
      };

      expect(context.generatedStories).toEqual([]);
      expect(context.generatedTests).toBe('test scenarios');
      expect(context.metadata?.version).toBe('1.0');
    });
  });

  describe('UserRules', () => {
    it('should contain all rule categories', () => {
      const rules: UserRules = {
        userStoryRules: {} as UserStoryRules,
        taskRules: {} as TaskRules,
        testRules: {} as TestRules,
        globalPreferences: {} as GlobalPreferences
      };

      expect(rules.userStoryRules).toBeDefined();
      expect(rules.taskRules).toBeDefined();
      expect(rules.testRules).toBeDefined();
      expect(rules.globalPreferences).toBeDefined();
    });
  });

  describe('UserStoryRules', () => {
    it('should enforce template literal types', () => {
      const rules: UserStoryRules = {
        template: 'standard',
        maxLength: 500,
        includeDefinitionOfDone: true,
        acceptanceCriteriaFormat: 'gherkin',
        priorityScheme: 'moscow'
      };

      expect(rules.template).toBe('standard');
      expect(rules.acceptanceCriteriaFormat).toBe('gherkin');
      expect(rules.priorityScheme).toBe('moscow');
    });

    it('should allow custom template', () => {
      const rules: UserStoryRules = {
        template: 'custom',
        maxLength: 1000,
        includeDefinitionOfDone: false,
        acceptanceCriteriaFormat: 'bullets',
        priorityScheme: 'numeric',
        customTemplate: 'As a {role}, I want {feature} so that {benefit}'
      };

      expect(rules.customTemplate).toBeDefined();
    });
  });

  describe('TaskRules', () => {
    it('should enforce granularity and estimation format types', () => {
      const rules: TaskRules = {
        granularity: 'fine',
        estimationFormat: 'story-points',
        includeSubtasks: true,
        maxTasksPerStory: 15,
        taskCategories: ['development', 'testing', 'documentation']
      };

      expect(rules.granularity).toBe('fine');
      expect(rules.estimationFormat).toBe('story-points');
      expect(rules.taskCategories).toContain('development');
    });
  });

  describe('TestRules', () => {
    it('should enforce coverage level and style types', () => {
      const rules: TestRules = {
        coverageLevel: 'comprehensive',
        includeNegativeTests: true,
        includeEdgeCases: true,
        gherkinStyle: 'verbose',
        testTypes: ['functional', 'integration', 'ui', 'api']
      };

      expect(rules.coverageLevel).toBe('comprehensive');
      expect(rules.gherkinStyle).toBe('verbose');
      expect(rules.testTypes).toHaveLength(4);
    });
  });

  describe('UserStory', () => {
    it('should maintain backward compatibility with existing structure', () => {
      const story: UserStory = {
        id: 'story-1',
        title: 'Test Story',
        description: 'Test description',
        acceptanceCriteria: 'Test criteria',
        tasks: [],
        tasksLoading: false,
        tasksLoaded: true,
        exported: false
      };

      expect(story.id).toBe('story-1');
      expect(story.tasks).toEqual([]);
      expect(story.tasksLoading).toBe(false);
    });

    it('should allow new agent metadata fields', () => {
      const story: UserStory = {
        id: 'story-1',
        title: 'Test Story',
        description: 'Test description',
        acceptanceCriteria: 'Test criteria',
        tasks: [],
        tasksLoading: false,
        tasksLoaded: true,
        exported: false,
        priority: 'High',
        estimatedEffort: 8,
        agentMetadata: {
          generatedBy: 'user-story-agent',
          generationTime: new Date(),
          reasoning: 'Generated based on requirements analysis',
          confidence: 0.85
        },
        appliedRules: {
          template: 'standard',
          maxLength: 500,
          includeDefinitionOfDone: true,
          acceptanceCriteriaFormat: 'gherkin',
          priorityScheme: 'moscow'
        }
      };

      expect(story.agentMetadata?.generatedBy).toBe('user-story-agent');
      expect(story.agentMetadata?.confidence).toBe(0.85);
      expect(story.appliedRules?.template).toBe('standard');
    });
  });

  describe('Task', () => {
    it('should maintain backward compatibility', () => {
      const task: Task = {
        id: 'task-1',
        title: 'Test Task',
        description: 'Test task description',
        completed: false
      };

      expect(task.id).toBe('task-1');
      expect(task.completed).toBe(false);
    });

    it('should allow new agent metadata fields', () => {
      const task: Task = {
        id: 'task-1',
        title: 'Test Task',
        description: 'Test task description',
        completed: false,
        category: 'development',
        estimatedHours: 4,
        dependencies: ['task-0'],
        agentMetadata: {
          generatedBy: 'task-agent',
          parentStoryId: 'story-1',
          contextUsed: ['user-story', 'requirements']
        }
      };

      expect(task.agentMetadata?.generatedBy).toBe('task-agent');
      expect(task.agentMetadata?.parentStoryId).toBe('story-1');
      expect(task.dependencies).toContain('task-0');
    });
  });
});