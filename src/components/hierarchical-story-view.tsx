"use client";

import React, { useState, useCallback } from "react";
import { UserStory, Task, PerStoryTaskConfiguration } from "@/ai/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { 
  Collapsible, 
  CollapsibleContent, 
  CollapsibleTrigger 
} from "@/components/ui/collapsible";
import { 
  ChevronRight, 
  ChevronDown, 
  Share2, 
  Check, 
  TestTube2,
  Loader2,
  AlertCircle,
  ListTodo
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BreakdownButton } from "./breakdown-button";
import { RefineButton } from "./refine-button";
import { HierarchicalRefineButton } from "./hierarchical-refine-button";
import { PerStoryTaskConfig } from "./per-story-task-config";
import { RefinementRequest, HierarchicalRefinementRequest } from "@/ai/types";

interface HierarchicalStoryViewProps {
  stories: UserStory[];
  onStoryChange: (storyId: string, field: keyof UserStory, value: any) => void;
  onTaskChange: (storyId: string, taskId: string, field: keyof Task, value: any) => void;
  onTaskToggle: (storyId: string, taskId: string) => void;
  onGenerateTasks: (story: UserStory) => Promise<void>;
  onBreakdownStory: (
    story: UserStory, 
    type: 'sub-stories' | 'tasks', 
    count: number, 
    customPrompt?: string
  ) => Promise<void>;
  onRefineContent?: (request: RefinementRequest) => Promise<void>;
  onHierarchicalRefineContent?: (request: HierarchicalRefinementRequest) => Promise<void>;
  onExportStory: (story: UserStory) => Promise<void>;
  onUseStoryForBdd: (storyTitle: string) => void;
  expandedItems: Set<string>;
  onToggleExpanded: (storyId: string) => void;
  selectedStory?: string;
  onSelectStory: (storyId: string) => void;
  maxDepth?: number;
  // Task configuration props
  onTaskConfigChange?: (storyId: string, config: PerStoryTaskConfiguration) => void;
  globalTaskDefaults?: {
    maxTasksPerStory: number;
    taskCategories: string[];
    granularity: 'fine' | 'medium' | 'coarse';
    estimationFormat: 'hours' | 'story-points' | 'none';
    includeSubtasks: boolean;
  };
}

export function HierarchicalStoryView({
  stories,
  onStoryChange,
  onTaskChange,
  onTaskToggle,
  onGenerateTasks,
  onBreakdownStory,
  onRefineContent,
  onHierarchicalRefineContent,
  onExportStory,
  onUseStoryForBdd,
  expandedItems,
  onToggleExpanded,
  selectedStory,
  onSelectStory,
  maxDepth = 5,
  onTaskConfigChange,
  globalTaskDefaults
}: HierarchicalStoryViewProps) {
  const [breakdownLoadingStories, setBreakdownLoadingStories] = useState<Set<string>>(new Set());

  const handleBreakdown = useCallback(async (
    story: UserStory, 
    type: 'sub-stories' | 'tasks', 
    count: number, 
    customPrompt?: string
  ) => {
    setBreakdownLoadingStories(prev => new Set(prev).add(story.id));
    try {
      await onBreakdownStory(story, type, count, customPrompt);
    } finally {
      setBreakdownLoadingStories(prev => {
        const newSet = new Set(prev);
        newSet.delete(story.id);
        return newSet;
      });
    }
  }, [onBreakdownStory]);

  const renderStoryItem = (story: UserStory, depth: number = 0) => {
    const isExpanded = expandedItems.has(story.id);
    const isSelected = selectedStory === story.id;
    const hasChildren = story.children && story.children.length > 0;
    const hasTasks = story.tasks && story.tasks.length > 0;
    const isBreakdownLoading = breakdownLoadingStories.has(story.id);
    const canBreakdown = depth < maxDepth;
    
    // Calculate indentation based on depth
    const indentationClass = depth > 0 ? `ml-${Math.min(depth * 4, 16)}` : '';
    const borderLeftClass = depth > 0 ? 'border-l-2 border-muted pl-4' : '';

    return (
      <div key={story.id} className={cn("space-y-2", indentationClass)}>
        <Collapsible open={isExpanded} onOpenChange={() => onToggleExpanded(story.id)}>
          <div 
            className={cn(
              "rounded-lg border transition-all duration-200",
              isSelected ? "border-primary bg-primary/5" : "border-border",
              borderLeftClass
            )}
          >
            <CollapsibleTrigger asChild>
              <div 
                className="flex items-center gap-3 p-4 cursor-pointer hover:bg-muted/50 transition-colors"
                onClick={() => onSelectStory(story.id)}
              >
                {(hasChildren || hasTasks || story.tasksLoading) ? (
                  isExpanded ? (
                    <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  )
                ) : (
                  <div className="w-4 h-4 flex-shrink-0" />
                )}
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Input 
                      value={story.title} 
                      onChange={(e) => {
                        e.stopPropagation();
                        onStoryChange(story.id, 'title', e.target.value);
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="font-medium text-base border-0 shadow-none focus-visible:ring-1 focus-visible:ring-ring bg-transparent p-0 h-auto"
                    />
                    {story.level > 0 && (
                      <span className="text-xs bg-muted text-muted-foreground px-2 py-1 rounded-full flex-shrink-0">
                        L{story.level}
                      </span>
                    )}
                  </div>
                  
                  {story.description && (
                    <p className="text-sm text-muted-foreground truncate">
                      {story.description.substring(0, 100)}
                      {story.description.length > 100 && '...'}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  {story.childrenLoading && (
                    <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                  )}
                  {story.tasksLoading && (
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  )}
                  {story.exported && (
                    <Check className="w-4 h-4 text-green-600" />
                  )}
                </div>
              </div>
            </CollapsibleTrigger>

            <CollapsibleContent>
              <div className="px-4 pb-4 space-y-4">
                {/* Story Details */}
                <div className="space-y-3">
                  <div className="space-y-2">
                    <Label htmlFor={`desc-${story.id}`} className="font-semibold">
                      Description
                    </Label>
                    <Textarea 
                      id={`desc-${story.id}`}
                      value={story.description} 
                      onChange={(e) => onStoryChange(story.id, 'description', e.target.value)}
                      className="text-base min-h-[100px]" 
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor={`ac-${story.id}`} className="font-semibold">
                      Acceptance Criteria
                    </Label>
                    <Textarea 
                      id={`ac-${story.id}`}
                      value={Array.isArray(story.acceptanceCriteria) 
                        ? story.acceptanceCriteria.join('\n') 
                        : story.acceptanceCriteria
                      } 
                      onChange={(e) => onStoryChange(story.id, 'acceptanceCriteria', e.target.value)}
                      className="text-base font-mono min-h-[100px]" 
                    />
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2">
                  {canBreakdown && (
                    <BreakdownButton
                      story={story}
                      onBreakdown={handleBreakdown}
                      isLoading={isBreakdownLoading}
                      disabled={story.tasksLoading || story.childrenLoading}
                    />
                  )}
                  
                  {onRefineContent && onHierarchicalRefineContent && (
                    <HierarchicalRefineButton
                      story={story}
                      onRefine={onRefineContent}
                      onHierarchicalRefine={onHierarchicalRefineContent}
                      disabled={story.tasksLoading || story.childrenLoading || isBreakdownLoading}
                    />
                  )}
                  
                  {onRefineContent && !onHierarchicalRefineContent && (
                    <RefineButton
                      contentId={story.id}
                      contentType="user-story"
                      onRefine={onRefineContent}
                      disabled={story.tasksLoading || story.childrenLoading || isBreakdownLoading}
                    />
                  )}
                  
                  {!hasTasks && !story.tasksLoading && !story.tasksLoaded && (
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => onGenerateTasks(story)}
                      disabled={story.tasksLoading}
                    >
                      <ListTodo className="w-4 h-4 mr-2" />
                      Generate Tasks
                    </Button>
                  )}

                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => onUseStoryForBdd(story.title)}
                  >
                    <TestTube2 className="w-4 h-4 mr-2" />
                    BDD Tests
                  </Button>
                </div>

                {!canBreakdown && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted/50 p-2 rounded">
                    <AlertCircle className="w-4 h-4" />
                    Maximum breakdown depth reached (Level {maxDepth})
                  </div>
                )}

                <Separator />

                {/* Per-Story Task Configuration */}
                {onTaskConfigChange && globalTaskDefaults && (
                  <PerStoryTaskConfig
                    storyId={story.id}
                    storyTitle={story.title}
                    currentConfig={story.taskConfiguration}
                    globalDefaults={globalTaskDefaults}
                    onConfigChange={onTaskConfigChange}
                  />
                )}

                {/* Tasks Section */}
                {story.tasksLoading && (
                  <div className="space-y-3">
                    <h4 className="font-semibold text-secondary-foreground">Loading Tasks...</h4>
                    <div className="space-y-2">
                      {[1, 2, 3].map(i => (
                        <div key={i} className="flex items-center gap-3">
                          <Skeleton className="h-4 w-4 rounded-sm" />
                          <Skeleton className="h-4 flex-1" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {story.tasksLoaded && hasTasks && (
                  <div className="space-y-3">
                    <h4 className="font-semibold text-secondary-foreground">
                      Tasks ({story.tasks.filter(t => t.completed).length}/{story.tasks.length} selected)
                    </h4>
                    <div className="space-y-2">
                      {story.tasks.map((task) => (
                        <div key={task.id} className="p-3 rounded-md bg-background/50 border space-y-2">
                          <div className="flex items-start gap-3">
                            <Checkbox 
                              id={task.id} 
                              className="mt-1" 
                              checked={task.completed} 
                              onCheckedChange={() => onTaskToggle(story.id, task.id)} 
                            />
                            <div className="flex-1 space-y-2">
                              <Input 
                                value={task.title} 
                                onChange={e => onTaskChange(story.id, task.id, 'title', e.target.value)}
                                className={cn(
                                  "font-medium border-0 shadow-none focus-visible:ring-1 focus-visible:ring-ring bg-transparent p-0 h-auto",
                                  task.completed && "text-muted-foreground line-through"
                                )}
                              />
                              <Textarea 
                                value={task.description} 
                                onChange={e => onTaskChange(story.id, task.id, 'description', e.target.value)}
                                className="text-sm text-muted-foreground min-h-[60px] border-0 shadow-none focus-visible:ring-1 focus-visible:ring-ring bg-transparent p-0"
                              />
                            </div>
                            {onRefineContent && (
                              <RefineButton
                                contentId={task.id}
                                contentType="task"
                                onRefine={onRefineContent}
                                size="sm"
                                variant="ghost"
                              />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <Button 
                      onClick={() => onExportStory(story)} 
                      disabled={story.tasks.filter(t => t.completed).length === 0 || story.exported}
                      className="w-full font-bold"
                    >
                      {story.exported ? (
                        <>
                          <Check className="mr-2 h-4 w-4" />
                          Exported
                        </>
                      ) : (
                        <>
                          <Share2 className="mr-2 h-4 w-4" />
                          Export Story & {story.tasks.filter(t => t.completed).length} Selected Task{story.tasks.filter(t => t.completed).length !== 1 ? 's' : ''}
                        </>
                      )}
                    </Button>
                  </div>
                )}

                {story.tasksLoaded && !hasTasks && (
                  <p className="text-muted-foreground text-sm text-center py-4">
                    No tasks were generated for this story.
                  </p>
                )}

                {/* Child Stories Section */}
                {story.childrenLoading && (
                  <div className="space-y-3">
                    <h4 className="font-semibold text-secondary-foreground">Loading Sub-Stories...</h4>
                    <div className="space-y-2">
                      {[1, 2, 3].map(i => (
                        <Skeleton key={i} className="h-16 w-full rounded-lg" />
                      ))}
                    </div>
                  </div>
                )}

                {hasChildren && (
                  <div className="space-y-3">
                    <h4 className="font-semibold text-secondary-foreground">
                      Sub-Stories ({story.children.length})
                    </h4>
                    <div className="space-y-2">
                      {story.children.map(childStory => 
                        renderStoryItem(childStory, depth + 1)
                      )}
                    </div>
                  </div>
                )}
              </div>
            </CollapsibleContent>
          </div>
        </Collapsible>
      </div>
    );
  };

  if (stories.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-center text-muted-foreground">
        <p>Your generated user stories will appear here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {stories.map(story => renderStoryItem(story, 0))}
    </div>
  );
}