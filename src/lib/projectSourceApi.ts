export interface SourceNode {
  name: string;
  type: "file" | "folder";
  path: string;
  children?: SourceNode[];
}

export interface ProjectSourceData {
  name: string;
  type: string;
  fileCount: number;
  folderCount: number;
  source: SourceNode;
}

export interface ProjectSourceResponse {
  success: boolean;
  message: string;
  data?: ProjectSourceData;
  error?: string;
}

export interface UploadResponse {
  success: boolean;
  message: string;
  task_id?: string;
  error?: string;
}

export type UploadStatus = "pending" | "processing" | "completed" | "failed";

export interface UploadStatusData {
  status: UploadStatus;
  message: string;
  progress?: number;
  path?: string;
  type?: string;
  error?: string;
}

export interface UploadStatusResponse {
  success: boolean;
  data: UploadStatusData;
  error?: string;
}

export interface FileData {
  name: string;
  path: string;
  content: string;
  size: number;
  type: string;
}

export interface FileDataResponse {
  success: boolean;
  data?: FileData;
  message: string;
  error?: string;
}

// Process GitHub repository
export async function processGithubRepo(
  repoLink: string
): Promise<ProjectSourceResponse> {
  try {
    const response = await fetch("http://127.0.0.1:8000/github-source", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        repo_link: repoLink,
      }),
    });

    const rawText = await response.text();
    let data: unknown = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = rawText;
    }

    if (response.ok) {
      const projectData = (data && typeof data === "object"
        ? (data as Record<string, unknown>).data
        : data) as ProjectSourceData | undefined;
      
      return {
        success: true,
        message:
          (data && typeof data === "object" &&
            typeof (data as Record<string, unknown>).message === "string"
            ? ((data as Record<string, unknown>).message as string)
            : "GitHub repository processed successfully!"),
        data: projectData,
      };
    } else {
      return {
        success: false,
        message: "Failed to process GitHub repository",
        error: extractErrorMessage(
          data && typeof data === "object"
            ? (data as Record<string, unknown>).detail ??
                (data as Record<string, unknown>).error ??
                data
            : data
        ),
      };
    }
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return {
      success: false,
      message: "Failed to process GitHub repository",
      error: errorMessage,
    };
  }
}

// Count files and folders in the source tree
function countSourceNodes(
  node: SourceNode | undefined
): { files: number; folders: number } {
  if (!node) return { files: 0, folders: 0 };

  let files = node.type === "file" ? 1 : 0;
  let folders = node.type === "folder" ? 1 : 0;

  if (node.children && Array.isArray(node.children)) {
    for (const child of node.children) {
      const counts = countSourceNodes(child);
      files += counts.files;
      folders += counts.folders;
    }
  }

  return { files, folders };
}

// Poll for local project source
export async function pollProjectSource(
  maxAttempts: number = 30,
  pollIntervalMs: number = 1000
): Promise<ProjectSourceResponse> {
  let attempts = 0;

  while (attempts < maxAttempts) {
    try {
      const response = await fetch("http://127.0.0.1:8000/project-source", {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      });

      const rawText = await response.text();
      let data: unknown = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        data = rawText;
      }

      if (response.status === 200 && data && typeof data === "object") {
        const dataObj = data as Record<string, unknown>;
        const sourceNode = dataObj as unknown as SourceNode;

        // Count files and folders
        const { files, folders } = countSourceNodes(sourceNode);

        const projectData: ProjectSourceData = {
          name: typeof sourceNode.name === "string" ? sourceNode.name : "project",
          type: typeof sourceNode.type === "string" ? sourceNode.type : "folder",
          fileCount: files,
          folderCount: folders,
          source: sourceNode,
        };

        return {
          success: true,
          message:
            typeof dataObj.message === "string"
              ? dataObj.message
              : "Project source received successfully!",
          data: projectData,
        };
      }
    } catch (error) {
      // Continue polling on error
    }

    attempts++;
    if (attempts < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
    }
  }

  return {
    success: false,
    message: "Timeout waiting for project source",
    error: `No project source received after ${attempts} attempts`,
  };
}

// Upload project to backend
export async function uploadProject(
  path: string,
  type: "github" | "local"
): Promise<UploadResponse> {
  try {
    const response = await fetch("http://127.0.0.1:8000/upload_project", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        path,
        type,
      }),
    });

    const rawText = await response.text();
    let data: unknown = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = rawText;
    }

    if (response.ok) {
      const taskId = data && typeof data === "object" ? (data as Record<string, unknown>).task_id : null;
      return {
        success: true,
        message:
          (data && typeof data === "object" &&
            typeof (data as Record<string, unknown>).message === "string"
            ? ((data as Record<string, unknown>).message as string)
            : "Project uploaded successfully!"),
        task_id: typeof taskId === "string" ? taskId : undefined,
      };
    } else {
      return {
        success: false,
        message: "Failed to upload project",
        error: extractErrorMessage(
          data && typeof data === "object"
            ? (data as Record<string, unknown>).detail ??
                (data as Record<string, unknown>).error ??
                data
            : data
        ),
      };
    }
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return {
      success: false,
      message: "Failed to upload project",
      error: errorMessage,
    };
  }
}

// Check upload status by task_id
export async function checkUploadStatus(taskId: string): Promise<UploadStatusResponse> {
  try {
    const response = await fetch(`http://127.0.0.1:8000/upload_status/${taskId}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });

    const rawText = await response.text();
    let data: unknown = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = rawText;
    }

    if (response.ok && data && typeof data === "object") {
      const dataObj = data as Record<string, unknown>;
      const statusData = dataObj.data || dataObj;

      return {
        success: true,
        data: {
          status: (statusData as Record<string, unknown>).status as UploadStatus || "pending",
          message: typeof statusData === "object" && typeof (statusData as Record<string, unknown>).message === "string" ? (statusData as Record<string, unknown>).message as string : "Processing...",
          progress: typeof statusData === "object" && typeof (statusData as Record<string, unknown>).progress === "number" ? (statusData as Record<string, unknown>).progress as number : 0,
          path: typeof statusData === "object" && typeof (statusData as Record<string, unknown>).path === "string" ? (statusData as Record<string, unknown>).path as string : undefined,
          type: typeof statusData === "object" && typeof (statusData as Record<string, unknown>).type === "string" ? (statusData as Record<string, unknown>).type as string : undefined,
        },
      };
    } else {
      return {
        success: false,
        data: {
          status: "failed",
          message: "Failed to fetch upload status",
          error: extractErrorMessage(
            data && typeof data === "object"
              ? (data as Record<string, unknown>).detail ??
                  (data as Record<string, unknown>).error ??
                  data
              : data
          ),
        },
      };
    }
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    return {
      success: false,
      data: {
        status: "failed",
        message: "Failed to check upload status",
        error: errorMessage,
      },
    };
  }
}

function extractErrorMessage(payload: unknown): string {
  if (!payload) return "Unknown error";
  if (typeof payload === "string") return payload;

  if (Array.isArray(payload)) {
    return payload
      .map((item) => extractErrorMessage(item))
      .filter(Boolean)
      .join("; ");
  }

  if (typeof payload === "object") {
    const obj = payload as Record<string, unknown>;

    if (typeof obj.detail === "string") return obj.detail;
    if (Array.isArray(obj.detail)) {
      return obj.detail
        .map((item) => {
          if (typeof item === "string") return item;
          if (item && typeof item === "object") {
            const detailObj = item as Record<string, unknown>;
            if (typeof detailObj.msg === "string") return detailObj.msg;
            return JSON.stringify(detailObj);
          }
          return String(item);
        })
        .join("; ");
    }

    if (typeof obj.error === "string") return obj.error;
    if (typeof obj.message === "string") return obj.message;

    return JSON.stringify(obj);
  }

  return String(payload);
}

// Fetch file content
export async function getFileData(filePath: string): Promise<FileDataResponse> {
  try {
    const response = await fetch(
      `http://127.0.0.1:8000/getFileData?path=${encodeURIComponent(filePath)}`
    );

    const data = await response.json();

    if (response.ok && data.success) {
      return {
        success: true,
        data: data.data,
        message: data.message || "File loaded successfully",
      };
    }

    return {
      success: false,
      message: data.message || "Failed to load file",
      error: extractErrorMessage(data.error || data),
    };
  } catch (error) {
    return {
      success: false,
      message: "Error loading file",
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export type TestingType = "static" | "dynamic" | "sql";

export interface StaticTestingRequest {
  folder_path: string;
}

export interface DynamicTestingRequest {
  folder_path: string;
  venv_type: "venv" | "conda";
  venv_name: string;
  install_dependencies: boolean;
  project_run_command: string;
}

export interface SQLOptimizationRequest {
  folder_path: string;
}

export type TestingRequest = StaticTestingRequest | DynamicTestingRequest | SQLOptimizationRequest;

export interface TestingResponse {
  success: boolean;
  message: string;
  task_id?: string;
  data?: unknown;
  error?: string;
}

export interface DynamicTestingStatusData {
  status: string;
  current_agent?: string | null;
  message?: string | null;
  updated_at?: string | null;
  error_count?: number | null;
  current_error?: DynamicTestingError | null;
  last_error?: DynamicTestingError | null;
  recent_errors?: DynamicTestingError[] | null;
  all_errors?: DynamicTestingError[] | null;
}

export interface DynamicTestingError {
  source?: string | null;
  file?: string | null;
  line?: number | null;
  function?: string | null;
  exception?: string | null;
  message?: string | null;
  snippet?: string | null;
  raw?: string | null;
}

export interface DynamicTestingStatusResponse {
  success: boolean;
  message: string;
  data?: DynamicTestingStatusData;
  error?: string;
}

async function sendTestingRequest(
  endpoint: string,
  request: TestingRequest
): Promise<TestingResponse> {
  try {
    const response = await fetch(`http://127.0.0.1:8000${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(request),
    });

    const data = await response.json();

    if (response.ok) {
      return {
        success: true,
        message: data.message || "Testing request submitted successfully",
        task_id: data.task_id,
        data: data.data,
      };
    }

    return {
      success: false,
      message: data.message || "Failed to submit testing request",
      error: extractErrorMessage(data.error || data),
    };
  } catch (error) {
    return {
      success: false,
      message: "Error submitting testing request",
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function sendStaticTesting(
  request: StaticTestingRequest
): Promise<TestingResponse> {
  return sendTestingRequest("/static-testing", request);
}

export async function sendDynamicTesting(
  request: DynamicTestingRequest
): Promise<TestingResponse> {
  return sendTestingRequest("/dynamic-testing", request);
}

export async function sendSQLOptimization(
  request: SQLOptimizationRequest
): Promise<TestingResponse> {
  return sendTestingRequest("/sql-optimization", request);
}

export async function getDynamicTestingStatus(): Promise<DynamicTestingStatusResponse> {
  try {
    const response = await fetch("http://127.0.0.1:8000/dynamic-testing/status", {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });

    const rawText = await response.text();
    let data: unknown = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch {
      data = rawText;
    }

    if (response.ok) {
      const payload = data && typeof data === "object"
        ? ((data as Record<string, unknown>).data ?? data)
        : data;
      const statusData = payload && typeof payload === "object"
        ? (payload as Record<string, unknown>)
        : {};
      const parseError = (value: unknown): DynamicTestingError | null => {
        if (!value || typeof value !== "object") return null;
        const errorObj = value as Record<string, unknown>;
        const lineValue = typeof errorObj.line === "number"
          ? errorObj.line
          : typeof errorObj.line === "string" && errorObj.line.trim() !== ""
            ? Number(errorObj.line)
            : null;

        return {
          source: typeof errorObj.source === "string" ? errorObj.source : null,
          file: typeof errorObj.file === "string" ? errorObj.file : null,
          line: Number.isFinite(lineValue as number) ? (lineValue as number) : null,
          function: typeof errorObj.function === "string" ? errorObj.function : null,
          exception: typeof errorObj.exception === "string" ? errorObj.exception : null,
          message: typeof errorObj.message === "string" ? errorObj.message : null,
          snippet: typeof errorObj.snippet === "string" ? errorObj.snippet : null,
          raw: typeof errorObj.raw === "string" ? errorObj.raw : null,
        };
      };

      const currentError = parseError(statusData.current_error);
      const lastError = parseError(statusData.last_error);
      const recentErrors = Array.isArray(statusData.recent_errors)
        ? statusData.recent_errors
            .map((item) => parseError(item))
            .filter((item): item is DynamicTestingError => Boolean(item))
        : null;
      const allErrors = Array.isArray(statusData.all_errors)
        ? statusData.all_errors
            .map((item) => parseError(item))
            .filter((item): item is DynamicTestingError => Boolean(item))
        : null;
      const errorCount = typeof statusData.error_count === "number"
        ? statusData.error_count
        : Array.isArray(recentErrors)
          ? recentErrors.length
          : null;

      return {
        success: true,
        message:
          data && typeof data === "object" && typeof (data as Record<string, unknown>).message === "string"
            ? ((data as Record<string, unknown>).message as string)
            : "Dynamic testing status fetched successfully",
        data: {
          status: typeof statusData.status === "string" ? statusData.status : "unknown",
          current_agent: typeof statusData.current_agent === "string" ? statusData.current_agent : null,
          message: typeof statusData.message === "string" ? statusData.message : null,
          updated_at: typeof statusData.updated_at === "string" ? statusData.updated_at : null,
          error_count: errorCount,
          current_error: currentError,
          last_error: lastError,
          recent_errors: recentErrors,
          all_errors: allErrors,
        },
      };
    }

    return {
      success: false,
      message: "Failed to fetch dynamic testing status",
      error: extractErrorMessage(
        data && typeof data === "object"
          ? (data as Record<string, unknown>).detail ??
              (data as Record<string, unknown>).error ??
              data
          : data
      ),
    };
  } catch (error) {
    return {
      success: false,
      message: "Error fetching dynamic testing status",
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
