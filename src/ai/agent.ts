import { AgentInput, AgentResponse, WorkflowContext, UserRules } from './types';
import { errorHandler, ErrorHandler, ErrorType, RecoveryStrategy } from './error-handling';

/**
 * Core Agent interface that all specialized agents must implement
 */
export interface Agent {
  /** Unique identifier for the agent */
  id: string;
  
  /** Human-readable name for the agent */
  name: string;
  
  /** List of capabilities this agent provides */
  capabilities: string[];
  
  /**
   * Execute the agent's primary function
   * @param input - Input data for the agent
   * @param context - Shared workflow context
   * @returns Promise resolving to agent response
   */
  execute(input: AgentInput, context: WorkflowContext): Promise<AgentResponse>;
  
  /**
   * Validate input before processing
   * @param input - Input data to validate
   * @returns true if input is valid, false otherwise
   */
  validateInput(input: AgentInput): boolean;
  
  /**
   * Apply user-defined rules to modify input or behavior
   * @param rules - User-defined rules to apply
   * @param input - Input data to modify
   * @returns Modified input with rules applied
   */
  applyRules(rules: UserRules, input: AgentInput): AgentInput;
}

/**
 * Abstract base class providing common functionality for all agents
 */
export abstract class BaseAgent implements Agent {
  public readonly id: string;
  public readonly name: string;
  public readonly capabilities: string[];
  protected errorHandler: ErrorHandler;
  
  constructor(id: string, name: string, capabilities: string[]) {
    this.id = id;
    this.name = name;
    this.capabilities = capabilities;
    this.errorHandler = errorHandler;
  }
  
  /**
   * Abstract method that must be implemented by concrete agents
   */
  abstract execute(input: AgentInput, context: WorkflowContext): Promise<AgentResponse>;
  
  /**
   * Default input validation - can be overridden by concrete agents
   */
  validateInput(input: AgentInput): boolean {
    // Basic validation - ensure input exists
    if (!input) {
      return false;
    }
    
    // Validate required fields based on agent type
    return this.validateSpecificInput(input);
  }
  
  /**
   * Abstract method for agent-specific input validation
   */
  protected abstract validateSpecificInput(input: AgentInput): boolean;
  
  /**
   * Default rule application - can be overridden by concrete agents
   */
  applyRules(rules: UserRules, input: AgentInput): AgentInput {
    // Create a copy of the input to avoid mutation
    const modifiedInput = { ...input };
    
    // Apply global preferences
    if (rules.globalPreferences.preferredModel && !modifiedInput.model) {
      modifiedInput.model = rules.globalPreferences.preferredModel;
    }
    
    // Apply agent-specific rules
    return this.applySpecificRules(rules, modifiedInput);
  }
  
  /**
   * Abstract method for agent-specific rule application
   */
  protected abstract applySpecificRules(rules: UserRules, input: AgentInput): AgentInput;
  
  /**
   * Helper method to create a successful response
   */
  protected createSuccessResponse<T>(data: T, executionTime: number, reasoning?: string): AgentResponse<T> {
    return {
      data,
      agentId: this.id,
      executionTime,
      reasoning,
      success: true
    };
  }
  
  /**
   * Helper method to create an error response
   */
  protected createErrorResponse(error: string, executionTime: number): AgentResponse {
    return {
      error,
      agentId: this.id,
      executionTime,
      success: false
    };
  }

  /**
   * Enhanced error response creation with comprehensive error handling
   */
  protected createEnhancedErrorResponse(
    error: unknown,
    executionTime: number,
    context?: {
      workflowId?: string;
      operation?: string;
      additionalContext?: Record<string, any>;
    }
  ): AgentResponse {
    const errorInfo = this.errorHandler.classifyError(error, {
      agentId: this.id,
      workflowId: context?.workflowId,
      operation: context?.operation,
      additionalContext: context?.additionalContext
    });

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: this.id,
      executionTime,
      metadata: {
        errorType: errorInfo.type,
        severity: errorInfo.severity,
        retryable: errorInfo.retryable,
        suggestedActions: errorInfo.suggestedActions,
        technicalDetails: errorInfo.technicalDetails,
        recoveryStrategies: errorInfo.recoveryStrategies
      }
    };
  }

  /**
   * Execute operation with comprehensive error handling and recovery
   */
  protected async executeWithErrorHandling<T>(
    operation: () => Promise<T>,
    context: WorkflowContext,
    operationName: string,
    fallbackStrategies?: RecoveryStrategy[]
  ): Promise<AgentResponse<T>> {
    const startTime = Date.now();

    try {
      const result = await this.errorHandler.executeWithRetry(
        operation,
        {
          agentId: this.id,
          workflowId: context.workflowId,
          operationName,
          fallbackStrategies
        }
      );

      const executionTime = Date.now() - startTime;
      
      // Cache successful response for potential recovery use
      this.errorHandler.cacheResponse(this.id, operationName, result);
      
      return this.createSuccessResponse(result, executionTime);
    } catch (error) {
      const executionTime = Date.now() - startTime;
      return this.createEnhancedErrorResponse(error, executionTime, {
        workflowId: context.workflowId,
        operation: operationName
      });
    }
  }

  /**
   * Validate input with enhanced error reporting
   */
  protected validateInputWithErrorHandling(input: AgentInput, context?: WorkflowContext): AgentResponse | null {
    try {
      if (!this.validateInput(input)) {
        const errorInfo = this.errorHandler.classifyError(
          new Error('Invalid input provided to agent'),
          {
            agentId: this.id,
            workflowId: context?.workflowId,
            operation: 'input-validation',
            additionalContext: { inputKeys: Object.keys(input || {}) }
          }
        );

        return {
          success: false,
          error: errorInfo.userMessage,
          agentId: this.id,
          executionTime: 0,
          metadata: {
            errorType: errorInfo.type,
            severity: errorInfo.severity,
            suggestedActions: errorInfo.suggestedActions
          }
        };
      }

      if (context && !this.validateContext(context)) {
        const errorInfo = this.errorHandler.classifyError(
          new Error('Invalid workflow context provided to agent'),
          {
            agentId: this.id,
            workflowId: context?.workflowId,
            operation: 'context-validation'
          }
        );

        return {
          success: false,
          error: errorInfo.userMessage,
          agentId: this.id,
          executionTime: 0,
          metadata: {
            errorType: errorInfo.type,
            severity: errorInfo.severity,
            suggestedActions: errorInfo.suggestedActions
          }
        };
      }

      return null; // No validation errors
    } catch (error) {
      return this.createEnhancedErrorResponse(error, 0, {
        workflowId: context?.workflowId,
        operation: 'validation'
      });
    }
  }

  /**
   * Get error statistics for this agent
   */
  getErrorStatistics(timeWindow?: number) {
    return this.errorHandler.getErrorStatistics(timeWindow);
  }

  /**
   * Get error history for this agent
   */
  getErrorHistory(workflowId?: string) {
    return this.errorHandler.getErrorHistory(workflowId)
      .filter(error => error.agentId === this.id);
  }
  
  /**
   * Helper method to measure execution time
   */
  protected async measureExecutionTime<T>(operation: () => Promise<T>): Promise<{ result: T; executionTime: number }> {
    const startTime = Date.now();
    try {
      const result = await operation();
      const executionTime = Date.now() - startTime;
      return { result, executionTime };
    } catch (error) {
      const executionTime = Date.now() - startTime;
      throw { error, executionTime };
    }
  }
  
  /**
   * Helper method to validate context
   */
  protected validateContext(context: WorkflowContext): boolean {
    return !!(
      context &&
      context.workflowId &&
      context.requirements &&
      context.userRules
    );
  }
}