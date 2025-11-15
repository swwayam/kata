'use client';

import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  Collapsible, 
  CollapsibleContent, 
  CollapsibleTrigger 
} from '@/components/ui/collapsible';
import { 
  Check, 
  X, 
  ChevronRight, 
  ChevronDown,
  TreePine, 
  Info, 
  ArrowRight,
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { 
  HierarchicalRefinementResult, 
  RefinementResult, 
  ContentChange, 
  UserStory 
} from '@/ai/types';
import { cn } from '@/lib/utils';

interface HierarchicalRefinementPreviewProps {
  result: HierarchicalRefinementResult;
  onAccept: (selectedItems: string[]) => void;
  onReject: () => void;
  isProcessing?: boolean;
}

interface SelectionState {
  [itemId: string]: boolean;
}

export function HierarchicalRefinementPreview({
  result,
  onAccept,
  onReject,
  isProcessing = false
}: HierarchicalRefinementPreviewProps) {
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set(['root']));
  const [selectedItems, setSelectedItems] = useState<SelectionState>(() => {
    // Initially select all items with high confidence
    const initialSelection: SelectionState = {};
    
    // Root item
    initialSelection['root'] = result.rootResult.confidence >= 0.7;
    
    // Child items
    result.childResults.forEach(child => {
      initialSelection[child.result.original.id] = child.result.confidence >= 0.7;
    });
    
    return initialSelection;
  });

  const toggleExpanded = (itemId: string) => {
    setExpandedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  const toggleSelection = (itemId: string) => {
    setSelectedItems(prev => ({
      ...prev,
      [itemId]: !prev[itemId]
    }));
  };

  const selectAll = () => {
    const allItems: SelectionState = { root: true };
    result.childResults.forEach(child => {
      allItems[child.result.original.id] = true;
    });
    setSelectedItems(allItems);
  };

  const selectNone = () => {
    const noItems: SelectionState = { root: false };
    result.childResults.forEach(child => {
      noItems[child.result.original.id] = false;
    });
    setSelectedItems(noItems);
  };

  const selectHighConfidence = () => {
    const highConfidenceItems: SelectionState = {
      root: result.rootResult.confidence >= 0.8
    };
    result.childResults.forEach(child => {
      highConfidenceItems[child.result.original.id] = child.result.confidence >= 0.8;
    });
    setSelectedItems(highConfidenceItems);
  };

  const handleAccept = () => {
    const selectedItemIds = Object.entries(selectedItems)
      .filter(([_, selected]) => selected)
      .map(([itemId]) => itemId);
    onAccept(selectedItemIds);
  };

  const getChangeTypeColor = (changeType: ContentChange['changeType']) => {
    switch (changeType) {
      case 'addition':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'modification':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'removal':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const renderRefinementItem = (
    itemId: string,
    refinementResult: RefinementResult<UserStory>,
    level: number,
    isRoot: boolean = false
  ) => {
    const isExpanded = expandedItems.has(itemId);
    const isSelected = selectedItems[itemId];
    const { original, refined, changes, confidence, reasoning } = refinementResult;
    
    const hasChanges = changes.length > 0;
    const indentClass = level > 0 ? `ml-${Math.min(level * 4, 16)}` : '';

    return (
      <div key={itemId} className={cn("space-y-2", indentClass)}>
        <Collapsible open={isExpanded} onOpenChange={() => toggleExpanded(itemId)}>
          <Card className={cn(
            "transition-all duration-200",
            isSelected ? "border-primary bg-primary/5" : "border-border",
            level > 0 && "border-l-2 border-muted"
          )}>
            <CollapsibleTrigger asChild>
              <CardHeader className="pb-3 cursor-pointer hover:bg-muted/50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleSelection(itemId)}
                      onClick={(e) => e.stopPropagation()}
                    />
                    
                    {hasChanges ? (
                      isExpanded ? (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      )
                    ) : (
                      <div className="w-4 h-4" />
                    )}
                    
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-base flex items-center gap-2">
                        {isRoot && <TreePine className="h-4 w-4 text-blue-500" />}
                        <span className="truncate">{original.title}</span>
                        {level > 0 && (
                          <Badge variant="outline" className="text-xs">
                            L{level}
                          </Badge>
                        )}
                      </CardTitle>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Badge 
                      variant={confidence >= 0.8 ? 'default' : confidence >= 0.6 ? 'secondary' : 'destructive'}
                      className="text-xs"
                    >
                      {Math.round(confidence * 100)}%
                    </Badge>
                    
                    {hasChanges ? (
                      <Badge variant="outline" className="text-xs">
                        {changes.length} changes
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs text-muted-foreground">
                        No changes
                      </Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
            </CollapsibleTrigger>

            {hasChanges && (
              <CollapsibleContent>
                <CardContent className="pt-0">
                  <div className="space-y-4">
                    {/* AI Reasoning */}
                    <div className="flex items-start gap-2 p-3 bg-blue-50 rounded-md">
                      <Info className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                      <div className="text-sm">
                        <p className="font-medium text-blue-900">AI Reasoning</p>
                        <p className="text-blue-700 mt-1">{reasoning}</p>
                      </div>
                    </div>

                    {/* Changes Summary */}
                    <div className="space-y-2">
                      <h5 className="font-medium text-sm">Changes</h5>
                      <div className="flex flex-wrap gap-1">
                        {changes.map((change, index) => (
                          <Badge 
                            key={index}
                            variant="outline" 
                            className={cn("text-xs", getChangeTypeColor(change.changeType))}
                          >
                            {change.field}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    {/* Content Comparison */}
                    <div className="space-y-3">
                      <h5 className="font-medium text-sm">Content Changes</h5>
                      
                      {/* Title comparison */}
                      {original.title !== refined.title && (
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-muted-foreground">Title</p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            <div className="p-2 bg-red-50 border border-red-200 rounded text-sm">
                              <p className="text-xs text-red-600 mb-1">Original</p>
                              <p>{original.title}</p>
                            </div>
                            <div className="p-2 bg-green-50 border border-green-200 rounded text-sm">
                              <p className="text-xs text-green-600 mb-1">Refined</p>
                              <p>{refined.title}</p>
                            </div>
                          </div>
                          <div className="flex justify-center">
                            <ArrowRight className="h-4 w-4 text-muted-foreground" />
                          </div>
                        </div>
                      )}

                      {/* Description comparison */}
                      {original.description !== refined.description && (
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-muted-foreground">Description</p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            <div className="p-2 bg-red-50 border border-red-200 rounded text-sm">
                              <p className="text-xs text-red-600 mb-1">Original</p>
                              <p className="whitespace-pre-wrap">{original.description}</p>
                            </div>
                            <div className="p-2 bg-green-50 border border-green-200 rounded text-sm">
                              <p className="text-xs text-green-600 mb-1">Refined</p>
                              <p className="whitespace-pre-wrap">{refined.description}</p>
                            </div>
                          </div>
                          <div className="flex justify-center">
                            <ArrowRight className="h-4 w-4 text-muted-foreground" />
                          </div>
                        </div>
                      )}

                      {/* Acceptance Criteria comparison */}
                      {JSON.stringify(original.acceptanceCriteria) !== JSON.stringify(refined.acceptanceCriteria) && (
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-muted-foreground">Acceptance Criteria</p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            <div className="p-2 bg-red-50 border border-red-200 rounded text-sm">
                              <p className="text-xs text-red-600 mb-1">Original</p>
                              <div className="space-y-1">
                                {Array.isArray(original.acceptanceCriteria) 
                                  ? original.acceptanceCriteria.map((criteria, i) => (
                                      <p key={i} className="text-xs">• {criteria}</p>
                                    ))
                                  : <p className="text-xs">{original.acceptanceCriteria}</p>
                                }
                              </div>
                            </div>
                            <div className="p-2 bg-green-50 border border-green-200 rounded text-sm">
                              <p className="text-xs text-green-600 mb-1">Refined</p>
                              <div className="space-y-1">
                                {Array.isArray(refined.acceptanceCriteria) 
                                  ? refined.acceptanceCriteria.map((criteria, i) => (
                                      <p key={i} className="text-xs">• {criteria}</p>
                                    ))
                                  : <p className="text-xs">{refined.acceptanceCriteria}</p>
                                }
                              </div>
                            </div>
                          </div>
                          <div className="flex justify-center">
                            <ArrowRight className="h-4 w-4 text-muted-foreground" />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </CollapsibleContent>
            )}

            {!hasChanges && (
              <CardContent className="pt-0">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <AlertCircle className="h-4 w-4" />
                  <span>No changes were made to this item</span>
                </div>
              </CardContent>
            )}
          </Card>
        </Collapsible>
      </div>
    );
  };

  const selectedCount = Object.values(selectedItems).filter(Boolean).length;
  const totalCount = 1 + result.childResults.length;

  return (
    <div className="space-y-6">
      {/* Header with overall summary */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <TreePine className="h-5 w-5 text-blue-500" />
              Hierarchical Refinement Results
            </CardTitle>
            <Badge variant={result.overallConfidence >= 0.8 ? 'default' : result.overallConfidence >= 0.6 ? 'secondary' : 'destructive'}>
              {Math.round(result.overallConfidence * 100)}% overall confidence
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex items-start gap-2">
              <Info className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-muted-foreground">
                <strong>Operation Summary:</strong> {result.reasoning}
              </div>
            </div>
            
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="p-3 bg-muted/50 rounded-md">
                <p className="text-2xl font-bold text-primary">{result.propagationSummary.totalItems}</p>
                <p className="text-xs text-muted-foreground">Total Items</p>
              </div>
              <div className="p-3 bg-muted/50 rounded-md">
                <p className="text-2xl font-bold text-green-600">{result.propagationSummary.itemsRefined}</p>
                <p className="text-xs text-muted-foreground">Items Refined</p>
              </div>
              <div className="p-3 bg-muted/50 rounded-md">
                <p className="text-2xl font-bold text-blue-600">{result.propagationSummary.levelsAffected}</p>
                <p className="text-xs text-muted-foreground">Levels Affected</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Selection Controls */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Selection Controls</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">
                {selectedCount} of {totalCount} items selected
              </span>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={selectAll}>
                Select All
              </Button>
              <Button variant="outline" size="sm" onClick={selectNone}>
                Select None
              </Button>
              <Button variant="outline" size="sm" onClick={selectHighConfidence}>
                High Confidence Only
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Hierarchical Results */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Refinement Results</CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[500px] w-full">
            <div className="space-y-4">
              {/* Root story */}
              {renderRefinementItem('root', result.rootResult, 0, true)}
              
              {/* Child stories */}
              {result.childResults
                .sort((a, b) => a.level - b.level)
                .map(child => 
                  renderRefinementItem(
                    child.result.original.id, 
                    child.result, 
                    child.level
                  )
                )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex justify-end gap-3">
        <Button
          variant="outline"
          onClick={onReject}
          disabled={isProcessing}
          className="gap-2"
        >
          <X className="h-4 w-4" />
          Keep Original
        </Button>
        <Button
          onClick={handleAccept}
          disabled={isProcessing || selectedCount === 0}
          className="gap-2"
        >
          <Check className="h-4 w-4" />
          Apply Selected Changes ({selectedCount})
        </Button>
      </div>
    </div>
  );
}