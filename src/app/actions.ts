'use server';

import { ManagerAgent } from '@/ai/manager-agent';
import { UserStoryAgent } from '@/ai/user-story-agent';
import { TaskAgent } from '@/ai/task-agent';
import { TestAgent } from '@/ai/test-agent';
import { 
  UserStory, 
  Task, 
  WorkflowContext, 
  UserRules, 
  AgentResponse,
  UserStoryAgentInput,
  TaskAgentInput,
  UserStoryBreakdownInput,
  SubStoryGenerationInput,
  UserStoryBreakdownResult,
  SubStoryGenerationResult,
  RefinementRequest,
  RefinementResult,
  ContentChange,
  BatchRefinementResult,
  HierarchicalRefinementResult,
  RefinementPreview
} from '@/ai/types';
import { WorkflowResult } from '@/ai/manager-agent';
import { errorHandler, ErrorType, RecoveryStrategy } from '@/ai/error-handling';

// Re-export types for backward compatibility
export type { UserStory, Task };

export type ExportToRedmineInput = {
  userStory: UserStory;
  tasks: Task[];
  projectId: string;
  parentId?: string;
  startDate: string;
  endDate: string;
  deliveryStatus: string;
  storyType: string;
};

/**
 * Create default user rules for new users
 */
function createDefaultUserRules(): UserRules {
  return {
    userStoryRules: {
      template: 'standard',
      maxLength: 1000,
      includeDefinitionOfDone: true,
      acceptanceCriteriaFormat: 'bullets',
      priorityScheme: 'moscow'
    },
    taskRules: {
      granularity: 'medium',
      estimationFormat: 'hours',
      includeSubtasks: false,
      maxTasksPerStory: 8,
      taskCategories: ['Development', 'Testing', 'Documentation', 'Design', 'Research']
    },
    testRules: {
      coverageLevel: 'comprehensive',
      includeNegativeTests: true,
      includeEdgeCases: true,
      gherkinStyle: 'standard',
      testTypes: ['functional', 'integration', 'ui']
    },
    globalPreferences: {
      preferredModel: 'gpt-3.5-turbo',
      maxRetries: 2,
      timeout: 60000
    }
  };
}

/**
 * Generate user stories using UserStoryAgent with enhanced error handling
 */
export async function handleGenerateUserStories(
  requirements: string,
  model: string,
  storyCount: number,
  userRules?: UserRules
): Promise<AgentResponse<{ stories: UserStory[] }>> {
  // Enhanced input validation
  if (!requirements || requirements.trim().length < 10) {
    const errorInfo = errorHandler.classifyError(
      new Error('Requirements must be at least 10 characters long'),
      {
        agentId: 'user-story-agent',
        operation: 'input-validation',
        additionalContext: { requirementsLength: requirements?.length || 0 }
      }
    );

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: 'user-story-agent',
      executionTime: 0,
      metadata: {
        errorType: errorInfo.type,
        severity: errorInfo.severity,
        suggestedActions: errorInfo.suggestedActions
      }
    };
  }
  
  try {
    const agent = new UserStoryAgent();
    const rules = userRules || createDefaultUserRules();
    
    const context: WorkflowContext = {
      requirements,
      userRules: rules,
      workflowId: `user-stories-${Date.now()}`
    };

    const input: UserStoryAgentInput = {
      requirements,
      storyCount: storyCount > 0 ? storyCount : undefined,
      model
    };

    // Execute with enhanced error handling and recovery
    let response: AgentResponse<any>;
    try {
      response = await errorHandler.executeWithRetry(
        () => agent.execute(input, context),
        {
          agentId: 'user-story-agent',
          workflowId: context.workflowId,
          operationName: 'generate-user-stories',
          fallbackStrategies: [
            RecoveryStrategy.RETRY,
            RecoveryStrategy.FALLBACK_MODEL,
            RecoveryStrategy.GRACEFUL_DEGRADATION,
            RecoveryStrategy.CACHED_RESPONSE
          ]
        }
      );
    } catch (error) {
      // If error handler throws, create error response
      const errorInfo = errorHandler.classifyError(error, {
        agentId: 'user-story-agent',
        workflowId: context.workflowId,
        operation: 'generate-user-stories'
      });
      
      response = {
        success: false,
        error: errorInfo.userMessage,
        agentId: 'user-story-agent',
        executionTime: 0,
        metadata: {
          errorType: errorInfo.type,
          severity: errorInfo.severity,
          suggestedActions: errorInfo.suggestedActions,
          recoveryStrategies: errorInfo.recoveryStrategies
        }
      };
    }
    
    if (!response.success || !response.data) {
      const errorInfo = errorHandler.classifyError(
        new Error(response.error || 'Failed to generate user stories'),
        {
          agentId: response.agentId,
          workflowId: context.workflowId,
          operation: 'generate-user-stories'
        }
      );

      return {
        success: false,
        error: errorInfo.userMessage,
        agentId: response.agentId,
        executionTime: response.executionTime,
        metadata: {
          errorType: errorInfo.type,
          severity: errorInfo.severity,
          suggestedActions: errorInfo.suggestedActions
        }
      };
    }

    // Cache successful response
    errorHandler.cacheResponse('user-story-agent', 'generate-user-stories', response.data);

    return {
      success: true,
      data: { stories: response.data.stories },
      agentId: response.agentId,
      executionTime: response.executionTime,
      reasoning: response.reasoning
    };
  } catch (error) {
    console.error('Error generating user stories:', error);
    
    const errorInfo = errorHandler.classifyError(error, {
      agentId: 'user-story-agent',
      operation: 'generate-user-stories',
      additionalContext: { model, storyCount, requirementsLength: requirements.length }
    });

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: 'user-story-agent',
      executionTime: 0,
      metadata: {
        errorType: errorInfo.type,
        severity: errorInfo.severity,
        suggestedActions: errorInfo.suggestedActions,
        recoveryStrategies: errorInfo.recoveryStrategies
      }
    };
  }
}

/**
 * Generate tasks using TaskAgent with enhanced error handling and context awareness
 */
export async function handleGenerateTasks(
  userStory: UserStory,
  model: string,
  userRules?: UserRules
): Promise<AgentResponse<{ tasks: Task[] }>> {
  // Enhanced input validation
  if (!userStory || !userStory.title || userStory.title.trim().length < 5) {
    const errorInfo = errorHandler.classifyError(
      new Error('Invalid user story provided - title must be at least 5 characters'),
      {
        agentId: 'task-agent',
        operation: 'input-validation',
        additionalContext: { 
          hasUserStory: !!userStory,
          titleLength: userStory?.title?.length || 0
        }
      }
    );

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: 'task-agent',
      executionTime: 0,
      metadata: {
        errorType: errorInfo.type,
        severity: errorInfo.severity,
        suggestedActions: errorInfo.suggestedActions
      }
    };
  }
  
  try {
    const agent = new TaskAgent();
    const rules = userRules || createDefaultUserRules();
    
    const context: WorkflowContext = {
      requirements: `User Story: ${userStory.title}\n${userStory.description}\n\nAcceptance Criteria: ${userStory.acceptanceCriteria}`,
      userRules: rules,
      workflowId: `tasks-${Date.now()}`,
      generatedStories: [userStory]
    };

    const input: TaskAgentInput = {
      userStory,
      model,
      existingTasks: userStory.tasks || []
    };

    // Execute with enhanced error handling and recovery
    let response: AgentResponse<any>;
    try {
      response = await errorHandler.executeWithRetry(
        () => agent.execute(input, context),
        {
          agentId: 'task-agent',
          workflowId: context.workflowId,
          operationName: 'generate-tasks',
          fallbackStrategies: [
            RecoveryStrategy.RETRY,
            RecoveryStrategy.FALLBACK_MODEL,
            RecoveryStrategy.GRACEFUL_DEGRADATION,
            RecoveryStrategy.CACHED_RESPONSE
          ]
        }
      );
    } catch (error) {
      // If error handler throws, create error response
      const errorInfo = errorHandler.classifyError(error, {
        agentId: 'task-agent',
        workflowId: context.workflowId,
        operation: 'generate-tasks'
      });
      
      response = {
        success: false,
        error: errorInfo.userMessage,
        agentId: 'task-agent',
        executionTime: 0,
        metadata: {
          errorType: errorInfo.type,
          severity: errorInfo.severity,
          suggestedActions: errorInfo.suggestedActions,
          recoveryStrategies: errorInfo.recoveryStrategies
        }
      };
    }
    
    if (!response.success || !response.data) {
      const errorInfo = errorHandler.classifyError(
        new Error(response.error || 'Failed to generate tasks'),
        {
          agentId: response.agentId,
          workflowId: context.workflowId,
          operation: 'generate-tasks'
        }
      );

      return {
        success: false,
        error: errorInfo.userMessage,
        agentId: response.agentId,
        executionTime: response.executionTime,
        metadata: {
          errorType: errorInfo.type,
          severity: errorInfo.severity,
          suggestedActions: errorInfo.suggestedActions
        }
      };
    }

    // Cache successful response
    errorHandler.cacheResponse('task-agent', 'generate-tasks', response.data);

    return {
      success: true,
      data: { tasks: response.data.tasks },
      agentId: response.agentId,
      executionTime: response.executionTime,
      reasoning: response.reasoning
    };
  } catch (error) {
    console.error('Error generating tasks:', error);
    
    const errorInfo = errorHandler.classifyError(error, {
      agentId: 'task-agent',
      operation: 'generate-tasks',
      additionalContext: { 
        model, 
        userStoryId: userStory.id,
        existingTasksCount: userStory.tasks?.length || 0
      }
    });

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: 'task-agent',
      executionTime: 0,
      metadata: {
        errorType: errorInfo.type,
        severity: errorInfo.severity,
        suggestedActions: errorInfo.suggestedActions,
        recoveryStrategies: errorInfo.recoveryStrategies
      }
    };
  }
}

/**
 * Generate BDD tests using TestAgent with enhanced error handling and comprehensive coverage
 */
export async function handleGenerateBddTests(
  userStory: UserStory,
  model: string,
  tasks?: Task[],
  userRules?: UserRules
): Promise<AgentResponse<{ bddTests: string }>> {
  // Enhanced input validation
  if (!userStory || !userStory.title || userStory.title.trim().length < 5) {
    const errorInfo = errorHandler.classifyError(
      new Error('Invalid user story provided - title must be at least 5 characters'),
      {
        agentId: 'test-agent',
        operation: 'input-validation',
        additionalContext: { 
          hasUserStory: !!userStory,
          titleLength: userStory?.title?.length || 0,
          tasksCount: tasks?.length || 0
        }
      }
    );

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: 'test-agent',
      executionTime: 0,
      metadata: {
        errorType: errorInfo.type,
        severity: errorInfo.severity,
        suggestedActions: errorInfo.suggestedActions
      }
    };
  }
  
  try {
    const agent = new TestAgent();
    const rules = userRules || createDefaultUserRules();
    
    const context: WorkflowContext = {
      requirements: `User Story: ${userStory.title}\n${userStory.description}\n\nAcceptance Criteria: ${userStory.acceptanceCriteria}`,
      userRules: rules,
      workflowId: `tests-${Date.now()}`,
      generatedStories: [userStory],
      generatedTasks: tasks || userStory.tasks || []
    };

    const input = {
      userStory,
      tasks: tasks || userStory.tasks || [],
      model
    };

    // Execute with enhanced error handling and recovery
    let response: AgentResponse<any>;
    try {
      response = await errorHandler.executeWithRetry(
        () => agent.execute(input, context),
        {
          agentId: 'test-agent',
          workflowId: context.workflowId,
          operationName: 'generate-bdd-tests',
          fallbackStrategies: [
            RecoveryStrategy.RETRY,
            RecoveryStrategy.FALLBACK_MODEL,
            RecoveryStrategy.GRACEFUL_DEGRADATION,
            RecoveryStrategy.CACHED_RESPONSE
          ]
        }
      );
    } catch (error) {
      // If error handler throws, create error response
      const errorInfo = errorHandler.classifyError(error, {
        agentId: 'test-agent',
        workflowId: context.workflowId,
        operation: 'generate-bdd-tests'
      });
      
      response = {
        success: false,
        error: errorInfo.userMessage,
        agentId: 'test-agent',
        executionTime: 0,
        metadata: {
          errorType: errorInfo.type,
          severity: errorInfo.severity,
          suggestedActions: errorInfo.suggestedActions,
          recoveryStrategies: errorInfo.recoveryStrategies
        }
      };
    }
    
    if (!response.success || !response.data) {
      const errorInfo = errorHandler.classifyError(
        new Error(response.error || 'Failed to generate BDD tests'),
        {
          agentId: response.agentId,
          workflowId: context.workflowId,
          operation: 'generate-bdd-tests'
        }
      );

      return {
        success: false,
        error: errorInfo.userMessage,
        agentId: response.agentId,
        executionTime: response.executionTime,
        metadata: {
          errorType: errorInfo.type,
          severity: errorInfo.severity,
          suggestedActions: errorInfo.suggestedActions
        }
      };
    }

    // Cache successful response
    errorHandler.cacheResponse('test-agent', 'generate-bdd-tests', response.data);

    return {
      success: true,
      data: { bddTests: response.data.bddTests },
      agentId: response.agentId,
      executionTime: response.executionTime,
      reasoning: response.reasoning
    };
  } catch (error) {
    console.error('Error generating BDD tests:', error);
    
    const errorInfo = errorHandler.classifyError(error, {
      agentId: 'test-agent',
      operation: 'generate-bdd-tests',
      additionalContext: { 
        model, 
        userStoryId: userStory.id,
        tasksCount: tasks?.length || userStory.tasks?.length || 0
      }
    });

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: 'test-agent',
      executionTime: 0,
      metadata: {
        errorType: errorInfo.type,
        severity: errorInfo.severity,
        suggestedActions: errorInfo.suggestedActions,
        recoveryStrategies: errorInfo.recoveryStrategies
      }
    };
  }
}

/**
 * Generate complete workflow using Manager Agent orchestration
 */
export async function handleGenerateWorkflow(
  requirements: string,
  model: string,
  userRules?: UserRules
): Promise<AgentResponse<WorkflowResult>> {
  if (!requirements || requirements.trim().length < 10) {
    return {
      success: false,
      error: 'Requirements must be at least 10 characters long.',
      agentId: 'manager-agent',
      executionTime: 0
    };
  }
  
  try {
    const manager = new ManagerAgent();
    const rules = userRules || createDefaultUserRules();
    
    const context: WorkflowContext = {
      requirements,
      userRules: rules,
      workflowId: `workflow-${Date.now()}`
    };

    const result = await manager.orchestrateWorkflow(context);
    
    return {
      success: true,
      data: result,
      agentId: 'manager-agent',
      executionTime: result.executionSummary.totalDuration,
      reasoning: `Orchestrated ${result.executionSummary.agentsUsed.length} agents to complete workflow with ${result.executionSummary.stepsCompleted}/${result.executionSummary.stepsTotal} steps completed`
    };
  } catch (error) {
    console.error('Error generating workflow:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate workflow. Please try again later.',
      agentId: 'manager-agent',
      executionTime: 0
    };
  }
}

/**
 * Generate workflow with streaming progress updates
 */
export async function handleGenerateWorkflowWithStreaming(
  requirements: string,
  model: string,
  userRules?: UserRules
): Promise<Response> {
  if (!requirements || requirements.trim().length < 10) {
    return new Response(
      JSON.stringify({ error: 'Requirements must be at least 10 characters long.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const manager = new ManagerAgent();
    const rules = userRules || createDefaultUserRules();
    
    const context: WorkflowContext = {
      requirements,
      userRules: rules,
      workflowId: `workflow-stream-${Date.now()}`
    };

    const { stream, resultPromise } = await manager.orchestrateWorkflowWithStreaming(context);

    // Return streaming response
    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Cache-Control'
      }
    });
  } catch (error) {
    console.error('Error generating streaming workflow:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Failed to generate streaming workflow. Please try again later.' 
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

/**
 * Get workflow performance insights
 */
export async function handleGetWorkflowInsights(
  workflowType?: string
): Promise<AgentResponse<any>> {
  try {
    const { workflowOptimizer } = await import('@/ai/workflow-optimization');
    const insights = workflowOptimizer.getPerformanceInsights(workflowType);
    
    return {
      success: true,
      data: insights,
      agentId: 'workflow-optimizer',
      executionTime: 0,
      reasoning: `Generated performance insights for ${workflowType || 'all'} workflows`
    };
  } catch (error) {
    console.error('Error getting workflow insights:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to get workflow insights.',
      agentId: 'workflow-optimizer',
      executionTime: 0
    };
  }
}

/**
 * Break down a user story into sub-stories or tasks
 */
export async function handleBreakdownUserStory(
  parentStory: UserStory,
  breakdownType: 'sub-stories' | 'tasks',
  model: string,
  count: number = 3,
  userRules?: UserRules
): Promise<AgentResponse<UserStoryBreakdownResult>> {
  // Enhanced input validation
  if (!parentStory || !parentStory.title || parentStory.title.trim().length < 5) {
    const errorInfo = errorHandler.classifyError(
      new Error('Invalid parent story provided - title must be at least 5 characters'),
      {
        agentId: 'user-story-agent',
        operation: 'input-validation',
        additionalContext: { 
          hasParentStory: !!parentStory,
          titleLength: parentStory?.title?.length || 0,
          breakdownType
        }
      }
    );

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: 'user-story-agent',
      executionTime: 0
    };
  }

  if (count < 1 || count > 10) {
    return {
      success: false,
      error: 'Count must be between 1 and 10',
      agentId: 'user-story-agent',
      executionTime: 0
    };
  }
  
  try {
    const agent = new UserStoryAgent();
    const rules = userRules || createDefaultUserRules();
    
    const context: WorkflowContext = {
      requirements: `Breaking down parent story: ${parentStory.title}\n${parentStory.description}`,
      userRules: rules,
      workflowId: `breakdown-${Date.now()}`,
      generatedStories: [parentStory]
    };

    const input: UserStoryBreakdownInput = {
      parentStory,
      breakdownType,
      count,
      model
    };

    // Execute breakdown with enhanced error handling
    let response: AgentResponse<UserStoryBreakdownResult>;
    try {
      const result = await agent.breakdownStory(
        parentStory,
        breakdownType,
        rules.userStoryRules,
        count,
        model
      );

      response = {
        success: true,
        data: result,
        agentId: 'user-story-agent',
        executionTime: 0,
        reasoning: result.reasoning
      };
    } catch (error) {
      const errorInfo = errorHandler.classifyError(error, {
        agentId: 'user-story-agent',
        workflowId: context.workflowId,
        operation: 'breakdown-story'
      });
      
      response = {
        success: false,
        error: errorInfo.userMessage,
        agentId: 'user-story-agent',
        executionTime: 0
      };
    }
    
    if (!response.success || !response.data) {
      const errorInfo = errorHandler.classifyError(
        new Error(response.error || 'Failed to breakdown user story'),
        {
          agentId: response.agentId,
          workflowId: context.workflowId,
          operation: 'breakdown-story'
        }
      );

      return {
        success: false,
        error: errorInfo.userMessage,
        agentId: response.agentId,
        executionTime: response.executionTime
      };
    }

    return response;
  } catch (error) {
    console.error('Error breaking down user story:', error);
    
    const errorInfo = errorHandler.classifyError(error, {
      agentId: 'user-story-agent',
      operation: 'breakdown-story',
      additionalContext: { 
        model, 
        count, 
        breakdownType,
        parentStoryId: parentStory.id,
        parentLevel: parentStory.level
      }
    });

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: 'user-story-agent',
      executionTime: 0
    };
  }
}

/**
 * Generate sub-stories from a parent story with context inheritance
 */
export async function handleGenerateSubStories(
  parentStory: UserStory,
  model: string,
  count: number = 3,
  userRules?: UserRules
): Promise<AgentResponse<SubStoryGenerationResult>> {
  // Enhanced input validation
  if (!parentStory || !parentStory.title || parentStory.title.trim().length < 5) {
    const errorInfo = errorHandler.classifyError(
      new Error('Invalid parent story provided - title must be at least 5 characters'),
      {
        agentId: 'user-story-agent',
        operation: 'input-validation',
        additionalContext: { 
          hasParentStory: !!parentStory,
          titleLength: parentStory?.title?.length || 0
        }
      }
    );

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: 'user-story-agent',
      executionTime: 0
    };
  }

  if (count < 1 || count > 10) {
    return {
      success: false,
      error: 'Count must be between 1 and 10',
      agentId: 'user-story-agent',
      executionTime: 0
    };
  }
  
  try {
    const agent = new UserStoryAgent();
    const rules = userRules || createDefaultUserRules();
    
    const context: WorkflowContext = {
      requirements: `Generating sub-stories for parent: ${parentStory.title}\n${parentStory.description}`,
      userRules: rules,
      workflowId: `sub-stories-${Date.now()}`,
      generatedStories: [parentStory]
    };

    const input: SubStoryGenerationInput = {
      parentStory,
      count,
      model
    };

    // Execute sub-story generation with enhanced error handling
    let response: AgentResponse<SubStoryGenerationResult>;
    try {
      const result = await agent.generateSubStories(
        parentStory,
        count,
        rules.userStoryRules,
        model
      );

      response = {
        success: true,
        data: result,
        agentId: 'user-story-agent',
        executionTime: 0,
        reasoning: result.reasoning
      };
    } catch (error) {
      const errorInfo = errorHandler.classifyError(error, {
        agentId: 'user-story-agent',
        workflowId: context.workflowId,
        operation: 'generate-sub-stories'
      });
      
      response = {
        success: false,
        error: errorInfo.userMessage,
        agentId: 'user-story-agent',
        executionTime: 0
      };
    }
    
    if (!response.success || !response.data) {
      const errorInfo = errorHandler.classifyError(
        new Error(response.error || 'Failed to generate sub-stories'),
        {
          agentId: response.agentId,
          workflowId: context.workflowId,
          operation: 'generate-sub-stories'
        }
      );

      return {
        success: false,
        error: errorInfo.userMessage,
        agentId: response.agentId,
        executionTime: response.executionTime
      };
    }

    return response;
  } catch (error) {
    console.error('Error generating sub-stories:', error);
    
    const errorInfo = errorHandler.classifyError(error, {
      agentId: 'user-story-agent',
      operation: 'generate-sub-stories',
      additionalContext: { 
        model, 
        count, 
        parentStoryId: parentStory.id,
        parentLevel: parentStory.level
      }
    });

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: 'user-story-agent',
      executionTime: 0
    };
  }
}

/**
 * Retry refinement with modified instructions
 */
export async function handleRetryRefinementWithModifiedInstructions(
  originalContent: UserStory | Task,
  originalInstructions: string,
  errorType: string,
  attempt: number,
  model: string,
  preserveStructure: boolean = true,
  userRules?: UserRules
): Promise<AgentResponse<UserStory | Task>> {
  const startTime = Date.now();
  
  try {
    // Generate modified instructions based on error type
    const modifiedInstructions = errorHandler.generateModifiedInstructions(
      originalInstructions,
      errorType as any,
      attempt
    );

    // Determine content type and call appropriate refinement function
    if ('acceptanceCriteria' in originalContent) {
      // It's a UserStory
      const result = await handleRefineUserStory(
        originalContent as UserStory,
        modifiedInstructions,
        model,
        preserveStructure,
        userRules
      );
      
      return {
        ...result,
        reasoning: `Retry attempt ${attempt} with modified instructions: "${modifiedInstructions}"`
      };
    } else {
      // It's a Task
      const result = await handleRefineTasks(
        [originalContent as Task],
        modifiedInstructions,
        model,
        preserveStructure,
        userRules
      );
      
      if (result.success && result.data && Array.isArray(result.data)) {
        return {
          success: true,
          data: result.data[0],
          agentId: result.agentId,
          executionTime: result.executionTime,
          reasoning: `Retry attempt ${attempt} with modified instructions: "${modifiedInstructions}"`
        };
      } else {
        return {
          ...result,
          reasoning: `Retry attempt ${attempt} failed with modified instructions: "${modifiedInstructions}"`
        };
      }
    }
  } catch (error) {
    console.error('Error retrying refinement with modified instructions:', error);
    
    const errorInfo = errorHandler.classifyError(error, {
      agentId: 'acceptanceCriteria' in originalContent ? 'user-story-agent' : 'task-agent',
      operation: 'retry-refinement-with-modified-instructions',
      additionalContext: { 
        model, 
        preserveStructure,
        attempt,
        originalInstructionsLength: originalInstructions.length
      }
    });

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: 'acceptanceCriteria' in originalContent ? 'user-story-agent' : 'task-agent',
      executionTime: Date.now() - startTime,
      metadata: {
        errorType: errorInfo.type,
        severity: errorInfo.severity,
        suggestedActions: errorInfo.suggestedActions
      }
    };
  }
}

/**
 * Validate refinement instructions quality
 */
export async function handleValidateRefinementInstructions(
  instructions: string
): Promise<AgentResponse<{
  isValid: boolean;
  issues: string[];
  suggestions: string[];
  score: number;
}>> {
  try {
    const validation = errorHandler.validateRefinementInstructions(instructions);
    
    return {
      success: true,
      data: validation,
      agentId: 'instruction-validator',
      executionTime: 0,
      reasoning: `Validated refinement instructions with score: ${validation.score.toFixed(2)}`
    };
  } catch (error) {
    console.error('Error validating refinement instructions:', error);
    
    return {
      success: false,
      error: 'Failed to validate refinement instructions',
      agentId: 'instruction-validator',
      executionTime: 0
    };
  }
}

/**
 * Batch refine multiple user stories with consistent instructions
 */
export async function handleBatchRefineUserStories(
  stories: UserStory[],
  instructions: string,
  model: string,
  preserveStructure: boolean = true,
  userRules?: UserRules
): Promise<AgentResponse<BatchRefinementResult>> {
  const startTime = Date.now();

  // Enhanced input validation
  if (!stories || stories.length === 0) {
    return {
      success: false,
      error: 'No stories provided for batch refinement',
      agentId: 'user-story-agent',
      executionTime: 0
    };
  }

  if (!instructions || instructions.trim().length < 5) {
    return {
      success: false,
      error: 'Refinement instructions must be at least 5 characters long',
      agentId: 'user-story-agent',
      executionTime: 0
    };
  }

  try {
    const agent = new UserStoryAgent();
    const rules = userRules || createDefaultUserRules();

    // Perform batch refinement
    const refinementResults = await agent.refineBatchStories(
      stories,
      instructions,
      preserveStructure,
      rules.userStoryRules,
      model
    );

    // Calculate overall confidence
    const overallConfidence = refinementResults.reduce((sum, result) => sum + result.confidence, 0) / refinementResults.length;

    // Create batch refinement result
    const batchResult: BatchRefinementResult = {
      results: refinementResults.map(result => ({
        contentId: result.original.id,
        contentType: 'user-story',
        result,
        applied: false // Initially not applied, user will choose
      })),
      overallConfidence,
      reasoning: `Applied batch refinement to ${stories.length} user stories with instructions: "${instructions}"`,
      executionTime: Date.now() - startTime
    };

    return {
      success: true,
      data: batchResult,
      agentId: 'user-story-agent',
      executionTime: Date.now() - startTime,
      reasoning: batchResult.reasoning
    };
  } catch (error) {
    console.error('Error in batch refine user stories:', error);
    
    const errorInfo = errorHandler.classifyError(error, {
      agentId: 'user-story-agent',
      operation: 'batch-refine-user-stories',
      additionalContext: { 
        model, 
        preserveStructure,
        storiesCount: stories.length,
        instructionsLength: instructions.length
      }
    });

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: 'user-story-agent',
      executionTime: Date.now() - startTime,
      metadata: {
        errorType: errorInfo.type,
        severity: errorInfo.severity,
        suggestedActions: errorInfo.suggestedActions
      }
    };
  }
}

/**
 * Batch refine multiple tasks with consistent instructions
 */
export async function handleBatchRefineTasks(
  tasks: Task[],
  instructions: string,
  model: string,
  preserveStructure: boolean = true,
  userRules?: UserRules
): Promise<AgentResponse<BatchRefinementResult>> {
  const startTime = Date.now();

  // Enhanced input validation
  if (!tasks || tasks.length === 0) {
    return {
      success: false,
      error: 'No tasks provided for batch refinement',
      agentId: 'task-agent',
      executionTime: 0
    };
  }

  if (!instructions || instructions.trim().length < 5) {
    return {
      success: false,
      error: 'Refinement instructions must be at least 5 characters long',
      agentId: 'task-agent',
      executionTime: 0
    };
  }

  try {
    const agent = new TaskAgent();
    const rules = userRules || createDefaultUserRules();

    // Perform batch refinement
    const refinementResults = await agent.refineBatchTasks(
      tasks,
      instructions,
      preserveStructure,
      rules.taskRules,
      model
    );

    // Calculate overall confidence
    const overallConfidence = refinementResults.reduce((sum, result) => sum + result.confidence, 0) / refinementResults.length;

    // Create batch refinement result
    const batchResult: BatchRefinementResult = {
      results: refinementResults.map(result => ({
        contentId: result.original.id,
        contentType: 'task',
        result,
        applied: false // Initially not applied, user will choose
      })),
      overallConfidence,
      reasoning: `Applied batch refinement to ${tasks.length} tasks with instructions: "${instructions}"`,
      executionTime: Date.now() - startTime
    };

    return {
      success: true,
      data: batchResult,
      agentId: 'task-agent',
      executionTime: Date.now() - startTime,
      reasoning: batchResult.reasoning
    };
  } catch (error) {
    console.error('Error in batch refine tasks:', error);
    
    const errorInfo = errorHandler.classifyError(error, {
      agentId: 'task-agent',
      operation: 'batch-refine-tasks',
      additionalContext: { 
        model, 
        preserveStructure,
        tasksCount: tasks.length,
        instructionsLength: instructions.length
      }
    });

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: 'task-agent',
      executionTime: Date.now() - startTime,
      metadata: {
        errorType: errorInfo.type,
        severity: errorInfo.severity,
        suggestedActions: errorInfo.suggestedActions
      }
    };
  }
}

/**
 * Refine a user story with hierarchical propagation to children
 */
export async function handleHierarchicalRefineUserStory(
  rootStory: UserStory,
  instructions: string,
  model: string,
  preserveStructure: boolean = true,
  propagationDepth: number = -1,
  userRules?: UserRules
): Promise<AgentResponse<HierarchicalRefinementResult>> {
  const startTime = Date.now();

  // Enhanced input validation
  if (!rootStory || !rootStory.title || rootStory.title.trim().length < 5) {
    return {
      success: false,
      error: 'Invalid root story provided - title must be at least 5 characters',
      agentId: 'user-story-agent',
      executionTime: 0
    };
  }

  if (!instructions || instructions.trim().length < 5) {
    return {
      success: false,
      error: 'Refinement instructions must be at least 5 characters long',
      agentId: 'user-story-agent',
      executionTime: 0
    };
  }

  try {
    const agent = new UserStoryAgent();
    const rules = userRules || createDefaultUserRules();

    // Perform hierarchical refinement
    const hierarchicalResult = await agent.refineStoryWithHierarchicalPropagation(
      rootStory,
      instructions,
      preserveStructure,
      propagationDepth,
      rules.userStoryRules,
      model
    );

    // Calculate propagation summary
    const totalItems = 1 + hierarchicalResult.childResults.length;
    const itemsRefined = hierarchicalResult.childResults.filter(child => child.result.confidence > 0).length + 1;
    const levelsAffected = Math.max(1, ...hierarchicalResult.childResults.map(child => child.level));

    // Calculate overall confidence
    const allResults = [hierarchicalResult.rootResult, ...hierarchicalResult.childResults.map(child => child.result)];
    const overallConfidence = allResults.reduce((sum, result) => sum + result.confidence, 0) / allResults.length;

    // Create hierarchical refinement result
    const result: HierarchicalRefinementResult = {
      rootResult: hierarchicalResult.rootResult,
      childResults: hierarchicalResult.childResults.map(child => ({
        ...child,
        applied: false // Initially not applied, user will choose
      })),
      propagationSummary: {
        totalItems,
        itemsRefined,
        levelsAffected
      },
      overallConfidence,
      reasoning: `Applied hierarchical refinement to root story and ${hierarchicalResult.childResults.length} child stories with instructions: "${instructions}"`,
      executionTime: Date.now() - startTime
    };

    return {
      success: true,
      data: result,
      agentId: 'user-story-agent',
      executionTime: Date.now() - startTime,
      reasoning: result.reasoning
    };
  } catch (error) {
    console.error('Error in hierarchical refine user story:', error);
    
    const errorInfo = errorHandler.classifyError(error, {
      agentId: 'user-story-agent',
      operation: 'hierarchical-refine-user-story',
      additionalContext: { 
        model, 
        preserveStructure,
        propagationDepth,
        rootStoryId: rootStory.id,
        childrenCount: rootStory.children?.length || 0,
        instructionsLength: instructions.length
      }
    });

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: 'user-story-agent',
      executionTime: Date.now() - startTime,
      metadata: {
        errorType: errorInfo.type,
        severity: errorInfo.severity,
        suggestedActions: errorInfo.suggestedActions
      }
    };
  }
}

/**
 * Generate refinement preview for hierarchical changes
 */
export async function handleGenerateRefinementPreview(
  content: UserStory | Task | UserStory[],
  instructions: string,
  model: string,
  preserveStructure: boolean = true,
  includeChildren: boolean = false,
  userRules?: UserRules
): Promise<AgentResponse<RefinementPreview | RefinementPreview[]>> {
  const startTime = Date.now();

  // Enhanced input validation
  if (!content) {
    return {
      success: false,
      error: 'No content provided for refinement preview',
      agentId: 'refinement-preview-agent',
      executionTime: 0
    };
  }

  if (!instructions || instructions.trim().length < 5) {
    return {
      success: false,
      error: 'Refinement instructions must be at least 5 characters long',
      agentId: 'refinement-preview-agent',
      executionTime: 0
    };
  }

  try {
    const rules = userRules || createDefaultUserRules();

    // Handle different content types
    if (Array.isArray(content)) {
      // Multiple items (batch preview)
      const isUserStories = content.length > 0 && 'acceptanceCriteria' in content[0];
      
      if (isUserStories) {
        const agent = new UserStoryAgent();
        const previews: RefinementPreview[] = [];
        
        for (const story of content as UserStory[]) {
          const preview = await agent.generateRefinementPreview(
            story,
            instructions,
            preserveStructure,
            includeChildren,
            rules.userStoryRules,
            model
          );
          previews.push(preview);
        }

        return {
          success: true,
          data: previews,
          agentId: 'user-story-agent',
          executionTime: Date.now() - startTime,
          reasoning: `Generated refinement preview for ${content.length} user stories`
        };
      } else {
        const agent = new TaskAgent();
        const previews = await agent.generateRefinementPreview(
          content as Task[],
          instructions,
          preserveStructure,
          rules.taskRules,
          model
        );

        return {
          success: true,
          data: previews,
          agentId: 'task-agent',
          executionTime: Date.now() - startTime,
          reasoning: `Generated refinement preview for ${content.length} tasks`
        };
      }
    } else {
      // Single item
      const isUserStory = 'acceptanceCriteria' in content;
      
      if (isUserStory) {
        const agent = new UserStoryAgent();
        const preview = await agent.generateRefinementPreview(
          content as UserStory,
          instructions,
          preserveStructure,
          includeChildren,
          rules.userStoryRules,
          model
        );

        return {
          success: true,
          data: preview,
          agentId: 'user-story-agent',
          executionTime: Date.now() - startTime,
          reasoning: `Generated refinement preview for user story: "${(content as UserStory).title}"`
        };
      } else {
        const agent = new TaskAgent();
        const previews = await agent.generateRefinementPreview(
          [content as Task],
          instructions,
          preserveStructure,
          rules.taskRules,
          model
        );

        return {
          success: true,
          data: previews[0],
          agentId: 'task-agent',
          executionTime: Date.now() - startTime,
          reasoning: `Generated refinement preview for task: "${(content as Task).title}"`
        };
      }
    }
  } catch (error) {
    console.error('Error generating refinement preview:', error);
    
    const errorInfo = errorHandler.classifyError(error, {
      agentId: 'refinement-preview-agent',
      operation: 'generate-refinement-preview',
      additionalContext: { 
        model, 
        preserveStructure,
        includeChildren,
        contentType: Array.isArray(content) ? 'array' : (('acceptanceCriteria' in content) ? 'user-story' : 'task'),
        instructionsLength: instructions.length
      }
    });

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: 'refinement-preview-agent',
      executionTime: Date.now() - startTime,
      metadata: {
        errorType: errorInfo.type,
        severity: errorInfo.severity,
        suggestedActions: errorInfo.suggestedActions
      }
    };
  }
}

/**
 * Get manual editing fallback suggestions
 */
export async function handleGetManualEditingFallback(
  content: UserStory | Task,
  failedInstructions: string,
  errorType: string
): Promise<AgentResponse<{
  suggestions: string[];
  editableFields: string[];
  preservationTips: string[];
}>> {
  try {
    const isUserStory = 'acceptanceCriteria' in content;
    
    const suggestions: string[] = [];
    const editableFields: string[] = [];
    const preservationTips: string[] = [];

    // Generate suggestions based on error type
    switch (errorType) {
      case 'instruction_quality_error':
        suggestions.push(
          'Consider breaking down your changes into smaller, specific edits',
          'Focus on one aspect at a time (e.g., just the title, or just the description)',
          'Use the manual editor to make precise changes'
        );
        break;
        
      case 'content_preservation_error':
        suggestions.push(
          'Make minimal changes to preserve the original structure',
          'Edit text content without changing the overall format',
          'Keep the same number of sections and bullet points'
        );
        preservationTips.push(
          'Maintain the same paragraph structure',
          'Keep bullet points and numbering intact',
          'Preserve the original tone and style'
        );
        break;
        
      case 'refinement_error':
        suggestions.push(
          'Try making the changes manually with more control',
          'Edit specific sections rather than the entire content',
          'Use simpler language and clearer structure'
        );
        break;
        
      default:
        suggestions.push(
          'Use the manual editor for precise control',
          'Make incremental changes and test each one',
          'Consider simplifying the content structure'
        );
    }

    // Define editable fields based on content type
    if (isUserStory) {
      editableFields.push('title', 'description', 'acceptanceCriteria', 'priority');
      preservationTips.push(
        'Keep the user story format: "As a [user], I want [goal], so that [benefit]"',
        'Maintain clear acceptance criteria structure',
        'Preserve the priority and effort estimates'
      );
    } else {
      editableFields.push('title', 'description', 'category', 'estimatedHours');
      preservationTips.push(
        'Keep task descriptions actionable and specific',
        'Maintain the task category and time estimates',
        'Preserve any dependencies or relationships'
      );
    }

    return {
      success: true,
      data: {
        suggestions,
        editableFields,
        preservationTips
      },
      agentId: 'manual-editing-helper',
      executionTime: 0,
      reasoning: `Generated manual editing fallback suggestions for ${isUserStory ? 'user story' : 'task'} due to ${errorType}`
    };
  } catch (error) {
    console.error('Error generating manual editing fallback:', error);
    
    return {
      success: false,
      error: 'Failed to generate manual editing suggestions',
      agentId: 'manual-editing-helper',
      executionTime: 0
    };
  }
}

/**
 * Export user story and tasks to Redmine (maintains existing functionality)
 */
export async function handleExportToRedmine(
  input: ExportToRedmineInput
): Promise<{ issue?: object; error?: string }> {
  try {
    const { userStory, tasks, projectId, parentId, startDate, endDate, deliveryStatus, storyType } = input;

    let description = `*Description*\n${userStory.description}\n\n*Acceptance Criteria*\n${userStory.acceptanceCriteria}`;

    // Include agent metadata if available
    if (userStory.agentMetadata) {
      description += `\n\n*Generated by*\n${userStory.agentMetadata.generatedBy} (Confidence: ${Math.round(userStory.agentMetadata.confidence * 100)}%)`;
    }

    const issuePayload: any = {
      issue: {
        project_id: projectId,
        subject: userStory.title,
        description: description,
        start_date: startDate,
        due_date: endDate,
        tracker_id: 5,
        custom_fields: [
          { "value": deliveryStatus, "name": "Delivery Status", "id": 706 },
          { "value": storyType, "name": "Requirements", "id": 796 }
        ]
      }
    };

    if (parentId) {
      const parentIdNum = parseInt(parentId, 10);
      if (!isNaN(parentIdNum)) {
        issuePayload.issue.parent_issue_id = parentIdNum;
      }
    }

    const redmineResponse = await fetch('https://kap01.kpit.com/kap/issues.json', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Redmine-API-Key': process.env.REDMINE_API_KEY || '',
      },
      body: JSON.stringify(issuePayload),
    });

    console.log(redmineResponse);
    

    if (!redmineResponse.ok) {
      const errorData = await redmineResponse.json();
      return { error: `Redmine API Error: ${errorData.errors.join(', ')}` };
    }

    const data = await redmineResponse.json();
    const userstoryID = data.issue.id;

    const taskPayload: any = {
      issue: {
        project_id: projectId,
        parent_issue_id: userstoryID,
        subject: userStory.title,
        description: description,
        tracker_id: 6,
      }
    };

    for (let task of tasks) {
      taskPayload.issue.subject = task.title;
      taskPayload.issue.description = task.description;
      
      // Include task metadata if available
      if (task.agentMetadata) {
        taskPayload.issue.description += `\n\nGenerated by: ${task.agentMetadata.generatedBy}`;
        if (task.category) {
          taskPayload.issue.description += `\nCategory: ${task.category}`;
        }
        if (task.estimatedHours) {
          taskPayload.issue.description += `\nEstimated Hours: ${task.estimatedHours}`;
        }
      }
      
      const redmineResponse = await fetch('https://kap01.kpit.com/kap/issues.json', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Redmine-API-Key': process.env.REDMINE_API_KEY || '',
        },
        body: JSON.stringify(taskPayload),
      });

      if (!redmineResponse.ok) {
        const errorData = await redmineResponse.json();
        return { error: `Redmine API Error: ${errorData.errors.join(', ')}` };
      }
    }

    return { issue: issuePayload }

  } catch (e) {
    console.error('Error formatting data for Redmine:', e);
    return {
      error: 'Failed to prepare data for Redmine export. Please check the inputs.',
    };
  }
}

/**
 * Refine a user story with specific instructions and enhanced error handling
 */
export async function handleRefineUserStory(
  story: UserStory,
  refinementInstructions: string,
  model: string,
  preserveStructure: boolean = true,
  userRules?: UserRules
): Promise<AgentResponse<UserStory & { fallbackToManual?: boolean; attemptsUsed?: number; validationIssues?: string[] }>> {
  // Input validation
  if (!story || !story.title || story.title.trim().length < 5) {
    const errorInfo = errorHandler.classifyError(
      new Error('Invalid user story provided - title must be at least 5 characters'),
      {
        agentId: 'user-story-agent',
        operation: 'input-validation',
        additionalContext: { 
          hasStory: !!story,
          titleLength: story?.title?.length || 0
        }
      }
    );

    return {
      success: false,
      error: errorInfo.userMessage,
      agentId: 'user-story-agent',
      executionTime: 0,
      metadata: {
        errorType: errorInfo.type,
        severity: errorInfo.severity,
        suggestedActions: errorInfo.suggestedActions
      }
    };
  }

  // Validate refinement instructions
  const instructionValidation = errorHandler.validateRefinementInstructions(refinementInstructions);
  if (!instructionValidation.isValid && instructionValidation.score < 0.3) {
    return {
      success: false,
      error: `Refinement instructions need improvement: ${instructionValidation.issues.join(', ')}`,
      agentId: 'user-story-agent',
      executionTime: 0,
      metadata: {
        errorType: 'instruction_quality_error',
        validationScore: instructionValidation.score,
        issues: instructionValidation.issues,
        suggestions: instructionValidation.suggestions,
        fallbackToManual: true
      }
    };
  }

  const startTime = Date.now();
  const agent = new UserStoryAgent();
  const rules = userRules || createDefaultUserRules();
  
  // Execute refinement with enhanced error handling and retry
  const result = await errorHandler.executeRefinementWithRetry(
    async (instructions: string) => {
      return await agent.refineStory(
        story,
        instructions,
        preserveStructure,
        rules.userStoryRules,
        model
      );
    },
    refinementInstructions,
    {
      agentId: 'user-story-agent',
      workflowId: `refine-story-${story.id}-${Date.now()}`,
      operationName: 'refine-user-story',
      contentType: 'user-story',
      contentId: story.id
    }
  );

  const executionTime = Date.now() - startTime;

  if (result.success && result.data) {
    return {
      ...result,
      agentId: 'user-story-agent',
      executionTime,
      reasoning: `Refined user story "${story.title}" with instructions: "${result.finalInstructions}" (${result.attemptsUsed} attempts)`
    };
  } else {
    return {
      success: false,
      error: result.error?.userMessage || 'Failed to refine user story',
      agentId: 'user-story-agent',
      executionTime,
      metadata: {
        errorType: result.error?.type,
        severity: result.error?.severity,
        suggestedActions: result.error?.suggestedActions,
        attemptsUsed: result.attemptsUsed,
        fallbackToManual: result.fallbackToManual,
        finalInstructions: result.finalInstructions,
        validationIssues: instructionValidation.issues.length > 0 ? instructionValidation.issues : undefined
      }
    };
  }
}
