import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useUserRules } from '../use-user-rules';
import { UserRules } from '@/ai/types';

// Mock localStorage
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock
});

const mockUserRules: UserRules = {
  userStoryRules: {
    template: 'detailed',
    maxLength: 800,
    includeDefinitionOfDone: false,
    acceptanceCriteriaFormat: 'bullets',
    priorityScheme: 'numeric',
    customTemplate: 'Custom template'
  },
  taskRules: {
    granularity: 'fine',
    estimationFormat: 'hours',
    includeSubtasks: false,
    maxTasksPerStory: 10,
    taskCategories: ['Custom', 'Categories']
  },
  testRules: {
    coverageLevel: 'basic',
    includeNegativeTests: false,
    includeEdgeCases: false,
    gherkinStyle: 'verbose',
    testTypes: ['functional']
  },
  globalPreferences: {
    preferredModel: 'openai/gemma3-27b',
    maxRetries: 5,
    timeout: 60000
  }
};

describe('useUserRules', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('returns default rules when localStorage is empty', async () => {
    localStorageMock.getItem.mockReturnValue(null);

    const { result } = renderHook(() => useUserRules());

    // Wait for loading to complete
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.userRules).toEqual(result.current.defaultRules);
    expect(localStorageMock.getItem).toHaveBeenCalledWith('katalyst-user-rules');
  });

  it('loads rules from localStorage when available', async () => {
    localStorageMock.getItem.mockReturnValue(JSON.stringify(mockUserRules));

    const { result } = renderHook(() => useUserRules());

    // Wait for loading to complete
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.userRules).toEqual(mockUserRules);
  });

  it('handles corrupted localStorage data gracefully', async () => {
    localStorageMock.getItem.mockReturnValue('invalid json');
    const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const { result } = renderHook(() => useUserRules());

    // Wait for loading to complete
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(result.current.isLoading).toBe(false);
    expect(result.current.userRules).toEqual(result.current.defaultRules);
    expect(consoleSpy).toHaveBeenCalledWith(
      'Failed to load user rules from localStorage:',
      expect.any(Error)
    );

    consoleSpy.mockRestore();
  });

  it('merges partial rules with defaults', async () => {
    const partialRules = {
      userStoryRules: {
        template: 'minimal' as const,
        maxLength: 300
      },
      taskRules: {
        granularity: 'coarse' as const
      }
    };

    localStorageMock.getItem.mockReturnValue(JSON.stringify(partialRules));

    const { result } = renderHook(() => useUserRules());

    // Wait for loading to complete
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(result.current.userRules.userStoryRules.template).toBe('minimal');
    expect(result.current.userRules.userStoryRules.maxLength).toBe(300);
    expect(result.current.userRules.userStoryRules.includeDefinitionOfDone).toBe(true); // from defaults
    expect(result.current.userRules.taskRules.granularity).toBe('coarse');
    expect(result.current.userRules.taskRules.estimationFormat).toBe('story-points'); // from defaults
  });

  it('saves rules to localStorage', async () => {
    localStorageMock.getItem.mockReturnValue(null);

    const { result } = renderHook(() => useUserRules());

    // Wait for loading to complete
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    await act(async () => {
      result.current.saveUserRules(mockUserRules);
    });

    expect(localStorageMock.setItem).toHaveBeenCalledWith(
      'katalyst-user-rules',
      JSON.stringify(mockUserRules)
    );
    expect(result.current.userRules).toEqual(mockUserRules);
  });

  it('handles save errors gracefully', async () => {
    localStorageMock.getItem.mockReturnValue(null);
    localStorageMock.setItem.mockImplementation(() => {
      throw new Error('Storage quota exceeded');
    });
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { result } = renderHook(() => useUserRules());

    // Wait for loading to complete
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    await expect(async () => {
      await act(async () => {
        result.current.saveUserRules(mockUserRules);
      });
    }).rejects.toThrow('Failed to save configuration');

    expect(consoleSpy).toHaveBeenCalledWith(
      'Failed to save user rules to localStorage:',
      expect.any(Error)
    );

    consoleSpy.mockRestore();
  });

  it('resets to defaults', async () => {
    localStorageMock.getItem.mockReturnValue(JSON.stringify(mockUserRules));

    const { result } = renderHook(() => useUserRules());

    // Wait for loading to complete
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    expect(result.current.userRules).toEqual(mockUserRules);

    await act(async () => {
      result.current.resetToDefaults();
    });

    expect(localStorageMock.removeItem).toHaveBeenCalledWith('katalyst-user-rules');
    expect(result.current.userRules).toEqual(result.current.defaultRules);
  });

  it('clears rules', async () => {
    localStorageMock.getItem.mockReturnValue(JSON.stringify(mockUserRules));

    const { result } = renderHook(() => useUserRules());

    // Wait for loading to complete
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    await act(async () => {
      result.current.clearRules();
    });

    expect(localStorageMock.removeItem).toHaveBeenCalledWith('katalyst-user-rules');
    expect(result.current.userRules).toEqual(result.current.defaultRules);
  });

  it('handles reset errors gracefully', async () => {
    localStorageMock.getItem.mockReturnValue(null);
    localStorageMock.removeItem.mockImplementation(() => {
      throw new Error('Failed to remove item');
    });
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { result } = renderHook(() => useUserRules());

    // Wait for loading to complete
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });

    await expect(async () => {
      await act(async () => {
        result.current.resetToDefaults();
      });
    }).rejects.toThrow('Failed to reset configuration');

    expect(consoleSpy).toHaveBeenCalledWith(
      'Failed to reset user rules:',
      expect.any(Error)
    );

    consoleSpy.mockRestore();
  });
});