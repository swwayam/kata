import { z } from 'zod';
import { BaseAgent } from './agent';
import { AgentInput, AgentResponse, WorkflowContext, UserRules, Task, TaskRules, UserStory, TaskAgentInput, RefinementResult, RefinementPreview, ContentChange, PerStoryTaskConfiguration } from './types';
import { openAIService } from './openai-service';

// Zod schema for validating generated tasks
const TaskSchema = z.object({
    tasks: z.array(z.object({
        id: z.union([z.string(), z.number()]),
        title: z.string().min(5).max(200),
        description: z.string().min(10).max(1000),
        category: z.string().optional(),
        estimatedHours: z.number().optional(),
        dependencies: z.array(z.string()).optional(),
        completed: z.boolean().default(false)
    }))
});



export interface TaskGenerationResult {
    tasks: Task[];
    reasoning: string;
    confidence: number;
    optimizations: string[];
    detectedDependencies: TaskDependency[];
}

export interface TaskDependency {
    taskId: string;
    dependsOn: string[];
    type: 'blocking' | 'related' | 'sequential';
    reason: string;
}

/**
 * Specialized agent for generating context-aware tasks from user stories
 */
export class TaskAgent extends BaseAgent {
    constructor() {
        super(
            'task-agent',
            'Task Generation Agent',
            ['task-generation', 'task-optimization', 'dependency-detection', 'task-breakdown']
        );
    }

    /**
     * Execute task generation with context awareness
     */
    async execute(input: AgentInput, context: WorkflowContext): Promise<AgentResponse<TaskGenerationResult>> {
        const startTime = Date.now();

        try {
            // Validate input and context
            if (!this.validateInput(input) || !this.validateContext(context)) {
                return this.createErrorResponse('Invalid input or context provided', Date.now() - startTime);
            }

            const taskInput = input as TaskAgentInput;

            // Apply user rules to modify input
            const modifiedInput = this.applyRules(context.userRules, taskInput) as TaskAgentInput;

            // Generate tasks with context awareness
            const result = await this.generateTasks(
                modifiedInput.userStory,
                context.userRules.taskRules,
                context,
                modifiedInput.existingTasks,
                modifiedInput.model || 'gpt-3.5-turbo'
            );

            const executionTime = Date.now() - startTime;

            return this.createSuccessResponse(result, executionTime, result.reasoning);
        } catch (error) {
            const executionTime = Date.now() - startTime;
            const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
            return this.createErrorResponse(`Task generation failed: ${errorMessage}`, executionTime);
        }
    }

    /**
     * Generate tasks from user story with context awareness and optimization
     */
    async generateTasks(
        userStory: UserStory,
        rules: TaskRules,
        context: WorkflowContext,
        existingTasks: Task[] = [],
        model: string = 'gpt-3.5-turbo'
    ): Promise<TaskGenerationResult> {
        // Merge global rules with per-story configuration if available
        const effectiveRules = this.mergeTaskRules(rules, userStory.taskConfiguration);
        const prompt = this.buildTaskGenerationPrompt(userStory, effectiveRules, context, existingTasks);

        try {
            const openai = openAIService.getInstance();
            const response = await openai.generateStructuredOutput(
                prompt,
                TaskSchema,
                model,
                {
                    temperature: 0.6,
                    maxTokens: 2500
                }
            );

            // Transform the response to match our Task interface
            const tasks: Task[] = response.tasks.map(task => ({
                ...task,
                completed: task.completed || false,
                agentMetadata: {
                    generatedBy: this.id,
                    parentStoryId: userStory.id,
                    contextUsed: this.extractContextUsed(context)
                }
            }));

            // Apply task optimization
            const optimizedTasks = await this.optimizeTaskBreakdown(tasks, context, effectiveRules);

            // Detect dependencies
            const dependencies = this.detectTaskDependencies(optimizedTasks, context);

            // Apply dependencies to tasks
            const tasksWithDependencies = this.applyDependencies(optimizedTasks, dependencies);

            return {
                tasks: tasksWithDependencies,
                reasoning: this.generateReasoning(tasksWithDependencies, userStory, effectiveRules),
                confidence: this.calculateOverallConfidence(tasksWithDependencies, userStory),
                optimizations: this.getOptimizationSummary(tasks, tasksWithDependencies),
                detectedDependencies: dependencies
            };
        } catch (error) {
            throw new Error(`Failed to generate tasks: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    /**
     * Optimize task breakdown based on context and rules
     */
    async optimizeTaskBreakdown(
        tasks: Task[],
        context: WorkflowContext,
        rules: TaskRules
    ): Promise<Task[]> {
        // Apply granularity rules
        let optimizedTasks = this.applyGranularityRules(tasks, rules);

        // Limit tasks per story
        if (optimizedTasks.length > rules.maxTasksPerStory) {
            optimizedTasks = this.consolidateTasks(optimizedTasks, rules.maxTasksPerStory);
        }

        // Apply categorization
        optimizedTasks = this.categorizeTasks(optimizedTasks, rules.taskCategories);

        // Add subtasks if enabled
        if (rules.includeSubtasks) {
            optimizedTasks = await this.generateSubtasks(optimizedTasks, rules, context);
        }

        return optimizedTasks;
    }

    /**
     * Detect dependencies between tasks
     */
    detectTaskDependencies(tasks: Task[], context: WorkflowContext): TaskDependency[] {
        const dependencies: TaskDependency[] = [];

        // Analyze task relationships
        for (let i = 0; i < tasks.length; i++) {
            for (let j = 0; j < tasks.length; j++) {
                if (i !== j) {
                    const dependency = this.analyzeDependency(tasks[i], tasks[j], context);
                    if (dependency) {
                        dependencies.push(dependency);
                    }
                }
            }
        }

        // Remove duplicate dependencies
        return this.deduplicateDependencies(dependencies);
    }

    /**
     * Merge global task rules with per-story configuration
     */
    private mergeTaskRules(globalRules: TaskRules, storyConfig?: PerStoryTaskConfiguration): TaskRules {
        if (!storyConfig || !storyConfig.enabled) {
            return globalRules;
        }

        return {
            granularity: storyConfig.granularity ?? globalRules.granularity,
            estimationFormat: storyConfig.estimationFormat ?? globalRules.estimationFormat,
            includeSubtasks: storyConfig.includeSubtasks ?? globalRules.includeSubtasks,
            maxTasksPerStory: storyConfig.maxTasksPerStory ?? globalRules.maxTasksPerStory,
            taskCategories: storyConfig.taskCategories ?? globalRules.taskCategories
        };
    }

    /**
     * Validate task-specific input
     */
    protected validateSpecificInput(input: AgentInput): boolean {
        const taskInput = input as TaskAgentInput;

        if (!taskInput.userStory) {
            return false;
        }

        if (!taskInput.userStory.id || !taskInput.userStory.title || !taskInput.userStory.description) {
            return false;
        }

        return true;
    }

    /**
     * Apply task-specific rules
     */
    protected applySpecificRules(rules: UserRules, input: AgentInput): AgentInput {
        const taskInput = input as TaskAgentInput;
        const taskRules = rules.taskRules;

        // Apply default model if not specified
        if (!taskInput.model) {
            taskInput.model = rules.globalPreferences.preferredModel;
        }

        // Ensure existing tasks are considered
        if (!taskInput.existingTasks) {
            taskInput.existingTasks = [];
        }

        return taskInput;
    }

    /**
     * Build the prompt for task generation
     */
    private buildTaskGenerationPrompt(
        userStory: UserStory,
        rules: TaskRules,
        context: WorkflowContext,
        existingTasks: Task[]
    ): string {
        const granularityInstructions = this.getGranularityInstructions(rules.granularity);
        const estimationInstructions = this.getEstimationInstructions(rules.estimationFormat);
        const categoryInstructions = this.getCategoryInstructions(rules.taskCategories);

        const contextInfo = this.buildContextInfo(context);
        const existingTasksInfo = existingTasks.length > 0 
            ? `\n\nEXISTING TASKS TO CONSIDER:\n${existingTasks.map(t => `- ${t.title}: ${t.description}`).join('\n')}`
            : '';

        return `You are an expert project manager and task breakdown specialist. Generate actionable tasks for the following user story.

USER STORY:
Title: ${userStory.title}
Description: ${userStory.description}
Acceptance Criteria: ${userStory.acceptanceCriteria}
Priority: ${userStory.priority || 'Medium'}

TASK GENERATION RULES:
- Granularity: ${rules.granularity} (${granularityInstructions})
- Maximum tasks: ${rules.maxTasksPerStory}
- Include subtasks: ${rules.includeSubtasks}
- Estimation format: ${rules.estimationFormat} (${estimationInstructions})
- Task categories: ${rules.taskCategories.join(', ')} (${categoryInstructions})

CONTEXT INFORMATION:
${contextInfo}${existingTasksInfo}

Generate tasks that are:
1. Directly related to the user story and acceptance criteria
2. Actionable and specific
3. Properly categorized
4. Appropriately sized based on granularity rules
5. Include realistic time estimates
6. Consider dependencies and sequencing

Return the response as a JSON object with a "tasks" array containing objects with: id, title, description, category, estimatedHours, dependencies (array of task IDs), and completed (default false).

Each task should:
- Have a clear, actionable title
- Include detailed description of what needs to be done
- Be assigned to an appropriate category
- Have realistic time estimates
- List any dependencies on other tasks (use task titles for now, will be converted to IDs)`;
    }

    /**
     * Get granularity-specific instructions
     */
    private getGranularityInstructions(granularity: string): string {
        switch (granularity) {
            case 'fine':
                return 'Break down into very specific, small tasks (1-4 hours each). Include detailed steps.';
            case 'coarse':
                return 'Create broader tasks that encompass multiple activities (1-3 days each). Focus on major deliverables.';
            default:
                return 'Create moderately sized tasks (4-8 hours each). Balance detail with practicality.';
        }
    }

    /**
     * Get estimation format instructions
     */
    private getEstimationInstructions(format: string): string {
        switch (format) {
            case 'hours':
                return 'Provide time estimates in hours (e.g., 2, 4, 8, 16)';
            case 'story-points':
                return 'Provide estimates in story points (1, 2, 3, 5, 8, 13)';
            default:
                return 'No time estimates required';
        }
    }

    /**
     * Get category instructions
     */
    private getCategoryInstructions(categories: string[]): string {
        if (categories.length === 0) {
            return 'Use standard categories: Development, Testing, Documentation, Design, Research';
        }
        return `Assign tasks to these categories: ${categories.join(', ')}`;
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
                .slice(0, 3)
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
     * Extract context information used in generation
     */
    private extractContextUsed(context: WorkflowContext): string[] {
        const contextUsed = ['requirements'];

        if (context.generatedStories && context.generatedStories.length > 0) {
            contextUsed.push('related-stories');
        }

        if (context.metadata) {
            contextUsed.push('metadata');
        }

        return contextUsed;
    }

    /**
     * Apply granularity rules to tasks
     */
    private applyGranularityRules(tasks: Task[], rules: TaskRules): Task[] {
        switch (rules.granularity) {
            case 'fine':
                return this.splitLargeTasks(tasks, 4); // Max 4 hours per task
            case 'coarse':
                return this.mergeSimilarTasks(tasks); // Combine related tasks
            default:
                return tasks; // Medium granularity - keep as is
        }
    }

    /**
     * Split large tasks into smaller ones
     */
    private splitLargeTasks(tasks: Task[], maxHours: number): Task[] {
        const result: Task[] = [];

        for (const task of tasks) {
            if (task.estimatedHours && task.estimatedHours > maxHours) {
                // Split the task
                const subtaskCount = Math.ceil(task.estimatedHours / maxHours);
                const hoursPerSubtask = Math.ceil(task.estimatedHours / subtaskCount);

                for (let i = 0; i < subtaskCount; i++) {
                    result.push({
                        ...task,
                        id: `${task.id}-${i + 1}`,
                        title: `${task.title} (Part ${i + 1})`,
                        estimatedHours: hoursPerSubtask
                    });
                }
            } else {
                result.push(task);
            }
        }

        return result;
    }

    /**
     * Merge similar tasks
     */
    private mergeSimilarTasks(tasks: Task[]): Task[] {
        const merged: Task[] = [];
        const processed = new Set<string>();

        for (const task of tasks) {
            if (processed.has(task.id)) continue;

            const similarTasks = tasks.filter(t => 
                !processed.has(t.id) && 
                t.category === task.category &&
                this.areSimilarTasks(task, t)
            );

            if (similarTasks.length > 1) {
                // Merge tasks
                const mergedTask: Task = {
                    id: task.id,
                    title: `${task.category} Tasks`,
                    description: similarTasks.map(t => `• ${t.title}: ${t.description}`).join('\n'),
                    completed: false,
                    category: task.category,
                    estimatedHours: similarTasks.reduce((sum, t) => sum + (t.estimatedHours || 0), 0),
                    dependencies: [...new Set(similarTasks.flatMap(t => t.dependencies || []))],
                    agentMetadata: task.agentMetadata
                };

                merged.push(mergedTask);
                similarTasks.forEach(t => processed.add(t.id));
            } else {
                merged.push(task);
                processed.add(task.id);
            }
        }

        return merged;
    }

    /**
     * Check if two tasks are similar enough to merge
     */
    private areSimilarTasks(task1: Task, task2: Task): boolean {
        if (task1.category !== task2.category) return false;
        
        // Simple similarity check based on title keywords
        const words1 = task1.title.toLowerCase().split(' ');
        const words2 = task2.title.toLowerCase().split(' ');
        const commonWords = words1.filter(word => words2.includes(word));
        
        return commonWords.length >= 2;
    }

    /**
     * Consolidate tasks to meet maximum limit
     */
    private consolidateTasks(tasks: Task[], maxTasks: number): Task[] {
        if (tasks.length <= maxTasks) return tasks;

        // Sort by estimated hours (ascending) and merge smallest tasks first
        const sortedTasks = [...tasks].sort((a, b) => (a.estimatedHours || 0) - (b.estimatedHours || 0));
        const result: Task[] = [];
        
        // Keep the largest tasks as-is
        const keepCount = Math.floor(maxTasks * 0.7);
        result.push(...sortedTasks.slice(-keepCount));

        // Merge remaining tasks
        const toMerge = sortedTasks.slice(0, -keepCount);
        const mergedCount = maxTasks - keepCount;
        const tasksPerMerge = Math.ceil(toMerge.length / mergedCount);

        for (let i = 0; i < mergedCount; i++) {
            const startIdx = i * tasksPerMerge;
            const endIdx = Math.min(startIdx + tasksPerMerge, toMerge.length);
            const tasksToMerge = toMerge.slice(startIdx, endIdx);

            if (tasksToMerge.length > 0) {
                const mergedTask: Task = {
                    id: `merged-${i + 1}`,
                    title: `Combined Tasks (${tasksToMerge.length} items)`,
                    description: tasksToMerge.map(t => `• ${t.title}: ${t.description}`).join('\n'),
                    completed: false,
                    category: tasksToMerge[0].category,
                    estimatedHours: tasksToMerge.reduce((sum, t) => sum + (t.estimatedHours || 0), 0),
                    dependencies: [...new Set(tasksToMerge.flatMap(t => t.dependencies || []))],
                    agentMetadata: tasksToMerge[0].agentMetadata
                };
                result.push(mergedTask);
            }
        }

        return result;
    }

    /**
     * Categorize tasks based on rules
     */
    private categorizeTasks(tasks: Task[], categories: string[]): Task[] {
        if (categories.length === 0) {
            // Use default categorization
            return tasks.map(task => ({
                ...task,
                category: this.inferCategory(task)
            }));
        }

        return tasks.map(task => ({
            ...task,
            category: task.category || this.matchCategory(task, categories)
        }));
    }

    /**
     * Infer category from task content
     */
    private inferCategory(task: Task): string {
        const title = task.title.toLowerCase();
        const description = task.description.toLowerCase();
        const content = `${title} ${description}`;

        if (content.includes('test') || content.includes('verify') || content.includes('validate')) {
            return 'Testing';
        }
        if (content.includes('design') || content.includes('ui') || content.includes('ux')) {
            return 'Design';
        }
        if (content.includes('document') || content.includes('readme') || content.includes('guide')) {
            return 'Documentation';
        }
        if (content.includes('research') || content.includes('investigate') || content.includes('analyze')) {
            return 'Research';
        }
        return 'Development';
    }

    /**
     * Match task to available categories
     */
    private matchCategory(task: Task, categories: string[]): string {
        const inferredCategory = this.inferCategory(task);
        
        // Find best match in available categories
        const match = categories.find(cat => 
            cat.toLowerCase().includes(inferredCategory.toLowerCase()) ||
            inferredCategory.toLowerCase().includes(cat.toLowerCase())
        );

        return match || categories[0];
    }

    /**
     * Generate subtasks for complex tasks
     */
    private async generateSubtasks(
        tasks: Task[],
        rules: TaskRules,
        context: WorkflowContext
    ): Promise<Task[]> {
        const result: Task[] = [];

        for (const task of tasks) {
            result.push(task);

            // Generate subtasks for complex tasks (>8 hours or complex descriptions)
            if ((task.estimatedHours && task.estimatedHours > 8) || 
                task.description.length > 200) {
                
                const subtasks = await this.generateSubtasksForTask(task, rules, context);
                result.push(...subtasks);
            }
        }

        return result;
    }

    /**
     * Generate subtasks for a specific task
     */
    private async generateSubtasksForTask(
        parentTask: Task,
        rules: TaskRules,
        context: WorkflowContext
    ): Promise<Task[]> {
        const prompt = `Break down this task into 2-4 smaller subtasks:

PARENT TASK:
Title: ${parentTask.title}
Description: ${parentTask.description}
Category: ${parentTask.category}
Estimated Hours: ${parentTask.estimatedHours}

Generate subtasks that:
1. Are specific and actionable
2. Together complete the parent task
3. Are smaller in scope (2-4 hours each)
4. Maintain the same category
5. Have clear dependencies if needed

Return as JSON with "tasks" array.`;

        try {
            const openai = openAIService.getInstance();
            const response = await openai.generateStructuredOutput(
                prompt,
                TaskSchema,
                'gpt-3.5-turbo',
                { temperature: 0.5, maxTokens: 1000 }
            );

            return response.tasks.map((subtask, index) => ({
                ...subtask,
                id: `${parentTask.id}-sub-${index + 1}`,
                category: parentTask.category,
                completed: subtask.completed || false,
                agentMetadata: {
                    generatedBy: this.id,
                    parentStoryId: parentTask.agentMetadata?.parentStoryId || '',
                    contextUsed: ['parent-task']
                }
            }));
        } catch (error) {
            // If subtask generation fails, return empty array
            return [];
        }
    }

    /**
     * Analyze dependency between two tasks
     */
    private analyzeDependency(task1: Task, task2: Task, context: WorkflowContext): TaskDependency | null {
        // Check for explicit dependencies in task descriptions
        if (task1.description.toLowerCase().includes(task2.title.toLowerCase()) ||
            task2.description.toLowerCase().includes(task1.title.toLowerCase())) {
            return {
                taskId: task1.id,
                dependsOn: [task2.id],
                type: 'related',
                reason: 'Tasks reference each other in descriptions'
            };
        }

        // Check for sequential dependencies based on categories
        const sequentialCategories = ['Research', 'Design', 'Development', 'Testing', 'Documentation'];
        const task1CategoryIndex = sequentialCategories.indexOf(task1.category || '');
        const task2CategoryIndex = sequentialCategories.indexOf(task2.category || '');

        if (task1CategoryIndex > task2CategoryIndex && task1CategoryIndex !== -1 && task2CategoryIndex !== -1) {
            return {
                taskId: task1.id,
                dependsOn: [task2.id],
                type: 'sequential',
                reason: `${task1.category} typically follows ${task2.category}`
            };
        }

        // Check for blocking dependencies based on keywords
        const blockingKeywords = ['setup', 'configure', 'install', 'create', 'initialize'];
        const task2HasBlockingKeywords = blockingKeywords.some(keyword => 
            task2.title.toLowerCase().includes(keyword) || 
            task2.description.toLowerCase().includes(keyword)
        );

        if (task2HasBlockingKeywords && task1.category === task2.category) {
            return {
                taskId: task1.id,
                dependsOn: [task2.id],
                type: 'blocking',
                reason: 'Task depends on setup/configuration task'
            };
        }

        return null;
    }

    /**
     * Remove duplicate dependencies
     */
    private deduplicateDependencies(dependencies: TaskDependency[]): TaskDependency[] {
        const seen = new Set<string>();
        return dependencies.filter(dep => {
            const key = `${dep.taskId}-${dep.dependsOn.join(',')}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }

    /**
     * Apply detected dependencies to tasks
     */
    private applyDependencies(tasks: Task[], dependencies: TaskDependency[]): Task[] {
        return tasks.map(task => {
            const taskDependencies = dependencies
                .filter(dep => dep.taskId === task.id)
                .flatMap(dep => dep.dependsOn);

            return {
                ...task,
                dependencies: [...new Set([...(task.dependencies || []), ...taskDependencies])]
            };
        });
    }

    /**
     * Calculate overall confidence for generated tasks
     */
    private calculateOverallConfidence(tasks: Task[], userStory: UserStory): number {
        // Handle empty tasks array
        if (tasks.length === 0) {
            return 0.3; // Low confidence for empty results
        }

        let confidence = 0.8; // Base confidence

        // Adjust based on task quality
        const avgDescriptionLength = tasks.reduce((sum, task) => sum + task.description.length, 0) / tasks.length;
        if (avgDescriptionLength > 50) confidence += 0.05;

        // Adjust based on categorization
        const categorizedTasks = tasks.filter(task => task.category).length;
        if (tasks.length > 0) {
            confidence += (categorizedTasks / tasks.length) * 0.05;
        }

        // Adjust based on estimation
        const estimatedTasks = tasks.filter(task => task.estimatedHours).length;
        if (tasks.length > 0) {
            confidence += (estimatedTasks / tasks.length) * 0.05;
        }

        // Adjust based on acceptance criteria coverage
        const acceptanceCriteria = userStory.acceptanceCriteria.join(',').toLowerCase();
        if (tasks.length > 0) {
            const coverageScore = tasks.reduce((score, task) => {
                const taskContent = `${task.title} ${task.description}`.toLowerCase();
                const words = acceptanceCriteria.split(' ').filter(word => word.length > 3);
                if (words.length === 0) return score;
                const matchedWords = words.filter(word => taskContent.includes(word));
                return score + (matchedWords.length / words.length);
            }, 0) / tasks.length;

            confidence += coverageScore * 0.05;
        }

        // Penalize for poor quality tasks
        const poorQualityTasks = tasks.filter(task => 
            task.title.length < 10 || task.description.length < 20
        ).length;
        
        if (poorQualityTasks > 0) {
            confidence -= (poorQualityTasks / tasks.length) * 0.1;
        }

        return Math.min(Math.max(confidence, 0.1), 1.0);
    }

    /**
     * Generate reasoning explanation for the generated tasks
     */
    private generateReasoning(tasks: Task[], userStory: UserStory, rules: TaskRules): string {
        const reasoningParts = [
            `Generated ${tasks.length} tasks for user story "${userStory.title}"`,
            `Applied ${rules.granularity} granularity level`,
            `Used ${rules.estimationFormat} estimation format`
        ];

        const categorizedTasks = tasks.filter(task => task.category).length;
        if (categorizedTasks > 0) {
            reasoningParts.push(`Categorized ${categorizedTasks} tasks`);
        }

        const tasksWithDependencies = tasks.filter(task => task.dependencies && task.dependencies.length > 0).length;
        if (tasksWithDependencies > 0) {
            reasoningParts.push(`Detected dependencies for ${tasksWithDependencies} tasks`);
        }

        if (rules.includeSubtasks) {
            const subtasks = tasks.filter(task => task.id.includes('-sub-')).length;
            if (subtasks > 0) {
                reasoningParts.push(`Generated ${subtasks} subtasks for complex tasks`);
            }
        }

        return reasoningParts.join('. ') + '.';
    }

    /**
     * Refine a single task with specific instructions
     */
    async refineTask(
        task: Task,
        refinementInstructions: string,
        rules: TaskRules,
        model: string = 'gpt-3.5-turbo'
    ): Promise<Task> {
        const prompt = this.buildSingleTaskRefinementPrompt(task, refinementInstructions, rules);

        try {
            const openai = openAIService.getInstance();
            const response = await openai.generateStructuredOutput(
                prompt,
                TaskSchema,
                model,
                {
                    temperature: 0.6,
                    maxTokens: 1500
                }
            );

            const refinedTask = response.tasks[0];
            return {
                ...refinedTask,
                completed: task.completed,
                agentMetadata: {
                    generatedBy: this.id,
                    parentStoryId: task.agentMetadata?.parentStoryId || '',
                    contextUsed: task.agentMetadata?.contextUsed || []
                }
            };
        } catch (error) {
            throw new Error(`Failed to refine task: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    /**
     * Refine multiple tasks with consistent instructions
     */
    async refineTasks(
        tasks: Task[],
        instructions: string,
        preserveStructure: boolean,
        rules: TaskRules,
        model : string
    ): Promise<Task[]> {
        const prompt = this.buildBatchTaskRefinementPrompt(tasks, instructions, preserveStructure, rules);

        try {
            const openai = openAIService.getInstance();
            const response = await openai.generateStructuredOutput(
                prompt,
                TaskSchema,
                model,
                {
                    temperature: 0.6,
                    maxTokens: 3000
                }
            );

            return response.tasks.map((refinedTask, index) => ({
                ...refinedTask,
                completed: tasks[index]?.completed || false,
                agentMetadata: {
                    generatedBy: this.id,
                    parentStoryId: tasks[index]?.agentMetadata?.parentStoryId || '',
                    contextUsed: tasks[index]?.agentMetadata?.contextUsed || []
                }
            }));
        } catch (error) {
            throw new Error(`Failed to refine tasks: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    /**
     * Refine multiple tasks with consistent instructions (batch refinement)
     */
    async refineBatchTasks(
        tasks: Task[],
        instructions: string,
        preserveStructure: boolean,
        rules: TaskRules,
        model: string = 'gpt-3.5-turbo'
    ): Promise<RefinementResult<Task>[]> {
        const results: RefinementResult<Task>[] = [];

        for (const task of tasks) {
            try {
                const refinedTask = await this.refineTask(
                    task,
                    instructions,
                    rules,
                    model
                );

                const changes = this.calculateContentChanges(task, refinedTask);
                
                results.push({
                    original: task,
                    refined: refinedTask,
                    changes,
                    confidence: this.calculateTaskConfidence(refinedTask, rules),
                    reasoning: `Applied batch refinement instructions: "${instructions}"`
                });
            } catch (error) {
                // Create a failed refinement result
                results.push({
                    original: task,
                    refined: task, // Keep original on failure
                    changes: [],
                    confidence: 0,
                    reasoning: `Failed to refine task: ${error instanceof Error ? error.message : 'Unknown error'}`
                });
            }
        }

        return results;
    }

    /**
     * Generate refinement preview for tasks
     */
    async generateRefinementPreview(
        tasks: Task[],
        instructions: string,
        preserveStructure: boolean,
        rules: TaskRules,
        model: string = 'gpt-3.5-turbo'
    ): Promise<RefinementPreview[]> {
        const previews: RefinementPreview[] = [];

        for (const task of tasks) {
            try {
                const refinedTask = await this.refineTask(
                    task,
                    instructions,
                    rules,
                    model
                );

                const changes = this.calculateContentChanges(task, refinedTask);
                
                previews.push({
                    itemId: task.id,
                    itemType: 'task',
                    originalContent: task,
                    previewContent: refinedTask,
                    changes,
                    confidence: this.calculateTaskConfidence(refinedTask, rules),
                    reasoning: `Preview of refinement: "${instructions}"`
                });
            } catch (error) {
                // Add failed preview
                previews.push({
                    itemId: task.id,
                    itemType: 'task',
                    originalContent: task,
                    previewContent: task,
                    changes: [],
                    confidence: 0,
                    reasoning: `Failed to generate preview: ${error instanceof Error ? error.message : 'Unknown error'}`
                });
            }
        }

        return previews;
    }

    /**
     * Calculate content changes between original and refined tasks
     */
    private calculateContentChanges(original: Task, refined: Task): ContentChange[] {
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

        // Check category changes
        if (original.category !== refined.category) {
            changes.push({
                field: 'category',
                originalValue: original.category || 'Not specified',
                refinedValue: refined.category || 'Not specified',
                changeType: original.category ? 'modification' : 'addition',
                impact: 'medium'
            });
        }

        // Check estimated hours changes
        if (original.estimatedHours !== refined.estimatedHours) {
            changes.push({
                field: 'estimatedHours',
                originalValue: original.estimatedHours?.toString() || 'Not specified',
                refinedValue: refined.estimatedHours?.toString() || 'Not specified',
                changeType: original.estimatedHours ? 'modification' : 'addition',
                impact: 'low'
            });
        }

        // Check dependencies changes
        const originalDeps = (original.dependencies || []).sort().join(', ');
        const refinedDeps = (refined.dependencies || []).sort().join(', ');
        
        if (originalDeps !== refinedDeps) {
            changes.push({
                field: 'dependencies',
                originalValue: originalDeps || 'None',
                refinedValue: refinedDeps || 'None',
                changeType: originalDeps ? 'modification' : 'addition',
                impact: 'medium'
            });
        }

        return changes;
    }

    /**
     * Calculate confidence score for a single task
     */
    private calculateTaskConfidence(task: Task, rules: TaskRules): number {
        let confidence = 0.8; // Base confidence

        // Adjust based on task completeness
        if (task.title && task.title.length > 10) confidence += 0.05;
        if (task.description && task.description.length > 20) confidence += 0.05;
        if (task.category) confidence += 0.03;
        if (task.estimatedHours) confidence += 0.02;
        if (task.dependencies && task.dependencies.length > 0) confidence += 0.02;

        // Adjust based on rule compliance
        if (task.category && rules.taskCategories.includes(task.category)) confidence += 0.03;

        return Math.min(confidence, 1.0);
    }

    /**
     * Build prompt for batch task refinement
     */
    private buildBatchTaskRefinementPrompt(tasks: Task[], instructions: string, preserveStructure: boolean, rules: TaskRules): string {
        const granularityInstructions = this.getGranularityInstructions(rules.granularity);
        const estimationInstructions = this.getEstimationInstructions(rules.estimationFormat);
        const categoryInstructions = this.getCategoryInstructions(rules.taskCategories);

        const tasksText = tasks.map((task, index) => 
            `Task ${index + 1}:
ID: ${task.id}
Title: ${task.title}
Description: ${task.description}
Category: ${task.category || 'Not specified'}
Estimated Hours: ${task.estimatedHours || 'Not specified'}
Dependencies: ${task.dependencies?.join(', ') || 'None'}
Completed: ${task.completed}`
        ).join('\n\n');

        return `You are refining multiple tasks with consistent instructions. Apply the same refinement approach to all tasks while maintaining their individual characteristics.

CURRENT TASKS:
${tasksText}

REFINEMENT INSTRUCTIONS:
${instructions}

STRUCTURE PRESERVATION:
${preserveStructure ? 'IMPORTANT: Preserve the original structure and key elements of each task. Only modify content to address the instructions.' : 'You may modify the structure and format as needed to improve the tasks.'}

TASK GENERATION RULES:
- Granularity: ${rules.granularity} (${granularityInstructions})
- Estimation format: ${rules.estimationFormat} (${estimationInstructions})
- Task categories: ${rules.taskCategories.join(', ')} (${categoryInstructions})
- Include subtasks: ${rules.includeSubtasks}

Apply the refinement instructions to all tasks while:
1. Maintaining consistency across all tasks
2. ${preserveStructure ? 'Preserving the original structure and format' : 'Optimizing structure for clarity'}
3. Ensuring all tasks remain actionable and specific
4. Following the task generation rules
5. Keeping the core purpose of each task intact

Return the response as a JSON object with a "tasks" array containing all refined tasks with: id, title, description, category, estimatedHours, dependencies, and completed.`;
    }

    /**
     * Refine multiple tasks with batch processing and return detailed results
     */
    async refineBatchTasks(
        tasks: Task[],
        instructions: string,
        preserveStructure: boolean,
        rules: TaskRules,
        model: string = 'gpt-3.5-turbo'
    ): Promise<RefinementResult<Task>[]> {
        const results: RefinementResult<Task>[] = [];

        for (const task of tasks) {
            try {
                const refinedTask = await this.refineTask(
                    task,
                    instructions,
                    rules,
                    model
                );

                const changes = this.calculateTaskContentChanges(task, refinedTask);
                
                results.push({
                    original: task,
                    refined: refinedTask,
                    changes,
                    confidence: this.calculateTaskConfidence(refinedTask, rules),
                    reasoning: `Applied batch refinement instructions: "${instructions}"`
                });
            } catch (error) {
                // Create a failed refinement result
                results.push({
                    original: task,
                    refined: task, // Keep original on failure
                    changes: [],
                    confidence: 0,
                    reasoning: `Failed to refine task: ${error instanceof Error ? error.message : 'Unknown error'}`
                });
            }
        }

        return results;
    }

    /**
     * Generate a refinement preview for tasks without applying changes
     */
    async generateTaskRefinementPreview(
        task: Task,
        instructions: string,
        preserveStructure: boolean,
        rules: TaskRules,
        model: string = 'gpt-3.5-turbo'
    ): Promise<RefinementPreview> {
        const refinedTask = await this.refineTask(
            task,
            instructions,
            rules,
            model
        );

        const changes = this.calculateTaskContentChanges(task, refinedTask);
        
        return {
            itemId: task.id,
            itemType: 'task',
            originalContent: task,
            previewContent: refinedTask,
            changes,
            confidence: this.calculateTaskConfidence(refinedTask, rules),
            reasoning: `Preview of task refinement: "${instructions}"`
        };
    }

    /**
     * Calculate content changes between original and refined tasks
     */
    private calculateTaskContentChanges(original: Task, refined: Task): ContentChange[] {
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
                impact: 'medium'
            });
        }

        // Check category changes
        if (original.category !== refined.category) {
            changes.push({
                field: 'category',
                originalValue: original.category || 'Not specified',
                refinedValue: refined.category || 'Not specified',
                changeType: original.category ? 'modification' : 'addition',
                impact: 'low'
            });
        }

        // Check estimated hours changes
        if (original.estimatedHours !== refined.estimatedHours) {
            changes.push({
                field: 'estimatedHours',
                originalValue: original.estimatedHours?.toString() || 'Not specified',
                refinedValue: refined.estimatedHours?.toString() || 'Not specified',
                changeType: original.estimatedHours ? 'modification' : 'addition',
                impact: 'low'
            });
        }

        // Check dependencies changes
        const originalDeps = (original.dependencies || []).sort().join(', ');
        const refinedDeps = (refined.dependencies || []).sort().join(', ');
        
        if (originalDeps !== refinedDeps) {
            changes.push({
                field: 'dependencies',
                originalValue: originalDeps || 'None',
                refinedValue: refinedDeps || 'None',
                changeType: originalDeps ? 'modification' : 'addition',
                impact: 'medium'
            });
        }

        return changes;
    }

    /**
     * Calculate confidence score for a refined task
     */
    private calculateTaskConfidence(task: Task, rules: TaskRules): number {
        let confidence = 0.8; // Base confidence

        // Adjust based on task completeness
        if (task.title && task.title.length > 10) confidence += 0.05;
        if (task.description && task.description.length > 20) confidence += 0.05;
        if (task.category) confidence += 0.03;
        if (task.estimatedHours) confidence += 0.02;
        if (task.dependencies && task.dependencies.length > 0) confidence += 0.02;

        // Adjust based on rule compliance
        if (task.category && rules.taskCategories.includes(task.category)) confidence += 0.03;

        return Math.min(confidence, 1.0);
    }

    /**
     * Build prompt for single task refinement
     */
    private buildSingleTaskRefinementPrompt(task: Task, instructions: string, rules: TaskRules): string {
        const granularityInstructions = this.getGranularityInstructions(rules.granularity);
        const estimationInstructions = this.getEstimationInstructions(rules.estimationFormat);
        const categoryInstructions = this.getCategoryInstructions(rules.taskCategories);

        return `You are an expert project manager refining a task based on specific feedback. Improve the task according to the provided instructions while maintaining its core purpose.

CURRENT TASK:
Title: ${task.title}
Description: ${task.description}
Category: ${task.category || 'Not specified'}
Estimated Hours: ${task.estimatedHours || 'Not specified'}
Dependencies: ${task.dependencies?.join(', ') || 'None'}

REFINEMENT INSTRUCTIONS:
${instructions}

TASK REQUIREMENTS:
${granularityInstructions}
${estimationInstructions}
${categoryInstructions}

CONSTRAINTS:
- Maximum tasks per story: ${rules.maxTasksPerStory}
- Include subtasks: ${rules.includeSubtasks}
- Estimation format: ${rules.estimationFormat}

Apply the refinement instructions while:
1. Preserving the core purpose and deliverable of the original task
2. Following the specified granularity and estimation requirements
3. Ensuring the task remains actionable and measurable
4. Maintaining appropriate categorization
5. Keeping dependencies logical and necessary

Return the response as a JSON object with a "tasks" array containing one refined task object with: id, title, description, category, estimatedHours, and dependencies.`;
    }

    /**
     * Build prompt for batch task refinement
     */
    private buildBatchTaskRefinementPrompt(tasks: Task[], instructions: string, preserveStructure: boolean, rules: TaskRules): string {
        const granularityInstructions = this.getGranularityInstructions(rules.granularity);
        const estimationInstructions = this.getEstimationInstructions(rules.estimationFormat);
        const categoryInstructions = this.getCategoryInstructions(rules.taskCategories);

        const tasksText = tasks.map((task, index) => 
            `${index + 1}. Title: ${task.title}\n   Description: ${task.description}\n   Category: ${task.category || 'Not specified'}\n   Estimated Hours: ${task.estimatedHours || 'Not specified'}\n   Dependencies: ${task.dependencies?.join(', ') || 'None'}`
        ).join('\n\n');

        return `You are an expert project manager refining multiple tasks with consistent instructions. ${preserveStructure ? 'Preserve the original structure and relationships while making improvements.' : 'You may restructure the tasks as needed to improve clarity and efficiency.'}

CURRENT TASKS:
${tasksText}

REFINEMENT INSTRUCTIONS:
${instructions}

TASK REQUIREMENTS:
${granularityInstructions}
${estimationInstructions}
${categoryInstructions}

CONSTRAINTS:
- Maximum tasks per story: ${rules.maxTasksPerStory}
- Include subtasks: ${rules.includeSubtasks}
- Estimation format: ${rules.estimationFormat}
${preserveStructure ? '- PRESERVE the original task structure and relationships' : '- You may restructure tasks for better organization'}

Refinement Guidelines:
1. Apply the specific instructions consistently across all tasks
2. ${preserveStructure ? 'Maintain the original structure and relationships' : 'Optimize structure for better workflow'}
3. Ensure all tasks remain actionable and measurable
4. Keep dependencies logical and maintain task relationships
5. Follow all granularity and estimation requirements
6. Maintain consistent categorization

Return the response as a JSON object with a "tasks" array containing all refined task objects with: id, title, description, category, estimatedHours, and dependencies.`;
    }

    /**
     * Get optimization summary
     */
    private getOptimizationSummary(originalTasks: Task[], optimizedTasks: Task[]): string[] {
        const optimizations: string[] = [];

        if (originalTasks.length !== optimizedTasks.length) {
            optimizations.push(`Task count optimized from ${originalTasks.length} to ${optimizedTasks.length}`);
        }

        const originalWithCategories = originalTasks.filter(t => t.category).length;
        const optimizedWithCategories = optimizedTasks.filter(t => t.category).length;
        if (optimizedWithCategories > originalWithCategories) {
            optimizations.push(`Added categories to ${optimizedWithCategories - originalWithCategories} tasks`);
        }

        const tasksWithDependencies = optimizedTasks.filter(t => t.dependencies && t.dependencies.length > 0).length;
        if (tasksWithDependencies > 0) {
            optimizations.push(`Added dependencies to ${tasksWithDependencies} tasks`);
        }

        return optimizations;
    }
}