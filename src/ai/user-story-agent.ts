import { number, z } from 'zod';
import { BaseAgent } from './agent';
import { AgentInput, AgentResponse, WorkflowContext, UserRules, UserStory, UserStoryRules, UserStoryAgentInput, UserStoryBreakdownInput, SubStoryGenerationInput, UserStoryBreakdownResult, SubStoryGenerationResult, Task, RefinementResult, RefinementPreview, ContentChange } from './types';
import { openAIService } from './openai-service';

// Zod schema for validating generated user stories
const UserStorySchema = z.object({
    stories: z.array(z.object({
        id: z.union([z.string(), z.number()]),
        title: z.string().min(5).max(200),
        description: z.string().min(10).max(2000),
        acceptanceCriteria: z.array(z.string()),
        priority: z.string().optional(),
        estimatedEffort: z.number().optional()
    }))
});

// Zod schema for sub-story generation
const SubStorySchema = z.object({
    subStories: z.array(z.object({
        id: z.union([z.string(), z.number()]),
        title: z.string().min(5).max(200),
        description: z.string().min(10).max(2000),
        acceptanceCriteria: z.array(z.string()),
        priority: z.string().optional(),
        estimatedEffort: z.number().optional()
    }))
});



export interface UserStoryGenerationResult {
    stories: UserStory[];
    reasoning: string;
    confidence: number;
}

/**
 * Specialized agent for generating high-quality user stories from requirements
 */
export class UserStoryAgent extends BaseAgent {
    constructor() {
        super(
            'user-story-agent',
            'User Story Generator',
            ['user-story-generation', 'story-refinement', 'acceptance-criteria-creation', 'story-breakdown', 'sub-story-generation']
        );
    }

    /**
     * Execute user story generation
     */
    async execute(input: AgentInput, context: WorkflowContext): Promise<AgentResponse<UserStoryGenerationResult>> {
        const startTime = Date.now();

        try {
            // Validate input and context
            if (!this.validateInput(input) || !this.validateContext(context)) {
                return this.createErrorResponse('Invalid input or context provided', Date.now() - startTime);
            }

            const userStoryInput = input as UserStoryAgentInput;

            // Apply user rules to modify input
            const modifiedInput = this.applyRules(context.userRules, userStoryInput) as UserStoryAgentInput;
            console.log("-----------*******************--------------------");
            console.log(modifiedInput)
            console.log("-----------*******************--------------------");

            // Generate user stories
            const result = await this.generateStories(
                modifiedInput.requirements!,
                context.userRules.userStoryRules,
                modifiedInput.storyCount || 5,
                modifiedInput.model
            );

            const executionTime = Date.now() - startTime;

            return this.createSuccessResponse(result, executionTime, result.reasoning);
        } catch (error) {
            const executionTime = Date.now() - startTime;
            const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
            return this.createErrorResponse(`User story generation failed: ${errorMessage}`, executionTime);
        }
    }

    /**
     * Generate user stories from requirements with OpenAI integration
     */
    async generateStories(
        requirements: string,
        rules: UserStoryRules,
        storyCount: number = 5,
        model: string = 'gpt-3.5-turbo'
    ): Promise<UserStoryGenerationResult> {
        const prompt = this.buildUserStoryPrompt(requirements, rules, storyCount);

        try {
            const openai = openAIService.getInstance();
            const response = await openai.generateStructuredOutput(
                prompt,
                UserStorySchema,
                model,
                {
                    temperature: 0.7,
                    maxTokens: 3000
                }
            );

            console.log("-----------*******************--------------------");
            console.log(response)
            console.log("-----------*******************--------------------");



            // Transform the response to match our UserStory interface
            const stories: UserStory[] = response.stories.map(story => ({
                ...story,
                tasks: [],
                tasksLoading: false,
                tasksLoaded: false,
                exported: false,
                // Initialize hierarchical fields
                children: [],
                level: 0, // Root stories start at level 0
                childrenLoading: false,
                childrenLoaded: false,
                agentMetadata: {
                    generatedBy: this.id,
                    generationTime: new Date(),
                    confidence: this.calculateConfidence(story, rules),
                },
                appliedRules: rules
            }));

            return {
                stories,
                reasoning: this.generateReasoning(stories, rules),
                confidence: this.calculateOverallConfidence(stories)
            };
        } catch (error) {
            throw new Error(`Failed to generate user stories: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    /**
     * Refine existing user stories based on feedback
     */
    async refineStories(
        stories: UserStory[],
        feedback: string,
        rules: UserStoryRules,
        model: string = 'gpt-3.5-turbo'
    ): Promise<UserStory[]> {
        const prompt = this.buildRefinementPrompt(stories, feedback, rules);

        try {
            const openai = openAIService.getInstance();
            const response = await openai.generateStructuredOutput(
                prompt,
                UserStorySchema,
                model,
                {
                    temperature: 0.6,
                    maxTokens: 3000
                }
            );

            // Transform and preserve existing metadata
            return response.stories.map((story, index) => ({
                ...story,
                tasks: stories[index]?.tasks || [],
                tasksLoading: false,
                tasksLoaded: stories[index]?.tasksLoaded || false,
                exported: stories[index]?.exported || false,
                // Preserve hierarchical fields
                parentId: stories[index]?.parentId,
                children: stories[index]?.children || [],
                level: stories[index]?.level || 0,
                childrenLoading: false,
                childrenLoaded: stories[index]?.childrenLoaded || false,
                agentMetadata: {
                    generatedBy: this.id,
                    generationTime: new Date(),
                    confidence: this.calculateConfidence(story, rules),
                    parentContext: stories[index]?.agentMetadata?.parentContext,
                },
                appliedRules: rules
            }));
        } catch (error) {
            throw new Error(`Failed to refine user stories: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    /**
     * Break down a user story into sub-stories or tasks
     */
    async breakdownStory(
        parentStory: UserStory,
        breakdownType: 'sub-stories' | 'tasks',
        rules: UserStoryRules,
        count: number = 3,
        model: string = 'gpt-3.5-turbo'
    ): Promise<UserStoryBreakdownResult> {
        if (breakdownType === 'sub-stories') {
            const subStoryResult = await this.generateSubStories(parentStory, count, rules, model);
            return {
                subStories: subStoryResult.subStories,
                reasoning: subStoryResult.reasoning,
                confidence: subStoryResult.confidence,
                parentContext: subStoryResult.inheritedContext
            };
        } else {
            // For tasks, we'll delegate to TaskAgent in the future
            // For now, return empty tasks array
            return {
                tasks: [],
                reasoning: 'Task breakdown not implemented in UserStoryAgent - should be handled by TaskAgent',
                confidence: 0.5,
                parentContext: this.extractParentContext(parentStory)
            };
        }
    }

    /**
     * Generate sub-stories from a parent story with context inheritance
     */
    async generateSubStories(
        parentStory: UserStory,
        count: number = 3,
        rules: UserStoryRules,
        model: string = 'gpt-3.5-turbo'
    ): Promise<SubStoryGenerationResult> {
        const parentContext = this.extractParentContext(parentStory);
        const prompt = this.buildSubStoryPrompt(parentStory, rules, count, parentContext);

        try {
            const openai = openAIService.getInstance();
            const response = await openai.generateStructuredOutput(
                prompt,
                SubStorySchema,
                model,
                {
                    temperature: 0.7,
                    maxTokens: 2500
                }
            );

            // Transform the response to match our UserStory interface with hierarchical fields
            const subStories: UserStory[] = response.subStories.map(story => ({
                ...story,
                tasks: [],
                tasksLoading: false,
                tasksLoaded: false,
                exported: false,
                // Set hierarchical fields
                parentId: parentStory.id,
                children: [],
                level: parentStory.level + 1,
                childrenLoading: false,
                childrenLoaded: false,
                agentMetadata: {
                    generatedBy: this.id,
                    generationTime: new Date(),
                    confidence: this.calculateConfidence(story, rules),
                    parentContext: parentContext,
                },
                appliedRules: rules
            }));

            return {
                subStories,
                reasoning: this.generateSubStoryReasoning(subStories, parentStory, rules),
                confidence: this.calculateOverallConfidence(subStories),
                inheritedContext: parentContext
            };
        } catch (error) {
            throw new Error(`Failed to generate sub-stories: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    /**
     * Validate user story specific input
     */
    protected validateSpecificInput(input: AgentInput): boolean {
        const userStoryInput = input as UserStoryAgentInput;

        if (!userStoryInput.requirements || userStoryInput.requirements.trim().length < 10) {
            return false;
        }

        if (userStoryInput.storyCount !== undefined && (userStoryInput.storyCount < 1 || userStoryInput.storyCount > 20)) {
            return false;
        }

        return true;
    }

    /**
     * Apply user story specific rules
     */
    protected applySpecificRules(rules: UserRules, input: AgentInput): AgentInput {
        const userStoryInput = input as UserStoryAgentInput;
        const storyRules = rules.userStoryRules;

        // Apply story count limits based on template
        if (!userStoryInput.storyCount) {
            switch (storyRules.template) {
                case 'minimal':
                    userStoryInput.storyCount = 3;
                    break;
                case 'detailed':
                    userStoryInput.storyCount = 7;
                    break;
                default:
                    userStoryInput.storyCount = 5;
            }
        }

        return userStoryInput;
    }

    /**
     * Build the prompt for user story generation
     */
    private buildUserStoryPrompt(requirements: string, rules: UserStoryRules, storyCount: number): string {
        const templateInstructions = this.getTemplateInstructions(rules);
        const formatInstructions = this.getFormatInstructions(rules);

        return `You are an expert product manager and user story writer. Generate ${storyCount} high-quality user stories from the following requirements.

REQUIREMENTS:
${requirements}

TEMPLATE STYLE: ${rules.template}
${templateInstructions}

FORMATTING REQUIREMENTS:
${formatInstructions}

CONSTRAINTS:
- Maximum story length: ${rules.maxLength} characters
- Priority scheme: ${rules.priorityScheme}
- Include Definition of Done: ${rules.includeDefinitionOfDone}
- Acceptance criteria format: ${rules.acceptanceCriteriaFormat}

Generate user stories that are:
1. Clear and actionable
2. Follow the specified template and format
3. Include comprehensive acceptance criteria
4. Have appropriate priority levels
5. Are testable and measurable

Return the response as a JSON object with a "stories" array containing objects with: id, title, description, acceptanceCriteria, priority, and estimatedEffort (in story points, 1-13).

Each story should follow this structure:
- Title: Clear, concise user story title
- Description: Detailed user story in "As a [user], I want [goal] so that [benefit]" format
- Acceptance Criteria: ${this.getAcceptanceCriteriaFormat(rules.acceptanceCriteriaFormat)}
- Priority: ${this.getPriorityFormat(rules.priorityScheme)}
- Estimated Effort: Story points (1, 2, 3, 5, 8, 13)`;
    }

    /**
     * Build the prompt for story refinement
     */
    private buildRefinementPrompt(stories: UserStory[], feedback: string, rules: UserStoryRules): string {
        const storiesText = stories.map(story =>
            `ID: ${story.id}\nTitle: ${story.title}\nDescription: ${story.description}\nAcceptance Criteria: ${story.acceptanceCriteria}\n`
        ).join('\n---\n');

        return `You are refining existing user stories based on feedback. Here are the current stories:

CURRENT STORIES:
${storiesText}

FEEDBACK TO ADDRESS:
${feedback}

FORMATTING REQUIREMENTS:
${this.getFormatInstructions(rules)}

Please refine the stories to address the feedback while maintaining the same structure and improving quality. Return the response as a JSON object with a "stories" array.`;
    }

    /**
     * Get template-specific instructions
     */
    private getTemplateInstructions(rules: UserStoryRules): string {
        switch (rules.template) {
            case 'minimal':
                return 'Keep stories concise and focused. Minimal detail, essential information only.';
            case 'detailed':
                return 'Provide comprehensive stories with detailed descriptions, context, and extensive acceptance criteria.';
            case 'custom':
                return rules.customTemplate || 'Follow standard user story format.';
            default:
                return 'Use standard user story format with balanced detail and clarity.';
        }
    }

    /**
     * Get format-specific instructions
     */
    private getFormatInstructions(rules: UserStoryRules): string {
        let instructions = 'Follow these formatting guidelines:\n';

        if (rules.includeDefinitionOfDone) {
            instructions += '- Include a "Definition of Done" section in acceptance criteria\n';
        }

        instructions += `- Use ${rules.acceptanceCriteriaFormat} format for acceptance criteria\n`;
        instructions += `- Apply ${rules.priorityScheme} priority scheme\n`;

        return instructions;
    }

    /**
     * Get acceptance criteria format description
     */
    private getAcceptanceCriteriaFormat(format: string): string {
        switch (format) {
            case 'gherkin':
                return 'Given/When/Then format (Gherkin syntax)';
            case 'bullets':
                return 'Bullet points with clear criteria';
            case 'numbered':
                return 'Numbered list of criteria';
            default:
                return 'Clear, testable criteria';
        }
    }

    /**
     * Get priority format description
     */
    private getPriorityFormat(scheme: string): string {
        switch (scheme) {
            case 'moscow':
                return 'Must Have, Should Have, Could Have, Won\'t Have';
            case 'numeric':
                return 'Numeric scale (1-5, where 1 is highest priority)';
            case 'custom':
                return 'Custom priority levels as appropriate';
            default:
                return 'High, Medium, Low';
        }
    }

    /**
     * Calculate confidence score for a single story
     */
    private calculateConfidence(story: any, rules: UserStoryRules): number {
        let confidence = 0.8; // Base confidence

        // Adjust based on story completeness
        if (story.title && story.title.length > 10) confidence += 0.05;
        if (story.description && story.description.length > 50) confidence += 0.05;
        if (story.acceptanceCriteria && story.acceptanceCriteria.length > 30) confidence += 0.05;
        if (story.priority) confidence += 0.03;
        if (story.estimatedEffort) confidence += 0.02;

        // Adjust based on rule compliance
        if (story.description && story.description.length <= rules.maxLength) confidence += 0.02;

        return Math.min(confidence, 1.0);
    }

    /**
     * Calculate overall confidence for all stories
     */
    private calculateOverallConfidence(stories: UserStory[]): number {
        if (stories.length === 0) return 0;

        const totalConfidence = stories.reduce((sum, story) =>
            sum + (story.agentMetadata?.confidence || 0.8), 0
        );

        return totalConfidence / stories.length;
    }

    /**
     * Generate reasoning explanation for the generated stories
     */
    private generateReasoning(stories: UserStory[], rules: UserStoryRules): string {
        const reasoningParts = [
            `Generated ${stories.length} user stories using ${rules.template} template`,
            `Applied ${rules.priorityScheme} priority scheme`,
            `Used ${rules.acceptanceCriteriaFormat} format for acceptance criteria`
        ];

        if (rules.includeDefinitionOfDone) {
            reasoningParts.push('Included Definition of Done in acceptance criteria');
        }

        const avgLength = stories.reduce((sum, story) => sum + story.description.length, 0) / stories.length;
        reasoningParts.push(`Average story length: ${Math.round(avgLength)} characters`);

        return reasoningParts.join('. ') + '.';
    }

    /**
     * Generate reasoning explanation for sub-stories
     */
    private generateSubStoryReasoning(subStories: UserStory[], parentStory: UserStory, rules: UserStoryRules): string {
        const reasoningParts = [
            `Generated ${subStories.length} sub-stories from parent story "${parentStory.title}"`,
            `Inherited context from level ${parentStory.level} parent story`,
            `Applied ${rules.template} template with context inheritance`,
            `Used ${rules.acceptanceCriteriaFormat} format for acceptance criteria`
        ];

        const avgLength = subStories.reduce((sum, story) => sum + story.description.length, 0) / subStories.length;
        reasoningParts.push(`Average sub-story length: ${Math.round(avgLength)} characters`);
        reasoningParts.push(`Sub-stories are at level ${parentStory.level + 1} in the hierarchy`);

        return reasoningParts.join('. ') + '.';
    }

    /**
     * Extract context from parent story for inheritance
     */
    private extractParentContext(parentStory: UserStory): string {
        const contextParts = [
            `Parent Story: ${parentStory.title}`,
            `Parent Description: ${parentStory.description}`,
            `Parent Acceptance Criteria: ${parentStory.acceptanceCriteria.join('; ')}`,
        ];

        if (parentStory.priority) {
            contextParts.push(`Parent Priority: ${parentStory.priority}`);
        }

        if (parentStory.agentMetadata?.parentContext) {
            contextParts.push(`Inherited Context: ${parentStory.agentMetadata.parentContext}`);
        }

        return contextParts.join('\n');
    }

    /**
     * Refine a single user story with specific instructions
     */
    async refineStory(
        story: UserStory,
        instructions: string,
        preserveStructure: boolean,
        rules: UserStoryRules,
        model: string = 'gpt-3.5-turbo'
    ): Promise<RefinementResult<UserStory>> {
        let result: RefinementResult<UserStory>;
        try {
            const refinedStory = await this.refineStoryWithContext(
                story,
                instructions,
                preserveStructure,
                rules,
                model
            );

            const changes = this.calculateContentChanges(story, refinedStory);

            result = {
                original: story,
                refined: refinedStory,
                changes,
                confidence: this.calculateConfidence(refinedStory, rules),
                reasoning: `Applied batch refinement instructions: "${instructions}"`
            }



        } catch (error) {
            result = {
                original: story,
                refined: story, // Keep original on failure
                changes: [],
                confidence: 0,
                reasoning: `Failed to refine story: ${error instanceof Error ? error.message : 'Unknown error'}`
            }
        }

        return result
    }

    /**
     * Refine a user story with context preservation
     */
    async refineStoryWithContext(
        story: UserStory,
        instructions: string,
        preserveStructure: boolean,
        rules: UserStoryRules,
        model: string = 'gpt-3.5-turbo'
    ): Promise<UserStory> {
        const prompt = this.buildContextualRefinementPrompt(story, instructions, preserveStructure, rules);

        try {
            const openai = openAIService.getInstance();
            const response = await openai.generateStructuredOutput(
                prompt,
                UserStorySchema,
                model,
                {
                    temperature: 0.6,
                    maxTokens: 2000
                }
            );

            const refinedStory = response.stories[0];
            return {
                ...refinedStory,
                tasks: story.tasks,
                tasksLoading: story.tasksLoading,
                tasksLoaded: story.tasksLoaded,
                exported: story.exported,
                parentId: story.parentId,
                children: story.children,
                level: story.level,
                childrenLoading: story.childrenLoading,
                childrenLoaded: story.childrenLoaded,
                agentMetadata: {
                    generatedBy: this.id,
                    generationTime: new Date(),
                    confidence: this.calculateConfidence(refinedStory, rules),
                    parentContext: story.agentMetadata?.parentContext,
                },
                appliedRules: rules
            };
        } catch (error) {
            throw new Error(`Failed to refine user story with context: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    /**
     * Refine multiple user stories with consistent instructions (batch refinement)
     */
    async refineBatchStories(
        stories: UserStory[],
        instructions: string,
        preserveStructure: boolean,
        rules: UserStoryRules,
        model: string = 'gpt-3.5-turbo'
    ): Promise<RefinementResult<UserStory>[]> {
        const results: RefinementResult<UserStory>[] = [];

        for (const story of stories) {
            try {
                const refinedStory = await this.refineStoryWithContext(
                    story,
                    instructions,
                    preserveStructure,
                    rules,
                    model
                );

                const changes = this.calculateContentChanges(story, refinedStory);

                results.push({
                    original: story,
                    refined: refinedStory,
                    changes,
                    confidence: this.calculateConfidence(refinedStory, rules),
                    reasoning: `Applied batch refinement instructions: "${instructions}"`
                });
            } catch (error) {
                // Create a failed refinement result
                results.push({
                    original: story,
                    refined: story, // Keep original on failure
                    changes: [],
                    confidence: 0,
                    reasoning: `Failed to refine story: ${error instanceof Error ? error.message : 'Unknown error'}`
                });
            }
        }

        return results;
    }

    /**
     * Refine a story and propagate changes to its children hierarchically
     */
    async refineStoryWithHierarchicalPropagation(
        rootStory: UserStory,
        instructions: string,
        preserveStructure: boolean,
        propagationDepth: number = -1, // -1 means unlimited depth
        rules: UserStoryRules,
        model: string = 'gpt-3.5-turbo'
    ): Promise<{
        rootResult: RefinementResult<UserStory>;
        childResults: Array<{
            level: number;
            parentId: string;
            result: RefinementResult<UserStory>;
        }>;
    }> {
        // Refine the root story first
        const rootRefinedStory = await this.refineStoryWithContext(
            rootStory,
            instructions,
            preserveStructure,
            rules,
            model
        );

        const rootChanges = this.calculateContentChanges(rootStory, rootRefinedStory);
        const rootResult: RefinementResult<UserStory> = {
            original: rootStory,
            refined: rootRefinedStory,
            changes: rootChanges,
            confidence: this.calculateConfidence(rootRefinedStory, rules),
            reasoning: `Applied hierarchical refinement to root story: "${instructions}"`
        };

        const childResults: Array<{
            level: number;
            parentId: string;
            result: RefinementResult<UserStory>;
        }> = [];

        // Propagate to children if they exist and we haven't reached depth limit
        if (rootStory.children && rootStory.children.length > 0 && propagationDepth !== 0) {
            await this.propagateRefinementToChildren(
                rootStory.children,
                instructions,
                preserveStructure,
                propagationDepth - 1,
                rootStory.id,
                rootStory.level + 1,
                rules,
                model,
                childResults
            );
        }

        return {
            rootResult,
            childResults
        };
    }

    /**
     * Recursively propagate refinement to child stories
     */
    private async propagateRefinementToChildren(
        children: UserStory[],
        instructions: string,
        preserveStructure: boolean,
        remainingDepth: number,
        parentId: string,
        currentLevel: number,
        rules: UserStoryRules,
        model: string,
        results: Array<{
            level: number;
            parentId: string;
            result: RefinementResult<UserStory>;
        }>
    ): Promise<void> {
        for (const child of children) {
            try {
                // Adapt instructions for child context
                const childInstructions = this.adaptInstructionsForChild(instructions, child, currentLevel);

                const refinedChild = await this.refineStoryWithContext(
                    child,
                    childInstructions,
                    preserveStructure,
                    rules,
                    model
                );

                const changes = this.calculateContentChanges(child, refinedChild);

                results.push({
                    level: currentLevel,
                    parentId,
                    result: {
                        original: child,
                        refined: refinedChild,
                        changes,
                        confidence: this.calculateConfidence(refinedChild, rules),
                        reasoning: `Applied propagated refinement at level ${currentLevel}: "${childInstructions}"`
                    }
                });

                // Continue propagation to grandchildren if depth allows
                if (child.children && child.children.length > 0 && remainingDepth !== 0) {
                    await this.propagateRefinementToChildren(
                        child.children,
                        instructions,
                        preserveStructure,
                        remainingDepth - 1,
                        child.id,
                        currentLevel + 1,
                        rules,
                        model,
                        results
                    );
                }
            } catch (error) {
                // Add failed refinement result
                results.push({
                    level: currentLevel,
                    parentId,
                    result: {
                        original: child,
                        refined: child,
                        changes: [],
                        confidence: 0,
                        reasoning: `Failed to refine child story: ${error instanceof Error ? error.message : 'Unknown error'}`
                    }
                });
            }
        }
    }

    /**
     * Adapt refinement instructions for child context
     */
    private adaptInstructionsForChild(
        originalInstructions: string,
        child: UserStory,
        level: number
    ): string {
        // Add context-specific adaptations for child stories
        const levelContext = level > 1 ? ` (at level ${level})` : '';
        const childContext = `For sub-story "${child.title}"${levelContext}: `;

        // Adapt instructions to be more specific for child context
        let adaptedInstructions = originalInstructions;

        // Make instructions more specific for deeper levels
        if (level > 1) {
            adaptedInstructions = `${childContext}${adaptedInstructions}. Consider the hierarchical context and ensure consistency with parent story requirements.`;
        } else {
            adaptedInstructions = `${childContext}${adaptedInstructions}`;
        }

        return adaptedInstructions;
    }

    /**
     * Calculate content changes between original and refined stories
     */
    private calculateContentChanges(original: UserStory, refined: UserStory): ContentChange[] {
        const changes: ContentChange[] = [];

        // Check title changes
        if (original.title !== refined.title) {
            changes.push({
                field: 'title',
                originalValue: original.title,
                refinedValue: refined.title,
                changeType: 'modification',
                impact: 'high'
            });
        }

        // Check description changes
        if (original.description !== refined.description) {
            changes.push({
                field: 'description',
                originalValue: original.description,
                refinedValue: refined.description,
                changeType: 'modification',
                impact: 'high'
            });
        }

        // Check acceptance criteria changes
        const originalCriteria = Array.isArray(original.acceptanceCriteria)
            ? original.acceptanceCriteria.join('; ')
            : original.acceptanceCriteria;
        const refinedCriteria = Array.isArray(refined.acceptanceCriteria)
            ? refined.acceptanceCriteria.join('; ')
            : refined.acceptanceCriteria;

        if (originalCriteria !== refinedCriteria) {
            changes.push({
                field: 'acceptanceCriteria',
                originalValue: originalCriteria,
                refinedValue: refinedCriteria,
                changeType: 'modification',
                impact: 'high'
            });
        }

        // Check priority changes
        if (original.priority !== refined.priority) {
            changes.push({
                field: 'priority',
                originalValue: original.priority || '',
                refinedValue: refined.priority || '',
                changeType: original.priority ? 'modification' : 'addition',
                impact: 'medium'
            });
        }

        // Check estimated effort changes
        if (original.estimatedEffort !== refined.estimatedEffort) {
            changes.push({
                field: 'estimatedEffort',
                originalValue: original.estimatedEffort?.toString() || '',
                refinedValue: refined.estimatedEffort?.toString() || '',
                changeType: original.estimatedEffort ? 'modification' : 'addition',
                impact: 'low'
            });
        }

        return changes;
    }

    /**
     * Generate refinement preview for hierarchical changes
     */
    async generateRefinementPreview(
        rootStory: UserStory,
        instructions: string,
        preserveStructure: boolean,
        propagationDepth: number = -1,
        rules: UserStoryRules,
        model: string = 'gpt-3.5-turbo'
    ): Promise<RefinementPreview> {
        // Generate preview for root story
        const rootPreview = await this.refineStoryWithContext(
            rootStory,
            instructions,
            preserveStructure,
            rules,
            model
        );

        const rootChanges = this.calculateContentChanges(rootStory, rootPreview);

        const preview: RefinementPreview = {
            itemId: rootStory.id,
            itemType: 'user-story',
            originalContent: rootStory,
            previewContent: rootPreview,
            changes: rootChanges,
            confidence: this.calculateConfidence(rootPreview, rules),
            reasoning: `Preview of refinement for root story: "${instructions}"`
        };

        // Generate previews for children if they exist and depth allows
        if (rootStory.children && rootStory.children.length > 0 && propagationDepth !== 0) {
            preview.affectedChildren = await this.generateChildrenPreviews(
                rootStory.children,
                instructions,
                preserveStructure,
                propagationDepth - 1,
                rootStory.level + 1,
                rules,
                model
            );
        }

        return preview;
    }

    /**
     * Generate refinement previews for child stories
     */
    private async generateChildrenPreviews(
        children: UserStory[],
        instructions: string,
        preserveStructure: boolean,
        remainingDepth: number,
        currentLevel: number,
        rules: UserStoryRules,
        model: string
    ): Promise<RefinementPreview[]> {
        const previews: RefinementPreview[] = [];

        for (const child of children) {
            try {
                const childInstructions = this.adaptInstructionsForChild(instructions, child, currentLevel);
                const childPreview = await this.refineStoryWithContext(
                    child,
                    childInstructions,
                    preserveStructure,
                    rules,
                    model
                );

                const childChanges = this.calculateContentChanges(child, childPreview);

                const preview: RefinementPreview = {
                    itemId: child.id,
                    itemType: 'user-story',
                    originalContent: child,
                    previewContent: childPreview,
                    changes: childChanges,
                    confidence: this.calculateConfidence(childPreview, rules),
                    reasoning: `Preview of propagated refinement at level ${currentLevel}: "${childInstructions}"`
                };

                // Generate previews for grandchildren if they exist and depth allows
                if (child.children && child.children.length > 0 && remainingDepth !== 0) {
                    preview.affectedChildren = await this.generateChildrenPreviews(
                        child.children,
                        instructions,
                        preserveStructure,
                        remainingDepth - 1,
                        currentLevel + 1,
                        rules,
                        model
                    );
                }

                previews.push(preview);
            } catch (error) {
                // Add failed preview
                previews.push({
                    itemId: child.id,
                    itemType: 'user-story',
                    originalContent: child,
                    previewContent: child,
                    changes: [],
                    confidence: 0,
                    reasoning: `Failed to generate preview: ${error instanceof Error ? error.message : 'Unknown error'}`
                });
            }
        }

        return previews;
    }

    /**
     * Build prompt for single story refinement
     */
    private buildSingleStoryRefinementPrompt(story: UserStory, instructions: string, rules: UserStoryRules): string {
        const templateInstructions = this.getTemplateInstructions(rules);
        const formatInstructions = this.getFormatInstructions(rules);

        return `You are an expert product manager refining a user story based on specific feedback. Improve the story according to the provided instructions while maintaining its core intent.

CURRENT USER STORY:
Title: ${story.title}
Description: ${story.description}
Acceptance Criteria: ${Array.isArray(story.acceptanceCriteria) ? story.acceptanceCriteria.join('\n') : story.acceptanceCriteria}
Priority: ${story.priority || 'Not specified'}
Estimated Effort: ${story.estimatedEffort || 'Not specified'}

REFINEMENT INSTRUCTIONS:
${instructions}

TEMPLATE STYLE: ${rules.template}
${templateInstructions}

FORMATTING REQUIREMENTS:
${formatInstructions}

CONSTRAINTS:
- Maximum story length: ${rules.maxLength} characters
- Priority scheme: ${rules.priorityScheme}
- Include Definition of Done: ${rules.includeDefinitionOfDone}
- Acceptance criteria format: ${rules.acceptanceCriteriaFormat}

Apply the refinement instructions while:
1. Preserving the core intent and value of the original story
2. Following the specified template and format requirements
3. Ensuring the story remains actionable and testable
4. Maintaining consistency with the priority scheme
5. Keeping acceptance criteria comprehensive and clear

Return the response as a JSON object with a "stories" array containing one refined story object with: id, title, description, acceptanceCriteria, priority, and estimatedEffort.`;
    }

    /**
     * Build prompt for contextual refinement with structure preservation
     */
    private buildContextualRefinementPrompt(story: UserStory, instructions: string, preserveStructure: boolean, rules: UserStoryRules): string {
        const templateInstructions = this.getTemplateInstructions(rules);
        const formatInstructions = this.getFormatInstructions(rules);

        return `You are an expert product manager refining a user story with specific instructions. ${preserveStructure ? 'Preserve the original structure and format while making improvements.' : 'You may restructure the content as needed to improve clarity and quality.'}

CURRENT USER STORY:
Title: ${story.title}
Description: ${story.description}
Acceptance Criteria: ${Array.isArray(story.acceptanceCriteria) ? story.acceptanceCriteria.join('\n') : story.acceptanceCriteria}
Priority: ${story.priority || 'Not specified'}
Estimated Effort: ${story.estimatedEffort || 'Not specified'}

${story.agentMetadata?.parentContext ? `PARENT CONTEXT:\n${story.agentMetadata.parentContext}\n` : ''}

REFINEMENT INSTRUCTIONS:
${instructions}

TEMPLATE STYLE: ${rules.template}
${templateInstructions}

FORMATTING REQUIREMENTS:
${formatInstructions}

CONSTRAINTS:
- Maximum story length: ${rules.maxLength} characters
- Priority scheme: ${rules.priorityScheme}
- Include Definition of Done: ${rules.includeDefinitionOfDone}
- Acceptance criteria format: ${rules.acceptanceCriteriaFormat}
${preserveStructure ? '- PRESERVE the original structure and key elements' : '- You may restructure content for better clarity'}

Refinement Guidelines:
1. Apply the specific instructions provided
2. ${preserveStructure ? 'Maintain the original structure and format' : 'Optimize structure for clarity and usability'}
3. Ensure the story remains actionable and testable
4. Keep the core business value and intent intact
5. Use context from parent stories if available
6. Follow all template and formatting requirements

Return the response as a JSON object with a "stories" array containing one refined story object with: id, title, description, acceptanceCriteria, priority, and estimatedEffort.`;
    }

    /**
     * Build the prompt for sub-story generation with context inheritance
     */
    private buildSubStoryPrompt(parentStory: UserStory, rules: UserStoryRules, count: number, parentContext: string): string {
        const templateInstructions = this.getTemplateInstructions(rules);
        const formatInstructions = this.getFormatInstructions(rules);

        return `You are an expert product manager breaking down a user story into more granular sub-stories. Generate ${count} detailed sub-stories that collectively fulfill the parent story requirements.

PARENT STORY CONTEXT:
${parentContext}

BREAKDOWN REQUIREMENTS:
- Each sub-story must contribute to fulfilling the parent story
- Sub-stories should be more specific and actionable than the parent
- Maintain consistency with the parent story's intent and scope
- Ensure sub-stories don't overlap significantly
- Each sub-story should be independently testable and deliverable

TEMPLATE STYLE: ${rules.template}
${templateInstructions}

FORMATTING REQUIREMENTS:
${formatInstructions}

CONSTRAINTS:
- Maximum story length: ${rules.maxLength} characters
- Priority scheme: ${rules.priorityScheme}
- Include Definition of Done: ${rules.includeDefinitionOfDone}
- Acceptance criteria format: ${rules.acceptanceCriteriaFormat}

Generate sub-stories that are:
1. More granular and specific than the parent story
2. Collectively cover all aspects of the parent story
3. Independently deliverable and testable
4. Follow the specified template and format
5. Include comprehensive acceptance criteria
6. Have appropriate priority levels relative to the parent

Return the response as a JSON object with a "subStories" array containing objects with: id, title, description, acceptanceCriteria, priority, and estimatedEffort (in story points, 1-13).

Each sub-story should follow this structure:
- Title: Clear, specific sub-story title that relates to the parent
- Description: Detailed user story in "As a [user], I want [goal] so that [benefit]" format, more specific than parent
- Acceptance Criteria: ${this.getAcceptanceCriteriaFormat(rules.acceptanceCriteriaFormat)}
- Priority: ${this.getPriorityFormat(rules.priorityScheme)} (consider parent priority)
- Estimated Effort: Story points (1, 2, 3, 5, 8, 13) - should be smaller than parent`;
    }
}