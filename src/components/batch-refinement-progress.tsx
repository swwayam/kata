'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Loader2, 
  Check, 
  X, 
  AlertCircle, 
  Clock,
  Users,
  ListTodo
} from 'lucide-react';
import { RefinementProgress } from '@/ai/types';

interface BatchRefinementProgressProps {
  progress: Map<string, RefinementProgress>;
  itemTitles: Map<string, string>; // Map of item ID to title
  itemTypes: Map<string, 'user-story' | 'task'>; // Map of item ID to type
}

export function BatchRefinementProgress({
  progress,
  itemTitles,
  itemTypes
}: BatchRefinementProgressProps) {
  const progressEntries = Array.from(progress.entries());
  
  if (progressEntries.length === 0) {
    return null;
  }

  // Calculate overall statistics
  const totalItems = progressEntries.length;
  const completedItems = progressEntries.filter(([, p]) => p.status === 'completed').length;
  const processingItems = progressEntries.filter(([, p]) => p.status === 'processing').length;
  const errorItems = progressEntries.filter(([, p]) => p.status === 'error').length;
  const fallbackItems = progressEntries.filter(([, p]) => p.status === 'fallback_to_manual').length;
  
  const overallProgress = progressEntries.reduce((sum, [, p]) => sum + p.progress, 0) / totalItems;
  
  const getStatusIcon = (status: RefinementProgress['status']) => {
    switch (status) {
      case 'processing':
        return <Loader2 className="h-4 w-4 animate-spin text-blue-500" />;
      case 'completed':
        return <Check className="h-4 w-4 text-green-500" />;
      case 'error':
        return <X className="h-4 w-4 text-red-500" />;
      case 'fallback_to_manual':
        return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-400" />;
    }
  };

  const getStatusColor = (status: RefinementProgress['status']) => {
    switch (status) {
      case 'processing':
        return 'bg-blue-50 border-blue-200';
      case 'completed':
        return 'bg-green-50 border-green-200';
      case 'error':
        return 'bg-red-50 border-red-200';
      case 'fallback_to_manual':
        return 'bg-yellow-50 border-yellow-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const getStatusBadgeVariant = (status: RefinementProgress['status']) => {
    switch (status) {
      case 'processing':
        return 'default';
      case 'completed':
        return 'default';
      case 'error':
        return 'destructive';
      case 'fallback_to_manual':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Batch Refinement Progress
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="outline">
              {completedItems}/{totalItems} completed
            </Badge>
            <Badge variant="outline">
              {Math.round(overallProgress)}%
            </Badge>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Overall Progress */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Overall Progress</span>
            <span className="text-muted-foreground">{Math.round(overallProgress)}%</span>
          </div>
          <Progress value={overallProgress} className="h-2" />
        </div>

        {/* Status Summary */}
        <div className="flex flex-wrap gap-2">
          {processingItems > 0 && (
            <Badge variant="outline" className="gap-1">
              <Loader2 className="h-3 w-3 animate-spin" />
              {processingItems} processing
            </Badge>
          )}
          {completedItems > 0 && (
            <Badge variant="outline" className="gap-1">
              <Check className="h-3 w-3 text-green-500" />
              {completedItems} completed
            </Badge>
          )}
          {errorItems > 0 && (
            <Badge variant="destructive" className="gap-1">
              <X className="h-3 w-3" />
              {errorItems} failed
            </Badge>
          )}
          {fallbackItems > 0 && (
            <Badge variant="secondary" className="gap-1">
              <AlertCircle className="h-3 w-3" />
              {fallbackItems} manual fallback
            </Badge>
          )}
        </div>

        {/* Individual Item Progress */}
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Individual Items</h4>
          <ScrollArea className="h-48">
            <div className="space-y-2 pr-4">
              {progressEntries.map(([itemId, itemProgress]) => {
                const title = itemTitles.get(itemId) || 'Unknown Item';
                const type = itemTypes.get(itemId) || 'user-story';
                
                return (
                  <div
                    key={itemId}
                    className={`p-3 rounded-lg border transition-colors ${getStatusColor(itemProgress.status)}`}
                  >
                    <div className="flex items-start gap-3">
                      {getStatusIcon(itemProgress.status)}
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant={type === 'user-story' ? 'default' : 'secondary'} className="text-xs">
                            {type === 'user-story' ? (
                              <>
                                <Users className="h-3 w-3 mr-1" />
                                Story
                              </>
                            ) : (
                              <>
                                <ListTodo className="h-3 w-3 mr-1" />
                                Task
                              </>
                            )}
                          </Badge>
                          <Badge variant={getStatusBadgeVariant(itemProgress.status)} className="text-xs">
                            {itemProgress.status.replace('_', ' ')}
                          </Badge>
                        </div>
                        
                        <h5 className="font-medium text-sm truncate mb-1">
                          {title}
                        </h5>
                        
                        {itemProgress.status === 'processing' && (
                          <div className="space-y-1">
                            <Progress value={itemProgress.progress} className="h-1" />
                            {itemProgress.message && (
                              <p className="text-xs text-muted-foreground">
                                {itemProgress.message}
                              </p>
                            )}
                            {itemProgress.currentItem && (
                              <p className="text-xs text-muted-foreground">
                                Processing: {itemProgress.currentItem}
                              </p>
                            )}
                          </div>
                        )}
                        
                        {itemProgress.status === 'error' && itemProgress.error && (
                          <p className="text-xs text-red-600 mt-1">
                            Error: {itemProgress.error}
                          </p>
                        )}
                        
                        {itemProgress.status === 'fallback_to_manual' && (
                          <p className="text-xs text-yellow-600 mt-1">
                            Automatic refinement failed. Manual editing required.
                          </p>
                        )}
                        
                        {itemProgress.attemptsUsed && itemProgress.attemptsUsed > 1 && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Attempts used: {itemProgress.attemptsUsed}
                          </p>
                        )}
                      </div>
                      
                      <div className="text-xs text-muted-foreground">
                        {Math.round(itemProgress.progress)}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        </div>
      </CardContent>
    </Card>
  );
}