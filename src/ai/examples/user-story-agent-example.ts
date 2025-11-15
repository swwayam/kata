/**
 * Example usage of the UserStoryAgent
 * This file demonstrates how to use the UserStoryAgent in practice
 */

import { UserStoryAgent } from '../user-story-agent';
import { UserRules, WorkflowContext, UserStoryAgentInput } from '../types';

// Example function showing how to use the UserStoryAgent
export async function demonstrateUserStoryAgent() {
  // Create an instance of the UserStoryAgent
  const agent = new UserStoryAgent();

  // Define user rules for story generation
  const userRules: UserRules = {
    userStoryRules: {
      template: 'standard',
      maxLength: 500,
      includeDefinitionOfDone: true,
      acceptanceCriteriaFormat: 'gherkin',
      priorityScheme: 'moscow'
    },
    taskRules: {
      granularity: 'medium',
      estimationFormat: 'story-points',
      includeSubtasks: true,
      maxTasksPerStory: 5,
      taskCategories: ['development', 'testing', 'documentation']
    },
    testRules: {
      coverageLevel: 'comprehensive',
      includeNegativeTests: true,
      includeEdgeCases: true,
      gherkinStyle: 'standard',
      testTypes: ['functional', 'integration']
    },
    globalPreferences: {
      preferredModel: 'gpt-3.5-turbo',
      maxRetries: 3,
      timeout: 30000
    }
  };

  // Create workflow context
  const context: WorkflowContext = {
    requirements: 'Build a user authentication system with login, registration, and password reset functionality',
    userRules,
    workflowId: 'demo-workflow-001'
  };

  // Create input for the agent
  const input: UserStoryAgentInput = {
    requirements: context.requirements,
    storyCount: 5,
    model: 'gpt-3.5-turbo'
  };

  try {
    console.log('🚀 Generating user stories...');
    
    // Execute the agent
    const response = await agent.execute(input, context);

    if (response.success && response.data) {
      console.log('✅ User stories generated successfully!');
      console.log(`📊 Generated ${response.data.stories.length} stories`);
      console.log(`🧠 Agent reasoning: ${response.reasoning}`);
      console.log(`⏱️ Execution time: ${response.executionTime}ms`);
      console.log(`🎯 Confidence: ${(response.data.confidence * 100).toFixed(1)}%`);

      // Display the generated stories
      response.data.stories.forEach((story, index) => {
        console.log(`\n📝 Story ${index + 1}:`);
        console.log(`   Title: ${story.title}`);
        console.log(`   Priority: ${story.priority}`);
        console.log(`   Effort: ${story.estimatedEffort} points`);
        console.log(`   Description: ${story.description.substring(0, 100)}...`);
      });

      // Demonstrate story refinement
      console.log('\n🔄 Refining stories based on feedback...');
      
      const refinedStories = await agent.refineStories(
        response.data.stories,
        'Add more detailed acceptance criteria and include security considerations',
        userRules.userStoryRules,
        'gpt-3.5-turbo'
      );

      console.log(`✅ Refined ${refinedStories.length} stories`);
      
      return {
        originalStories: response.data.stories,
        refinedStories,
        executionTime: response.executionTime,
        confidence: response.data.confidence
      };

    } else {
      console.error('❌ Failed to generate user stories:', response.error);
      throw new Error(response.error || 'Unknown error');
    }

  } catch (error) {
    console.error('💥 Error during user story generation:', error);
    throw error;
  }
}

// Example of using different templates
export async function demonstrateTemplateVariations() {
  const agent = new UserStoryAgent();
  const baseRequirements = 'Create a task management application';

  const templates: Array<{ name: string; template: 'minimal' | 'standard' | 'detailed' }> = [
    { name: 'Minimal Stories', template: 'minimal' },
    { name: 'Standard Stories', template: 'standard' },
    { name: 'Detailed Stories', template: 'detailed' }
  ];

  const results = [];

  for (const { name, template } of templates) {
    console.log(`\n🎨 Generating ${name}...`);

    const userRules: UserRules = {
      userStoryRules: {
        template,
        maxLength: template === 'detailed' ? 1000 : 500,
        includeDefinitionOfDone: template !== 'minimal',
        acceptanceCriteriaFormat: 'gherkin',
        priorityScheme: 'moscow'
      },
      taskRules: {
        granularity: 'medium',
        estimationFormat: 'story-points',
        includeSubtasks: true,
        maxTasksPerStory: 5,
        taskCategories: []
      },
      testRules: {
        coverageLevel: 'basic',
        includeNegativeTests: false,
        includeEdgeCases: false,
        gherkinStyle: 'standard',
        testTypes: ['functional']
      },
      globalPreferences: {
        preferredModel: 'gpt-3.5-turbo',
        maxRetries: 3,
        timeout: 30000
      }
    };

    const context: WorkflowContext = {
      requirements: baseRequirements,
      userRules,
      workflowId: `template-demo-${template}`
    };

    const input: UserStoryAgentInput = {
      requirements: baseRequirements,
      model: 'gpt-3.5-turbo'
    };

    try {
      const response = await agent.execute(input, context);
      
      if (response.success && response.data) {
        console.log(`   ✅ Generated ${response.data.stories.length} ${template} stories`);
        results.push({
          template,
          stories: response.data.stories,
          confidence: response.data.confidence
        });
      }
    } catch (error) {
      console.error(`   ❌ Failed to generate ${template} stories:`, error);
    }
  }

  return results;
}

// Example showing validation and error handling
export async function demonstrateValidationAndErrorHandling() {
  const agent = new UserStoryAgent();

  console.log('🧪 Testing input validation...');

  // Test cases for validation
  const testCases = [
    {
      name: 'Valid input',
      input: { requirements: 'Build a user authentication system', storyCount: 3 },
      shouldPass: true
    },
    {
      name: 'Empty requirements',
      input: { requirements: '', storyCount: 3 },
      shouldPass: false
    },
    {
      name: 'Too short requirements',
      input: { requirements: 'short', storyCount: 3 },
      shouldPass: false
    },
    {
      name: 'Invalid story count (too high)',
      input: { requirements: 'Build a user authentication system', storyCount: 25 },
      shouldPass: false
    },
    {
      name: 'Invalid story count (zero)',
      input: { requirements: 'Build a user authentication system', storyCount: 0 },
      shouldPass: false
    }
  ];

  for (const testCase of testCases) {
    const isValid = agent.validateInput(testCase.input);
    const result = isValid === testCase.shouldPass ? '✅' : '❌';
    console.log(`   ${result} ${testCase.name}: ${isValid ? 'Valid' : 'Invalid'}`);
  }

  console.log('\n🧪 Testing rule application...');

  const userRules: UserRules = {
    userStoryRules: {
      template: 'minimal',
      maxLength: 300,
      includeDefinitionOfDone: false,
      acceptanceCriteriaFormat: 'bullets',
      priorityScheme: 'numeric'
    },
    taskRules: {
      granularity: 'fine',
      estimationFormat: 'hours',
      includeSubtasks: false,
      maxTasksPerStory: 3,
      taskCategories: []
    },
    testRules: {
      coverageLevel: 'basic',
      includeNegativeTests: false,
      includeEdgeCases: false,
      gherkinStyle: 'concise',
      testTypes: ['functional']
    },
    globalPreferences: {
      preferredModel: 'gpt-4',
      maxRetries: 2,
      timeout: 20000
    }
  };

  const input = { requirements: 'Build a simple todo app' };
  const modifiedInput = agent.applyRules(userRules, input);

  console.log('   📝 Original input:', input);
  console.log('   🔧 Modified input:', modifiedInput);
  console.log(`   📊 Applied story count: ${(modifiedInput as any).storyCount} (minimal template default)`);
  console.log(`   🤖 Applied model: ${(modifiedInput as any).model} (from global preferences)`);
}

// Run examples if this file is executed directly
if (require.main === module) {
  console.log('🎯 UserStoryAgent Examples\n');
  
  demonstrateUserStoryAgent()
    .then(() => console.log('\n✅ Basic demonstration completed'))
    .catch(error => console.error('❌ Basic demonstration failed:', error));

  demonstrateTemplateVariations()
    .then(() => console.log('\n✅ Template variations completed'))
    .catch(error => console.error('❌ Template variations failed:', error));

  demonstrateValidationAndErrorHandling()
    .then(() => console.log('\n✅ Validation and error handling completed'))
    .catch(error => console.error('❌ Validation and error handling failed:', error));
}