'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Check, X, ArrowRight, Info } from 'lucide-react';
import { RefinementResult, ContentChange, UserStory, Task } from '@/ai/types';

interface RefinementComparisonViewProps {
  result: RefinementResult<UserStory | Task>;
  onAccept: () => void;
  onReject: () => void;
  isProcessing?: boolean;
}

export function RefinementComparisonView({
  result,
  onAccept,
  onReject,
  isProcessing = false
}: RefinementComparisonViewProps) {
  const { original, refined, changes, confidence, reasoning } = result;


  console.log("---------------========Refinement Comparision========---------------------");
  console.log(result);
    

  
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

  const renderFieldComparison = (field: string, originalValue: any, refinedValue: any) => {
    const hasChanged = originalValue !== refinedValue;
    
    return (
      <div key={field} className="space-y-2">
        <h4 className="font-medium text-sm capitalize flex items-center gap-2">
          {field.replace(/([A-Z])/g, ' $1').toLowerCase()}
          {hasChanged && <Badge variant="outline" className="text-xs">Changed</Badge>}
        </h4>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="text-xs text-muted-foreground font-medium">Original</div>
            <div className={`p-3 rounded-md border text-sm ${hasChanged ? 'bg-red-50 border-red-200' : 'bg-gray-50'}`}>
              {Array.isArray(originalValue) ? (
                <ul className="list-disc list-inside space-y-1">
                  {originalValue.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              ) : (
                originalValue || <span className="text-muted-foreground italic">Empty</span>
              )}
            </div>
          </div>
          
          <div className="space-y-2">
            <div className="text-xs text-muted-foreground font-medium">Refined</div>
            <div className={`p-3 rounded-md border text-sm ${hasChanged ? 'bg-green-50 border-green-200' : 'bg-gray-50'}`}>
              {Array.isArray(refinedValue) ? (
                <ul className="list-disc list-inside space-y-1">
                  {refinedValue.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              ) : (
                refinedValue || <span className="text-muted-foreground italic">Empty</span>
              )}
            </div>
          </div>
        </div>
        
        {hasChanged && (
          <div className="flex items-center justify-center">
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header with confidence and reasoning */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Refinement Results</CardTitle>
            <Badge variant={confidence >= 0.8 ? 'default' : confidence >= 0.6 ? 'secondary' : 'destructive'}>
              {Math.round(confidence * 100)}% confidence
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-2">
            <Info className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
            <div className="text-sm text-muted-foreground">
              <strong>AI Reasoning:</strong> {reasoning}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Changes Summary */}
      {changes.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Changes Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {changes.map((change, index) => (
                <div key={index} className="flex items-center gap-2 text-sm">
                  <Badge 
                    variant="outline" 
                    className={`text-xs ${getChangeTypeColor(change.changeType)}`}
                  >
                    {getChangeTypeIcon(change.changeType)} {change.changeType}
                  </Badge>
                  <span className="font-medium capitalize">
                    {change.field.replace(/([A-Z])/g, ' $1').toLowerCase()}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Content Comparison */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Content Comparison</CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[400px] w-full">
            <div className="space-y-6">
              {renderFieldComparison('title', original.title, refined.title)}
              <Separator />
              {renderFieldComparison('description', original.description, refined.description)}
              
              {'acceptanceCriteria' in original && 'acceptanceCriteria' in refined && (
                <>
                  <Separator />
                  {renderFieldComparison('acceptanceCriteria', original.acceptanceCriteria, refined.acceptanceCriteria)}
                </>
              )}
              
              {original.priority && refined.priority && (
                <>
                  <Separator />
                  {renderFieldComparison('priority', original.priority, refined.priority)}
                </>
              )}
              
              {'category' in original && 'category' in refined && original.category && refined.category && (
                <>
                  <Separator />
                  {renderFieldComparison('category', original.category, refined.category)}
                </>
              )}
              
              {'estimatedHours' in original && 'estimatedHours' in refined && (
                <>
                  <Separator />
                  {renderFieldComparison('estimatedHours', original.estimatedHours, refined.estimatedHours)}
                </>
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
          onClick={onAccept}
          disabled={isProcessing}
          className="gap-2"
        >
          <Check className="h-4 w-4" />
          Accept Changes
        </Button>
      </div>
    </div>
  );
}