"use client";

import React, { useState, useEffect } from "react";
import { UserRules, UserStoryRules, TaskRules, TestRules, GlobalPreferences } from "@/ai/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Settings, Download, Upload, RotateCcw, Eye, Save } from "lucide-react";
import { cn } from "@/lib/utils";

// Default rules configuration
const DEFAULT_USER_RULES: UserRules = {
  userStoryRules: {
    template: 'standard',
    maxLength: 500,
    includeDefinitionOfDone: true,
    acceptanceCriteriaFormat: 'gherkin',
    priorityScheme: 'moscow',
    customTemplate: undefined
  },
  taskRules: {
    granularity: 'medium',
    estimationFormat: 'story-points',
    includeSubtasks: true,
    maxTasksPerStory: 8,
    taskCategories: ['Development', 'Testing', 'Documentation', 'Review']
  },
  testRules: {
    coverageLevel: 'comprehensive',
    includeNegativeTests: true,
    includeEdgeCases: true,
    gherkinStyle: 'standard',
    testTypes: ['functional', 'integration', 'ui', 'api']
  },
  globalPreferences: {
    preferredModel: 'openai/llama3.3-70b',
    maxRetries: 3,
    timeout: 30000
  }
};

interface RulesConfigurationPanelProps {
  userRules: UserRules;
  onRulesChange: (rules: UserRules) => void;
  className?: string;
}

export function RulesConfigurationPanel({ userRules, onRulesChange, className }: RulesConfigurationPanelProps) {
  const [localRules, setLocalRules] = useState<UserRules>(userRules);
  const [previewMode, setPreviewMode] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    setLocalRules(userRules);
    setHasChanges(false);
  }, [userRules]);

  const handleRuleChange = (section: keyof UserRules, field: string, value: any) => {
    setLocalRules(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value
      }
    }));
    setHasChanges(true);
  };

  const handleTaskCategoryAdd = (category: string) => {
    if (category.trim() && !localRules.taskRules.taskCategories.includes(category.trim())) {
      handleRuleChange('taskRules', 'taskCategories', [...localRules.taskRules.taskCategories, category.trim()]);
    }
  };

  const handleTaskCategoryRemove = (category: string) => {
    handleRuleChange('taskRules', 'taskCategories', 
      localRules.taskRules.taskCategories.filter(c => c !== category)
    );
  };

  const handleTestTypeToggle = (testType: string) => {
    const currentTypes = localRules.testRules.testTypes;
    const newTypes = currentTypes.includes(testType as any)
      ? currentTypes.filter(t => t !== testType)
      : [...currentTypes, testType as any];
    handleRuleChange('testRules', 'testTypes', newTypes);
  };

  const handleSave = () => {
    onRulesChange(localRules);
    setHasChanges(false);
    toast({ title: "Rules Saved", description: "Your configuration has been saved successfully." });
  };

  const handleReset = () => {
    setLocalRules(DEFAULT_USER_RULES);
    setHasChanges(true);
    toast({ title: "Rules Reset", description: "Configuration has been reset to defaults." });
  };

  const handleExport = () => {
    const dataStr = JSON.stringify(localRules, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'katalyst-rules.json';
    link.click();
    URL.revokeObjectURL(url);
    toast({ title: "Rules Exported", description: "Configuration exported successfully." });
  };

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const importedRules = JSON.parse(e.target?.result as string);
          // Validate the structure
          if (importedRules.userStoryRules && importedRules.taskRules && importedRules.testRules && importedRules.globalPreferences) {
            setLocalRules(importedRules);
            setHasChanges(true);
            toast({ title: "Rules Imported", description: "Configuration imported successfully." });
          } else {
            throw new Error("Invalid file format");
          }
        } catch (error) {
          toast({ 
            title: "Import Error", 
            description: "Invalid configuration file format.", 
            variant: "destructive" 
          });
        }
      };
      reader.readAsText(file);
    }
    // Reset the input
    if (event.target) {
      event.target.value = '';
    }
  };

  return (
    <Card className={cn("shadow-lg", className)}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0 bg-primary/10 text-primary p-2 rounded-lg">
              <Settings className="w-6 h-6" />
            </div>
            <div>
              <CardTitle className="font-headline text-2xl">Rules Configuration</CardTitle>
              <CardDescription>Customize how AI agents generate content for your projects.</CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPreviewMode(!previewMode)}
            >
              <Eye className="w-4 h-4 mr-2" />
              {previewMode ? 'Edit' : 'Preview'}
            </Button>
            {hasChanges && (
              <Badge variant="secondary" className="animate-pulse">
                Unsaved Changes
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {previewMode ? (
          <div className="space-y-6">
            <div className="p-4 bg-muted/50 rounded-lg">
              <h3 className="font-semibold mb-2">Configuration Preview</h3>
              <pre className="text-sm whitespace-pre-wrap font-mono overflow-auto max-h-96">
                {JSON.stringify(localRules, null, 2)}
              </pre>
            </div>
          </div>
        ) : (
          <Tabs defaultValue="user-stories" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="user-stories">User Stories</TabsTrigger>
              <TabsTrigger value="tasks">Tasks</TabsTrigger>
              <TabsTrigger value="tests">Tests</TabsTrigger>
              <TabsTrigger value="global">Global</TabsTrigger>
            </TabsList>

            <TabsContent value="user-stories" className="space-y-6 mt-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="story-template">Story Template</Label>
                  <Select
                    value={localRules.userStoryRules.template}
                    onValueChange={(value) => handleRuleChange('userStoryRules', 'template', value)}
                  >
                    <SelectTrigger id="story-template">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="standard">Standard</SelectItem>
                      <SelectItem value="detailed">Detailed</SelectItem>
                      <SelectItem value="minimal">Minimal</SelectItem>
                      <SelectItem value="custom">Custom</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {localRules.userStoryRules.template === 'custom' && (
                  <div className="space-y-2">
                    <Label htmlFor="custom-template">Custom Template</Label>
                    <Textarea
                      id="custom-template"
                      placeholder="Enter your custom user story template..."
                      value={localRules.userStoryRules.customTemplate || ''}
                      onChange={(e) => handleRuleChange('userStoryRules', 'customTemplate', e.target.value)}
                      className="min-h-[100px]"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="max-length">Maximum Length (characters)</Label>
                  <Input
                    id="max-length"
                    type="number"
                    min="100"
                    max="2000"
                    value={localRules.userStoryRules.maxLength}
                    onChange={(e) => handleRuleChange('userStoryRules', 'maxLength', parseInt(e.target.value))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="acceptance-criteria-format">Acceptance Criteria Format</Label>
                  <Select
                    value={localRules.userStoryRules.acceptanceCriteriaFormat}
                    onValueChange={(value) => handleRuleChange('userStoryRules', 'acceptanceCriteriaFormat', value)}
                  >
                    <SelectTrigger id="acceptance-criteria-format">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="gherkin">Gherkin (Given/When/Then)</SelectItem>
                      <SelectItem value="bullets">Bullet Points</SelectItem>
                      <SelectItem value="numbered">Numbered List</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="priority-scheme">Priority Scheme</Label>
                  <Select
                    value={localRules.userStoryRules.priorityScheme}
                    onValueChange={(value) => handleRuleChange('userStoryRules', 'priorityScheme', value)}
                  >
                    <SelectTrigger id="priority-scheme">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="moscow">MoSCoW (Must/Should/Could/Won't)</SelectItem>
                      <SelectItem value="numeric">Numeric (1-5)</SelectItem>
                      <SelectItem value="custom">Custom</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="include-definition-of-done"
                    checked={localRules.userStoryRules.includeDefinitionOfDone}
                    onCheckedChange={(checked) => handleRuleChange('userStoryRules', 'includeDefinitionOfDone', checked)}
                  />
                  <Label htmlFor="include-definition-of-done">Include Definition of Done</Label>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="tasks" className="space-y-6 mt-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="task-granularity">Task Granularity</Label>
                  <Select
                    value={localRules.taskRules.granularity}
                    onValueChange={(value) => handleRuleChange('taskRules', 'granularity', value)}
                  >
                    <SelectTrigger id="task-granularity">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fine">Fine (Very detailed tasks)</SelectItem>
                      <SelectItem value="medium">Medium (Balanced detail)</SelectItem>
                      <SelectItem value="coarse">Coarse (High-level tasks)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="estimation-format">Estimation Format</Label>
                  <Select
                    value={localRules.taskRules.estimationFormat}
                    onValueChange={(value) => handleRuleChange('taskRules', 'estimationFormat', value)}
                  >
                    <SelectTrigger id="estimation-format">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hours">Hours</SelectItem>
                      <SelectItem value="story-points">Story Points</SelectItem>
                      <SelectItem value="none">No Estimation</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="max-tasks">Maximum Tasks per Story</Label>
                  <Input
                    id="max-tasks"
                    type="number"
                    min="1"
                    max="20"
                    value={localRules.taskRules.maxTasksPerStory}
                    onChange={(e) => handleRuleChange('taskRules', 'maxTasksPerStory', parseInt(e.target.value))}
                  />
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="include-subtasks"
                    checked={localRules.taskRules.includeSubtasks}
                    onCheckedChange={(checked) => handleRuleChange('taskRules', 'includeSubtasks', checked)}
                  />
                  <Label htmlFor="include-subtasks">Include Subtasks</Label>
                </div>

                <div className="space-y-2">
                  <Label>Task Categories</Label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {localRules.taskRules.taskCategories.map((category) => (
                      <Badge
                        key={category}
                        variant="secondary"
                        className="cursor-pointer hover:bg-destructive hover:text-destructive-foreground"
                        onClick={() => handleTaskCategoryRemove(category)}
                      >
                        {category} ×
                      </Badge>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Add new category..."
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          handleTaskCategoryAdd(e.currentTarget.value);
                          e.currentTarget.value = '';
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={(e) => {
                        const input = e.currentTarget.previousElementSibling as HTMLInputElement;
                        handleTaskCategoryAdd(input.value);
                        input.value = '';
                      }}
                    >
                      Add
                    </Button>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="tests" className="space-y-6 mt-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="coverage-level">Coverage Level</Label>
                  <Select
                    value={localRules.testRules.coverageLevel}
                    onValueChange={(value) => handleRuleChange('testRules', 'coverageLevel', value)}
                  >
                    <SelectTrigger id="coverage-level">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="basic">Basic (Happy path only)</SelectItem>
                      <SelectItem value="comprehensive">Comprehensive (Most scenarios)</SelectItem>
                      <SelectItem value="exhaustive">Exhaustive (All scenarios)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="gherkin-style">Gherkin Style</Label>
                  <Select
                    value={localRules.testRules.gherkinStyle}
                    onValueChange={(value) => handleRuleChange('testRules', 'gherkinStyle', value)}
                  >
                    <SelectTrigger id="gherkin-style">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="standard">Standard</SelectItem>
                      <SelectItem value="verbose">Verbose (Detailed descriptions)</SelectItem>
                      <SelectItem value="concise">Concise (Brief descriptions)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="include-negative-tests"
                    checked={localRules.testRules.includeNegativeTests}
                    onCheckedChange={(checked) => handleRuleChange('testRules', 'includeNegativeTests', checked)}
                  />
                  <Label htmlFor="include-negative-tests">Include Negative Test Cases</Label>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="include-edge-cases"
                    checked={localRules.testRules.includeEdgeCases}
                    onCheckedChange={(checked) => handleRuleChange('testRules', 'includeEdgeCases', checked)}
                  />
                  <Label htmlFor="include-edge-cases">Include Edge Cases</Label>
                </div>

                <div className="space-y-2">
                  <Label>Test Types</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {['functional', 'integration', 'ui', 'api', 'security'].map((testType) => (
                      <div key={testType} className="flex items-center space-x-2">
                        <Checkbox
                          id={`test-type-${testType}`}
                          checked={localRules.testRules.testTypes.includes(testType as any)}
                          onCheckedChange={() => handleTestTypeToggle(testType)}
                        />
                        <Label htmlFor={`test-type-${testType}`} className="capitalize">
                          {testType}
                        </Label>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="global" className="space-y-6 mt-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="preferred-model">Preferred Model</Label>
                  <Select
                    value={localRules.globalPreferences.preferredModel}
                    onValueChange={(value) => handleRuleChange('globalPreferences', 'preferredModel', value)}
                  >
                    <SelectTrigger id="preferred-model">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="openai/llama3.3-70b">Llama 3.3 70B</SelectItem>
                      <SelectItem value="openai/gemma3-27b">Gemma 3 27B</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="max-retries">Maximum Retries</Label>
                  <Input
                    id="max-retries"
                    type="number"
                    min="1"
                    max="10"
                    value={localRules.globalPreferences.maxRetries}
                    onChange={(e) => handleRuleChange('globalPreferences', 'maxRetries', parseInt(e.target.value))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="timeout">Timeout (milliseconds)</Label>
                  <Input
                    id="timeout"
                    type="number"
                    min="5000"
                    max="120000"
                    step="1000"
                    value={localRules.globalPreferences.timeout}
                    onChange={(e) => handleRuleChange('globalPreferences', 'timeout', parseInt(e.target.value))}
                  />
                </div>
              </div>
            </TabsContent>
          </Tabs>
        )}

        <Separator className="my-6" />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset to Defaults
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExport}
            >
              <Download className="w-4 h-4 mr-2" />
              Export
            </Button>
            <div>
              <input
                type="file"
                accept=".json"
                onChange={handleImport}
                className="hidden"
                id="import-rules"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => document.getElementById('import-rules')?.click()}
              >
                <Upload className="w-4 h-4 mr-2" />
                Import
              </Button>
            </div>
          </div>
          <Button
            onClick={handleSave}
            disabled={!hasChanges}
            className="font-bold"
          >
            <Save className="w-4 h-4 mr-2" />
            Save Configuration
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}