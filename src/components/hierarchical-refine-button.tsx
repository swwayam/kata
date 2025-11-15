'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { ChevronDown, Sparkles, TreePine, Loader2 } from 'lucide-react';
import { UserStory, HierarchicalRefinementRequest, RefinementRequest } from '@/ai/types';
import { HierarchicalRefinementModal } from './hierarchical-refinement-modal';

interface HierarchicalRefineButtonProps {
  story: UserStory;
  onRefine: (request: RefinementRequest) => Promise<void>;
  onHierarchicalRefine: (request: HierarchicalRefinementRequest) => Promise<void>;
  disabled?: boolean;
  size?: 'sm' | 'default' | 'lg';
  variant?: 'default' | 'outline' | 'ghost';
  isProcessing?: boolean;
}

export function HierarchicalRefineButton({
  story,
  onRefine,
  onHierarchicalRefine,
  disabled = false,
  size = 'sm',
  variant = 'outline',
  isProcessing = false
}: HierarchicalRefineButtonProps) {
  const [isHierarchicalModalOpen, setIsHierarchicalModalOpen] = useState(false);
  const [isRegularModalOpen, setIsRegularModalOpen] = useState(false);
  const [instructions, setInstructions] = useState('');
  const [preserveStructure, setPreserveStructure] = useState(true);

  const hasChildren = story.children && story.children.length > 0;
  const hasTasks = story.tasks && story.tasks.length > 0;
  const canUseHierarchical = hasChildren || hasTasks;

  const handleRegularRefine = async () => {
    if (!instructions.trim()) return;

    const request: RefinementRequest = {
      contentId: story.id,
      contentType: 'user-story',
      instructions: instructions.trim(),
      preserveStructure,
      propagateToChildren: false
    };

    try {
      await onRefine(request);
      setIsRegularModalOpen(false);
      setInstructions('');
    } catch (error) {
      console.error('Regular refinement failed:', error);
    }
  };

  const handleHierarchicalRefine = async (request: HierarchicalRefinementRequest) => {
    try {
      await onHierarchicalRefine(request);
      setIsHierarchicalModalOpen(false);
    } catch (error) {
      console.error('Hierarchical refinement failed:', error);
    }
  };

  // If no children or tasks, render simple refine button
  if (!canUseHierarchical) {
    return (
      <Button
        variant={variant}
        size={size}
        disabled={disabled || isProcessing}
        onClick={() => setIsRegularModalOpen(true)}
        className="gap-2"
      >
        {isProcessing ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Sparkles className="h-4 w-4" />
        )}
        Refine with AI
      </Button>
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant={variant}
            size={size}
            disabled={disabled || isProcessing}
            className="gap-2"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Refining...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Refine with AI
                <ChevronDown className="h-4 w-4 ml-1" />
              </>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setIsRegularModalOpen(true)}>
            <Sparkles className="w-4 h-4 mr-2" />
            Refine This Story Only
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setIsHierarchicalModalOpen(true)}>
            <TreePine className="w-4 h-4 mr-2" />
            Hierarchical Refinement
            <div className="ml-auto">
              <div className="text-xs text-muted-foreground">
                {hasChildren && `${story.children.length} children`}
                {hasChildren && hasTasks && ' • '}
                {hasTasks && `${story.tasks.length} tasks`}
              </div>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Regular Refinement Modal */}
      {isRegularModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md mx-4">
            <h3 className="text-lg font-semibold mb-4">Refine Story</h3>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">Instructions</label>
                <textarea
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Describe how you want to improve this story..."
                  className="w-full mt-1 p-2 border rounded-md min-h-[100px]"
                />
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="preserve-structure"
                  checked={preserveStructure}
                  onChange={(e) => setPreserveStructure(e.target.checked)}
                />
                <label htmlFor="preserve-structure" className="text-sm">
                  Preserve original structure
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <Button
                variant="outline"
                onClick={() => {
                  setIsRegularModalOpen(false);
                  setInstructions('');
                }}
              >
                Cancel
              </Button>
              <Button
                // onClick={handleRegularRefine}
                disabled={!instructions.trim()}
              >
                Refine
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Hierarchical Refinement Modal */}
      <HierarchicalRefinementModal
        isOpen={isHierarchicalModalOpen}
        onClose={() => setIsHierarchicalModalOpen(false)}
        rootStory={story}
        onRefine={handleHierarchicalRefine}
        isProcessing={isProcessing}
      />
    </>
  );
}