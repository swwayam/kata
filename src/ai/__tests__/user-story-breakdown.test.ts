import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { UserStoryAgent } from '../user-story-agent';
import { UserStory, UserStoryRules, WorkflowContext } from '../types';
import { openAIService } from '../openai-service';

// Mock the OpenAI service
vi.mock('../openai-service', () => ({
  openAIService: {
    getInstance: vi.fn(() => ({
      generateStructuredOutput: vi.fn()
    }))
  }
}));

describe('UserStoryAgent - Hierarchical Breakdown', () => {
  let agent: UserStoryAgent;
  let mockOpenAI: any;
  let defaultRules: UserStoryRules;
  let parentStory: UserStory;

  beforeEach(() => {
    agent = new UserStoryAgent();
    mockOpenAI = {
      generateStructuredOutput: vi.fn()
    };
    (openAIService.getInstance as any).mockReturnValue(mockOpenAI);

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

  describe('generateSubStories', () => {
    it('should generate sub-stories with proper hierarchical structure', async () => {
      // Mock OpenAI response
      const mockResponse = {
        subStories: [
          {
            id: 1,
            title: 'User Login',
            description: 'As a user, I want to login with email and password so that I can access my account',
            acceptanceCriteria: ['Valid credentials allow login', 'Invalid credentials show error'],
            priority: 'Must Have',
            estimatedEffort: 3
          },
          {
            id: 2,
            title: 'User Logout',
            description: 'As a user, I want to logout so that I can secure my session',
            acceptanceCriteria: ['Logout clears session', 'User is redirected to login page'],
            priority: 'Must Have',
            estimatedEffort: 2
          }
        ]
      };

      mockOpenAI.generateStructuredOutput.mockResolvedValue(mockResponse);

      const result = await agent.generateSubStories(parentStory, 2, defaultRules);

      expect(result).toBeDefined();
      expect(result.subStories).toHaveLength(2);
      expect(result.confidence).toBeGreaterThan(0);
      expect(result.reasoning).toContain('Generated 2 sub-stories');
      expect(result.inheritedContext).toContain('Parent Story: User Authentication System');

      // Check hierarchical structure
      result.subStories.forEach(subStory => {
        expect(subStory.parentId).toBe(parentStory.id);
        expect(subStory.level).toBe(parentStory.level + 1);
        expect(subStory.children).toEqual([]);
        expect(subStory.childrenLoading).toBe(false);
        expect(subStory.childrenLoaded).toBe(false);
        expect(subStory.agentMetadata?.parentContext).toContain('Parent Story: User Authentication System');
      });
    });

    it('should inherit context from parent story', async () => {
      const mockResponse = {
        subStories: [
          {
            id: 1,
            title: 'Sub Story 1',
            description: 'Sub story description',
            acceptanceCriteria: ['Criteria 1'],
            priority: 'Must Have',
            estimatedEffort: 2
          }
        ]
      };

      mockOpenAI.generateStructuredOutput.mockResolvedValue(mockResponse);

      const result = await agent.generateSubStories(parentStory, 1, defaultRules);

      expect(result.inheritedContext).toContain('Parent Story: User Authentication System');
      expect(result.inheritedContext).toContain('Parent Description: As a user, I want to authenticate securely');
      expect(result.inheritedContext).toContain('Parent Acceptance Criteria: User can login with email/password');
      expect(result.inheritedContext).toContain('Parent Priority: Must Have');
    });

    it('should handle nested context inheritance', async () => {
      // Create a sub-story that already has parent context
      const subStory: UserStory = {
        ...parentStory,
        id: 'sub-1',
        title: 'User Login',
        parentId: 'parent-1',
        level: 1,
        agentMetadata: {
          generatedBy: 'user-story-agent',
          generationTime: new Date(),
          confidence: 0.9,
          parentContext: 'Parent Story: User Authentication System'
        }
      };

      const mockResponse = {
        subStories: [
          {
            id: 1,
            title: 'Email Validation',
            description: 'Validate email format during login',
            acceptanceCriteria: ['Email format is validated'],
            priority: 'Must Have',
            estimatedEffort: 1
          }
        ]
      };

      mockOpenAI.generateStructuredOutput.mockResolvedValue(mockResponse);

      const result = await agent.generateSubStories(subStory, 1, defaultRules);

      expect(result.inheritedContext).toContain('Parent Story: User Login');
      expect(result.inheritedContext).toContain('Inherited Context: Parent Story: User Authentication System');
      
      const subSubStory = result.subStories[0];
      expect(subSubStory.level).toBe(2);
      expect(subSubStory.parentId).toBe('sub-1');
    });

    it('should handle OpenAI service errors gracefully', async () => {
      mockOpenAI.generateStructuredOutput.mockRejectedValue(new Error('OpenAI API Error'));

      await expect(agent.generateSubStories(parentStory, 2, defaultRules))
        .rejects.toThrow('Failed to generate sub-stories: OpenAI API Error');
    });

    it('should validate input parameters', async () => {
      const invalidParentStory = { ...parentStory, title: '' };

      await expect(agent.generateSubStories(invalidParentStory, 2, defaultRules))
        .rejects.toThrow();
    });
  });

  describe('breakdownStory', () => {
    it('should breakdown story into sub-stories', async () => {
      const mockResponse = {
        subStories: [
          {
            id: 1,
            title: 'User Login',
            description: 'Login functionality',
            acceptanceCriteria: ['Login works'],
            priority: 'Must Have',
            estimatedEffort: 3
          }
        ]
      };

      mockOpenAI.generateStructuredOutput.mockResolvedValue(mockResponse);

      const result = await agent.breakdownStory(parentStory, 'sub-stories', defaultRules, 1);

      expect(result).toBeDefined();
      expect(result.subStories).toHaveLength(1);
      expect(result.tasks).toBeUndefined();
      expect(result.reasoning).toContain('Generated 1 sub-stories');
      expect(result.parentContext).toContain('Parent Story: User Authentication System');
    });

    it('should handle task breakdown type', async () => {
      const result = await agent.breakdownStory(parentStory, 'tasks', defaultRules, 3);

      expect(result).toBeDefined();
      expect(result.tasks).toEqual([]);
      expect(result.subStories).toBeUndefined();
      expect(result.reasoning).toContain('Task breakdown not implemented in UserStoryAgent');
      expect(result.confidence).toBe(0.5);
    });

    it('should extract parent context correctly', async () => {
      const result = await agent.breakdownStory(parentStory, 'tasks', defaultRules, 1);

      expect(result.parentContext).toContain('Parent Story: User Authentication System');
      expect(result.parentContext).toContain('Parent Description: As a user, I want to authenticate securely');
      expect(result.parentContext).toContain('Parent Priority: Must Have');
    });
  });

  describe('context inheritance', () => {
    it('should build proper sub-story prompt with context', async () => {
      const mockResponse = {
        subStories: [
          {
            id: 1,
            title: 'Test Sub Story',
            description: 'Test description',
            acceptanceCriteria: ['Test criteria'],
            priority: 'Must Have',
            estimatedEffort: 1
          }
        ]
      };

      mockOpenAI.generateStructuredOutput.mockResolvedValue(mockResponse);

      await agent.generateSubStories(parentStory, 1, defaultRules);

      expect(mockOpenAI.generateStructuredOutput).toHaveBeenCalledWith(
        expect.stringContaining('PARENT STORY CONTEXT:'),
        expect.any(Object),
        'gpt-3.5-turbo',
        expect.any(Object)
      );

      const promptCall = mockOpenAI.generateStructuredOutput.mock.calls[0][0];
      expect(promptCall).toContain('Parent Story: User Authentication System');
      expect(promptCall).toContain('Each sub-story must contribute to fulfilling the parent story');
      expect(promptCall).toContain('Sub-stories should be more specific and actionable than the parent');
    });

    it('should apply user rules to sub-story generation', async () => {
      const customRules: UserStoryRules = {
        template: 'detailed',
        maxLength: 500,
        includeDefinitionOfDone: false,
        acceptanceCriteriaFormat: 'gherkin',
        priorityScheme: 'numeric'
      };

      const mockResponse = {
        subStories: [
          {
            id: 1,
            title: 'Test Sub Story',
            description: 'Test description',
            acceptanceCriteria: ['Test criteria'],
            priority: '1',
            estimatedEffort: 1
          }
        ]
      };

      mockOpenAI.generateStructuredOutput.mockResolvedValue(mockResponse);

      await agent.generateSubStories(parentStory, 1, customRules);

      const promptCall = mockOpenAI.generateStructuredOutput.mock.calls[0][0];
      expect(promptCall).toContain('TEMPLATE STYLE: detailed');
      expect(promptCall).toContain('Maximum story length: 500 characters');
      expect(promptCall).toContain('Given/When/Then format (Gherkin syntax)');
      expect(promptCall).toContain('Numeric scale (1-5, where 1 is highest priority)');
    });
  });

  describe('confidence calculation', () => {
    it('should calculate confidence for sub-stories', async () => {
      const mockResponse = {
        subStories: [
          {
            id: 1,
            title: 'Well-formed sub story title',
            description: 'This is a detailed description that is long enough to be considered high quality',
            acceptanceCriteria: ['Detailed acceptance criteria that covers the functionality well'],
            priority: 'Must Have',
            estimatedEffort: 3
          }
        ]
      };

      mockOpenAI.generateStructuredOutput.mockResolvedValue(mockResponse);

      const result = await agent.generateSubStories(parentStory, 1, defaultRules);

      expect(result.confidence).toBeGreaterThan(0.8);
      expect(result.subStories[0].agentMetadata?.confidence).toBeGreaterThan(0.8);
    });

    it('should handle lower confidence for incomplete stories', async () => {
      const mockResponse = {
        subStories: [
          {
            id: 1,
            title: 'Short',
            description: 'Short desc',
            acceptanceCriteria: ['Short'],
            estimatedEffort: 1
          }
        ]
      };

      mockOpenAI.generateStructuredOutput.mockResolvedValue(mockResponse);

      const result = await agent.generateSubStories(parentStory, 1, defaultRules);

      expect(result.confidence).toBeLessThan(0.9);
    });
  });
});