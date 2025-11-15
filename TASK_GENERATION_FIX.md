# Task Generation Fix

## Problem
When users edit the title, description, or acceptance criteria of a user story, the task generation fails because the system incorrectly believes tasks have already been loaded for that story. This happens because the `tasksLoaded` flag is not reset when story content changes.

## Root Cause
The issue occurs in two places:

1. **Manual Story Editing**: The `handleStoryChange` function only updates the specific field being changed but doesn't reset task-related flags when content fields are modified.

2. **AI-Powered Refinement**: When stories are refined using AI, the refinement operations update story content but don't reset the `tasksLoaded` and `tasksLoading` flags.

## Solution
The fix involves resetting the `tasksLoaded` and `tasksLoading` flags to `false` whenever story content fields (title, description, or acceptanceCriteria) are modified. This ensures that:

1. The "Generate Tasks" button becomes visible again
2. The `handleGenerateTasksForStory` function doesn't exit early
3. Users can generate new tasks that reflect the updated story content

## Changes Made

### 1. Fixed `handleStoryChange` function
```typescript
const handleStoryChange = (
  storyId: string,
  field: keyof UserStory,
  value: any
) => {
  setUserStories((prev) => {
    // If content fields are changed, reset task-related flags since existing tasks may be outdated
    const shouldResetTasks = ['title', 'description', 'acceptanceCriteria'].includes(field);
    
    const updates: Partial<UserStory> = { [field]: value };
    
    if (shouldResetTasks) {
      updates.tasksLoaded = false;
      updates.tasksLoading = false;
      // Optionally clear existing tasks when content changes
      // updates.tasks = [];
    }
    
    return updateStoryInHierarchy(prev, storyId, updates);
  });
};
```

### 2. Fixed story refinement operations
Added task flag resets to both single and batch refinement operations:

```typescript
// Single refinement
setUserStories((prev) =>
  updateStoryInHierarchy(prev, contentId, {
    title: refinedStory.title,
    description: refinedStory.description,
    acceptanceCriteria: refinedStory.acceptanceCriteria,
    priority: refinedStory.priority,
    // Reset task flags since story content has changed
    tasksLoaded: false,
    tasksLoading: false,
  })
);

// Batch refinement
setUserStories((prev) =>
  updateStoryInHierarchy(prev, contentId, {
    title: refinedStory.title,
    description: refinedStory.description,
    acceptanceCriteria: refinedStory.acceptanceCriteria,
    priority: refinedStory.priority,
    // Reset task flags since story content has changed
    tasksLoaded: false,
    tasksLoading: false,
  })
);
```

## Behavior
- **Content field changes** (title, description, acceptanceCriteria): Reset task flags
- **Non-content field changes** (exported, priority, etc.): Preserve task flags
- **Task refinement**: Does not affect story-level task flags
- **Existing tasks**: Preserved by default (can be optionally cleared)

## Testing
The fix has been verified to:
1. Reset task flags when story content is modified
2. Preserve task flags when non-content fields are changed
3. Work correctly with the hierarchical story structure
4. Handle both manual editing and AI-powered refinement

## Impact
- ✅ Users can now generate tasks after editing story content
- ✅ Task generation works consistently across all story modification methods
- ✅ Existing functionality is preserved
- ✅ No breaking changes to the API or component interfaces