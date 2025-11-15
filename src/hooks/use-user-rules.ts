"use client";

import { useState, useEffect } from "react";
import { UserRules } from "@/ai/types";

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

const STORAGE_KEY = 'katalyst-user-rules';

export function useUserRules() {
  const [userRules, setUserRules] = useState<UserRules>(DEFAULT_USER_RULES);
  const [isLoading, setIsLoading] = useState(true);

  // Load rules from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsedRules = JSON.parse(stored);
        // Validate the structure and merge with defaults to handle missing fields
        const mergedRules = {
          userStoryRules: { ...DEFAULT_USER_RULES.userStoryRules, ...parsedRules.userStoryRules },
          taskRules: { ...DEFAULT_USER_RULES.taskRules, ...parsedRules.taskRules },
          testRules: { ...DEFAULT_USER_RULES.testRules, ...parsedRules.testRules },
          globalPreferences: { ...DEFAULT_USER_RULES.globalPreferences, ...parsedRules.globalPreferences }
        };
        setUserRules(mergedRules);
      }
    } catch (error) {
      console.warn('Failed to load user rules from localStorage:', error);
      // Use defaults if loading fails
      setUserRules(DEFAULT_USER_RULES);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Save rules to localStorage
  const saveUserRules = (rules: UserRules) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rules));
      setUserRules(rules);
    } catch (error) {
      console.error('Failed to save user rules to localStorage:', error);
      throw new Error('Failed to save configuration');
    }
  };

  // Reset to defaults
  const resetToDefaults = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      setUserRules(DEFAULT_USER_RULES);
    } catch (error) {
      console.error('Failed to reset user rules:', error);
      throw new Error('Failed to reset configuration');
    }
  };

  // Clear all stored rules
  const clearRules = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      setUserRules(DEFAULT_USER_RULES);
    } catch (error) {
      console.error('Failed to clear user rules:', error);
      throw new Error('Failed to clear configuration');
    }
  };

  return {
    userRules,
    saveUserRules,
    resetToDefaults,
    clearRules,
    isLoading,
    defaultRules: DEFAULT_USER_RULES
  };
}