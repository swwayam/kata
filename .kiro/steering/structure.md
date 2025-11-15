# Project Structure

## Root Directory
- `.env` - Environment variables
- `components.json` - shadcn/ui configuration
- `next.config.ts` - Next.js configuration
- `tailwind.config.ts` - Tailwind CSS configuration
- `tsconfig.json` - TypeScript configuration

## Source Organization (`src/`)

### Application Layer (`src/app/`)
- `layout.tsx` - Root layout with fonts and toast provider
- `page.tsx` - Main application page with tabbed interface
- `actions.ts` - Server actions for AI operations
- `globals.css` - Global styles and CSS variables

### AI Integration (`src/ai/`)
- `openai-service.ts` - OpenAI SDK integration with model configuration
- `agent.ts` - Base agent interface and abstract implementation
- `manager-agent.ts` - Manager agent for workflow coordination
- `user-story-agent.ts` - Specialized agent for user story generation and refinement
- `task-agent.ts` - Task generation and breakdown agent
- `test-agent.ts` - BDD test case generation agent
- `types.ts` - TypeScript interfaces for agents and workflows
- `error-handling.ts` - Multi-layer error handling and recovery
- `agent-reasoning.ts` - Agent decision-making and explanation logic
- `workflow-optimization.ts` - Performance optimization and monitoring
- `workflow-stream.ts` - Streaming responses for long-running operations
- `index.ts` - Main AI module exports
- `__tests__/` - Comprehensive test suite for all AI components
- `examples/` - Usage examples for each agent type

### UI Components (`src/components/`)
- `ui/` - shadcn/ui components (accordion, button, card, etc.)
- `breakdown-button.tsx` - Component for initiating hierarchical breakdown
- `hierarchical-story-view.tsx` - Tree view for parent-child story relationships
- `breakdown-progress.tsx` - Progress indicators for breakdown operations
- `refine-button.tsx` - Component for AI-powered content refinement
- `refinement-comparison-view.tsx` - Side-by-side comparison of original vs refined content
- `refinement-progress.tsx` - Progress tracking for refinement operations
- `rules-configuration-panel.tsx` - UI for customizing AI generation rules
- `story-focus-manager.tsx` - Component for managing story selection and focus
- `__tests__/` - Component test suite
- All components follow Radix UI patterns and consistent Tailwind CSS styling

### Utilities (`src/lib/`)
- `utils.ts` - Utility functions including `cn()` for class merging

### Hooks (`src/hooks/`)
- `use-toast.ts` - Toast notification hook
- `use-user-rules.ts` - Hook for managing user-defined AI generation rules
- `__tests__/` - Hook test suite

## Naming Conventions
- **Files**: kebab-case for all files (`user-stories.ts`)
- **Components**: PascalCase for React components
- **Functions**: camelCase for functions and variables
- **Types**: PascalCase for TypeScript interfaces/types

## Import Patterns
- Use `@/` path alias for all internal imports
- Group imports: external libraries first, then internal modules
- Destructure imports when importing multiple items

## Component Architecture
- **Multi-Agent Integration**: Server Actions coordinate with Manager Agent for AI operations
- **Hierarchical State Management**: Components handle parent-child relationships and tree structures
- **Progressive Enhancement**: Client components use "use client" directive with server-side fallbacks
- **Form Handling**: React Hook Form + Zod validation for user inputs and rule configuration
- **State Management**: React hooks (useState, useRef) with context sharing for complex workflows
- **Real-time Feedback**: Toast notifications, progress indicators, and streaming updates
- **Error Boundaries**: Graceful error handling with recovery options at component level

## Agent Integration Patterns
- **Server Actions**: Enhanced actions.ts with agent coordination and workflow management
- **Context Sharing**: Agents share context through centralized store for improved coherence
- **Streaming Responses**: Long-running agent operations provide real-time progress updates
- **Error Recovery**: Multi-layer error handling with automatic retries and user-friendly fallbacks
- **Performance Optimization**: Parallel agent execution and intelligent caching where possible

## Styling Approach
- Tailwind utility classes for styling
- CSS variables for theme colors
- Custom font families: `font-body`, `font-headline`
- Responsive design with mobile-first approach
- shadcn/ui components for consistent design system