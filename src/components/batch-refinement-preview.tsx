'use client';

import React, { useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { 
  Check, 
  X, 
  Eye, 
  ArrowRight, 
  Info,
  CheckSquare,
  Square,
  AlertTriangle
} from 'lucide-react';
import { BatchRefinementResult, RefinementResult, ContentChange, UserStory, Task } from '@/ai/types';

interface BatchRefinementPreviewProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  result: BatchRefinementResult;
  onApplySelected: (selectedIds: string[]) => Promise<void>;
  onApplyAll: () => Promise<void>;
  onRejectAll: () => Promise<void>;
  isApplying?: boolean;
}

export function BatchRefinementPreview({
  isOpen,
  onOpenChange,
  result,
  onApplySelected,
  onApplyAll,
  onRejectAll,
  isApplying = false
}: BatchRefinementPreviewProps) {
  const [selectedResults, setSelectedResults] = useState<Set<string>>(
    new Set(result.results.map(r => r.contentId))
  );
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());

  const handleSelectAll = useCallback(() => {
    setSelectedResults(new Set(result.results.map(r => r.contentId)));
  }, [result.results]);

  const handleSelectNone = useCallback(() => {
    setSelectedResults(new Set());
  }, []);

  const handleItemToggle = useCallback((itemId: string) => {
    setSelectedResults(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  }, []);

  const handleExpandToggle = useCallback((itemId: string) => {
    setExpandedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  }, []);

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

  const getChangeTypeIcon = (changeType: ContentChange['changeType']) => {
    switch (changeType) {
      case 'addition':
        return '+';
      case 'modification':
        return '~';
      case 'removal':
        return '-';
      default:
        return '?';
    }
  };

  const renderFieldComparison = (field: string, originalValue: any, refinedValue: any, isCompact = true) => {
    const hasChanged = originalValue !== refinedValue;
    
    if (!hasChanged && isCompact) return null;
    
    return (
      <div className="space-y-2">
        <h5 className="font-medium text-xs capitalize text-muted-foreground">
          {field.replace(/([A-Z])/g, ' $1').toLowerCase()}
        </h5>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">Original</div>
            <div className={`p-2 rounded text-xs border ${hasChanged ? 'bg-red-50 border-red-200' : 'bg-gray-50'}`}>
              {Array.isArray(originalValue) ? (
                <ul className="list-disc list-inside space-y-0.5">
                  {originalValue.slice(0, 2).map((item, index) => (
                    <li key={index} className="truncate">{item}</li>
                  ))}
                  {originalValue.length > 2 && (
                    <li className="text-muted-foreground">+{originalValue.length - 2} more...</li>
                  )}
                </ul>
              ) : (
                <div className="truncate">{originalValue || <span className="text-muted-foreground italic">Empty</span>}</div>
              )}
            </div>
          </div>
          
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">Refined</div>
            <div className={`p-2 rounded text-xs border ${hasChanged ? 'bg-green-50 border-green-200' : 'bg-gray-50'}`}>
              {Array.isArray(refinedValue) ? (
                <ul className="list-disc list-inside space-y-0.5">
                  {refinedValue.slice(0, 2).map((item, index) => (
                    <li key={index} className="truncate">{item}</li>
                  ))}
                  {refinedValue.length > 2 && (
                    <li className="text-muted-foreground">+{refinedValue.length - 2} more...</li>
                  )}
                </ul>
              ) : (
                <div className="truncate">{refinedValue || <span className="text-muted-foreground italic">Empty</span>}</div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const selectedCount = selectedResults.size;
  const totalCount = result.results.length;
  const highConfidenceCount = result.results.filter(r => r.result.confidence >= 0.8).length;
  const lowConfidenceCount = result.results.filter(r => r.result.confidence < 0.6).length;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5" />
            Batch Refinement Preview
          </DialogTitle>
          <DialogDescription>
            Review the proposed changes and select which refinements to apply.
            You can apply all changes or choose specific items.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col gap-4">
          {/* Summary Card */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Refinement Summary</CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">
                    {selectedCount} of {totalCount} selected
                  </Badge>
                  <Badge variant={result.overallConfidence >= 0.8 ? 'default' : result.overallConfidence >= 0.6 ? 'secondary' : 'destructive'}>
                    {Math.round(result.overallConfidence * 100)}% overall confidence
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start gap-2">
                <Info className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                <div className="text-sm text-muted-foreground">
                  <strong>AI Reasoning:</strong> {result.reasoning}
                </div>
              </div>
              
              <div className="flex items-center gap-4 text-sm">
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  <span>{highConfidenceCount} high confidence</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                  <span>{totalCount - highConfidenceCount - lowConfidenceCount} medium confidence</span>
                </div>
                {lowConfidenceCount > 0 && (
                  <div className="flex items-center gap-1">
                    <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                    <span>{lowConfidenceCount} low confidence</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Selection Controls */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSelectAll}
                    disabled={isApplying}
                  >
                    <CheckSquare className="h-3 w-3 mr-1" />
                    Select All
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSelectNone}
                    disabled={isApplying}
                  >
                    <Square className="h-3 w-3 mr-1" />
                    Select None
                  </Button>
                </div>
                
                <div className="text-sm text-muted-foreground">
                  {selectedCount} items selected for application
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Results List */}
          <Card className="flex-1 overflow-hidden">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Refinement Results</CardTitle>
            </CardHeader>
            <CardContent className="p-0 flex-1 overflow-hidden">
              <ScrollArea className="h-96">
                <div className="p-4 space-y-4">
                  {result.results.map((resultItem, index) => {
                    const isSelected = selectedResults.has(resultItem.contentId);
                    const isExpanded = expandedItems.has(resultItem.contentId);
                    const { result: refinementResult } = resultItem;
                    const hasChanges = refinementResult.changes.length > 0;
                    
                    return (
                      <Card key={resultItem.contentId} className={`transition-colors ${isSelected ? 'ring-2 ring-blue-200' : ''}`}>
                        <CardHeader className="pb-3">
                          <div className="flex items-start gap-3">
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={() => handleItemToggle(resultItem.contentId)}
                              disabled={isApplying}
                              className="mt-1"
                            />
                            
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-2">
                                <Badge variant={resultItem.contentType === 'user-story' ? 'default' : 'secondary'}>
                                  {resultItem.contentType === 'user-story' ? 'Story' : 'Task'}
                                </Badge>
                                <Badge variant={refinementResult.confidence >= 0.8 ? 'default' : refinementResult.confidence >= 0.6 ? 'secondary' : 'destructive'}>
                                  {Math.round(refinementResult.confidence * 100)}% confidence
                                </Badge>
                                {!hasChanges && (
                                  <Badge variant="outline" className="text-xs">
                                    No changes
                                  </Badge>
                                )}
                                {refinementResult.confidence < 0.6 && (
                                  <AlertTriangle className="h-4 w-4 text-yellow-500" />
                                )}
                              </div>
                              
                              <h4 className="font-medium text-sm mb-1">
                                {refinementResult.original.title}
                              </h4>
                              
                              {hasChanges && (
                                <div className="flex flex-wrap gap-1 mb-2">
                                  {refinementResult.changes.slice(0, 3).map((change, changeIndex) => (
                                    <Badge 
                                      key={changeIndex}
                                      variant="outline" 
                                      className={`text-xs ${getChangeTypeColor(change.changeType)}`}
                                    >
                                      {getChangeTypeIcon(change.changeType)} {change.field}
                                    </Badge>
                                  ))}
                                  {refinementResult.changes.length > 3 && (
                                    <Badge variant="outline" className="text-xs">
                                      +{refinementResult.changes.length - 3} more
                                    </Badge>
                                  )}
                                </div>
                              )}
                              
                              <div className="flex items-center gap-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleExpandToggle(resultItem.contentId)}
                                  className="h-6 px-2 text-xs"
                                >
                                  {isExpanded ? 'Hide Details' : 'Show Details'}
                                  <ArrowRight className={`h-3 w-3 ml-1 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                                </Button>
                              </div>
                            </div>
                          </div>
                        </CardHeader>
                        
                        {isExpanded && (
                          <CardContent className="pt-0">
                            <div className="space-y-3">
                              {refinementResult.reasoning && (
                                <div className="text-xs text-muted-foreground bg-gray-50 p-2 rounded">
                                  <strong>Reasoning:</strong> {refinementResult.reasoning}
                                </div>
                              )}
                              
                              {hasChanges ? (
                                <div className="space-y-3">
                                  {renderFieldComparison('title', refinementResult.original.title, refinementResult.refined.title, false)}
                                  <Separator />
                                  {renderFieldComparison('description', refinementResult.original.description, refinementResult.refined.description, false)}
                                  
                                  {'acceptanceCriteria' in refinementResult.original && 'acceptanceCriteria' in refinementResult.refined && (
                                    <>
                                      <Separator />
                                      {renderFieldComparison('acceptanceCriteria', refinementResult.original.acceptanceCriteria, refinementResult.refined.acceptanceCriteria, false)}
                                    </>
                                  )}
                                </div>
                              ) : (
                                <div className="text-sm text-muted-foreground text-center py-4">
                                  No changes were made to this item.
                                </div>
                              )}
                            </div>
                          </CardContent>
                        )}
                      </Card>
                    );
                  })}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={onRejectAll}
            disabled={isApplying}
          >
            <X className="h-4 w-4 mr-1" />
            Reject All
          </Button>
          
          <Button
            variant="outline"
            onClick={() => onApplySelected(Array.from(selectedResults))}
            disabled={selectedCount === 0 || isApplying}
          >
            <Check className="h-4 w-4 mr-1" />
            Apply Selected ({selectedCount})
          </Button>
          
          <Button
            onClick={onApplyAll}
            disabled={isApplying}
          >
            <Check className="h-4 w-4 mr-1" />
            Apply All Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}