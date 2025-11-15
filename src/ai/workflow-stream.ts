/**
 * Workflow streaming and progress tracking system
 * Provides real-time updates for long-running agent operations
 */

export interface WorkflowProgress {
  workflowId: string;
  currentStep: string;
  stepIndex: number;
  totalSteps: number;
  progress: number; // 0-100
  status: 'initializing' | 'running' | 'completed' | 'failed' | 'paused';
  currentAgent?: string;
  estimatedTimeRemaining?: number;
  startTime: Date;
  lastUpdate: Date;
  stepDetails?: StepProgress;
}

export interface StepProgress {
  stepId: string;
  stepName: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress: number; // 0-100
  startTime?: Date;
  endTime?: Date;
  estimatedDuration?: number;
  actualDuration?: number;
  agentId?: string;
  reasoning?: string;
  intermediateResults?: any;
}

export interface StreamingUpdate {
  type: 'progress' | 'step_start' | 'step_complete' | 'agent_reasoning' | 'intermediate_result' | 'error' | 'complete';
  workflowId: string;
  timestamp: Date;
  data: any;
}

export interface AgentReasoningUpdate {
  agentId: string;
  agentName: string;
  reasoning: string;
  confidence: number;
  decision?: string;
  alternatives?: string[];
  context?: Record<string, any>;
}

/**
 * Workflow streaming manager for real-time progress updates
 */
export class WorkflowStreamManager {
  private activeStreams = new Map<string, ReadableStreamDefaultController<string>>();
  private workflowProgress = new Map<string, WorkflowProgress>();
  private stepProgress = new Map<string, Map<string, StepProgress>>();

  /**
   * Create a new streaming workflow
   */
  createWorkflowStream(workflowId: string, totalSteps: number): ReadableStream<string> {
    const progress: WorkflowProgress = {
      workflowId,
      currentStep: 'Initializing workflow...',
      stepIndex: 0,
      totalSteps,
      progress: 0,
      status: 'initializing',
      startTime: new Date(),
      lastUpdate: new Date()
    };

    this.workflowProgress.set(workflowId, progress);
    this.stepProgress.set(workflowId, new Map());

    return new ReadableStream<string>({
      start: (controller) => {
        this.activeStreams.set(workflowId, controller);
        
        // Send initial progress
        this.sendUpdate(workflowId, {
          type: 'progress',
          workflowId,
          timestamp: new Date(),
          data: progress
        });
      },
      cancel: () => {
        this.activeStreams.delete(workflowId);
        this.workflowProgress.delete(workflowId);
        this.stepProgress.delete(workflowId);
      }
    });
  }

  /**
   * Update workflow progress
   */
  updateProgress(workflowId: string, updates: Partial<WorkflowProgress>): void {
    const progress = this.workflowProgress.get(workflowId);
    if (!progress) return;

    const updatedProgress = {
      ...progress,
      ...updates,
      lastUpdate: new Date()
    };

    this.workflowProgress.set(workflowId, updatedProgress);
    
    this.sendUpdate(workflowId, {
      type: 'progress',
      workflowId,
      timestamp: new Date(),
      data: updatedProgress
    });
  }

  /**
   * Start a new step
   */
  startStep(workflowId: string, stepId: string, stepName: string, agentId?: string, estimatedDuration?: number): void {
    const workflowSteps = this.stepProgress.get(workflowId);
    if (!workflowSteps) return;

    const stepProgress: StepProgress = {
      stepId,
      stepName,
      status: 'running',
      progress: 0,
      startTime: new Date(),
      estimatedDuration,
      agentId
    };

    workflowSteps.set(stepId, stepProgress);

    // Update workflow progress
    const workflow = this.workflowProgress.get(workflowId);
    if (workflow) {
      const stepIndex = workflow.stepIndex + 1;
      const progress = Math.round((stepIndex / workflow.totalSteps) * 100);
      
      this.updateProgress(workflowId, {
        currentStep: stepName,
        stepIndex,
        progress,
        status: 'running',
        currentAgent: agentId,
        stepDetails: stepProgress,
        estimatedTimeRemaining: estimatedDuration
      });
    }

    this.sendUpdate(workflowId, {
      type: 'step_start',
      workflowId,
      timestamp: new Date(),
      data: stepProgress
    });
  }

  /**
   * Update step progress
   */
  updateStepProgress(workflowId: string, stepId: string, progress: number, reasoning?: string, intermediateResults?: any): void {
    const workflowSteps = this.stepProgress.get(workflowId);
    const stepProgress = workflowSteps?.get(stepId);
    if (!stepProgress) return;

    stepProgress.progress = progress;
    if (reasoning) stepProgress.reasoning = reasoning;
    if (intermediateResults) stepProgress.intermediateResults = intermediateResults;

    workflowSteps.set(stepId, stepProgress);

    // Update workflow progress
    const workflow = this.workflowProgress.get(workflowId);
    if (workflow) {
      this.updateProgress(workflowId, {
        stepDetails: stepProgress
      });
    }

    if (intermediateResults) {
      this.sendUpdate(workflowId, {
        type: 'intermediate_result',
        workflowId,
        timestamp: new Date(),
        data: { stepId, results: intermediateResults, reasoning }
      });
    }
  }

  /**
   * Complete a step
   */
  completeStep(workflowId: string, stepId: string, results?: any): void {
    const workflowSteps = this.stepProgress.get(workflowId);
    const stepProgress = workflowSteps?.get(stepId);
    if (!stepProgress) return;

    stepProgress.status = 'completed';
    stepProgress.progress = 100;
    stepProgress.endTime = new Date();
    
    if (stepProgress.startTime) {
      stepProgress.actualDuration = stepProgress.endTime.getTime() - stepProgress.startTime.getTime();
    }

    workflowSteps.set(stepId, stepProgress);

    this.sendUpdate(workflowId, {
      type: 'step_complete',
      workflowId,
      timestamp: new Date(),
      data: { stepProgress, results }
    });
  }

  /**
   * Send agent reasoning update
   */
  sendAgentReasoning(workflowId: string, reasoning: AgentReasoningUpdate): void {
    this.sendUpdate(workflowId, {
      type: 'agent_reasoning',
      workflowId,
      timestamp: new Date(),
      data: reasoning
    });
  }

  /**
   * Complete workflow
   */
  completeWorkflow(workflowId: string, results: any): void {
    this.updateProgress(workflowId, {
      status: 'completed',
      progress: 100,
      currentStep: 'Workflow completed'
    });

    this.sendUpdate(workflowId, {
      type: 'complete',
      workflowId,
      timestamp: new Date(),
      data: results
    });

    // Close the stream
    const controller = this.activeStreams.get(workflowId);
    if (controller) {
      controller.close();
      this.activeStreams.delete(workflowId);
    }
  }

  /**
   * Handle workflow error
   */
  handleError(workflowId: string, error: string, stepId?: string): void {
    if (stepId) {
      const workflowSteps = this.stepProgress.get(workflowId);
      const stepProgress = workflowSteps?.get(stepId);
      if (stepProgress) {
        stepProgress.status = 'failed';
        stepProgress.endTime = new Date();
        workflowSteps.set(stepId, stepProgress);
      }
    }

    this.updateProgress(workflowId, {
      status: 'failed',
      currentStep: `Error: ${error}`
    });

    this.sendUpdate(workflowId, {
      type: 'error',
      workflowId,
      timestamp: new Date(),
      data: { error, stepId }
    });
  }

  /**
   * Get current workflow progress
   */
  getProgress(workflowId: string): WorkflowProgress | undefined {
    return this.workflowProgress.get(workflowId);
  }

  /**
   * Get step progress for a workflow
   */
  getStepProgress(workflowId: string): Map<string, StepProgress> | undefined {
    return this.stepProgress.get(workflowId);
  }

  /**
   * Send update to stream
   */
  private sendUpdate(workflowId: string, update: StreamingUpdate): void {
    const controller = this.activeStreams.get(workflowId);
    if (controller) {
      try {
        const data = `data: ${JSON.stringify(update)}\n\n`;
        controller.enqueue(data);
      } catch (error) {
        console.error('Error sending stream update:', error);
      }
    }
  }

  /**
   * Calculate estimated time remaining
   */
  calculateEstimatedTimeRemaining(workflowId: string): number | undefined {
    const progress = this.workflowProgress.get(workflowId);
    const steps = this.stepProgress.get(workflowId);
    
    if (!progress || !steps || progress.progress === 0) return undefined;

    const elapsedTime = Date.now() - progress.startTime.getTime();
    const remainingProgress = 100 - progress.progress;
    
    if (remainingProgress <= 0) return 0;
    
    const estimatedTotal = (elapsedTime / progress.progress) * 100;
    return Math.max(0, estimatedTotal - elapsedTime);
  }

  /**
   * Get performance metrics for a workflow
   */
  getPerformanceMetrics(workflowId: string): WorkflowPerformanceMetrics | undefined {
    const progress = this.workflowProgress.get(workflowId);
    const steps = this.stepProgress.get(workflowId);
    
    if (!progress || !steps) return undefined;

    const completedSteps = Array.from(steps.values()).filter(s => s.status === 'completed');
    const totalEstimatedDuration = Array.from(steps.values())
      .reduce((sum, step) => sum + (step.estimatedDuration || 0), 0);
    const totalActualDuration = completedSteps
      .reduce((sum, step) => sum + (step.actualDuration || 0), 0);

    return {
      workflowId,
      totalSteps: steps.size,
      completedSteps: completedSteps.length,
      averageStepDuration: completedSteps.length > 0 ? totalActualDuration / completedSteps.length : 0,
      totalEstimatedDuration,
      totalActualDuration,
      efficiency: totalEstimatedDuration > 0 ? totalActualDuration / totalEstimatedDuration : 1,
      throughput: completedSteps.length / ((Date.now() - progress.startTime.getTime()) / 1000 / 60), // steps per minute
      status: progress.status
    };
  }
}

export interface WorkflowPerformanceMetrics {
  workflowId: string;
  totalSteps: number;
  completedSteps: number;
  averageStepDuration: number;
  totalEstimatedDuration: number;
  totalActualDuration: number;
  efficiency: number; // actual/estimated duration ratio
  throughput: number; // steps per minute
  status: WorkflowProgress['status'];
}

// Global instance
export const workflowStreamManager = new WorkflowStreamManager();