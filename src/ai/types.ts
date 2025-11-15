// Core types for the multi-agent system

export interface AgentResponse<T = any> {
  data?: T;
  error?: string;
  agentId: string;
  executionTime: number;
  reasoning?: string;
  success: boolean;
}

export interface AgentInput {
  requirements?: string;
  context?: Record<string, any>;
  model?: string;
  options?: Record<string, any>;
}

export interface WorkflowContext {
  requirements: string;
  userRules: UserRules;
  generatedStories?: UserStory[];
  generatedTasks?: Task[];
  generatedTests?: string;
  workflowId: string;
  metadata?: Record<string, any>;
}

export interface UserRules {
  userStoryRules: UserStoryRules;
  taskRules: TaskRules;
  testRules: TestRules;
  globalPreferences: GlobalPreferences;
}

export interface UserStoryRules {
  template: 'standard' | 'detailed' | 'minimal' | 'custom';
  maxLength: number;
  includeDefinitionOfDone: boolean;
  acceptanceCriteriaFormat: 'gherkin' | 'bullets' | 'numbered';
  priorityScheme: 'moscow' | 'numeric' | 'custom';
  customTemplate?: string;
}

export interface TaskRules {
  granularity: 'fine' | 'medium' | 'coarse';
  estimationFormat: 'hours' | 'story-points' | 'none';
  includeSubtasks: boolean;
  maxTasksPerStory: number;
  taskCategories: string[];
}

export interface PerStoryTaskConfiguration {
  enabled: boolean; // Whether custom configuration is enabled for this story
  maxTasksPerStory?: number;
  taskCategories?: string[];
  granularity?: 'fine' | 'medium' | 'coarse';
  estimationFormat?: 'hours' | 'story-points' | 'none';
  includeSubtasks?: boolean;
}

export interface TestRules {
  coverageLevel: 'basic' | 'comprehensive' | 'exhaustive';
  includeNegativeTests: boolean;
  includeEdgeCases: boolean;
  gherkinStyle: 'standard' | 'verbose' | 'concise';
  testTypes: ('functional' | 'integration' | 'ui' | 'api' | 'security')[];
}

export interface GlobalPreferences {
  preferredModel: string;
  maxRetries: number;
  timeout: number;
}

// Existing data structures from the current system
export interface UserStory {
  id: string;
  title: string;
  description: string;
  acceptanceCriteria: Array<String>;
  tasks: Task[];
  tasksLoading: boolean;
  tasksLoaded: boolean;
  exported: boolean;
  priority?: string;
  estimatedEffort?: number;
  // Hierarchical fields for recursive breakdown
  parentId?: string;
  children: UserStory[];
  level: number; // 0 for root stories, 1+ for sub-stories
  childrenLoading: boolean;
  childrenLoaded: boolean;
  agentMetadata?: {
    generatedBy: string;
    generationTime: Date;
    reasoning?: string;
    confidence: number;
    parentContext?: string; // Context inherited from parent
  };
  appliedRules?: UserStoryRules;
  // Per-story task configuration
  taskConfiguration?: PerStoryTaskConfiguration;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  category?: string;
  estimatedHours?: number;
  dependencies?: string[];
  agentMetadata?: {
    generatedBy: string;
    parentStoryId: string;
    contextUsed: string[];
  };
}

// Agent-specific input interfaces
export interface UserStoryAgentInput extends AgentInput {
  requirements: string;
  storyCount?: number;
  model?: string;
}

export interface UserStoryBreakdownInput extends AgentInput {
  parentStory: UserStory;
  breakdownType: 'sub-stories' | 'tasks';
  count?: number;
  model?: string;
}

export interface SubStoryGenerationInput extends AgentInput {
  parentStory: UserStory;
  count?: number;
  model?: string;
}

export interface TaskAgentInput extends AgentInput {
  userStory: UserStory;
  existingTasks?: Task[];
  model?: string;
}

export interface TestAgentInput extends AgentInput {
  userStory: UserStory;
  tasks?: Task[];
  model?: string;
}

// Agent result interfaces
export interface UserStoryGenerationResult {
  stories: UserStory[];
  reasoning: string;
  confidence: number;
}

export interface UserStoryBreakdownResult {
  subStories?: UserStory[];
  tasks?: Task[];
  reasoning: string;
  confidence: number;
  parentContext: string;
}

export interface SubStoryGenerationResult {
  subStories: UserStory[];
  reasoning: string;
  confidence: number;
  inheritedContext: string;
}

export interface TaskGenerationResult {
  tasks: Task[];
  reasoning: string;
  confidence: number;
  optimizations: string[];
  detectedDependencies: TaskDependency[];
}

export interface TaskDependency {
  taskId: string;
  dependsOn: string[];
  type: 'blocking' | 'related' | 'sequential';
  reason: string;
}

export interface TestGenerationResult {
  bddTests: string;
  testSuites: BddTestSuite[];
  reasoning: string;
  confidence: number;
  coverage: TestCoverage;
  validationResults: GherkinValidationResult;
}

export interface BddTestSuite {
  feature: string;
  description: string;
  scenarios: BddScenario[];
}

export interface BddScenario {
  scenario: string;
  given: string[];
  when: string[];
  then: string[];
  tags?: string[];
  type?: 'functional' | 'integration' | 'ui' | 'api' | 'security';
}

export interface TestCoverage {
  acceptanceCriteriasCovered: number;
  totalAcceptanceCriterias: number;
  coveragePercentage: number;
  uncoveredCriterias: string[];
  testTypesCovered: string[];
}

export interface GherkinValidationResult {
  isValid: boolean;
  syntaxErrors: string[];
  warnings: string[];
  suggestions: string[];
}

// Refinement types
export interface RefinementRequest {
  contentId: string;
  contentType: 'user-story' | 'task';
  instructions: string;
  preserveStructure: boolean;
  propagateToChildren?: boolean;
}

export interface BatchRefinementRequest {
  items: Array<{
    contentId: string;
    contentType: 'user-story' | 'task';
    content: UserStory | Task;
  }>;
  instructions: string;
  preserveStructure: boolean;
  propagateToChildren?: boolean;
  selectiveApplication?: boolean;
}

export interface HierarchicalRefinementRequest {
  rootItem: UserStory;
  instructions: string;
  preserveStructure: boolean;
  propagationDepth?: number; // How many levels deep to propagate
  selectiveApplication?: boolean;
}

export interface RefinementResult<T = UserStory | Task> {
  original: T;
  refined: T;
  changes: ContentChange[];
  confidence: number;
  reasoning: string;
}

export interface BatchRefinementResult {
  results: Array<{
    contentId: string;
    contentType: 'user-story' | 'task';
    result: RefinementResult;
    applied: boolean; // Whether the user chose to apply this refinement
  }>;
  overallConfidence: number;
  reasoning: string;
  executionTime: number;
}

export interface HierarchicalRefinementResult {
  rootResult: RefinementResult<UserStory>;
  childResults: Array<{
    level: number;
    parentId: string;
    result: RefinementResult<UserStory>;
    applied: boolean;
  }>;
  propagationSummary: {
    totalItems: number;
    itemsRefined: number;
    levelsAffected: number;
  };
  overallConfidence: number;
  reasoning: string;
  executionTime: number;
}

export interface RefinementPreview {
  itemId: string;
  itemType: 'user-story' | 'task';
  originalContent: UserStory | Task;
  previewContent: UserStory | Task;
  changes: ContentChange[];
  confidence: number;
  reasoning: string;
  affectedChildren?: RefinementPreview[];
}

export interface ContentChange {
  field: string;
  originalValue: string;
  refinedValue: string;
  changeType: 'addition' | 'modification' | 'removal';
  impact?: 'low' | 'medium' | 'high';
}

export interface RefinementProgress {
  status: 'idle' | 'processing' | 'completed' | 'error' | 'fallback_to_manual';
  progress: number;
  message?: string;
  error?: string;
  currentItem?: string;
  totalItems?: number;
  completedItems?: number;
  attemptsUsed?: number;
  fallbackToManual?: boolean;
}

export interface RefinementRetryResult<T = UserStory | Task> {
  success: boolean;
  data?: T;
  error?: string;
  attemptsUsed: number;
  finalInstructions: string;
  fallbackToManual: boolean;
  validationIssues?: string[];
  suggestions?: string[];
}

export interface InstructionValidation {
  isValid: boolean;
  issues: string[];
  suggestions: string[];
  score: number; // 0-1 quality score
}