import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { handleBreakdownUserStory, handleGenerateSubStories } from '../actions';
import { UserStory, UserStoryRules } from '@/ai/types';
import { UserStoryAgent } from '@/ai/user-story-agent';

// Mock the UserStoryAgent
vi.mock('@/ai/user-story-agent', () => ({
  UserStoryAgent: vi.fn(() => ({
    breakdownStory: vi.fn(),
    generateSubStories: vi.fn()
  }))
}));

// Mock the error handler
vi.mock('@/ai/error-handling', () => ({
  errorHandler: {
    classifyError: vi.fn(() => ({
      userMessage: 'Test error message',
      type: 'validation',
      severity: 'medium',
      suggestedActions: ['Try again']
    }))
  }
}));

describe('Breakdown Server Actions', () => {
  let mockAgent: any;
  let parentStory: UserStory;
  let defaultRules: UserStoryRules;

  beforeEach(() => {
    mockAgent = {
      breakdownStory: vi.fn(),
      generateSubStories: vi.fn()
    };
    (UserStoryAgent as any).mockImplementation(() => mockAgent);

    defaultRules = {
      template: 'standard',
      maxLength: 1000,
      includeDefinitionOfDone: true,
      acceptanceCriteriaFormat: 'bullets',
      priorityScheme: 'moscow'
    };

    parentStory = {
      id: 'parent-1',
      title: 'User Authentication System',
      description: 'As a user, I want to authenticate securely so that I can access protected features',
      acceptanceCriteria: ['User can login with email/password', 'User can logout', 'User sessions are secure'],
      tasks: [],
      tasksLoading: false,
      tasksLoaded: false,
      exported: false,
      priority: 'Must Have',
      estimatedEffort: 8,
      parentId: undefined,
      children: [],
      level: 0,
      childrenLoading: false,
      childrenLoaded: false,
      agentMetadata: {
        generatedBy: 'user-story-agent',
        generationTime: new Date(),
        confidence: 0.9
      },
      appliedRules: defaultRules
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('handleBreakdownUserStory', () => {
    it('should successfully breakdown a user story into sub-stories', async () => {
      const mockResult = {
        subStories: [
          {
            id: 'sub-1',
            title: 'User Login',
            description: 'Login functionality',
            acceptanceCriteria: ['Login works'],
            tasks: [],
            tasksLoading: false,
            tasksLoaded: false,
            exported: false,
            parentId: 'parent-1',
            children: [],
            level: 1,
            childrenLoading: false,
            childrenLoaded: false,
            agentMetadata: {
              generatedBy: 'user-story-agent',
              generationTime: new Date(),
              confidence: 0.9,
              parentContext: 'Parent context'
            }
          }
        ],
        reasoning: 'Generated sub-stories successfully',
        confidence: 0.9,
        parentContext: 'Parent context'
      };

      mockAgent.breakdownStory.mockResolvedValue(mockResult);

      const result = await handleBreakdownUserStory(
        parentStory,
        'sub-stories',
        'gpt-3.5-turbo',
        3
      );

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockResult);
      expect(result.agentId).toBe('user-story-agent');
      expect(result.reasoning).toBe('Generated sub-stories successfully');
      expect(mockAgent.breakdownStory).toHaveBeenCalledWith(
        parentStory,
        'sub-stories',
        expect.any(Object), // userStoryRules
        3,
        'gpt-3.5-turbo'
      );
    });

    it('should handle breakdown into tasks', async () => {
      const mockResult = {
        tasks: [],
        reasoning: 'Task breakdown not implemented in UserStoryAgent',
        confidence: 0.5,
        parentContext: 'Parent context'
      };

      mockAgent.breakdownStory.mockResolvedValue(mockResult);

      const result = await handleBreakdownUserStory(
        parentStory,
        'tasks',
        'gpt-3.5-turbo',
        3
      );

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockResult);
      expect(mockAgent.breakdownStory).toHaveBeenCalledWith(
        parentStory,
        'tasks',
        expect.any(Object),
        3,
        'gpt-3.5-turbo'
      );
    });

    it('should validate input parameters', async () => {
      const invalidStory = { ...parentStory, title: '' };

      const result = await handleBreakdownUserStory(
        invalidStory,
        'sub-stories',
        'gpt-3.5-turbo',
        3
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Test error message');
      expect(result.agentId).toBe('user-story-agent');
      expect(mockAgent.breakdownStory).not.toHaveBeenCalled();
    });

    it('should validate count parameter', async () => {
      const result = await handleBreakdownUserStory(
        parentStory,
        'sub-stories',
        'gpt-3.5-turbo',
        15 // Invalid count > 10
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Count must be between 1 and 10');
      expect(mockAgent.breakdownStory).not.toHaveBeenCalled();
    });

    it('should handle agent errors', async () => {
      mockAgent.breakdownStory.mockRejectedValue(new Error('Agent error'));

      const result = await handleBreakdownUserStory(
        parentStory,
        'sub-stories',
        'gpt-3.5-turbo',
        3
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Test error message');
    });
  });

  describe('handleGenerateSubStories', () => {
    it('should successfully generate sub-stories', async () => {
      const mockResult = {
        subStories: [
          {
            id: 'sub-1',
            title: 'User Login',
            description: 'Login functionality',
            acceptanceCriteria: ['Login works'],
            tasks: [],
            tasksLoading: false,
            tasksLoaded: false,
            exported: false,
            parentId: 'parent-1',
            children: [],
            level: 1,
            childrenLoading: false,
            childrenLoaded: false,
            agentMetadata: {
              generatedBy: 'user-story-agent',
              generationTime: new Date(),
              confidence: 0.9,
              parentContext: 'Parent context'
            }
          }
        ],
        reasoning: 'Generated sub-stories successfully',
        confidence: 0.9,
        inheritedContext: 'Inherited context'
      };

      mockAgent.generateSubStories.mockResolvedValue(mockResult);

      const result = await handleGenerateSubStories(
        parentStory,
        'gpt-3.5-turbo',
        3
      );

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockResult);
      expect(result.agentId).toBe('user-story-agent');
      expect(result.reasoning).toBe('Generated sub-stories successfully');
      expect(mockAgent.generateSubStories).toHaveBeenCalledWith(
        parentStory,
        3,
        expect.any(Object), // userStoryRules
        'gpt-3.5-turbo'
      );
    });

    it('should use default count when not provided', async () => {
      const mockResult = {
        subStories: [],
        reasoning: 'Generated sub-stories',
        confidence: 0.9,
        inheritedContext: 'Context'
      };

      mockAgent.generateSubStories.mockResolvedValue(mockResult);

      await handleGenerateSubStories(
        parentStory,
        'gpt-3.5-turbo'
        // count not provided, should default to 3
      );

      expect(mockAgent.generateSubStories).toHaveBeenCalledWith(
        parentStory,
        3, // default count
        expect.any(Object),
        'gpt-3.5-turbo'
      );
    });

    it('should validate parent story', async () => {
      const invalidStory = { ...parentStory, title: 'abc' }; // Too short

      const result = await handleGenerateSubStories(
        invalidStory,
        'gpt-3.5-turbo',
        3
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Test error message');
      expect(mockAgent.generateSubStories).not.toHaveBeenCalled();
    });

    it('should validate count parameter', async () => {
      const result = await handleGenerateSubStories(
        parentStory,
        'gpt-3.5-turbo',
        0 // Invalid count < 1
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Count must be between 1 and 10');
      expect(mockAgent.generateSubStories).not.toHaveBeenCalled();
    });

    it('should handle agent errors', async () => {
      mockAgent.generateSubStories.mockRejectedValue(new Error('Agent error'));

      const result = await handleGenerateSubStories(
        parentStory,
        'gpt-3.5-turbo',
        3
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Test error message');
    });

    it('should use custom user rules when provided', async () => {
      const customRules = {
        userStoryRules: {
          template: 'detailed' as const,
          maxLength: 500,
          includeDefinitionOfDone: false,
          acceptanceCriteriaFormat: 'gherkin' as const,
          priorityScheme: 'numeric' as const
        },
        taskRules: {
          granularity: 'fine' as const,
          estimationFormat: 'hours' as const,
          includeSubtasks: true,
          maxTasksPerStory: 5,
          taskCategories: ['Dev', 'Test']
        },
        testRules: {
          coverageLevel: 'basic' as const,
          includeNegativeTests: false,
          includeEdgeCases: false,
          gherkinStyle: 'concise' as const,
          testTypes: ['functional' as const]
        },
        globalPreferences: {
          preferredModel: 'gpt-4',
          maxRetries: 3,
          timeout: 30000
        }
      };

      const mockResult = {
        subStories: [],
        reasoning: 'Generated with custom rules',
        confidence: 0.9,
        inheritedContext: 'Context'
      };

      mockAgent.generateSubStories.mockResolvedValue(mockResult);

      await handleGenerateSubStories(
        parentStory,
        'gpt-3.5-turbo',
        3,
        customRules
      );

      expect(mockAgent.generateSubStories).toHaveBeenCalledWith(
        parentStory,
        3,
        customRules.userStoryRules,
        'gpt-3.5-turbo'
      );
    });
  });
});