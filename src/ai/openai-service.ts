import OpenAI from 'openai';
import { z } from 'zod';
import { errorHandler, ErrorType, RecoveryStrategy } from './error-handling';

export interface CompletionOptions {
    temperature?: number;
    maxTokens?: number;
    topP?: number;
    frequencyPenalty?: number;
    presencePenalty?: number;
}

export interface RetryOptions {
    maxRetries?: number;
    baseDelay?: number;
    maxDelay?: number;
    backoffMultiplier?: number;
}

export interface RateLimitConfig {
    requestsPerMinute?: number;
    tokensPerMinute?: number;
}

export interface OpenAIServiceError extends Error {
    code?: string;
    type?: 'rate_limit' | 'api_error' | 'network_error' | 'validation_error';
    retryable?: boolean;
}

export class OpenAIService {
    private client: OpenAI;
    private rateLimitTracker: Map<string, { requests: number; tokens: number; resetTime: number }>;
    private readonly defaultRetryOptions: Required<RetryOptions>;
    private readonly defaultRateLimitConfig: Required<RateLimitConfig>;

    // Supported models for Llama and Gemma via OpenAI-compatible endpoints
    public readonly supportedModels = [
        'kgpt-reasoning-text',
        'kgpt-multimodal',
    ] as const;

    // Model fallback hierarchy for error recovery with specific retry sequence
    private readonly modelFallbacks: Record<string, string[]> = {
        'llama-3.1-70b': ['kgpt-reasoning-text', 'kgpt-multimodal'],
        'kgpt-reasoning-text': ['kgpt-reasoning-text', 'kgpt-multimodal'],
        'kgpt-multimodal': [],
    };

    constructor(
        retryOptions: RetryOptions = {},
        rateLimitConfig: RateLimitConfig = {}
    ) {
        if (!process.env.OPENAI_API_KEY) {
            throw new Error('OPENAI_API_KEY environment variable is required');
        }

        this.client = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY,
            baseURL: process.env.OPENAI_URL || 'https://api.openai.com/v1',
        });

        this.rateLimitTracker = new Map();

        this.defaultRetryOptions = {
            maxRetries: retryOptions.maxRetries ?? 3,
            baseDelay: retryOptions.baseDelay ?? 1000,
            maxDelay: retryOptions.maxDelay ?? 30000,
            backoffMultiplier: retryOptions.backoffMultiplier ?? 2
        };

        this.defaultRateLimitConfig = {
            requestsPerMinute: rateLimitConfig.requestsPerMinute ?? 60,
            tokensPerMinute: rateLimitConfig.tokensPerMinute ?? 100000
        };
    }

    /**
     * Generate a text completion using the specified model with retry logic and rate limiting
     */
    async generateCompletion(
        prompt: string,
        model: string,
        options: CompletionOptions = {},
        retryOptions: RetryOptions = {}
    ): Promise<string> {
        const mergedRetryOptions = { ...this.defaultRetryOptions, ...retryOptions };

        return this.executeWithRetry(async (currentModel?: string) => {
            const modelToUse = currentModel || model;
            await this.checkRateLimit(modelToUse);

            const response = await this.client.chat.completions.create({
                model: this.normalizeModelName(modelToUse),
                messages: [{ role: 'user', content: prompt }],
                temperature: options.temperature ?? 0.7,
                max_tokens: options.maxTokens ?? 2000,
                top_p: options.topP ?? 1,
                frequency_penalty: options.frequencyPenalty ?? 0,
                presence_penalty: options.presencePenalty ?? 0,
            });

            const content = response.choices[0]?.message?.content;
            if (!content) {
                const error = new Error('No content returned from OpenAI') as OpenAIServiceError;
                error.type = 'api_error';
                error.retryable = true;
                throw error;
            }

            this.updateRateLimit(modelToUse, response.usage?.total_tokens ?? 0);
            return content;
        }, model, mergedRetryOptions);
    }

    /**
     * Generate structured output using JSON mode with Zod schema validation, retry logic, and rate limiting
     */
    async generateStructuredOutput<T>(
        prompt: string,
        schema: z.ZodSchema<T>,
        model: string,
        options: CompletionOptions = {},
        retryOptions: RetryOptions = {}
    ): Promise<T> {
        const mergedRetryOptions = { ...this.defaultRetryOptions, ...retryOptions };

        return this.executeWithRetry(async (currentModel?: string) => {
            const modelToUse = currentModel || model;
            await this.checkRateLimit(modelToUse);

            const response = await this.client.chat.completions.create({
                model: this.normalizeModelName(modelToUse),
                messages: [{ role: 'user', content: prompt }],
                response_format: { type: 'json_object' },
                temperature: options.temperature ?? 0.7,
                max_tokens: options.maxTokens ?? 2000,
                top_p: options.topP ?? 1,
                frequency_penalty: options.frequencyPenalty ?? 0,
                presence_penalty: options.presencePenalty ?? 0,
            });

            const content = response.choices[0]?.message?.content;
            if (!content) {
                const error = new Error('No content returned from OpenAI') as OpenAIServiceError;
                error.type = 'api_error';
                error.retryable = true;
                throw error;
            }

            try {
                const parsed = JSON.parse(content);
                console.log(`-----------********OpenAI Service (${modelToUse})***********--------------------`);
                console.log(parsed)
                console.log("-----------*******************--------------------");

                const validated = schema.parse(parsed);
                this.updateRateLimit(modelToUse, response.usage?.total_tokens ?? 0);
                return validated;
            } catch (parseError) {
                const error = new Error(`Failed to parse or validate JSON response with ${modelToUse}: ${parseError instanceof Error ? parseError.message : 'Unknown error'}. Raw content: ${content}`) as OpenAIServiceError;
                error.type = 'validation_error';
                error.retryable = true;
                throw error;
            }
        }, model, mergedRetryOptions);
    }

    /**
     * Stream completion responses for long-running operations with error handling
     */
    async *streamCompletion(
        prompt: string,
        model: string,
        options: CompletionOptions = {}
    ): AsyncGenerator<string> {
        try {
            await this.checkRateLimit(model);

            const stream = await this.client.chat.completions.create({
                model: this.normalizeModelName(model),
                messages: [{ role: 'user', content: prompt }],
                temperature: options.temperature ?? 0.7,
                max_tokens: options.maxTokens ?? 2000,
                top_p: options.topP ?? 1,
                frequency_penalty: options.frequencyPenalty ?? 0,
                presence_penalty: options.presencePenalty ?? 0,
                stream: true,
            });

            let totalTokens = 0;
            for await (const chunk of stream) {
                const content = chunk.choices[0]?.delta?.content;
                if (content) {
                    totalTokens += this.estimateTokens(content);
                    yield content;
                }
            }

            this.updateRateLimit(model, totalTokens);
        } catch (error) {
            const serviceError = this.createServiceError(error, 'Failed to stream completion');
            console.error('Error streaming completion:', serviceError);
            throw serviceError;
        }
    }

    /**
     * Normalize model names for different providers
     */
    private normalizeModelName(model: string): string {
        // Handle model names that might come with provider prefixes
        if (model.startsWith('openai/')) {
            return model.split('/')[1];
        }

        // Map common model aliases
        const modelMap: Record<string, string> = {
            'llama-3.1-70b': 'llama-3.1-70b-instruct',
            'llama-3.1-8b': 'llama-3.1-8b-instruct',
            'gemma-2-9b': 'gemma-2-9b-it',
            'gemma-2-27b': 'gemma-2-27b-it',
            'kgpt-reasoning-text': 'kgpt-reasoning-text',
            'kgpt-multimodal': 'kgpt-multimodal',
        };

        return modelMap[model] || model;
    }

    /**
     * Check if a model is supported
     */
    isModelSupported(model: string): boolean {
        const normalizedModel = this.normalizeModelName(model);
        return this.supportedModels.some(supportedModel =>
            normalizedModel.includes(supportedModel) || supportedModel.includes(normalizedModel)
        );
    }

    /**
     * Get the default model for the service
     */
    getDefaultModel(): string {
        return 'kgpt-reasoning-text';
    }

    /**
     * Execute a function with enhanced retry logic and specific model fallback sequence
     * 4 retries total: 2 with kgpt-reasoning-text, 2 with kgpt-multimodal
     */
    private async executeWithRetry<T>(
        operation: (currentModel?: string) => Promise<T>,
        model: string,
        retryOptions: Required<RetryOptions>
    ): Promise<T> {
        // Define the specific retry sequence: 2 retries with kgpt-reasoning-text, 2 with kgpt-multimodal
        const retrySequence = [
            { model: 'kgpt-reasoning-text', attempts: 2 },
            { model: 'kgpt-multimodal', attempts: 2 }
        ];

        let totalAttempts = 0;
        let lastError: Error | null = null;

        for (const { model: retryModel, attempts } of retrySequence) {
            for (let attempt = 0; attempt < attempts; attempt++) {
                totalAttempts++;
                
                try {
                    console.log(`Attempt ${totalAttempts}/4 using model: ${retryModel}`);
                    
                    const result = await this.executeWithBackoff(
                        () => operation(retryModel),
                        attempt,
                        retryOptions
                    );

                    console.log(`Success on attempt ${totalAttempts} with model: ${retryModel}`);
                    return result;

                } catch (error) {
                    lastError = error instanceof Error ? error : new Error(String(error));
                    
                    const errorInfo = errorHandler.classifyError(lastError, {
                        agentId: 'openai-service',
                        workflowId: 'openai-operation',
                        operation: `attempt-${totalAttempts}-${retryModel}`,
                        additionalContext: { 
                            model: retryModel, 
                            attempt: totalAttempts,
                            maxAttempts: 4,
                            isParsingError: lastError.message.includes('parse') || 
                                          lastError.message.includes('JSON') ||
                                          lastError.message.includes('validation')
                        }
                    });

                    console.warn(`Attempt ${totalAttempts}/4 failed with ${retryModel}:`, errorInfo.message);

                    // If this is not the last attempt, wait before retrying
                    if (totalAttempts < 4) {
                        const delay = this.calculateBackoffDelay(attempt, retryOptions);
                        console.log(`Waiting ${delay}ms before next attempt...`);
                        await this.sleep(delay);
                    }
                }
            }
        }

        // If all retries failed, show parsing error to user with detailed information
        const isParsingError = lastError?.message.includes('parse') || 
                              lastError?.message.includes('JSON') ||
                              lastError?.message.includes('validation');

        let userFriendlyMessage: string;
        if (isParsingError) {
            userFriendlyMessage = 
                `Unable to process the AI response after 4 attempts with different models. ` +
                `This appears to be a parsing error where the AI didn't return properly formatted data. ` +
                `Please try rephrasing your request or contact support. ` +
                `Technical details: ${lastError?.message || 'Unknown parsing error'}`;
        } else {
            userFriendlyMessage = 
                `All 4 retry attempts failed across different AI models. ` +
                `Last error: ${lastError?.message || 'Unknown error'}. ` +
                `Please check your input and try again, or contact support if the issue persists.`;
        }

        const finalError = new Error(userFriendlyMessage) as OpenAIServiceError;
        finalError.type = isParsingError ? 'validation_error' : 'api_error';
        finalError.retryable = false;
        
        console.error('All retry attempts exhausted:', {
            totalAttempts,
            lastError: lastError?.message,
            retrySequence,
            isParsingError
        });

        throw finalError;
    }



    /**
     * Execute single attempt with exponential backoff
     */
    private async executeWithBackoff<T>(
        operation: () => Promise<T>,
        attempt: number,
        retryOptions: Required<RetryOptions>
    ): Promise<T> {
        try {
            return await operation();
        } catch (error) {
            // For parsing errors or validation errors, don't retry within the same model
            if (error instanceof Error && 
                (error.message.includes('parse') || 
                 error.message.includes('validation') ||
                 error.message.includes('JSON'))) {
                throw error;
            }
            
            // For other errors, let them bubble up to be handled by the outer retry logic
            throw error;
        }
    }

    /**
     * Calculate backoff delay for retries
     */
    private calculateBackoffDelay(attempt: number, retryOptions: Required<RetryOptions>): number {
        const exponentialDelay = retryOptions.baseDelay * Math.pow(retryOptions.backoffMultiplier, attempt);
        const cappedDelay = Math.min(exponentialDelay, retryOptions.maxDelay);
        
        // Add random jitter (±25%)
        const jitterRange = cappedDelay * 0.25;
        const jitter = (Math.random() - 0.5) * 2 * jitterRange;
        
        return Math.max(0, cappedDelay + jitter);
    }

    /**
     * Check rate limits before making a request
     */
    private async checkRateLimit(model: string): Promise<void> {
        const now = Date.now();
        const key = this.normalizeModelName(model);
        const tracker = this.rateLimitTracker.get(key);

        if (!tracker) {
            this.rateLimitTracker.set(key, {
                requests: 0,
                tokens: 0,
                resetTime: now + 60000 // Reset every minute
            });
            return;
        }

        // Reset counters if time window has passed
        if (now >= tracker.resetTime) {
            tracker.requests = 0;
            tracker.tokens = 0;
            tracker.resetTime = now + 60000;
            return;
        }

        // Check if we're hitting rate limits
        if (tracker.requests >= this.defaultRateLimitConfig.requestsPerMinute) {
            const waitTime = tracker.resetTime - now;
            console.warn(`Rate limit reached for ${model}, waiting ${waitTime}ms`);
            await this.sleep(waitTime);
            await this.checkRateLimit(model); // Recursive call after waiting
        }
    }

    /**
     * Update rate limit tracking after a successful request
     */
    private updateRateLimit(model: string, tokensUsed: number): void {
        const key = this.normalizeModelName(model);
        const tracker = this.rateLimitTracker.get(key);

        if (tracker) {
            tracker.requests += 1;
            tracker.tokens += tokensUsed;
        }
    }

    /**
     * Get fallback models for a given model
     */
    private getModelFallbacks(model: string): string[] {
        const normalizedModel = this.normalizeModelName(model);
        return this.modelFallbacks[normalizedModel] || ['gpt-3.5-turbo'];
    }

    /**
     * Create a standardized service error
     */
    private createServiceError(error: unknown, context: string): OpenAIServiceError {
        const serviceError = new Error(`${context}: ${error instanceof Error ? error.message : 'Unknown error'}`) as OpenAIServiceError;

        if (error instanceof Error) {
            // Determine error type and retryability based on the error
            if (error.message.includes('rate limit') || error.message.includes('429')) {
                serviceError.type = 'rate_limit';
                serviceError.retryable = true;
            } else if (error.message.includes('network') || error.message.includes('timeout') || error.message.includes('ECONNRESET')) {
                serviceError.type = 'network_error';
                serviceError.retryable = true;
            } else if (error.message.includes('validation') || error.message.includes('parse')) {
                serviceError.type = 'validation_error';
                serviceError.retryable = true;
            } else {
                serviceError.type = 'api_error';
                serviceError.retryable = true;
            }

            // Extract error code if available
            if ('code' in error) {
                serviceError.code = String(error.code);
            }
        } else {
            serviceError.type = 'api_error';
            serviceError.retryable = false;
        }

        return serviceError;
    }

    /**
     * Sleep for a specified number of milliseconds
     */
    private sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Estimate token count for rate limiting (rough approximation)
     */
    private estimateTokens(text: string): number {
        // Rough estimation: ~4 characters per token
        return Math.ceil(text.length / 4);
    }

    /**
     * Get current rate limit status for a model
     */
    getRateLimitStatus(model: string): { requests: number; tokens: number; resetTime: number } | null {
        const key = this.normalizeModelName(model);
        return this.rateLimitTracker.get(key) || null;
    }

    /**
     * Reset rate limit tracking for a model
     */
    resetRateLimit(model: string): void {
        const key = this.normalizeModelName(model);
        this.rateLimitTracker.delete(key);
    }

    /**
     * Get available models with their fallback chains
     */
    getModelFallbackChains(): Record<string, string[]> {
        return { ...this.modelFallbacks };
    }
}

// Export a singleton instance factory
let _instance: OpenAIService | null = null;

export const openAIService = {
    getInstance(): OpenAIService {
        if (!_instance) {
            _instance = new OpenAIService();
        }
        return _instance;
    },

    resetInstance(): void {
        _instance = null;
    }
};