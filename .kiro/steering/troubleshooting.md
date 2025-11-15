---
inclusion: manual
---

# Troubleshooting Guide

## Common Issues and Solutions

### AI Agent Issues

#### Agent Not Responding

**Symptoms:**
- Loading indicators stuck
- No response from AI agents
- Timeout errors

**Possible Causes:**
- OpenAI API key issues
- Network connectivity problems
- Model endpoint unavailable
- Rate limiting

**Solutions:**
1. **Check API Configuration**
   ```bash
   # Verify environment variables
   echo $OPENAI_API_KEY
   echo $OPENAI_BASE_URL
   ```

2. **Test API Connectivity**
   ```bash
   curl -H "Authorization: Bearer $OPENAI_API_KEY" \
        -H "Content-Type: application/json" \
        $OPENAI_BASE_URL/models
   ```

3. **Check Rate Limits**
   - Review OpenAI dashboard for quota usage
   - Implement request queuing if hitting limits
   - Switch to alternative models temporarily

4. **Enable Fallback Models**
   - Ensure ENABLE_MODEL_FALLBACK=true
   - Configure multiple fallback models
   - Monitor fallback usage in logs

#### Inconsistent Content Quality

**Symptoms:**
- Generated content varies significantly in quality
- Content doesn't follow specified rules
- Formatting inconsistencies

**Solutions:**
1. **Review User Rules Configuration**
   - Ensure rules are specific and clear
   - Test with different rule combinations
   - Use custom templates for consistent formatting

2. **Model Selection Optimization**
   - Use Llama 3.1 70B for complex tasks
   - Switch to Gemma models for simpler operations
   - Test different models for your specific use case

3. **Context Sharing Issues**
   - Verify context sharing is enabled
   - Check context size limits
   - Monitor context retention settings

#### Agent Coordination Problems

**Symptoms:**
- Agents produce conflicting outputs
- Context not shared between agents
- Workflow execution fails

**Solutions:**
1. **Manager Agent Configuration**
   ```typescript
   // Check manager agent settings
   const managerConfig = {
     maxRetries: 3,
     timeoutMs: 30000,
     parallelExecution: false, // Try sequential execution
     errorRecoveryStrategy: 'fallback'
   };
   ```

2. **Context Store Issues**
   - Clear context cache: `localStorage.clear()`
   - Verify context sharing configuration
   - Check for context size limits

3. **Workflow Sequencing**
   - Ensure proper agent execution order
   - Verify dependencies between agents
   - Check for circular dependencies

### Performance Issues

#### Slow Response Times

**Symptoms:**
- Long wait times for AI responses
- UI becomes unresponsive
- Timeout errors

**Solutions:**
1. **Model Optimization**
   - Switch to faster models (Llama 3.1 8B, Gemma 2 9B)
   - Reduce context size for simple operations
   - Enable parallel execution where possible

2. **Caching Configuration**
   ```bash
   # Enable response caching
   ENABLE_RESPONSE_CACHING=true
   CACHE_TTL_HOURS=24
   
   # Optimize cache settings
   MAX_CACHE_SIZE=100MB
   CACHE_CLEANUP_INTERVAL=1h
   ```

3. **Request Optimization**
   - Batch similar requests
   - Implement request queuing
   - Use streaming responses for long operations

#### High API Costs

**Symptoms:**
- Unexpected high OpenAI bills
- Rapid token consumption
- Budget alerts from OpenAI

**Solutions:**
1. **Cost Monitoring**
   - Implement token usage tracking
   - Set up budget alerts
   - Monitor cost per operation

2. **Optimization Strategies**
   - Use smaller models for simple tasks
   - Implement aggressive caching
   - Optimize prompt engineering
   - Reduce context size where possible

3. **Usage Patterns**
   - Analyze which operations consume most tokens
   - Implement cost-aware model selection
   - Consider local model alternatives for development

### UI and Interaction Issues

#### Hierarchical Breakdown Not Working

**Symptoms:**
- Breakdown buttons don't respond
- Parent-child relationships not displayed
- Expansion/collapse not working

**Solutions:**
1. **Component State Issues**
   ```typescript
   // Check component state management
   const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
   const [selectedItem, setSelectedItem] = useState<string | undefined>();
   ```

2. **Data Structure Validation**
   - Verify UserStory interface includes hierarchical fields
   - Check parentId and children relationships
   - Validate level assignments

3. **Event Handling**
   - Ensure click handlers are properly bound
   - Check for event propagation issues
   - Verify loading states are managed correctly

#### Refinement Comparison Not Showing

**Symptoms:**
- Refinement results not displayed
- Comparison view empty
- Changes not highlighted

**Solutions:**
1. **Component Integration**
   ```typescript
   // Verify refinement result structure
   interface RefinementResult {
     original: UserStory | Task;
     refined: UserStory | Task;
     changes: ContentChange[];
     confidence: number;
   }
   ```

2. **Change Detection**
   - Check diff algorithm implementation
   - Verify change highlighting logic
   - Test with different content types

### Integration Issues

#### Redmine Export Failures

**Symptoms:**
- Export operations fail silently
- Hierarchical structure not preserved
- Authentication errors

**Solutions:**
1. **API Configuration**
   ```bash
   # Check Redmine configuration
   REDMINE_URL=https://your-redmine.com
   REDMINE_API_KEY=your_api_key
   REDMINE_PROJECT_ID=your_project_id
   ```

2. **Hierarchy Mapping**
   - Verify parent-child relationship mapping
   - Check Redmine project structure
   - Test with simple flat structure first

3. **Authentication Issues**
   - Verify API key permissions
   - Check user access to target project
   - Test API connectivity manually

### Development and Testing Issues

#### Tests Failing After Agent Updates

**Symptoms:**
- Unit tests fail after agent modifications
- Integration tests timeout
- Mock responses don't match new agent behavior

**Solutions:**
1. **Update Test Mocks**
   ```typescript
   // Update agent response mocks
   const mockAgentResponse = {
     data: expectedData,
     error: undefined,
     agentId: 'test-agent',
     executionTime: 1000,
     reasoning: 'Test reasoning'
   };
   ```

2. **Agent Interface Changes**
   - Update test interfaces to match agent changes
   - Verify mock implementations
   - Check test data structures

3. **Async Testing Issues**
   - Use proper async/await in tests
   - Implement proper test timeouts
   - Mock external API calls

#### Environment Configuration Issues

**Symptoms:**
- Environment variables not loaded
- Configuration conflicts between environments
- Missing required settings

**Solutions:**
1. **Environment File Validation**
   ```bash
   # Check .env file exists and is properly formatted
   cat .env | grep -E '^[A-Z_]+=.*$'
   
   # Verify no spaces around equals signs
   # Ensure no trailing spaces
   ```

2. **Configuration Loading**
   ```typescript
   // Verify environment variables are loaded
   console.log('OpenAI Key:', process.env.OPENAI_API_KEY ? 'Set' : 'Missing');
   console.log('Base URL:', process.env.OPENAI_BASE_URL);
   ```

3. **Development vs Production**
   - Use different .env files for different environments
   - Implement configuration validation
   - Document required environment variables

## Debugging Tools and Techniques

### Agent Execution Logging

```typescript
// Enable detailed agent logging
const debugAgent = (agent: Agent, input: AgentInput) => {
  console.log(`[${agent.id}] Input:`, input);
  console.log(`[${agent.id}] Rules:`, input.rules);
  console.log(`[${agent.id}] Context:`, input.context);
};
```

### Performance Monitoring

```typescript
// Monitor agent performance
const monitorAgentPerformance = (agentId: string, startTime: number) => {
  const executionTime = Date.now() - startTime;
  console.log(`[${agentId}] Execution time: ${executionTime}ms`);
  
  // Log to analytics service
  analytics.track('agent_execution', {
    agentId,
    executionTime,
    timestamp: new Date().toISOString()
  });
};
```

### Context Debugging

```typescript
// Debug context sharing issues
const debugContext = (workflowId: string, context: WorkflowContext) => {
  console.log(`[Context] Workflow ID: ${workflowId}`);
  console.log(`[Context] Stories: ${context.generatedStories?.length || 0}`);
  console.log(`[Context] Tasks: ${context.generatedTasks?.length || 0}`);
  console.log(`[Context] Rules:`, context.userRules);
};
```

## Getting Help

### Log Collection

When reporting issues, include:

1. **Browser Console Logs**
   - Open Developer Tools (F12)
   - Check Console tab for errors
   - Include full error stack traces

2. **Network Requests**
   - Check Network tab for failed requests
   - Include request/response details
   - Note any 4xx/5xx HTTP status codes

3. **Environment Information**
   - Node.js version: `node --version`
   - npm version: `npm --version`
   - Browser version and type
   - Operating system

4. **Configuration Details**
   - Sanitized environment variables (remove API keys)
   - User rules configuration
   - Model selection settings

### Support Channels

1. **GitHub Issues**: For bug reports and feature requests
2. **Documentation**: Check latest documentation for updates
3. **Community Forums**: For general questions and discussions
4. **Direct Support**: For critical production issues

### Best Practices for Issue Reporting

1. **Provide Minimal Reproduction Case**
   - Include specific steps to reproduce
   - Provide sample input data
   - Include expected vs actual behavior

2. **Include Relevant Code**
   - Show configuration settings
   - Include relevant component code
   - Provide error messages verbatim

3. **Environment Details**
   - Specify exact versions
   - Include browser/OS information
   - Note any custom configurations