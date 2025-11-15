"use client";

import React, { useState, useEffect } from "react";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, CheckCircle, AlertCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BreakdownStep {
  id: string;
  name: string;
  status: 'pending' | 'in-progress' | 'completed' | 'error';
  description?: string;
  startTime?: Date;
  endTime?: Date;
  error?: string;
}

interface BreakdownProgressProps {
  steps: BreakdownStep[];
  currentStep?: string;
  isVisible: boolean;
  onClose?: () => void;
  className?: string;
}

export function BreakdownProgress({ 
  steps, 
  currentStep, 
  isVisible, 
  onClose,
  className 
}: BreakdownProgressProps) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const completedSteps = steps.filter(step => step.status === 'completed').length;
    const totalSteps = steps.length;
    const newProgress = totalSteps > 0 ? (completedSteps / totalSteps) * 100 : 0;
    setProgress(newProgress);
  }, [steps]);

  const getStepIcon = (step: BreakdownStep) => {
    switch (step.status) {
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-600" />;
      case 'in-progress':
        return <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />;
      case 'error':
        return <AlertCircle className="w-4 h-4 text-red-600" />;
      default:
        return <Clock className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const getStepBadgeVariant = (status: BreakdownStep['status']) => {
    switch (status) {
      case 'completed':
        return 'default';
      case 'in-progress':
        return 'secondary';
      case 'error':
        return 'destructive';
      default:
        return 'outline';
    }
  };

  const formatDuration = (startTime?: Date, endTime?: Date) => {
    if (!startTime) return null;
    const end = endTime || new Date();
    const duration = Math.round((end.getTime() - startTime.getTime()) / 1000);
    return `${duration}s`;
  };

  if (!isVisible) return null;

  const hasErrors = steps.some(step => step.status === 'error');
  const isComplete = steps.every(step => step.status === 'completed' || step.status === 'error');

  return (
    <Card className={cn("w-full max-w-md", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">Breakdown Progress</CardTitle>
          {onClose && isComplete && (
            <button
              onClick={onClose}
              className="text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Close progress"
            >
              ×
            </button>
          )}
        </div>
        <CardDescription>
          {hasErrors 
            ? "Some steps encountered errors" 
            : isComplete 
              ? "Breakdown completed successfully"
              : "Breaking down user story..."
          }
        </CardDescription>
      </CardHeader>
      
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span>Progress</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        <div className="space-y-3">
          {steps.map((step) => (
            <div 
              key={step.id}
              className={cn(
                "flex items-start gap-3 p-3 rounded-lg border transition-all",
                step.status === 'in-progress' && "bg-blue-50 border-blue-200",
                step.status === 'completed' && "bg-green-50 border-green-200",
                step.status === 'error' && "bg-red-50 border-red-200",
                step.id === currentStep && "ring-2 ring-primary/20"
              )}
            >
              <div className="flex-shrink-0 mt-0.5">
                {getStepIcon(step)}
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h4 className="font-medium text-sm">{step.name}</h4>
                  <Badge variant={getStepBadgeVariant(step.status)} className="text-xs">
                    {step.status}
                  </Badge>
                </div>
                
                {step.description && (
                  <p className="text-sm text-muted-foreground mb-2">
                    {step.description}
                  </p>
                )}
                
                {step.error && (
                  <p className="text-sm text-red-600 bg-red-50 p-2 rounded border border-red-200">
                    {step.error}
                  </p>
                )}
                
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  {step.startTime && (
                    <span>
                      Started: {step.startTime.toLocaleTimeString()}
                    </span>
                  )}
                  {formatDuration(step.startTime, step.endTime) && (
                    <span>
                      Duration: {formatDuration(step.startTime, step.endTime)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// Hook for managing breakdown progress state
export function useBreakdownProgress() {
  const [steps, setSteps] = useState<BreakdownStep[]>([]);
  const [currentStep, setCurrentStep] = useState<string>();
  const [isVisible, setIsVisible] = useState(false);

  const startBreakdown = (initialSteps: Omit<BreakdownStep, 'status'>[]) => {
    const newSteps: BreakdownStep[] = initialSteps.map(step => ({
      ...step,
      status: 'pending' as const
    }));
    setSteps(newSteps);
    setIsVisible(true);
    setCurrentStep(newSteps[0]?.id);
  };

  const updateStep = (stepId: string, updates: Partial<BreakdownStep>) => {
    setSteps(prev => prev.map(step => 
      step.id === stepId 
        ? { ...step, ...updates }
        : step
    ));
  };

  const startStep = (stepId: string) => {
    setCurrentStep(stepId);
    updateStep(stepId, { 
      status: 'in-progress', 
      startTime: new Date() 
    });
  };

  const completeStep = (stepId: string) => {
    updateStep(stepId, { 
      status: 'completed', 
      endTime: new Date() 
    });
    
    // Move to next step
    const currentIndex = steps.findIndex(step => step.id === stepId);
    const nextStep = steps[currentIndex + 1];
    if (nextStep) {
      setCurrentStep(nextStep.id);
    }
  };

  const errorStep = (stepId: string, error: string) => {
    updateStep(stepId, { 
      status: 'error', 
      endTime: new Date(),
      error 
    });
  };

  const reset = () => {
    setSteps([]);
    setCurrentStep(undefined);
    setIsVisible(false);
  };

  const hide = () => {
    setIsVisible(false);
  };

  return {
    steps,
    currentStep,
    isVisible,
    startBreakdown,
    startStep,
    completeStep,
    errorStep,
    reset,
    hide
  };
}