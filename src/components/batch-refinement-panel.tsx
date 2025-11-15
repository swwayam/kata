'use client';

import React, { useState, useCallback, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { 
  Sparkles, 
  Loader2, 
  CheckSquare, 
  Square, 
  Filter,
  Eye,
  Check,
  X,
  AlertCircle,
  Users,
  ListTodo
} from 'lucide-react';
import { UserStory, Task, BatchRefinementRequest, BatchRefinementResult, RefinementProgress } from '@/ai/types';

interface BatchRefinementPanelProps {
  userStories: UserStory[];
  onBatchRefine: (request: BatchRefinementRequest) => Promise<BatchRefinementResult>;
  disabled?: boolean;
  progress?: Map<string, RefinementProgress>;
}

interface SelectableItem {
  id: string;
  type: 'user-story' | 'task';
  content: UserStory | Task;
  parentStoryTitle?: string;
  level: number;
}

type SelectionCriteria = 'all' | 'stories-only' | 'tasks-only' | 'by-priority' | 'by-level' | 'none';

export function BatchRefinementPanel({
  userStories,
  onBatchRefine,
  disabled = false,
  progress
}: BatchRefinementPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [instructions, setInstructions] = useState('');
  const [preserveStructure, setPreserveStructure] = useState(true);
  const [propagateToChildren, setPropagateToChildren] = useState(false);
  const [selectiveApplication, setSelectiveApplication] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [batchResult, setBatchResult] = useState<BatchRefinementResult | null>(null);

  // Flatten all items (stories and tasks) into a selectable list
  const selectableItems = useMemo(() => {
    const items: SelectableItem[] = [];
    
    const processStory = (story: UserStory, level: number = 0) => {
      items.push({
        id: story.id,
        type: 'user-story',
        content: story,
        level
      });
      
      // Add tasks for this story
      story.tasks.forEach(task => {
        items.push({
          id: task.id,
          type: 'task',
          content: task,
          parentStoryTitle: story.title,
          level: level + 1
        });
      });
      
      // Process child stories recursively
      story.children.forEach(childStory => {
        processStory(childStory, level + 1);
      });
    };
    
    userStories.forEach(story => processStory(story));
    return items;
  }, [userStories]);

  // Filter items based on selection criteria
  const getItemsByType = useCallback((type: 'user-story' | 'task') => {
    return selectableItems.filter(item => item.type === type);
  }, [selectableItems]);

  const getItemsByLevel = useCallback((level: number) => {
    return selectableItems.filter(item => item.level === level);
  }, [selectableItems]);

  const getItemsByPriority = useCallback((priority: string) => {
    return selectableItems.filter(item => {
      if (item.type === 'user-story') {
        const story = item.content as UserStory;
        return story.priority === priority;
      }
      return false;
    });
  }, [selectableItems]);

  // Selection handlers
  const handleSelectAll = useCallback(() => {
    setSelectedItems(new Set(selectableItems.map(item => item.id)));
  }, [selectableItems]);

  const handleSelectNone = useCallback(() => {
    setSelectedItems(new Set());
  }, []);

  const handleSelectByCriteria = useCallback((criteria: SelectionCriteria) => {
    let itemsToSelect: SelectableItem[] = [];
    
    switch (criteria) {
      case 'all':
        itemsToSelect = selectableItems;
        break;
      case 'stories-only':
        itemsToSelect = getItemsByType('user-story');
        break;
      case 'tasks-only':
        itemsToSelect = getItemsByType('task');
        break;
      case 'by-level':
        // Select root level items (level 0)
        itemsToSelect = getItemsByLevel(0);
        break;
      case 'by-priority':
        // Select high priority items
        itemsToSelect = getItemsByPriority('High');
        break;
      case 'none':
        itemsToSelect = [];
        break;
    }
    
    setSelectedItems(new Set(itemsToSelect.map(item => item.id)));
  }, [selectableItems, getItemsByType, getItemsByLevel, getItemsByPriority]);

  const handleItemToggle = useCallback((itemId: string) => {
    setSelectedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  }, []);

  // Get selected items for refinement
  const getSelectedItemsForRefinement = useCallback(() => {
    return selectableItems
      .filter(item => selectedItems.has(item.id))
      .map(item => ({
        contentId: item.id,
        contentType: item.type,
        content: item.content
      }));
  }, [selectableItems, selectedItems]);

  // Handle batch refinement submission
  const handleSubmit = useCallback(async () => {
    if (!instructions.trim() || selectedItems.size === 0) return;

    setIsSubmitting(true);
    try {
      const request: BatchRefinementRequest = {
        items: getSelectedItemsForRefinement(),
        instructions: instructions.trim(),
        preserveStructure,
        propagateToChildren,
        selectiveApplication
      };

      const result = await onBatchRefine(request);
      setBatchResult(result);
      setShowPreview(true);
    } catch (error) {
      console.error('Batch refinement failed:', error);
    } finally {
      setIsSubmitting(false);
    }
  }, [instructions, selectedItems, preserveStructure, propagateToChildren, selectiveApplication, getSelectedItemsForRefinement, onBatchRefine]);

  // Calculate progress
  const overallProgress = useMemo(() => {
    if (!progress || progress.size === 0) return 0;
    
    const progressValues = Array.from(progress.values());
    const totalProgress = progressValues.reduce((sum, p) => sum + p.progress, 0);
    return Math.round(totalProgress / progressValues.length);
  }, [progress]);

  const isProcessing = isSubmitting || (progress && Array.from(progress.values()).some(p => p.status === 'processing'));

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled || selectableItems.length === 0}
          className="gap-2"
        >
          <Sparkles className="h-4 w-4" />
          Batch Refine
          {selectableItems.length > 0 && (
            <Badge variant="secondary" className="ml-1">
              {selectableItems.length}
            </Badge>
          )}
        </Button>
      </DialogTrigger>
      
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" />
            Batch Refinement
          </DialogTitle>
          <DialogDescription>
            Select multiple user stories and tasks to refine them with consistent instructions.
            Use this to apply similar improvements across related content.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col gap-4">
          {/* Selection Controls */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <CheckSquare className="h-4 w-4" />
                Selection Controls
                <Badge variant="outline">
                  {selectedItems.size} selected
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSelectAll}
                  disabled={isProcessing}
                >
                  Select All
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSelectNone}
                  disabled={isProcessing}
                >
                  Clear All
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectByCriteria('stories-only')}
                  disabled={isProcessing}
                  className="gap-1"
                >
                  <Users className="h-3 w-3" />
                  Stories Only
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectByCriteria('tasks-only')}
                  disabled={isProcessing}
                  className="gap-1"
                >
                  <ListTodo className="h-3 w-3" />
                  Tasks Only
                </Button>
              </div>
              
              <div className="flex items-center gap-2">
                <Label htmlFor="criteria-select" className="text-sm">Quick select:</Label>
                <Select onValueChange={(value) => handleSelectByCriteria(value as SelectionCriteria)}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="Select by criteria" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="by-level">Root Level Items</SelectItem>
                    <SelectItem value="by-priority">High Priority Items</SelectItem>
                    <SelectItem value="none">Clear Selection</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Item Selection List */}
          <Card className="flex-1 overflow-hidden">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Available Items</CardTitle>
            </CardHeader>
            <CardContent className="p-0 flex-1 overflow-hidden">
              <ScrollArea className="h-64">
                <div className="p-4 space-y-2">
                  {selectableItems.map((item) => {
                    const isSelected = selectedItems.has(item.id);
                    const itemProgress = progress?.get(item.id);
                    
                    return (
                      <div
                        key={item.id}
                        className={`flex items-start gap-3 p-3 rounded-lg border transition-colors ${
                          isSelected ? 'bg-blue-50 border-blue-200' : 'hover:bg-gray-50'
                        }`}
                        style={{ marginLeft: `${item.level * 16}px` }}
                      >
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={() => handleItemToggle(item.id)}
                          disabled={isProcessing}
                          className="mt-1"
                        />
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant={item.type === 'user-story' ? 'default' : 'secondary'} className="text-xs">
                              {item.type === 'user-story' ? 'Story' : 'Task'}
                            </Badge>
                            {item.level > 0 && (
                              <Badge variant="outline" className="text-xs">
                                Level {item.level}
                              </Badge>
                            )}
                            {item.parentStoryTitle && (
                              <span className="text-xs text-muted-foreground">
                                in "{item.parentStoryTitle}"
                              </span>
                            )}
                          </div>
                          
                          <h4 className="font-medium text-sm truncate">
                            {item.content.title}
                          </h4>
                          
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                            {item.content.description}
                          </p>
                          
                          {itemProgress && itemProgress.status === 'processing' && (
                            <div className="mt-2">
                              <Progress value={itemProgress.progress} className="h-1" />
                              <span className="text-xs text-muted-foreground">
                                {itemProgress.message}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Refinement Instructions */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Refinement Instructions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="batch-instructions">Instructions</Label>
                <Textarea
                  id="batch-instructions"
                  placeholder="Example: 'Add security considerations', 'Make descriptions more detailed', 'Include performance requirements'..."
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  className="min-h-[80px]"
                  disabled={isProcessing}
                />
              </div>
              
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="batch-preserve-structure"
                    checked={preserveStructure}
                    onCheckedChange={(checked) => setPreserveStructure(checked as boolean)}
                    disabled={isProcessing}
                  />
                  <Label htmlFor="batch-preserve-structure" className="text-sm">
                    Preserve original structure and format
                  </Label>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="batch-propagate-children"
                    checked={propagateToChildren}
                    onCheckedChange={(checked) => setPropagateToChildren(checked as boolean)}
                    disabled={isProcessing}
                  />
                  <Label htmlFor="batch-propagate-children" className="text-sm">
                    Apply similar changes to child items
                  </Label>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="batch-selective-application"
                    checked={selectiveApplication}
                    onCheckedChange={(checked) => setSelectiveApplication(checked as boolean)}
                    disabled={isProcessing}
                  />
                  <Label htmlFor="batch-selective-application" className="text-sm">
                    Allow selective application of results
                  </Label>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Progress Indicator */}
          {isProcessing && (
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Processing batch refinement...</span>
                    <span className="text-sm text-muted-foreground">{overallProgress}%</span>
                  </div>
                  <Progress value={overallProgress} className="h-2" />
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Refining {selectedItems.size} items
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => setIsOpen(false)}
            disabled={isProcessing}
          >
            Cancel
          </Button>
          
          {batchResult && (
            <Button
              variant="outline"
              onClick={() => setShowPreview(true)}
              className="gap-2"
            >
              <Eye className="h-4 w-4" />
              Preview Results
            </Button>
          )}
          
          <Button
            onClick={handleSubmit}
            disabled={!instructions.trim() || selectedItems.size === 0 || isProcessing}
            className="gap-2"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Refine {selectedItems.size} Items
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}