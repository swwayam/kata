import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { 
  ErrorHandler, 
  ErrorType, 
  ErrorSeverity, 
  RecoveryStrategy,
  DEFAULT_RETRY_CONFIG 
} from '../error-handling';

describe('ErrorHandler', () => {
  let errorHandler: ErrorHandler;

  beforeEach(() => {
    errorHandler = new ErrorHandler();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Error Classification', () => {
    it('should classify network errors correctly', () => {
      const networkError = new Error('Network timeout occurred');
      const errorInfo = errorHandler.classifyError(networkError, {
        agentId: 'test-agent',
        workflowId: 'test-workflow'
      });

      expect(errorInfo.type).toBe(ErrorType.NETWORK_ERROR);
      expect(errorInfo.severity).toBe(ErrorSeverity.MEDIUM);
      expect(errorInfo.retryable).toBe(true);
      expect(errorInfo.recoveryStrategies).toContain(RecoveryStrategy.RETRY);
    });

    it('should classify rate limit errors correctly', () => {
      const rateLimitError = new Error('Rate limit exceeded (429)');
      const errorInfo = errorHandler.classifyError(rateLimitError, {
        agentId: 'test-agent',
        workflowId: 'test-workflow'
      });

      expect(errorInfo.type).toBe(ErrorType.RATE_LIMIT_ERROR);
      expect(errorInfo.severity).toBe(ErrorSeverity.MEDIUM);
      expect(errorInfo.retryable).toBe(true);
      expect(errorInfo.recoveryStrategies).toContain(RecoveryStrategy.CACHED_RESPONSE);
    });

    it('should classify authentication errors correctly', () => {
      const authError = new Error('Unauthorized: Invalid API key');
      const errorInfo = errorHandler.classifyError(authError, {
        agentId: 'test-agent',
        workflowId: 'test-workflow'
      });

      expect(errorInfo.type).toBe(ErrorType.AUTHENTICATION_ERROR);
      expect(errorInfo.severity).toBe(ErrorSeverity.HIGH);
      expect(errorInfo.retryable).toBe(false);
      expect(errorInfo.recoveryStrategies).toContain(RecoveryStrategy.USER_INTERVENTION);
    });

    it('should classify validation errors correctly', () => {
      const validationError = new Error('Schema validation failed');
      const errorInfo = errorHandler.classifyError(validationError, {
        agentId: 'test-agent',
        workflowId: 'test-workflow'
      });

      expect(errorInfo.type).toBe(ErrorType.VALIDATION_ERROR);
      expect(errorInfo.severity).toBe(ErrorSeverity.LOW);
      expect(errorInfo.retryable).toBe(true);
      expect(errorInfo.recoveryStrategies).toContain(RecoveryStrategy.USER_INTERVENTION);
    });

    it('should classify unknown errors correctly', () => {
      const unknownError = new Error('Something unexpected happened');
      const errorInfo = errorHandler.classifyError(unknownError, {
        agentId: 'test-agent',
        workflowId: 'test-workflow'
      });

      expect(errorInfo.type).toBe(ErrorType.UNKNOWN_ERROR);
      expect(errorInfo.severity).toBe(ErrorSeverity.MEDIUM);
      expect(errorInfo.retryable).toBe(true);
    });

    it('should handle non-Error objects', () => {
      const stringError = 'String error message';
      const errorInfo = errorHandler.classifyError(stringError, {
        agentId: 'test-agent',
        workflowId: 'test-workflow'
      });

      expect(errorInfo.message).toBe('String error message');
      expect(errorInfo.originalError).toBeUndefined();
    });

    it('should include context information', () => {
      const error = new Error('Test error');
      const context = {
        agentId: 'test-agent',
        workflowId: 'test-workflow',
        operation: 'test-operation',
        additionalContext: { key: 'value' }
      };

      const errorInfo = errorHandler.classifyError(error, context);

      expect(errorInfo.agentId).toBe('test-agent');
      expect(errorInfo.workflowId).toBe('test-workflow');
      expect(errorInfo.context).toEqual({ key: 'value' });
    });
  });

  describe('Retry Logic', () => {
    it('should retry retryable errors', async () => {
      let attempts = 0;
      const operation = vi.fn().mockImplementation(async () => {
        attempts++;
        if (attempts < 3) {
          throw new Error('Network timeout');
        }
        return 'success';
      });

      const result = await errorHandler.executeWithRetry(
        operation,
        {
          agentId: 'test-agent',
          workflowId: 'test-workflow',
          operationName: 'test-operation'
        },
        { maxRetries: 3, baseDelay: 10 }
      );

      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(3);
    });

    it('should not retry non-retryable errors', async () => {
      const operation = vi.fn().mockRejectedValue(new Error('Unauthorized'));

      await expect(
        errorHandler.executeWithRetry(
          operation,
          {
            agentId: 'test-agent',
            workflowId: 'test-workflow',
            operationName: 'test-operation'
          },
          { maxRetries: 3, baseDelay: 10 }
        )
      ).rejects.toThrow();

      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('should respect max retries limit', async () => {
      const operation = vi.fn().mockRejectedValue(new Error('Network timeout'));

      await expect(
        errorHandler.executeWithRetry(
          operation,
          {
            agentId: 'test-agent',
            workflowId: 'test-workflow',
            operationName: 'test-operation'
          },
          { maxRetries: 2, baseDelay: 10 }
        )
      ).rejects.toThrow();

      expect(operation).toHaveBeenCalledTimes(3); // Initial + 2 retries
    });

    it('should calculate exponential backoff delays correctly', async () => {
      const delays: number[] = [];
      const originalSetTimeout = global.setTimeout;
      
      global.setTimeout = vi.fn().mockImplementation((callback, delay) => {
        delays.push(delay);
        return originalSetTimeout(callback, 0);
      });

      const operation = vi.fn()
        .mockRejectedValueOnce(new Error('Network timeout'))
        .mockRejectedValueOnce(new Error('Network timeout'))
        .mockResolvedValue('success');

      await errorHandler.executeWithRetry(
        operation,
        {
          agentId: 'test-agent',
          workflowId: 'test-workflow',
          operationName: 'test-operation'
        },
        { 
          maxRetries: 3, 
          baseDelay: 100, 
          backoffMultiplier: 2,
          jitter: false 
        }
      );

      expect(delays).toHaveLength(2);
      expect(delays[0]).toBe(100); // First retry: 100 * 2^0
      expect(delays[1]).toBe(200); // Second retry: 100 * 2^1

      global.setTimeout = originalSetTimeout;
    });
  });

  describe('Recovery Strategies', () => {
    it('should attempt cached response recovery', async () => {
      // Cache a response first
      errorHandler.cacheResponse('test-agent', 'test-operation', { cached: true });

      const errorInfo = errorHandler.classifyError(new Error('Network error'), {
        agentId: 'test-agent',
        workflowId: 'test-workflow'
      });

      const recoveryResult = await errorHandler.attemptRecovery(
        errorInfo,
        [RecoveryStrategy.CACHED_RESPONSE],
        {
          agentId: 'test-agent',
          workflowId: 'test-workflow',
          operationName: 'test-operation'
        }
      );

      expect(recoveryResult.success).toBe(true);
      expect(recoveryResult.strategy).toBe(RecoveryStrategy.CACHED_RESPONSE);
      expect(recoveryResult.data).toEqual({ cached: true });
    });

    it('should attempt graceful degradation recovery', async () => {
      const errorInfo = errorHandler.classifyError(new Error('Model unavailable'), {
        agentId: 'test-agent',
        workflowId: 'test-workflow'
      });

      const recoveryResult = await errorHandler.attemptRecovery(
        errorInfo,
        [RecoveryStrategy.GRACEFUL_DEGRADATION],
        {
          agentId: 'test-agent',
          workflowId: 'test-workflow',
          operationName: 'user-story-generation'
        }
      );

      expect(recoveryResult.success).toBe(true);
      expect(recoveryResult.strategy).toBe(RecoveryStrategy.GRACEFUL_DEGRADATION);
      expect(recoveryResult.data).toBeDefined();
    });

    it('should handle skip step recovery', async () => {
      const errorInfo = errorHandler.classifyError(new Error('Step failed'), {
        agentId: 'test-agent',
        workflowId: 'test-workflow'
      });

      const recoveryResult = await errorHandler.attemptRecovery(
        errorInfo,
        [RecoveryStrategy.SKIP_STEP],
        {
          agentId: 'test-agent',
          workflowId: 'test-workflow',
          operationName: 'test-operation'
        }
      );

      expect(recoveryResult.success).toBe(true);
      expect(recoveryResult.strategy).toBe(RecoveryStrategy.SKIP_STEP);
      expect(recoveryResult.data).toBeNull();
    });

    it('should fail when no recovery strategies work', async () => {
      const errorInfo = errorHandler.classifyError(new Error('Unrecoverable error'), {
        agentId: 'test-agent',
        workflowId: 'test-workflow'
      });

      const recoveryResult = await errorHandler.attemptRecovery(
        errorInfo,
        [], // No strategies
        {
          agentId: 'test-agent',
          workflowId: 'test-workflow',
          operationName: 'test-operation'
        }
      );

      expect(recoveryResult.success).toBe(false);
      expect(recoveryResult.strategy).toBe(RecoveryStrategy.ABORT_WORKFLOW);
    });
  });

  describe('Error History and Statistics', () => {
    it('should record error history', () => {
      const error1 = new Error('First error');
      const error2 = new Error('Second error');

      errorHandler.classifyError(error1, {
        agentId: 'agent-1',
        workflowId: 'workflow-1'
      });

      errorHandler.classifyError(error2, {
        agentId: 'agent-2',
        workflowId: 'workflow-1'
      });

      const history = errorHandler.getErrorHistory('workflow-1');
      expect(history).toHaveLength(2);
      expect(history[0].message).toBe('First error');
      expect(history[1].message).toBe('Second error');
    });

    it('should generate error statistics', () => {
      // Generate some test errors
      errorHandler.classifyError(new Error('Network timeout'), {
        agentId: 'agent-1',
        workflowId: 'workflow-1'
      });

      errorHandler.classifyError(new Error('Rate limit exceeded'), {
        agentId: 'agent-2',
        workflowId: 'workflow-1'
      });

      errorHandler.classifyError(new Error('Network timeout'), {
        agentId: 'agent-1',
        workflowId: 'workflow-2'
      });

      const stats = errorHandler.getErrorStatistics();

      expect(stats.totalErrors).toBe(3);
      expect(stats.errorsByType[ErrorType.NETWORK_ERROR]).toBe(2);
      expect(stats.errorsByType[ErrorType.RATE_LIMIT_ERROR]).toBe(1);
      expect(stats.errorsBySeverity[ErrorSeverity.MEDIUM]).toBe(3);
      expect(stats.mostCommonErrors).toHaveLength(2);
      expect(stats.mostCommonErrors[0].message).toBe('Network timeout');
      expect(stats.mostCommonErrors[0].count).toBe(2);
    });

    it('should limit error history per workflow', () => {
      // Generate more than 100 errors for a single workflow
      for (let i = 0; i < 105; i++) {
        errorHandler.classifyError(new Error(`Error ${i}`), {
          agentId: 'test-agent',
          workflowId: 'test-workflow'
        });
      }

      const history = errorHandler.getErrorHistory('test-workflow');
      expect(history).toHaveLength(100); // Should be capped at 100
      expect(history[0].message).toBe('Error 5'); // First 5 should be removed
    });
  });

  describe('Cache Management', () => {
    it('should cache and retrieve responses', () => {
      const testData = { test: 'data' };
      errorHandler.cacheResponse('test-agent', 'test-operation', testData);

      // Access the private cache through recovery attempt
      const errorInfo = errorHandler.classifyError(new Error('Test error'), {
        agentId: 'test-agent',
        workflowId: 'test-workflow'
      });

      return errorHandler.attemptRecovery(
        errorInfo,
        [RecoveryStrategy.CACHED_RESPONSE],
        {
          agentId: 'test-agent',
          workflowId: 'test-workflow',
          operationName: 'test-operation'
        }
      ).then(result => {
        expect(result.success).toBe(true);
        expect(result.data).toEqual(testData);
      });
    });

    it('should handle cache TTL', async () => {
      const testData = { test: 'data' };
      errorHandler.cacheResponse('test-agent', 'test-operation', testData, 50); // 50ms TTL

      // Wait for cache to expire
      await new Promise(resolve => setTimeout(resolve, 60));

      const errorInfo = errorHandler.classifyError(new Error('Test error'), {
        agentId: 'test-agent',
        workflowId: 'test-workflow'
      });

      const result = await errorHandler.attemptRecovery(
        errorInfo,
        [RecoveryStrategy.CACHED_RESPONSE],
        {
          agentId: 'test-agent',
          workflowId: 'test-workflow',
          operationName: 'test-operation'
        }
      );

      expect(result.success).toBe(false);
    });
  });

  describe('User Guidance', () => {
    it('should provide appropriate user messages for different error types', () => {
      const rateLimitError = new Error('Rate limit exceeded');
      const errorInfo = errorHandler.classifyError(rateLimitError);

      expect(errorInfo.userMessage).toContain('AI service is currently busy');
      expect(errorInfo.suggestedActions).toContain('Wait a few minutes before retrying');
    });

    it('should provide technical details for debugging', () => {
      const error = new Error('Test error');
      error.stack = 'Error stack trace';
      
      const errorInfo = errorHandler.classifyError(error);

      expect(errorInfo.technicalDetails).toBe('Error stack trace');
    });
  });

  describe('Agent Response Creation', () => {
    it('should create proper error responses', () => {
      const error = new Error('Test error');
      const errorInfo = errorHandler.classifyError(error, {
        agentId: 'test-agent',
        workflowId: 'test-workflow'
      });

      const response = errorHandler.createErrorResponse(errorInfo);

      expect(response.success).toBe(false);
      expect(response.error).toBe(errorInfo.userMessage);
      expect(response.agentId).toBe('test-agent');
      expect(response.metadata?.errorType).toBe(errorInfo.type);
      expect(response.metadata?.severity).toBe(errorInfo.severity);
    });
  });
});