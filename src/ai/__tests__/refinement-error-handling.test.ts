import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { errorHandler, ErrorType, ErrorSeverity, RecoveryStrategy } from '../error-handling';
import { UserStoryAgent } from '../user-story-agent';
import { TaskAgent } from '../task-agent';
import { UserStory, Task, UserRules } from '../types';

// Mock the agents
vi.mock('../user-story-agent');
vi.mock('../task-agent');

describe('Refinement Error Handling', () => {
  let mockUserStoryAgent: any;
  let mockTaskAgent: any;
  let sampleUserStory: UserStory;
  let sampleTask: Task;
  let sampleUserRules: UserRules;

  beforeEach(() => {
    mockUserStoryAgent = {
      refineStoryWithContext: vi.fn(),
    };
    mockTaskAgent = {
      refineTasks: vi.fn(),
    };

    (UserStoryAgent as any).mockImplementation(() => mockUserStoryAgent);
    (TaskAgent as any).mockImplementation(() => mockTaskAgent);

    sampleUserStory = {
      id: 'story-1',
      title: 'Sample User Story',
      description: 'As a user, I want to test refinement, so that I can verify error handling',
      acceptanceCriteria: ['Given a user story', 'When refinement is attempted', 'Then errors should be handled'],
      tasks: [],
      tasksLoading: false,
      tasksLoaded: false,
      exported: false,
      children: [],
      level: 0,
      childrenLoading: false,
      childrenLoaded: false,
    };

    sampleTask = {
      id: 'task-1',
      title: 'Sample Task',
      description: 'This is a sample task for testing refinement error handling',
      completed: false,
    };

    sampleUserRules = {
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
        testTypes: ['functional', 'integration']
      },
      globalPreferences: {
        preferredModel: 'gpt-3.5-turbo',
        maxRetries: 2,
        timeout: 60000
      }
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Instruction Validation', () => {
    it('should validate good quality instructions', () => {
      const instructions = 'Please add more specific details to the acceptance criteria and clarify the user role';
      const validation = errorHandler.validateRefinementInstructions(instructions);

      expect(validation.isValid).toBe(true);
      expect(validation.score).toBeGreaterThan(0.7);
      expect(validation.issues).toHaveLength(0);
    });

    it('should identify vague instructions', () => {
      const instructions = 'Make it better';
      const validation = errorHandler.validateRefinementInstructions(instructions);

      expect(validation.isValid).toBe(false);
      expect(validation.score).toBeLessThan(0.6);
      expect(validation.issues).toContain('Contains vague terms: better');
      expect(validation.suggestions).toContain('Be more specific about what changes you want');
    });

    it('should identify too short instructions', () => {
      const instructions = 'Fix it';
      const validation = errorHandler.validateRefinementInstructions(instructions);

      expect(validation.isValid).toBe(false);
      expect(validation.issues).toContain('Instructions are too short');
      expect(validation.suggestions).toContain('Provide more detailed instructions (at least 10 characters)');
    });

    it('should identify missing action words', () => {
      const instructions = 'This story needs improvement and enhancement';
      const validation = errorHandler.validateRefinementInstructions(instructions);

      expect(validation.issues).toContain('No clear action words found');
      expect(validation.suggestions).toContain('Use specific action words like "add", "remove", "change", "clarify"');
    });

    it('should identify contradictory instructions', () => {
      const instructions = 'Please add more details but also make it shorter';
      const validation = errorHandler.validateRefinementInstructions(instructions);

      expect(validation.issues.some(issue => issue.includes('contradictory'))).toBe(true);
      expect(validation.suggestions).toContain('Clarify which action takes priority');
    });
  });

  describe('Modified Instructions Generation', () => {
    it('should generate more specific instructions for instruction quality errors', () => {
      const originalInstructions = 'Make it better';
      const modifiedInstructions = errorHandler.generateModifiedInstructions(
        originalInstructions,
        ErrorType.INSTRUCTION_QUALITY_ERROR,
        1
      );

      expect(modifiedInstructions).toContain('Please be specific and clear');
      expect(modifiedInstructions).toContain(originalInstructions);
      expect(modifiedInstructions).toContain('Focus on exactly what needs to be changed');
    });

    it('should simplify instructions for refinement errors', () => {
      const originalInstructions = 'Completely rewrite this with better formatting and improved content';
      const modifiedInstructions = errorHandler.generateModifiedInstructions(
        originalInstructions,
        ErrorType.REFINEMENT_ERROR,
        1
      );

      expect(modifiedInstructions).toContain('Simplified request');
      expect(modifiedInstructions).toContain('minimal changes');
      expect(modifiedInstructions).toContain('preserving the original structure');
    });

    it('should emphasize structure preservation for content preservation errors', () => {
      const originalInstructions = 'Improve the content quality';
      const modifiedInstructions = errorHandler.generateModifiedInstructions(
        originalInstructions,
        ErrorType.CONTENT_PRESERVATION_ERROR,
        1
      );

      expect(modifiedInstructions).toContain('keeping the exact same format and structure');
    });

    it('should provide different modifications for subsequent attempts', () => {
      const originalInstructions = 'Make it better';
      
      const firstAttempt = errorHandler.generateModifiedInstructions(
        originalInstructions,
        ErrorType.INSTRUCTION_QUALITY_ERROR,
        1
      );
      
      const secondAttempt = errorHandler.generateModifiedInstructions(
        originalInstructions,
        ErrorType.INSTRUCTION_QUALITY_ERROR,
        2
      );

      expect(firstAttempt).not.toBe(secondAttempt);
      expect(secondAttempt).toContain('Step by step');
    });
  });

  describe('Refinement Retry Mechanism', () => {
    it('should succeed on first attempt with good instructions', async () => {
      const refinedStory = { ...sampleUserStory, title: 'Refined Story' };
      mockUserStoryAgent.refineStoryWithContext.mockResolvedValue(refinedStory);

      const result = await errorHandler.executeRefinementWithRetry(
        async (instructions) => mockUserStoryAgent.refineStoryWithContext(
          sampleUserStory, instructions, true, sampleUserRules.userStoryRules, 'gpt-3.5-turbo'
        ),
        'Please clarify the user role in the story',
        {
          agentId: 'user-story-agent',
          workflowId: 'test-workflow',
          operationName: 'refine-user-story',
          contentType: 'user-story',
          contentId: 'story-1'
        }
      );

      expect(result.success).toBe(true);
      expect(result.data).toEqual(refinedStory);
      expect(result.attemptsUsed).toBe(1);
      expect(result.fallbackToManual).toBe(false);
      expect(mockUserStoryAgent.refineStoryWithContext).toHaveBeenCalledTimes(1);
    });

    it('should retry with modified instructions on refinement error', async () => {
      const refinementError = new Error('Refinement failed due to unclear instructions');
      const refinedStory = { ...sampleUserStory, title: 'Refined Story' };

      mockUserStoryAgent.refineStoryWithContext
        .mockRejectedValueOnce(refinementError)
        .mockResolvedValue(refinedStory);

      const result = await errorHandler.executeRefinementWithRetry(
        async (instructions) => mockUserStoryAgent.refineStoryWithContext(
          sampleUserStory, instructions, true, sampleUserRules.userStoryRules, 'gpt-3.5-turbo'
        ),
        'Make it better',
        {
          agentId: 'user-story-agent',
          workflowId: 'test-workflow',
          operationName: 'refine-user-story',
          contentType: 'user-story',
          contentId: 'story-1'
        }
      );

      expect(result.success).toBe(true);
      expect(result.data).toEqual(refinedStory);
      expect(result.attemptsUsed).toBe(2);
      expect(mockUserStoryAgent.refineStoryWithContext).toHaveBeenCalledTimes(2);
      
      // Check that second call used modified instructions
      const secondCallArgs = mockUserStoryAgent.refineStoryWithContext.mock.calls[1];
      expect(secondCallArgs[1]).not.toBe('Make it better');
      expect(secondCallArgs[1]).toContain('Simplified request');
    });

    it('should fallback to manual editing after max retries', async () => {
      const refinementError = new Error('Refinement failed due to unclear instructions');
      mockUserStoryAgent.refineStoryWithContext.mockRejectedValue(refinementError);

      const result = await errorHandler.executeRefinementWithRetry(
        async (instructions) => mockUserStoryAgent.refineStoryWithContext(
          sampleUserStory, instructions, true, sampleUserRules.userStoryRules, 'gpt-3.5-turbo'
        ),
        'Make it better',
        {
          agentId: 'user-story-agent',
          workflowId: 'test-workflow',
          operationName: 'refine-user-story',
          contentType: 'user-story',
          contentId: 'story-1'
        },
        { maxRetries: 2 }
      );

      expect(result.success).toBe(false);
      expect(result.fallbackToManual).toBe(true);
      expect(result.attemptsUsed).toBe(3); // Initial + 2 retries
      expect(mockUserStoryAgent.refineStoryWithContext).toHaveBeenCalledTimes(3);
    });

    it('should not retry on non-retryable errors', async () => {
      const authError = new Error('Unauthorized: Invalid API key');
      mockUserStoryAgent.refineStoryWithContext.mockRejectedValue(authError);

      const result = await errorHandler.executeRefinementWithRetry(
        async (instructions) => mockUserStoryAgent.refineStoryWithContext(
          sampleUserStory, instructions, true, sampleUserRules.userStoryRules, 'gpt-3.5-turbo'
        ),
        'Please clarify the user role',
        {
          agentId: 'user-story-agent',
          workflowId: 'test-workflow',
          operationName: 'refine-user-story',
          contentType: 'user-story',
          contentId: 'story-1'
        }
      );

      expect(result.success).toBe(false);
      expect(result.fallbackToManual).toBe(true);
      expect(mockUserStoryAgent.refineStoryWithContext).toHaveBeenCalledTimes(1);
    });

    it('should reject very poor quality instructions immediately', async () => {
      const result = await errorHandler.executeRefinementWithRetry(
        async (instructions) => mockUserStoryAgent.refineStoryWithContext(
          sampleUserStory, instructions, true, sampleUserRules.userStoryRules, 'gpt-3.5-turbo'
        ),
        'fix', // Very poor quality instruction
        {
          agentId: 'user-story-agent',
          workflowId: 'test-workflow',
          operationName: 'refine-user-story',
          contentType: 'user-story',
          contentId: 'story-1'
        }
      );

      expect(result.success).toBe(false);
      expect(result.fallbackToManual).toBe(true);
      expect(result.attemptsUsed).toBe(0);
      expect(mockUserStoryAgent.refineStoryWithContext).not.toHaveBeenCalled();
    });
  });

  describe('Error Classification for Refinement', () => {
    it('should classify refinement-specific errors correctly', () => {
      const refinementError = new Error('Refinement failed due to ambiguous instruction');
      const errorInfo = errorHandler.classifyError(refinementError, {
        agentId: 'user-story-agent',
        operation: 'refine-user-story'
      });

      expect(errorInfo.type).toBe(ErrorType.REFINEMENT_ERROR);
      expect(errorInfo.severity).toBe(ErrorSeverity.MEDIUM);
      expect(errorInfo.retryable).toBe(true);
      expect(errorInfo.recoveryStrategies).toContain(RecoveryStrategy.RETRY_WITH_MODIFIED_INSTRUCTIONS);
      expect(errorInfo.recoveryStrategies).toContain(RecoveryStrategy.MANUAL_EDITING_FALLBACK);
    });

    it('should classify instruction quality errors correctly', () => {
      const instructionError = new Error('Instruction too vague and unclear');
      const errorInfo = errorHandler.classifyError(instructionError, {
        agentId: 'user-story-agent',
        operation: 'refine-user-story'
      });

      expect(errorInfo.type).toBe(ErrorType.INSTRUCTION_QUALITY_ERROR);
      expect(errorInfo.severity).toBe(ErrorSeverity.LOW);
      expect(errorInfo.recoveryStrategies).toContain(RecoveryStrategy.INSTRUCTION_CLARIFICATION);
      expect(errorInfo.recoveryStrategies).toContain(RecoveryStrategy.RETRY_WITH_MODIFIED_INSTRUCTIONS);
    });

    it('should classify content preservation errors correctly', () => {
      const preservationError = new Error('Structure lost during refinement process');
      const errorInfo = errorHandler.classifyError(preservationError, {
        agentId: 'user-story-agent',
        operation: 'refine-user-story'
      });

      expect(errorInfo.type).toBe(ErrorType.CONTENT_PRESERVATION_ERROR);
      expect(errorInfo.severity).toBe(ErrorSeverity.MEDIUM);
      expect(errorInfo.retryable).toBe(true);
      expect(errorInfo.recoveryStrategies).toContain(RecoveryStrategy.MANUAL_EDITING_FALLBACK);
    });
  });

  describe('Task Refinement Error Handling', () => {
    it('should handle task refinement errors with retry', async () => {
      const refinementError = new Error('Task refinement failed');
      const refinedTasks = [{ ...sampleTask, title: 'Refined Task' }];

      mockTaskAgent.refineTasks
        .mockRejectedValueOnce(refinementError)
        .mockResolvedValue(refinedTasks);

      const result = await errorHandler.executeRefinementWithRetry(
        async (instructions) => mockTaskAgent.refineTasks(
          [sampleTask], instructions, true, sampleUserRules.taskRules, 'gpt-3.5-turbo'
        ),
        'Improve task clarity',
        {
          agentId: 'task-agent',
          workflowId: 'test-workflow',
          operationName: 'refine-tasks',
          contentType: 'task',
          contentId: 'task-1'
        }
      );

      expect(result.success).toBe(true);
      expect(result.data).toEqual(refinedTasks);
      expect(result.attemptsUsed).toBe(2);
      expect(mockTaskAgent.refineTasks).toHaveBeenCalledTimes(2);
    });
  });

  describe('Recovery Strategy Execution', () => {
    it('should provide appropriate user guidance for refinement errors', () => {
      const errorInfo = errorHandler.classifyError(
        new Error('Refinement failed due to unclear instructions'),
        { agentId: 'user-story-agent', operation: 'refine-user-story' }
      );

      expect(errorInfo.userMessage).toContain('AI had trouble refining your content');
      expect(errorInfo.suggestedActions).toContain('Try rephrasing your refinement instructions more clearly');
      expect(errorInfo.suggestedActions).toContain('Edit the content manually if needed');
    });

    it('should provide appropriate user guidance for instruction quality errors', () => {
      const errorInfo = errorHandler.classifyError(
        new Error('Instruction too vague'),
        { agentId: 'user-story-agent', operation: 'refine-user-story' }
      );

      expect(errorInfo.userMessage).toContain('refinement instructions need to be clearer');
      expect(errorInfo.suggestedActions).toContain('Provide more specific instructions about what you want to change');
      expect(errorInfo.suggestedActions).toContain('Include examples of the desired outcome');
    });

    it('should provide appropriate user guidance for content preservation errors', () => {
      const errorInfo = errorHandler.classifyError(
        new Error('Structure lost during refinement'),
        { agentId: 'user-story-agent', operation: 'refine-user-story' }
      );

      expect(errorInfo.userMessage).toContain('trouble preserving the original content structure');
      expect(errorInfo.suggestedActions).toContain('Try the refinement again with structure preservation enabled');
      expect(errorInfo.suggestedActions).toContain('Edit the content manually to maintain structure');
    });
  });

  describe('Caching and Performance', () => {
    it('should cache successful refinement results', async () => {
      const refinedStory = { ...sampleUserStory, title: 'Refined Story' };
      mockUserStoryAgent.refineStoryWithContext.mockResolvedValue(refinedStory);

      const cacheSpy = vi.spyOn(errorHandler, 'cacheResponse');

      await errorHandler.executeRefinementWithRetry(
        async (instructions) => mockUserStoryAgent.refineStoryWithContext(
          sampleUserStory, instructions, true, sampleUserRules.userStoryRules, 'gpt-3.5-turbo'
        ),
        'Please clarify the user role',
        {
          agentId: 'user-story-agent',
          workflowId: 'test-workflow',
          operationName: 'refine-user-story',
          contentType: 'user-story',
          contentId: 'story-1'
        }
      );

      expect(cacheSpy).toHaveBeenCalledWith(
        'user-story-agent',
        'refine-user-story-story-1',
        refinedStory
      );
    });
  });

  describe('Error History and Statistics', () => {
    it('should record refinement errors in history', () => {
      const refinementError = new Error('Refinement failed');
      const errorInfo = errorHandler.classifyError(refinementError, {
        agentId: 'user-story-agent',
        workflowId: 'test-workflow',
        operation: 'refine-user-story'
      });

      const history = errorHandler.getErrorHistory('test-workflow');
      expect(history).toContainEqual(expect.objectContaining({
        type: errorInfo.type,
        message: errorInfo.message,
        workflowId: 'test-workflow'
      }));
    });

    it('should include refinement errors in statistics', () => {
      // Generate some refinement errors
      errorHandler.classifyError(new Error('Refinement failed'), {
        agentId: 'user-story-agent',
        operation: 'refine-user-story'
      });
      
      errorHandler.classifyError(new Error('Instruction unclear'), {
        agentId: 'task-agent',
        operation: 'refine-tasks'
      });

      const stats = errorHandler.getErrorStatistics();
      expect(stats.totalErrors).toBeGreaterThan(0);
      expect(stats.errorsByType[ErrorType.REFINEMENT_ERROR]).toBeGreaterThan(0);
    });
  });
});