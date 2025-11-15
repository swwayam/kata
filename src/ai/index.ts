// Core agent system exports
export type { Agent } from './agent';
export { BaseAgent } from './agent';
export type {
  AgentResponse,
  AgentInput,
  WorkflowContext,
  UserRules,
  UserStoryRules,
  TaskRules,
  TestRules,
  GlobalPreferences,
  UserStory,
  Task,
  UserStoryAgentInput,
  TaskAgentInput
} from './types';

// Specialized agents
export { UserStoryAgent } from './user-story-agent';
export type { UserStoryGenerationResult } from './user-story-agent';

export { TaskAgent } from './task-agent';
export type { TaskGenerationResult, TaskDependency } from './task-agent';

export { TestAgent } from './test-agent';
export type { 
  TestGenerationResult, 
  TestAgentInput,
  BddTestSuite,
  BddScenario,
  TestCoverage,
  GherkinValidationResult
} from './test-agent';

// Manager agent for workflow orchestration
export { ManagerAgent } from './manager-agent';
export type {
  WorkflowPlan,
  WorkflowStep,
  FallbackStrategy,
  WorkflowResult,
  WorkflowExecutionSummary,
  AgentContribution,
  ManagerAgentInput
} from './manager-agent';

// Re-export OpenAI service if it exists
export { OpenAIService } from './openai-service';