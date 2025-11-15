import { describe, it, expect, beforeEach, vi } from 'vitest';
import { 
  handleBatchRefineUserStories, 
  handleBatchRefineTasks,
  handleHierarchicalRefineUserStory,
  handleGenerateRefinementPreview
} from '../actions';
import { UserStory, Task, UserStoryRules, TaskRules, BatchRefinementResult, HierarchicalRefinementResult, RefinementPreview } from '@/ai/types';

// Mock the agents
vi.mock('@/ai/user-story-agent', () => ({
  UserStoryAgent: vi.fn().mockImplementation(() => ({
    refineBatchStories: vi.fn(),
    refineStoryWithHierarchicalPropagation: vi.fn(),
    generateRefinementPreview: vi.fn()
  }))
}));

vi.mock('@/ai/task-agent', () => ({
  TaskAgent: vi.fn().mockImplementation(() => ({
    refineBatchTasks: vi.fn(),
    generateRefinementPreview: vi.fn()
  }))
}));

// Mock error handler
vi.mock('@/ai/error-handling', () => ({
  errorHandler: {
    classifyError: vi.fn().mockReturnValue({
      type: 'validation_error',
      severity: 'medium',
      userMessage: 'Test error message',
      suggestedActions: ['Try again']
    })
  }
}));

describe('Batch Refinement Server Actions', () => {
  let mockUserStories: UserStory[];
  let mockTasks: Task[];
  let mockUserRules: {
    userStoryRules: UserStoryRules;
    taskRules: TaskRules;
    testRules: any;
    globalPreferences: any;
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mockUserStories = [
      {
        id: '1',
        title: 'User Login',
        description: 'As a user, I want to log in',
        acceptanceCriteria: ['Can enter credentials'],
        tasks: [],
        tasksLoading: false,
        tasksLoaded: false,
        exported: false,
        children: [],
        level: 0,
        childrenLoading: false,
        childrenLoaded: false,
        agentMetadata: {
          generatedBy: 'user-story-agent',
          generationTime: new Date(),
          confidence: 0.9
        }
      },
      {
        id: '2',
        title: 'User Registration',
        description: 'As a user, I want to register',
        acceptanceCriteria: ['Can enter details'],
        tasks: [],
        tasksLoading: false,
        tasksLoaded: false,
        exported: false,
        children: [],
        level: 0,
        childrenLoading: false,
        childrenLoaded: false,
        agentMetadata: {
          generatedBy: 'user-story-agent',
          generationTime: new Date(),
          confidence: 0.8
        }
      }
    ];

    mockTasks = [
      {
        id: '1',
        title: 'Create form',
        description: 'Create login form',
        completed: false,
        category: 'Development',
        estimatedHours: 4
      },
      {
        id: '2',
        title: 'Validate input',
        description: 'Validate user input',
        completed: false,
        category: 'Development',
        estimatedHours: 2
      }
    ];

    mockUserRules = {
      userStoryRules: {
        template: 'standard',
        maxLength: 1000,
        includeDefinitionOfDone: true,
        acceptanceCriteriaFormat: 'bullets',
        priorityScheme: 'moscow'
      },
      taskRules: {
        granularity: 'medium',
        estimationFormat: 'hours',
        includeSubtasks: false,
        maxTasksPerStory: 8,
        taskCategories: ['Development', 'Testing']
      },
      testRules: {
        coverageLevel: 'comprehensive',
        includeNegativeTests: true,
        includeEdgeCases: true,
        gherkinStyle: 'standard',
        testTypes: ['functional']
      },
      globalPreferences: {
        preferredModel: 'gpt-3.5-turbo',
        maxRetries: 2,
        timeout: 60000
      }
    };
  });

  describe('handleBatchRefineUserStories', () => {
    it('should successfully refine multiple user stories', async () => {
      const mockRefinementResults = [
        {
          original: mockUserStories[0],
          refined: { ...mockUserStories[0], title: 'Enhanced User Login' },
          changes: [{ field: 'title', originalValue: 'User Login', refinedValue: 'Enhanced User Login', changeType: 'modification', impact: 'high' }],
          confidence: 0.9,
          reasoning: 'Applied batch refinement'
        },
        {
          original: mockUserStories[1],
          refined: { ...mockUserStories[1], title: 'Enhanced User Registration' },
          changes: [{ field: 'title', originalValue: 'User Registration', refinedValue: 'Enhanced User Registration', changeType: 'modification', impact: 'high' }],
          confidence: 0.8,
          reasoning: 'Applied batch refinement'
        }
      ];

      const { UserStoryAgent } = await import('@/ai/user-story-agent');
      const mockAgent = new UserStoryAgent();
      vi.mocked(mockAgent.refineBatchStories).mockResolvedValue(mockRefinementResults);

      const result = await handleBatchRefineUserStories(
        mockUserStories,
        'Add security features',
        'gpt-3.5-turbo',
        true,
        mockUserRules
      );

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data!.results).toHaveLength(2);
      expect(result.data!.overallConfidence).toBe(0.85); // Average of 0.9 and 0.8
      expect(result.data!.reasoning).toContain('Applied batch refinement to 2 user stories');
      expect(result.agentId).toBe('user-story-agent');
    });

    it('should handle empty stories array', async () => {
      const result = await handleBatchRefineUserStories(
        [],
        'Add security features',
        'gpt-3.5-turbo',
        true,
        mockUserRules
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('No stories provided for batch refinement');
      expect(result.agentId).toBe('user-story-agent');
    });

    it('should handle invalid instructions', async () => {
      const result = await handleBatchRefineUserStories(
        mockUserStories,
        'fix', // Too short
        'gpt-3.5-turbo',
        true,
        mockUserRules
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Refinement instructions must be at least 5 characters long');
    });

    it('should handle agent errors gracefully', async () => {
      const { UserStoryAgent } = await import('@/ai/user-story-agent');
      const mockAgent = new UserStoryAgent();
      vi.mocked(mockAgent.refineBatchStories).mockRejectedValue(new Error('API error'));

      const result = await handleBatchRefineUserStories(
        mockUserStories,
        'Add security features',
        'gpt-3.5-turbo',
        true,
        mockUserRules
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Test error message');
      expect(result.metadata).toBeDefined();
      expect(result.metadata!.errorType).toBe('validation_error');
    });
  });

  describe('handleBatchRefineTasks', () => {
    it('should successfully refine multiple tasks', async () => {
      const mockRefinementResults = [
        {
          original: mockTasks[0],
          refined: { ...mockTasks[0], title: 'Create secure form' },
          changes: [{ field: 'title', originalValue: 'Create form', refinedValue: 'Create secure form', changeType: 'modification', impact: 'high' }],
          confidence: 0.9,
          reasoning: 'Applied batch refinement'
        },
        {
          original: mockTasks[1],
          refined: { ...mockTasks[1], title: 'Validate input securely' },
          changes: [{ field: 'title', originalValue: 'Validate input', refinedValue: 'Validate input securely', changeType: 'modification', impact: 'high' }],
          confidence: 0.8,
          reasoning: 'Applied batch refinement'
        }
      ];

      const { TaskAgent } = await import('@/ai/task-agent');
      const mockAgent = new TaskAgent();
      vi.mocked(mockAgent.refineBatchTasks).mockResolvedValue(mockRefinementResults);

      const result = await handleBatchRefineTasks(
        mockTasks,
        'Add security measures',
        'gpt-3.5-turbo',
        true,
        mockUserRules
      );

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data!.results).toHaveLength(2);
      expect(result.data!.overallConfidence).toBe(0.85);
      expect(result.data!.reasoning).toContain('Applied batch refinement to 2 tasks');
      expect(result.agentId).toBe('task-agent');
    });

    it('should handle empty tasks array', async () => {
      const result = await handleBatchRefineTasks(
        [],
        'Add security measures',
        'gpt-3.5-turbo',
        true,
        mockUserRules
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('No tasks provided for batch refinement');
      expect(result.agentId).toBe('task-agent');
    });
  });

  describe('handleHierarchicalRefineUserStory', () => {
    it('should successfully refine story with hierarchical propagation', async () => {
      const rootStory: UserStory = {
        ...mockUserStories[0],
        children: [
          {
            id: '1-1',
            title: 'Login Form',
            description: 'Sub-story for login form',
            acceptanceCriteria: ['Form exists'],
            tasks: [],
            tasksLoading: false,
            tasksLoaded: false,
            exported: false,
            parentId: '1',
            children: [],
            level: 1,
            childrenLoading: false,
            childrenLoaded: false
          }
        ]
      };

      const mockHierarchicalResult = {
        rootResult: {
          original: rootStory,
          refined: { ...rootStory, title: 'Enhanced User Login' },
          changes: [{ field: 'title', originalValue: 'User Login', refinedValue: 'Enhanced User Login', changeType: 'modification', impact: 'high' }],
          confidence: 0.9,
          reasoning: 'Applied hierarchical refinement'
        },
        childResults: [
          {
            level: 1,
            parentId: '1',
            result: {
              original: rootStory.children[0],
              refined: { ...rootStory.children[0], title: 'Enhanced Login Form' },
              changes: [{ field: 'title', originalValue: 'Login Form', refinedValue: 'Enhanced Login Form', changeType: 'modification', impact: 'high' }],
              confidence: 0.8,
              reasoning: 'Applied propagated refinement'
            }
          }
        ]
      };

      const { UserStoryAgent } = await import('@/ai/user-story-agent');
      const mockAgent = new UserStoryAgent();
      vi.mocked(mockAgent.refineStoryWithHierarchicalPropagation).mockResolvedValue(mockHierarchicalResult);

      const result = await handleHierarchicalRefineUserStory(
        rootStory,
        'Add security features',
        'gpt-3.5-turbo',
        true,
        -1,
        mockUserRules
      );

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data!.rootResult).toBeDefined();
      expect(result.data!.childResults).toHaveLength(1);
      expect(result.data!.propagationSummary.totalItems).toBe(2);
      expect(result.data!.propagationSummary.itemsRefined).toBe(2);
      expect(result.data!.propagationSummary.levelsAffected).toBe(1);
      expect(result.data!.overallConfidence).toBe(0.85);
    });

    it('should handle invalid root story', async () => {
      const invalidStory = { ...mockUserStories[0], title: '' };

      const result = await handleHierarchicalRefineUserStory(
        invalidStory,
        'Add security features',
        'gpt-3.5-turbo',
        true,
        -1,
        mockUserRules
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid root story provided - title must be at least 5 characters');
    });
  });

  describe('handleGenerateRefinementPreview', () => {
    it('should generate preview for single user story', async () => {
      const mockPreview: RefinementPreview = {
        itemId: '1',
        itemType: 'user-story',
        originalContent: mockUserStories[0],
        previewContent: { ...mockUserStories[0], title: 'Enhanced User Login' },
        changes: [{ field: 'title', originalValue: 'User Login', refinedValue: 'Enhanced User Login', changeType: 'modification', impact: 'high' }],
        confidence: 0.9,
        reasoning: 'Preview of refinement'
      };

      const { UserStoryAgent } = await import('@/ai/user-story-agent');
      const mockAgent = new UserStoryAgent();
      vi.mocked(mockAgent.generateRefinementPreview).mockResolvedValue(mockPreview);

      const result = await handleGenerateRefinementPreview(
        mockUserStories[0],
        'Add security features',
        'gpt-3.5-turbo',
        true,
        false,
        mockUserRules
      );

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect((result.data as RefinementPreview).itemId).toBe('1');
      expect((result.data as RefinementPreview).itemType).toBe('user-story');
      expect(result.reasoning).toContain('Generated refinement preview for user story');
    });

    it('should generate preview for multiple user stories', async () => {
      const mockPreviews: RefinementPreview[] = [
        {
          itemId: '1',
          itemType: 'user-story',
          originalContent: mockUserStories[0],
          previewContent: { ...mockUserStories[0], title: 'Enhanced User Login' },
          changes: [],
          confidence: 0.9,
          reasoning: 'Preview 1'
        },
        {
          itemId: '2',
          itemType: 'user-story',
          originalContent: mockUserStories[1],
          previewContent: { ...mockUserStories[1], title: 'Enhanced User Registration' },
          changes: [],
          confidence: 0.8,
          reasoning: 'Preview 2'
        }
      ];

      const { UserStoryAgent } = await import('@/ai/user-story-agent');
      const mockAgent = new UserStoryAgent();
      vi.mocked(mockAgent.generateRefinementPreview).mockResolvedValueOnce(mockPreviews[0]);
      vi.mocked(mockAgent.generateRefinementPreview).mockResolvedValueOnce(mockPreviews[1]);

      const result = await handleGenerateRefinementPreview(
        mockUserStories,
        'Add security features',
        'gpt-3.5-turbo',
        true,
        false,
        mockUserRules
      );

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(Array.isArray(result.data)).toBe(true);
      expect((result.data as RefinementPreview[]).length).toBe(2);
      expect(result.reasoning).toContain('Generated refinement preview for 2 user stories');
    });

    it('should generate preview for tasks', async () => {
      const mockPreviews: RefinementPreview[] = [
        {
          itemId: '1',
          itemType: 'task',
          originalContent: mockTasks[0],
          previewContent: { ...mockTasks[0], title: 'Create secure form' },
          changes: [],
          confidence: 0.9,
          reasoning: 'Task preview'
        }
      ];

      const { TaskAgent } = await import('@/ai/task-agent');
      const mockAgent = new TaskAgent();
      vi.mocked(mockAgent.generateRefinementPreview).mockResolvedValue(mockPreviews);

      const result = await handleGenerateRefinementPreview(
        mockTasks[0],
        'Add security measures',
        'gpt-3.5-turbo',
        true,
        false,
        mockUserRules
      );

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect((result.data as RefinementPreview).itemType).toBe('task');
      expect(result.reasoning).toContain('Generated refinement preview for task');
    });

    it('should handle invalid content', async () => {
      const result = await handleGenerateRefinementPreview(
        null as any,
        'Add security features',
        'gpt-3.5-turbo',
        true,
        false,
        mockUserRules
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('No content provided for refinement preview');
    });

    it('should handle invalid instructions', async () => {
      const result = await handleGenerateRefinementPreview(
        mockUserStories[0],
        'fix', // Too short
        'gpt-3.5-turbo',
        true,
        false,
        mockUserRules
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Refinement instructions must be at least 5 characters long');
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle agent initialization errors', async () => {
      // Mock constructor to throw error
      const { UserStoryAgent } = await import('@/ai/user-story-agent');
      vi.mocked(UserStoryAgent).mockImplementation(() => {
        throw new Error('Agent initialization failed');
      });

      const result = await handleBatchRefineUserStories(
        mockUserStories,
        'Add security features',
        'gpt-3.5-turbo',
        true,
        mockUserRules
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Test error message');
    });

    it('should use default rules when none provided', async () => {
      const mockRefinementResults = [
        {
          original: mockUserStories[0],
          refined: { ...mockUserStories[0], title: 'Enhanced User Login' },
          changes: [],
          confidence: 0.9,
          reasoning: 'Applied batch refinement'
        }
      ];

      const { UserStoryAgent } = await import('@/ai/user-story-agent');
      const mockAgent = new UserStoryAgent();
      vi.mocked(mockAgent.refineBatchStories).mockResolvedValue(mockRefinementResults);

      const result = await handleBatchRefineUserStories(
        [mockUserStories[0]],
        'Add security features',
        'gpt-3.5-turbo',
        true
        // No userRules provided
      );

      expect(result.success).toBe(true);
      expect(mockAgent.refineBatchStories).toHaveBeenCalledWith(
        [mockUserStories[0]],
        'Add security features',
        true,
        expect.objectContaining({
          template: 'standard',
          maxLength: 1000,
          includeDefinitionOfDone: true,
          acceptanceCriteriaFormat: 'bullets',
          priorityScheme: 'moscow'
        }),
        'gpt-3.5-turbo'
      );
    });
  });
});