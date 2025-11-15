# Retry Logic Update

## Overview
Updated the retry logic to implement a specific 4-retry sequence with designated models and improved error handling for parsing errors.

## New Retry Sequence
The system now follows this exact retry pattern:

1. **Attempt 1**: `kgpt-reasoning-test` (1st retry)
2. **Attempt 2**: `kgpt-reasoning-test` (2nd retry)  
3. **Attempt 3**: `kgpt-multimodal` (1st retry)
4. **Attempt 4**: `kgpt-multimodal` (2nd retry)

## Key Changes

### 1. OpenAI Service Updates (`src/ai/openai-service.ts`)

#### Supported Models
```typescript
public readonly supportedModels = [
    'kgpt-reasoning-text',
    'kgpt-reasoning-test',  // New
    'kgpt-multimodal',      // New
] as const;
```

#### Model Fallback Hierarchy
```typescript
private readonly modelFallbacks: Record<string, string[]> = {
    'llama-3.1-70b': ['kgpt-reasoning-test', 'kgpt-multimodal'],
    'kgpt-reasoning-text': ['kgpt-reasoning-test', 'kgpt-multimodal'],
    'kgpt-reasoning-test': ['kgpt-multimodal'],
    'kgpt-multimodal': [],
};
```

#### Enhanced Retry Logic
- **Total Attempts**: 4 (increased from 3)
- **Model Sequence**: 2 attempts with `kgpt-reasoning-test`, then 2 with `kgpt-multimodal`
- **Exponential Backoff**: Maintained with jitter for optimal retry timing
- **Detailed Logging**: Each attempt logs the model being used and attempt number

### 2. Error Handling Improvements

#### Parsing Error Detection
The system now specifically detects parsing errors and provides more informative error messages:

```typescript
const isParsingError = lastError?.message.includes('parse') || 
                      lastError?.message.includes('JSON') ||
                      lastError?.message.includes('validation');
```

#### User-Friendly Error Messages
- **Parsing Errors**: Clear explanation that the AI didn't return properly formatted data
- **General Errors**: Detailed information about retry attempts and suggested actions
- **Technical Details**: Included for debugging while maintaining user readability

### 3. Configuration Updates

#### Default Retry Config
```typescript
export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 4, // Updated from 3
  baseDelay: 1000,
  maxDelay: 30000,
  backoffMultiplier: 2,
  jitter: true,
  // ... retryable error types
};
```

#### Default Model
Changed from `kgpt-reasoning-text` to `kgpt-reasoning-test` as the primary model.

## Implementation Details

### Method Signature Updates
Updated `executeWithRetry` to accept a model parameter in the operation function:

```typescript
private async executeWithRetry<T>(
    operation: (currentModel?: string) => Promise<T>, // Updated signature
    model: string,
    retryOptions: Required<RetryOptions>
): Promise<T>
```

### API Call Updates
Both `generateCompletion` and `generateStructuredOutput` now properly pass the current retry model:

```typescript
return this.executeWithRetry(async (currentModel?: string) => {
    const modelToUse = currentModel || model;
    // ... rest of the implementation
}, model, mergedRetryOptions);
```

## Error Flow

1. **Initial Request**: Starts with the requested model
2. **Retry Sequence**: Follows the 4-attempt pattern with designated models
3. **Error Classification**: Each error is classified and logged with context
4. **Backoff Delay**: Exponential backoff with jitter between attempts
5. **Final Error**: If all attempts fail, provides detailed user-friendly error message

## Benefits

1. **Improved Reliability**: 4 attempts across 2 different models increases success rate
2. **Better Error Messages**: Users get clear, actionable error information
3. **Parsing Error Handling**: Specific handling for JSON/validation errors
4. **Detailed Logging**: Better debugging and monitoring capabilities
5. **Consistent Fallback**: Predictable model fallback sequence

## Usage

The retry logic is automatically applied to all OpenAI service calls. No changes needed in calling code - the enhanced retry behavior is transparent to consumers of the OpenAI service.

## Monitoring

Each retry attempt is logged with:
- Attempt number (1-4)
- Model being used
- Error details (if failed)
- Success confirmation
- Timing information

This enables better monitoring and debugging of AI service reliability.