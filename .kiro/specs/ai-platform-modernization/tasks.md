# Implementation Plan

- [x] 1. Remove Genkit dependencies and setup OpenAI SDK foundation

  - Remove all Genkit imports and dependencies from package.json
  - Install OpenAI SDK and configure for Llama/Gemma models
  - Create OpenAI service wrapper with model configuration
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 2. Create core agent interfaces and base classes

  - Define Agent interface with execute, validateInput, and applyRules methods
  - Implement BaseAgent abstract class with common functionality
  - Create AgentResponse and WorkflowContext type definitions
  - Write unit tests for base agent functionality
  - _Requirements: 3.1, 3.2_

- [x] 3. Implement OpenAI service layer

  - Create OpenAIService class with completion and structured output methods
  - Implement model selection logic for Llama and Gemma models
  - Add error handling, retry logic, and rate limiting
  - Write unit tests for OpenAI service integration
  - _Requirements: 1.1, 1.4, 1.5, 2.1, 2.2_

- [x] 4. Build User Story Agent

  - Implement UserStoryAgent class extending BaseAgent
  - Create generateStories method with OpenAI integration
  - Implement story refinement and validation logic
  - Add support for user-defined story rules and templates
  - Write unit tests for user story generation
  - _Requirements: 3.2, 3.3, 4.2_

- [x] 5. Build Task Generation Agent

  - Implement TaskAgent class with context-aware task breakdown
  - Create generateTasks method that uses user story context
  - Implement task optimization and dependency detection
  - Add support for user-defined task rules and granularity
  - Write unit tests for task generation
  - _Requirements: 3.2, 3.4, 4.3, 5.3_

- [x] 6. Build Test Generation Agent

  - Implement TestAgent class for BDD test case generation
  - Create generateBddTests method with comprehensive coverage
  - Implement test validation and Gherkin syntax checking
  - Add support for user-defined test rules and coverage levels
  - Write unit tests for BDD test generation
  - _Requirements: 3.2, 3.5, 4.4_

- [x] 7. Implement Manager Agent and workflow coordination

  - Create ManagerAgent class for orchestrating specialized agents
  - Implement workflow planning and execution logic
  - Add agent coordination and inter-agent communication
  - Implement error recovery and fallback strategies
  - Write unit tests for manager agent coordination
  - _Requirements: 3.1, 3.6, 5.1, 5.2, 5.5_

- [x] 8. Create shared context management system

  - Implement ContextStore for workflow state management
  - Create context sharing mechanisms between agents
  - Add context persistence and retrieval functionality
  - Implement context validation and cleanup
  - Write unit tests for context management
  - _Requirements: 5.3, 5.4_

- [x] 9. Build user rules configuration system

  - Create UserRules interfaces for story, task, and test preferences
  - Implement rules validation and application logic
  - Create rules persistence layer for user preferences
  - Add default rules and rule inheritance mechanisms
  - Write unit tests for rules engine
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

- [x] 10. Replace existing actions.tsx with enhanced implementation

  - Replace direct OpenAI calls with Manager Agent orchestration
  - Implement new handleGenerateUserStories using UserStoryAgent
  - Create handleGenerateWorkflow for full multi-agent workflows
  - Update handleGenerateTasks to use TaskAgent with context awareness
  - Update handleGenerateBddTests to use TestAgent with comprehensive coverage
  - Maintain existing handleExportToRedmine functionality
  - _Requirements: 2.1, 2.2, 2.3, 2.4_

- [x] 11. Create UI components for rules configuration

  - Create RulesConfigurationPanel component for user preferences
  - Add form controls for story, task, and test rule customization
  - Implement rules preview and validation in the UI
  - Add rules import/export functionality
  - Integrate rules configuration into main page UI
  - Write component tests for rules configuration UI
  - _Requirements: 4.1, 4.5_

- [x] 12. Implement advanced workflow features

  - Add streaming responses for long-running agent operations
  - Implement workflow progress tracking and status updates
  - Create agent reasoning and decision explanation features
  - Add workflow optimization and performance monitoring
  - Write integration tests for advanced workflow features
  - _Requirements: 6.2, 6.3, 6.4, 6.5_

- [x] 13. Add comprehensive error handling and recovery

  - Implement multi-layer error handling across all agents
  - Create intelligent retry mechanisms with exponential backoff
  - Add graceful degradation when AI services are unavailable
  - Implement user-friendly error messages and recovery suggestions
  - Write error handling integration tests
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 5.6_

- [x] 14. Implement performance optimization and monitoring

  - Add response caching for frequently requested content
  - Implement parallel agent execution where possible
  - Create usage tracking and cost optimization features
  - Add performance metrics collection and monitoring
  - Write performance benchmarking tests
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_

- [x] 15. Create comprehensive integration tests

  - Write end-to-end tests for complete workflow execution
  - Test agent coordination and context sharing
  - Validate rules application across all agents
  - Test error handling and recovery scenarios
  - Create performance and load testing suites
  - _Requirements: 3.7, 5.1, 5.2, 5.5, 5.6_

- [x] 16. Create default user rules and context management

  - Implement default UserRules configuration for new users
  - Create context store implementation for workflow state persistence
  - Add user rules persistence layer (localStorage or database)
  - Implement rules validation and sanitization
  - Add context cleanup and memory management
  - _Requirements: 4.1, 4.6, 5.3, 5.4_

- [x] 17. Implement recursive story breakdown functionality

  - Extend UserStory interface with hierarchical fields (parentId, children, level)
  - Add breakdownStory and generateSubStories methods to UserStoryAgent
  - Implement context inheritance logic for parent-child relationships
  - Create handleBreakdownUserStory and handleGenerateSubStories server actions
  - Write unit tests for hierarchical story generation
  - _Requirements: 7.1, 7.2, 7.3, 7.6_

- [x] 18. Create hierarchical UI components for breakdown

  - Create BreakdownButton component with sub-stories/tasks options
  - Implement HierarchicalStoryView with expandable tree structure
  - Add indentation and visual hierarchy indicators
  - Create breakdown progress indicators and loading states
  - Implement story selection and focus management
  - Write component tests for hierarchical UI
  - _Requirements: 7.1, 7.5_

- [x] 19. Implement task breakdown from stories at any level

  - Extend TaskAgent with breakdownTasksFromStory method for any story level
  - Add support for generating tasks from sub-stories with inherited context
  - Implement task hierarchy with proper parent-child relationships
  - Create UI controls for task breakdown at any story level
  - Write integration tests for multi-level task generation
  - _Requirements: 7.2, 7.6_

- [x] 20. Add Redmine export support for hierarchical structures

  - Extend Redmine export to handle parent-child story relationships
  - Implement proper hierarchy mapping for Redmine issue structure
  - Add support for exporting multi-level task hierarchies
  - Create export preview showing hierarchical structure
  - Write integration tests for hierarchical Redmine export
  - _Requirements: 7.8_

- [x] 21. Implement breakdown error handling and recovery

  - Add error handling for failed breakdown operations
  - Implement retry mechanisms for partial breakdown failures
  - Create manual editing capabilities for breakdown results
  - Add validation for breakdown depth and complexity limits
  - Write error handling tests for breakdown scenarios
  - _Requirements: 7.7_

- [x] 22. Implement AI-powered content refinement functionality

  - Add refineStory and refineStoryWithContext methods to UserStoryAgent
  - Add refineTask and refineTasks methods to TaskAgent
  - Implement structure-preserving refinement logic with content comparison
  - Create handleRefineUserStory and handleRefineTasks server actions
  - Write unit tests for content refinement with various instruction types
  - _Requirements: 8.1, 8.2, 8.3_

- [x] 23. Create refinement UI components and comparison views

  - Create RefineButton component with instruction input modal
  - Implement RefinementComparisonView showing original vs refined content
  - Add content change highlighting and diff visualization
  - Create refinement progress indicators and loading states
  - Implement accept/reject actions for refinement results
  - Write component tests for refinement UI interactions
  - _Requirements: 8.1, 8.4, 8.5, 8.6_

- [x] 24. Add batch refinement and hierarchical propagation

  - Implement batch refinement for multiple items with consistent instructions
  - Add option to propagate refinements to child stories/tasks
  - Create refinement preview for hierarchical changes
  - Implement selective refinement application (choose which changes to keep)
  - Write integration tests for batch and hierarchical refinement
  - _Requirements: 8.7_

- [x] 25. Implement refinement error handling and retry mechanisms

  - Add error handling for failed refinement operations
  - Implement retry with modified instructions capability
  - Create fallback to manual editing when refinement fails
  - Add validation for refinement instruction quality and clarity
  - Write error handling tests for refinement scenarios
  - _Requirements: 8.8_

- [x] 25. Update steering files and documentation

  - Update .kiro/steering/tech.md to remove Genkit references and add OpenAI SDK details
  - Update .kiro/steering/product.md to reflect new agent architecture and capabilities
  - Update .kiro/steering/structure.md to reflect new AI directory structure
  - Create agent configuration and customization guides
  - Add troubleshooting documentation for common issues
  - _Requirements: 1.3, 6.6_

- [x] 26. Integrate hierarchical breakdown and refinement UI into main page

  - Add BreakdownButton components to user story cards for sub-story and task breakdown
  - Integrate HierarchicalStoryView to display parent-child relationships with proper indentation
  - Add RefineButton components to user stories and tasks for AI-powered refinement
  - Implement RefinementComparisonView integration for showing refinement results
  - Add breakdown and refinement progress indicators to the UI
  - Update main page state management to handle hierarchical structures and refinement workflows
  - _Requirements: 7.1, 7.5, 8.1, 8.4, 8.5, 8.6_

- [x] 27. Modify Redmine export to treat hierarchical stories as individual stories

  - Update handleExportToRedmine to export each story independently without parent-child relationships
  - Remove hierarchical structure mapping from Redmine export logic
  - Ensure sub-stories and breakdown stories are exported as standalone user stories
  - Update export UI to reflect individual story export behavior
  - Test export functionality with hierarchical story structures
  - _Requirements: 7.8_

- [x] 28. Implement batch refinement server actions and UI

  - Add handleBatchRefineUserStories and handleBatchRefineTasks server actions
  - Implement batch refinement UI with multi-select capabilities
  - Add batch refinement progress tracking and status updates
  - Create batch refinement preview showing all proposed changes
  - Implement selective application of batch refinement results
  - Write integration tests for batch refinement functionality
  - _Requirements: 8.7_

- [x] 29. Add hierarchical refinement propagation

  - Implement refinement propagation logic for parent-child relationships
  - Add UI controls for choosing refinement propagation scope
  - Create hierarchical refinement preview showing cascading changes
  - Implement selective propagation (choose which children to update)
  - Write tests for hierarchical refinement propagation
  - _Requirements: 8.7_

- [x] 30. Clean up legacy code and dependencies

  - Remove any remaining Genkit references from package.json scripts
  - Clean up unused dependencies and imports
  - Remove any legacy AI flow files if they exist
  - Update environment variable documentation
  - Verify all tests pass with new architecture
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 31. Implement comprehensive batch refinement UI components

  - Create BatchRefinementPanel component with multi-select story/task capabilities
  - Add batch selection controls (select all, select by criteria, clear selection)
  - Implement batch refinement progress tracking with individual item status
  - Create batch refinement preview modal showing all proposed changes
  - Add selective application controls for batch refinement results
  - Integrate batch refinement UI into main page layout
  - Write component tests for batch refinement UI interactions
  - _Requirements: 8.7_

- [x] 32. Add hierarchical refinement UI controls

  - Create hierarchical refinement modal with propagation scope controls
  - Add visual indicators for refinement propagation depth and affected items
  - Implement hierarchical refinement preview showing cascading changes
  - Add selective propagation controls (choose which children to update)
  - Create hierarchical refinement progress tracking with tree visualization
  - Integrate hierarchical refinement controls into story cards and breakdown views
  - Write component tests for hierarchical refinement UI
  - _Requirements: 8.7_
