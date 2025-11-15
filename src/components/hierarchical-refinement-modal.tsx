'use client';

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { 
  Loader2, 
  Sparkles, 
  TreePine, 
  Users, 
  ChevronRight,
  Info,
  AlertTriangle
} from 'lucide-react';
import { UserStory, HierarchicalRefinementRequest } from '@/ai/types';
import { cn } from '@/lib/utils';

interface HierarchicalRefinementModalProps {
  isOpen: boolean;
  onClose: () => void;
  rootStory: UserStory;
  onRefine: (request: HierarchicalRefinementRequest) => Promise<void>;
  isProcessing?: boolean;
}

interface PropagationScope {
  depth: number;
  affectedItems: Array<{
    id: string;
    title: string;
    level: number;
    type: 'story' | 'task';
  }>;
}

export function HierarchicalRefinementModal({
  isOpen,
  onClose,
  rootStory,
  onRefine,
  isProcessing = false
}: HierarchicalRefinementModalProps) {
  const [instructions, setInstructions] = useState('');
  const [preserveStructure, setPreserveStructure] = useState(true);
  const [propagationDepth, setPropagationDepth] = useState<number>(-1); // -1 means all levels
  const [selectiveApplication, setSelectiveApplication] = useState(false);
  const [propagationScope, setPropagationScope] = useState<PropagationScope>({ depth: 0, affectedItems: [] });

  // Calculate propagation scope when depth changes
  useEffect(() => {
    const calculateScope = (story: UserStory, currentLevel: number = 0, maxDepth: number): PropagationScope['affectedItems'] => {
      const items: PropagationScope['affectedItems'] = [];
      
      // Add current story
      items.push({
        id: story.id,
        title: story.title,
        level: currentLevel,
        type: 'story'
      });

      // Add tasks if they exist
      if (story.tasks && story.tasks.length > 0) {
        story.tasks.forEach(task => {
          items.push({
            id: task.id,
            title: task.title,
            level: currentLevel,
            type: 'task'
          });
        });
      }

      // Recursively add children if within depth limit
      if (story.children && story.children.length > 0 && (maxDepth === -1 || currentLevel < maxDepth)) {
        story.children.forEach(child => {
          items.push(...calculateScope(child, currentLevel + 1, maxDepth));
        });
      }

      return items;
    };

    const affectedItems = calculateScope(rootStory, 0, propagationDepth);
    const actualDepth = Math.max(...affectedItems.map(item => item.level));
    
    setPropagationScope({
      depth: actualDepth,
      affectedItems
    });
  }, [rootStory, propagationDepth]);

  const handleSubmit = async () => {
    if (!instructions.trim()) return;

    const request: HierarchicalRefinementRequest = {
      rootItem: rootStory,
      instructions: instructions.trim(),
      preserveStructure,
      propagationDepth: propagationDepth === -1 ? undefined : propagationDepth,
      selectiveApplication
    };

    try {
      await onRefine(request);
      onClose();
      setInstructions('');
    } catch (error) {
      console.error('Hierarchical refinement failed:', error);
    }
  };

  const handleCancel = () => {
    onClose();
    setInstructions('');
  };

  const getDepthOptions = () => {
    const maxPossibleDepth = getMaxDepth(rootStory);
    const options = [
      { value: '0', label: 'Root story only', description: 'Only refine the selected story' },
      { value: '1', label: 'One level deep', description: 'Include immediate children' },
      { value: '2', label: 'Two levels deep', description: 'Include children and grandchildren' }
    ];

    // Add more depth options if the story has deeper nesting
    for (let i = 3; i <= maxPossibleDepth; i++) {
      options.push({
        value: i.toString(),
        label: `${i} levels deep`,
        description: `Include all items up to level ${i}`
      });
    }

    options.push({
      value: '-1',
      label: 'All levels',
      description: 'Include all nested items regardless of depth'
    });

    return options;
  };

  const getMaxDepth = (story: UserStory, currentDepth: number = 0): number => {
    if (!story.children || story.children.length === 0) {
      return currentDepth;
    }
    
    return Math.max(...story.children.map(child => getMaxDepth(child, currentDepth + 1)));
  };

  const renderPropagationPreview = () => {
    const groupedItems = propagationScope.affectedItems.reduce((acc, item) => {
      if (!acc[item.level]) {
        acc[item.level] = { stories: [], tasks: [] };
      }
      if (item.type === 'story') {
        acc[item.level].stories.push(item);
      } else {
        acc[item.level].tasks.push(item);
      }
      return acc;
    }, {} as Record<number, { stories: typeof propagationScope.affectedItems, tasks: typeof propagationScope.affectedItems }>);

    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <TreePine className="h-4 w-4 text-blue-500" />
          <span className="font-medium text-sm">Propagation Preview</span>
          <Badge variant="outline" className="text-xs">
            {propagationScope.affectedItems.length} items affected
          </Badge>
        </div>
        
        <ScrollArea className="h-32 w-full border rounded-md p-3">
          <div className="space-y-2">
            {Object.entries(groupedItems)
              .sort(([a], [b]) => parseInt(a) - parseInt(b))
              .map(([level, items]) => (
                <div key={level} className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className={cn("w-2 h-2 rounded-full", level === '0' ? 'bg-blue-500' : 'bg-gray-400')} />
                    <span className="text-xs font-medium text-muted-foreground">
                      Level {level} {level === '0' ? '(Root)' : ''}
                    </span>
                  </div>
                  
                  <div className={cn("space-y-1", level !== '0' && `ml-${Math.min(parseInt(level) * 2, 8)}`)}>
                    {items.stories.map(story => (
                      <div key={story.id} className="flex items-center gap-2 text-xs">
                        <ChevronRight className="h-3 w-3 text-muted-foreground" />
                        <span className="truncate">{story.title}</span>
                        <Badge variant="secondary" className="text-xs">Story</Badge>
                      </div>
                    ))}
                    {items.tasks.map(task => (
                      <div key={task.id} className="flex items-center gap-2 text-xs">
                        <ChevronRight className="h-3 w-3 text-muted-foreground" />
                        <span className="truncate">{task.title}</span>
                        <Badge variant="outline" className="text-xs">Task</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
          </div>
        </ScrollArea>
      </div>
    );
  };

  const storiesCount = propagationScope.affectedItems.filter(item => item.type === 'story').length;
  const tasksCount = propagationScope.affectedItems.filter(item => item.type === 'task').length;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TreePine className="h-5 w-5 text-blue-500" />
            Hierarchical Refinement
          </DialogTitle>
          <DialogDescription>
            Refine this story and propagate improvements to its children. 
            Choose how deep the changes should cascade through the hierarchy.
          </DialogDescription>
        </DialogHeader>
        
        <ScrollArea className="max-h-[60vh] pr-4">
          <div className="space-y-6">
            {/* Root Story Info */}
            <div className="bg-muted/50 p-3 rounded-md">
              <div className="flex items-center gap-2 mb-2">
                <Users className="h-4 w-4 text-blue-500" />
                <span className="font-medium text-sm">Root Story</span>
              </div>
              <p className="text-sm text-muted-foreground">
                <strong>{rootStory.title}</strong>
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Level {rootStory.level} • {rootStory.children?.length || 0} children • {rootStory.tasks?.length || 0} tasks
              </p>
            </div>

            {/* Instructions */}
            <div className="space-y-2">
              <Label htmlFor="instructions">Refinement Instructions</Label>
              <Textarea
                id="instructions"
                placeholder="Describe how you want to improve this story and its children. Be specific about what changes you want to see..."
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="min-h-[100px]"
                disabled={isProcessing}
              />
            </div>

            {/* Propagation Depth Control */}
            <div className="space-y-3">
              <Label>Propagation Depth</Label>
              <Select 
                value={propagationDepth.toString()} 
                onValueChange={(value) => setPropagationDepth(parseInt(value))}
                disabled={isProcessing}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {getDepthOptions().map(option => (
                    <SelectItem key={option.value} value={option.value}>
                      <div className="flex flex-col">
                        <span>{option.label}</span>
                        <span className="text-xs text-muted-foreground">{option.description}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Propagation Preview */}
            {propagationScope.affectedItems.length > 1 && renderPropagationPreview()}

            {/* Options */}
            <div className="space-y-3">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="preserve-structure"
                  checked={preserveStructure}
                  onCheckedChange={(checked) => setPreserveStructure(checked as boolean)}
                  disabled={isProcessing}
                />
                <Label htmlFor="preserve-structure" className="text-sm">
                  Preserve original structure and format
                </Label>
              </div>
              
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="selective-application"
                  checked={selectiveApplication}
                  onCheckedChange={(checked) => setSelectiveApplication(checked as boolean)}
                  disabled={isProcessing}
                />
                <Label htmlFor="selective-application" className="text-sm">
                  Allow selective application of changes
                </Label>
              </div>
            </div>

            {/* Impact Summary */}
            <div className="bg-blue-50 border border-blue-200 p-3 rounded-md">
              <div className="flex items-start gap-2">
                <Info className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                <div className="text-sm">
                  <p className="font-medium text-blue-900">Impact Summary</p>
                  <p className="text-blue-700 mt-1">
                    This will refine <strong>{storiesCount} stories</strong> and <strong>{tasksCount} tasks</strong> 
                    across <strong>{propagationScope.depth + 1} levels</strong> of hierarchy.
                  </p>
                  {selectiveApplication && (
                    <p className="text-blue-600 text-xs mt-1">
                      You'll be able to review and selectively apply changes to each item.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Warning for large operations */}
            {propagationScope.affectedItems.length > 10 && (
              <div className="bg-amber-50 border border-amber-200 p-3 rounded-md">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
                  <div className="text-sm">
                    <p className="font-medium text-amber-900">Large Operation</p>
                    <p className="text-amber-700 mt-1">
                      This operation will process {propagationScope.affectedItems.length} items. 
                      It may take several minutes to complete.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <Separator />

        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleCancel}
            disabled={isProcessing}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!instructions.trim() || isProcessing}
            className="gap-2"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Refining Hierarchy...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Refine Hierarchy
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}