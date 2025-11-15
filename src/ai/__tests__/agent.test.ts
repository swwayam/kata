import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BaseAgent, Agent } from '../agent';
import { AgentInput, AgentResponse, WorkflowContext, UserRules } from '../types';

// Mock concrete agent implementation for testing
class TestAgent extends BaseAgent {
  constructor() {
    super('test-agent', 'Test Agent', ['testing', 'validation']);
  }

  async execute(input: AgentInput, context: WorkflowContext): Promise<AgentResponse> {
    const { result, executionTime } = await this.measureExecutionTime(async () => {
      // Simulate some processing
      await new Promise(resolve => setTimeout(resolve, 10));
      return { processed: true, input: input.requirements };
    });

    return this.createSuccessResponse(result, executionTime, 'Test processing completed');
  }

  protected validateSpecificInput(input: AgentInput): boolean {
    return !!(input.requirements && input.requirements.length > 0);
  }

  protected applySpecificRules(rules: UserRules, input: AgentInput): AgentInput {
    // Test-specific rule application
    const modified = { ...input };
    if (rules.globalPreferences.timeout) {
      modified.options = { ...modified.options, timeout: rules.globalPreferences.timeout };
    }
    return modified;
  }
}

// Mock agent that throws errors for testing error handling
class ErrorAgent extends BaseAgent {
  constructor() {
    super('error-agent', 'Error Agent', ['error-testing']);
  }

  async execute(input: AgentInput, context: WorkflowContext): Promise<AgentResponse> {
    try {
      const { executionTime } = await this.measureExecutionTime(async () => {
        // Add small delay to ensure measurable execution time
        await new Promise(resolve => setTimeout(resolve, 1));
        throw new Error('Test error');
      });
      return this.createErrorResponse('Test error', executionTime);
    } catch ({ error, executionTime }: any) {
      return this.createErrorResponse('Test error', executionTime);
    }
  }

  protected validateSpecificInput(input: AgentInput): boolean {
    return false; // Always invalid for testing
  }

  protected applySpecificRules(rules: UserRules, input: AgentInput): AgentInput {
    return input;
  }
}

describe('BaseAgent', () => {
  let testAgent: TestAgent;
  let errorAgent: ErrorAgent;
  let mockInput: AgentInput;
  let mockContext: WorkflowContext;
  let mockRules: UserRules;

  beforeEach(() => {
    testAgent = new TestAgent();
    errorAgent = new ErrorAgent();
    
    mockInput = {
      requirements: 'Test requirements',
      model: 'test-model',
      options: { temperature: 0.7 }
    };

    mockRules = {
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
        includeSubtasks: true,
        maxTasksPerStory: 10,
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
        preferredModel: 'gpt-4',
        maxRetries: 3,
        timeout: 30000
      }
    };

    mockContext = {
      requirements: 'Test project requirements',
      userRules: mockRules,
      workflowId: 'test-workflow-123',
      metadata: { version: '1.0' }
    };
  });

  describe('Constructor and Properties', () => {
    it('should initialize with correct properties', () => {
      expect(testAgent.id).toBe('test-agent');
      expect(testAgent.name).toBe('Test Agent');
      expect(testAgent.capabilities).toEqual(['testing', 'validation']);
    });
  });

  describe('validateInput', () => {
    it('should validate input correctly for valid input', () => {
      const result = testAgent.validateInput(mockInput);
      expect(result).toBe(true);
    });

    it('should reject null/undefined input', () => {
      expect(testAgent.validateInput(null as any)).toBe(false);
      expect(testAgent.validateInput(undefined as any)).toBe(false);
    });

    it('should reject input without requirements', () => {
      const invalidInput = { ...mockInput, requirements: '' };
      const result = testAgent.validateInput(invalidInput);
      expect(result).toBe(false);
    });

    it('should use agent-specific validation', () => {
      const result = errorAgent.validateInput(mockInput);
      expect(result).toBe(false); // ErrorAgent always returns false
    });
  });

  describe('applyRules', () => {
    it('should apply global preferences when model is not specified', () => {
      const inputWithoutModel = { ...mockInput, model: undefined };
      const result = testAgent.applyRules(mockRules, inputWithoutModel);
      
      expect(result.model).toBe('gpt-4');
    });

    it('should not override existing model', () => {
      const result = testAgent.applyRules(mockRules, mockInput);
      expect(result.model).toBe('test-model');
    });

    it('should apply agent-specific rules', () => {
      const result = testAgent.applyRules(mockRules, mockInput);
      expect(result.options?.timeout).toBe(30000);
    });

    it('should not mutate original input', () => {
      const originalInput = { ...mockInput };
      testAgent.applyRules(mockRules, mockInput);
      
      expect(mockInput).toEqual(originalInput);
    });
  });

  describe('execute', () => {
    it('should execute successfully and return proper response', async () => {
      const response = await testAgent.execute(mockInput, mockContext);
      
      expect(response.success).toBe(true);
      expect(response.agentId).toBe('test-agent');
      expect(response.data).toEqual({
        processed: true,
        input: 'Test requirements'
      });
      expect(response.reasoning).toBe('Test processing completed');
      expect(response.executionTime).toBeGreaterThan(0);
      expect(response.error).toBeUndefined();
    });

    it('should handle errors properly', async () => {
      const response = await errorAgent.execute(mockInput, mockContext);
      
      expect(response.success).toBe(false);
      expect(response.agentId).toBe('error-agent');
      expect(response.error).toBe('Test error');
      expect(response.executionTime).toBeGreaterThan(0);
      expect(response.data).toBeUndefined();
    });
  });

  describe('Helper Methods', () => {
    describe('createSuccessResponse', () => {
      it('should create proper success response', () => {
        const data = { test: 'data' };
        const executionTime = 100;
        const reasoning = 'Test reasoning';
        
        const response = testAgent['createSuccessResponse'](data, executionTime, reasoning);
        
        expect(response).toEqual({
          data,
          agentId: 'test-agent',
          executionTime,
          reasoning,
          success: true
        });
      });

      it('should create success response without reasoning', () => {
        const data = { test: 'data' };
        const executionTime = 100;
        
        const response = testAgent['createSuccessResponse'](data, executionTime);
        
        expect(response.reasoning).toBeUndefined();
        expect(response.success).toBe(true);
      });
    });

    describe('createErrorResponse', () => {
      it('should create proper error response', () => {
        const error = 'Test error message';
        const executionTime = 50;
        
        const response = testAgent['createErrorResponse'](error, executionTime);
        
        expect(response).toEqual({
          error,
          agentId: 'test-agent',
          executionTime,
          success: false
        });
      });
    });

    describe('measureExecutionTime', () => {
      it('should measure execution time for successful operations', async () => {
        const operation = vi.fn().mockImplementation(async () => {
          await new Promise(resolve => setTimeout(resolve, 1));
          return 'test result';
        });
        
        const { result, executionTime } = await testAgent['measureExecutionTime'](operation);
        
        expect(result).toBe('test result');
        expect(executionTime).toBeGreaterThan(0);
        expect(operation).toHaveBeenCalledOnce();
      });

      it('should measure execution time for failed operations', async () => {
        const operation = vi.fn().mockImplementation(async () => {
          await new Promise(resolve => setTimeout(resolve, 1));
          throw new Error('Test error');
        });
        
        try {
          await testAgent['measureExecutionTime'](operation);
        } catch (error: any) {
          expect(error.error).toBeInstanceOf(Error);
          expect(error.executionTime).toBeGreaterThan(0);
        }
      });
    });

    describe('validateContext', () => {
      it('should validate complete context', () => {
        const result = testAgent['validateContext'](mockContext);
        expect(result).toBe(true);
      });

      it('should reject context without workflowId', () => {
        const invalidContext = { ...mockContext, workflowId: '' };
        const result = testAgent['validateContext'](invalidContext);
        expect(result).toBe(false);
      });

      it('should reject context without requirements', () => {
        const invalidContext = { ...mockContext, requirements: '' };
        const result = testAgent['validateContext'](invalidContext);
        expect(result).toBe(false);
      });

      it('should reject context without userRules', () => {
        const invalidContext = { ...mockContext, userRules: null as any };
        const result = testAgent['validateContext'](invalidContext);
        expect(result).toBe(false);
      });

      it('should reject null context', () => {
        const result = testAgent['validateContext'](null as any);
        expect(result).toBe(false);
      });
    });
  });
});

describe('Agent Interface Compliance', () => {
  it('should implement all required Agent interface methods', () => {
    const agent: Agent = new TestAgent();
    
    expect(typeof agent.execute).toBe('function');
    expect(typeof agent.validateInput).toBe('function');
    expect(typeof agent.applyRules).toBe('function');
    expect(typeof agent.id).toBe('string');
    expect(typeof agent.name).toBe('string');
    expect(Array.isArray(agent.capabilities)).toBe(true);
  });
});