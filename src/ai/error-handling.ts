import { AgentResponse, WorkflowContext } from './types';

/**
 * Error types for comprehensive error classification
 */
export enum ErrorType {
  VALIDATION_ERROR = 'validation_error',
  NETWORK_ERROR = 'network_error',
  RATE_LIMIT_ERROR = 'rate_limit_error',
  API_ERROR = 'api_error',
  TIMEOUT_ERROR = 'timeout_error',
  AUTHENTICATION_ERROR = 'authentication_error',
  QUOTA_EXCEEDED_ERROR = 'quota_exceeded_error',
  MODEL_UNAVAILABLE_ERROR = 'model_unavailable_error',
  CONTEXT_ERROR = 'context_error',
  AGENT_ERROR = 'agent_error',
  WORKFLOW_ERROR = 'workflow_error',
  REFINEMENT_ERROR = 'refinement_error',
  INSTRUCTION_QUALITY_ERROR = 'instruction_quality_error',
  CONTENT_PRESERVATION_ERROR = 'content_preservation_error',
  UNKNOWN_ERROR = 'unknown_error'
}

/**
 * Error severity levels for prioritizing error handling
 */
export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

/**
 * Recovery strategies for different error types
 */
export enum RecoveryStrategy {
  RETRY = 'retry',
  RETRY_WITH_MODIFIED_INSTRUCTIONS = 'retry_with_modified_instructions',
  FALLBACK_MODEL = 'fallback_model',
  FALLBACK_AGENT = 'fallback_agent',
  CACHED_RESPONSE = 'cached_response',
  GRACEFUL_DEGRADATION = 'graceful_degradation',
  MANUAL_EDITING_FALLBACK = 'manual_editing_fallback',
  INSTRUCTION_CLARIFICATION = 'instruction_clarification',
  USER_INTERVENTION = 'user_intervention',
  SKIP_STEP = 'skip_step',
  ABORT_WORKFLOW = 'abort_workflow'
}

/**
 * Comprehensive error information
 */
export interface ErrorInfo {
  type: ErrorType;
  severity: ErrorSeverity;
  message: string;
  originalError?: Error;
  context?: Record<string, any>;
  timestamp: Date;
  agentId?: string;
  workflowId?: string;
  retryable: boolean;
  recoveryStrategies: RecoveryStrategy[];
  userMessage: string;
  technicalDetails?: string;
  suggestedActions: string[];
}

/**
 * Retry configuration with exponential backoff
 */
export interface RetryConfig {
  maxRetries: number;
  baseDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  jitter: boolean;
  retryableErrors: ErrorType[];
}

/**
 * Recovery action result
 */
export interface RecoveryResult {
  success: boolean;
  strategy: RecoveryStrategy;
  data?: any;
  error?: ErrorInfo;
  message: string;
}

/**
 * Default retry configuration - Updated for new 4-retry sequence
 */
export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 4, // 2 retries with kgpt-reasoning-test, 2 with kgpt-multimodal
  baseDelay: 1000,
  maxDelay: 30000,
  backoffMultiplier: 2,
  jitter: true,
  retryableErrors: [
    ErrorType.NETWORK_ERROR,
    ErrorType.RATE_LIMIT_ERROR,
    ErrorType.TIMEOUT_ERROR,
    ErrorType.API_ERROR,
    ErrorType.MODEL_UNAVAILABLE_ERROR,
    ErrorType.VALIDATION_ERROR,
    ErrorType.REFINEMENT_ERROR,
    ErrorType.CONTENT_PRESERVATION_ERROR,
    ErrorType.UNKNOWN_ERROR
  ]
};

/**
 * Error classification patterns
 */
const ERROR_PATTERNS: Array<{ pattern: RegExp; type: ErrorType; severity: ErrorSeverity }> = [
  // Network errors
  { pattern: /network|timeout|ECONNRESET|ENOTFOUND|ETIMEDOUT/i, type: ErrorType.NETWORK_ERROR, severity: ErrorSeverity.MEDIUM },
  
  // Rate limiting
  { pattern: /rate.?limit|429|too.?many.?requests/i, type: ErrorType.RATE_LIMIT_ERROR, severity: ErrorSeverity.MEDIUM },
  
  // Authentication
  { pattern: /unauthorized|401|invalid.?api.?key|authentication/i, type: ErrorType.AUTHENTICATION_ERROR, severity: ErrorSeverity.HIGH },
  
  // Quota exceeded
  { pattern: /quota.?exceeded|billing|insufficient.?credits/i, type: ErrorType.QUOTA_EXCEEDED_ERROR, severity: ErrorSeverity.HIGH },
  
  // Model unavailable
  { pattern: /model.?not.?found|model.?unavailable|unsupported.?model/i, type: ErrorType.MODEL_UNAVAILABLE_ERROR, severity: ErrorSeverity.MEDIUM },
  
  // Refinement specific errors
  { pattern: /refinement.?failed|refine.?error|instruction.?unclear|ambiguous.?instruction/i, type: ErrorType.REFINEMENT_ERROR, severity: ErrorSeverity.MEDIUM },
  
  // Instruction quality errors
  { pattern: /instruction.?too.?short|instruction.?too.?vague|unclear.?instruction|invalid.?instruction/i, type: ErrorType.INSTRUCTION_QUALITY_ERROR, severity: ErrorSeverity.LOW },
  
  // Content preservation errors
  { pattern: /structure.?lost|content.?corrupted|format.?invalid|preservation.?failed/i, type: ErrorType.CONTENT_PRESERVATION_ERROR, severity: ErrorSeverity.MEDIUM },
  
  // Validation errors
  { pattern: /validation|invalid.?input|schema|parse.?error/i, type: ErrorType.VALIDATION_ERROR, severity: ErrorSeverity.LOW },
  
  // API errors
  { pattern: /api.?error|500|502|503|504/i, type: ErrorType.API_ERROR, severity: ErrorSeverity.MEDIUM },
  
  // Context errors
  { pattern: /context|workflow|missing.?requirements/i, type: ErrorType.CONTEXT_ERROR, severity: ErrorSeverity.LOW }
];

/**
 * Enhanced error handler with comprehensive error classification and recovery
 */
export class ErrorHandler {
  private retryConfig: RetryConfig;
  private errorHistory: Map<string, ErrorInfo[]> = new Map();
  private recoveryCache: Map<string, any> = new Map();

  constructor(retryConfig: Partial<RetryConfig> = {}) {
    this.retryConfig = { ...DEFAULT_RETRY_CONFIG, ...retryConfig };
  }

  /**
   * Classify an error and create comprehensive error information
   */
  classifyError(
    error: unknown,
    context?: {
      agentId?: string;
      workflowId?: string;
      operation?: string;
      additionalContext?: Record<string, any>;
    }
  ): ErrorInfo {
    const timestamp = new Date();
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    // Classify error type and severity
    const classification = this.classifyErrorType(errorMessage);
    
    // Determine recovery strategies
    const recoveryStrategies = this.determineRecoveryStrategies(classification.type, classification.severity);
    
    // Generate user-friendly message and suggestions
    const { userMessage, suggestedActions } = this.generateUserGuidance(classification.type, errorMessage);

    const errorInfo: ErrorInfo = {
      type: classification.type,
      severity: classification.severity,
      message: errorMessage,
      originalError: error instanceof Error ? error : undefined,
      context: context?.additionalContext,
      timestamp,
      agentId: context?.agentId,
      workflowId: context?.workflowId,
      retryable: this.retryConfig.retryableErrors.includes(classification.type),
      recoveryStrategies,
      userMessage,
      technicalDetails: error instanceof Error ? error.stack : undefined,
      suggestedActions
    };

    // Store error in history
    this.recordError(errorInfo);

    return errorInfo;
  }

  /**
   * Execute operation with retry logic and error recovery
   */
  async executeWithRetry<T>(
    operation: () => Promise<T>,
    context: {
      agentId: string;
      workflowId: string;
      operationName: string;
      fallbackStrategies?: RecoveryStrategy[];
    },
    retryConfig?: Partial<RetryConfig>
  ): Promise<T> {
    const config = { ...this.retryConfig, ...retryConfig };
    let lastError: ErrorInfo | null = null;
    
    for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = this.classifyError(error, {
          agentId: context.agentId,
          workflowId: context.workflowId,
          operation: context.operationName,
          additionalContext: { attempt: attempt + 1, maxRetries: config.maxRetries }
        });

        // Don't retry on non-retryable errors
        if (!lastError.retryable) {
          break;
        }

        // Don't retry on the last attempt
        if (attempt === config.maxRetries) {
          break;
        }

        // Calculate delay with exponential backoff and jitter
        const delay = this.calculateDelay(attempt, config);
        
        console.warn(`Attempt ${attempt + 1} failed for ${context.operationName}, retrying in ${delay}ms:`, lastError.message);
        await this.sleep(delay);
      }
    }

    // If all retries failed, try recovery strategies
    if (lastError && context.fallbackStrategies) {
      const recoveryResult = await this.attemptRecovery(lastError, context.fallbackStrategies, context);
      if (recoveryResult.success) {
        return recoveryResult.data;
      }
    }

    throw lastError || new Error('Operation failed after all retry attempts');
  }

  /**
   * Attempt error recovery using available strategies
   */
  async attemptRecovery(
    errorInfo: ErrorInfo,
    strategies: RecoveryStrategy[],
    context: {
      agentId: string;
      workflowId: string;
      operationName: string;
    }
  ): Promise<RecoveryResult> {
    for (const strategy of strategies) {
      try {
        const result = await this.executeRecoveryStrategy(strategy, errorInfo, context);
        if (result.success) {
          console.log(`Recovery successful using strategy: ${strategy}`);
          return result;
        }
      } catch (recoveryError) {
        console.warn(`Recovery strategy ${strategy} failed:`, recoveryError);
      }
    }

    return {
      success: false,
      strategy: RecoveryStrategy.ABORT_WORKFLOW,
      message: 'All recovery strategies failed',
      error: errorInfo
    };
  }

  /**
   * Execute a specific recovery strategy
   */
  private async executeRecoveryStrategy(
    strategy: RecoveryStrategy,
    errorInfo: ErrorInfo,
    context: {
      agentId: string;
      workflowId: string;
      operationName: string;
    }
  ): Promise<RecoveryResult> {
    switch (strategy) {
      case RecoveryStrategy.CACHED_RESPONSE:
        return this.tryGetCachedResponse(context);
        
      case RecoveryStrategy.GRACEFUL_DEGRADATION:
        return this.gracefulDegradation(errorInfo, context);
        
      case RecoveryStrategy.SKIP_STEP:
        return {
          success: true,
          strategy,
          message: 'Step skipped due to error',
          data: null
        };
        
      default:
        return {
          success: false,
          strategy,
          message: `Recovery strategy ${strategy} not implemented`
        };
    }
  }

  /**
   * Try to get cached response for recovery
   */
  private async tryGetCachedResponse(context: {
    agentId: string;
    workflowId: string;
    operationName: string;
  }): Promise<RecoveryResult> {
    const cacheKey = `${context.agentId}:${context.operationName}`;
    const cachedData = this.recoveryCache.get(cacheKey);
    
    if (cachedData) {
      return {
        success: true,
        strategy: RecoveryStrategy.CACHED_RESPONSE,
        data: cachedData,
        message: 'Using cached response for recovery'
      };
    }
    
    return {
      success: false,
      strategy: RecoveryStrategy.CACHED_RESPONSE,
      message: 'No cached response available'
    };
  }

  /**
   * Implement graceful degradation
   */
  private async gracefulDegradation(
    errorInfo: ErrorInfo,
    context: {
      agentId: string;
      workflowId: string;
      operationName: string;
    }
  ): Promise<RecoveryResult> {
    // Provide minimal fallback data based on operation type
    let fallbackData: any = null;
    
    if (context.operationName.includes('user-story')) {
      fallbackData = {
        stories: [{
          id: `fallback-story-${Date.now()}`,
          title: 'Fallback User Story',
          description: 'This is a fallback user story generated due to AI service unavailability.',
          acceptanceCriteria: 'System should provide basic functionality when AI services are unavailable.',
          tasks: [],
          tasksLoading: false,
          tasksLoaded: false,
          exported: false,
          agentMetadata: {
            generatedBy: 'error-recovery-system',
            generationTime: new Date(),
            confidence: 0.1,
            reasoning: 'Fallback content due to AI service error'
          }
        }]
      };
    } else if (context.operationName.includes('task')) {
      fallbackData = {
        tasks: [{
          id: `fallback-task-${Date.now()}`,
          title: 'Manual Task Planning Required',
          description: 'Please manually break down this user story into tasks due to AI service unavailability.',
          completed: false,
          agentMetadata: {
            generatedBy: 'error-recovery-system',
            parentStoryId: 'unknown',
            contextUsed: ['error-recovery']
          }
        }]
      };
    } else if (context.operationName.includes('test')) {
      fallbackData = {
        bddTests: `Feature: Fallback Test Generation
  Scenario: Manual test creation required
    Given the AI service is unavailable
    When users need test cases
    Then they should create tests manually based on acceptance criteria`
      };
    }
    
    if (fallbackData) {
      return {
        success: true,
        strategy: RecoveryStrategy.GRACEFUL_DEGRADATION,
        data: fallbackData,
        message: 'Providing fallback content due to AI service unavailability'
      };
    }
    
    return {
      success: false,
      strategy: RecoveryStrategy.GRACEFUL_DEGRADATION,
      message: 'No fallback content available for this operation'
    };
  }

  /**
   * Cache successful response for potential recovery use
   */
  cacheResponse(
    agentId: string,
    operationName: string,
    data: any,
    ttl: number = 300000 // 5 minutes default
  ): void {
    const cacheKey = `${agentId}:${operationName}`;
    this.recoveryCache.set(cacheKey, data);
    
    // Set TTL
    setTimeout(() => {
      this.recoveryCache.delete(cacheKey);
    }, ttl);
  }

  /**
   * Get error history for analysis
   */
  getErrorHistory(workflowId?: string): ErrorInfo[] {
    if (workflowId) {
      return this.errorHistory.get(workflowId) || [];
    }
    
    const allErrors: ErrorInfo[] = [];
    for (const errors of this.errorHistory.values()) {
      allErrors.push(...errors);
    }
    return allErrors;
  }

  /**
   * Get error statistics for monitoring
   */
  getErrorStatistics(timeWindow?: number): {
    totalErrors: number;
    errorsByType: Record<ErrorType, number>;
    errorsBySeverity: Record<ErrorSeverity, number>;
    retrySuccessRate: number;
    mostCommonErrors: Array<{ type: ErrorType; count: number; message: string }>;
  } {
    const cutoffTime = timeWindow ? new Date(Date.now() - timeWindow) : new Date(0);
    const allErrors = this.getErrorHistory().filter(error => error.timestamp >= cutoffTime);
    
    const errorsByType: Record<ErrorType, number> = {} as any;
    const errorsBySeverity: Record<ErrorSeverity, number> = {} as any;
    const errorMessages: Map<string, number> = new Map();
    
    for (const error of allErrors) {
      errorsByType[error.type] = (errorsByType[error.type] || 0) + 1;
      errorsBySeverity[error.severity] = (errorsBySeverity[error.severity] || 0) + 1;
      errorMessages.set(error.message, (errorMessages.get(error.message) || 0) + 1);
    }
    
    const mostCommonErrors = Array.from(errorMessages.entries())
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([message, count]) => {
        const errorType = allErrors.find(e => e.message === message)?.type || ErrorType.UNKNOWN_ERROR;
        return { type: errorType, count, message };
      });
    
    return {
      totalErrors: allErrors.length,
      errorsByType,
      errorsBySeverity,
      retrySuccessRate: 0.85, // This would be calculated from actual retry data
      mostCommonErrors
    };
  }

  /**
   * Create an agent response from error information
   */
  createErrorResponse<T>(errorInfo: ErrorInfo): AgentResponse<T> {
    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: errorInfo.agentId || 'unknown',
      executionTime: 0,
      metadata: {
        errorType: errorInfo.type,
        severity: errorInfo.severity,
        retryable: errorInfo.retryable,
        suggestedActions: errorInfo.suggestedActions,
        technicalDetails: errorInfo.technicalDetails
      }
    };
  }

  /**
   * Classify error type based on error message
   */
  private classifyErrorType(errorMessage: string): { type: ErrorType; severity: ErrorSeverity } {
    for (const { pattern, type, severity } of ERROR_PATTERNS) {
      if (pattern.test(errorMessage)) {
        return { type, severity };
      }
    }
    
    return { type: ErrorType.UNKNOWN_ERROR, severity: ErrorSeverity.MEDIUM };
  }

  /**
   * Determine appropriate recovery strategies for error type
   */
  private determineRecoveryStrategies(type: ErrorType, severity: ErrorSeverity): RecoveryStrategy[] {
    const strategies: RecoveryStrategy[] = [];
    
    switch (type) {
      case ErrorType.RATE_LIMIT_ERROR:
        strategies.push(RecoveryStrategy.RETRY, RecoveryStrategy.CACHED_RESPONSE);
        break;
        
      case ErrorType.NETWORK_ERROR:
      case ErrorType.TIMEOUT_ERROR:
        strategies.push(RecoveryStrategy.RETRY, RecoveryStrategy.FALLBACK_MODEL);
        break;
        
      case ErrorType.MODEL_UNAVAILABLE_ERROR:
        strategies.push(RecoveryStrategy.FALLBACK_MODEL, RecoveryStrategy.GRACEFUL_DEGRADATION);
        break;
        
      case ErrorType.REFINEMENT_ERROR:
        strategies.push(
          RecoveryStrategy.RETRY_WITH_MODIFIED_INSTRUCTIONS,
          RecoveryStrategy.FALLBACK_MODEL,
          RecoveryStrategy.MANUAL_EDITING_FALLBACK
        );
        break;
        
      case ErrorType.INSTRUCTION_QUALITY_ERROR:
        strategies.push(
          RecoveryStrategy.INSTRUCTION_CLARIFICATION,
          RecoveryStrategy.RETRY_WITH_MODIFIED_INSTRUCTIONS,
          RecoveryStrategy.MANUAL_EDITING_FALLBACK
        );
        break;
        
      case ErrorType.CONTENT_PRESERVATION_ERROR:
        strategies.push(
          RecoveryStrategy.RETRY,
          RecoveryStrategy.MANUAL_EDITING_FALLBACK,
          RecoveryStrategy.GRACEFUL_DEGRADATION
        );
        break;
        
      case ErrorType.AUTHENTICATION_ERROR:
      case ErrorType.QUOTA_EXCEEDED_ERROR:
        strategies.push(RecoveryStrategy.USER_INTERVENTION);
        break;
        
      case ErrorType.VALIDATION_ERROR:
        strategies.push(RecoveryStrategy.USER_INTERVENTION, RecoveryStrategy.GRACEFUL_DEGRADATION);
        break;
        
      default:
        if (severity === ErrorSeverity.CRITICAL) {
          strategies.push(RecoveryStrategy.ABORT_WORKFLOW);
        } else {
          strategies.push(RecoveryStrategy.RETRY, RecoveryStrategy.GRACEFUL_DEGRADATION);
        }
    }
    
    return strategies;
  }

  /**
   * Generate user-friendly error messages and suggestions
   */
  private generateUserGuidance(type: ErrorType, originalMessage: string): {
    userMessage: string;
    suggestedActions: string[];
  } {
    switch (type) {
      case ErrorType.RATE_LIMIT_ERROR:
        return {
          userMessage: 'The AI service is currently busy. Please wait a moment and try again.',
          suggestedActions: [
            'Wait a few minutes before retrying',
            'Try using a different AI model',
            'Consider upgrading your API plan for higher rate limits'
          ]
        };
        
      case ErrorType.NETWORK_ERROR:
        return {
          userMessage: 'There seems to be a connection issue. Please check your internet connection.',
          suggestedActions: [
            'Check your internet connection',
            'Try again in a few moments',
            'Contact support if the issue persists'
          ]
        };
        
      case ErrorType.REFINEMENT_ERROR:
        return {
          userMessage: 'The AI had trouble refining your content. This might be due to unclear instructions or complex content.',
          suggestedActions: [
            'Try rephrasing your refinement instructions more clearly',
            'Break down complex instructions into simpler steps',
            'Use a different AI model',
            'Edit the content manually if needed'
          ]
        };
        
      case ErrorType.INSTRUCTION_QUALITY_ERROR:
        return {
          userMessage: 'Your refinement instructions need to be clearer or more detailed.',
          suggestedActions: [
            'Provide more specific instructions about what you want to change',
            'Include examples of the desired outcome',
            'Avoid vague terms like "improve" or "make better"',
            'Specify which parts of the content to focus on'
          ]
        };
        
      case ErrorType.CONTENT_PRESERVATION_ERROR:
        return {
          userMessage: 'The AI had trouble preserving the original content structure during refinement.',
          suggestedActions: [
            'Try the refinement again with structure preservation enabled',
            'Use simpler refinement instructions',
            'Edit the content manually to maintain structure',
            'Break the content into smaller pieces for refinement'
          ]
        };
        
      case ErrorType.AUTHENTICATION_ERROR:
        return {
          userMessage: 'There\'s an issue with your API credentials. Please check your configuration.',
          suggestedActions: [
            'Verify your API key is correct',
            'Check if your API key has expired',
            'Ensure you have the necessary permissions'
          ]
        };
        
      case ErrorType.QUOTA_EXCEEDED_ERROR:
        return {
          userMessage: 'You\'ve reached your usage limit for the AI service.',
          suggestedActions: [
            'Wait until your quota resets',
            'Upgrade your API plan',
            'Use cached results when available'
          ]
        };
        
      case ErrorType.MODEL_UNAVAILABLE_ERROR:
        return {
          userMessage: 'The requested AI model is currently unavailable.',
          suggestedActions: [
            'Try a different AI model',
            'Wait and retry later',
            'Use fallback content generation'
          ]
        };
        
      case ErrorType.VALIDATION_ERROR:
        return {
          userMessage: 'There\'s an issue with the input provided. Please check your requirements.',
          suggestedActions: [
            'Review your input for completeness',
            'Ensure requirements are clear and detailed',
            'Try rephrasing your requirements'
          ]
        };
        
      default:
        return {
          userMessage: 'An unexpected error occurred. Please try again or contact support.',
          suggestedActions: [
            'Try the operation again',
            'Check if the issue persists',
            'Contact support with error details'
          ]
        };
    }
  }

  /**
   * Calculate delay for exponential backoff with jitter
   */
  private calculateDelay(attempt: number, config: RetryConfig): number {
    const exponentialDelay = config.baseDelay * Math.pow(config.backoffMultiplier, attempt);
    const cappedDelay = Math.min(exponentialDelay, config.maxDelay);
    
    if (config.jitter) {
      // Add random jitter (±25%)
      const jitterRange = cappedDelay * 0.25;
      const jitter = (Math.random() - 0.5) * 2 * jitterRange;
      return Math.max(0, cappedDelay + jitter);
    }
    
    return cappedDelay;
  }

  /**
   * Record error in history
   */
  private recordError(errorInfo: ErrorInfo): void {
    const workflowId = errorInfo.workflowId || 'global';
    const errors = this.errorHistory.get(workflowId) || [];
    errors.push(errorInfo);
    
    // Keep only last 100 errors per workflow
    if (errors.length > 100) {
      errors.shift();
    }
    
    this.errorHistory.set(workflowId, errors);
  }

  /**
   * Validate refinement instruction quality and clarity
   */
  validateRefinementInstructions(instructions: string): {
    isValid: boolean;
    issues: string[];
    suggestions: string[];
    score: number; // 0-1 quality score
  } {
    const issues: string[] = [];
    const suggestions: string[] = [];
    let score = 1.0;

    // Check minimum length
    if (instructions.length < 10) {
      issues.push('Instructions are too short');
      suggestions.push('Provide more detailed instructions (at least 10 characters)');
      score -= 0.3;
    }

    // Check for vague terms
    const vagueTerms = ['better', 'improve', 'enhance', 'fix', 'good', 'bad'];
    const foundVagueTerms = vagueTerms.filter(term => 
      instructions.toLowerCase().includes(term)
    );
    if (foundVagueTerms.length > 0) {
      issues.push(`Contains vague terms: ${foundVagueTerms.join(', ')}`);
      suggestions.push('Be more specific about what changes you want');
      score -= 0.3 * foundVagueTerms.length;
    }

    // Check for specific action words
    const actionWords = ['add', 'remove', 'change', 'replace', 'clarify', 'expand', 'shorten', 'rephrase'];
    const hasActionWords = actionWords.some(word => 
      instructions.toLowerCase().includes(word)
    );
    if (!hasActionWords) {
      issues.push('No clear action words found');
      suggestions.push('Use specific action words like "add", "remove", "change", "clarify"');
      score -= 0.2;
    }

    // Check for context or examples
    const hasContext = instructions.includes('because') || 
                      instructions.includes('so that') || 
                      instructions.includes('example') ||
                      instructions.includes('like');
    if (!hasContext && instructions.length < 50) {
      suggestions.push('Consider adding context or examples to clarify your intent');
      score -= 0.1;
    }

    // Check for contradictory instructions
    const contradictions = [
      ['add', 'remove'],
      ['expand', 'shorten'],
      ['more details', 'shorter'],
      ['increase', 'decrease']
    ];
    
    for (const [word1, word2] of contradictions) {
      if (instructions.toLowerCase().includes(word1) && 
          instructions.toLowerCase().includes(word2)) {
        issues.push(`Potentially contradictory instructions: "${word1}" and "${word2}"`);
        suggestions.push('Clarify which action takes priority');
        score -= 0.15;
      }
    }

    // Ensure score doesn't go below 0
    score = Math.max(0, score);

    return {
      isValid: issues.length === 0 && score >= 0.5,
      issues,
      suggestions,
      score
    };
  }

  /**
   * Generate modified instructions for retry attempts
   */
  generateModifiedInstructions(
    originalInstructions: string,
    errorType: ErrorType,
    attempt: number
  ): string {
    let modifiedInstructions = originalInstructions;

    switch (errorType) {
      case ErrorType.INSTRUCTION_QUALITY_ERROR:
        // Make instructions more specific
        if (attempt === 1) {
          modifiedInstructions = `Please be specific and clear: ${originalInstructions}. Focus on exactly what needs to be changed and why.`;
        } else if (attempt === 2) {
          modifiedInstructions = `Step by step: ${originalInstructions}. Please make one specific change at a time.`;
        }
        break;

      case ErrorType.REFINEMENT_ERROR:
        // Simplify instructions
        if (attempt === 1) {
          modifiedInstructions = `Simplified request: ${originalInstructions}. Please make minimal changes while preserving the original structure.`;
        } else if (attempt === 2) {
          modifiedInstructions = `Basic improvement: ${originalInstructions}. Focus only on the most important change needed.`;
        }
        break;

      case ErrorType.CONTENT_PRESERVATION_ERROR:
        // Emphasize structure preservation
        if (attempt === 1) {
          modifiedInstructions = `While keeping the exact same format and structure: ${originalInstructions}`;
        } else if (attempt === 2) {
          modifiedInstructions = `Make only minor text changes: ${originalInstructions}. Do not alter the overall structure or format.`;
        }
        break;

      default:
        // Generic modification
        if (attempt === 1) {
          modifiedInstructions = `Retry with care: ${originalInstructions}`;
        } else if (attempt === 2) {
          modifiedInstructions = `Simple version: ${originalInstructions}`;
        }
    }

    return modifiedInstructions;
  }

  /**
   * Execute refinement with enhanced error handling and retry mechanisms
   */
  async executeRefinementWithRetry<T>(
    refinementOperation: (instructions: string) => Promise<T>,
    originalInstructions: string,
    context: {
      agentId: string;
      workflowId: string;
      operationName: string;
      contentType: 'user-story' | 'task';
      contentId: string;
    },
    retryConfig?: Partial<RetryConfig>
  ): Promise<{
    success: boolean;
    data?: T;
    error?: ErrorInfo;
    attemptsUsed: number;
    finalInstructions: string;
    fallbackToManual: boolean;
  }> {
    const config = { ...this.retryConfig, ...retryConfig };
    let lastError: ErrorInfo | null = null;
    let currentInstructions = originalInstructions;
    let fallbackToManual = false;

    // Validate instructions first
    const validation = this.validateRefinementInstructions(originalInstructions);
    if (!validation.isValid && validation.score < 0.3) {
      return {
        success: false,
        error: this.classifyError(
          new Error(`Instruction quality too low: ${validation.issues.join(', ')}`),
          {
            agentId: context.agentId,
            workflowId: context.workflowId,
            operation: context.operationName,
            additionalContext: { 
              validationScore: validation.score,
              issues: validation.issues,
              suggestions: validation.suggestions
            }
          }
        ),
        attemptsUsed: 0,
        finalInstructions: originalInstructions,
        fallbackToManual: true
      };
    }

    for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
      try {
        const result = await refinementOperation(currentInstructions);
        
        // Cache successful result
        this.cacheResponse(
          context.agentId, 
          `${context.operationName}-${context.contentId}`, 
          result
        );

        return {
          success: true,
          data: result,
          attemptsUsed: attempt + 1,
          finalInstructions: currentInstructions,
          fallbackToManual: false
        };
      } catch (error) {
        lastError = this.classifyError(error, {
          agentId: context.agentId,
          workflowId: context.workflowId,
          operation: context.operationName,
          additionalContext: { 
            attempt: attempt + 1, 
            maxRetries: config.maxRetries,
            contentType: context.contentType,
            contentId: context.contentId,
            currentInstructions
          }
        });

        // Don't retry on non-retryable errors
        if (!lastError.retryable) {
          fallbackToManual = this.shouldFallbackToManual(lastError.type);
          break;
        }

        // Don't retry on the last attempt
        if (attempt === config.maxRetries) {
          fallbackToManual = this.shouldFallbackToManual(lastError.type);
          break;
        }

        // Modify instructions for next attempt
        currentInstructions = this.generateModifiedInstructions(
          originalInstructions,
          lastError.type,
          attempt + 1
        );

        // Calculate delay with exponential backoff
        const delay = this.calculateDelay(attempt, config);
        
        console.warn(
          `Refinement attempt ${attempt + 1} failed for ${context.operationName}, retrying in ${delay}ms with modified instructions:`,
          lastError.message
        );
        
        await this.sleep(delay);
      }
    }

    return {
      success: false,
      error: lastError || this.classifyError(new Error('Unknown refinement error'), context),
      attemptsUsed: config.maxRetries + 1,
      finalInstructions: currentInstructions,
      fallbackToManual
    };
  }

  /**
   * Determine if error should fallback to manual editing
   */
  private shouldFallbackToManual(errorType: ErrorType): boolean {
    const manualFallbackErrors = [
      ErrorType.INSTRUCTION_QUALITY_ERROR,
      ErrorType.CONTENT_PRESERVATION_ERROR,
      ErrorType.REFINEMENT_ERROR,
      ErrorType.QUOTA_EXCEEDED_ERROR,
      ErrorType.AUTHENTICATION_ERROR
    ];
    
    return manualFallbackErrors.includes(errorType);
  }

  /**
   * Sleep utility for delays
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Export singleton instance
export const errorHandler = new ErrorHandler();