"use client";

import React, { useState } from "react";
import { PerStoryTaskConfiguration } from "@/ai/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Settings, X, Plus } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface PerStoryTaskConfigProps {
  storyId: string;
  storyTitle: string;
  currentConfig?: PerStoryTaskConfiguration;
  globalDefaults: {
    maxTasksPerStory: number;
    taskCategories: string[];
    granularity: 'fine' | 'medium' | 'coarse';
    estimationFormat: 'hours' | 'story-points' | 'none';
    includeSubtasks: boolean;
  };
  onConfigChange: (storyId: string, config: PerStoryTaskConfiguration) => void;
}

export function PerStoryTaskConfig({
  storyId,
  storyTitle,
  currentConfig,
  globalDefaults,
  onConfigChange
}: PerStoryTaskConfigProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [localConfig, setLocalConfig] = useState<PerStoryTaskConfiguration>(
    currentConfig || {
      enabled: false,
      maxTasksPerStory: globalDefaults.maxTasksPerStory,
      taskCategories: [...globalDefaults.taskCategories],
      granularity: globalDefaults.granularity,
      estimationFormat: globalDefaults.estimationFormat,
      includeSubtasks: globalDefaults.includeSubtasks
    }
  );
  const [newCategory, setNewCategory] = useState("");

  const handleConfigChange = (field: keyof PerStoryTaskConfiguration, value: any) => {
    const updatedConfig = { ...localConfig, [field]: value };
    setLocalConfig(updatedConfig);
    onConfigChange(storyId, updatedConfig);
  };

  const handleAddCategory = () => {
    if (newCategory.trim() && localConfig.taskCategories && !localConfig.taskCategories.includes(newCategory.trim())) {
      const updatedCategories = [...localConfig.taskCategories, newCategory.trim()];
      handleConfigChange('taskCategories', updatedCategories);
      setNewCategory("");
    }
  };

  const handleRemoveCategory = (category: string) => {
    if (localConfig.taskCategories) {
      const updatedCategories = localConfig.taskCategories.filter(c => c !== category);
      handleConfigChange('taskCategories', updatedCategories);
    }
  };

  const resetToDefaults = () => {
    const defaultConfig: PerStoryTaskConfiguration = {
      enabled: true,
      maxTasksPerStory: globalDefaults.maxTasksPerStory,
      taskCategories: [...globalDefaults.taskCategories],
      granularity: globalDefaults.granularity,
      estimationFormat: globalDefaults.estimationFormat,
      includeSubtasks: globalDefaults.includeSubtasks
    };
    setLocalConfig(defaultConfig);
    onConfigChange(storyId, defaultConfig);
  };

  return (
    <Card className="mb-4">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-gray-50 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4" />
                <CardTitle className="text-sm">Task Configuration</CardTitle>
                {localConfig.enabled && (
                  <Badge variant="secondary" className="text-xs">Custom</Badge>
                )}
              </div>
              <CardDescription className="text-xs">
                {localConfig.enabled ? "Using custom settings" : "Using global defaults"}
              </CardDescription>
            </div>
          </CardHeader>
        </CollapsibleTrigger>
        
        <CollapsibleContent>
          <CardContent className="pt-0">
            <div className="space-y-4">
              {/* Enable/Disable Custom Configuration */}
              <div className="flex items-center space-x-2">
                <Checkbox
                  id={`enable-custom-${storyId}`}
                  checked={localConfig.enabled}
                  onCheckedChange={(checked) => handleConfigChange('enabled', checked)}
                />
                <Label htmlFor={`enable-custom-${storyId}`} className="text-sm">
                  Use custom task configuration for this story
                </Label>
              </div>

              {localConfig.enabled && (
                <div className="space-y-4 pl-6 border-l-2 border-gray-200">
                  {/* Max Tasks Per Story */}
                  <div className="space-y-2">
                    <Label htmlFor={`max-tasks-${storyId}`} className="text-sm">
                      Maximum Tasks ({localConfig.maxTasksPerStory || globalDefaults.maxTasksPerStory})
                    </Label>
                    <Input
                      id={`max-tasks-${storyId}`}
                      type="number"
                      min="1"
                      max="20"
                      value={localConfig.maxTasksPerStory || globalDefaults.maxTasksPerStory}
                      onChange={(e) => handleConfigChange('maxTasksPerStory', parseInt(e.target.value))}
                      className="w-20"
                    />
                  </div>

                  {/* Task Granularity */}
                  <div className="space-y-2">
                    <Label htmlFor={`granularity-${storyId}`} className="text-sm">Task Granularity</Label>
                    <Select
                      value={localConfig.granularity || globalDefaults.granularity}
                      onValueChange={(value) => handleConfigChange('granularity', value)}
                    >
                      <SelectTrigger id={`granularity-${storyId}`} className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fine">Fine (1-4h)</SelectItem>
                        <SelectItem value="medium">Medium (4-8h)</SelectItem>
                        <SelectItem value="coarse">Coarse (1-3d)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Estimation Format */}
                  <div className="space-y-2">
                    <Label htmlFor={`estimation-${storyId}`} className="text-sm">Estimation Format</Label>
                    <Select
                      value={localConfig.estimationFormat || globalDefaults.estimationFormat}
                      onValueChange={(value) => handleConfigChange('estimationFormat', value)}
                    >
                      <SelectTrigger id={`estimation-${storyId}`} className="w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="hours">Hours</SelectItem>
                        <SelectItem value="story-points">Story Points</SelectItem>
                        <SelectItem value="none">No Estimation</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Include Subtasks */}
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id={`subtasks-${storyId}`}
                      checked={localConfig.includeSubtasks ?? globalDefaults.includeSubtasks}
                      onCheckedChange={(checked) => handleConfigChange('includeSubtasks', checked)}
                    />
                    <Label htmlFor={`subtasks-${storyId}`} className="text-sm">Include Subtasks</Label>
                  </div>

                  {/* Task Categories */}
                  <div className="space-y-2">
                    <Label className="text-sm">Task Categories</Label>
                    <div className="flex flex-wrap gap-2 mb-2">
                      {(localConfig.taskCategories || globalDefaults.taskCategories).map((category) => (
                        <Badge
                          key={category}
                          variant="secondary"
                          className="flex items-center gap-1"
                        >
                          {category}
                          <X
                            className="h-3 w-3 cursor-pointer hover:text-red-500"
                            onClick={() => handleRemoveCategory(category)}
                          />
                        </Badge>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Add category..."
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && handleAddCategory()}
                        className="flex-1"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAddCategory}
                        disabled={!newCategory.trim()}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Reset to Defaults */}
                  <div className="pt-2 border-t">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={resetToDefaults}
                      className="text-xs"
                    >
                      Reset to Global Defaults
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}