---
inclusion: always
---

# Product Overview

**Katalyst** is an AI-powered project management tool that generates user stories, tasks, and BDD test cases from project requirements. It features a sophisticated multi-agent AI architecture with specialized agents coordinated by a Manager Agent, user-customizable outcome rules, and advanced workflow capabilities including hierarchical breakdown and AI-powered content refinement.

## Core Features & Workflows

- **Requirements Processing**: Upload text files or input requirements directly via forms
- **Multi-Agent AI System**: Specialized agents (UserStory, Task, Test) coordinated by Manager Agent
- **User Story Generation**: AI-generated user stories with descriptions and acceptance criteria
- **Hierarchical Breakdown**: Recursive breakdown of stories into sub-stories and tasks at multiple levels
- **Task Generation**: Context-aware task breakdown with dependency detection and optimization
- **BDD Test Generation**: Comprehensive Gherkin syntax test cases with configurable coverage levels
- **AI-Powered Refinement**: Improve existing content with specific instructions while preserving structure
- **User-Customizable Rules**: Configure AI behavior for stories, tasks, and tests according to team preferences
- **Batch Operations**: Refine multiple items simultaneously with consistent instructions
- **Redmine Integration**: Export hierarchical structures to Redmine with proper project metadata
- **Multi-Model Support**: Supports Llama and Gemma models via OpenAI-compatible APIs

## AI Agent System Rules

When working with the multi-agent AI system:

### Agent Coordination
- **Manager Agent**: Orchestrates workflows, handles agent failures, and optimizes execution
- **Context Sharing**: Agents share insights and context for improved coherence
- **Fallback Strategies**: Automatic recovery when individual agents fail
- **Performance Monitoring**: Track agent performance and optimize resource usage

### Content Generation Standards
- **User Stories**: Must include title, description, acceptance criteria, priority, and agent metadata
- **Hierarchical Structure**: Support parent-child relationships with proper context inheritance
- **Tasks**: Should be actionable, time-bounded, linked to parent stories, with dependency tracking
- **BDD Tests**: Must follow Gherkin syntax, cover acceptance criteria, and align with user stories and tasks
- **Content Quality**: Generated content should be professional, clear, and ready for development teams
- **Refinement Capability**: All content can be improved with AI-powered refinement using specific instructions

### User Rules Integration
- **Customizable Templates**: Users can define story templates, task granularity, and test coverage levels
- **Rule Validation**: All user-defined rules are validated and applied consistently across agents
- **Rule Inheritance**: Child items inherit and refine rules from parent items
- **Default Fallbacks**: Sensible defaults when no custom rules are specified

## Data Flow Patterns

1. **Input Processing**: Requirements → Manager Agent → Workflow Planning → Agent Coordination
2. **Multi-Agent Generation**: Manager Agent → Specialized Agents → Context Sharing → Coordinated Output
3. **Hierarchical Breakdown**: Parent Content → Context Inheritance → Sub-item Generation → Relationship Mapping
4. **Content Refinement**: Original Content + Instructions → Agent Processing → Comparison View → User Approval
5. **Batch Operations**: Multiple Items + Instructions → Parallel Processing → Consolidated Results
6. **Export Integration**: Hierarchical Content → Structure Mapping → Redmine API → Project Management System

## Advanced Workflow Capabilities

### Recursive Breakdown
- Break down user stories into sub-stories at multiple levels
- Generate tasks from any story level with inherited context
- Maintain parent-child relationships throughout the hierarchy
- Visual representation with proper indentation and expansion controls

### AI-Powered Refinement
- Refine existing content with specific instructions
- Structure-preserving improvements that maintain format consistency
- Comparison views showing original vs refined content with change highlighting
- Batch refinement for consistent improvements across multiple items
- Hierarchical propagation of refinements to child items

### Error Handling & Recovery
- Multi-layer error handling across all agents
- Intelligent retry mechanisms with exponential backoff
- Graceful degradation when AI services are unavailable
- User-friendly error messages with actionable recovery suggestions

## User Experience Principles

- **Progressive Disclosure**: Show content generation in stages (stories first, then tasks, then tests)
- **Immediate Feedback**: Use toast notifications and loading states for all AI operations
- **Error Recovery**: Allow users to retry failed operations and edit generated content
- **Export Readiness**: All generated content should be immediately exportable to Redmine

## Target Users

Development teams and project managers who need to quickly transform high-level requirements into structured, actionable user stories and tasks with comprehensive test coverage.