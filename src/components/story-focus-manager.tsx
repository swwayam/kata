"use client";

import React, { useState, useCallback, useEffect } from "react";
import { UserStory } from "@/ai/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { 
  Search, 
  ChevronDown, 
  Focus, 
  X, 
  ArrowUp, 
  ArrowDown,
  Target
} from "lucide-react";
import { cn } from "@/lib/utils";

interface StoryFocusManagerProps {
  stories: UserStory[];
  selectedStory?: string;
  onSelectStory: (storyId: string) => void;
  onClearSelection: () => void;
  expandedItems: Set<string>;
  onToggleExpanded: (storyId: string) => void;
  className?: string;
}

export function StoryFocusManager({
  stories,
  selectedStory,
  onSelectStory,
  onClearSelection,
  expandedItems,
  onToggleExpanded,
  className
}: StoryFocusManagerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");

  // Flatten stories for search and navigation
  const flattenStories = useCallback((stories: UserStory[], level = 0): Array<UserStory & { level: number }> => {
    const result: Array<UserStory & { level: number }> = [];
    
    for (const story of stories) {
      result.push({ ...story, level });
      if (story.children && story.children.length > 0) {
        result.push(...flattenStories(story.children, level + 1));
      }
    }
    
    return result;
  }, []);

  const flatStories = flattenStories(stories);
  
  // Filter stories based on search
  const filteredStories = flatStories.filter(story =>
    story.title.toLowerCase().includes(searchValue.toLowerCase()) ||
    story.description.toLowerCase().includes(searchValue.toLowerCase())
  );

  const selectedStoryData = flatStories.find(story => story.id === selectedStory);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey) {
        switch (event.key) {
          case 'f':
            event.preventDefault();
            setIsOpen(true);
            break;
          case 'ArrowUp':
            event.preventDefault();
            navigateStory('up');
            break;
          case 'ArrowDown':
            event.preventDefault();
            navigateStory('down');
            break;
          case 'Escape':
            event.preventDefault();
            onClearSelection();
            break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedStory, flatStories]);

  const navigateStory = (direction: 'up' | 'down') => {
    if (flatStories.length === 0) return;

    const currentIndex = selectedStory 
      ? flatStories.findIndex(story => story.id === selectedStory)
      : -1;

    let nextIndex: number;
    if (direction === 'up') {
      nextIndex = currentIndex <= 0 ? flatStories.length - 1 : currentIndex - 1;
    } else {
      nextIndex = currentIndex >= flatStories.length - 1 ? 0 : currentIndex + 1;
    }

    const nextStory = flatStories[nextIndex];
    if (nextStory) {
      onSelectStory(nextStory.id);
      // Auto-expand parent stories to make the selected story visible
      expandToStory(nextStory.id);
    }
  };

  const expandToStory = (storyId: string) => {
    const story = flatStories.find(s => s.id === storyId);
    if (!story) return;

    // Find all parent stories and expand them
    const findParentPath = (stories: UserStory[], targetId: string, path: string[] = []): string[] | null => {
      for (const story of stories) {
        const currentPath = [...path, story.id];
        if (story.id === targetId) {
          return currentPath;
        }
        if (story.children && story.children.length > 0) {
          const childPath = findParentPath(story.children, targetId, currentPath);
          if (childPath) return childPath;
        }
      }
      return null;
    };

    const parentPath = findParentPath(stories, storyId);
    if (parentPath) {
      parentPath.forEach(parentId => {
        if (!expandedItems.has(parentId)) {
          onToggleExpanded(parentId);
        }
      });
    }
  };

  const handleStorySelect = (storyId: string) => {
    onSelectStory(storyId);
    expandToStory(storyId);
    setIsOpen(false);
  };

  const getStoryPath = (story: UserStory & { level: number }) => {
    const pathParts: string[] = [];
    
    // Find the path from root to this story
    const findPath = (stories: UserStory[], targetId: string, currentPath: string[] = []): string[] | null => {
      for (const s of stories) {
        const newPath = [...currentPath, s.title];
        if (s.id === targetId) {
          return newPath;
        }
        if (s.children && s.children.length > 0) {
          const childPath = findPath(s.children, targetId, newPath);
          if (childPath) return childPath;
        }
      }
      return null;
    };

    const path = findPath(stories, story.id);
    return path ? path.join(' > ') : story.title;
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="justify-start gap-2 min-w-[200px]">
            <Search className="w-4 h-4" />
            {selectedStoryData ? (
              <span className="truncate">
                {selectedStoryData.title}
              </span>
            ) : (
              <span className="text-muted-foreground">Search stories...</span>
            )}
            <ChevronDown className="w-4 h-4 ml-auto" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[400px] p-0" align="start">
          <div className="flex flex-col">
            <div className="flex items-center border-b px-3">
              <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
              <Input
                placeholder="Search stories..."
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                className="border-0 shadow-none focus-visible:ring-0 h-11"
              />
            </div>
            <ScrollArea className="max-h-[300px]">
              {filteredStories.length === 0 ? (
                <div className="py-6 text-center text-sm text-muted-foreground">
                  No stories found.
                </div>
              ) : (
                <div className="p-1">
                  {filteredStories.map((story) => (
                    <button
                      key={story.id}
                      onClick={() => handleStorySelect(story.id)}
                      className="w-full flex items-center gap-2 py-3 px-2 rounded-sm hover:bg-accent hover:text-accent-foreground text-left"
                    >
                      <div 
                        className="w-2 h-2 rounded-full bg-primary/20 flex-shrink-0"
                        style={{ marginLeft: `${story.level * 12}px` }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium truncate">{story.title}</span>
                          {story.level > 0 && (
                            <Badge variant="outline" className="text-xs">
                              L{story.level}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {getStoryPath(story)}
                        </p>
                      </div>
                      {story.id === selectedStory && (
                        <Target className="w-4 h-4 text-primary" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
          </div>
        </PopoverContent>
      </Popover>

      {selectedStory && (
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="gap-1">
            <Focus className="w-3 h-3" />
            Focused
          </Badge>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClearSelection}
            className="h-8 w-8 p-0"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigateStory('up')}
          disabled={flatStories.length === 0}
          className="h-8 w-8 p-0"
          title="Previous story (Ctrl+↑)"
        >
          <ArrowUp className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigateStory('down')}
          disabled={flatStories.length === 0}
          className="h-8 w-8 p-0"
          title="Next story (Ctrl+↓)"
        >
          <ArrowDown className="w-4 h-4" />
        </Button>
      </div>

      <div className="text-xs text-muted-foreground">
        {flatStories.length} stories
      </div>
    </div>
  );
}