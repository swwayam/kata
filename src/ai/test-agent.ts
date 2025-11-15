import { z } from 'zod';
import { BaseAgent } from './agent';
import { AgentInput, AgentResponse, WorkflowContext, UserRules, TestRules, UserStory, Task } from './types';
import { openAIService } from './openai-service';

// Zod schema for validating generated BDD tests
const BddTestSchema = z.object({
    testSuites: z.array(z.object({
        feature: z.string().min(5).max(200),
        description: z.string().min(10).max(500),
        scenarios: z.array(z.object({
            scenario: z.string().min(5).max(200),
            given: z.array(z.string()),
            when: z.array(z.string()),
            then: z.array(z.string()),
            tags: z.array(z.string()).optional(),
            type: z.enum(['functional', 'integration', 'ui', 'api', 'security']).optional()
        }))
    }))
});

export interface TestAgentInput extends AgentInput {
    userStory: UserStory;
    tasks?: Task[];
    model?: string;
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

/**
 * Specialized agent for generating comprehensive BDD test cases from user stories and tasks
 */
export class TestAgent extends BaseAgent {
    constructor() {
        super(
            'test-agent',
            'BDD Test Generation Agent',
            ['bdd-test-generation', 'gherkin-validation', 'test-coverage-analysis', 'scenario-creation']
        );
    }

    /**
     * Execute BDD test generation with comprehensive coverage
     */
    async execute(input: AgentInput, context: WorkflowContext): Promise<AgentResponse<TestGenerationResult>> {
        const startTime = Date.now();

        try {
            // Validate input and context
            if (!this.validateInput(input) || !this.validateContext(context)) {
                return this.createErrorResponse('Invalid input or context provided', Date.now() - startTime);
            }

            const testInput = input as TestAgentInput;

            // Apply user rules to modify input
            const modifiedInput = this.applyRules(context.userRules, testInput) as TestAgentInput;

            // Generate BDD tests with comprehensive coverage
            const result = await this.generateBddTests(
                modifiedInput.userStory,
                context.userRules.testRules,
                modifiedInput.tasks || [],
                context,
                modifiedInput.model || 'gpt-3.5-turbo'
            );

            const executionTime = Date.now() - startTime;

            return this.createSuccessResponse(result, executionTime, result.reasoning);
        } catch (error) {
            const executionTime = Date.now() - startTime;
            const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
            return this.createErrorResponse(`BDD test generation failed: ${errorMessage}`, executionTime);
        }
    }

    /**
     * Generate comprehensive BDD tests from user story and tasks
     */
    async generateBddTests(
        userStory: UserStory,
        rules: TestRules,
        tasks: Task[],
        context: WorkflowContext,
        model: string = 'gpt-3.5-turbo'
    ): Promise<TestGenerationResult> {
        const prompt = this.buildBddTestPrompt(userStory, rules, tasks, context);

        try {
            const openai = openAIService.getInstance();
            const response = await openai.generateStructuredOutput(
                prompt,
                BddTestSchema,
                model,
                {
                    temperature: 0.6,
                    maxTokens: 4000
                }
            );

            // Transform the response to our interfaces
            const testSuites: BddTestSuite[] = response.testSuites.map(suite => ({
                feature: suite.feature,
                description: suite.description,
                scenarios: suite.scenarios.map(scenario => ({
                    scenario: scenario.scenario,
                    given: scenario.given,
                    when: scenario.when,
                    then: scenario.then,
                    tags: scenario.tags || [],
                    type: scenario.type
                }))
            }));

            // Generate Gherkin formatted text
            const bddTests = this.formatAsGherkin(testSuites, rules.gherkinStyle);

            // Validate Gherkin syntax
            const validationResults = this.validateGherkinSyntax(bddTests);

            // Calculate test coverage
            const coverage = this.calculateTestCoverage(testSuites, userStory, tasks);

            return {
                bddTests,
                testSuites,
                reasoning: this.generateReasoning(testSuites, userStory, rules, coverage),
                confidence: this.calculateOverallConfidence(testSuites, userStory, coverage),
                coverage,
                validationResults
            };
        } catch (error) {
            throw new Error(`Failed to generate BDD tests: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    /**
     * Validate Gherkin syntax and structure
     */
    validateGherkinSyntax(gherkinText: string): GherkinValidationResult {
        const lines = gherkinText.split('\n');
        const syntaxErrors: string[] = [];
        const warnings: string[] = [];
        const suggestions: string[] = [];

        let currentFeature = '';
        let currentScenario = '';
        let inScenario = false;
        let hasGiven = false;
        let hasWhen = false;
        let hasThen = false;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            const lineNumber = i + 1;

            if (line.startsWith('Feature:')) {
                currentFeature = line;
                if (line.length < 15) {
                    warnings.push(`Line ${lineNumber}: Feature title is very short`);
                }
            } else if (line.startsWith('Scenario:')) {
                // Check previous scenario completeness
                if (inScenario && (!hasGiven || !hasWhen || !hasThen)) {
                    syntaxErrors.push(`Scenario "${currentScenario}" is incomplete (missing Given/When/Then)`);
                }

                currentScenario = line;
                inScenario = true;
                hasGiven = hasWhen = hasThen = false;

                if (line.length < 15) {
                    warnings.push(`Line ${lineNumber}: Scenario title is very short`);
                }
            } else if (line.startsWith('Given ')) {
                hasGiven = true;
                if (!inScenario) {
                    syntaxErrors.push(`Line ${lineNumber}: Given statement outside of scenario`);
                }
            } else if (line.startsWith('When ')) {
                hasWhen = true;
                if (!inScenario) {
                    syntaxErrors.push(`Line ${lineNumber}: When statement outside of scenario`);
                }
            } else if (line.startsWith('Then ')) {
                hasThen = true;
                if (!inScenario) {
                    syntaxErrors.push(`Line ${lineNumber}: Then statement outside of scenario`);
                }
            } else if (line.startsWith('And ') || line.startsWith('But ')) {
                if (!inScenario) {
                    syntaxErrors.push(`Line ${lineNumber}: And/But statement outside of scenario`);
                }
            } else if (line.startsWith('@')) {
                // Tags are valid
            } else if (line === '') {
                // Empty lines are valid
            } else if (line.startsWith('#')) {
                // Comments are valid
            } else if (!line.startsWith(' ') && line.length > 0 && !currentFeature) {
                syntaxErrors.push(`Line ${lineNumber}: Content before Feature declaration`);
            }
        }

        // Check final scenario completeness
        if (inScenario && (!hasGiven || !hasWhen || !hasThen)) {
            syntaxErrors.push(`Final scenario "${currentScenario}" is incomplete (missing Given/When/Then)`);
        }

        // Generate suggestions
        if (syntaxErrors.length === 0 && warnings.length === 0) {
            suggestions.push('Consider adding more edge case scenarios');
            suggestions.push('Add @tags to categorize scenarios by test type');
        }

        return {
            isValid: syntaxErrors.length === 0,
            syntaxErrors,
            warnings,
            suggestions
        };
    }

    /**
     * Validate test-specific input
     */
    protected validateSpecificInput(input: AgentInput): boolean {
        const testInput = input as TestAgentInput;

        if (!testInput.userStory) {
            return false;
        }

        if (!testInput.userStory.id || !testInput.userStory.title || !testInput.userStory.acceptanceCriteria) {
            return false;
        }

        return true;
    }

    /**
     * Apply test-specific rules
     */
    protected applySpecificRules(rules: UserRules, input: AgentInput): AgentInput {
        const testInput = input as TestAgentInput;
        const testRules = rules.testRules;

        // Apply default model if not specified
        if (!testInput.model) {
            testInput.model = rules.globalPreferences.preferredModel;
        }

        // Ensure tasks are considered if available
        if (!testInput.tasks) {
            testInput.tasks = [];
        }

        return testInput;
    }

    /**
     * Build the prompt for BDD test generation
     */
    private buildBddTestPrompt(
        userStory: UserStory,
        rules: TestRules,
        tasks: Task[],
        context: WorkflowContext
    ): string {
        const coverageInstructions = this.getCoverageInstructions(rules.coverageLevel);
        const styleInstructions = this.getStyleInstructions(rules.gherkinStyle);
        const testTypeInstructions = this.getTestTypeInstructions(rules.testTypes);

        const tasksInfo = tasks.length > 0 
            ? `\n\nRELATED TASKS:\n${tasks.map(t => `- ${t.title}: ${t.description}`).join('\n')}`
            : '';

        const contextInfo = this.buildContextInfo(context);

        return `You are an expert QA engineer and BDD test specialist. Generate comprehensive BDD test scenarios for the following user story.

USER STORY:
Title: ${userStory.title}
Description: ${userStory.description}
Acceptance Criteria: ${userStory.acceptanceCriteria}
Priority: ${userStory.priority || 'Medium'}${tasksInfo}

BDD TEST GENERATION RULES:
- Coverage Level: ${rules.coverageLevel} (${coverageInstructions})
- Gherkin Style: ${rules.gherkinStyle} (${styleInstructions})
- Include Negative Tests: ${rules.includeNegativeTests}
- Include Edge Cases: ${rules.includeEdgeCases}
- Test Types: ${rules.testTypes.join(', ')} (${testTypeInstructions})

CONTEXT INFORMATION:
${contextInfo}

Generate BDD test scenarios that:
1. Cover all acceptance criteria comprehensively
2. Follow proper Gherkin syntax (Given/When/Then)
3. Include both positive and negative test cases${rules.includeNegativeTests ? '' : ' (focus on positive)'}
4. Cover edge cases and boundary conditions${rules.includeEdgeCases ? '' : ' (basic cases only)'}
5. Are organized by feature and scenario
6. Include appropriate tags for test categorization
7. Cover the specified test types: ${rules.testTypes.join(', ')}

Return the response as a JSON object with a "testSuites" array containing objects with:
- feature: Feature name/title
- description: Feature description
- scenarios: Array of scenario objects with:
  - scenario: Scenario name
  - given: Array of Given statements
  - when: Array of When statements  
  - then: Array of Then statements
  - tags: Array of tags (optional)
  - type: Test type (functional, integration, ui, api, security)

Each scenario should:
- Have a clear, descriptive name
- Follow the Given/When/Then structure
- Be specific and testable
- Include relevant tags for categorization
- Cover different aspects of the acceptance criteria`;
    }

    /**
     * Get coverage level instructions
     */
    private getCoverageInstructions(level: string): string {
        switch (level) {
            case 'basic':
                return 'Cover main happy path scenarios and critical acceptance criteria';
            case 'exhaustive':
                return 'Cover all possible scenarios, edge cases, error conditions, and boundary values';
            default:
                return 'Cover main scenarios, important edge cases, and key error conditions';
        }
    }

    /**
     * Get Gherkin style instructions
     */
    private getStyleInstructions(style: string): string {
        switch (style) {
            case 'verbose':
                return 'Use detailed, descriptive language with comprehensive context';
            case 'concise':
                return 'Use brief, focused statements that capture essential information';
            default:
                return 'Use clear, balanced language that is neither too verbose nor too brief';
        }
    }

    /**
     * Get test type instructions
     */
    private getTestTypeInstructions(types: string[]): string {
        const typeDescriptions = {
            functional: 'Test business logic and user workflows',
            integration: 'Test component interactions and data flow',
            ui: 'Test user interface elements and interactions',
            api: 'Test API endpoints and data contracts',
            security: 'Test authentication, authorization, and data protection'
        };

        return types.map(type => `${type}: ${typeDescriptions[type as keyof typeof typeDescriptions] || 'Test specific functionality'}`).join('; ');
    }

    /**
     * Build context information for the prompt
     */
    private buildContextInfo(context: WorkflowContext): string {
        let contextInfo = `Project Requirements: ${context.requirements}\n`;

        if (context.generatedStories && context.generatedStories.length > 1) {
            contextInfo += `\nRelated User Stories:\n`;
            context.generatedStories
                .filter(story => story.id !== context.generatedStories![0].id)
                .slice(0, 2)
                .forEach(story => {
                    contextInfo += `- ${story.title}\n`;
                });
        }

        if (context.metadata) {
            contextInfo += `\nAdditional Context: ${JSON.stringify(context.metadata, null, 2)}\n`;
        }

        return contextInfo;
    }

    /**
     * Format test suites as Gherkin text
     */
    private formatAsGherkin(testSuites: BddTestSuite[], style: string): string {
        let gherkin = '';

        for (const suite of testSuites) {
            gherkin += `Feature: ${suite.feature}\n`;
            if (suite.description) {
                gherkin += `  ${suite.description}\n`;
            }
            gherkin += '\n';

            for (const scenario of suite.scenarios) {
                // Add tags if present
                if (scenario.tags && scenario.tags.length > 0) {
                    gherkin += `  ${scenario.tags.map(tag => `@${tag}`).join(' ')}\n`;
                }

                gherkin += `  Scenario: ${scenario.scenario}\n`;

                // Add Given statements
                scenario.given.forEach((given, index) => {
                    const keyword = index === 0 ? 'Given' : 'And';
                    gherkin += `    ${keyword} ${given}\n`;
                });

                // Add When statements
                scenario.when.forEach((when, index) => {
                    const keyword = index === 0 ? 'When' : 'And';
                    gherkin += `    ${keyword} ${when}\n`;
                });

                // Add Then statements
                scenario.then.forEach((then, index) => {
                    const keyword = index === 0 ? 'Then' : 'And';
                    gherkin += `    ${keyword} ${then}\n`;
                });

                gherkin += '\n';
            }
        }

        return gherkin.trim();
    }

    /**
     * Calculate test coverage against acceptance criteria
     */
    private calculateTestCoverage(
        testSuites: BddTestSuite[],
        userStory: UserStory,
        tasks: Task[]
    ): TestCoverage {
        // Extract acceptance criteria points
        const acceptanceCriterias = this.extractAcceptanceCriterias(userStory.acceptanceCriteria);
        
        // Get all test content for analysis
        const allTestContent = testSuites.flatMap(suite => 
            suite.scenarios.flatMap(scenario => [
                scenario.scenario,
                ...scenario.given,
                ...scenario.when,
                ...scenario.then
            ])
        ).join(' ').toLowerCase();

        // Check coverage of each acceptance criteria
        const coveredCriterias: string[] = [];
        const uncoveredCriterias: string[] = [];

        for (const criteria of acceptanceCriterias) {
            const criteriaWords = criteria.toLowerCase().split(' ').filter(word => word.length > 3);
            const matchedWords = criteriaWords.filter(word => allTestContent.includes(word));
            
            if (matchedWords.length >= Math.ceil(criteriaWords.length * 0.5)) {
                coveredCriterias.push(criteria);
            } else {
                uncoveredCriterias.push(criteria);
            }
        }

        // Get test types covered
        const testTypesCovered = [...new Set(
            testSuites.flatMap(suite => 
                suite.scenarios.map(scenario => scenario.type).filter((type): type is string => type !== undefined)
            )
        )];

        return {
            acceptanceCriteriasCovered: coveredCriterias.length,
            totalAcceptanceCriterias: acceptanceCriterias.length,
            coveragePercentage: acceptanceCriterias.length > 0 
                ? Math.round((coveredCriterias.length / acceptanceCriterias.length) * 100)
                : 0,
            uncoveredCriterias,
            testTypesCovered
        };
    }

    /**
     * Extract individual acceptance criteria from the text
     */
    private extractAcceptanceCriterias(acceptanceCriteriaText: string): string[] {
        // Split by common delimiters and clean up
        const criterias = acceptanceCriteriaText
            .split(/\n|•|-|\d+\./)
            .map(criteria => criteria.trim())
            .filter(criteria => criteria.length > 10)
            .slice(0, 20); // Limit to reasonable number

        return criterias.length > 0 ? criterias : [acceptanceCriteriaText];
    }

    /**
     * Calculate overall confidence for generated tests
     */
    private calculateOverallConfidence(
        testSuites: BddTestSuite[],
        userStory: UserStory,
        coverage: TestCoverage
    ): number {
        if (testSuites.length === 0) {
            return 0.2; // Very low confidence for empty results
        }

        let confidence = 0.7; // Base confidence

        // Adjust based on coverage
        confidence += (coverage.coveragePercentage / 100) * 0.15;

        // Adjust based on test quality
        const totalScenarios = testSuites.reduce((sum, suite) => sum + suite.scenarios.length, 0);
        if (totalScenarios >= 3) confidence += 0.05;
        if (totalScenarios >= 6) confidence += 0.05;

        // Adjust based on Gherkin structure quality
        const wellStructuredScenarios = testSuites.reduce((count, suite) => 
            count + suite.scenarios.filter(scenario => 
                scenario.given.length > 0 && 
                scenario.when.length > 0 && 
                scenario.then.length > 0
            ).length, 0
        );

        if (totalScenarios > 0) {
            confidence += (wellStructuredScenarios / totalScenarios) * 0.1;
        }

        // Adjust based on test type diversity
        const testTypes = new Set(testSuites.flatMap(suite => 
            suite.scenarios.map(s => s.type).filter(Boolean)
        ));
        confidence += Math.min(testTypes.size * 0.02, 0.08);

        return Math.min(Math.max(confidence, 0.1), 1.0);
    }

    /**
     * Generate reasoning explanation for the generated tests
     */
    private generateReasoning(
        testSuites: BddTestSuite[],
        userStory: UserStory,
        rules: TestRules,
        coverage: TestCoverage
    ): string {
        const totalScenarios = testSuites.reduce((sum, suite) => sum + suite.scenarios.length, 0);
        
        const reasoningParts = [
            `Generated ${testSuites.length} test suite(s) with ${totalScenarios} scenarios for "${userStory.title}"`,
            `Applied ${rules.coverageLevel} coverage level with ${rules.gherkinStyle} Gherkin style`,
            `Achieved ${coverage.coveragePercentage}% coverage of acceptance criteria (${coverage.acceptanceCriteriasCovered}/${coverage.totalAcceptanceCriterias})`
        ];

        if (coverage.testTypesCovered.length > 0) {
            reasoningParts.push(`Covered test types: ${coverage.testTypesCovered.join(', ')}`);
        }

        if (rules.includeNegativeTests) {
            const negativeScenarios = testSuites.reduce((count, suite) => 
                count + suite.scenarios.filter(s => 
                    s.scenario.toLowerCase().includes('invalid') ||
                    s.scenario.toLowerCase().includes('error') ||
                    s.scenario.toLowerCase().includes('fail')
                ).length, 0
            );
            if (negativeScenarios > 0) {
                reasoningParts.push(`Included ${negativeScenarios} negative test scenarios`);
            }
        }

        if (rules.includeEdgeCases) {
            const edgeCaseScenarios = testSuites.reduce((count, suite) => 
                count + suite.scenarios.filter(s => 
                    s.scenario.toLowerCase().includes('edge') ||
                    s.scenario.toLowerCase().includes('boundary') ||
                    s.scenario.toLowerCase().includes('limit')
                ).length, 0
            );
            if (edgeCaseScenarios > 0) {
                reasoningParts.push(`Included ${edgeCaseScenarios} edge case scenarios`);
            }
        }

        return reasoningParts.join('. ') + '.';
    }
}