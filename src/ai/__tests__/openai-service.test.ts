import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { z } from 'zod';
import { OpenAIService, OpenAIServiceError } from '../openai-service';

// Mock OpenAI
const mockCreate = vi.fn();
vi.mock('openai', () => {
  return {
    default: vi.fn().mockImplementation(() => ({
      chat: {
        completions: {
          create: mockCreate
        }
      }
    }))
  };
});

describe('OpenAIService', () => {
  let service: OpenAIService;

  beforeEach(() => {
    // Set up environment variable
    process.env.OPENAI_API_KEY = 'test-api-key';
    
    // Clear all mocks
    vi.clearAllMocks();
    
    // Create service instance
    service = new OpenAIService();
  });

  afterEach(() => {
    delete process.env.OPENAI_API_KEY;
  });

  describe('constructor', () => {
    it('should throw error if OPENAI_API_KEY is not provided', () => {
      delete process.env.OPENAI_API_KEY;
      expect(() => new OpenAIService()).toThrow('OPENAI_API_KEY environment variable is required');
    });

    it('should initialize with default configuration', () => {
      expect(service).toBeInstanceOf(OpenAIService);
      expect(service.supportedModels).toContain('gpt-3.5-turbo');
      expect(service.supportedModels).toContain('llama-3.1-70b');
    });

    it('should accept custom retry and rate limit options', () => {
      const customService = new OpenAIService(
        { maxRetries: 5, baseDelay: 2000 },
        { requestsPerMinute: 30 }
      );
      expect(customService).toBeInstanceOf(OpenAIService);
    });
  });

  describe('generateCompletion', () => {
    it('should generate completion successfully', async () => {
      const mockResponse = {
        choices: [{ message: { content: 'Test response' } }],
        usage: { total_tokens: 10 }
      };
      mockCreate.mockResolvedValue(mockResponse);

      const result = await service.generateCompletion('Test prompt', 'gpt-3.5-turbo');
      
      expect(result).toBe('Test response');
      expect(mockCreate).toHaveBeenCalledWith({
        model: 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: 'Test prompt' }],
        temperature: 0.7,
        max_tokens: 2000,
        top_p: 1,
        frequency_penalty: 0,
        presence_penalty: 0,
      });
    });

    it('should handle custom completion options', async () => {
      const mockResponse = {
        choices: [{ message: { content: 'Test response' } }],
        usage: { total_tokens: 10 }
      };
      mockCreate.mockResolvedValue(mockResponse);

      const options = {
        temperature: 0.5,
        maxTokens: 1000,
        topP: 0.9
      };

      await service.generateCompletion('Test prompt', 'gpt-4', options);
      
      expect(mockCreate).toHaveBeenCalledWith({
        model: 'gpt-4',
        messages: [{ role: 'user', content: 'Test prompt' }],
        temperature: 0.5,
        max_tokens: 1000,
        top_p: 0.9,
        frequency_penalty: 0,
        presence_penalty: 0,
      });
    });

    it('should retry on retryable errors', async () => {
      const error = new Error('Rate limit exceeded');
      mockCreate
        .mockRejectedValueOnce(error)
        .mockRejectedValueOnce(error)
        .mockResolvedValue({
          choices: [{ message: { content: 'Success after retry' } }],
          usage: { total_tokens: 10 }
        });

      const result = await service.generateCompletion('Test prompt', 'gpt-3.5-turbo', {}, { maxRetries: 3, baseDelay: 10 });
      
      expect(result).toBe('Success after retry');
      expect(mockCreate).toHaveBeenCalledTimes(3);
    });

    it('should throw error when no content is returned', async () => {
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: null } }]
      });

      await expect(service.generateCompletion('Test prompt', 'gpt-3.5-turbo', {}, { maxRetries: 0 }))
        .rejects.toThrow('No content returned from OpenAI');
    });

    it('should normalize model names correctly', async () => {
      const mockResponse = {
        choices: [{ message: { content: 'Test response' } }],
        usage: { total_tokens: 10 }
      };
      mockCreate.mockResolvedValue(mockResponse);

      await service.generateCompletion('Test prompt', 'llama-3.1-70b');
      
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'llama-3.1-70b-instruct'
        })
      );
    });
  });

  describe('generateStructuredOutput', () => {
    const testSchema = z.object({
      title: z.string(),
      description: z.string()
    });

    it('should generate and validate structured output', async () => {
      const mockData = { title: 'Test Title', description: 'Test Description' };
      const mockResponse = {
        choices: [{ message: { content: JSON.stringify(mockData) } }],
        usage: { total_tokens: 15 }
      };
      mockCreate.mockResolvedValue(mockResponse);

      const result = await service.generateStructuredOutput('Test prompt', testSchema, 'gpt-3.5-turbo');
      
      expect(result).toEqual(mockData);
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          response_format: { type: 'json_object' }
        })
      );
    });

    it('should handle JSON parsing errors', async () => {
      const mockResponse = {
        choices: [{ message: { content: 'Invalid JSON' } }],
        usage: { total_tokens: 5 }
      };
      mockCreate.mockResolvedValue(mockResponse);

      await expect(service.generateStructuredOutput('Test prompt', testSchema, 'gpt-3.5-turbo', {}, { maxRetries: 0 }))
        .rejects.toThrow('Failed to parse or validate JSON response');
    });

    it('should handle schema validation errors', async () => {
      const invalidData = { title: 'Test Title' }; // Missing description
      const mockResponse = {
        choices: [{ message: { content: JSON.stringify(invalidData) } }],
        usage: { total_tokens: 10 }
      };
      mockCreate.mockResolvedValue(mockResponse);

      await expect(service.generateStructuredOutput('Test prompt', testSchema, 'gpt-3.5-turbo', {}, { maxRetries: 0 }))
        .rejects.toThrow('Failed to parse or validate JSON response');
    });
  });

  describe('streamCompletion', () => {
    it('should stream completion chunks', async () => {
      const mockChunks = [
        { choices: [{ delta: { content: 'Hello' } }] },
        { choices: [{ delta: { content: ' world' } }] },
        { choices: [{ delta: { content: '!' } }] }
      ];

      // Mock async iterator
      const mockStream = {
        [Symbol.asyncIterator]: async function* () {
          for (const chunk of mockChunks) {
            yield chunk;
          }
        }
      };

      mockCreate.mockResolvedValue(mockStream);

      const chunks: string[] = [];
      for await (const chunk of service.streamCompletion('Test prompt', 'gpt-3.5-turbo')) {
        chunks.push(chunk);
      }

      expect(chunks).toEqual(['Hello', ' world', '!']);
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          stream: true
        })
      );
    });

    it('should handle streaming errors', async () => {
      const error = new Error('Streaming failed');
      mockCreate.mockRejectedValue(error);

      const generator = service.streamCompletion('Test prompt', 'gpt-3.5-turbo');
      
      await expect(generator.next()).rejects.toThrow('Failed to stream completion');
    });
  });

  describe('model management', () => {
    it('should check if model is supported', () => {
      expect(service.isModelSupported('gpt-3.5-turbo')).toBe(true);
      expect(service.isModelSupported('llama-3.1-70b')).toBe(true);
      expect(service.isModelSupported('unsupported-model')).toBe(false);
    });

    it('should return default model', () => {
      expect(service.getDefaultModel()).toBe('gpt-3.5-turbo');
    });

    it('should provide model fallback chains', () => {
      const fallbacks = service.getModelFallbackChains();
      expect(fallbacks['llama-3.1-70b']).toContain('llama-3.1-8b');
      expect(fallbacks['gpt-4']).toContain('gpt-3.5-turbo');
    });
  });

  describe('rate limiting', () => {
    it('should track rate limit status', async () => {
      const mockResponse = {
        choices: [{ message: { content: 'Test response' } }],
        usage: { total_tokens: 10 }
      };
      mockCreate.mockResolvedValue(mockResponse);

      await service.generateCompletion('Test prompt', 'gpt-3.5-turbo');
      
      const status = service.getRateLimitStatus('gpt-3.5-turbo');
      expect(status).toBeTruthy();
      expect(status?.requests).toBe(1);
      expect(status?.tokens).toBe(10);
    });

    it('should reset rate limit tracking', async () => {
      const mockResponse = {
        choices: [{ message: { content: 'Test response' } }],
        usage: { total_tokens: 10 }
      };
      mockCreate.mockResolvedValue(mockResponse);

      await service.generateCompletion('Test prompt', 'gpt-3.5-turbo');
      service.resetRateLimit('gpt-3.5-turbo');
      
      const status = service.getRateLimitStatus('gpt-3.5-turbo');
      expect(status).toBeNull();
    });
  });

  describe('error handling', () => {
    it('should create appropriate service errors', async () => {
      const rateLimitError = new Error('Rate limit exceeded (429)');
      mockCreate.mockRejectedValue(rateLimitError);

      try {
        await service.generateCompletion('Test prompt', 'gpt-3.5-turbo', {}, { maxRetries: 0 });
      } catch (error) {
        const serviceError = error as OpenAIServiceError;
        expect(serviceError.type).toBe('rate_limit');
        expect(serviceError.retryable).toBe(true);
      }
    });

    it('should handle network errors', async () => {
      const networkError = new Error('Network timeout');
      mockCreate.mockRejectedValue(networkError);

      try {
        await service.generateCompletion('Test prompt', 'gpt-3.5-turbo', {}, { maxRetries: 0 });
      } catch (error) {
        const serviceError = error as OpenAIServiceError;
        expect(serviceError.type).toBe('network_error');
        expect(serviceError.retryable).toBe(true);
      }
    });
  });
});