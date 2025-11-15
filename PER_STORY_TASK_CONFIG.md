# Per-Story Task Configuration Feature

## Overview

This feature allows engineers to customize task generation settings for individual user stories, providing more granular control over the AI-generated tasks while maintaining global defaults for consistency.

## Features

### Global Task Configuration
- **Default Settings**: Global task rules are defined in the user rules configuration
- **Fallback Behavior**: When no per-story configuration is set, global defaults are used
- **Consistency**: Ensures consistent task generation across all stories by default

### Per-Story Task Configuration
- **Optional Override**: Engineers can optionally enable custom task settings for specific stories
- **Granular Control**: Configure task count, categories, granularity, estimation format, and subtasks per story
- **Visual Indicators**: Stories with custom configurations are clearly marked with a "Custom" badge

## Configuration Options

### Available Settings
1. **Maximum Tasks Per Story**: Control how many tasks are generated (1-20)
2. **Task Categories**: Define custom categories for task organization
3. **Task Granularity**: 
   - Fine (1-4 hours): Very specific, small tasks
   - Medium (4-8 hours): Moderately sized tasks (default)
   - Coarse (1-3 days): Broader tasks encompassing multiple activities
4. **Estimation Format**:
   - Hours: Time estimates in hours
   - Story Points: Fibonacci-based story points
   - None: No time estimates
5. **Include Subtasks**: Whether to generate subtasks for complex tasks

### Task Categories
- **Default Categories**: Development, Testing, Documentation, Design, Research
- **Custom Categories**: Add project-specific categories as needed
- **Per-Story Override**: Each story can have its own set of categories

## User Interface

### Configuration Panel
- **Collapsible Design**: Keeps the interface clean while providing access to advanced options
- **Toggle Control**: Simple checkbox to enable/disable custom configuration
- **Visual Hierarchy**: Custom settings are indented and bordered for clarity
- **Reset Option**: One-click reset to global defaults

### Integration Points
- **Story View**: Configuration panel appears in the hierarchical story view
- **Task Generation**: Settings are applied when generating tasks for the story
- **State Management**: Configuration is saved with the story and persists across sessions

## Implementation Details

### Type Definitions
```typescript
export interface PerStoryTaskConfiguration {
  enabled: boolean; // Whether custom configuration is enabled
  maxTasksPerStory?: number;
  taskCategories?: string[];
  granularity?: 'fine' | 'medium' | 'coarse';
  estimationFormat?: 'hours' | 'story-points' | 'none';
  includeSubtasks?: boolean;
}
```

### Task Agent Integration
- **Rule Merging**: Global rules are merged with per-story configuration
- **Precedence**: Per-story settings take precedence over global defaults
- **Fallback**: Missing per-story settings fall back to global values

### Data Flow
1. User enables custom configuration for a story
2. Configuration is saved to the story's `taskConfiguration` property
3. When generating tasks, the TaskAgent merges global and per-story rules
4. AI generates tasks using the effective (merged) configuration
5. Generated tasks reflect the custom settings

## Usage Examples

### Scenario 1: Research-Heavy Story
```typescript
// Story requires extensive research tasks
{
  enabled: true,
  maxTasksPerStory: 12,
  taskCategories: ['Research', 'Analysis', 'Documentation', 'Validation'],
  granularity: 'fine',
  estimationFormat: 'hours',
  includeSubtasks: true
}
```

### Scenario 2: Simple Bug Fix
```typescript
// Simple story needs fewer, broader tasks
{
  enabled: true,
  maxTasksPerStory: 3,
  taskCategories: ['Development', 'Testing'],
  granularity: 'coarse',
  estimationFormat: 'hours',
  includeSubtasks: false
}
```

### Scenario 3: UI-Focused Story
```typescript
// Story focused on user interface work
{
  enabled: true,
  maxTasksPerStory: 8,
  taskCategories: ['Design', 'Frontend Development', 'UI Testing', 'Accessibility'],
  granularity: 'medium',
  estimationFormat: 'story-points',
  includeSubtasks: true
}
```

## Benefits

### For Engineers
- **Flexibility**: Adapt task generation to story-specific needs
- **Control**: Fine-tune AI behavior for different types of work
- **Efficiency**: Generate more relevant tasks for specialized stories

### For Teams
- **Consistency**: Global defaults ensure baseline consistency
- **Customization**: Per-story overrides for special cases
- **Scalability**: Works with both small and large projects

### For Project Management
- **Accuracy**: More accurate task breakdowns for different story types
- **Planning**: Better estimation and resource allocation
- **Tracking**: Improved progress tracking with appropriate task granularity

## Best Practices

### When to Use Custom Configuration
- **Complex Stories**: Stories requiring specialized task breakdown
- **Different Domains**: Stories spanning multiple technical areas
- **Varying Complexity**: Stories with significantly different complexity levels
- **Team Preferences**: When different team members prefer different task styles

### When to Use Global Defaults
- **Standard Stories**: Typical development stories following common patterns
- **Consistency**: When maintaining uniform task structure is important
- **New Projects**: When starting a project and establishing patterns

### Configuration Guidelines
- **Start Global**: Begin with well-configured global defaults
- **Override Selectively**: Use per-story configuration for special cases
- **Document Decisions**: Note why custom configuration was chosen
- **Review Regularly**: Periodically review and update configurations

## Future Enhancements

### Potential Improvements
- **Template System**: Save and reuse common per-story configurations
- **Bulk Configuration**: Apply custom settings to multiple stories at once
- **Analytics**: Track which configurations produce the best results
- **AI Suggestions**: AI-recommended configurations based on story content
- **Team Sharing**: Share successful configurations across team members

### Integration Opportunities
- **Project Templates**: Include per-story configurations in project templates
- **Story Types**: Automatic configuration based on story type/category
- **Historical Data**: Learn from past configurations to suggest improvements
- **Workflow Integration**: Integration with project management tools and workflows