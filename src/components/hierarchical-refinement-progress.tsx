'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  TreePine, 
  Loader2, 
  Check, 
  AlertCircle, 
  Clock,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface HierarchicalRefinementProgress {
  status: 'idle' | 'processing' | 'completed' | 'error';
  overallProgress: number;
  currentItem?: {
    id: string;
    title: string;
    level: number;
    type: 'story' | 'task';
  };
  completedItems: Array<{
    id: string;
    title: string;
    level: number;
    type: 'story' | 'task';
    status: 'completed' | 'error' | 'skipped';
    confidence?: number;
    error?: string;
  }>;
  totalItems: number;
  estimatedTimeRemaining?: number;
  startTime?: Date;
  message?: string;
  error?: string;
  hierarchyMap: Array<{
    id: string;
    title: string;
    level: number;
    type: 'story' | 'task';
    parentId?: string;
    children: string[];
  }>;
}

interface HierarchicalRefinementProgressProps {
  progress: HierarchicalRefinementProgress;
  onCancel?: () => void;
  className?: string;
}

export function HierarchicalRefinementProgress({
  progress,
  onCancel,
  className
}: HierarchicalRefinementProgressProps) {
  const {
    status,
    overallProgress,
    currentItem,
    completedItems,
    totalItems,
    estimatedTimeRemaining,
    startTime,
    message,
    error,
    hierarchyMap
  } = progress;

  const formatTimeRemaining = (seconds: number) => {
    if (seconds < 60) return `${Math.round(seconds)}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${Math.round(remainingSeconds)}s`;
  };

  const getElapsedTime = () => {
    if (!startTime) return null;
    const elapsed = (Date.now() - startTime.getTime()) / 1000;
    return formatTimeRemaining(elapsed);
  };

  const getStatusIcon = (itemStatus: 'completed' | 'error' | 'skipped' | 'processing') => {
    switch (itemStatus) {
      case 'completed':
        return <Check className="h-4 w-4 text-green-600" />;
      case 'error':
        return <AlertCircle className="h-4 w-4 text-red-600" />;
      case 'skipped':
        return <AlertCircle className="h-4 w-4 text-yellow-600" />;
      case 'processing':
        return <Loader2 className="h-4 w-4 animate-spin text-blue-600" />;
      default:
        return <Clock className="h-4 w-4 text-gray-400" />;
    }
  };

  const getStatusColor = (itemStatus: 'completed' | 'error' | 'skipped' | 'processing') => {
    switch (itemStatus) {
      case 'completed':
        return 'text-green-600 bg-green-50 border-green-200';
      case 'error':
        return 'text-red-600 bg-red-50 border-red-200';
      case 'skipped':
        return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'processing':
        return 'text-blue-600 bg-blue-50 border-blue-200';
      default:
        return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const renderHierarchicalProgress = () => {
    // Create a map of items with their status
    const itemStatusMap = new Map<string, 'completed' | 'error' | 'skipped' | 'processing' | 'pending'>();
    
    // Mark completed items
    completedItems.forEach(item => {
      itemStatusMap.set(item.id, item.status);
    });
    
    // Mark current item as processing
    if (currentItem) {
      itemStatusMap.set(currentItem.id, 'processing');
    }
    
    // Group items by level for hierarchical display
    const itemsByLevel = hierarchyMap.reduce((acc, item) => {
      if (!acc[item.level]) {
        acc[item.level] = [];
      }
      acc[item.level].push(item);
      return acc;
    }, {} as Record<number, typeof hierarchyMap>);

    return (
      <div className="space-y-2">
        {Object.entries(itemsByLevel)
          .sort(([a], [b]) => parseInt(a) - parseInt(b))
          .map(([level, items]) => (
            <div key={level} className="space-y-1">
              <div className="flex items-center gap-2 mb-2">
                <div className={cn(
                  "w-2 h-2 rounded-full",
                  level === '0' ? 'bg-blue-500' : 'bg-gray-400'
                )} />
                <span className="text-xs font-medium text-muted-foreground">
                  Level {level} {level === '0' ? '(Root)' : ''}
                </span>
              </div>
              
              <div className={cn("space-y-1", level !== '0' && `ml-${Math.min(parseInt(level) * 2, 8)}`)}>
                {items.map(item => {
                  const itemStatus = itemStatusMap.get(item.id) || 'pending';
                  const completedItem = completedItems.find(c => c.id === item.id);
                  
                  return (
                    <div 
                      key={item.id} 
                      className={cn(
                        "flex items-center gap-3 p-2 rounded-md border transition-all",
                        getStatusColor(itemStatus)
                      )}
                    >
                      <div className="flex items-center gap-2">
                        {getStatusIcon(itemStatus)}
                        <ChevronRight className="h-3 w-3 text-muted-foreground" />
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium truncate">
                            {item.title}
                          </span>
                          <Badge variant="outline" className="text-xs">
                            {item.type}
                          </Badge>
                        </div>
                        
                        {completedItem?.confidence && (
                          <div className="text-xs text-muted-foreground mt-1">
                            Confidence: {Math.round(completedItem.confidence * 100)}%
                          </div>
                        )}
                        
                        {completedItem?.error && (
                          <div className="text-xs text-red-600 mt-1">
                            Error: {completedItem.error}
                          </div>
                        )}
                      </div>
                      
                      {itemStatus === 'processing' && currentItem?.id === item.id && (
                        <div className="flex items-center gap-1">
                          <Sparkles className="h-3 w-3 text-blue-500" />
                          <span className="text-xs text-blue-600">Processing...</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
      </div>
    );
  };

  const completedCount = completedItems.length;
  const errorCount = completedItems.filter(item => item.status === 'error').length;
  const successCount = completedItems.filter(item => item.status === 'completed').length;

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <TreePine className="h-5 w-5 text-blue-500" />
            Hierarchical Refinement Progress
          </CardTitle>
          <Badge variant={status === 'error' ? 'destructive' : status === 'completed' ? 'default' : 'secondary'}>
            {status}
          </Badge>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Overall Progress */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span>Overall Progress</span>
            <span>{completedCount} of {totalItems} items</span>
          </div>
          <Progress value={overallProgress} className="h-2" />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{Math.round(overallProgress)}% complete</span>
            {estimatedTimeRemaining && status === 'processing' && (
              <span>~{formatTimeRemaining(estimatedTimeRemaining)} remaining</span>
            )}
          </div>
        </div>

        {/* Status Message */}
        {message && (
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
            <p className="text-sm text-blue-700">{message}</p>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          </div>
        )}

        {/* Current Item */}
        {currentItem && status === 'processing' && (
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
              <div className="flex-1">
                <p className="text-sm font-medium text-blue-900">
                  Currently processing: {currentItem.title}
                </p>
                <p className="text-xs text-blue-700">
                  Level {currentItem.level} • {currentItem.type}
                </p>
              </div>
            </div>
          </div>
        )}

        <Separator />

        {/* Statistics */}
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="p-2 bg-green-50 rounded-md">
            <p className="text-lg font-bold text-green-600">{successCount}</p>
            <p className="text-xs text-green-700">Completed</p>
          </div>
          <div className="p-2 bg-red-50 rounded-md">
            <p className="text-lg font-bold text-red-600">{errorCount}</p>
            <p className="text-xs text-red-700">Errors</p>
          </div>
          <div className="p-2 bg-gray-50 rounded-md">
            <p className="text-lg font-bold text-gray-600">{totalItems - completedCount}</p>
            <p className="text-xs text-gray-700">Remaining</p>
          </div>
        </div>

        {/* Time Information */}
        {startTime && (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Elapsed: {getElapsedTime()}</span>
            {estimatedTimeRemaining && status === 'processing' && (
              <span>Estimated remaining: {formatTimeRemaining(estimatedTimeRemaining)}</span>
            )}
          </div>
        )}

        <Separator />

        {/* Hierarchical Progress Tree */}
        <div className="space-y-3">
          <h4 className="font-medium text-sm">Progress Tree</h4>
          <ScrollArea className="h-64 w-full">
            {renderHierarchicalProgress()}
          </ScrollArea>
        </div>

        {/* Cancel Button */}
        {status === 'processing' && onCancel && (
          <div className="flex justify-end">
            <button
              onClick={onCancel}
              className="px-3 py-1 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 rounded transition-colors"
            >
              Cancel Operation
            </button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}