'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, Sparkles } from 'lucide-react';
import { RefinementRequest, RefinementProgress } from '@/ai/types';

interface RefineButtonProps {
  contentId: string;
  contentType: 'user-story' | 'task';
  onRefine: (request: RefinementRequest) => Promise<void>;
  disabled?: boolean;
  size?: 'sm' | 'default' | 'lg';
  variant?: 'default' | 'outline' | 'ghost';
  progress?: RefinementProgress;
}

export function RefineButton({
  contentId,
  contentType,
  onRefine,
  disabled = false,
  size = 'sm',
  variant = 'outline',
  progress
}: RefineButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [preserveStructure, setPreserveStructure] = useState(true);
  const [propagateToChildren, setPropagateToChildren] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!instructions.trim()) return;

    setIsSubmitting(true);
    try {
      await onRefine({
        contentId,
        contentType,
        instructions: instructions.trim(),
        preserveStructure,
        propagateToChildren
      });
      setIsOpen(false);
      setInstructions('');
    } catch (error) {
      console.error('Refinement failed:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isProcessing = progress?.status === 'processing' || isSubmitting;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant={variant}
          size={size}
          disabled={disabled || isProcessing}
          className="gap-2"
  
        >
          {isProcessing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          Refine with AI
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[525px]">
        <DialogHeader>
          <DialogTitle>Refine {contentType === 'user-story' ? 'User Story' : 'Task'}</DialogTitle>
          <DialogDescription>
            Provide specific instructions to improve this {contentType === 'user-story' ? 'user story' : 'task'} using AI.
            Be specific about what you want to change or improve.
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="instructions">Refinement Instructions</Label>
            <Textarea
              id="instructions"
              placeholder={`Example: "Make the ${contentType === 'user-story' ? 'acceptance criteria more specific' : 'description more detailed'}", "Add technical requirements", "Simplify the language"...`}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="min-h-[100px]"
              disabled={isSubmitting}
            />
          </div>
          
          <div className="flex items-center space-x-2">
            <Checkbox
              id="preserve-structure"
              checked={preserveStructure}
              onCheckedChange={(checked) => setPreserveStructure(checked as boolean)}
              disabled={isSubmitting}
            />
            <Label htmlFor="preserve-structure" className="text-sm">
              Preserve original structure and format
            </Label>
          </div>
          
          {contentType === 'user-story' && (
            <div className="flex items-center space-x-2">
              <Checkbox
                id="propagate-children"
                checked={propagateToChildren}
                onCheckedChange={(checked) => setPropagateToChildren(checked as boolean)}
                disabled={isSubmitting}
              />
              <Label htmlFor="propagate-children" className="text-sm">
                Apply similar changes to sub-stories and tasks
              </Label>
            </div>
          )}
        </div>
        
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setIsOpen(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!instructions.trim() || isSubmitting}
            className="gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Refining...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Refine
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}