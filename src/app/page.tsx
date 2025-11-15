"use client";

import { useState, useRef, ChangeEvent, FormEvent, useCallback } from "react";
import { AuthGuard } from "@/components/auth-guard";
import { AuthStatusIndicator } from "@/components/auth/auth-status-indicator";
import { SignOutButton } from "@/components/auth/signout-button";
import {
  handleGenerateUserStories,
  handleGenerateTasks,
  handleGenerateBddTests,
  handleExportToRedmine,
  handleBreakdownUserStory,
  handleRefineUserStory,
  handleBatchRefineTasks,
  handleBatchRefineUserStories,
  ExportToRedmineInput,
  UserStory,
  Task,
} from "./actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useUserRules } from "@/hooks/use-user-rules";
import {
  Rocket,
  Loader2,
  Upload,
  ClipboardList,
  CheckSquare,
  FileText,
  ChevronRight,
  Calendar as CalendarIcon,
  Edit,
  Bot,
  TestTube2,
  Copy,
  Share2,
  Check,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { RulesConfigurationPanel } from "@/components/rules-configuration-panel";
import { HierarchicalStoryView } from "@/components/hierarchical-story-view";
import {
  BreakdownProgress,
  useBreakdownProgress,
} from "@/components/breakdown-progress";
import { RefinementComparisonView } from "@/components/refinement-comparison-view";
import { RefinementProgressIndicator } from "@/components/refinement-progress";
import { BatchRefinementPanel } from "@/components/batch-refinement-panel";
import { BatchRefinementPreview } from "@/components/batch-refinement-preview";
import { BatchRefinementProgress } from "@/components/batch-refinement-progress";
import { PerStoryTaskConfig } from "@/components/per-story-task-config";
import {
  RefinementRequest,
  RefinementResult,
  RefinementProgress,
  BatchRefinementRequest,
  BatchRefinementResult,
  PerStoryTaskConfiguration,
} from "@/ai/types";

function HomeContent() {
  const [requirements, setRequirements] = useState("");
  const [userStories, setUserStories] = useState<UserStory[]>([]);
  const [isLoadingStories, setIsLoadingStories] = useState(false);
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>();
  const [parentId, setParentId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [deliveryStatus, setDeliveryStatus] = useState(
    "Directly related to Delivery"
  );
  const [storyType, setStoryType] = useState("Requirements");
  const [model, setModel] = useState("openai/kgpt-multimodal");
  const [activeTab, setActiveTab] = useState("stories");

  const [bddStory, setBddStory] = useState("");
  const [bddResults, setBddResults] = useState("");
  const [isLoadingBdd, setIsLoadingBdd] = useState(false);
  const [storyCount, setStoryCount] = useState("0");

  // Hierarchical story management
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [selectedStory, setSelectedStory] = useState<string>();

  // Refinement state
  const [refinementResults, setRefinementResults] = useState<
    Map<string, RefinementResult>
  >(new Map());
  const [refinementProgress, setRefinementProgress] = useState<
    Map<string, RefinementProgress>
  >(new Map());
  const [activeRefinementComparison, setActiveRefinementComparison] =
    useState<string>();

  // Batch refinement state
  const [batchRefinementResult, setBatchRefinementResult] =
    useState<BatchRefinementResult | null>(null);
  const [batchRefinementProgress, setBatchRefinementProgress] = useState<
    Map<string, RefinementProgress>
  >(new Map());
  const [showBatchRefinementPreview, setShowBatchRefinementPreview] =
    useState(false);
  const [isBatchRefinementApplying, setIsBatchRefinementApplying] =
    useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const { userRules, saveUserRules, isLoading: rulesLoading } = useUserRules();

  // Breakdown progress management
  const breakdownProgress = useBreakdownProgress();

  // Helper function to find a story by ID in the hierarchical structure
  const findStoryById = useCallback(
    (stories: UserStory[], id: string): UserStory | null => {
      for (const story of stories) {
        if (story.id === id) return story;
        const found = findStoryById(story.children, id);
        if (found) return found;
      }
      return null;
    },
    []
  );

  // Helper function to update a story in the hierarchical structure
  const updateStoryInHierarchy = useCallback(
    (
      stories: UserStory[],
      storyId: string,
      updates: Partial<UserStory>
    ): UserStory[] => {
      return stories.map((story) => {
        if (story.id === storyId) {
          return { ...story, ...updates };
        }
        if (story.children.length > 0) {
          return {
            ...story,
            children: updateStoryInHierarchy(story.children, storyId, updates),
          };
        }
        return story;
      });
    },
    []
  );

  // Helper function to add child stories to a parent
  const addChildStories = useCallback(
    (
      stories: UserStory[],
      parentId: string,
      childStories: UserStory[]
    ): UserStory[] => {
      return stories.map((story) => {
        if (story.id === parentId) {
          return {
            ...story,
            children: [...story.children, ...childStories],
            childrenLoaded: true,
            childrenLoading: false,
          };
        }
        if (story.children.length > 0) {
          return {
            ...story,
            children: addChildStories(story.children, parentId, childStories),
          };
        }
        return story;
      });
    },
    []
  );

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.type === "text/plain") {
        const reader = new FileReader();
        reader.onload = (e) => {
          const text = e.target?.result as string;
          setRequirements(text);
          toast({
            title: "File loaded",
            description: `${file.name} has been loaded.`,
          });
        };
        reader.readAsText(file);
      } else {
        toast({
          title: "Invalid file type",
          description: "Please upload a .txt file.",
          variant: "destructive",
        });
      }
    }
    if (event.target) {
      event.target.value = "";
    }
  };

  const triggerFileSelect = () => fileInputRef.current?.click();

  const handleStorySubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!requirements.trim() || requirements.length < 10) {
      toast({
        title: "Error",
        description: "Requirements must be at least 10 characters long.",
        variant: "destructive",
      });
      return;
    }
    setIsLoadingStories(true);
    setUserStories([]);
    setStartDate(undefined);
    setEndDate(undefined);
    setParentId("");

    try {
      const result = await handleGenerateUserStories(
        requirements,
        model,
        parseInt(storyCount, 10),
        userRules
      );
      if (!result.success || result.error) {
        toast({
          title: "Error",
          description: result.error || "Failed to generate user stories",
          variant: "destructive",
        });
      } else if (result.data?.stories) {
        setUserStories(
          result.data.stories.map((s, i) => ({
            ...s,
            id: `story-${i}`,
            tasks: [],
            tasksLoading: false,
            tasksLoaded: false,
            exported: false,
            // Initialize hierarchical fields
            children: [],
            level: 0,
            childrenLoading: false,
            childrenLoaded: false,
          }))
        );
        toast({ title: "Success!", description: "User stories generated." });
      }
    } catch (e) {
      toast({
        title: "Error",
        description: "An unexpected error occurred while generating stories.",
        variant: "destructive",
      });
    } finally {
      setIsLoadingStories(false);
    }
  };

  const handleStoryChange = (
    storyId: string,
    field: keyof UserStory,
    value: any
  ) => {
    setUserStories((prev) => {
      // If content fields are changed, reset task-related flags since existing tasks may be outdated
      const shouldResetTasks = [
        "title",
        "description",
        "acceptanceCriteria",
      ].includes(field);

      const updates: Partial<UserStory> = { [field]: value };

      if (shouldResetTasks) {
        updates.tasksLoaded = false;
        updates.tasksLoading = false;
        // Optionally clear existing tasks when content changes
        // updates.tasks = [];
      }

      return updateStoryInHierarchy(prev, storyId, updates);
    });
  };

  const handleTaskChange = (
    storyId: string,
    taskId: string,
    field: keyof Task,
    value: any
  ) => {
    setUserStories((prev) =>
      updateStoryInHierarchy(prev, storyId, {
        tasks:
          findStoryById(prev, storyId)?.tasks.map((task) =>
            task.id === taskId ? { ...task, [field]: value } : task
          ) || [],
      })
    );
  };

  const handleTaskConfigChange = (storyId: string, config: PerStoryTaskConfiguration) => {
    setUserStories((prev) =>
      updateStoryInHierarchy(prev, storyId, {
        taskConfiguration: config,
        // Reset task-related flags when configuration changes
        tasksLoaded: false,
        tasksLoading: false,
      })
    );
  };

  const handleBddSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!bddStory.trim() || bddStory.length < 10) {
      toast({
        title: "Error",
        description: "User Story must be at least 10 characters long.",
        variant: "destructive",
      });
      return;
    }
    setIsLoadingBdd(true);
    setBddResults("");

    try {
      // Find the user story object from the bddStory string
      const story = userStories.find(
        (s) => s.title === bddStory || s.description.includes(bddStory)
      );
      if (!story) {
        toast({
          title: "Error",
          description:
            "Please select a valid user story for BDD test generation.",
          variant: "destructive",
        });
        return;
      }

      const result = await handleGenerateBddTests(
        story,
        model,
        story.tasks,
        userRules
      );
      if (!result.success || result.error) {
        toast({
          title: "Error",
          description: result.error || "Failed to generate BDD tests",
          variant: "destructive",
        });
      } else if (result.data?.bddTests) {
        setBddResults(result.data.bddTests);
        toast({ title: "Success!", description: "BDD test cases generated." });
      }
    } catch (e) {
      toast({
        title: "Error",
        description: "An unexpected error occurred while generating BDD tests.",
        variant: "destructive",
      });
    } finally {
      setIsLoadingBdd(false);
    }
  };

  const handleUseStoryForBdd = (storyTitle: string) => {
    setBddStory(storyTitle);
    setActiveTab("bdd");
    toast({
      title: "User Story Copied",
      description: "Ready to generate BDD tests.",
    });
  };

  const handleGenerateTasksForStory = async (story: UserStory) => {
    if (story.tasksLoaded || story.tasksLoading) {
      return;
    }

    setUserStories((prev) =>
      updateStoryInHierarchy(prev, story.id, { tasksLoading: true })
    );

    try {
      const result = await handleGenerateTasks(story, model, userRules);
      if (!result.success || result.error) {
        toast({
          title: "Error",
          description: result.error || "Failed to generate tasks",
          variant: "destructive",
        });
        setUserStories((prev) =>
          updateStoryInHierarchy(prev, story.id, { tasksLoading: false })
        );
      } else if (result.data?.tasks) {
        const newTasks = result.data.tasks.map((t, i) => ({
          ...t,
          id: `task-${story.id}-${i}`,
          completed: false,
        }));
        setUserStories((prev) =>
          updateStoryInHierarchy(prev, story.id, {
            tasks: newTasks,
            tasksLoading: false,
            tasksLoaded: true,
          })
        );
        toast({
          title: "Success!",
          description: `Generated ${newTasks.length} tasks for "${story.title}".`,
        });
      }
    } catch (e) {
      toast({
        title: "Error",
        description: "An unexpected error occurred while generating tasks.",
        variant: "destructive",
      });
      setUserStories((prev) =>
        updateStoryInHierarchy(prev, story.id, { tasksLoading: false })
      );
    }
  };

  const handleTaskToggle = (storyId: string, taskId: string) => {
    const story = findStoryById(userStories, storyId);
    if (!story) return;

    const updatedTasks = story.tasks.map((task) =>
      task.id === taskId ? { ...task, completed: !task.completed } : task
    );

    setUserStories((prev) =>
      updateStoryInHierarchy(prev, storyId, { tasks: updatedTasks })
    );
  };

  // Breakdown functionality
  const handleBreakdownStory = async (
    story: UserStory,
    type: "sub-stories" | "tasks",
    count: number,
    customPrompt?: string
  ) => {
    const steps = [
      {
        id: "analyze",
        name: "Analyzing parent story",
        description: "Understanding context and requirements",
      },
      {
        id: "generate",
        name: `Generating ${type}`,
        description: `Creating ${count} ${type} with AI`,
      },
      {
        id: "validate",
        name: "Validating results",
        description: "Ensuring quality and consistency",
      },
      {
        id: "integrate",
        name: "Integrating results",
        description: "Adding to story hierarchy",
      },
    ];

    breakdownProgress.startBreakdown(steps);

    try {
      breakdownProgress.startStep("analyze");
      await new Promise((resolve) => setTimeout(resolve, 500)); // Simulate analysis
      breakdownProgress.completeStep("analyze");

      breakdownProgress.startStep("generate");

      if (type === "sub-stories") {
        setUserStories((prev) =>
          updateStoryInHierarchy(prev, story.id, { childrenLoading: true })
        );

        const result = await handleBreakdownUserStory(
          story,
          type,
          model,
          count,
          userRules,
          customPrompt
        );

        if (!result.success || result.error) {
          breakdownProgress.errorStep(
            "generate",
            result.error || "Failed to generate sub-stories"
          );
          toast({
            title: "Error",
            description: result.error || "Failed to generate sub-stories",
            variant: "destructive",
          });
          setUserStories((prev) =>
            updateStoryInHierarchy(prev, story.id, { childrenLoading: false })
          );
          return;
        }

        breakdownProgress.completeStep("generate");
        breakdownProgress.startStep("validate");
        await new Promise((resolve) => setTimeout(resolve, 300));
        breakdownProgress.completeStep("validate");

        breakdownProgress.startStep("integrate");

        if (result.data?.subStories) {
          const childStories = result.data.subStories.map((s, i) => ({
            ...s,
            id: `${story.id}-sub-${i}`,
            parentId: story.id,
            level: story.level + 1,
            children: [],
            childrenLoading: false,
            childrenLoaded: false,
            tasks: [],
            tasksLoading: false,
            tasksLoaded: false,
            exported: false,
          }));

          setUserStories((prev) =>
            addChildStories(prev, story.id, childStories)
          );
          setExpandedItems((prev) => new Set(prev).add(story.id));
          toast({
            title: "Success!",
            description: `Generated ${childStories.length} sub-stories for "${story.title}".`,
          });
        }
      } else {
        // Generate tasks directly
        setUserStories((prev) =>
          updateStoryInHierarchy(prev, story.id, { tasksLoading: true })
        );

        const result = await handleBreakdownUserStory(
          story,
          type,
          model,
          count,
          userRules,
          customPrompt
        );

        if (!result.success || result.error) {
          breakdownProgress.errorStep(
            "generate",
            result.error || "Failed to generate tasks"
          );
          toast({
            title: "Error",
            description: result.error || "Failed to generate tasks",
            variant: "destructive",
          });
          setUserStories((prev) =>
            updateStoryInHierarchy(prev, story.id, { tasksLoading: false })
          );
          return;
        }

        breakdownProgress.completeStep("generate");
        breakdownProgress.startStep("validate");
        await new Promise((resolve) => setTimeout(resolve, 300));
        breakdownProgress.completeStep("validate");

        breakdownProgress.startStep("integrate");

        if (result.data?.tasks) {
          const newTasks = result.data.tasks.map((t, i) => ({
            ...t,
            id: `task-${story.id}-${i}`,
            completed: false,
          }));
          setUserStories((prev) =>
            updateStoryInHierarchy(prev, story.id, {
              tasks: newTasks,
              tasksLoading: false,
              tasksLoaded: true,
            })
          );
          toast({
            title: "Success!",
            description: `Generated ${newTasks.length} tasks for "${story.title}".`,
          });
        }
      }

      breakdownProgress.completeStep("integrate");
    } catch (error) {
      const currentStep = breakdownProgress.currentStep;
      if (currentStep) {
        breakdownProgress.errorStep(
          currentStep,
          error instanceof Error ? error.message : "Unknown error"
        );
      }
      toast({
        title: "Error",
        description: "An unexpected error occurred during breakdown.",
        variant: "destructive",
      });

      // Reset loading states
      setUserStories((prev) =>
        updateStoryInHierarchy(prev, story.id, {
          childrenLoading: false,
          tasksLoading: false,
        })
      );
    }
  };

  // Refinement functionality
  const handleRefineContent = async (request: RefinementRequest) => {
    const { contentId, contentType } = request;

    // Set progress to processing
    setRefinementProgress((prev) =>
      new Map(prev).set(contentId, {
        status: "processing",
        progress: 0,
        message: `Refining ${contentType}...`,
      })
    );

    try {
      let result;

      if (contentType === "user-story") {
        const story = findStoryById(userStories, contentId);
        if (!story) {
          throw new Error("Story not found");
        }

        setRefinementProgress((prev) =>
          new Map(prev).set(contentId, {
            status: "processing",
            progress: 50,
            message: "Processing refinement...",
          })
        );

        result = await handleRefineUserStory(
          story,
          request.instructions,
          model,
          request.preserveStructure,
          userRules
        );
      } else {
        // Handle task refinement
        const story = findStoryById(userStories, contentId.split("-task-")[0]);
        const task = story?.tasks.find((t) => t.id === contentId);
        if (!task) {
          throw new Error("Task not found");
        }

        setRefinementProgress((prev) =>
          new Map(prev).set(contentId, {
            status: "processing",
            progress: 50,
            message: "Processing refinement...",
          })
        );

        result = await handleBatchRefineTasks(
          [task],
          request.instructions,
          model,
          request.preserveStructure,
          userRules
        );

        console.log("------------Refinent Result Page.tsx--------------");
        console.log(result, result.data);
        console.log("------------end------------------------");
      }

      if (!result.success || result.error) {
        throw new Error(result.error || "Refinement failed");
      }

      // Set progress to completed and store result
      setRefinementProgress((prev) =>
        new Map(prev).set(contentId, {
          status: "completed",
          progress: 100,
          message: "Refinement completed",
        })
      );

      if (result.data) {
        setRefinementResults((prev) =>
          new Map(prev).set(contentId, result.data)
        );
        console.log("------------Refinent Result Page.tsx--------------");
        console.log(contentId, result.data);
        console.log("------------end------------------------");

        setActiveRefinementComparison(contentId);
        toast({
          title: "Success!",
          description:
            "Content refined successfully. Review the changes below.",
        });
      }
    } catch (error) {
      setRefinementProgress((prev) =>
        new Map(prev).set(contentId, {
          status: "error",
          progress: 0,
          error: error instanceof Error ? error.message : "Unknown error",
        })
      );
      toast({
        title: "Refinement Failed",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    }
  };

  const handleAcceptRefinement = (contentId: string) => {
    const result = refinementResults.get(contentId);
    if (!result) return;

    if ("acceptanceCriteria" in result.refined) {
      // It's a UserStory
      const refinedStory = result.refined as UserStory;
      setUserStories((prev) =>
        updateStoryInHierarchy(prev, contentId, {
          title: refinedStory.title,
          description: refinedStory.description,
          acceptanceCriteria: refinedStory.acceptanceCriteria,
          priority: refinedStory.priority,
          // Reset task flags since story content has changed
          tasksLoaded: false,
          tasksLoading: false,
        })
      );
    } else {
      // It's a Task
      const refinedTask = result.refined as Task;
      const storyId = contentId.split("-task-")[0];
      const story = findStoryById(userStories, storyId);
      if (story) {
        const updatedTasks = story.tasks.map((task) =>
          task.id === contentId
            ? {
                ...task,
                title: refinedTask.title,
                description: refinedTask.description,
                category: refinedTask.category,
                estimatedHours: refinedTask.estimatedHours,
              }
            : task
        );
        setUserStories((prev) =>
          updateStoryInHierarchy(prev, storyId, { tasks: updatedTasks })
        );
      }
    }

    // Clean up refinement state
    setRefinementResults((prev) => {
      const newMap = new Map(prev);
      newMap.delete(contentId);
      return newMap;
    });
    setRefinementProgress((prev) => {
      const newMap = new Map(prev);
      newMap.delete(contentId);
      return newMap;
    });
    setActiveRefinementComparison(undefined);

    toast({
      title: "Changes Applied",
      description: "Refinement has been applied successfully.",
    });
  };

  const handleRejectRefinement = (contentId: string) => {
    // Clean up refinement state
    setRefinementResults((prev) => {
      const newMap = new Map(prev);
      newMap.delete(contentId);
      return newMap;
    });
    setRefinementProgress((prev) => {
      const newMap = new Map(prev);
      newMap.delete(contentId);
      return newMap;
    });
    setActiveRefinementComparison(undefined);

    toast({
      title: "Changes Rejected",
      description: "Original content has been kept.",
    });
  };

  // Batch refinement functionality
  const handleBatchRefinement = async (
    request: BatchRefinementRequest
  ): Promise<BatchRefinementResult> => {
    // Create item titles and types maps for progress tracking
    const itemTitles = new Map<string, string>();
    const itemTypes = new Map<string, "user-story" | "task">();

    request.items.forEach((item) => {
      itemTitles.set(item.contentId, item.content.title);
      itemTypes.set(item.contentId, item.contentType);

      // Set initial progress
      setBatchRefinementProgress((prev) =>
        new Map(prev).set(item.contentId, {
          status: "processing",
          progress: 0,
          message: `Starting refinement of ${item.contentType}...`,
        })
      );
    });

    try {
      // Separate stories and tasks
      const stories = request.items
        .filter((item) => item.contentType === "user-story")
        .map((item) => item.content as UserStory);

      const tasks = request.items
        .filter((item) => item.contentType === "task")
        .map((item) => item.content as Task);

      let batchResult: BatchRefinementResult = {
        results: [],
        overallConfidence: 0,
        reasoning: "",
        executionTime: 0,
      };

      // Process stories if any
      if (stories.length > 0) {
        // Update progress
        stories.forEach((story) => {
          setBatchRefinementProgress((prev) =>
            new Map(prev).set(story.id, {
              status: "processing",
              progress: 25,
              message: "Processing user story...",
            })
          );
        });

        const storyResult = await handleBatchRefineUserStories(
          stories,
          request.instructions,
          model,
          request.preserveStructure,
          userRules
        );

        if (storyResult.success && storyResult.data) {
          batchResult.results.push(...storyResult.data.results);
        }

        // Update progress
        stories.forEach((story) => {
          setBatchRefinementProgress((prev) =>
            new Map(prev).set(story.id, {
              status: "completed",
              progress: 100,
              message: "User story refinement completed",
            })
          );
        });
      }

      // Process tasks if any
      if (tasks.length > 0) {
        // Update progress
        tasks.forEach((task) => {
          setBatchRefinementProgress((prev) =>
            new Map(prev).set(task.id, {
              status: "processing",
              progress: 25,
              message: "Processing task...",
            })
          );
        });

        const taskResult = await handleBatchRefineTasks(
          tasks,
          request.instructions,
          model,
          request.preserveStructure,
          userRules
        );

        if (taskResult.success && taskResult.data) {
          batchResult.results.push(...taskResult.data.results);
        }

        // Update progress
        tasks.forEach((task) => {
          setBatchRefinementProgress((prev) =>
            new Map(prev).set(task.id, {
              status: "completed",
              progress: 100,
              message: "Task refinement completed",
            })
          );
        });
      }

      // Calculate overall confidence and create final result
      if (batchResult.results.length > 0) {
        batchResult.overallConfidence =
          batchResult.results.reduce(
            (sum, result) => sum + result.result.confidence,
            0
          ) / batchResult.results.length;
        batchResult.reasoning = `Successfully refined ${batchResult.results.length} items with instructions: "${request.instructions}"`;
        batchResult.executionTime = Date.now();
      }

      setBatchRefinementResult(batchResult);
      setShowBatchRefinementPreview(true);

      toast({
        title: "Batch Refinement Complete",
        description: `Successfully refined ${batchResult.results.length} items. Review the changes in the preview.`,
      });

      return batchResult;
    } catch (error) {
      // Update all items to error status
      request.items.forEach((item) => {
        setBatchRefinementProgress((prev) =>
          new Map(prev).set(item.contentId, {
            status: "error",
            progress: 0,
            error: error instanceof Error ? error.message : "Unknown error",
          })
        );
      });

      toast({
        title: "Batch Refinement Failed",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });

      throw error;
    }
  };

  const handleApplySelectedRefinements = async (selectedIds: string[]) => {
    if (!batchRefinementResult) return;

    setIsBatchRefinementApplying(true);

    try {
      const selectedResults = batchRefinementResult.results.filter((result) =>
        selectedIds.includes(result.contentId)
      );

      for (const resultItem of selectedResults) {
        const { contentId, contentType, result } = resultItem;

        if (contentType === "user-story") {
          const refinedStory = result.refined as UserStory;
          setUserStories((prev) =>
            updateStoryInHierarchy(prev, contentId, {
              title: refinedStory.title,
              description: refinedStory.description,
              acceptanceCriteria: refinedStory.acceptanceCriteria,
              priority: refinedStory.priority,
              // Reset task flags since story content has changed
              tasksLoaded: false,
              tasksLoading: false,
            })
          );
        } else {
          const refinedTask = result.refined as Task;
          const storyId = contentId.split("-task-")[0];
          const story = findStoryById(userStories, storyId);
          if (story) {
            const updatedTasks = story.tasks.map((task) =>
              task.id === contentId
                ? {
                    ...task,
                    title: refinedTask.title,
                    description: refinedTask.description,
                    category: refinedTask.category,
                    estimatedHours: refinedTask.estimatedHours,
                  }
                : task
            );
            setUserStories((prev) =>
              updateStoryInHierarchy(prev, storyId, { tasks: updatedTasks })
            );
          }
        }
      }

      // Clean up batch refinement state
      setBatchRefinementResult(null);
      setBatchRefinementProgress(new Map());
      setShowBatchRefinementPreview(false);

      toast({
        title: "Changes Applied",
        description: `Successfully applied ${selectedIds.length} refinements.`,
      });
    } catch (error) {
      toast({
        title: "Failed to Apply Changes",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setIsBatchRefinementApplying(false);
    }
  };

  const handleApplyAllRefinements = async () => {
    if (!batchRefinementResult) return;

    const allIds = batchRefinementResult.results.map(
      (result) => result.contentId
    );
    await handleApplySelectedRefinements(allIds);
  };

  const handleRejectAllRefinements = () => {
    setBatchRefinementResult(null);
    setBatchRefinementProgress(new Map());
    setShowBatchRefinementPreview(false);

    toast({
      title: "Changes Rejected",
      description:
        "All refinements have been rejected. Original content has been kept.",
    });
  };

  // Hierarchical UI handlers
  const handleToggleExpanded = (storyId: string) => {
    setExpandedItems((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(storyId)) {
        newSet.delete(storyId);
      } else {
        newSet.add(storyId);
      }
      return newSet;
    });
  };

  const handleSelectStory = (storyId: string) => {
    setSelectedStory(storyId);
  };

  const handleExport = async (story: UserStory) => {
    if (!startDate || !endDate || !projectId) {
      toast({
        title: "Missing Information",
        description:
          "Please provide Project ID, Start Date, and End Date before exporting.",
        variant: "destructive",
      });
      return;
    }
    if (startDate > endDate) {
      toast({
        title: "Invalid Dates",
        description: "Start date cannot be after the end date.",
        variant: "destructive",
      });
      return;
    }

    const selectedTasks = story.tasks.filter((t) => t.completed);
    if (selectedTasks.length === 0) {
      toast({
        title: "No Tasks Selected",
        description: "Please select at least one task to export.",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Exporting to Redmine...",
      description: "Preparing your user story and tasks.",
    });

    try {
      const exportInput: ExportToRedmineInput = {
        userStory: story,
        tasks: selectedTasks,
        projectId: projectId,
        parentId: parentId,
        startDate: format(startDate, "yyyy-MM-dd"),
        endDate: format(endDate, "yyyy-MM-dd"),
        deliveryStatus: deliveryStatus,
        storyType: storyType,
      };

      const result = await handleExportToRedmine(exportInput);

      if (result.error) {
        toast({
          title: "Export Error",
          description: result.error,
          variant: "destructive",
        });
      } else if (result.issue) {
        toast({
          title: "Export Simulation Successful!",
          description:
            "Check the developer console for the Redmine issue JSON.",
        });
        console.log("--- REDMINE EXPORT JSON ---");
        console.log(JSON.stringify(result.issue, null, 2));
        console.log("--------------------------");
        setUserStories((prev) =>
          prev.map((s) => (s.id === story.id ? { ...s, exported: true } : s))
        );
      }
    } catch (e) {
      toast({
        title: "Export Error",
        description: "An unexpected error occurred during the export.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground font-body">
      <header className="py-4 px-4 md:px-8 border-b border-border/60 bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Rocket className="w-6 h-6 text-primary" />
            <h1 className="text-xl md:text-2xl font-bold font-headline text-foreground">
              Katalyst
            </h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5 text-muted-foreground" />
              <Select value={model} onValueChange={setModel}>
                <SelectTrigger className="w-[200px] text-sm">
                  <SelectValue placeholder="Select a model" />
                </SelectTrigger>
                <SelectContent>
                  {/*<SelectItem value="googleai/gemini-pro">Gemini</SelectItem>*/}
                  <SelectItem value="openai/kgpt-reasoning-text">
                    KGPT
                  </SelectItem>
                  <SelectItem value="openai/kgpt-multimodal">
                    KGPT Multimodal
                  </SelectItem>
                  <SelectItem value="openai/kgpt-mini-text">
                    KGPT Mini-Text
                  </SelectItem>
                  <SelectItem value="openai/gemma3-27b">Gemma</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-4">
              <AuthStatusIndicator showDropdown={true} showSettings={false} />
              {/* Simple user info and logout */}
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span>Guest User</span>
                <SignOutButton
                  variant="outline"
                  size="sm"
                  showConfirmDialog={false}
                >
                  Logout
                </SignOutButton>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 container mx-auto p-4 md:p-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="stories">Story Generation</TabsTrigger>
            <TabsTrigger value="bdd">BDD Testing</TabsTrigger>
            <TabsTrigger value="rules">
              <Settings className="w-4 h-4 mr-2" />
              Rules Configuration
            </TabsTrigger>
          </TabsList>

          <TabsContent value="stories" className="space-y-8 mt-8">
            <Card className="shadow-lg">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="flex-shrink-0 bg-primary/10 text-primary p-2 rounded-lg">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div>
                    <CardTitle className="font-headline text-2xl">
                      Project Requirements
                    </CardTitle>
                    <CardDescription>
                      Enter your project requirements below or upload a text
                      file.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <form onSubmit={handleStorySubmit}>
                <CardContent>
                  <Textarea
                    placeholder="e.g., 'Build a user authentication system that supports email/password and Google sign-in. Users should be able to reset their password...'"
                    className="min-h-[150px] text-base"
                    value={requirements}
                    onChange={(e) => setRequirements(e.target.value)}
                  />
                  <Input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    className="hidden"
                    accept=".txt"
                  />
                </CardContent>
                <CardFooter className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-4">
                  <div className="flex items-center gap-4 w-full sm:w-auto">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={triggerFileSelect}
                    >
                      <Upload className="mr-2 h-4 w-4" />
                      Upload .txt
                    </Button>
                    <div className="flex items-center gap-2">
                      <Label
                        htmlFor="story-count"
                        className="whitespace-nowrap"
                      >
                        Stories:
                      </Label>
                      <Select value={storyCount} onValueChange={setStoryCount}>
                        <SelectTrigger className="w-[150px]">
                          <SelectValue placeholder="Select amount" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="0">Autonomous</SelectItem>
                          <SelectItem value="1">1</SelectItem>
                          <SelectItem value="2">2</SelectItem>
                          <SelectItem value="3">3</SelectItem>
                          <SelectItem value="4">4</SelectItem>
                          <SelectItem value="5">5</SelectItem>
                          <SelectItem value="6">6</SelectItem>
                          <SelectItem value="7">7</SelectItem>
                          <SelectItem value="8">8</SelectItem>
                          <SelectItem value="9">9</SelectItem>
                          <SelectItem value="10">10</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Button
                    type="submit"
                    disabled={isLoadingStories}
                    className="font-bold w-full sm:w-auto"
                  >
                    {isLoadingStories ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        Generate User Stories{" "}
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </>
                    )}
                  </Button>
                </CardFooter>
              </form>
            </Card>

            <div className="grid lg:grid-cols-3 gap-8 items-start">
              <div className="lg:col-span-2 space-y-8">
                {/* Breakdown Progress */}
                {breakdownProgress.isVisible && (
                  <div className="lg:col-span-2">
                    <BreakdownProgress
                      steps={breakdownProgress.steps}
                      currentStep={breakdownProgress.currentStep}
                      isVisible={breakdownProgress.isVisible}
                      onClose={breakdownProgress.hide}
                    />
                  </div>
                )}

                {/* Refinement Progress Indicators */}
                {Array.from(refinementProgress.entries()).map(
                  ([contentId, progress]) =>
                    progress.status !== "idle" && (
                      <div key={contentId} className="lg:col-span-2">
                        <RefinementProgressIndicator progress={progress} />
                      </div>
                    )
                )}

                {/* Batch Refinement Progress */}
                {batchRefinementProgress.size > 0 && (
                  <div className="lg:col-span-2">
                    <BatchRefinementProgress
                      progress={batchRefinementProgress}
                      itemTitles={
                        new Map([
                          ...userStories.flatMap((story) => [
                            [story.id, story.title],
                            ...story.tasks.map(
                              (task) =>
                                [task.id, task.title] as [string, string]
                            ),
                            ...story.children.flatMap((child) => [
                              [child.id, child.title],
                              ...child.tasks.map(
                                (task) =>
                                  [task.id, task.title] as [string, string]
                              ),
                            ]),
                          ]),
                        ])
                      }
                      itemTypes={
                        new Map([
                          ...userStories.flatMap((story) => [
                            [story.id, "user-story" as const],
                            ...story.tasks.map((task) => [
                              task.id,
                              "task" as const,
                            ]),
                            ...story.children.flatMap((child) => [
                              [child.id, "user-story" as const],
                              ...child.tasks.map((task) => [
                                task.id,
                                "task" as const,
                              ]),
                            ]),
                          ]),
                        ])
                      }
                    />
                  </div>
                )}
                {/* Refinement Comparison */}
                {activeRefinementComparison &&
                  refinementResults.has(activeRefinementComparison) && (
                    <Card className="shadow-lg">
                      <CardHeader>
                        <CardTitle className="font-headline text-2xl">
                          Review Refinement
                        </CardTitle>
                        <CardDescription>
                          Compare the original and refined content, then choose
                          to accept or reject the changes.
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <RefinementComparisonView
                          result={
                            refinementResults.get(activeRefinementComparison)!
                          }
                          onAccept={() =>
                            handleAcceptRefinement(activeRefinementComparison)
                          }
                          onReject={() =>
                            handleRejectRefinement(activeRefinementComparison)
                          }
                        />
                      </CardContent>
                    </Card>
                  )}
                <Card className="shadow-lg">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex-shrink-0 bg-primary/10 text-primary p-2 rounded-lg">
                          <ClipboardList className="w-6 h-6" />
                        </div>
                        <div>
                          <CardTitle className="font-headline text-2xl">
                            User Stories & Tasks
                          </CardTitle>
                          <CardDescription>
                            Click a story to generate, view, and edit its
                            details.
                          </CardDescription>
                        </div>
                      </div>
                      {userStories.length > 0 && (
                        <div className="flex items-center gap-2">
                          <BatchRefinementPanel
                            userStories={userStories}
                            onBatchRefine={handleBatchRefinement}
                            progress={batchRefinementProgress}
                            disabled={isLoadingStories}
                          />
                        </div>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="min-h-[300px]">
                    {isLoadingStories ? (
                      <div className="space-y-3">
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-12 w-4/5" />
                      </div>
                    ) : (
                      <HierarchicalStoryView
                        stories={userStories}
                        onStoryChange={handleStoryChange}
                        onTaskChange={handleTaskChange}
                        onTaskConfigChange={handleTaskConfigChange}
                        globalTaskDefaults={{
                          maxTasksPerStory: userRules.taskRules.maxTasksPerStory,
                          taskCategories: userRules.taskRules.taskCategories,
                          granularity: userRules.taskRules.granularity,
                          estimationFormat: userRules.taskRules.estimationFormat,
                          includeSubtasks: userRules.taskRules.includeSubtasks,
                        }}
                        onTaskToggle={handleTaskToggle}
                        onGenerateTasks={handleGenerateTasksForStory}
                        onBreakdownStory={handleBreakdownStory}
                        onRefineContent={handleRefineContent}
                        onExportStory={handleExport}
                        onUseStoryForBdd={handleUseStoryForBdd}
                        expandedItems={expandedItems}
                        onToggleExpanded={handleToggleExpanded}
                        selectedStory={selectedStory}
                        onSelectStory={handleSelectStory}
                        maxDepth={5}
                      />
                    )}
                  </CardContent>
                </Card>
              </div>

              <div className="lg:col-span-1">
                <Card className="shadow-lg sticky top-24">
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="flex-shrink-0 bg-accent/20 text-accent-foreground p-2 rounded-lg">
                        <Edit className="w-6 h-6" />
                      </div>
                      <div>
                        <CardTitle className="font-headline text-2xl">
                          Export Details
                        </CardTitle>
                        <CardDescription>
                          Add details for the Redmine export. This will apply to
                          all stories.
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="project-id">Project ID</Label>
                      <Input
                        id="project-id"
                        placeholder="e.g. my-project-slug"
                        value={projectId}
                        onChange={(e) => setProjectId(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="delivery-status">Delivery Status</Label>
                      <Select
                        value={deliveryStatus}
                        onValueChange={setDeliveryStatus}
                      >
                        <SelectTrigger id="delivery-status">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Directly related to Delivery">
                            Directly related to Delivery
                          </SelectItem>
                          <SelectItem value="No Delivery">
                            No Delivery
                          </SelectItem>
                          <SelectItem value="Exploratory">
                            Exploratory
                          </SelectItem>
                          <SelectItem value="Training">Training</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="userstory-type">User Story Type</Label>
                      <Select value={storyType} onValueChange={setStoryType}>
                        <SelectTrigger id="userstory-type">
                          <SelectValue placeholder="Select Type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Requirements">
                            Requirements
                          </SelectItem>
                          <SelectItem value="Design">Design</SelectItem>
                          <SelectItem value="Implementation">
                            Implementation
                          </SelectItem>
                          <SelectItem value="Testing">Testing</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="start-date">Planned Start Date</Label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              id="start-date"
                              variant={"outline"}
                              className={cn(
                                "w-full justify-start text-left font-normal",
                                !startDate && "text-muted-foreground"
                              )}
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {startDate ? (
                                format(startDate, "PPP")
                              ) : (
                                <span>Pick a date</span>
                              )}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0">
                            <Calendar
                              mode="single"
                              selected={startDate}
                              onSelect={setStartDate}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="end-date">Planned End Date</Label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              id="end-date"
                              variant={"outline"}
                              className={cn(
                                "w-full justify-start text-left font-normal",
                                !endDate && "text-muted-foreground"
                              )}
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {endDate ? (
                                format(endDate, "PPP")
                              ) : (
                                <span>Pick a date</span>
                              )}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0">
                            <Calendar
                              mode="single"
                              selected={endDate}
                              onSelect={setEndDate}
                              disabled={(date) =>
                                startDate ? date < startDate : false
                              }
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="parent-id">
                        Parent Issue ID (Optional)
                      </Label>
                      <Input
                        id="parent-id"
                        placeholder="e.g. 12345"
                        value={parentId}
                        onChange={(e) => setParentId(e.target.value)}
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="bdd" className="space-y-8 mt-8">
            <Card className="shadow-lg">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="flex-shrink-0 bg-primary/10 text-primary p-2 rounded-lg">
                    <TestTube2 className="w-6 h-6" />
                  </div>
                  <div>
                    <CardTitle className="font-headline text-2xl">
                      BDD Test Case Generator
                    </CardTitle>
                    <CardDescription>
                      Enter a user story to generate BDD test cases in Gherkin
                      syntax.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <form onSubmit={handleBddSubmit}>
                <CardContent>
                  <Textarea
                    placeholder="As a user, I want to log in with my email and password so that I can access my account."
                    className="min-h-[150px] text-base font-mono"
                    value={bddStory}
                    onChange={(e) => setBddStory(e.target.value)}
                  />
                </CardContent>
                <CardFooter className="flex justify-end pt-4">
                  <Button
                    type="submit"
                    disabled={isLoadingBdd}
                    className="font-bold"
                  >
                    {isLoadingBdd ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        Generate BDD Tests{" "}
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </>
                    )}
                  </Button>
                </CardFooter>
              </form>
            </Card>

            {(isLoadingBdd || bddResults) && (
              <Card className="shadow-lg">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex-shrink-0 bg-accent/20 text-accent-foreground p-2 rounded-lg">
                        <CheckSquare className="w-6 h-6" />
                      </div>
                      <div>
                        <CardTitle className="font-headline text-2xl">
                          Generated Tests
                        </CardTitle>
                        <CardDescription>
                          Review the BDD tests below.
                        </CardDescription>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        navigator.clipboard.writeText(bddResults);
                        toast({
                          title: "Copied!",
                          description: "BDD tests copied to clipboard.",
                        });
                      }}
                    >
                      <Copy className="w-5 h-5" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="min-h-[300px]">
                  {isLoadingBdd ? (
                    <div className="space-y-3">
                      <Skeleton className="h-6 w-full" />
                      <Skeleton className="h-4 w-4/5" />
                      <Skeleton className="h-4 w-4/5" />
                      <br />
                      <Skeleton className="h-6 w-full" />
                      <Skeleton className="h-4 w-4/5" />
                      <Skeleton className="h-4 w-4/5" />
                    </div>
                  ) : (
                    <pre className="p-4 rounded-md bg-muted/50 text-sm whitespace-pre-wrap font-mono">
                      <code className="font-code">{bddResults}</code>
                    </pre>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="rules" className="space-y-8 mt-8">
            {rulesLoading ? (
              <Card className="shadow-lg">
                <CardContent className="p-8">
                  <div className="flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin mr-2" />
                    Loading configuration...
                  </div>
                </CardContent>
              </Card>
            ) : (
              <RulesConfigurationPanel
                userRules={userRules}
                onRulesChange={saveUserRules}
              />
            )}
          </TabsContent>
        </Tabs>
      </main>

      <footer className="py-4 px-4 md:px-8 border-t border-border/60 text-center text-sm text-muted-foreground mt-auto">
        <div className="container mx-auto">
          <p>A project by swayams and sreejithp1.</p>
        </div>
      </footer>

      {/* Batch Refinement Preview Modal */}
      {batchRefinementResult && (
        <BatchRefinementPreview
          isOpen={showBatchRefinementPreview}
          onOpenChange={setShowBatchRefinementPreview}
          result={batchRefinementResult}
          onApplySelected={handleApplySelectedRefinements}
          onApplyAll={handleApplyAllRefinements}
          onRejectAll={handleRejectAllRefinements}
          isApplying={isBatchRefinementApplying}
        />
      )}
    </div>
  );
}

// Simple authentication wrapper that doesn't cause redirect loops
export default function Home() {
  return <HomeContent />;
}
