# Technology Stack

## Framework & Runtime
- **Next.js 15.3.3** - React framework with App Router
- **React 18** - UI library
- **TypeScript 5** - Type-safe JavaScript
- **Node.js** - Runtime environment

## AI & Backend
- **OpenAI SDK** - Primary AI integration for multi-agent architecture
- **Multi-Agent System** - Specialized AI agents (UserStory, Task, Test, Manager)
- **OpenAI-Compatible APIs** - Support for Llama and Gemma models via OpenAI-compatible endpoints
- **Firebase** - Backend services and hosting

## UI & Styling
- **Tailwind CSS** - Utility-first CSS framework
- **shadcn/ui** - Component library built on Radix UI
- **Radix UI** - Headless UI primitives
- **Lucide React** - Icon library
- **Custom Fonts**: Inter (body), Space Grotesk (headlines)

## Form & Data Handling
- **React Hook Form** - Form management
- **Zod** - Schema validation
- **date-fns** - Date manipulation

## Development Tools
- **Turbopack** - Fast bundler for development
- **ESLint** - Code linting (build errors ignored)
- **PostCSS** - CSS processing

## Common Commands

```bash
# Development
npm run dev              # Start dev server on port 9002 with Turbopack
npm test                 # Run test suite with Vitest
npm run test:watch       # Run tests in watch mode

# Build & Deploy
npm run build           # Production build
npm run start           # Start production server

# Code Quality
npm run lint            # Run ESLint
npm run typecheck       # TypeScript type checking
```

## AI Agent Architecture

### Supported Models
- **Llama 3.1 70B** - Primary model for complex reasoning tasks
- **Llama 3.1 8B** - Fallback model for faster responses
- **Gemma 2 27B** - Alternative model for specialized tasks
- **Gemma 2 9B** - Lightweight model for simple operations

### Agent Types
- **Manager Agent** - Orchestrates workflows and coordinates other agents
- **User Story Agent** - Specializes in generating and refining user stories
- **Task Agent** - Handles task breakdown and generation from user stories
- **Test Agent** - Creates BDD test cases and validates test coverage

### Configuration
- OpenAI SDK configured for OpenAI-compatible endpoints
- Automatic model fallback on failures or rate limits
- Context sharing between agents for improved coherence
- User-customizable rules for content generation

## Configuration Notes
- TypeScript and ESLint errors are ignored during builds
- Custom port 9002 for development
- Path aliases: `@/*` maps to `./src/*`
- Remote images allowed from placehold.co