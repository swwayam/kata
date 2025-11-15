import { TestAgent } from '../test-agent';
import type { 
  TestAgentInput, 
  WorkflowContext, 
  UserRules, 
  UserStory, 
  Task 
} from '../types';

/**
 * Example usage of the TestAgent for generating BDD test cases
 */
export async function testAgentExample() {
  // Create a TestAgent instance
  const testAgent = new TestAgent();

  // Sample user story
  const userStory: UserStory = {
    id: 'story-1',
    title: 'User Registration Feature',
    description: 'As a new user, I want to register for an account so that I can access the platform',
    acceptanceCriteria: `
      1. User can enter email, username, and password
      2. System validates email format and uniqueness
      3. Password must meet security requirements (8+ chars, special chars)
      4. User receives confirmation email after successful registration
      5. User is redirected to welcome page after registration
      6. Error messages are shown for invalid inputs
    `,
    tasks: [],
    tasksLoading: false,
    tasksLoaded: false,
    exported: false,
    priority: 'High'
  };

  // Sample related tasks
  const tasks: Task[] = [
    {
      id: 'task-1',
      title: 'Create registration form UI',
      description: 'Design and implement the user registration form with email, username, and password fields',
      completed: false,
      category: 'Development',
      estimatedHours: 4
    },
    {
      id: 'task-2',
      title: 'Implement backend validation',
      description: 'Add server-side validation for email format, uniqueness, and password requirements',
      completed: false,
      category: 'Development',
      estimatedHours: 6
    },
    {
      id: 'task-3',
      title: 'Set up email confirmation system',
      description: 'Implement email sending service and confirmation token validation',
      completed: false,
      category: 'Development',
      estimatedHours: 8
    }
  ];

  // Define user rules for test generation
  const userRules: UserRules = {
    userStoryRules: {
      template: 'standard',
      maxLength: 1000,
      includeDefinitionOfDone: true,
      acceptanceCriteriaFormat: 'gherkin',
      priorityScheme: 'moscow'
    },
    taskRules: {
      granularity: 'medium',
      estimationFormat: 'hours',
      includeSubtasks: false,
      maxTasksPerStory: 10,
      taskCategories: ['Development', 'Testing', 'Documentation']
    },
    testRules: {
      coverageLevel: 'comprehensive',
      includeNegativeTests: true,
      includeEdgeCases: true,
      gherkinStyle: 'standard',
      testTypes: ['functional', 'integration', 'ui', 'api']
    },
    globalPreferences: {
      preferredModel: 'gpt-3.5-turbo',
      maxRetries: 3,
      timeout: 30000
    }
  };

  // Create workflow context
  const context: WorkflowContext = {
    requirements: 'Build a user registration system with email confirmation',
    userRules,
    workflowId: 'workflow-registration-001',
    generatedStories: [userStory],
    generatedTasks: tasks,
    metadata: {
      projectType: 'web-application',
      framework: 'Next.js',
      database: 'PostgreSQL'
    }
  };

  // Prepare input for the TestAgent
  const input: TestAgentInput = {
    userStory,
    tasks,
    model: 'gpt-3.5-turbo'
  };

  try {
    console.log('🧪 Generating BDD tests for user registration feature...\n');

    // Execute the TestAgent
    const response = await testAgent.execute(input, context);

    if (response.success && response.data) {
      const result = response.data;

      console.log('✅ BDD Test Generation Successful!');
      console.log(`⏱️  Execution Time: ${response.executionTime}ms`);
      console.log(`🎯 Confidence Score: ${(result.confidence * 100).toFixed(1)}%`);
      console.log(`📊 Coverage: ${result.coverage.coveragePercentage}% (${result.coverage.acceptanceCriteriasCovered}/${result.coverage.totalAcceptanceCriterias} criteria)`);
      console.log(`🧪 Test Suites: ${result.testSuites.length}`);
      console.log(`📝 Total Scenarios: ${result.testSuites.reduce((sum, suite) => sum + suite.scenarios.length, 0)}`);
      
      if (result.coverage.testTypesCovered.length > 0) {
        console.log(`🔍 Test Types: ${result.coverage.testTypesCovered.join(', ')}`);
      }

      console.log('\n📋 Generated Gherkin Tests:');
      console.log('=' .repeat(50));
      console.log(result.bddTests);
      console.log('=' .repeat(50));

      // Show validation results
      if (result.validationResults.isValid) {
        console.log('\n✅ Gherkin Syntax: Valid');
      } else {
        console.log('\n❌ Gherkin Syntax Issues:');
        result.validationResults.syntaxErrors.forEach(error => {
          console.log(`  - ${error}`);
        });
      }

      if (result.validationResults.warnings.length > 0) {
        console.log('\n⚠️  Warnings:');
        result.validationResults.warnings.forEach(warning => {
          console.log(`  - ${warning}`);
        });
      }

      if (result.validationResults.suggestions.length > 0) {
        console.log('\n💡 Suggestions:');
        result.validationResults.suggestions.forEach(suggestion => {
          console.log(`  - ${suggestion}`);
        });
      }

      // Show coverage details
      if (result.coverage.uncoveredCriterias.length > 0) {
        console.log('\n📉 Uncovered Acceptance Criteria:');
        result.coverage.uncoveredCriterias.forEach(criteria => {
          console.log(`  - ${criteria}`);
        });
      }

      console.log(`\n🤖 Agent Reasoning: ${result.reasoning}`);

      return result;
    } else {
      console.error('❌ BDD Test Generation Failed:');
      console.error(`Error: ${response.error}`);
      console.error(`Execution Time: ${response.executionTime}ms`);
      return null;
    }
  } catch (error) {
    console.error('💥 Unexpected Error:', error);
    return null;
  }
}

/**
 * Example with different test rules configurations
 */
export async function testAgentWithDifferentRulesExample() {
  const testAgent = new TestAgent();

  const userStory: UserStory = {
    id: 'story-2',
    title: 'User Login Feature',
    description: 'As a registered user, I want to log in to my account so that I can access my dashboard',
    acceptanceCriteria: `
      1. User can enter email and password
      2. System validates credentials against database
      3. User is redirected to dashboard on success
      4. Error message shown for invalid credentials
      5. Account is locked after 5 failed attempts
    `,
    tasks: [],
    tasksLoading: false,
    tasksLoaded: false,
    exported: false,
    priority: 'High'
  };

  // Different rule configurations to demonstrate flexibility
  const configurations = [
    {
      name: 'Basic Coverage',
      rules: {
        coverageLevel: 'basic' as const,
        includeNegativeTests: false,
        includeEdgeCases: false,
        gherkinStyle: 'concise' as const,
        testTypes: ['functional' as const]
      }
    },
    {
      name: 'Comprehensive Coverage',
      rules: {
        coverageLevel: 'comprehensive' as const,
        includeNegativeTests: true,
        includeEdgeCases: true,
        gherkinStyle: 'standard' as const,
        testTypes: ['functional' as const, 'integration' as const, 'ui' as const, 'security' as const]
      }
    },
    {
      name: 'Exhaustive Coverage',
      rules: {
        coverageLevel: 'exhaustive' as const,
        includeNegativeTests: true,
        includeEdgeCases: true,
        gherkinStyle: 'verbose' as const,
        testTypes: ['functional' as const, 'integration' as const, 'ui' as const, 'api' as const, 'security' as const]
      }
    }
  ];

  console.log('🧪 Testing different rule configurations...\n');

  for (const config of configurations) {
    console.log(`\n📋 Configuration: ${config.name}`);
    console.log('-'.repeat(30));

    const userRules: UserRules = {
      userStoryRules: {
        template: 'standard',
        maxLength: 1000,
        includeDefinitionOfDone: true,
        acceptanceCriteriaFormat: 'gherkin',
        priorityScheme: 'moscow'
      },
      taskRules: {
        granularity: 'medium',
        estimationFormat: 'hours',
        includeSubtasks: false,
        maxTasksPerStory: 10,
        taskCategories: ['Development', 'Testing']
      },
      testRules: config.rules,
      globalPreferences: {
        preferredModel: 'gpt-3.5-turbo',
        maxRetries: 3,
        timeout: 30000
      }
    };

    const context: WorkflowContext = {
      requirements: 'Build a secure user authentication system',
      userRules,
      workflowId: `workflow-login-${config.name.toLowerCase().replace(' ', '-')}`,
      generatedStories: [userStory]
    };

    const input: TestAgentInput = {
      userStory,
      model: 'gpt-3.5-turbo'
    };

    try {
      const response = await testAgent.execute(input, context);

      if (response.success && response.data) {
        const result = response.data;
        console.log(`✅ Success - Confidence: ${(result.confidence * 100).toFixed(1)}%`);
        console.log(`📊 Coverage: ${result.coverage.coveragePercentage}%`);
        console.log(`🧪 Scenarios: ${result.testSuites.reduce((sum, suite) => sum + suite.scenarios.length, 0)}`);
        console.log(`🔍 Test Types: ${result.coverage.testTypesCovered.join(', ')}`);
      } else {
        console.log(`❌ Failed: ${response.error}`);
      }
    } catch (error) {
      console.log(`💥 Error: ${error}`);
    }
  }
}

// Export for use in other examples or demos
export { testAgentExample as default };