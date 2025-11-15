/**
 * Agent reasoning and decision explanation system
 * Provides transparency into AI agent decision-making processes
 */

export interface ReasoningStep {
  id: string;
  stepType: 'analysis' | 'decision' | 'validation' | 'optimization' | 'fallback';
  description: string;
  input: any;
  output: any;
  reasoning: string;
  confidence: number;
  timestamp: Date;
  duration: number;
  alternatives?: Alternative[];
  context?: Record<string, any>;
}

export interface Alternative {
  option: string;
  reasoning: string;
  confidence: number;
  pros: string[];
  cons: string[];
  rejected: boolean;
  rejectionReason?: string;
}

export interface DecisionTree {
  agentId: string;
  workflowId: string;
  rootDecision: Decision;
  allDecisions: Decision[];
  finalOutcome: any;
  overallConfidence: number;
  totalReasoningTime: number;
}

export interface Decision {
  id: string;
  parentId?: string;
  question: string;
  answer: string;
  reasoning: string;
  confidence: number;
  factors: DecisionFactor[];
  alternatives: Alternative[];
  children: Decision[];
  timestamp: Date;
  agentId: string;
}

export interface DecisionFactor {
  factor: string;
  weight: number;
  value: number;
  impact: 'positive' | 'negative' | 'neutral';
  reasoning: string;
}

export interface AgentExplanation {
  agentId: string;
  agentName: string;
  task: string;
  approach: string;
  keyDecisions: Decision[];
  reasoningSteps: ReasoningStep[];
  performanceMetrics: AgentPerformanceMetrics;
  recommendations: string[];
  limitations: string[];
}

export interface AgentPerformanceMetrics {
  executionTime: number;
  confidenceScore: number;
  decisionCount: number;
  alternativesConsidered: number;
  optimizationsApplied: number;
  fallbacksUsed: number;
  qualityScore: number;
}

/**
 * Agent reasoning tracker for capturing decision-making processes
 */
export class AgentReasoningTracker {
  private reasoningSteps = new Map<string, ReasoningStep[]>();
  private decisionTrees = new Map<string, DecisionTree>();
  private activeReasoningSessions = new Map<string, string>(); // agentId -> sessionId

  /**
   * Start a reasoning session for an agent
   */
  startReasoningSession(agentId: string, workflowId: string, task: string): string {
    const sessionId = `${agentId}-${workflowId}-${Date.now()}`;
    this.activeReasoningSessions.set(agentId, sessionId);
    this.reasoningSteps.set(sessionId, []);
    
    const rootDecision: Decision = {
      id: `decision-${Date.now()}`,
      question: `How should I approach: ${task}?`,
      answer: 'Analyzing requirements and determining optimal approach...',
      reasoning: 'Starting task analysis and approach determination',
      confidence: 0.5,
      factors: [],
      alternatives: [],
      children: [],
      timestamp: new Date(),
      agentId
    };

    const decisionTree: DecisionTree = {
      agentId,
      workflowId,
      rootDecision,
      allDecisions: [rootDecision],
      finalOutcome: null,
      overallConfidence: 0,
      totalReasoningTime: 0
    };

    this.decisionTrees.set(sessionId, decisionTree);
    return sessionId;
  }

  /**
   * Add a reasoning step
   */
  addReasoningStep(
    agentId: string,
    stepType: ReasoningStep['stepType'],
    description: string,
    input: any,
    output: any,
    reasoning: string,
    confidence: number,
    alternatives?: Alternative[],
    context?: Record<string, any>
  ): void {
    const sessionId = this.activeReasoningSessions.get(agentId);
    if (!sessionId) return;

    const steps = this.reasoningSteps.get(sessionId) || [];
    const startTime = Date.now();

    const step: ReasoningStep = {
      id: `step-${steps.length + 1}-${startTime}`,
      stepType,
      description,
      input,
      output,
      reasoning,
      confidence,
      timestamp: new Date(),
      duration: 0, // Will be updated when step completes
      alternatives,
      context
    };

    steps.push(step);
    this.reasoningSteps.set(sessionId, steps);
  }

  /**
   * Add a decision to the decision tree
   */
  addDecision(
    agentId: string,
    question: string,
    answer: string,
    reasoning: string,
    confidence: number,
    factors: DecisionFactor[],
    alternatives: Alternative[],
    parentDecisionId?: string
  ): string {
    const sessionId = this.activeReasoningSessions.get(agentId);
    if (!sessionId) return '';

    const decisionTree = this.decisionTrees.get(sessionId);
    if (!decisionTree) return '';

    const decision: Decision = {
      id: `decision-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      parentId: parentDecisionId,
      question,
      answer,
      reasoning,
      confidence,
      factors,
      alternatives,
      children: [],
      timestamp: new Date(),
      agentId
    };

    decisionTree.allDecisions.push(decision);

    // Add to parent's children if parent exists
    if (parentDecisionId) {
      const parent = decisionTree.allDecisions.find(d => d.id === parentDecisionId);
      if (parent) {
        parent.children.push(decision);
      }
    }

    this.decisionTrees.set(sessionId, decisionTree);
    return decision.id;
  }

  /**
   * Complete reasoning session
   */
  completeReasoningSession(agentId: string, finalOutcome: any): AgentExplanation | null {
    const sessionId = this.activeReasoningSessions.get(agentId);
    if (!sessionId) return null;

    const steps = this.reasoningSteps.get(sessionId) || [];
    const decisionTree = this.decisionTrees.get(sessionId);
    if (!decisionTree) return null;

    // Update decision tree with final outcome
    decisionTree.finalOutcome = finalOutcome;
    decisionTree.overallConfidence = this.calculateOverallConfidence(steps, decisionTree.allDecisions);
    decisionTree.totalReasoningTime = steps.reduce((sum, step) => sum + step.duration, 0);

    // Generate performance metrics
    const performanceMetrics = this.calculatePerformanceMetrics(steps, decisionTree.allDecisions);

    // Generate explanation
    const explanation: AgentExplanation = {
      agentId,
      agentName: this.getAgentName(agentId),
      task: decisionTree.rootDecision.question,
      approach: this.summarizeApproach(steps, decisionTree.allDecisions),
      keyDecisions: this.extractKeyDecisions(decisionTree.allDecisions),
      reasoningSteps: steps,
      performanceMetrics,
      recommendations: this.generateRecommendations(steps, decisionTree.allDecisions),
      limitations: this.identifyLimitations(steps, decisionTree.allDecisions)
    };

    // Clean up session
    this.activeReasoningSessions.delete(agentId);
    
    return explanation;
  }

  /**
   * Get current reasoning state for an agent
   */
  getCurrentReasoning(agentId: string): { steps: ReasoningStep[], decisions: Decision[] } | null {
    const sessionId = this.activeReasoningSessions.get(agentId);
    if (!sessionId) return null;

    const steps = this.reasoningSteps.get(sessionId) || [];
    const decisionTree = this.decisionTrees.get(sessionId);
    const decisions = decisionTree?.allDecisions || [];

    return { steps, decisions };
  }

  /**
   * Generate reasoning summary for streaming
   */
  generateReasoningSummary(agentId: string): string {
    const current = this.getCurrentReasoning(agentId);
    if (!current) return 'No active reasoning session';

    const latestStep = current.steps[current.steps.length - 1];
    const latestDecision = current.decisions[current.decisions.length - 1];

    if (latestStep) {
      return `${latestStep.stepType.toUpperCase()}: ${latestStep.description} (Confidence: ${Math.round(latestStep.confidence * 100)}%)`;
    } else if (latestDecision) {
      return `DECISION: ${latestDecision.question} → ${latestDecision.answer} (Confidence: ${Math.round(latestDecision.confidence * 100)}%)`;
    }

    return 'Initializing reasoning process...';
  }

  /**
   * Calculate overall confidence from steps and decisions
   */
  private calculateOverallConfidence(steps: ReasoningStep[], decisions: Decision[]): number {
    const allConfidences = [
      ...steps.map(s => s.confidence),
      ...decisions.map(d => d.confidence)
    ];

    if (allConfidences.length === 0) return 0;

    // Weighted average with more recent items having higher weight
    const weights = allConfidences.map((_, index) => Math.pow(1.1, index));
    const weightedSum = allConfidences.reduce((sum, conf, index) => sum + conf * weights[index], 0);
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);

    return weightedSum / totalWeight;
  }

  /**
   * Calculate performance metrics
   */
  private calculatePerformanceMetrics(steps: ReasoningStep[], decisions: Decision[]): AgentPerformanceMetrics {
    const executionTime = steps.reduce((sum, step) => sum + step.duration, 0);
    const confidenceScore = this.calculateOverallConfidence(steps, decisions);
    const decisionCount = decisions.length;
    const alternativesConsidered = decisions.reduce((sum, d) => sum + d.alternatives.length, 0) +
                                  steps.reduce((sum, s) => sum + (s.alternatives?.length || 0), 0);
    const optimizationsApplied = steps.filter(s => s.stepType === 'optimization').length;
    const fallbacksUsed = steps.filter(s => s.stepType === 'fallback').length;
    
    // Quality score based on confidence, alternatives considered, and optimization steps
    const qualityScore = Math.min(1, (confidenceScore + 
                                     Math.min(alternativesConsidered / 10, 0.3) + 
                                     Math.min(optimizationsApplied / 5, 0.2)) / 1.5);

    return {
      executionTime,
      confidenceScore,
      decisionCount,
      alternativesConsidered,
      optimizationsApplied,
      fallbacksUsed,
      qualityScore
    };
  }

  /**
   * Extract key decisions from all decisions
   */
  private extractKeyDecisions(decisions: Decision[]): Decision[] {
    return decisions
      .filter(d => d.confidence > 0.7 || d.alternatives.length > 2)
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 5); // Top 5 key decisions
  }

  /**
   * Summarize the agent's approach
   */
  private summarizeApproach(steps: ReasoningStep[], decisions: Decision[]): string {
    const analysisSteps = steps.filter(s => s.stepType === 'analysis').length;
    const decisionSteps = decisions.length;
    const optimizationSteps = steps.filter(s => s.stepType === 'optimization').length;
    const validationSteps = steps.filter(s => s.stepType === 'validation').length;

    return `Systematic approach with ${analysisSteps} analysis steps, ${decisionSteps} key decisions, ` +
           `${optimizationSteps} optimizations, and ${validationSteps} validation checks.`;
  }

  /**
   * Generate recommendations based on reasoning
   */
  private generateRecommendations(steps: ReasoningStep[], decisions: Decision[]): string[] {
    const recommendations: string[] = [];

    // Low confidence recommendations
    const lowConfidenceDecisions = decisions.filter(d => d.confidence < 0.6);
    if (lowConfidenceDecisions.length > 0) {
      recommendations.push(`Consider reviewing ${lowConfidenceDecisions.length} low-confidence decisions for potential improvement`);
    }

    // Alternative exploration
    const decisionsWithFewAlternatives = decisions.filter(d => d.alternatives.length < 2);
    if (decisionsWithFewAlternatives.length > decisions.length * 0.5) {
      recommendations.push('Consider exploring more alternatives for key decisions to improve outcome quality');
    }

    // Optimization opportunities
    const optimizationSteps = steps.filter(s => s.stepType === 'optimization');
    if (optimizationSteps.length === 0) {
      recommendations.push('Consider adding optimization steps to improve solution quality');
    }

    return recommendations;
  }

  /**
   * Identify limitations in the reasoning process
   */
  private identifyLimitations(steps: ReasoningStep[], decisions: Decision[]): string[] {
    const limitations: string[] = [];

    // Time constraints
    const totalTime = steps.reduce((sum, step) => sum + step.duration, 0);
    if (totalTime < 1000) { // Less than 1 second
      limitations.push('Limited reasoning time may have constrained thorough analysis');
    }

    // Confidence limitations
    const avgConfidence = this.calculateOverallConfidence(steps, decisions);
    if (avgConfidence < 0.7) {
      limitations.push('Lower confidence scores indicate uncertainty in some decisions');
    }

    // Fallback usage
    const fallbackSteps = steps.filter(s => s.stepType === 'fallback');
    if (fallbackSteps.length > 0) {
      limitations.push(`${fallbackSteps.length} fallback strategies were used, indicating potential issues with primary approaches`);
    }

    return limitations;
  }

  /**
   * Get agent name from ID
   */
  private getAgentName(agentId: string): string {
    const nameMap: Record<string, string> = {
      'user-story-agent': 'User Story Agent',
      'task-agent': 'Task Generation Agent',
      'test-agent': 'Test Generation Agent',
      'manager-agent': 'Manager Agent'
    };
    return nameMap[agentId] || agentId;
  }
}

// Global instance
export const agentReasoningTracker = new AgentReasoningTracker();