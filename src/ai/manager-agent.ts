import { BaseAgent, Agent } from './agent';
import { 
    AgentInput, 
    AgentResponse, 
    WorkflowContext, 
    UserRules, 
    UserStory, 
    Task,
    UserStoryAgentInput,
    TaskAgentInput,
    TestAgentInput
} from './types';
import { UserStoryAgent } from './user-story-agent';
import { TaskAgent } from './task-agent';
import { TestAgent } from './test-agent';
import { workflowStreamManager, WorkflowStreamManager, AgentReasoningUpdate } from './workflow-stream';
import { agentReasoningTracker, AgentReasoningTracker } from './agent-reasoning';
import { workflowOptimizer, WorkflowOptimizer, PerformanceMonitor } from './workflow-optimization';
import { ErrorType, RecoveryStrategy, errorHandler } from './error-handling';

export interface WorkflowPlan {
    steps: WorkflowStep[];
    estimatedDuration: number;
    requiredAgents: string[];
    fallbackStrategies: FallbackStrategy[];
}

export interface WorkflowStep {
    id: string;
    agentId: string;
    description: string;
    input: AgentInput;
    dependencies: string[];
    estimatedDuration: number;
    status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
    result?: AgentResponse;
}

export interface FallbackStrategy {
    triggerCondition: 'agent_failure' | 'timeout' | 'low_confidence' | 'validation_error';
    action: 'retry' | 'use_alternative_agent' | 'skip_step' | 'use_cached_result';
    parameters: Record<string, any>;
}

export interface WorkflowResult {
    workflowId: string;
    status: 'completed' | 'failed' | 'partial';
    results: {
        userStories?: UserStory[];
        tasks?: Task[];
        bddTests?: string;
    };
    executionSummary: WorkflowExecutionSummary;
    agentContributions: AgentContribution[];
}

export interface WorkflowExecutionSummary {
    totalDuration: number;
    stepsCompleted: number;
    stepsTotal: number;
    agentsUsed: string[];
    fallbacksTriggered: number;
    overallConfidence: number;
}

export interface AgentContribution {
    agentId: string;
    agentName: string;
    contribution: string;
    executionTime: number;
    confidence: number;
    status: 'success' | 'failed' | 'fallback';
}

export interface ManagerAgentInput extends AgentInput {
    workflowType: 'user_stories_only' | 'full_workflow' | 'tasks_only' | 'tests_only';
    storyCount?: number;
    userStory?: UserStory;
    tasks?: Task[];
}

/**
 * Manager Agent that orchestrates specialized agents and coordinates workflows
 */
export class ManagerAgent extends BaseAgent {
    private userStoryAgent: UserStoryAgent;
    private taskAgent: TaskAgent;
    private testAgent: TestAgent;
    private availableAgents: Map<string, Agent>;
    private streamManager: WorkflowStreamManager;
    private reasoningTracker: AgentReasoningTracker;
    private optimizer: WorkflowOptimizer;
    private performanceMonitors = new Map<string, PerformanceMonitor>();

    constructor() {
        super(
            'manager-agent',
            'Workflow Manager Agent',
            ['workflow-orchestration', 'agent-coordination', 'error-recovery', 'workflow-planning', 'streaming', 'optimization']
        );

        // Initialize specialized agents
        this.userStoryAgent = new UserStoryAgent();
        this.taskAgent = new TaskAgent();
        this.testAgent = new TestAgent();

        // Create agent registry
        this.availableAgents = new Map<string, Agent>([
            [this.userStoryAgent.id, this.userStoryAgent],
            [this.taskAgent.id, this.taskAgent],
            [this.testAgent.id, this.testAgent]
        ]);

        // Initialize advanced workflow features
        this.streamManager = workflowStreamManager;
        this.reasoningTracker = agentReasoningTracker;
        this.optimizer = workflowOptimizer;
    }

    /**
     * Execute workflow orchestration with comprehensive error handling
     */
    async execute(input: AgentInput, context: WorkflowContext): Promise<AgentResponse<WorkflowResult>> {
        // Validate input and context with enhanced error reporting
        const validationError = this.validateInputWithErrorHandling(input, context);
        if (validationError) {
            return validationError;
        }

        return this.executeWithErrorHandling(
            async () => {
                const managerInput = input as ManagerAgentInput;

                // Apply user rules to modify input
                const modifiedInput = this.applyRules(context.userRules, managerInput) as ManagerAgentInput;

                // Create workflow plan
                const workflowPlan = await this.createWorkflowPlan(modifiedInput, context);

                // Execute workflow with enhanced error handling
                const result = await this.executeWorkflowWithErrorHandling(workflowPlan, context);

                return result;
            },
            context,
            'workflow-orchestration',
            [
                RecoveryStrategy.RETRY,
                RecoveryStrategy.GRACEFUL_DEGRADATION,
                RecoveryStrategy.CACHED_RESPONSE
            ]
        );
    }

    /**
     * Orchestrate a complete workflow with multiple agents
     */
    async orchestrateWorkflow(context: WorkflowContext): Promise<WorkflowResult> {
        const workflowInput: ManagerAgentInput = {
            workflowType: 'full_workflow',
            requirements: context.requirements
        };

        const response = await this.execute(workflowInput, context);
        
        if (!response.success || !response.data) {
            throw new Error(response.error || 'Workflow orchestration failed');
        }

        return response.data;
    }

    /**
     * Orchestrate workflow with streaming progress updates
     */
    async orchestrateWorkflowWithStreaming(context: WorkflowContext): Promise<{
        stream: ReadableStream<string>;
        resultPromise: Promise<WorkflowResult>;
    }> {
        const workflowInput: ManagerAgentInput = {
            workflowType: 'full_workflow',
            requirements: context.requirements
        };

        // Create workflow plan and optimize it
        const basePlan = await this.createWorkflowPlan(workflowInput, context);
        const optimizedPlan = this.optimizer.optimizeWorkflow(basePlan, context);

        // Create streaming workflow
        const stream = this.streamManager.createWorkflowStream(context.workflowId, optimizedPlan.optimizedPlan.steps.length);

        // Start performance monitoring
        const performanceMonitor = this.optimizer.startPerformanceMonitoring(context.workflowId, 'full_workflow');
        this.performanceMonitors.set(context.workflowId, performanceMonitor);

        // Execute workflow with streaming updates
        const resultPromise = this.executeWorkflowWithStreaming(optimizedPlan.optimizedPlan, context, performanceMonitor);

        return { stream, resultPromise };
    }

    /**
     * Execute workflow with streaming progress updates
     */
    private async executeWorkflowWithStreaming(
        plan: WorkflowPlan, 
        context: WorkflowContext,
        performanceMonitor: PerformanceMonitor
    ): Promise<WorkflowResult> {
        const startTime = Date.now();
        const workflowId = context.workflowId;
        const agentContributions: AgentContribution[] = [];
        const results: WorkflowResult['results'] = {};
        let fallbacksTriggered = 0;

        // Start reasoning session for manager agent
        const reasoningSessionId = this.reasoningTracker.startReasoningSession(
            this.id, 
            workflowId, 
            'Orchestrate full workflow with streaming updates'
        );

        try {
            // Update progress to running
            this.streamManager.updateProgress(workflowId, {
                status: 'running',
                currentStep: 'Starting workflow execution...'
            });

            // Execute steps with streaming updates
            const executedSteps = new Set<string>();
            const stepResults = new Map<string, AgentResponse>();

            for (const step of plan.steps) {
                // Check dependencies
                const dependenciesSatisfied = step.dependencies.every(depId => executedSteps.has(depId));
                
                if (!dependenciesSatisfied) {
                    step.status = 'skipped';
                    continue;
                }

                // Start step with streaming update
                this.streamManager.startStep(workflowId, step.id, step.description, step.agentId, step.estimatedDuration);
                performanceMonitor.recordStepStart(step.id, step.agentId);

                // Add reasoning step
                this.reasoningTracker.addReasoningStep(
                    this.id,
                    'analysis',
                    `Starting step: ${step.description}`,
                    step.input,
                    null,
                    `Executing ${step.description} using ${step.agentId}`,
                    0.8
                );

                step.status = 'running';

                try {
                    // Get the agent for this step
                    const agent = this.availableAgents.get(step.agentId);
                    if (!agent) {
                        throw new Error(`Agent ${step.agentId} not found`);
                    }

                    // Start reasoning session for the agent
                    const agentReasoningSession = this.reasoningTracker.startReasoningSession(
                        agent.id,
                        workflowId,
                        step.description
                    );

                    // Prepare context with previous step results
                    const stepContext = this.prepareStepContext(context, stepResults, step);

                    // Execute the agent with progress updates
                    const stepStartTime = Date.now();
                    
                    // Send agent reasoning update
                    const reasoningUpdate: AgentReasoningUpdate = {
                        agentId: agent.id,
                        agentName: agent.name,
                        reasoning: `Starting execution of ${step.description}`,
                        confidence: 0.7,
                        decision: `Using ${step.agentId} for this task`,
                        alternatives: ['Manual processing', 'Alternative agent'],
                        context: { stepId: step.id, dependencies: step.dependencies }
                    };
                    this.streamManager.sendAgentReasoning(workflowId, reasoningUpdate);

                    // Update step progress periodically
                    const progressInterval = setInterval(() => {
                        const elapsed = Date.now() - stepStartTime;
                        const progress = Math.min(90, (elapsed / step.estimatedDuration) * 100);
                        this.streamManager.updateStepProgress(
                            workflowId, 
                            step.id, 
                            progress,
                            this.reasoningTracker.generateReasoningSummary(agent.id)
                        );
                    }, 2000);

                    // Execute the agent
                    const response = await agent.execute(step.input, stepContext);
                    clearInterval(progressInterval);

                    const stepExecutionTime = Date.now() - stepStartTime;
                    performanceMonitor.recordStepEnd(step.id, response.success, response.data);

                    // Complete agent reasoning session
                    const agentExplanation = this.reasoningTracker.completeReasoningSession(agent.id, response.data);

                    if (response && response.success && response.data) {
                        step.status = 'completed';
                        step.result = response;
                        stepResults.set(step.id, response);
                        executedSteps.add(step.id);

                        // Store results
                        this.storeStepResults(results, step.agentId, response.data);

                        // Complete step with streaming update
                        this.streamManager.completeStep(workflowId, step.id, response.data);

                        // Record agent contribution with explanation
                        agentContributions.push({
                            agentId: agent.id,
                            agentName: agent.name,
                            contribution: agentExplanation?.approach || response.reasoning || `Completed ${step.description}`,
                            executionTime: stepExecutionTime,
                            confidence: this.extractConfidence(response.data),
                            status: 'success'
                        });

                        // Send detailed reasoning update
                        if (agentExplanation) {
                            this.streamManager.sendAgentReasoning(workflowId, {
                                agentId: agent.id,
                                agentName: agent.name,
                                reasoning: agentExplanation.approach,
                                confidence: agentExplanation.performanceMetrics.confidenceScore,
                                decision: agentExplanation.keyDecisions[0]?.answer || 'Task completed successfully',
                                alternatives: agentExplanation.keyDecisions[0]?.alternatives.map(alt => alt.option) || [],
                                context: {
                                    executionTime: stepExecutionTime,
                                    qualityScore: agentExplanation.performanceMetrics.qualityScore,
                                    recommendations: agentExplanation.recommendations
                                }
                            });
                        }

                    } else {
                        // Handle step failure with advanced error recovery
                        const fallbackResult = await this.handleStepFailureWithReasoning(
                            step, agent, context, plan.fallbackStrategies, workflowId
                        );
                        
                        if (fallbackResult && fallbackResult.success) {
                            fallbacksTriggered++;
                            step.status = 'completed';
                            step.result = fallbackResult;
                            stepResults.set(step.id, fallbackResult);
                            executedSteps.add(step.id);

                            this.storeStepResults(results, step.agentId, fallbackResult.data);
                            this.streamManager.completeStep(workflowId, step.id, fallbackResult.data);

                            agentContributions.push({
                                agentId: agent.id,
                                agentName: agent.name,
                                contribution: `Completed ${step.description} with fallback strategy`,
                                executionTime: stepExecutionTime,
                                confidence: this.extractConfidence(fallbackResult.data),
                                status: 'fallback'
                            });
                        } else {
                            step.status = 'failed';
                            this.streamManager.handleError(workflowId, response.error || 'Step execution failed', step.id);
                            
                            agentContributions.push({
                                agentId: agent.id,
                                agentName: agent.name,
                                contribution: `Failed to complete ${step.description}`,
                                executionTime: stepExecutionTime,
                                confidence: 0,
                                status: 'failed'
                            });
                        }
                    }
                } catch (error) {
                    step.status = 'failed';
                    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
                    this.streamManager.handleError(workflowId, errorMessage, step.id);
                    
                    performanceMonitor.recordStepEnd(step.id, false);
                    
                    const failedAgent = this.availableAgents.get(step.agentId);
                    agentContributions.push({
                        agentId: step.agentId,
                        agentName: failedAgent?.name || 'Unknown Agent',
                        contribution: `Failed to complete ${step.description}: ${errorMessage}`,
                        executionTime: Date.now() - Date.now(),
                        confidence: 0,
                        status: 'failed'
                    });
                    
                    console.error(`Step ${step.id} failed:`, error);
                }
            }

            const totalDuration = Date.now() - startTime;
            const completedSteps = plan.steps.filter(step => step.status === 'completed').length;
            const overallConfidence = this.calculateOverallConfidence(agentContributions);

            const workflowStatus: WorkflowResult['status'] = 
                completedSteps === plan.steps.length ? 'completed' :
                completedSteps > 0 ? 'partial' : 'failed';

            const workflowResult: WorkflowResult = {
                workflowId,
                status: workflowStatus,
                results,
                executionSummary: {
                    totalDuration,
                    stepsCompleted: completedSteps,
                    stepsTotal: plan.steps.length,
                    agentsUsed: [...new Set(agentContributions.map(c => c.agentId))],
                    fallbacksTriggered,
                    overallConfidence
                },
                agentContributions
            };

            // Complete reasoning session
            const managerExplanation = this.reasoningTracker.completeReasoningSession(this.id, workflowResult);

            // Complete workflow with streaming update
            this.streamManager.completeWorkflow(workflowId, {
                ...workflowResult,
                managerExplanation
            });

            // Analyze performance
            const performanceProfile = this.optimizer.analyzePerformance(workflowResult, {
                optimizationsApplied: [],
                performanceMonitor: performanceMonitor.getPerformanceSnapshot()
            });

            console.log('Workflow performance analysis:', performanceProfile);

            return workflowResult;

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown workflow error';
            this.streamManager.handleError(workflowId, errorMessage);
            
            // Complete reasoning session with error
            this.reasoningTracker.completeReasoningSession(this.id, { error: errorMessage });
            
            throw error;
        } finally {
            // Clean up performance monitor
            this.performanceMonitors.delete(workflowId);
        }
    }

    /**
     * Coordinate multiple agents for a specific workflow
     */
    async coordinateAgents(agents: Agent[], context: WorkflowContext): Promise<void> {
        const coordination = {
            sharedContext: new Map<string, any>(),
            agentStates: new Map<string, 'idle' | 'running' | 'completed' | 'failed'>(),
            communicationLog: [] as Array<{ from: string; to: string; message: any; timestamp: Date }>
        };

        // Initialize agent states
        agents.forEach(agent => {
            coordination.agentStates.set(agent.id, 'idle');
        });

        // Set up inter-agent communication channels
        for (const agent of agents) {
            coordination.agentStates.set(agent.id, 'running');
            
            try {
                // Agents can access shared context through the coordination system
                const agentContext = {
                    ...context,
                    sharedData: Object.fromEntries(coordination.sharedContext)
                };

                // Execute agent (this would be done in the actual workflow execution)
                coordination.agentStates.set(agent.id, 'completed');
            } catch (error) {
                coordination.agentStates.set(agent.id, 'failed');
                console.error(`Agent ${agent.id} failed:`, error);
            }
        }
    }

    /**
     * Execute a single step with enhanced error handling
     */
    private async executeStepWithErrorHandling(
        agent: Agent,
        step: WorkflowStep,
        context: WorkflowContext
    ): Promise<AgentResponse> {
        try {
            return await errorHandler.executeWithRetry(
                () => agent.execute(step.input, context),
                {
                    agentId: agent.id,
                    workflowId: context.workflowId,
                    operationName: step.description,
                    fallbackStrategies: [
                        RecoveryStrategy.RETRY,
                        RecoveryStrategy.GRACEFUL_DEGRADATION,
                        RecoveryStrategy.CACHED_RESPONSE
                    ]
                }
            );
        } catch (error) {
            // Create error response using the error handler
            const errorInfo = errorHandler.classifyError(error, {
                agentId: agent.id,
                workflowId: context.workflowId,
                operation: step.description
            });

            return {
                success: false,
                error: errorInfo.userMessage,
                agentId: agent.id,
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
     * Handle step failure with advanced recovery strategies
     */
    private async handleStepFailureWithAdvancedRecovery(
        step: WorkflowStep,
        agent: Agent,
        context: WorkflowContext,
        fallbackStrategies: FallbackStrategy[]
    ): Promise<AgentResponse | null> {
        console.log(`Attempting advanced recovery for step: ${step.id}`);

        // Try recovery using the error handler
        try {
            const recoveryResult = await errorHandler.attemptRecovery(
                errorHandler.classifyError(new Error(`Step ${step.id} failed`), {
                    agentId: agent.id,
                    workflowId: context.workflowId,
                    operation: step.description
                }),
                [
                    RecoveryStrategy.CACHED_RESPONSE,
                    RecoveryStrategy.GRACEFUL_DEGRADATION,
                    RecoveryStrategy.SKIP_STEP
                ],
                {
                    agentId: agent.id,
                    workflowId: context.workflowId,
                    operationName: step.description
                }
            );

            if (recoveryResult.success) {
                return {
                    success: true,
                    data: recoveryResult.data,
                    agentId: agent.id,
                    executionTime: 0,
                    reasoning: `Recovered using strategy: ${recoveryResult.strategy}`
                };
            }
        } catch (recoveryError) {
            console.warn(`Recovery failed for step ${step.id}:`, recoveryError);
        }

        return null;
    }

    /**
     * Handle step failure with reasoning integration
     */
    private async handleStepFailureWithReasoning(
        step: WorkflowStep,
        agent: Agent,
        context: WorkflowContext,
        fallbackStrategies: FallbackStrategy[],
        workflowId: string
    ): Promise<AgentResponse | null> {
        // Add reasoning step for failure analysis
        this.reasoningTracker.addReasoningStep(
            this.id,
            'error-analysis',
            `Step ${step.id} failed, attempting recovery`,
            { stepId: step.id, agentId: agent.id },
            null,
            `Analyzing failure and determining recovery strategy for ${step.description}`,
            0.6
        );

        return this.handleStepFailureWithAdvancedRecovery(step, agent, context, fallbackStrategies);
    }

    /**
     * Handle agent failure with enhanced recovery strategies
     */
    async handleAgentFailure(failedAgent: Agent, context: WorkflowContext): Promise<void> {
        console.log(`Handling failure for agent: ${failedAgent.id}`);

        // Use the error handler to classify and handle the failure
        const errorInfo = errorHandler.classifyError(
            new Error(`Agent ${failedAgent.id} failed`),
            {
                agentId: failedAgent.id,
                workflowId: context.workflowId,
                operation: 'agent-execution'
            }
        );

        // Attempt recovery using available strategies
        const recoveryResult = await errorHandler.attemptRecovery(
            errorInfo,
            errorInfo.recoveryStrategies,
            {
                agentId: failedAgent.id,
                workflowId: context.workflowId,
                operationName: 'agent-recovery'
            }
        );

        if (recoveryResult.success) {
            console.log(`Agent ${failedAgent.id} recovered using strategy: ${recoveryResult.strategy}`);
        } else {
            console.error(`Failed to recover agent ${failedAgent.id}:`, recoveryResult.message);
        }
    }

    /**
     * Optimize workflow based on context and requirements
     */
    async optimizeWorkflow(context: WorkflowContext): Promise<WorkflowPlan> {
        const baseWorkflowInput: ManagerAgentInput = {
            workflowType: 'full_workflow',
            requirements: context.requirements
        };

        const basePlan = await this.createWorkflowPlan(baseWorkflowInput, context);

        // Apply optimizations
        const optimizedPlan = this.applyWorkflowOptimizations(basePlan, context);

        return optimizedPlan;
    }

    /**
     * Validate manager-specific input
     */
    protected validateSpecificInput(input: AgentInput): boolean {
        const managerInput = input as ManagerAgentInput;

        if (!managerInput.workflowType) {
            return false;
        }

        const validWorkflowTypes = ['user_stories_only', 'full_workflow', 'tasks_only', 'tests_only'];
        if (!validWorkflowTypes.includes(managerInput.workflowType)) {
            return false;
        }

        // Validate workflow-specific requirements
        switch (managerInput.workflowType) {
            case 'tasks_only':
                if (!managerInput.userStory) {
                    return false;
                }
                break;
            case 'tests_only':
                if (!managerInput.userStory) {
                    return false;
                }
                break;
        }

        return true;
    }

    /**
     * Apply manager-specific rules
     */
    protected applySpecificRules(rules: UserRules, input: AgentInput): AgentInput {
        const managerInput = input as ManagerAgentInput;

        // Apply global preferences
        if (!managerInput.model) {
            managerInput.model = rules.globalPreferences.preferredModel;
        }

        // Set default story count based on workflow type
        if (managerInput.workflowType === 'user_stories_only' || managerInput.workflowType === 'full_workflow') {
            if (!managerInput.storyCount) {
                switch (rules.userStoryRules.template) {
                    case 'minimal':
                        managerInput.storyCount = 3;
                        break;
                    case 'detailed':
                        managerInput.storyCount = 7;
                        break;
                    default:
                        managerInput.storyCount = 5;
                }
            }
        }

        return managerInput;
    }

    /**
     * Create a workflow plan based on input and context
     */
    private async createWorkflowPlan(input: ManagerAgentInput, context: WorkflowContext): Promise<WorkflowPlan> {
        const steps: WorkflowStep[] = [];
        const requiredAgents: string[] = [];
        let estimatedDuration = 0;

        switch (input.workflowType) {
            case 'user_stories_only':
                steps.push(this.createUserStoryStep(input, context));
                requiredAgents.push(this.userStoryAgent.id);
                estimatedDuration = 30000; // 30 seconds
                break;

            case 'tasks_only':
                if (input.userStory) {
                    steps.push(this.createTaskStep(input, context));
                    requiredAgents.push(this.taskAgent.id);
                    estimatedDuration = 25000; // 25 seconds
                }
                break;

            case 'tests_only':
                if (input.userStory) {
                    steps.push(this.createTestStep(input, context));
                    requiredAgents.push(this.testAgent.id);
                    estimatedDuration = 35000; // 35 seconds
                }
                break;

            case 'full_workflow':
                // Create sequential workflow: Stories -> Tasks -> Tests
                const userStoryStep = this.createUserStoryStep(input, context);
                steps.push(userStoryStep);

                const taskStep = this.createTaskStep(input, context);
                taskStep.dependencies = [userStoryStep.id];
                steps.push(taskStep);

                const testStep = this.createTestStep(input, context);
                testStep.dependencies = [userStoryStep.id, taskStep.id];
                steps.push(testStep);

                requiredAgents.push(this.userStoryAgent.id, this.taskAgent.id, this.testAgent.id);
                estimatedDuration = 90000; // 90 seconds
                break;
        }

        const fallbackStrategies = this.createFallbackStrategies(input.workflowType);

        return {
            steps,
            estimatedDuration,
            requiredAgents,
            fallbackStrategies
        };
    }

    /**
     * Execute workflow with enhanced error handling and recovery
     */
    private async executeWorkflowWithErrorHandling(plan: WorkflowPlan, context: WorkflowContext): Promise<WorkflowResult> {
        const startTime = Date.now();
        const workflowId = context.workflowId;
        const agentContributions: AgentContribution[] = [];
        const results: WorkflowResult['results'] = {};
        let fallbacksTriggered = 0;

        // Execute steps in dependency order with enhanced error handling
        const executedSteps = new Set<string>();
        const stepResults = new Map<string, AgentResponse>();

        for (const step of plan.steps) {
            // Check if dependencies are satisfied
            const dependenciesSatisfied = step.dependencies.every(depId => executedSteps.has(depId));
            
            if (!dependenciesSatisfied) {
                step.status = 'skipped';
                continue;
            }

            step.status = 'running';

            try {
                // Get the agent for this step
                const agent = this.availableAgents.get(step.agentId);
                if (!agent) {
                    throw new Error(`Agent ${step.agentId} not found`);
                }

                // Prepare context with previous step results
                const stepContext = this.prepareStepContext(context, stepResults, step);

                // Execute the agent with enhanced error handling
                const stepStartTime = Date.now();
                const response = await this.executeStepWithErrorHandling(agent, step, stepContext);
                const stepExecutionTime = Date.now() - stepStartTime;

                if (response && response.success && response.data) {
                    step.status = 'completed';
                    step.result = response;
                    stepResults.set(step.id, response);
                    executedSteps.add(step.id);

                    // Store results based on agent type
                    this.storeStepResults(results, step.agentId, response.data);

                    // Record agent contribution
                    agentContributions.push({
                        agentId: agent.id,
                        agentName: agent.name,
                        contribution: response.reasoning || `Completed ${step.description}`,
                        executionTime: stepExecutionTime,
                        confidence: this.extractConfidence(response.data),
                        status: 'success'
                    });
                } else {
                    // Handle step failure with advanced error recovery
                    const fallbackResult = await this.handleStepFailureWithAdvancedRecovery(
                        step, agent, context, plan.fallbackStrategies
                    );
                    
                    if (fallbackResult && fallbackResult.success) {
                        fallbacksTriggered++;
                        step.status = 'completed';
                        step.result = fallbackResult;
                        stepResults.set(step.id, fallbackResult);
                        executedSteps.add(step.id);

                        this.storeStepResults(results, step.agentId, fallbackResult.data);

                        agentContributions.push({
                            agentId: agent.id,
                            agentName: agent.name,
                            contribution: `Completed ${step.description} with fallback strategy`,
                            executionTime: stepExecutionTime,
                            confidence: this.extractConfidence(fallbackResult.data),
                            status: 'fallback'
                        });
                    } else {
                        step.status = 'failed';
                        
                        agentContributions.push({
                            agentId: agent.id,
                            agentName: agent.name,
                            contribution: `Failed to complete ${step.description}`,
                            executionTime: stepExecutionTime,
                            confidence: 0,
                            status: 'failed'
                        });
                    }
                }
            } catch (error) {
                step.status = 'failed';
                const errorMessage = error instanceof Error ? error.message : 'Unknown error';
                
                const failedAgent = this.availableAgents.get(step.agentId);
                agentContributions.push({
                    agentId: step.agentId,
                    agentName: failedAgent?.name || 'Unknown Agent',
                    contribution: `Failed to complete ${step.description}: ${errorMessage}`,
                    executionTime: Date.now() - Date.now(),
                    confidence: 0,
                    status: 'failed'
                });
                
                console.error(`Step ${step.id} failed:`, error);
            }
        }

        const totalDuration = Date.now() - startTime;
        const completedSteps = plan.steps.filter(step => step.status === 'completed').length;
        const overallConfidence = this.calculateOverallConfidence(agentContributions);

        const workflowStatus: WorkflowResult['status'] = 
            completedSteps === plan.steps.length ? 'completed' :
            completedSteps > 0 ? 'partial' : 'failed';

        return {
            workflowId,
            status: workflowStatus,
            results,
            executionSummary: {
                totalDuration,
                stepsCompleted: completedSteps,
                stepsTotal: plan.steps.length,
                agentsUsed: [...new Set(agentContributions.map(c => c.agentId))],
                fallbacksTriggered,
                overallConfidence
            },
            agentContributions
        };
    }

    /**
     * Execute the workflow plan (legacy method for backward compatibility)
     */
    private async executeWorkflow(plan: WorkflowPlan, context: WorkflowContext): Promise<WorkflowResult> {
        const startTime = Date.now();
        const workflowId = context.workflowId;
        const agentContributions: AgentContribution[] = [];
        const results: WorkflowResult['results'] = {};
        let fallbacksTriggered = 0;

        // Execute steps in dependency order
        const executedSteps = new Set<string>();
        const stepResults = new Map<string, AgentResponse>();

        for (const step of plan.steps) {
            // Check if dependencies are satisfied
            const dependenciesSatisfied = step.dependencies.every(depId => executedSteps.has(depId));
            
            if (!dependenciesSatisfied) {
                step.status = 'skipped';
                continue;
            }

            step.status = 'running';

            try {
                // Get the agent for this step
                const agent = this.availableAgents.get(step.agentId);
                if (!agent) {
                    throw new Error(`Agent ${step.agentId} not found`);
                }

                // Prepare context with previous step results
                const stepContext = this.prepareStepContext(context, stepResults, step);

                // Execute the agent
                const stepStartTime = Date.now();
                const response = await agent.execute(step.input, stepContext);
                const stepExecutionTime = Date.now() - stepStartTime;

                if (response && response.success && response.data) {
                    step.status = 'completed';
                    step.result = response;
                    stepResults.set(step.id, response);
                    executedSteps.add(step.id);

                    // Store results based on agent type
                    this.storeStepResults(results, step.agentId, response.data);

                    // Record agent contribution
                    agentContributions.push({
                        agentId: agent.id,
                        agentName: agent.name,
                        contribution: response.reasoning || `Completed ${step.description}`,
                        executionTime: stepExecutionTime,
                        confidence: this.extractConfidence(response.data),
                        status: 'success'
                    });
                } else {
                    // Handle step failure
                    const fallbackResult = await this.handleStepFailure(step, agent, context, plan.fallbackStrategies);
                    if (fallbackResult && fallbackResult.success) {
                        fallbacksTriggered++;
                        step.status = 'completed';
                        step.result = fallbackResult;
                        stepResults.set(step.id, fallbackResult);
                        executedSteps.add(step.id);

                        this.storeStepResults(results, step.agentId, fallbackResult.data);

                        agentContributions.push({
                            agentId: agent.id,
                            agentName: agent.name,
                            contribution: `Completed ${step.description} with fallback`,
                            executionTime: stepExecutionTime,
                            confidence: this.extractConfidence(fallbackResult.data),
                            status: 'fallback'
                        });
                    } else {
                        step.status = 'failed';
                        agentContributions.push({
                            agentId: agent.id,
                            agentName: agent.name,
                            contribution: `Failed to complete ${step.description}`,
                            executionTime: stepExecutionTime,
                            confidence: 0,
                            status: 'failed'
                        });
                    }
                }
            } catch (error) {
                step.status = 'failed';
                const stepExecutionTime = Date.now() - Date.now(); // Minimal time for failed step
                
                const failedAgent = this.availableAgents.get(step.agentId);
                agentContributions.push({
                    agentId: step.agentId,
                    agentName: failedAgent?.name || 'Unknown Agent',
                    contribution: `Failed to complete ${step.description}: ${error instanceof Error ? error.message : 'Unknown error'}`,
                    executionTime: stepExecutionTime,
                    confidence: 0,
                    status: 'failed'
                });
                
                console.error(`Step ${step.id} failed:`, error);
            }
        }

        const totalDuration = Date.now() - startTime;
        const completedSteps = plan.steps.filter(step => step.status === 'completed').length;
        const overallConfidence = this.calculateOverallConfidence(agentContributions);

        const workflowStatus: WorkflowResult['status'] = 
            completedSteps === plan.steps.length ? 'completed' :
            completedSteps > 0 ? 'partial' : 'failed';

        return {
            workflowId,
            status: workflowStatus,
            results,
            executionSummary: {
                totalDuration,
                stepsCompleted: completedSteps,
                stepsTotal: plan.steps.length,
                agentsUsed: [...new Set(agentContributions.map(c => c.agentId))],
                fallbacksTriggered,
                overallConfidence
            },
            agentContributions
        };
    }

    /**
     * Create user story workflow step
     */
    private createUserStoryStep(input: ManagerAgentInput, context: WorkflowContext): WorkflowStep {
        return {
            id: 'user-story-generation',
            agentId: this.userStoryAgent.id,
            description: 'Generate user stories from requirements',
            input: {
                requirements: input.requirements || context.requirements,
                storyCount: input.storyCount || 5,
                model: input.model
            } as UserStoryAgentInput,
            dependencies: [],
            estimatedDuration: 30000,
            status: 'pending'
        };
    }

    /**
     * Create task generation workflow step
     */
    private createTaskStep(input: ManagerAgentInput, context: WorkflowContext): WorkflowStep {
        return {
            id: 'task-generation',
            agentId: this.taskAgent.id,
            description: 'Generate tasks from user stories',
            input: {
                userStory: input.userStory,
                model: input.model
            } as TaskAgentInput,
            dependencies: [],
            estimatedDuration: 25000,
            status: 'pending'
        };
    }

    /**
     * Create test generation workflow step
     */
    private createTestStep(input: ManagerAgentInput, context: WorkflowContext): WorkflowStep {
        return {
            id: 'test-generation',
            agentId: this.testAgent.id,
            description: 'Generate BDD tests from user stories and tasks',
            input: {
                userStory: input.userStory,
                tasks: input.tasks,
                model: input.model
            } as TestAgentInput,
            dependencies: [],
            estimatedDuration: 35000,
            status: 'pending'
        };
    }

    /**
     * Create fallback strategies for different workflow types
     */
    private createFallbackStrategies(workflowType: string): FallbackStrategy[] {
        const baseStrategies: FallbackStrategy[] = [
            {
                triggerCondition: 'agent_failure',
                action: 'retry',
                parameters: { maxRetries: 2, backoffMultiplier: 1.5 }
            },
            {
                triggerCondition: 'timeout',
                action: 'use_alternative_agent',
                parameters: { timeoutMs: 60000 }
            },
            {
                triggerCondition: 'low_confidence',
                action: 'retry',
                parameters: { confidenceThreshold: 0.6, maxRetries: 1 }
            }
        ];

        // Add workflow-specific strategies
        if (workflowType === 'full_workflow') {
            baseStrategies.push({
                triggerCondition: 'validation_error',
                action: 'skip_step',
                parameters: { continueWorkflow: true }
            });
        }

        return baseStrategies;
    }

    /**
     * Prepare context for individual step execution
     */
    private prepareStepContext(
        baseContext: WorkflowContext,
        stepResults: Map<string, AgentResponse>,
        currentStep: WorkflowStep
    ): WorkflowContext {
        const stepContext = { ...baseContext };

        // Add results from previous steps
        for (const [stepId, result] of stepResults.entries()) {
            if (currentStep.dependencies.includes(stepId) && result.data) {
                if (stepId === 'user-story-generation' && result.data.stories) {
                    stepContext.generatedStories = result.data.stories;
                } else if (stepId === 'task-generation' && result.data.tasks) {
                    stepContext.generatedTasks = result.data.tasks;
                }
            }
        }

        return stepContext;
    }

    /**
     * Store step results in the appropriate result category
     */
    private storeStepResults(results: WorkflowResult['results'], agentId: string, data: any): void {
        console.log(`Storing results for agent ${agentId}:`, JSON.stringify(data, null, 2));
        
        if (!data) return;
        
        switch (agentId) {
            case 'user-story-agent':
                if (data.stories) {
                    results.userStories = data.stories;
                    console.log('Stored user stories:', results.userStories);
                } else if (Array.isArray(data)) {
                    results.userStories = data;
                    console.log('Stored user stories (array):', results.userStories);
                }
                break;
            case 'task-agent':
                if (data.tasks) {
                    results.tasks = data.tasks;
                    console.log('Stored tasks:', results.tasks);
                } else if (Array.isArray(data)) {
                    results.tasks = data;
                    console.log('Stored tasks (array):', results.tasks);
                }
                break;
            case 'test-agent':
                if (data.bddTests) {
                    results.bddTests = data.bddTests;
                    console.log('Stored BDD tests:', results.bddTests);
                } else if (typeof data === 'string') {
                    results.bddTests = data;
                    console.log('Stored BDD tests (string):', results.bddTests);
                }
                break;
            default:
                console.log(`Unknown agent ID: ${agentId}`);
        }
    }

    /**
     * Handle step failure with fallback strategies
     */
    private async handleStepFailure(
        step: WorkflowStep,
        agent: Agent,
        context: WorkflowContext,
        fallbackStrategies: FallbackStrategy[]
    ): Promise<AgentResponse | null> {
        for (const strategy of fallbackStrategies) {
            if (this.shouldApplyFallbackStrategy(strategy, step, agent)) {
                try {
                    return await this.applyFallbackStrategy(strategy, step, agent, context);
                } catch (error) {
                    console.error(`Fallback strategy ${strategy.action} failed:`, error);
                }
            }
        }
        return null;
    }



    /**
     * Retry agent execution with exponential backoff
     */
    private async retryAgentExecution(
        agent: Agent,
        context: WorkflowContext,
        parameters: Record<string, any>
    ): Promise<void> {
        const maxRetries = parameters.maxRetries || 2;
        const backoffMultiplier = parameters.backoffMultiplier || 1.5;

        for (let i = 0; i < maxRetries; i++) {
            const backoffMs = backoffMultiplier * 1000 * (i + 1);
            await new Promise(resolve => setTimeout(resolve, backoffMs));
            
            try {
                // Would retry the agent execution here
                console.log(`Retrying agent ${agent.id}, attempt ${i + 1}`);
                break;
            } catch (error) {
                console.error(`Retry ${i + 1} failed for agent ${agent.id}:`, error);
            }
        }
    }

    /**
     * Use alternative agent for the same task
     */
    private async useAlternativeAgent(
        failedAgent: Agent,
        context: WorkflowContext,
        parameters: Record<string, any>
    ): Promise<void> {
        console.log(`Using alternative approach for failed agent: ${failedAgent.id}`);
        // Would implement alternative agent selection logic
    }

    /**
     * Use cached result from previous execution
     */
    private async useCachedResult(
        agent: Agent,
        context: WorkflowContext,
        parameters: Record<string, any>
    ): Promise<void> {
        console.log(`Using cached result for agent: ${agent.id}`);
        // Would implement caching mechanism
    }

    /**
     * Apply workflow optimizations
     */
    private applyWorkflowOptimizations(plan: WorkflowPlan, context: WorkflowContext): WorkflowPlan {
        const optimizedPlan = { ...plan };

        // Optimize step order for parallel execution where possible
        optimizedPlan.steps = this.optimizeStepOrder(plan.steps);

        // Adjust estimated durations based on context
        optimizedPlan.estimatedDuration = this.optimizeEstimatedDuration(plan, context);

        return optimizedPlan;
    }

    /**
     * Optimize step execution order
     */
    private optimizeStepOrder(steps: WorkflowStep[]): WorkflowStep[] {
        // For now, return steps as-is since we have sequential dependencies
        // In the future, could implement parallel execution for independent steps
        return [...steps];
    }

    /**
     * Optimize estimated duration based on context
     */
    private optimizeEstimatedDuration(plan: WorkflowPlan, context: WorkflowContext): number {
        let optimizedDuration = plan.estimatedDuration;

        // Reduce duration for simple requirements
        if (context.requirements.length < 200) {
            optimizedDuration *= 0.8;
        }

        // Increase duration for complex requirements
        if (context.requirements.length > 1000) {
            optimizedDuration *= 1.3;
        }

        return Math.round(optimizedDuration);
    }

    /**
     * Extract confidence score from agent response data
     */
    private extractConfidence(data: any): number {
        if (!data) return 0;
        
        if (typeof data.confidence === 'number') {
            return data.confidence;
        }
        
        // Default confidence for successful operations
        return 0.8;
    }

    /**
     * Calculate overall workflow confidence
     */
    private calculateOverallConfidence(contributions: AgentContribution[]): number {
        if (contributions.length === 0) return 0;

        const successfulContributions = contributions.filter(c => c.status === 'success' || c.status === 'fallback');
        if (successfulContributions.length === 0) return 0;

        const totalConfidence = successfulContributions.reduce((sum, c) => sum + c.confidence, 0);
        const avgConfidence = totalConfidence / successfulContributions.length;

        // Penalize for fallbacks
        const fallbackPenalty = contributions.filter(c => c.status === 'fallback').length * 0.1;
        
        return Math.max(0, Math.min(1, avgConfidence - fallbackPenalty));
    }

    /**
     * Generate reasoning for workflow execution
     */
    private generateWorkflowReasoning(result: WorkflowResult): string {
        const reasoningParts = [
            `Workflow ${result.workflowId} ${result.status} with ${result.executionSummary.stepsCompleted}/${result.executionSummary.stepsTotal} steps`,
            `Used ${result.executionSummary.agentsUsed.length} agents: ${result.executionSummary.agentsUsed.join(', ')}`,
            `Total execution time: ${Math.round(result.executionSummary.totalDuration / 1000)}s`
        ];

        if (result.executionSummary.fallbacksTriggered > 0) {
            reasoningParts.push(`Applied ${result.executionSummary.fallbacksTriggered} fallback strategies`);
        }

        reasoningParts.push(`Overall confidence: ${Math.round(result.executionSummary.overallConfidence * 100)}%`);

        return reasoningParts.join('. ') + '.';
    }
}