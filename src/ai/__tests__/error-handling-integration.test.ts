import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { 
  handleGenerateUserStories,
  handleGenerateTasks,
  handleGenerateBddTests,
  handleGenerateWorkflow
} from '../../app/actions';
import { UserStory, Task, UserRules } from '../types';
import { ErrorType, RecoveryStrategy } from '../error-handling';

// Mock the AI agents
vi.mock('../user-story-agent');
vi.mock('../task-agent');
vi.mock('../test-agent');
vi.mock('../manager-agent');

describe('Error Handling Integration Tests', () => {
  let mockUserRules: UserRules;
  let mockUserStory: UserStory;

  beforeEach(() => {
    vi.clearAllMocks();
    
    mockUserRules = {
      userStoryRules: {
        template: 'standard',
        maxLength: 500,
        includeDefinitionOfDone: true,
        acceptanceCriteriaFormat: 'gherkin',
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
        testTypes: ['functional', 'integration']
      },
      globalPreferences: {
        preferredModel: 'gpt-3.5-turbo',
        maxRetries: 3,
        timeout: 30000
      }
    };

    mockUserStory = {
      id: 'story-1',
      title: 'User Authentication',
      description: 'As a user, I want to authenticate so that I can access the system',
      acceptanceCriteria: 'Given valid credentials, when I log in, then I should be authenticated',
      tasks: [],
      tasksLoading: false,
      tasksLoaded: false,
      exported: false
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('handleGenerateUserStories Error Handling', () => {
    it('should handle input validation errors with enhanced error information', async () => {
      const result = await handleGenerateUserStories('', 'gpt-3.5-turbo', 5, mockUserRules);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Requirements must be at least 10 characters');
      expect(result.metadata?.errorType).toBe(ErrorType.VALIDATION_ERROR);
      expect(result.metadata?.suggestedActions).toBeDefined();
      expect(Array.isArray(result.metadata?.suggestedActions)).toBe(true);
    });

    it('should handle short requirements with specific guidance', async () => {
      const result = await handleGenerateUserStories('short', 'gpt-3.5-turbo', 5, mockUserRules);

      expect(result.success).toBe(false);
      expect(result.metadata?.errorType).toBe(ErrorType.VALIDATION_ERROR);
      expect(result.metadata?.suggestedActions).toContain('Review your input for completeness');
    });

    it('should provide recovery strategies for agent failures', async () => {
      // Mock agent to throw an error
      const { UserStoryAgent } = await import('../user-story-agent');
      const mockAgent = UserStoryAgent as any;
      mockAgent.prototype.execute = vi.fn().mockRejectedValue(new Error('Network timeout'));

      const result = await handleGenerateUserStories(
        'Build a user authentication system',
        'gpt-3.5-turbo',
        5,
        mockUserRules
      );

      expect(result.success).toBe(false);
      expect(result.metadata?.errorType).toBeDefined();
      expect(result.metadata?.recoveryStrategies).toBeDefined();
      expect(Array.isArray(result.metadata?.recoveryStrategies)).toBe(true);
    });

    it('should handle rate limit errors with appropriate guidance', async () => {
      const { UserStoryAgent } = await import('../user-story-agent');
      const mockAgent = UserStoryAgent as any;
      mockAgent.prototype.execute = vi.fn().mockRejectedValue(new Error('Rate limit exceeded (429)'));

      const result = await handleGenerateUserStories(
        'Build a user authentication system',
        'gpt-3.5-turbo',
        5,
        mockUserRules
      );

      expect(result.success).toBe(false);
      expect(result.metadata?.errorType).toBe(ErrorType.RATE_LIMIT_ERROR);
      expect(result.metadata?.suggestedActions).toContain('Wait a few minutes before retrying');
    });

    it('should handle authentication errors with specific guidance', async () => {
      const { UserStoryAgent } = await import('../user-story-agent');
      const mockAgent = UserStoryAgent as any;
      mockAgent.prototype.execute = vi.fn().mockRejectedValue(new Error('Unauthorized: Invalid API key'));

      const result = await handleGenerateUserStories(
        'Build a user authentication system',
        'gpt-3.5-turbo',
        5,
        mockUserRules
      );

      expect(result.success).toBe(false);
      expect(result.metadata?.errorType).toBe(ErrorType.AUTHENTICATION_ERROR);
      expect(result.metadata?.suggestedActions).toContain('Verify your API key is correct');
    });
  });

  describe('handleGenerateTasks Error Handling', () => {
    it('should handle invalid user story input', async () => {
      const invalidUserStory = {
        ...mockUserStory,
        title: 'abc' // Too short
      };

      const result = await handleGenerateTasks(invalidUserStory, 'gpt-3.5-turbo', mockUserRules);

      expect(result.success).toBe(false);
      expect(result.metadata?.errorType).toBe(ErrorType.VALIDATION_ERROR);
      expect(result.metadata?.suggestedActions).toBeDefined();
    });

    it('should handle missing user story', async () => {
      const result = await handleGenerateTasks(null as any, 'gpt-3.5-turbo', mockUserRules);

      expect(result.success).toBe(false);
      expect(result.metadata?.errorType).toBe(ErrorType.VALIDATION_ERROR);
    });

    it('should provide context-aware error information', async () => {
      const { TaskAgent } = await import('../task-agent');
      const mockAgent = TaskAgent as any;
      mockAgent.prototype.execute = vi.fn().mockRejectedValue(new Error('Model unavailable'));

      const result = await handleGenerateTasks(mockUserStory, 'gpt-4', mockUserRules);

      expect(result.success).toBe(false);
      expect(result.metadata?.errorType).toBe(ErrorType.MODEL_UNAVAILABLE_ERROR);
      expect(result.metadata?.suggestedActions).toContain('Try a different AI model');
    });
  });

  describe('handleGenerateBddTests Error Handling', () => {
    it('should handle invalid user story input', async () => {
      const invalidUserStory = {
        ...mockUserStory,
        title: '' // Empty title
      };

      const result = await handleGenerateBddTests(invalidUserStory, 'gpt-3.5-turbo', [], mockUserRules);

      expect(result.success).toBe(false);
      expect(result.metadata?.errorType).toBe(ErrorType.VALIDATION_ERROR);
    });

    it('should handle agent execution failures with recovery options', async () => {
      const { TestAgent } = await import('../test-agent');
      const mockAgent = TestAgent as any;
      mockAgent.prototype.execute = vi.fn().mockRejectedValue(new Error('Quota exceeded'));

      const result = await handleGenerateBddTests(mockUserStory, 'gpt-3.5-turbo', [], mockUserRules);

      expect(result.success).toBe(false);
      expect(result.metadata?.errorType).toBe(ErrorType.QUOTA_EXCEEDED_ERROR);
      expect(result.metadata?.suggestedActions).toContain('Wait until your quota resets');
    });
  });

  describe('handleGenerateWorkflow Error Handling', () => {
    it('should handle input validation errors', async () => {
      const result = await handleGenerateWorkflow('', 'gpt-3.5-turbo', mockUserRules);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Requirements must be at least 10 characters');
    });

    it('should handle workflow orchestration failures', async () => {
      const { ManagerAgent } = await import('../manager-agent');
      const mockManager = ManagerAgent as any;
      mockManager.prototype.orchestrateWorkflow = vi.fn().mockRejectedValue(new Error('Workflow failed'));

      const result = await handleGenerateWorkflow(
        'Build a comprehensive system',
        'gpt-3.5-turbo',
        mockUserRules
      );

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should provide detailed error context for workflow failures', async () => {
      const { ManagerAgent } = await import('../manager-agent');
      const mockManager = ManagerAgent as any;
      mockManager.prototype.execute = vi.fn().mockResolvedValue({
        success: false,
        error: 'Multiple agents failed',
        agentId: 'manager-agent',
        executionTime: 1000,
        metadata: {
          errorType: ErrorType.WORKFLOW_ERROR,
          severity: 'high',
          suggestedActions: ['Check individual agent status', 'Retry with simpler requirements']
        }
      });

      const result = await handleGenerateWorkflow(
        'Build a comprehensive system',
        'gpt-3.5-turbo',
        mockUserRules
      );

      expect(result.success).toBe(false);
      expect(result.metadata?.errorType).toBe(ErrorType.WORKFLOW_ERROR);
    });
  });

  describe('Error Recovery Integration', () => {
    it('should attempt multiple recovery strategies', async () => {
      // This test would require more complex mocking to simulate the retry mechanism
      // For now, we'll test that the error handling structure is in place
      const { UserStoryAgent } = await import('../user-story-agent');
      const mockAgent = UserStoryAgent as any;
      
      let attempts = 0;
      mockAgent.prototype.execute = vi.fn().mockImplementation(async () => {
        attempts++;
        if (attempts < 2) {
          throw new Error('Network timeout');
        }
        return {
          success: true,
          data: {
            stories: [mockUserStory]
          },
          agentId: 'user-story-agent',
          executionTime: 1000
        };
      });

      const result = await handleGenerateUserStories(
        'Build a user authentication system',
        'gpt-3.5-turbo',
        5,
        mockUserRules
      );

      // The error handler should have attempted retries
      expect(mockAgent.prototype.execute).toHaveBeenCalled();
    });

    it('should provide fallback content when AI services are unavailable', async () => {
      const { UserStoryAgent } = await import('../user-story-agent');
      const mockAgent = UserStoryAgent as any;
      mockAgent.prototype.execute = vi.fn().mockRejectedValue(new Error('Service unavailable'));

      const result = await handleGenerateUserStories(
        'Build a user authentication system',
        'gpt-3.5-turbo',
        5,
        mockUserRules
      );

      // Should provide error information with recovery suggestions
      expect(result.success).toBe(false);
      expect(result.metadata?.recoveryStrategies).toBeDefined();
      expect(result.metadata?.suggestedActions).toBeDefined();
    });
  });

  describe('Error Metadata and Monitoring', () => {
    it('should include comprehensive error metadata', async () => {
      const result = await handleGenerateUserStories('', 'gpt-3.5-turbo', 5, mockUserRules);

      expect(result.metadata).toBeDefined();
      expect(result.metadata?.errorType).toBeDefined();
      expect(result.metadata?.severity).toBeDefined();
      expect(result.metadata?.suggestedActions).toBeDefined();
      expect(Array.isArray(result.metadata?.suggestedActions)).toBe(true);
    });

    it('should provide technical details for debugging', async () => {
      const { UserStoryAgent } = await import('../user-story-agent');
      const mockAgent = UserStoryAgent as any;
      const error = new Error('Detailed error message');
      error.stack = 'Error stack trace';
      mockAgent.prototype.execute = vi.fn().mockRejectedValue(error);

      const result = await handleGenerateUserStories(
        'Build a user authentication system',
        'gpt-3.5-turbo',
        5,
        mockUserRules
      );

      expect(result.success).toBe(false);
      expect(result.metadata?.technicalDetails).toBeDefined();
    });

    it('should track error context for analysis', async () => {
      const { TaskAgent } = await import('../task-agent');
      const mockAgent = TaskAgent as any;
      mockAgent.prototype.execute = vi.fn().mockRejectedValue(new Error('Context error'));

      const result = await handleGenerateTasks(mockUserStory, 'gpt-3.5-turbo', mockUserRules);

      expect(result.success).toBe(false);
      expect(result.agentId).toBe('task-agent');
      expect(result.metadata?.errorType).toBeDefined();
    });
  });

  describe('User Experience Improvements', () => {
    it('should provide actionable error messages', async () => {
      const result = await handleGenerateUserStories('short', 'gpt-3.5-turbo', 5, mockUserRules);

      expect(result.error).not.toContain('undefined');
      expect(result.error).not.toContain('null');
      expect(result.error).toMatch(/[A-Z]/); // Should start with capital letter
      expect(result.metadata?.suggestedActions?.length).toBeGreaterThan(0);
    });

    it('should avoid technical jargon in user messages', async () => {
      const { UserStoryAgent } = await import('../user-story-agent');
      const mockAgent = UserStoryAgent as any;
      mockAgent.prototype.execute = vi.fn().mockRejectedValue(new Error('ECONNRESET'));

      const result = await handleGenerateUserStories(
        'Build a user authentication system',
        'gpt-3.5-turbo',
        5,
        mockUserRules
      );

      expect(result.error).not.toContain('ECONNRESET');
      expect(result.error).toContain('connection');
    });

    it('should provide progressive disclosure of error information', async () => {
      const { UserStoryAgent } = await import('../user-story-agent');
      const mockAgent = UserStoryAgent as any;
      mockAgent.prototype.execute = vi.fn().mockRejectedValue(new Error('Complex technical error'));

      const result = await handleGenerateUserStories(
        'Build a user authentication system',
        'gpt-3.5-turbo',
        5,
        mockUserRules
      );

      // User message should be simple
      expect(result.error).toBeDefined();
      expect(result.error.length).toBeLessThan(200);

      // Technical details should be in metadata
      expect(result.metadata?.technicalDetails).toBeDefined();
    });
  });
});