"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from "@/components/ui/dropdown-menu";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle 
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronDown, Loader2, Split, ListTodo } from "lucide-react";
import { UserStory } from "@/ai/types";

interface BreakdownButtonProps {
  story: UserStory;
  onBreakdown: (
    story: UserStory, 
    type: 'sub-stories' | 'tasks', 
    count: number, 
    customPrompt?: string
  ) => Promise<void>;
  isLoading?: boolean;
  disabled?: boolean;
  className?: string;
}

export function BreakdownButton({ 
  story, 
  onBreakdown, 
  isLoading = false, 
  disabled = false,
  className 
}: BreakdownButtonProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [breakdownType, setBreakdownType] = useState<'sub-stories' | 'tasks'>('sub-stories');
  const [count, setCount] = useState(3);
  const [customPrompt, setCustomPrompt] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleBreakdownClick = (type: 'sub-stories' | 'tasks') => {
    setBreakdownType(type);
    setIsDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    
    setIsSubmitting(true);
    try {
      await onBreakdown(story, breakdownType, count, customPrompt || undefined);
      setIsDialogOpen(false);
      setCustomPrompt("");
    } catch (error) {
      console.error('Breakdown failed:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    setIsDialogOpen(false);
    setCustomPrompt("");
    setIsSubmitting(false);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button 
            variant="outline" 
            size="sm" 
            disabled={disabled || isLoading}
            className={className}
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Breaking down...
              </>
            ) : (
              <>
                <Split className="w-4 h-4 mr-2" />
                Break Down
                <ChevronDown className="w-4 h-4 ml-2" />
              </>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => handleBreakdownClick('sub-stories')}>
            <Split className="w-4 h-4 mr-2" />
            Into Sub-Stories
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => handleBreakdownClick('tasks')}>
            <ListTodo className="w-4 h-4 mr-2" />
            Into Tasks
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              Break Down Story: {breakdownType === 'sub-stories' ? 'Sub-Stories' : 'Tasks'}
            </DialogTitle>
            <DialogDescription>
              {breakdownType === 'sub-stories' 
                ? 'Generate smaller, more focused user stories from this parent story.'
                : 'Generate actionable tasks directly from this user story.'
              }
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="count">
                Number of {breakdownType === 'sub-stories' ? 'Sub-Stories' : 'Tasks'}
              </Label>
              <Select value={count.toString()} onValueChange={(value) => setCount(parseInt(value))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(num => (
                    <SelectItem key={num} value={num.toString()}>
                      {num} {breakdownType === 'sub-stories' ? 'sub-stories' : 'tasks'}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="custom-prompt">
                Additional Instructions (Optional)
              </Label>
              <Textarea
                id="custom-prompt"
                placeholder={
                  breakdownType === 'sub-stories' 
                    ? "e.g., Focus on user interface components, prioritize mobile experience..."
                    : "e.g., Include testing tasks, focus on backend implementation..."
                }
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                className="min-h-[80px]"
              />
            </div>

            <div className="bg-muted/50 p-3 rounded-md">
              <p className="text-sm text-muted-foreground">
                <strong>Parent Story:</strong> {story.title}
              </p>
              {story.level > 0 && (
                <p className="text-sm text-muted-foreground mt-1">
                  <strong>Current Level:</strong> {story.level} (will create level {story.level + 1} items)
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={handleCancel} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                `Generate ${breakdownType === 'sub-stories' ? 'Sub-Stories' : 'Tasks'}`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}