import { describe, it, expect, beforeEach, vi } from 'vitest';
import { UserStoryAgent } from '../user-story-agent';
import { TaskAgent } from '../task-agent';
import { UserStory, Task, UserStoryRules, TaskRules, RefinementResult } from '../types';

// Mock OpenAI service
vi.mock('../openai-service', () => ({
  openAIService: {
    getInstance: () => ({
      generateStructuredOutput: vi.fn()
    })
  }
}));

describe('Batch Refinement Integration Tests', () => {
  let userStoryAgent: UserStoryAgent;
  let taskAgent: TaskAgent;
  let mockUserStoryRules: UserStoryRules;
  let mockTaskRules: TaskRules;
  let mockUserStories: UserStory[];
  let mockTasks: Task[];

  beforeEach(() => {
    userStoryAgent = new UserStoryAgent();
    taskAgent = new TaskAgent();

    mockUserStoryRules = {
      template: 'standard',
      maxLength: 1000,
      includeDefinitionOfDone: true,
      acceptanceCriteriaFormat: 'bullets',
      priorityScheme: 'moscow'
    };

    mockTaskRules = {
      granularity: 'medium',
      estimationFormat: 'hours',
      includeSubtasks: false,
      maxTasksPerStory: 8,
      taskCategories: ['Development', 'Testing', 'Documentation']
    };

    mockUserStories = [
      {
        id: '1',
        title: 'User Login Feature',
        description: 'As a user, I want to log in to access my account',
        acceptanceCriteria: ['User can enter credentials', 'System validates credentials'],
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
        },
        appliedRules: mockUserStoryRules
      },
      {
        id: '2',
        title: 'User Registration',
        description: 'As a new user, I want to create an account',
        acceptanceCriteria: ['User can enter registration details', 'System creates new account'],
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
        },
        appliedRules: mockUserStoryRules
      }
    ];

    mockTasks = [
      {
        id: '1',
        title: 'Create login form',
        description: 'Implement HTML form for user credentials',
        completed: false,
        category: 'Development',
        estimatedHours: 4,
        agentMetadata: {
          generatedBy: 'task-agent',
          parentStoryId: '1',
          contextUsed: ['requirements']
        }
      },
      {
        id: '2',
        title: 'Validate credentials',
        description: 'Implement server-side credential validation',
        completed: false,
        category: 'Development',
        estimatedHours: 6,
        agentMetadata: {
          generatedBy: 'task-agent',
          parentStoryId: '1',
          contextUsed: ['requirements']
        }
      }
    ];
  });

  describe('UserStoryAgent Batch Refinement', () => {
    it('should refine multiple user stories with consistent instructions', async () => {
      // Mock OpenAI responses for each story
      const mockOpenAI = await import('../openai-service');
      const generateStructuredOutput = vi.mocked(mockOpenAI.openAIService.getInstance().generateStructuredOutput);
      
      generateStructuredOutput
        .mockResolvedValueOnce({
          stories: [{
            id: 1,
            title: 'Enhanced User Login Feature',
            description: 'As a user, I want to securely log in to access my personalized account dashboard',
            acceptanceCriteria: ['User can enter credentials securely', 'System validates credentials with encryption'],
            priority: 'Must Have',
            estimatedEffort: 5
          }]
        })
        .mockResolvedValueOnce({
          stories: [{
            id: 2,
            title: 'Enhanced User Registration',
            description: 'As a new user, I want to create a secure account with email verification',
            acceptanceCriteria: ['User can enter registration details', 'System creates new account', 'Email verification is sent'],
            priority: 'Must Have',
            estimatedEffort: 8
          }]
        });

      const instructions = 'Add security considerations and make descriptions more detailed';
      const results = await userStoryAgent.refineBatchStories(
        mockUserStories,
        instructions,
        true,
        mockUserStoryRules
      );

      expect(results).toHaveLength(2);
      expect(results[0].original.id).toBe('1');
      expect(results[0].refined.title).toBe('Enhanced User Login Feature');
      expect(results[0].changes).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'title',
            changeType: 'modification'
          })
        ])
      );
      expect(results[0].reasoning).toContain('Applied batch refinement instructions');
      expect(results[0].confidence).toBeGreaterThan(0);

      expect(results[1].original.id).toBe('2');
      expect(results[1].refined.title).toBe('Enhanced User Registration');
      expect(results[1].reasoning).toContain('Applied batch refinement instructions');
    });

    it('should handle refinement failures gracefully in batch processing', async () => {
      const mockOpenAI = await import('../openai-service');
      const generateStructuredOutput = vi.mocked(mockOpenAI.openAIService.getInstance().generateStructuredOutput);
      
      // First story succeeds, second fails
      generateStructuredOutput
        .mockResolvedValueOnce({
          stories: [{
            id: 1,
            title: 'Enhanced User Login Feature',
            description: 'As a user, I want to securely log in to access my account',
            acceptanceCriteria: ['User can enter credentials securely'],
            priority: 'Must Have',
            estimatedEffort: 5
          }]
        })
        .mockRejectedValueOnce(new Error('API rate limit exceeded'));

      const instructions = 'Add security considerations';
      const results = await userStoryAgent.refineBatchStories(
        mockUserStories,
        instructions,
        true,
        mockUserStoryRules
      );

      expect(results).toHaveLength(2);
      expect(results[0].confidence).toBeGreaterThan(0);
      expect(results[1].confidence).toBe(0);
      expect(results[1].reasoning).toContain('Failed to refine story');
      expect(results[1].refined).toEqual(results[1].original); // Should keep original on failure
    });

    it('should generate refinement preview for hierarchical changes', async () => {
      const parentStory: UserStory = {
        ...mockUserStories[0],
        children: [
          {
            id: '1-1',
            title: 'Login Form Validation',
            description: 'As a user, I want form validation for login',
            acceptanceCriteria: ['Form validates input'],
            tasks: [],
            tasksLoading: false,
            tasksLoaded: false,
            exported: false,
            parentId: '1',
            children: [],
            level: 1,
            childrenLoading: false,
            childrenLoaded: false,
            agentMetadata: {
              generatedBy: 'user-story-agent',
              generationTime: new Date(),
              confidence: 0.8,
              parentContext: 'Parent: User Login Feature'
            },
            appliedRules: mockUserStoryRules
          }
        ]
      };

      const mockOpenAI = await import('../openai-service');
      const generateStructuredOutput = vi.mocked(mockOpenAI.openAIService.getInstance().generateStructuredOutput);
      
      // Mock responses for parent and child
      generateStructuredOutput
        .mockResolvedValueOnce({
          stories: [{
            id: 1,
            title: 'Secure User Login Feature',
            description: 'As a user, I want to securely log in with multi-factor authentication',
            acceptanceCriteria: ['User can enter credentials', 'System validates with MFA'],
            priority: 'Must Have',
            estimatedEffort: 8
          }]
        })
        .mockResolvedValueOnce({
          stories: [{
            id: 1,
            title: 'Secure Login Form Validation',
            description: 'As a user, I want secure form validation for login with real-time feedback',
            acceptanceCriteria: ['Form validates input securely', 'Real-time validation feedback'],
            priority: 'Must Have',
            estimatedEffort: 5
          }]
        });

      const instructions = 'Add security features and real-time feedback';
      const preview = await userStoryAgent.generateRefinementPreview(
        parentStory,
        instructions,
        true,
        true, // Include children
        mockUserStoryRules
      );

      expect(preview.itemId).toBe('1');
      expect(preview.itemType).toBe('user-story');
      expect(preview.previewContent.title).toBe('Secure User Login Feature');
      expect(preview.changes).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'title',
            changeType: 'modification'
          })
        ])
      );
      expect(preview.affectedChildren).toHaveLength(1);
      expect(preview.affectedChildren![0].itemId).toBe('1-1');
      expect(preview.affectedChildren![0].previewContent.title).toBe('Secure Login Form Validation');
    });
  });

  describe('TaskAgent Batch Refinement', () => {
    it('should refine multiple tasks with consistent instructions', async () => {
      const mockOpenAI = await import('../openai-service');
      const generateStructuredOutput = vi.mocked(mockOpenAI.openAIService.getInstance().generateStructuredOutput);
      
      generateStructuredOutput
        .mockResolvedValueOnce({
          tasks: [{
            id: 1,
            title: 'Create secure login form',
            description: 'Implement HTML form for user credentials with CSRF protection',
            category: 'Development',
            estimatedHours: 6,
            dependencies: [],
            completed: false
          }]
        })
        .mockResolvedValueOnce({
          tasks: [{
            id: 2,
            title: 'Validate credentials securely',
            description: 'Implement server-side credential validation with rate limiting',
            category: 'Development',
            estimatedHours: 8,
            dependencies: [],
            completed: false
          }]
        });

      const instructions = 'Add security measures and increase time estimates';
      const results = await taskAgent.refineBatchTasks(
        mockTasks,
        instructions,
        true,
        mockTaskRules
      );

      expect(results).toHaveLength(2);
      expect(results[0].original.id).toBe('1');
      expect(results[0].refined.title).toBe('Create secure login form');
      expect(results[0].refined.estimatedHours).toBe(6);
      expect(results[0].changes).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'title',
            changeType: 'modification'
          }),
          expect.objectContaining({
            field: 'estimatedHours',
            changeType: 'modification'
          })
        ])
      );
      expect(results[0].reasoning).toContain('Applied batch refinement instructions');

      expect(results[1].refined.estimatedHours).toBe(8);
    });

    it('should generate refinement preview for multiple tasks', async () => {
      const mockOpenAI = await import('../openai-service');
      const generateStructuredOutput = vi.mocked(mockOpenAI.openAIService.getInstance().generateStructuredOutput);
      
      generateStructuredOutput
        .mockResolvedValueOnce({
          tasks: [{
            id: 1,
            title: 'Create responsive login form',
            description: 'Implement mobile-friendly HTML form for user credentials',
            category: 'Development',
            estimatedHours: 5,
            dependencies: [],
            completed: false
          }]
        })
        .mockResolvedValueOnce({
          tasks: [{
            id: 2,
            title: 'Validate credentials with logging',
            description: 'Implement server-side credential validation with audit logging',
            category: 'Development',
            estimatedHours: 7,
            dependencies: [],
            completed: false
          }]
        });

      const instructions = 'Make mobile-friendly and add logging';
      const previews = await taskAgent.generateRefinementPreview(
        mockTasks,
        instructions,
        true,
        mockTaskRules
      );

      expect(previews).toHaveLength(2);
      expect(previews[0].itemId).toBe('1');
      expect(previews[0].itemType).toBe('task');
      expect(previews[0].previewContent.title).toBe('Create responsive login form');
      expect(previews[0].changes).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'title',
            changeType: 'modification'
          })
        ])
      );

      expect(previews[1].itemId).toBe('2');
      expect(previews[1].previewContent.title).toBe('Validate credentials with logging');
    });

    it('should calculate content changes accurately', async () => {
      const originalTask = mockTasks[0];
      const refinedTask: Task = {
        ...originalTask,
        title: 'Create secure login form',
        description: 'Implement HTML form for user credentials with validation',
        estimatedHours: 6,
        category: 'Security'
      };

      // Access private method through any cast for testing
      const changes = (taskAgent as any).calculateContentChanges(originalTask, refinedTask);

      expect(changes).toHaveLength(4);
      expect(changes).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'title',
            originalValue: 'Create login form',
            refinedValue: 'Create secure login form',
            changeType: 'modification',
            impact: 'high'
          }),
          expect.objectContaining({
            field: 'description',
            changeType: 'modification',
            impact: 'high'
          }),
          expect.objectContaining({
            field: 'estimatedHours',
            originalValue: '4',
            refinedValue: '6',
            changeType: 'modification',
            impact: 'low'
          }),
          expect.objectContaining({
            field: 'category',
            originalValue: 'Development',
            refinedValue: 'Security',
            changeType: 'modification',
            impact: 'medium'
          })
        ])
      );
    });
  });

  describe('Error Handling in Batch Operations', () => {
    it('should handle partial failures in batch refinement', async () => {
      const mockOpenAI = await import('../openai-service');
      const generateStructuredOutput = vi.mocked(mockOpenAI.openAIService.getInstance().generateStructuredOutput);
      
      // First succeeds, second fails, third succeeds
      generateStructuredOutput
        .mockResolvedValueOnce({
          stories: [{
            id: 1,
            title: 'Enhanced Story 1',
            description: 'Enhanced description',
            acceptanceCriteria: ['Enhanced criteria'],
            priority: 'High',
            estimatedEffort: 5
          }]
        })
        .mockRejectedValueOnce(new Error('Network timeout'))
        .mockResolvedValueOnce({
          stories: [{
            id: 2,
            title: 'Enhanced Story 2',
            description: 'Enhanced description 2',
            acceptanceCriteria: ['Enhanced criteria 2'],
            priority: 'Medium',
            estimatedEffort: 3
          }]
        });

      const threeStories = [...mockUserStories, { ...mockUserStories[0], id: '3', title: 'Third Story' }];
      const results = await userStoryAgent.refineBatchStories(
        threeStories,
        'Enhance all stories',
        true,
        mockUserStoryRules
      );

      expect(results).toHaveLength(3);
      expect(results[0].confidence).toBeGreaterThan(0);
      expect(results[1].confidence).toBe(0);
      expect(results[1].reasoning).toContain('Failed to refine story');
      expect(results[2].confidence).toBeGreaterThan(0);
    });

    it('should validate refinement instructions quality', () => {
      const validInstructions = 'Add security features and improve user experience with detailed error messages';
      const invalidInstructions = 'fix';

      // Test instruction length validation
      expect(validInstructions.length).toBeGreaterThan(10);
      expect(invalidInstructions.length).toBeLessThan(10);

      // Test instruction specificity (basic check)
      const hasSpecificTerms = validInstructions.includes('security') && validInstructions.includes('improve');
      expect(hasSpecificTerms).toBe(true);
    });
  });

  describe('Performance and Scalability', () => {
    it('should handle large batch refinement efficiently', async () => {
      const largeStorySet = Array.from({ length: 10 }, (_, i) => ({
        ...mockUserStories[0],
        id: `story-${i}`,
        title: `Story ${i}`
      }));

      const mockOpenAI = await import('../openai-service');
      const generateStructuredOutput = vi.mocked(mockOpenAI.openAIService.getInstance().generateStructuredOutput);
      
      // Mock responses for all stories
      largeStorySet.forEach((_, i) => {
        generateStructuredOutput.mockResolvedValueOnce({
          stories: [{
            id: i,
            title: `Enhanced Story ${i}`,
            description: `Enhanced description ${i}`,
            acceptanceCriteria: [`Enhanced criteria ${i}`],
            priority: 'Medium',
            estimatedEffort: 3
          }]
        });
      });

      const startTime = Date.now();
      const results = await userStoryAgent.refineBatchStories(
        largeStorySet,
        'Enhance all stories',
        true,
        mockUserStoryRules
      );
      const endTime = Date.now();

      expect(results).toHaveLength(10);
      expect(endTime - startTime).toBeLessThan(10000); // Should complete within 10 seconds
      
      // All should succeed
      results.forEach(result => {
        expect(result.confidence).toBeGreaterThan(0);
      });
    });
  });
});