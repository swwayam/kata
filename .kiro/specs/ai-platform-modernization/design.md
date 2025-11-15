# Design Document

## Overview

This design transforms Katalyst from a simple prompt chaining system using Google Genkit/Gemini into a sophisticated multi-agent AI platform powered by OpenAI SDK. The new architecture introduces specialized AI agents coordinated by a Manager Agent, user-customizable outcome rules, and enhanced workflow capabilities while maintaining backward compatibility with existing functionality.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    UI[User Interface] --> Actions[Enhanced Actions.tsx]
    Actions --> Manager[Manager Agent]
    Manager --> UserStoryAgent[User Story Agent]
    Manager --> TaskAgent[Task Generation Agent]
    Manager --> TestAgent[Test Generation Agent]
    Manager --> RulesEngine[Rules Engine]
    
    RulesEngine --> UserStoryAgent
    RulesEngine --> TaskAgent
    RulesEngine --> TestAgent
    
    UserStoryAgent --> OpenAI[OpenAI SDK]
    TaskAgent --> OpenAI
    TestAgent --> OpenAI
    Manager --> OpenAI
    
    Manager --> Context[Shared Context Store]
    UserStoryAgent --> Context
    TaskAgent --> Context
    TestAgent --> Context
    
    Actions --> Redmine[Redmine Integration]
```

### Agent Architecture

The system implements a hierarchical multi-agent architecture:

1. **Manager Agent**: Orchestrates workflow, coordinates between agents, handles error recovery
2. **User Story Agent**: Specialized in generating high-quality user stories with proper formatting
3. **Task Generation Agent**: Breaks down user stories into actionable tasks with context awareness
4. **Test Generation Agent**: Creates comprehensive BDD test cases aligned with stories and tasks

### Migration Strategy

The migration completely replaces the existing Genkit/Gemini system with:
- Clean OpenAI SDK implementation supporting Llama and Gemma models via OpenAI-compatible APIs
- Direct replacement of existing flows with new agent-based architecture
- Simplified codebase without legacy compatibility layers

## Hierarchical Breakdown System

### Breakdown Architecture

The recursive breakdown system allows users to progressively refine AI-generated content from high-level concepts to granular, actionable items. The system supports unlimited levels of breakdown with proper context inheritance.

```mermaid
graph TD
    RS[Root Story] --> SS1[Sub-Story 1]
    RS --> SS2[Sub-Story 2]
    RS --> SS3[Sub-Story 3]
    
    SS1 --> SSS1[Sub-Sub-Story 1.1]
    SS1 --> SSS2[Sub-Sub-Story 1.2]
    SS1 --> T1[Task 1.1]
    SS1 --> T2[Task 1.2]
    
    SS2 --> T3[Task 2.1]
    SS2 --> T4[Task 2.2]
    SS2 --> T5[Task 2.3]
    
    SSS1 --> T6[Task 1.1.1]
    SSS1 --> T7[Task 1.1.2]
    
    style RS fill:#e1f5fe
    style SS1 fill:#f3e5f5
    style SS2 fill:#f3e5f5
    style SS3 fill:#f3e5f5
    style SSS1 fill:#fff3e0
    style SSS2 fill:#fff3e0
```

### Context Inheritance Strategy

Each breakdown operation inherits and refines context from its parent:

1. **Parent Context**: Full description, acceptance criteria, and business context
2. **Sibling Awareness**: Understanding of other sub-items at the same level
3. **Depth Awareness**: Appropriate granularity based on breakdown level
4. **Rule Application**: User rules applied with level-appropriate modifications

### Breakdown UI Components

```typescript
interface BreakdownAction {
  type: 'sub-stories' | 'tasks';
  parentId: string;
  count: number;
  customPrompt?: string;
}

interface HierarchicalView {
  expandedItems: Set<string>;
  selectedItem?: string;
  breakdownHistory: BreakdownAction[];
  maxDepth: number;
}
```

## AI-Powered Content Refinement System

### Refinement Architecture

The refinement system allows users to improve existing content using AI with specific instructions, providing a middle ground between manual editing and complete regeneration.

```mermaid
graph LR
    OC[Original Content] --> RI[Refinement Instructions]
    RI --> AI[AI Agent]
    AI --> RC[Refined Content]
    RC --> CV[Comparison View]
    CV --> A[Accept] 
    CV --> R[Reject]
    A --> UC[Updated Content]
    R --> OC
```

### Refinement Types

1. **Structure-Preserving Refinement**: Improves content while maintaining format and key elements
2. **Content Enhancement**: Adds detail, clarity, or specific improvements based on user instructions
3. **Contextual Refinement**: Uses surrounding content (parent/child relationships) for better alignment
4. **Batch Refinement**: Applies consistent improvements across multiple related items

### Refinement UI Components

```typescript
interface RefinementRequest {
  contentId: string;
  contentType: 'user-story' | 'task';
  instructions: string;
  preserveStructure: boolean;
  propagateToChildren?: boolean;
}

interface RefinementResult {
  original: UserStory | Task;
  refined: UserStory | Task;
  changes: ContentChange[];
  confidence: number;
  reasoning: string;
}

interface ContentChange {
  field: string;
  originalValue: string;
  refinedValue: string;
  changeType: 'addition' | 'modification' | 'removal';
}
```

## Components and Interfaces

### 1. Enhanced Actions.tsx

```typescript
// Core action interfaces
interface AgentResponse<T> {
  data?: T;
  error?: string;
  agentId: string;
  executionTime: number;
  reasoning?: string;
}

interface WorkflowContext {
  requirements: string;
  userRules: UserRules;
  generatedStories?: UserStory[];
  generatedTasks?: Task[];
  generatedTests?: string;
  workflowId: string;
}

// Enhanced server actions
export async function handleGenerateUserStories(
  requirements: string,
  model: string,
  storyCount: number,
  userRules?: UserRules
): Promise<AgentResponse<UserStory[]>>

export async function handleGenerateWorkflow(
  requirements: string,
  model: string,
  userRules?: UserRules
): Promise<AgentResponse<WorkflowResult>>

// New recursive breakdown actions
export async function handleBreakdownUserStory(
  parentStory: UserStory,
  breakdownType: 'sub-stories' | 'tasks',
  model: string,
  count: number,
  userRules?: UserRules
): Promise<AgentResponse<UserStory[] | Task[]>>

export async function handleGenerateSubStories(
  parentStory: UserStory,
  model: string,
  count: number,
  userRules?: UserRules
): Promise<AgentResponse<UserStory[]>>

// New refinement actions
export async function handleRefineUserStory(
  story: UserStory,
  refinementInstructions: string,
  model: string,
  preserveStructure: boolean,
  userRules?: UserRules
): Promise<AgentResponse<UserStory>>

export async function handleRefineTasks(
  tasks: Task[],
  refinementInstructions: string,
  model: string,
  preserveStructure: boolean,
  userRules?: UserRules
): Promise<AgentResponse<Task[]>>
```

### 2. Manager Agent

```typescript
interface ManagerAgent {
  orchestrateWorkflow(context: WorkflowContext): Promise<WorkflowResult>;
  coordinateAgents(agents: Agent[], context: WorkflowContext): Promise<void>;
  handleAgentFailure(failedAgent: Agent, context: WorkflowContext): Promise<void>;
  optimizeWorkflow(context: WorkflowContext): Promise<WorkflowPlan>;
}

interface WorkflowPlan {
  steps: WorkflowStep[];
  estimatedDuration: number;
  requiredAgents: string[];
  fallbackStrategies: FallbackStrategy[];
}
```

### 3. Specialized Agents

```typescript
interface Agent {
  id: string;
  name: string;
  capabilities: string[];
  execute(input: AgentInput, context: WorkflowContext): Promise<AgentResponse<any>>;
  validateInput(input: AgentInput): boolean;
  applyRules(rules: UserRules, input: AgentInput): AgentInput;
}

interface UserStoryAgent extends Agent {
  generateStories(requirements: string, rules: UserStoryRules): Promise<UserStory[]>;
  refineStories(stories: UserStory[], feedback: string): Promise<UserStory[]>;
  breakdownStory(parentStory: UserStory, rules: UserStoryRules): Promise<UserStory[]>;
  generateSubStories(parentStory: UserStory, count: number, rules: UserStoryRules): Promise<UserStory[]>;
  refineStory(story: UserStory, refinementInstructions: string, rules: UserStoryRules): Promise<UserStory>;
  refineStoryWithContext(story: UserStory, instructions: string, preserveStructure: boolean): Promise<UserStory>;
}

interface TaskAgent extends Agent {
  generateTasks(userStory: UserStory, rules: TaskRules): Promise<Task[]>;
  optimizeTaskBreakdown(tasks: Task[], context: WorkflowContext): Promise<Task[]>;
  breakdownTasksFromStory(userStory: UserStory, rules: TaskRules): Promise<Task[]>;
  generateSubTasks(parentTask: Task, rules: TaskRules): Promise<Task[]>;
  refineTask(task: Task, refinementInstructions: string, rules: TaskRules): Promise<Task>;
  refineTasks(tasks: Task[], instructions: string, preserveStructure: boolean): Promise<Task[]>;
}

interface TestAgent extends Agent {
  generateBddTests(userStory: UserStory, tasks: Task[], rules: TestRules): Promise<string>;
  validateTestCoverage(tests: string, acceptanceCriteria: string): Promise<boolean>;
}
```

### 4. Rules Engine

```typescript
interface UserRules {
  userStoryRules: UserStoryRules;
  taskRules: TaskRules;
  testRules: TestRules;
  globalPreferences: GlobalPreferences;
}

interface UserStoryRules {
  template: 'standard' | 'detailed' | 'minimal' | 'custom';
  maxLength: number;
  includeDefinitionOfDone: boolean;
  acceptanceCriteriaFormat: 'gherkin' | 'bullets' | 'numbered';
  priorityScheme: 'moscow' | 'numeric' | 'custom';
  customTemplate?: string;
}

interface TaskRules {
  granularity: 'fine' | 'medium' | 'coarse';
  estimationFormat: 'hours' | 'story-points' | 'none';
  includeSubtasks: boolean;
  maxTasksPerStory: number;
  taskCategories: string[];
}

interface TestRules {
  coverageLevel: 'basic' | 'comprehensive' | 'exhaustive';
  includeNegativeTests: boolean;
  includeEdgeCases: boolean;
  gherkinStyle: 'standard' | 'verbose' | 'concise';
  testTypes: ('functional' | 'integration' | 'ui' | 'api')[];
}
```

### 5. OpenAI Integration Layer

```typescript
interface OpenAIService {
  client: OpenAI;
  generateCompletion(prompt: string, model: string, options?: CompletionOptions): Promise<string>;
  generateStructuredOutput<T>(prompt: string, schema: z.ZodSchema<T>, model: string): Promise<T>;
  streamCompletion(prompt: string, model: string): AsyncGenerator<string>;
  // Support for Llama and Gemma models via OpenAI-compatible endpoints
  supportedModels: ('llama-3.1-70b' | 'llama-3.1-8b' | 'gemma-2-9b' | 'gemma-2-27b')[];
}

interface CompletionOptions {
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
}
```

### 6. Context Management

```typescript
interface ContextStore {
  saveContext(workflowId: string, context: WorkflowContext): Promise<void>;
  getContext(workflowId: string): Promise<WorkflowContext | null>;
  updateContext(workflowId: string, updates: Partial<WorkflowContext>): Promise<void>;
  shareContextBetweenAgents(fromAgent: string, toAgent: string, data: any): Promise<void>;
}
```

## Data Models

### Enhanced Data Structures

```typescript
// Extended UserStory with hierarchical support and agent metadata
interface UserStory {
  id: string;
  title: string;
  description: string;
  acceptanceCriteria: string;
  tasks: Task[];
  tasksLoading: boolean;
  tasksLoaded: boolean;
  exported: boolean;
  // New hierarchical fields
  parentId?: string;
  children: UserStory[];
  level: number; // 0 for root stories, 1+ for sub-stories
  childrenLoading: boolean;
  childrenLoaded: boolean;
  // Existing fields
  priority?: string;
  estimatedEffort?: number;
  agentMetadata: {
    generatedBy: string;
    generationTime: Date;
    reasoning?: string;
    confidence: number;
    parentContext?: string; // Context inherited from parent
  };
  appliedRules: UserStoryRules;
}

// Enhanced Task with context awareness
interface Task {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  // New fields
  category?: string;
  estimatedHours?: number;
  dependencies?: string[];
  agentMetadata: {
    generatedBy: string;
    parentStoryId: string;
    contextUsed: string[];
  };
}

// Workflow execution tracking
interface WorkflowExecution {
  id: string;
  startTime: Date;
  endTime?: Date;
  status: 'running' | 'completed' | 'failed' | 'paused';
  steps: WorkflowStep[];
  context: WorkflowContext;
  results: {
    userStories?: UserStory[];
    tasks?: Task[];
    bddTests?: string;
  };
}
```

## Error Handling

### Multi-Layer Error Handling Strategy

1. **Agent-Level Error Handling**
   - Input validation with detailed error messages
   - Retry mechanisms with exponential backoff
   - Graceful degradation when AI services are unavailable

2. **Manager Agent Error Recovery**
   - Automatic fallback to alternative agents
   - Workflow state preservation and recovery
   - User notification with actionable recovery options

3. **OpenAI Integration Error Handling**
   - Rate limiting with intelligent queuing
   - Model fallback (Llama-3.1-70b → Llama-3.1-8b → Gemma-2-27b → cached responses)
   - Cost optimization with usage tracking

```typescript
interface ErrorHandlingStrategy {
  retryPolicy: {
    maxRetries: number;
    backoffMultiplier: number;
    retryableErrors: string[];
  };
  fallbackOptions: {
    alternativeAgents: string[];
    cachedResponses: boolean;
    userNotification: boolean;
  };
  recoveryActions: {
    saveWorkflowState: boolean;
    notifyUser: boolean;
    logError: boolean;
  };
}
```

## Testing Strategy

### 1. Unit Testing
- Individual agent functionality testing
- Rules engine validation
- OpenAI service mocking and integration testing
- Context management testing

### 2. Integration Testing
- End-to-end workflow testing
- Agent coordination testing
- Error handling and recovery testing
- Performance benchmarking

### 3. Agent-Specific Testing
- User Story Agent: Quality metrics, format compliance, requirement coverage
- Task Agent: Task breakdown accuracy, context utilization, dependency detection
- Test Agent: Test coverage analysis, Gherkin syntax validation, scenario completeness

### 4. Model Compatibility Testing
- Llama and Gemma model response validation
- OpenAI-compatible API endpoint testing
- Performance comparison across different models
- Output quality verification for each model

## Implementation Phases

### Phase 1: Foundation (OpenAI Migration)
- Complete replacement of Genkit with OpenAI SDK
- Configure OpenAI client for Llama and Gemma models
- Implement basic error handling and retry logic
- Remove all Genkit dependencies and flows

### Phase 2: Agent Architecture
- Implement Manager Agent and basic coordination
- Create specialized agents (UserStory, Task, Test)
- Implement shared context management
- Add agent metadata tracking

### Phase 3: Rules Engine
- Design and implement user rules configuration UI
- Create rules validation and application logic
- Integrate rules with all agents
- Add rules persistence and management

### Phase 4: Advanced Features
- Implement workflow optimization
- Add streaming responses for better UX
- Implement advanced error recovery
- Add performance monitoring and analytics

### Phase 5: Enhancement and Optimization
- Fine-tune agent prompts and coordination
- Implement cost optimization strategies
- Add advanced workflow features
- Performance optimization and scaling

## Security and Performance Considerations

### Security
- API key management and rotation
- Input sanitization and validation
- Rate limiting and abuse prevention
- Audit logging for AI operations

### Performance
- Intelligent caching of AI responses
- Parallel agent execution where possible
- Streaming responses for long-running operations
- Resource usage monitoring and optimization

### Cost Management
- Model selection optimization based on task complexity
- Response caching to reduce API calls
- Usage tracking and budget alerts
- Efficient prompt engineering to minimize token usage