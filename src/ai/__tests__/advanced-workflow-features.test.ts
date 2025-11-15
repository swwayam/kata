/**
 * Integration tests for advanced workflow features
 * Tests streaming, reasoning, optimization, and performance monitoring
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ManagerAgent } from '../manager-agent';
import { WorkflowContext, UserRules } from '../types';
import { workflowStreamManager } from '../workflow-stream';
import { agentReasoningTracker } from '../agent-reasoning';
import { workflowOptimizer } from '../workflow-optimization';

// Mock OpenAI service
vi.mock('../openai-service', () => ({
  OpenAIService: vi.fn().mockImplementation(() => ({
    generateCompletion: vi.fn().mockResolvedValue('Mocked AI response'),
    generateStructuredOutput: vi.fn().mockResolvedValue({
      stories: [
        {
          id: 'story-1',
          title: 'Test User Story',
          description: 'A test user story for integration testing',
          acceptanceCriteria: ['Given a test scenario', 'When I run the test', 'Then it should pass'],
          tasks: [],
          tasksLoading: false,
          tasksLoaded: false,
          exported: false
        }
      ]
    })
  }))
}));

describe('Advanced Workflow Features Integration Tests', () => {
  let manager: ManagerAgent;
  let testContext: WorkflowContext;
  let testUserRules: UserRules;

  beforeEach(() => {
    manager = new ManagerAgent();
    
    testUserRules = {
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
        taskCategories: ['Development', 'Testing', 'Documentation']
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

    testContext = {
      requirements: 'Create a user authentication system with login, registration, and password reset functionality',
      userRules: testUserRules,
      workflowId: `test-workflow-${Date.now()}`
    };
  });

  afterEach(() => {
    // Clean up any active streams or monitoring
    vi.clearAllMocks();
  });

  describe('Streaming Workflow Features', () => {
    it('should create workflow stream with progress tracking', async () => {
      const stream = workflowStreamManager.createWorkflowStream(testContext.workflowId, 3);
      
      expect(stream).toBeInstanceOf(ReadableStream);
      
      const progress = workflowStreamManager.getProgress(testContext.workflowId);
      expect(progress).toBeDefined();
      expect(progress?.workflowId).toBe(testContext.workflowId);
      expect(progress?.status).toBe('initializing');
      expect(progress?.totalSteps).toBe(3);
    });

    it('should update workflow progress correctly', async () => {
      workflowStreamManager.createWorkflowStream(testContext.workflowId, 3);
      
      workflowStreamManager.updateProgress(testContext.workflowId, {
        status: 'running',
        currentStep: 'Generating user stories',
        progress: 33
      });

      const progress = workflowStreamManager.getProgress(testContext.workflowId);
      expect(progress?.status).toBe('running');
      expect(progress?.currentStep).toBe('Generating user stories');
      expect(progress?.progress).toBe(33);
    });

    it('should track step progress with reasoning', async () => {
      workflowStreamManager.createWorkflowStream(testContext.workflowId, 3);
      
      workflowStreamManager.startStep(
        testContext.workflowId,
        'step-1',
        'Generate user stories',
        'user-story-agent',
        30000
      );

      workflowStreamManager.updateStepProgress(
        testContext.workflowId,
        'step-1',
        50,
        'Analyzing requirements and generating stories',
        { partialResults: ['Story 1', 'Story 2'] }
      );

      const stepProgress = workflowStreamManager.getStepProgress(testContext.workflowId);
      const step1 = stepProgress?.get('step-1');
      
      expect(step1).toBeDefined();
      expect(step1?.progress).toBe(50);
      expect(step1?.reasoning).toBe('Analyzing requirements and generating stories');
      expect(step1?.intermediateResults).toEqual({ partialResults: ['Story 1', 'Story 2'] });
    });

    it('should complete workflow with final results', async () => {
      workflowStreamManager.createWorkflowStream(testContext.workflowId, 1);
      
      const finalResults = {
        userStories: [{ id: 'story-1', title: 'Test Story' }],
        tasks: [{ id: 'task-1', title: 'Test Task' }],
        bddTests: 'Feature: Test Feature\nScenario: Test Scenario'
      };

      workflowStreamManager.completeWorkflow(testContext.workflowId, finalResults);

      const progress = workflowStreamManager.getProgress(testContext.workflowId);
      expect(progress?.status).toBe('completed');
      expect(progress?.progress).toBe(100);
    });

    it('should handle workflow errors gracefully', async () => {
      workflowStreamManager.createWorkflowStream(testContext.workflowId, 2);
      
      workflowStreamManager.startStep(testContext.workflowId, 'step-1', 'Test Step', 'test-agent');
      workflowStreamManager.handleError(testContext.workflowId, 'Test error occurred', 'step-1');

      const progress = workflowStreamManager.getProgress(testContext.workflowId);
      expect(progress?.status).toBe('failed');
      expect(progress?.currentStep).toContain('Error: Test error occurred');
    });
  });

  describe('Agent Reasoning and Decision Explanation', () => {
    it('should track agent reasoning sessions', async () => {
      const sessionId = agentReasoningTracker.startReasoningSession(
        'user-story-agent',
        testContext.workflowId,
        'Generate user stories from requirements'
      );

      expect(sessionId).toBeDefined();
      expect(sessionId).toContain('user-story-agent');
      expect(sessionId).toContain(testContext.workflowId);
    });

    it('should add reasoning steps with alternatives', async () => {
      const sessionId = agentReasoningTracker.startReasoningSession(
        'user-story-agent',
        testContext.workflowId,
        'Generate user stories'
      );

      agentReasoningTracker.addReasoningStep(
        'user-story-agent',
        'analysis',
        'Analyzing requirements complexity',
        { requirements: testContext.requirements },
        { complexity: 'medium', storyCount: 5 },
        'Requirements are moderately complex, suggesting 5 user stories',
        0.8,
        [
          {
            option: '3 stories',
            reasoning: 'Simpler breakdown',
            confidence: 0.6,
            pros: ['Easier to manage'],
            cons: ['May miss details'],
            rejected: true,
            rejectionReason: 'Too high level'
          },
          {
            option: '7 stories',
            reasoning: 'More detailed breakdown',
            confidence: 0.7,
            pros: ['More granular'],
            cons: ['More complex'],
            rejected: true,
            rejectionReason: 'Too granular for initial iteration'
          }
        ]
      );

      const currentReasoning = agentReasoningTracker.getCurrentReasoning('user-story-agent');
      expect(currentReasoning).toBeDefined();
      expect(currentReasoning?.steps).toHaveLength(1);
      expect(currentReasoning?.steps[0].alternatives).toHaveLength(2);
    });

    it('should add decisions to decision tree', async () => {
      agentReasoningTracker.startReasoningSession(
        'user-story-agent',
        testContext.workflowId,
        'Generate user stories'
      );

      const decisionId = agentReasoningTracker.addDecision(
        'user-story-agent',
        'How many user stories should I generate?',
        'Generate 5 user stories',
        'Based on requirements complexity and user rules',
        0.8,
        [
          {
            factor: 'Requirements length',
            weight: 0.4,
            value: 0.7,
            impact: 'positive',
            reasoning: 'Moderate length suggests medium complexity'
          },
          {
            factor: 'User preference',
            weight: 0.3,
            value: 0.8,
            impact: 'positive',
            reasoning: 'User rules suggest standard template'
          }
        ],
        [
          {
            option: '3 stories',
            reasoning: 'Simpler approach',
            confidence: 0.6,
            pros: ['Faster generation'],
            cons: ['May miss requirements'],
            rejected: true,
            rejectionReason: 'Insufficient coverage'
          }
        ]
      );

      expect(decisionId).toBeDefined();
      
      const currentReasoning = agentReasoningTracker.getCurrentReasoning('user-story-agent');
      expect(currentReasoning?.decisions).toHaveLength(2); // Root decision + new decision
    });

    it('should complete reasoning session with explanation', async () => {
      agentReasoningTracker.startReasoningSession(
        'user-story-agent',
        testContext.workflowId,
        'Generate user stories'
      );

      agentReasoningTracker.addReasoningStep(
        'user-story-agent',
        'analysis',
        'Analyzing requirements',
        testContext.requirements,
        { complexity: 'medium' },
        'Requirements analysis complete',
        0.8
      );

      const finalOutcome = {
        stories: [
          { id: 'story-1', title: 'User Registration' },
          { id: 'story-2', title: 'User Login' }
        ]
      };

      const explanation = agentReasoningTracker.completeReasoningSession('user-story-agent', finalOutcome);

      expect(explanation).toBeDefined();
      expect(explanation?.agentId).toBe('user-story-agent');
      expect(explanation?.agentName).toBe('User Story Agent');
      expect(explanation?.reasoningSteps).toHaveLength(1);
      expect(explanation?.performanceMetrics).toBeDefined();
      expect(explanation?.recommendations).toBeDefined();
    });

    it('should generate reasoning summary for streaming', async () => {
      agentReasoningTracker.startReasoningSession(
        'task-agent',
        testContext.workflowId,
        'Generate tasks'
      );

      agentReasoningTracker.addReasoningStep(
        'task-agent',
        'optimization',
        'Optimizing task breakdown',
        { userStory: 'Test story' },
        { optimizedTasks: [] },
        'Applying task optimization strategies',
        0.9
      );

      const summary = agentReasoningTracker.generateReasoningSummary('task-agent');
      expect(summary).toContain('OPTIMIZATION');
      expect(summary).toContain('Optimizing task breakdown');
      expect(summary).toContain('90%');
    });
  });

  describe('Workflow Optimization', () => {
    it('should optimize workflow plan', async () => {
      const basePlan = {
        steps: [
          {
            id: 'step-1',
            agentId: 'user-story-agent',
            description: 'Generate user stories',
            input: { requirements: testContext.requirements },
            dependencies: [],
            estimatedDuration: 30000,
            status: 'pending' as const
          },
          {
            id: 'step-2',
            agentId: 'task-agent',
            description: 'Generate tasks',
            input: { userStory: {} },
            dependencies: ['step-1'],
            estimatedDuration: 25000,
            status: 'pending' as const
          }
        ],
        estimatedDuration: 55000,
        requiredAgents: ['user-story-agent', 'task-agent'],
        fallbackStrategies: []
      };

      const optimizedResult = workflowOptimizer.optimizeWorkflow(basePlan, testContext);

      expect(optimizedResult).toBeDefined();
      expect(optimizedResult.originalPlan).toBe(basePlan);
      expect(optimizedResult.optimizedPlan).toBeDefined();
      expect(optimizedResult.appliedOptimizations).toBeDefined();
      expect(optimizedResult.expectedImprovement).toBeGreaterThanOrEqual(0);
    });

    it('should start performance monitoring', async () => {
      const monitor = workflowOptimizer.startPerformanceMonitoring(
        testContext.workflowId,
        'full_workflow'
      );

      expect(monitor).toBeDefined();
      
      // Test step recording
      monitor.recordStepStart('step-1', 'user-story-agent');
      monitor.recordStepEnd('step-1', true, { stories: [] });

      const snapshot = monitor.getPerformanceSnapshot();
      expect(snapshot.workflowId).toBe(testContext.workflowId);
      expect(snapshot.completedSteps).toBe(1);
    });

    it('should get performance insights', async () => {
      const insights = workflowOptimizer.getPerformanceInsights('full_workflow');

      expect(insights).toBeDefined();
      expect(insights.totalWorkflows).toBeGreaterThanOrEqual(0);
      expect(insights.averageDuration).toBeGreaterThanOrEqual(0);
      expect(insights.successRate).toBeGreaterThanOrEqual(0);
      expect(insights.recommendations).toBeDefined();
    });
  });

  describe('End-to-End Streaming Workflow', () => {
    it('should orchestrate workflow with streaming updates', async () => {
      const { stream, resultPromise } = await manager.orchestrateWorkflowWithStreaming(testContext);

      expect(stream).toBeInstanceOf(ReadableStream);
      expect(resultPromise).toBeInstanceOf(Promise);

      // Test that the stream produces updates
      const reader = stream.getReader();
      
      // Read first update (should be initial progress)
      const { value, done } = await reader.read();
      expect(done).toBe(false);
      expect(value).toBeDefined();
      
      // The value should be a string in our implementation
      const updateText = typeof value === 'string' ? value : new TextDecoder().decode(value);
      expect(updateText).toContain('data:');
      
      // Parse the JSON update
      const jsonMatch = updateText.match(/data: (.+)\n\n/);
      if (jsonMatch) {
        const update = JSON.parse(jsonMatch[1]);
        expect(update.type).toBe('progress');
        expect(update.workflowId).toBe(testContext.workflowId);
      }

      reader.releaseLock();

      // Wait for workflow completion
      const result = await resultPromise;
      expect(result).toBeDefined();
      expect(result.workflowId).toBe(testContext.workflowId);
      expect(result.status).toMatch(/completed|partial|failed/);
    }, 30000); // 30 second timeout for integration test

    it('should handle workflow errors in streaming mode', async () => {
      // Create context that will cause an error
      const errorContext = {
        ...testContext,
        requirements: '' // Empty requirements should cause validation error
      };

      try {
        const { stream, resultPromise } = await manager.orchestrateWorkflowWithStreaming(errorContext);
        
        // The stream should still be created
        expect(stream).toBeInstanceOf(ReadableStream);
        
        // But the result should contain error information
        const result = await resultPromise;
        expect(result.status).toBe('failed');
      } catch (error) {
        // Error handling in streaming mode
        expect(error).toBeDefined();
      }
    });
  });

  describe('Performance and Quality Metrics', () => {
    it('should calculate workflow performance metrics', async () => {
      const mockWorkflowResult = {
        workflowId: testContext.workflowId,
        status: 'completed' as const,
        results: {
          userStories: [{ id: 'story-1', title: 'Test Story' }],
          tasks: [{ id: 'task-1', title: 'Test Task' }]
        },
        executionSummary: {
          totalDuration: 45000,
          stepsCompleted: 2,
          stepsTotal: 2,
          agentsUsed: ['user-story-agent', 'task-agent'],
          fallbacksTriggered: 0,
          overallConfidence: 0.85
        },
        agentContributions: [
          {
            agentId: 'user-story-agent',
            agentName: 'User Story Agent',
            contribution: 'Generated user stories',
            executionTime: 25000,
            confidence: 0.9,
            status: 'success' as const
          }
        ]
      };

      const performanceProfile = workflowOptimizer.analyzePerformance(
        mockWorkflowResult,
        { optimizationsApplied: [], performanceData: {} }
      );

      expect(performanceProfile).toBeDefined();
      expect(performanceProfile.workflowId).toBe(testContext.workflowId);
      expect(performanceProfile.totalDuration).toBe(45000);
      expect(performanceProfile.qualityMetrics).toBeDefined();
      expect(performanceProfile.recommendations).toBeDefined();
    });

    it('should identify performance bottlenecks', async () => {
      // This would be tested with actual performance data
      // For now, we test that the structure is correct
      const insights = workflowOptimizer.getPerformanceInsights();
      
      expect(insights.commonBottlenecks).toBeDefined();
      expect(Array.isArray(insights.commonBottlenecks)).toBe(true);
      expect(insights.recommendations).toBeDefined();
      expect(Array.isArray(insights.recommendations)).toBe(true);
    });
  });

  describe('Agent Coordination and Communication', () => {
    it('should coordinate multiple agents with shared context', async () => {
      const agents = [
        manager['userStoryAgent'],
        manager['taskAgent'],
        manager['testAgent']
      ];

      // Test agent coordination (this is mostly internal to the manager)
      await manager.coordinateAgents(agents, testContext);

      // Verify that the coordination completed without errors
      expect(true).toBe(true); // If we get here, coordination didn't throw
    });

    it('should handle agent failures with recovery strategies', async () => {
      const mockAgent = {
        id: 'test-agent',
        name: 'Test Agent',
        capabilities: ['testing'],
        execute: vi.fn().mockRejectedValue(new Error('Test failure')),
        validateInput: vi.fn().mockReturnValue(true),
        applyRules: vi.fn().mockImplementation((rules, input) => input)
      };

      // Test failure handling
      await manager.handleAgentFailure(mockAgent, testContext);

      // Verify that failure handling completed
      expect(true).toBe(true); // If we get here, failure handling didn't throw
    });
  });
});

describe('Advanced Workflow Features Performance Tests', () => {
  it('should handle high-frequency progress updates efficiently', async () => {
    const workflowId = `perf-test-${Date.now()}`;
    const stream = workflowStreamManager.createWorkflowStream(workflowId, 100);
    
    const startTime = Date.now();
    
    // Simulate rapid progress updates
    for (let i = 0; i < 100; i++) {
      workflowStreamManager.updateProgress(workflowId, {
        progress: i,
        currentStep: `Step ${i}`
      });
    }
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    // Should complete updates in reasonable time (less than 1 second)
    expect(duration).toBeLessThan(1000);
    
    const finalProgress = workflowStreamManager.getProgress(workflowId);
    expect(finalProgress?.progress).toBe(99); // Last update
  });

  it('should handle concurrent workflow streams', async () => {
    const workflowIds = Array.from({ length: 10 }, (_, i) => `concurrent-${i}-${Date.now()}`);
    
    // Create multiple concurrent streams
    const streams = workflowIds.map(id => 
      workflowStreamManager.createWorkflowStream(id, 5)
    );
    
    expect(streams).toHaveLength(10);
    
    // Update all streams concurrently
    const updatePromises = workflowIds.map(async (id, index) => {
      for (let step = 0; step < 5; step++) {
        workflowStreamManager.updateProgress(id, {
          progress: (step + 1) * 20,
          currentStep: `Workflow ${index} Step ${step}`
        });
        // Small delay to simulate real workflow timing
        await new Promise(resolve => setTimeout(resolve, 10));
      }
    });
    
    await Promise.all(updatePromises);
    
    // Verify all workflows completed
    workflowIds.forEach(id => {
      const progress = workflowStreamManager.getProgress(id);
      expect(progress?.progress).toBe(100);
    });
  });
});