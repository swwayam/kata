---
inclusion: manual
---

# Agent Configuration and Customization Guide

## Overview

Katalyst's multi-agent AI system allows extensive customization through user rules, model selection, and agent behavior configuration. This guide covers how to configure and customize the AI agents for optimal performance in your specific use case.

## User Rules Configuration

### User Story Rules

Configure how the User Story Agent generates content:

```typescript
interface UserStoryRules {
  template: 'standard' | 'detailed' | 'minimal' | 'custom';
  maxLength: number;
  includeDefinitionOfDone: boolean;
  acceptanceCriteriaFormat: 'gherkin' | 'bullets' | 'numbered';
  priorityScheme: 'moscow' | 'numeric' | 'custom';
  customTemplate?: string;
}
```

**Best Practices:**
- Use 'detailed' template for complex features requiring extensive documentation
- Use 'minimal' template for simple features or rapid prototyping
- Set maxLength between 200-500 words for optimal readability
- Choose 'gherkin' format for acceptance criteria when BDD tests will be generated

### Task Rules

Configure how the Task Agent breaks down user stories:

```typescript
interface TaskRules {
  granularity: 'fine' | 'medium' | 'coarse';
  estimationFormat: 'hours' | 'story-points' | 'none';
  includeSubtasks: boolean;
  maxTasksPerStory: number;
  taskCategories: string[];
}
```

**Best Practices:**
- Use 'fine' granularity for junior teams or complex features
- Use 'coarse' granularity for experienced teams or simple features
- Limit maxTasksPerStory to 8-12 for manageable sprint planning
- Define taskCategories that match your team's workflow (e.g., 'Frontend', 'Backend', 'Testing')

### Test Rules

Configure how the Test Agent generates BDD test cases:

```typescript
interface TestRules {
  coverageLevel: 'basic' | 'comprehensive' | 'exhaustive';
  includeNegativeTests: boolean;
  includeEdgeCases: boolean;
  gherkinStyle: 'standard' | 'verbose' | 'concise';
  testTypes: ('functional' | 'integration' | 'ui' | 'api')[];
}
```

**Best Practices:**
- Use 'comprehensive' coverage for critical features
- Always include negative tests for user-facing features
- Include edge cases for data processing or calculation features
- Select testTypes that match your testing strategy and tools

## Model Selection and Configuration

### Supported Models

1. **Llama 3.1 70B** - Best for complex reasoning and detailed content generation
2. **Llama 3.1 8B** - Faster responses, good for simple tasks
3. **Gemma 2 27B** - Balanced performance and quality
4. **Gemma 2 9B** - Lightweight option for basic operations

### Model Selection Strategy

```typescript
interface ModelConfiguration {
  primaryModel: string;
  fallbackModels: string[];
  taskSpecificModels: {
    userStories: string;
    tasks: string;
    tests: string;
    refinement: string;
  };
}
```

**Recommendations:**
- Use Llama 3.1 70B for user story generation (requires detailed reasoning)
- Use Llama 3.1 8B for task breakdown (faster, simpler logic)
- Use Gemma 2 27B for BDD test generation (good balance of speed and quality)
- Use Llama 3.1 70B for content refinement (requires understanding of nuance)

## Agent Behavior Customization

### Manager Agent Configuration

```typescript
interface ManagerAgentConfig {
  maxRetries: number;
  timeoutMs: number;
  parallelExecution: boolean;
  errorRecoveryStrategy: 'retry' | 'fallback' | 'manual';
  workflowOptimization: boolean;
}
```

### Context Sharing Settings

```typescript
interface ContextSharingConfig {
  enableContextSharing: boolean;
  contextRetentionTime: number;
  maxContextSize: number;
  contextPriority: 'recent' | 'relevant' | 'comprehensive';
}
```

## Performance Optimization

### Caching Configuration

- **Response Caching**: Cache AI responses for identical inputs (24-hour TTL)
- **Context Caching**: Cache shared context between agents (1-hour TTL)
- **Model Caching**: Cache model configurations and prompts

### Rate Limiting

- **OpenAI API**: Respect rate limits with intelligent queuing
- **Concurrent Requests**: Limit parallel agent execution based on API quotas
- **Cost Optimization**: Track token usage and optimize prompt efficiency

## Troubleshooting Common Issues

### Agent Coordination Problems

**Symptom**: Inconsistent outputs between agents
**Solution**: 
- Verify context sharing is enabled
- Check that all agents use compatible user rules
- Ensure proper workflow sequencing in Manager Agent

### Performance Issues

**Symptom**: Slow response times
**Solution**:
- Switch to faster models for non-critical tasks
- Enable parallel execution where possible
- Implement response caching
- Reduce context size for simple operations

### Quality Issues

**Symptom**: Generated content doesn't meet requirements
**Solution**:
- Refine user rules to be more specific
- Use higher-quality models (Llama 3.1 70B)
- Provide more detailed requirements as input
- Use content refinement feature with specific instructions

### Error Recovery

**Symptom**: Frequent agent failures
**Solution**:
- Check API key configuration and quotas
- Verify model availability and endpoints
- Enable automatic fallback to alternative models
- Implement proper retry mechanisms with exponential backoff

## Environment Variables

```bash
# OpenAI Configuration
OPENAI_API_KEY=your_openai_api_key
OPENAI_BASE_URL=https://api.openai.com/v1  # or OpenAI-compatible endpoint

# Model Configuration
DEFAULT_MODEL=llama-3.1-70b
FALLBACK_MODEL=llama-3.1-8b
ENABLE_MODEL_FALLBACK=true

# Performance Settings
MAX_CONCURRENT_REQUESTS=5
REQUEST_TIMEOUT_MS=30000
ENABLE_RESPONSE_CACHING=true
CACHE_TTL_HOURS=24

# Agent Configuration
ENABLE_CONTEXT_SHARING=true
MAX_CONTEXT_SIZE=4000
WORKFLOW_OPTIMIZATION=true
```

## Custom Agent Development

For advanced users who want to create custom agents:

1. **Extend Base Agent**: Implement the Agent interface
2. **Define Capabilities**: Specify what your agent can do
3. **Implement Execute Method**: Core agent logic
4. **Add Validation**: Input validation and rule application
5. **Register with Manager**: Add to agent registry
6. **Write Tests**: Comprehensive test coverage

Example custom agent structure:

```typescript
class CustomAgent extends BaseAgent {
  id = 'custom-agent';
  name = 'Custom Agent';
  capabilities = ['custom-task'];

  async execute(input: AgentInput, context: WorkflowContext): Promise<AgentResponse<any>> {
    // Custom agent logic
  }

  validateInput(input: AgentInput): boolean {
    // Input validation
  }

  applyRules(rules: UserRules, input: AgentInput): AgentInput {
    // Rule application
  }
}
```