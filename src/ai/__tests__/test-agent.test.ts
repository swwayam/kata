import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TestAgent } from '../test-agent';
import { openAIService } from '../openai-service';
import type { 
  WorkflowContext, 
  UserRules, 
  UserStory, 
  Task, 
  TestAgentInput,
  TestGenerationResult
} from '../types';

// Mock the OpenAI service
vi.mock('../openai-service', () => ({
  openAIService: {
    getInstance: vi.fn(() => ({
      generateStructuredOutput: vi.fn()
    }))
  }
}));

describe('TestAgent', () => {
  let testAgent: TestAgent;
  let mockOpenAI: any;
  let mockContext: WorkflowContext;
  let mockUserStory: UserStory;
  let mockTasks: Task[];
  let mockUserRules: UserRules;

  beforeEach(() => {
    testAgent = new TestAgent();
    mockOpenAI = {
      generateStructuredOutput: vi.fn()
    };
    (openAIService.getInstance as any).mockReturnValue(mockOpenAI);

    mockUserStory = {
      id: 'story-1',
      title: 'User Login Feature',
      description: 'As a user, I want to log in to the system so that I can access my account',
      acceptanceCriteria: `
        1. User can enter username and password
        2. System validates credentials
        3. User is redirected to dashboard on success
        4. Error message shown on invalid credentials
      `,
      tasks: [],
      tasksLoading: false,
      tasksLoaded: false,
      exported: false,
      priority: 'High'
    };

    mockTasks = [
      {
        id: 'task-1',
        title: 'Create login form',
        description: 'Design and implement the login form UI',
        completed: false,
        category: 'Development'
      },
      {
        id: 'task-2',
        title: 'Implement authentication logic',
        description: 'Add backend authentication validation',
        completed: false,
        category: 'Development'
      }
    ];

    mockUserRules = {
      userStoryRules: {
        template: 'standard',
        maxLength: 1000,
        includeDefinitionOfDone: true,
        acceptanceCriteriaFormat: 'gherkin',
        priorityScheme: 'moscow'
      },
      taskRules: {
        granularity: 'medium',
        estimationFormat: 'hours',
        includeSubtasks: false,
        maxTasksPerStory: 10,
        taskCategories: ['Development', 'Testing', 'Documentation']
      },
      testRules: {
        coverageLevel: 'comprehensive',
        includeNegativeTests: true,
        includeEdgeCases: true,
        gherkinStyle: 'standard',
        testTypes: ['functional', 'integration', 'ui']
      },
      globalPreferences: {
        preferredModel: 'gpt-3.5-turbo',
        maxRetries: 3,
        timeout: 30000
      }
    };

    mockContext = {
      requirements: 'Build a user authentication system',
      userRules: mockUserRules,
      workflowId: 'workflow-1',
      generatedStories: [mockUserStory],
      generatedTasks: mockTasks
    };
  });

  describe('Agent Properties', () => {
    it('should have correct agent properties', () => {
      expect(testAgent.id).toBe('test-agent');
      expect(testAgent.name).toBe('BDD Test Generation Agent');
      expect(testAgent.capabilities).toEqual([
        'bdd-test-generation',
        'gherkin-validation',
        'test-coverage-analysis',
        'scenario-creation'
      ]);
    });
  });

  describe('Input Validation', () => {
    it('should validate valid input', () => {
      const input: TestAgentInput = {
        userStory: mockUserStory,
        tasks: mockTasks,
        model: 'gpt-3.5-turbo'
      };

      expect(testAgent.validateInput(input)).toBe(true);
    });

    it('should reject input without user story', () => {
      const input: TestAgentInput = {
        userStory: null as any,
        tasks: mockTasks
      };

      expect(testAgent.validateInput(input)).toBe(false);
    });

    it('should reject input with incomplete user story', () => {
      const incompleteStory = {
        ...mockUserStory,
        acceptanceCriteria: ''
      };

      const input: TestAgentInput = {
        userStory: incompleteStory,
        tasks: mockTasks
      };

      expect(testAgent.validateInput(input)).toBe(false);
    });

    it('should accept input without tasks', () => {
      const input: TestAgentInput = {
        userStory: mockUserStory
      };

      expect(testAgent.validateInput(input)).toBe(true);
    });
  });

  describe('Rule Application', () => {
    it('should apply default model from global preferences', () => {
      const input: TestAgentInput = {
        userStory: mockUserStory,
        tasks: mockTasks
      };

      const modifiedInput = testAgent.applyRules(mockUserRules, input) as TestAgentInput;

      expect(modifiedInput.model).toBe('gpt-3.5-turbo');
    });

    it('should preserve existing model if specified', () => {
      const input: TestAgentInput = {
        userStory: mockUserStory,
        tasks: mockTasks,
        model: 'gpt-4'
      };

      const modifiedInput = testAgent.applyRules(mockUserRules, input) as TestAgentInput;

      expect(modifiedInput.model).toBe('gpt-4');
    });

    it('should ensure tasks array exists', () => {
      const input: TestAgentInput = {
        userStory: mockUserStory
      };

      const modifiedInput = testAgent.applyRules(mockUserRules, input) as TestAgentInput;

      expect(modifiedInput.tasks).toEqual([]);
    });
  });

  describe('BDD Test Generation', () => {
    beforeEach(() => {
      mockOpenAI.generateStructuredOutput.mockResolvedValue({
        testSuites: [
          {
            feature: 'User Authentication',
            description: 'Users can log in to access their accounts',
            scenarios: [
              {
                scenario: 'Successful login with valid credentials',
                given: ['I am on the login page', 'I have valid credentials'],
                when: ['I enter my username and password', 'I click the login button'],
                then: ['I should be redirected to the dashboard', 'I should see a welcome message'],
                tags: ['positive', 'functional'],
                type: 'functional'
              },
              {
                scenario: 'Failed login with invalid credentials',
                given: ['I am on the login page'],
                when: ['I enter invalid credentials', 'I click the login button'],
                then: ['I should see an error message', 'I should remain on the login page'],
                tags: ['negative', 'functional'],
                type: 'functional'
              }
            ]
          }
        ]
      });
    });

    it('should generate BDD tests successfully', async () => {
      const input: TestAgentInput = {
        userStory: mockUserStory,
        tasks: mockTasks,
        model: 'gpt-3.5-turbo'
      };

      const response = await testAgent.execute(input, mockContext);

      expect(response.success).toBe(true);
      expect(response.data).toBeDefined();
      expect(response.agentId).toBe('test-agent');
      expect(response.executionTime).toBeGreaterThan(0);

      const result = response.data as TestGenerationResult;
      expect(result.testSuites).toHaveLength(1);
      expect(result.testSuites[0].scenarios).toHaveLength(2);
      expect(result.bddTests).toContain('Feature: User Authentication');
      expect(result.bddTests).toContain('Scenario: Successful login with valid credentials');
    });

    it('should include reasoning in the response', async () => {
      const input: TestAgentInput = {
        userStory: mockUserStory,
        tasks: mockTasks
      };

      const response = await testAgent.execute(input, mockContext);

      expect(response.success).toBe(true);
      expect(response.reasoning).toBeDefined();
      expect(response.reasoning).toContain('Generated 1 test suite');
      expect(response.reasoning).toContain('comprehensive coverage level');
    });

    it('should calculate test coverage', async () => {
      const input: TestAgentInput = {
        userStory: mockUserStory,
        tasks: mockTasks
      };

      const response = await testAgent.execute(input, mockContext);

      expect(response.success).toBe(true);
      const result = response.data as TestGenerationResult;
      
      expect(result.coverage).toBeDefined();
      expect(result.coverage.totalAcceptanceCriterias).toBeGreaterThan(0);
      expect(result.coverage.coveragePercentage).toBeGreaterThanOrEqual(0);
      expect(result.coverage.coveragePercentage).toBeLessThanOrEqual(100);
    });

    it('should validate Gherkin syntax', async () => {
      const input: TestAgentInput = {
        userStory: mockUserStory,
        tasks: mockTasks
      };

      const response = await testAgent.execute(input, mockContext);

      expect(response.success).toBe(true);
      const result = response.data as TestGenerationResult;
      
      expect(result.validationResults).toBeDefined();
      expect(result.validationResults.isValid).toBe(true);
      expect(result.validationResults.syntaxErrors).toEqual([]);
    });

    it('should handle different coverage levels', async () => {
      const basicRules = {
        ...mockUserRules,
        testRules: {
          ...mockUserRules.testRules,
          coverageLevel: 'basic' as const
        }
      };

      const contextWithBasicRules = {
        ...mockContext,
        userRules: basicRules
      };

      const input: TestAgentInput = {
        userStory: mockUserStory,
        tasks: mockTasks
      };

      const response = await testAgent.execute(input, contextWithBasicRules);

      expect(response.success).toBe(true);
      expect(mockOpenAI.generateStructuredOutput).toHaveBeenCalledWith(
        expect.stringContaining('basic (Cover main happy path scenarios'),
        expect.any(Object),
        expect.any(String),
        expect.any(Object)
      );
    });

    it('should handle different Gherkin styles', async () => {
      const verboseRules = {
        ...mockUserRules,
        testRules: {
          ...mockUserRules.testRules,
          gherkinStyle: 'verbose' as const
        }
      };

      const contextWithVerboseRules = {
        ...mockContext,
        userRules: verboseRules
      };

      const input: TestAgentInput = {
        userStory: mockUserStory,
        tasks: mockTasks
      };

      const response = await testAgent.execute(input, contextWithVerboseRules);

      expect(response.success).toBe(true);
      expect(mockOpenAI.generateStructuredOutput).toHaveBeenCalledWith(
        expect.stringContaining('verbose (Use detailed, descriptive language'),
        expect.any(Object),
        expect.any(String),
        expect.any(Object)
      );
    });
  });

  describe('Gherkin Validation', () => {
    it('should validate correct Gherkin syntax', () => {
      const validGherkin = `Feature: User Authentication
  Users can log in to access their accounts

  @positive @functional
  Scenario: Successful login with valid credentials
    Given I am on the login page
    And I have valid credentials
    When I enter my username and password
    And I click the login button
    Then I should be redirected to the dashboard
    And I should see a welcome message`;

      const result = testAgent.validateGherkinSyntax(validGherkin);

      expect(result.isValid).toBe(true);
      expect(result.syntaxErrors).toEqual([]);
    });

    it('should detect missing Given/When/Then', () => {
      const invalidGherkin = `Feature: User Authentication

  Scenario: Incomplete scenario
    Given I am on the login page
    Then I should see something`;

      const result = testAgent.validateGherkinSyntax(invalidGherkin);

      expect(result.isValid).toBe(false);
      expect(result.syntaxErrors.length).toBeGreaterThan(0);
      expect(result.syntaxErrors.some(error => 
        error.includes('incomplete') && error.includes('missing')
      )).toBe(true);
    });

    it('should detect statements outside scenarios', () => {
      const invalidGherkin = `Feature: User Authentication

  Given I am outside a scenario
  
  Scenario: Valid scenario
    Given I am on the login page
    When I do something
    Then I should see something`;

      const result = testAgent.validateGherkinSyntax(invalidGherkin);

      expect(result.isValid).toBe(false);
      expect(result.syntaxErrors.length).toBeGreaterThan(0);
      expect(result.syntaxErrors.some(error => 
        error.includes('Given statement outside of scenario')
      )).toBe(true);
    });

    it('should provide warnings for short titles', () => {
      const gherkinWithShortTitles = `Feature: Auth

  Scenario: Login
    Given I am on the login page
    When I login
    Then I see dashboard`;

      const result = testAgent.validateGherkinSyntax(gherkinWithShortTitles);
      
      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings.some(warning => 
        warning.includes('title is very short')
      )).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle OpenAI service errors', async () => {
      mockOpenAI.generateStructuredOutput.mockRejectedValue(
        new Error('OpenAI API error')
      );

      const input: TestAgentInput = {
        userStory: mockUserStory,
        tasks: mockTasks
      };

      const response = await testAgent.execute(input, mockContext);

      expect(response.success).toBe(false);
      expect(response.error).toContain('BDD test generation failed');
      expect(response.error).toContain('OpenAI API error');
    });

    it('should handle invalid context', async () => {
      const invalidContext = {
        ...mockContext,
        workflowId: ''
      };

      const input: TestAgentInput = {
        userStory: mockUserStory,
        tasks: mockTasks
      };

      const response = await testAgent.execute(input, invalidContext);

      expect(response.success).toBe(false);
      expect(response.error).toContain('Invalid input or context provided');
    });

    it('should handle malformed OpenAI response', async () => {
      mockOpenAI.generateStructuredOutput.mockResolvedValue({
        testSuites: [] // Empty response
      });

      const input: TestAgentInput = {
        userStory: mockUserStory,
        tasks: mockTasks
      };

      const response = await testAgent.execute(input, mockContext);

      expect(response.success).toBe(true);
      const result = response.data as TestGenerationResult;
      expect(result.testSuites).toEqual([]);
      expect(result.confidence).toBeLessThan(0.5); // Low confidence for empty results
    });
  });

  describe('Test Coverage Analysis', () => {
    it('should calculate coverage percentage correctly', async () => {
      // Mock response that covers some acceptance criteria
      mockOpenAI.generateStructuredOutput.mockResolvedValue({
        testSuites: [
          {
            feature: 'User Authentication',
            description: 'Authentication feature',
            scenarios: [
              {
                scenario: 'User enters username and password',
                given: ['I am on the login page'],
                when: ['I enter username and password'],
                then: ['System validates credentials'],
                type: 'functional'
              }
            ]
          }
        ]
      });

      const input: TestAgentInput = {
        userStory: mockUserStory,
        tasks: mockTasks
      };

      const response = await testAgent.execute(input, mockContext);

      expect(response.success).toBe(true);
      const result = response.data as TestGenerationResult;
      
      expect(result.coverage.totalAcceptanceCriterias).toBeGreaterThan(0);
      expect(result.coverage.acceptanceCriteriasCovered).toBeGreaterThanOrEqual(0);
      expect(result.coverage.coveragePercentage).toBeGreaterThanOrEqual(0);
    });

    it('should identify uncovered criteria', async () => {
      // Mock response that doesn't cover all criteria
      mockOpenAI.generateStructuredOutput.mockResolvedValue({
        testSuites: [
          {
            feature: 'User Authentication',
            description: 'Authentication feature',
            scenarios: [
              {
                scenario: 'Basic login test',
                given: ['I am on some page'],
                when: ['I do something'],
                then: ['Something happens'],
                type: 'functional'
              }
            ]
          }
        ]
      });

      const input: TestAgentInput = {
        userStory: mockUserStory,
        tasks: mockTasks
      };

      const response = await testAgent.execute(input, mockContext);

      expect(response.success).toBe(true);
      const result = response.data as TestGenerationResult;
      
      expect(result.coverage.uncoveredCriterias).toBeDefined();
      expect(Array.isArray(result.coverage.uncoveredCriterias)).toBe(true);
    });
  });

  describe('Confidence Calculation', () => {
    it('should have higher confidence for well-structured tests', async () => {
      mockOpenAI.generateStructuredOutput.mockResolvedValue({
        testSuites: [
          {
            feature: 'User Authentication',
            description: 'Comprehensive authentication testing',
            scenarios: [
              {
                scenario: 'Successful login with valid username and password credentials',
                given: ['I am on the login page', 'I have valid user credentials'],
                when: ['I enter my username and password', 'I click the login button'],
                then: ['I should be redirected to dashboard', 'I should see welcome message'],
                tags: ['positive', 'functional'],
                type: 'functional'
              },
              {
                scenario: 'Failed login with invalid credentials shows error',
                given: ['I am on the login page'],
                when: ['I enter invalid credentials', 'I submit the form'],
                then: ['I should see error message', 'I should remain on login page'],
                tags: ['negative', 'functional'],
                type: 'functional'
              }
            ]
          }
        ]
      });

      const input: TestAgentInput = {
        userStory: mockUserStory,
        tasks: mockTasks
      };

      const response = await testAgent.execute(input, mockContext);

      expect(response.success).toBe(true);
      const result = response.data as TestGenerationResult;
      
      expect(result.confidence).toBeGreaterThan(0.7);
    });

    it('should have lower confidence for poorly structured tests', async () => {
      mockOpenAI.generateStructuredOutput.mockResolvedValue({
        testSuites: [
          {
            feature: 'Test',
            description: 'Test',
            scenarios: [
              {
                scenario: 'Test',
                given: [],
                when: ['Do something'],
                then: [],
                type: 'functional'
              }
            ]
          }
        ]
      });

      const input: TestAgentInput = {
        userStory: mockUserStory,
        tasks: mockTasks
      };

      const response = await testAgent.execute(input, mockContext);

      expect(response.success).toBe(true);
      const result = response.data as TestGenerationResult;
      
      // Should have lower confidence than well-structured tests (which are > 0.7)
      expect(result.confidence).toBeLessThan(0.75);
    });
  });
});