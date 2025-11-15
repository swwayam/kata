import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { UserStoryAgent } from '../user-story-agent';
import { openAIService } from '../openai-service';
import { UserRules, WorkflowContext, UserStoryAgentInput } from '../types';

// Mock the OpenAI service
vi.mock('../openai-service', () => ({
  openAIService: {
    getInstance: vi.fn()
  }
}));

describe('UserStoryAgent', () => {
  let agent: UserStoryAgent;
  let mockOpenAIService: any;
  let mockContext: WorkflowContext;
  let mockUserRules: UserRules;

  beforeEach(() => {
    agent = new UserStoryAgent();
    
    // Setup mock OpenAI service
    mockOpenAIService = {
      generateStructuredOutput: vi.fn(),
      isModelSupported: vi.fn().mockReturnValue(true)
    };
    
    vi.mocked(openAIService.getInstance).mockReturnValue(mockOpenAIService);

    // Setup mock user rules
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
        estimationFormat: 'story-points',
        includeSubtasks: true,
        maxTasksPerStory: 5,
        taskCategories: ['development', 'testing']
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

    // Setup mock context
    mockContext = {
      requirements: 'Build a user authentication system',
      userRules: mockUserRules,
      workflowId: 'test-workflow-123'
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Constructor', () => {
    it('should initialize with correct properties', () => {
      expect(agent.id).toBe('user-story-agent');
      expect(agent.name).toBe('User Story Generator');
      expect(agent.capabilities).toEqual([
        'user-story-generation',
        'story-refinement', 
        'acceptance-criteria-creation'
      ]);
    });
  });

  describe('validateInput', () => {
    it('should validate correct input', () => {
      const validInput: UserStoryAgentInput = {
        requirements: 'Build a user authentication system with login and registration',
        storyCount: 5,
        model: 'gpt-3.5-turbo'
      };

      expect(agent.validateInput(validInput)).toBe(true);
    });

    it('should reject input with missing requirements', () => {
      const invalidInput: UserStoryAgentInput = {
        requirements: '',
        storyCount: 5
      };

      expect(agent.validateInput(invalidInput)).toBe(false);
    });

    it('should reject input with too short requirements', () => {
      const invalidInput: UserStoryAgentInput = {
        requirements: 'short',
        storyCount: 5
      };

      expect(agent.validateInput(invalidInput)).toBe(false);
    });

    it('should reject input with invalid story count', () => {
      const invalidInput: UserStoryAgentInput = {
        requirements: 'Build a user authentication system',
        storyCount: 25 // Too many
      };

      expect(agent.validateInput(invalidInput)).toBe(false);
    });

    it('should reject input with zero story count', () => {
      const invalidInput: UserStoryAgentInput = {
        requirements: 'Build a user authentication system',
        storyCount: 0
      };

      expect(agent.validateInput(invalidInput)).toBe(false);
    });
  });

  describe('applyRules', () => {
    it('should apply default story count for minimal template', () => {
      const input: UserStoryAgentInput = {
        requirements: 'Build a user authentication system'
      };

      const rulesWithMinimal = {
        ...mockUserRules,
        userStoryRules: {
          ...mockUserRules.userStoryRules,
          template: 'minimal' as const
        }
      };

      const result = agent.applyRules(rulesWithMinimal, input) as UserStoryAgentInput;
      expect(result.storyCount).toBe(3);
    });

    it('should apply default story count for detailed template', () => {
      const input: UserStoryAgentInput = {
        requirements: 'Build a user authentication system'
      };

      const rulesWithDetailed = {
        ...mockUserRules,
        userStoryRules: {
          ...mockUserRules.userStoryRules,
          template: 'detailed' as const
        }
      };

      const result = agent.applyRules(rulesWithDetailed, input) as UserStoryAgentInput;
      expect(result.storyCount).toBe(7);
    });

    it('should apply default story count for standard template', () => {
      const input: UserStoryAgentInput = {
        requirements: 'Build a user authentication system'
      };

      const result = agent.applyRules(mockUserRules, input) as UserStoryAgentInput;
      expect(result.storyCount).toBe(5);
    });

    it('should preserve existing story count', () => {
      const input: UserStoryAgentInput = {
        requirements: 'Build a user authentication system',
        storyCount: 8
      };

      const result = agent.applyRules(mockUserRules, input) as UserStoryAgentInput;
      expect(result.storyCount).toBe(8);
    });

    it('should apply preferred model from global preferences', () => {
      const input: UserStoryAgentInput = {
        requirements: 'Build a user authentication system'
      };

      const result = agent.applyRules(mockUserRules, input) as UserStoryAgentInput;
      expect(result.model).toBe('gpt-3.5-turbo');
    });
  });

  describe('generateStories', () => {
    const mockOpenAIResponse = {
      stories: [
        {
          id: 'story-1',
          title: 'User Registration',
          description: 'As a new user, I want to register an account so that I can access the system',
          acceptanceCriteria: 'Given I am on the registration page\nWhen I enter valid details\nThen I should be registered successfully',
          priority: 'Must Have',
          estimatedEffort: 5
        },
        {
          id: 'story-2', 
          title: 'User Login',
          description: 'As a registered user, I want to login so that I can access my account',
          acceptanceCriteria: 'Given I have valid credentials\nWhen I login\nThen I should be authenticated',
          priority: 'Must Have',
          estimatedEffort: 3
        }
      ]
    };

    beforeEach(() => {
      mockOpenAIService.generateStructuredOutput.mockResolvedValue(mockOpenAIResponse);
    });

    it('should generate user stories successfully', async () => {
      const result = await agent.generateStories(
        'Build a user authentication system',
        mockUserRules.userStoryRules,
        2,
        'gpt-3.5-turbo'
      );

      expect(result.stories).toHaveLength(2);
      expect(result.stories[0].title).toBe('User Registration');
      expect(result.stories[0].agentMetadata?.generatedBy).toBe('user-story-agent');
      expect(result.stories[0].appliedRules).toBe(mockUserRules.userStoryRules);
      expect(result.reasoning).toContain('Generated 2 user stories');
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should call OpenAI service with correct parameters', async () => {
      await agent.generateStories(
        'Build a user authentication system',
        mockUserRules.userStoryRules,
        3,
        'gpt-4'
      );

      expect(mockOpenAIService.generateStructuredOutput).toHaveBeenCalledWith(
        expect.stringContaining('Generate 3 high-quality user stories'),
        expect.any(Object), // Zod schema
        'gpt-4',
        {
          temperature: 0.7,
          maxTokens: 3000
        }
      );
    });

    it('should handle OpenAI service errors', async () => {
      mockOpenAIService.generateStructuredOutput.mockRejectedValue(new Error('API Error'));

      await expect(agent.generateStories(
        'Build a user authentication system',
        mockUserRules.userStoryRules,
        2
      )).rejects.toThrow('Failed to generate user stories: API Error');
    });

    it('should use default parameters when not specified', async () => {
      const result = await agent.generateStories(
        'Build a user authentication system',
        mockUserRules.userStoryRules
      );

      expect(mockOpenAIService.generateStructuredOutput).toHaveBeenCalledWith(
        expect.stringContaining('Generate 5 high-quality user stories'),
        expect.any(Object),
        'gpt-3.5-turbo',
        expect.any(Object)
      );
    });
  });

  describe('refineStories', () => {
    const mockStories = [
      {
        id: 'story-1',
        title: 'User Registration',
        description: 'As a new user, I want to register',
        acceptanceCriteria: 'User can register',
        tasks: [],
        tasksLoading: false,
        tasksLoaded: false,
        exported: false
      }
    ];

    const mockRefinedResponse = {
      stories: [
        {
          id: 'story-1',
          title: 'Enhanced User Registration',
          description: 'As a new user, I want to register an account with email verification so that I can securely access the system',
          acceptanceCriteria: 'Given I am on the registration page\nWhen I enter valid details and verify email\nThen I should be registered successfully',
          priority: 'Must Have',
          estimatedEffort: 8
        }
      ]
    };

    beforeEach(() => {
      mockOpenAIService.generateStructuredOutput.mockResolvedValue(mockRefinedResponse);
    });

    it('should refine stories successfully', async () => {
      const result = await agent.refineStories(
        mockStories,
        'Add email verification to registration',
        mockUserRules.userStoryRules,
        'gpt-4'
      );

      expect(result).toHaveLength(1);
      expect(result[0].title).toBe('Enhanced User Registration');
      expect(result[0].agentMetadata?.generatedBy).toBe('user-story-agent');
    });

    it('should preserve existing task data during refinement', async () => {
      const storiesWithTasks = [
        {
          ...mockStories[0],
          tasks: [{ id: 'task-1', title: 'Test task', description: 'Test', completed: false }],
          tasksLoaded: true,
          exported: true
        }
      ];

      const result = await agent.refineStories(
        storiesWithTasks,
        'Improve description',
        mockUserRules.userStoryRules
      );

      expect(result[0].tasks).toEqual(storiesWithTasks[0].tasks);
      expect(result[0].tasksLoaded).toBe(true);
      expect(result[0].exported).toBe(true);
    });

    it('should handle refinement errors', async () => {
      mockOpenAIService.generateStructuredOutput.mockRejectedValue(new Error('Refinement failed'));

      await expect(agent.refineStories(
        mockStories,
        'Improve stories',
        mockUserRules.userStoryRules
      )).rejects.toThrow('Failed to refine user stories: Refinement failed');
    });
  });

  describe('execute', () => {
    const validInput: UserStoryAgentInput = {
      requirements: 'Build a user authentication system',
      storyCount: 2,
      model: 'gpt-3.5-turbo'
    };

    let mockGenerationResult: any;

    beforeEach(() => {
      mockGenerationResult = {
        stories: [
          {
            id: 'story-1',
            title: 'User Registration',
            description: 'As a new user, I want to register',
            acceptanceCriteria: 'User can register',
            tasks: [],
            tasksLoading: false,
            tasksLoaded: false,
            exported: false,
            agentMetadata: {
              generatedBy: 'user-story-agent',
              generationTime: new Date(),
              confidence: 0.9
            },
            appliedRules: mockUserRules.userStoryRules
          }
        ],
        reasoning: 'Generated stories using standard template',
        confidence: 0.9
      };
      
      // Mock the generateStories method
      vi.spyOn(agent, 'generateStories').mockResolvedValue(mockGenerationResult);
    });

    it('should execute successfully with valid input', async () => {
      const response = await agent.execute(validInput, mockContext);

      expect(response.success).toBe(true);
      expect(response.data).toBe(mockGenerationResult);
      expect(response.agentId).toBe('user-story-agent');
      expect(response.reasoning).toBe(mockGenerationResult.reasoning);
      expect(response.executionTime).toBeGreaterThanOrEqual(0);
    });

    it('should return error for invalid input', async () => {
      const invalidInput: UserStoryAgentInput = {
        requirements: '', // Invalid - too short
        storyCount: 2
      };

      const response = await agent.execute(invalidInput, mockContext);

      expect(response.success).toBe(false);
      expect(response.error).toContain('Invalid input or context provided');
      expect(response.agentId).toBe('user-story-agent');
    });

    it('should return error for invalid context', async () => {
      const invalidContext = {
        ...mockContext,
        requirements: '' // Invalid context
      };

      const response = await agent.execute(validInput, invalidContext);

      expect(response.success).toBe(false);
      expect(response.error).toContain('Invalid input or context provided');
    });

    it('should handle generation errors', async () => {
      vi.spyOn(agent, 'generateStories').mockRejectedValue(new Error('Generation failed'));

      const response = await agent.execute(validInput, mockContext);

      expect(response.success).toBe(false);
      expect(response.error).toContain('User story generation failed: Generation failed');
      expect(response.agentId).toBe('user-story-agent');
    });

    it('should apply rules before generation', async () => {
      const inputWithoutCount: UserStoryAgentInput = {
        requirements: 'Build a user authentication system'
      };

      await agent.execute(inputWithoutCount, mockContext);

      expect(agent.generateStories).toHaveBeenCalledWith(
        'Build a user authentication system',
        mockUserRules.userStoryRules,
        5, // Default for standard template
        'gpt-3.5-turbo' // From global preferences
      );
    });
  });

  describe('Prompt Building', () => {
    it('should build appropriate prompts for different templates', async () => {
      const minimalRules = {
        ...mockUserRules.userStoryRules,
        template: 'minimal' as const
      };

      mockOpenAIService.generateStructuredOutput.mockResolvedValue({
        stories: []
      });

      await agent.generateStories(
        'Test requirements',
        minimalRules,
        3,
        'gpt-3.5-turbo'
      );

      const call = mockOpenAIService.generateStructuredOutput.mock.calls[0];
      const prompt = call[0];

      expect(prompt).toContain('TEMPLATE STYLE: minimal');
      expect(prompt).toContain('Keep stories concise and focused');
    });

    it('should include custom template instructions', async () => {
      const customRules = {
        ...mockUserRules.userStoryRules,
        template: 'custom' as const,
        customTemplate: 'Use epic format with detailed personas'
      };

      mockOpenAIService.generateStructuredOutput.mockResolvedValue({
        stories: []
      });

      await agent.generateStories(
        'Test requirements',
        customRules,
        3,
        'gpt-3.5-turbo'
      );

      const call = mockOpenAIService.generateStructuredOutput.mock.calls[0];
      const prompt = call[0];

      expect(prompt).toContain('Use epic format with detailed personas');
    });
  });

  describe('Confidence Calculation', () => {
    it('should calculate confidence based on story completeness', () => {
      const completeStory = {
        id: 'story-1',
        title: 'Complete User Story Title',
        description: 'As a user, I want to perform an action so that I can achieve a goal with detailed explanation',
        acceptanceCriteria: 'Given specific conditions when action then result with comprehensive criteria',
        priority: 'High',
        estimatedEffort: 5
      };

      // Access private method through any casting for testing
      const confidence = (agent as any).calculateConfidence(completeStory, mockUserRules.userStoryRules);
      
      expect(confidence).toBeGreaterThan(0.9);
      expect(confidence).toBeLessThanOrEqual(1.0);
    });

    it('should calculate lower confidence for incomplete stories', () => {
      const incompleteStory = {
        id: 'story-1',
        title: 'Short',
        description: 'Brief',
        acceptanceCriteria: 'Basic'
      };

      const confidence = (agent as any).calculateConfidence(incompleteStory, mockUserRules.userStoryRules);
      
      expect(confidence).toBeLessThan(0.9);
      expect(confidence).toBeGreaterThan(0.7);
    });
  });
});