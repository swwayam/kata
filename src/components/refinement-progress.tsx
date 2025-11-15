'use client';

import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, CheckCircle, XCircle, Sparkles } from 'lucide-react';
import { RefinementProgress } from '@/ai/types';

interface RefinementProgressProps {
  progress: RefinementProgress;
  className?: string;
}

export function RefinementProgressIndicator({ progress, className }: RefinementProgressProps) {
  const getStatusIcon = () => {
    switch (progress.status) {
      case 'processing':
        return <Loader2 className="h-4 w-4 animate-spin text-blue-500" />;
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'error':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'idle':
      default:
        return <Sparkles className="h-4 w-4 text-gray-400" />;
    }
  };

  const getStatusText = () => {
    switch (progress.status) {
      case 'processing':
        return 'Refining content...';
      case 'completed':
        return 'Refinement completed';
      case 'error':
        return 'Refinement failed';
      case 'idle':
      default:
        return 'Ready to refine';
    }
  };

  const getStatusColor = () => {
    switch (progress.status) {
      case 'processing':
        return 'border-blue-200 bg-blue-50';
      case 'completed':
        return 'border-green-200 bg-green-50';
      case 'error':
        return 'border-red-200 bg-red-50';
      case 'idle':
      default:
        return 'border-gray-200 bg-gray-50';
    }
  };

  if (progress.status === 'idle') {
    return null;
  }

  return (
    <Card className={`${getStatusColor()} ${className}`}>
      <CardContent className="p-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            {getStatusIcon()}
            <span className="text-sm font-medium">{getStatusText()}</span>
          </div>
          
          {progress.status === 'processing' && (
            <div className="space-y-2">
              <Progress value={progress.progress} className="h-2" />
              <div className="text-xs text-muted-foreground">
                {progress.progress}% complete
              </div>
            </div>
          )}
          
          {progress.message && (
            <div className="text-sm text-muted-foreground">
              {progress.message}
            </div>
          )}
          
          {progress.error && progress.status === 'error' && (
            <Alert variant="destructive">
              <AlertDescription className="text-sm">
                {progress.error}
              </AlertDescription>
            </Alert>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// Compact version for inline use
export function RefinementProgressBadge({ progress }: RefinementProgressProps) {
  if (progress.status === 'idle') {
    return null;
  }

  return (
    <div className="inline-flex items-center gap-2 px-2 py-1 rounded-md text-xs bg-blue-50 text-blue-700 border border-blue-200">
      {progress.status === 'processing' && <Loader2 className="h-3 w-3 animate-spin" />}
      {progress.status === 'completed' && <CheckCircle className="h-3 w-3" />}
      {progress.status === 'error' && <XCircle className="h-3 w-3" />}
      <span>
        {progress.status === 'processing' && `Refining... ${progress.progress}%`}
        {progress.status === 'completed' && 'Refined'}
        {progress.status === 'error' && 'Failed'}
      </span>
    </div>
  );
}