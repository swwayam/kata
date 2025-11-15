import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { 
  handleRefineUserStory, 
  handleRefineTasks,
  handleRetryRefinementWithModifiedInstructions,
  handleValidateRefinementInstructions,
  handleGetManualEditingFallback
} from '../actions';
import { UserStoryAgent } from '@/ai/user-story-agent';
import { TaskAgent } from '@/ai/task-agent';
import { errorHandler } from '@/ai/error-handling';
import { UserStory, Task, UserRules } from '@/ai/types';

// Mock the agents and error handler
vi.mock('@/ai/user-story-agent');
vi.mock('@/ai/task-agent');
vi.mock('@/ai/error-handling', () => ({
  errorHandler: {
    validateRefinementInstructions: vi.fn(),
    executeRefinementWithRetry: vi.fn(),
    generateModifiedInstructions: vi.fn(),
    classifyError: vi.fn(),
  }
}));

describe('Refinement Error Handling Actions', () => {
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

  describe('handleRefineUserStory', () => {
    it('should successfully refine a user story with good instructions', async () => {
      const refinedStory = { ...sampleUserStory, title: 'Refined User Story' };
      
      (errorHandler.validateRefinementInstructions as any).mockReturnValue({
        isValid: true,
        issues: [],
        suggestions: [],
        score: 0.9
      });

      (errorHandler.executeRefinementWithRetry as any).mockResolvedValue({
        success: true,
        data: refinedStory,
        attemptsUsed: 1,
        finalInstructions: 'Please clarify the user role',
        fallbackToManual: false
      });

      const result = await handleRefineUserStory(
        sampleUserStory,
        'Please clarify the user role',
        'gpt-3.5-turbo',
        true,
        sampleUserRules
      );

      expect(result.success).toBe(true);
      expect(result.data).toEqual(expect.objectContaining({
        ...refinedStory,
        fallbackToManual: false,
        attemptsUsed: 1
      }));
      expect(result.agentId).toBe('user-story-agent');
    });

    it('should reject invalid user story input', async () => {
      const invalidStory = { ...sampleUserStory, title: '' };
      
      (errorHandler.classifyError as any).mockReturnValue({
        type: 'validation_error',
        severity: 'low',
        userMessage: 'Invalid user story provided',
        suggestedActions: ['Provide a valid title']
      });

      const result = await handleRefineUserStory(
        invalidStory,
        'Please improve this story',
        'gpt-3.5-turbo'
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('Invalid user story provided');
      expect(result.metadata?.errorType).toBe('validation_error');
    });

    it('should reject poor quality instructions', async () => {
      (errorHandler.validateRefinementInstructions as any).mockReturnValue({
        isValid: false,
        issues: ['Instructions are too short', 'Contains vague terms: better'],
        suggestions: ['Be more specific'],
        score: 0.2
      });

      const result = await handleRefineUserStory(
        sampleUserStory,
        'Make it better',
        'gpt-3.5-turbo'
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('Refinement instructions need improvement');
      expect(result.metadata?.fallbackToManual).toBe(true);
      expect(result.metadata?.validationScore).toBe(0.2);
    });

    it('should handle refinement failure with fallback to manual', async () => {
      (errorHandler.validateRefinementInstructions as any).mockReturnValue({
        isValid: true,
        issues: [],
        suggestions: [],
        score: 0.8
      });

      (errorHandler.executeRefinementWithRetry as any).mockResolvedValue({
        success: false,
        error: {
          type: 'refinement_error',
          severity: 'medium',
          userMessage: 'AI had trouble refining your content',
          suggestedActions: ['Try rephrasing your instructions', 'Edit manually']
        },
        attemptsUsed: 3,
        finalInstructions: 'Simplified request: Please improve the story',
        fallbackToManual: true
      });

      const result = await handleRefineUserStory(
        sampleUserStory,
        'Please improve the story',
        'gpt-3.5-turbo'
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('AI had trouble refining your content');
      expect(result.metadata?.fallbackToManual).toBe(true);
      expect(result.metadata?.attemptsUsed).toBe(3);
    });

    it('should include validation issues in successful response', async () => {
      const refinedStory = { ...sampleUserStory, title: 'Refined User Story' };
      
      (errorHandler.validateRefinementInstructions as any).mockReturnValue({
        isValid: true,
        issues: ['Contains vague terms: improve'],
        suggestions: ['Be more specific'],
        score: 0.6
      });

      (errorHandler.executeRefinementWithRetry as any).mockResolvedValue({
        success: true,
        data: refinedStory,
        attemptsUsed: 1,
        finalInstructions: 'Please improve the story',
        fallbackToManual: false
      });

      const result = await handleRefineUserStory(
        sampleUserStory,
        'Please improve the story',
        'gpt-3.5-turbo'
      );

      expect(result.success).toBe(true);
      expect(result.data?.validationIssues).toEqual(['Contains vague terms: improve']);
    });
  });

  describe('handleRefineTasks', () => {
    it('should successfully refine tasks with good instructions', async () => {
      const refinedTasks = [{ ...sampleTask, title: 'Refined Task' }];
      
      (errorHandler.validateRefinementInstructions as any).mockReturnValue({
        isValid: true,
        issues: [],
        suggestions: [],
        score: 0.9
      });

      (errorHandler.executeRefinementWithRetry as any).mockResolvedValue({
        success: true,
        data: refinedTasks,
        attemptsUsed: 1,
        finalInstructions: 'Please add more specific details',
        fallbackToManual: false
      });

      const result = await handleRefineTasks(
        [sampleTask],
        'Please add more specific details',
        'gpt-3.5-turbo',
        true,
        sampleUserRules
      );

      expect(result.success).toBe(true);
      expect(result.data).toEqual(expect.objectContaining({
        ...refinedTasks,
        fallbackToManual: false,
        attemptsUsed: 1
      }));
      expect(result.agentId).toBe('task-agent');
    });

    it('should reject empty task array', async () => {
      const result = await handleRefineTasks(
        [],
        'Please improve these tasks',
        'gpt-3.5-turbo'
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('No tasks provided for refinement');
    });

    it('should reject too many tasks', async () => {
      const manyTasks = Array(25).fill(sampleTask).map((task, index) => ({
        ...task,
        id: `task-${index}`
      }));

      const result = await handleRefineTasks(
        manyTasks,
        'Please improve these tasks',
        'gpt-3.5-turbo'
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Cannot refine more than 20 tasks at once');
    });

    it('should reject tasks with invalid titles', async () => {
      const invalidTasks = [
        { ...sampleTask, title: 'OK' },
        { ...sampleTask, id: 'task-2', title: 'X' } // Too short
      ];

      const result = await handleRefineTasks(
        invalidTasks,
        'Please improve these tasks',
        'gpt-3.5-turbo'
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('tasks have invalid titles');
    });
  });

  describe('handleRetryRefinementWithModifiedInstructions', () => {
    it('should retry user story refinement with modified instructions', async () => {
      const refinedStory = { ...sampleUserStory, title: 'Refined User Story' };
      
      (errorHandler.generateModifiedInstructions as any).mockReturnValue(
        'Please be specific and clear: Make it better. Focus on exactly what needs to be changed and why.'
      );

      (errorHandler.validateRefinementInstructions as any).mockReturnValue({
        isValid: true,
        issues: [],
        suggestions: [],
        score: 0.8
      });

      (errorHandler.executeRefinementWithRetry as any).mockResolvedValue({
        success: true,
        data: refinedStory,
        attemptsUsed: 1,
        finalInstructions: 'Modified instructions',
        fallbackToManual: false
      });

      const result = await handleRetryRefinementWithModifiedInstructions(
        sampleUserStory,
        'Make it better',
        'instruction_quality_error',
        1,
        'gpt-3.5-turbo'
      );

      expect(result.success).toBe(true);
      expect(result.reasoning).toContain('Retry attempt 1 with modified instructions');
      expect(errorHandler.generateModifiedInstructions).toHaveBeenCalledWith(
        'Make it better',
        'instruction_quality_error',
        1
      );
    });

    it('should retry task refinement with modified instructions', async () => {
      const refinedTasks = [{ ...sampleTask, title: 'Refined Task' }];
      
      (errorHandler.generateModifiedInstructions as any).mockReturnValue(
        'Simplified request: Improve the task. Please make minimal changes while preserving the original structure.'
      );

      (errorHandler.validateRefinementInstructions as any).mockReturnValue({
        isValid: true,
        issues: [],
        suggestions: [],
        score: 0.8
      });

      (errorHandler.executeRefinementWithRetry as any).mockResolvedValue({
        success: true,
        data: refinedTasks,
        attemptsUsed: 1,
        finalInstructions: 'Modified instructions',
        fallbackToManual: false
      });

      const result = await handleRetryRefinementWithModifiedInstructions(
        sampleTask,
        'Improve the task',
        'refinement_error',
        1,
        'gpt-3.5-turbo'
      );

      expect(result.success).toBe(true);
      expect(result.data).toEqual(refinedTasks[0]);
      expect(result.reasoning).toContain('Retry attempt 1 with modified instructions');
    });

    it('should handle retry failure', async () => {
      (errorHandler.generateModifiedInstructions as any).mockReturnValue(
        'Modified instructions'
      );

      (errorHandler.validateRefinementInstructions as any).mockReturnValue({
        isValid: true,
        issues: [],
        suggestions: [],
        score: 0.8
      });

      (errorHandler.executeRefinementWithRetry as any).mockResolvedValue({
        success: false,
        error: {
          type: 'refinement_error',
          userMessage: 'Still failed after retry',
          suggestedActions: ['Try manual editing']
        },
        attemptsUsed: 2,
        finalInstructions: 'Modified instructions',
        fallbackToManual: true
      });

      const result = await handleRetryRefinementWithModifiedInstructions(
        sampleUserStory,
        'Make it better',
        'refinement_error',
        2,
        'gpt-3.5-turbo'
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Still failed after retry');
      expect(result.metadata?.fallbackToManual).toBe(true);
    });
  });

  describe('handleValidateRefinementInstructions', () => {
    it('should validate good instructions', async () => {
      (errorHandler.validateRefinementInstructions as any).mockReturnValue({
        isValid: true,
        issues: [],
        suggestions: [],
        score: 0.9
      });

      const result = await handleValidateRefinementInstructions(
        'Please add more specific details to the acceptance criteria'
      );

      expect(result.success).toBe(true);
      expect(result.data?.isValid).toBe(true);
      expect(result.data?.score).toBe(0.9);
      expect(result.reasoning).toContain('score: 0.90');
    });

    it('should validate poor instructions', async () => {
      (errorHandler.validateRefinementInstructions as any).mockReturnValue({
        isValid: false,
        issues: ['Instructions are too short', 'Contains vague terms: better'],
        suggestions: ['Be more specific', 'Use action words'],
        score: 0.3
      });

      const result = await handleValidateRefinementInstructions('Make it better');

      expect(result.success).toBe(true);
      expect(result.data?.isValid).toBe(false);
      expect(result.data?.issues).toHaveLength(2);
      expect(result.data?.suggestions).toHaveLength(2);
      expect(result.data?.score).toBe(0.3);
    });

    it('should handle validation errors', async () => {
      (errorHandler.validateRefinementInstructions as any).mockImplementation(() => {
        throw new Error('Validation failed');
      });

      const result = await handleValidateRefinementInstructions('Some instructions');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Failed to validate refinement instructions');
    });
  });

  describe('handleGetManualEditingFallback', () => {
    it('should provide fallback suggestions for user story', async () => {
      const result = await handleGetManualEditingFallback(
        sampleUserStory,
        'Make it better',
        'instruction_quality_error'
      );

      expect(result.success).toBe(true);
      expect(result.data?.suggestions).toContain('Consider breaking down your changes into smaller, specific edits');
      expect(result.data?.editableFields).toContain('title');
      expect(result.data?.editableFields).toContain('description');
      expect(result.data?.editableFields).toContain('acceptanceCriteria');
      expect(result.data?.preservationTips).toContain('Keep the user story format: "As a [user], I want [goal], so that [benefit]"');
    });

    it('should provide fallback suggestions for task', async () => {
      const result = await handleGetManualEditingFallback(
        sampleTask,
        'Improve the task',
        'content_preservation_error'
      );

      expect(result.success).toBe(true);
      expect(result.data?.suggestions).toContain('Make minimal changes to preserve the original structure');
      expect(result.data?.editableFields).toContain('title');
      expect(result.data?.editableFields).toContain('description');
      expect(result.data?.editableFields).toContain('category');
      expect(result.data?.preservationTips).toContain('Keep task descriptions actionable and specific');
    });

    it('should provide different suggestions based on error type', async () => {
      const refinementErrorResult = await handleGetManualEditingFallback(
        sampleUserStory,
        'Fix this',
        'refinement_error'
      );

      const instructionErrorResult = await handleGetManualEditingFallback(
        sampleUserStory,
        'Fix this',
        'instruction_quality_error'
      );

      expect(refinementErrorResult.data?.suggestions).not.toEqual(
        instructionErrorResult.data?.suggestions
      );
    });

    it('should handle errors gracefully', async () => {
      // Simulate an error by passing invalid content
      const result = await handleGetManualEditingFallback(
        null as any,
        'Some instructions',
        'refinement_error'
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Failed to generate manual editing suggestions');
    });
  });

  describe('Integration Error Scenarios', () => {
    it('should handle network errors during refinement', async () => {
      (errorHandler.validateRefinementInstructions as any).mockReturnValue({
        isValid: true,
        issues: [],
        suggestions: [],
        score: 0.8
      });

      (errorHandler.executeRefinementWithRetry as any).mockResolvedValue({
        success: false,
        error: {
          type: 'network_error',
          severity: 'medium',
          userMessage: 'Network connection issue',
          suggestedActions: ['Check your internet connection', 'Try again later']
        },
        attemptsUsed: 3,
        finalInstructions: 'Original instructions',
        fallbackToManual: false
      });

      const result = await handleRefineUserStory(
        sampleUserStory,
        'Please improve the story',
        'gpt-3.5-turbo'
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('Network connection issue');
      expect(result.metadata?.errorType).toBe('network_error');
    });

    it('should handle quota exceeded errors', async () => {
      (errorHandler.validateRefinementInstructions as any).mockReturnValue({
        isValid: true,
        issues: [],
        suggestions: [],
        score: 0.8
      });

      (errorHandler.executeRefinementWithRetry as any).mockResolvedValue({
        success: false,
        error: {
          type: 'quota_exceeded_error',
          severity: 'high',
          userMessage: 'Usage limit reached',
          suggestedActions: ['Wait until quota resets', 'Upgrade your plan']
        },
        attemptsUsed: 1,
        finalInstructions: 'Original instructions',
        fallbackToManual: true
      });

      const result = await handleRefineUserStory(
        sampleUserStory,
        'Please improve the story',
        'gpt-3.5-turbo'
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('Usage limit reached');
      expect(result.metadata?.fallbackToManual).toBe(true);
    });
  });
});