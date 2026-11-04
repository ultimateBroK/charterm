/**
 * Programmatic Tool Calling (PTC) Engine.
 * Adapted from DeepSeek Harness (`packages/workflow/workflow-ptc`).
 *
 * Replaces high-latency multi-step LLM tool round-trips with a single-turn
 * orchestrated batch execution engine running parallel server-side tasks.
 */

export type PtcToolHandler<TInput = unknown, TOutput = unknown> = (
  input: TInput,
  context?: Record<string, unknown>,
) => Promise<TOutput>;

export interface PtcStepDescriptor<TInput = unknown> {
  id: string;
  tool: string;
  input: TInput;
  condition?: (allOutputs: Map<string, unknown>) => boolean;
}

export interface PtcWorkflowDescriptor {
  name: string;
  concurrency?: number;
  timeoutMs?: number;
  steps: PtcStepDescriptor[];
}

export interface PtcStepResult {
  stepId: string;
  tool: string;
  status: "success" | "error" | "skipped";
  output?: unknown;
  error?: string;
  durationMs: number;
}

export interface PtcWorkflowResult {
  workflowName: string;
  totalDurationMs: number;
  stepResults: PtcStepResult[];
  outputs: Map<string, unknown>;
  successCount: number;
  errorCount: number;
}

/**
 * Sandboxed PTC Workflow Runner
 */
export class PtcRunner {
  private toolRegistry = new Map<string, PtcToolHandler>();

  constructor(tools?: Record<string, PtcToolHandler>) {
    if (tools) {
      for (const [name, handler] of Object.entries(tools)) {
        this.registerTool(name, handler);
      }
    }
  }

  public registerTool(name: string, handler: PtcToolHandler): void {
    this.toolRegistry.set(name, handler);
  }

  public hasTool(name: string): boolean {
    return this.toolRegistry.has(name);
  }

  /**
   * Executes a workflow descriptor with controlled concurrency
   */
  public async executeWorkflow(
    descriptor: PtcWorkflowDescriptor,
    context: Record<string, unknown> = {},
  ): Promise<PtcWorkflowResult> {
    const startWall = Date.now();
    const concurrency = Math.max(1, Math.min(descriptor.concurrency ?? 6, 16));
    const outputs = new Map<string, unknown>();
    const stepResults: PtcStepResult[] = [];

    let successCount = 0;
    let errorCount = 0;

    // Queue of pending steps
    const pending = [...descriptor.steps];
    const executing = new Set<Promise<void>>();

    while (pending.length > 0 || executing.size > 0) {
      while (pending.length > 0 && executing.size < concurrency) {
        const step = pending.shift()!;

        // Condition check
        if (step.condition && !step.condition(outputs)) {
          stepResults.push({
            stepId: step.id,
            tool: step.tool,
            status: "skipped",
            durationMs: 0,
          });
          continue;
        }

        const handler = this.toolRegistry.get(step.tool);
        if (!handler) {
          errorCount++;
          stepResults.push({
            stepId: step.id,
            tool: step.tool,
            status: "error",
            error: `PTC Tool '${step.tool}' is not registered in PTC runtime`,
            durationMs: 0,
          });
          continue;
        }

        const stepPromise = (async () => {
          const stepStart = Date.now();
          try {
            const out = await handler(step.input, context);
            const durationMs = Date.now() - stepStart;
            outputs.set(step.id, out);
            successCount++;
            stepResults.push({
              stepId: step.id,
              tool: step.tool,
              status: "success",
              output: out,
              durationMs,
            });
          } catch (err) {
            const durationMs = Date.now() - stepStart;
            errorCount++;
            stepResults.push({
              stepId: step.id,
              tool: step.tool,
              status: "error",
              error: err instanceof Error ? err.message : String(err),
              durationMs,
            });
          }
        })();

        executing.add(stepPromise);
        stepPromise.finally(() => executing.delete(stepPromise));
      }

      if (executing.size > 0) {
        await Promise.race(Array.from(executing));
      }
    }

    const totalDurationMs = Date.now() - startWall;

    return {
      workflowName: descriptor.name,
      totalDurationMs,
      stepResults,
      outputs,
      successCount,
      errorCount,
    };
  }
}
