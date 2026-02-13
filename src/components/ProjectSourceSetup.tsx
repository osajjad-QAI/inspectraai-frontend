"use client";

import { useState, useEffect } from "react";
import { processGithubRepo, pollProjectSource, uploadProject, checkUploadStatus, getFileData, SourceNode, ProjectSourceData, FileData } from "@/lib/projectSourceApi";

type SourceType = "github" | "local" | "";
type ProcessStatus = "idle" | "loading" | "success" | "error";

interface ProjectSourceSetupProps {
  onTestingClick: (projectPath: string) => void;
}

interface TreeNodeProps {
  node: SourceNode;
  level: number;
  onFileClick: (filePath: string) => void;
}

interface UploadTaskState {
  taskId: string | null;
  status: "pending" | "processing" | "completed" | "failed";
  progress: number;
  message: string;
  error: string | null;
}

function SourceTreeNode({ node, level, onFileClick }: TreeNodeProps) {
  const [isExpanded, setIsExpanded] = useState(level < 2);
  const hasChildren = node.children && node.children.length > 0;

  const handleFileClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (node.type === "file") {
      onFileClick(node.path);
    }
  };

  return (
    <div style={{ marginLeft: `${level * 20}px` }} className="py-1">
      <div className="flex items-center gap-2">
        {hasChildren && (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 hover:bg-gray-200 dark:hover:bg-slate-600 rounded transition-colors"
          >
            <svg
              className={`h-4 w-4 transition-transform ${
                isExpanded ? "rotate-90" : ""
              }`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
          </button>
        )}
        {!hasChildren && <div className="w-6"></div>}

        {node.type === "folder" ? (
          <svg className="h-5 w-5 text-yellow-600 dark:text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
            <path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
          </svg>
        ) : (
          <svg 
            className="h-5 w-5 text-blue-600 dark:text-blue-400 cursor-pointer hover:text-blue-700 dark:hover:text-blue-300" 
            fill="currentColor" 
            viewBox="0 0 20 20"
            onClick={handleFileClick}
          >
            <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0113 2.586l4.414 4.414a2 2 0 012 2V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
          </svg>
        )}

        <span 
          className={`text-sm font-medium ${
            node.type === "file" 
              ? "text-gray-700 dark:text-gray-300 cursor-pointer hover:text-blue-600 dark:hover:text-blue-400 hover:underline" 
              : "text-gray-700 dark:text-gray-300"
          }`}
          onClick={handleFileClick}
        >
          {node.name}
        </span>
      </div>

      {isExpanded && hasChildren && (
        <div>
          {node.children!.map((child, idx) => (
            <SourceTreeNode key={idx} node={child} level={level + 1} onFileClick={onFileClick} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ProjectSourceSetup({
  onTestingClick,
}: ProjectSourceSetupProps) {
  const [sourceType, setSourceType] = useState<SourceType>("");
  const [githubLink, setGithubLink] = useState("");
  const [processStatus, setProcessStatus] = useState<ProcessStatus>("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [statusError, setStatusError] = useState("");
  const [pollingActive, setPollingActive] = useState(false);
  const [projectData, setProjectData] = useState<ProjectSourceData | null>(null);
  
  // Upload tracking state
  const [uploadTask, setUploadTask] = useState<UploadTaskState>({
    taskId: null,
    status: "pending",
    progress: 0,
    message: "",
    error: null,
  });
  const [isPollingStatus, setIsPollingStatus] = useState(false);

  // File viewing state
  const [fileViewModal, setFileViewModal] = useState({
    isOpen: false,
    file: null as FileData | null,
    isLoading: false,
    error: "",
  });

  // Poll upload status
  useEffect(() => {
    if (!uploadTask.taskId || !isPollingStatus || uploadTask.status === "completed" || uploadTask.status === "failed") {
      return;
    }

    const pollInterval = setInterval(async () => {
      const result = await checkUploadStatus(uploadTask.taskId!);
      
      if (result.success) {
        setUploadTask({
          taskId: uploadTask.taskId,
          status: result.data.status,
          progress: result.data.progress || 0,
          message: result.data.message,
          error: result.data.error || null,
        });

        if (result.data.status === "completed" || result.data.status === "failed") {
          setIsPollingStatus(false);
        }
      }
    }, 1000); // Poll every second

    return () => clearInterval(pollInterval);
  }, [uploadTask.taskId, isPollingStatus, uploadTask.status]);

  const handleSourceTypeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSourceType(e.target.value as SourceType);
    setProcessStatus("idle");
    setStatusMessage("");
    setStatusError("");
    setGithubLink("");
    setProjectData(null);
    setUploadTask({
      taskId: null,
      status: "pending",
      progress: 0,
      message: "",
      error: null,
    });
  };

  const handleGithubProcess = async () => {
    if (!githubLink.trim()) {
      setProcessStatus("error");
      setStatusError("Please enter a GitHub repository link");
      return;
    }

    setProcessStatus("loading");
    setStatusMessage("");
    setStatusError("");

    const result = await processGithubRepo(githubLink);

    if (result.success) {
      setProcessStatus("success");
      setStatusMessage(result.message);
      setStatusError("");
      if (result.data && typeof result.data === 'object') {
        setProjectData(result.data as ProjectSourceData);
      }
    } else {
      setProcessStatus("error");
      setStatusMessage(result.message);
      setStatusError(result.error || "");
    }
  };

  const handleLocalDirectoryStart = async () => {
    setProcessStatus("loading");
    setStatusMessage("Waiting for project source from backend...");
    setStatusError("");
    setPollingActive(true);

    const result = await pollProjectSource();

    setPollingActive(false);

    if (result.success) {
      setProcessStatus("success");
      setStatusMessage(result.message);
      setStatusError("");
      setProjectData(result.data || null);
    } else {
      setProcessStatus("error");
      setStatusMessage(result.message);
      setStatusError(result.error || "");
      setProjectData(null);
    }
  };

  const handleFileClick = async (filePath: string) => {
    setFileViewModal({
      isOpen: true,
      file: null,
      isLoading: true,
      error: "",
    });

    const result = await getFileData(filePath);

    if (result.success && result.data) {
      setFileViewModal({
        isOpen: true,
        file: result.data,
        isLoading: false,
        error: "",
      });
    } else {
      setFileViewModal({
        isOpen: true,
        file: null,
        isLoading: false,
        error: result.error || result.message,
      });
    }
  };

  const closeFileModal = () => {
    setFileViewModal({
      isOpen: false,
      file: null,
      isLoading: false,
      error: "",
    });
  };

  const handleUploadProject = async () => {
    let pathToUpload = "";
    if (sourceType === "github") {
      pathToUpload = githubLink.trim();
      if (!pathToUpload) {
        setUploadTask({
          taskId: null,
          status: "failed",
          progress: 0,
          message: "Please enter a GitHub repository link",
          error: "Missing GitHub URL",
        });
        return;
      }
    } else if (sourceType === "local") {
      if (!projectData) {
        setUploadTask({
          taskId: null,
          status: "failed",
          progress: 0,
          message: "Please wait for project source to be received first",
          error: "Project source not ready",
        });
        return;
      }
      pathToUpload = projectData.source.path;
    }

    // Start upload and get task_id
    setUploadTask({
      taskId: null,
      status: "pending",
      progress: 0,
      message: "Starting upload...",
      error: null,
    });

    const result = await uploadProject(pathToUpload, sourceType as "github" | "local");

    if (result.success && result.task_id) {
      setUploadTask({
        taskId: result.task_id,
        status: "processing",
        progress: 10,
        message: result.message,
        error: null,
      });
      setIsPollingStatus(true);
    } else {
      setUploadTask({
        taskId: null,
        status: "failed",
        progress: 0,
        message: result.message,
        error: result.error || "Unknown error",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white/90 dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700 shadow-sm p-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
              Project Source
            </h1>
            <p className="text-gray-600 dark:text-gray-300">
              Select the source of your project code
            </p>
          </div>

          {/* Source Type Selection */}
          <div className="space-y-4 mb-8">
            <div className="flex items-center">
              <input
                type="radio"
                id="github"
                name="source"
                value="github"
                checked={sourceType === "github"}
                onChange={handleSourceTypeChange}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 cursor-pointer"
              />
              <label
                htmlFor="github"
                className="ml-3 block text-sm font-medium text-gray-700 dark:text-gray-200 cursor-pointer"
              >
                GitHub Repository
              </label>
            </div>

            <div className="flex items-center">
              <input
                type="radio"
                id="local"
                name="source"
                value="local"
                checked={sourceType === "local"}
                onChange={handleSourceTypeChange}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 cursor-pointer"
              />
              <label
                htmlFor="local"
                className="ml-3 block text-sm font-medium text-gray-700 dark:text-gray-200 cursor-pointer"
              >
                Local Directory
              </label>
            </div>
          </div>

          {/* GitHub Form */}
          {sourceType === "github" && (
            <div className="space-y-4 mb-8">
              <div>
                <label
                  htmlFor="githubLink"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2"
                >
                  GitHub Repository Link{" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  id="githubLink"
                  value={githubLink}
                  onChange={(e) => setGithubLink(e.target.value)}
                  placeholder="https://github.com/username/repo"
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-slate-700 dark:text-white transition-colors"
                />
              </div>

              <button
                onClick={handleGithubProcess}
                disabled={processStatus === "loading"}
                className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                {processStatus === "loading" && (
                  <svg
                    className="animate-spin h-5 w-5"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                )}
                {processStatus === "loading"
                  ? "Processing..."
                  : "Process Repository"}
              </button>
            </div>
          )}

          {/* Local Directory Form */}
          {sourceType === "local" && (
            <div className="space-y-4 mb-8">
              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg">
                <p className="text-sm text-blue-800 dark:text-blue-200">
                  ℹ️ Make sure your backend is sending the project source to this
                  endpoint. The app will poll{" "}
                  <code className="bg-blue-100 dark:bg-blue-900 px-2 py-1 rounded">
                    /project-source
                  </code>{" "}
                  until it receives the data.
                </p>
              </div>

              <button
                onClick={handleLocalDirectoryStart}
                disabled={processStatus === "loading"}
                className="w-full px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                {processStatus === "loading" && (
                  <svg
                    className="animate-spin h-5 w-5"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                )}
                {processStatus === "loading"
                  ? `Waiting for source... (${pollingActive ? "polling" : ""})`
                  : "Start Waiting"}
              </button>
            </div>
          )}

          {/* Upload Project Section */}
          {sourceType && (
            <div className="mt-8 pt-8 border-t border-gray-200 dark:border-gray-700">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
                Upload Project
              </h2>
              <div className="p-4 bg-slate-50 dark:bg-slate-700 rounded-lg mb-4">
                <p className="text-sm text-gray-600 dark:text-gray-300 mb-2">
                  <span className="font-medium">Type:</span> {sourceType === "github" ? "GitHub Repository" : "Local Directory"}
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  <span className="font-medium">Path:</span>{" "}
                  <span className="font-mono text-blue-600 dark:text-blue-400">
                    {sourceType === "github" ? githubLink || "(not set)" : projectData?.source.path || "(waiting for source...)"}
                  </span>
                </p>
              </div>
              <button
                onClick={handleUploadProject}
                disabled={isPollingStatus || !sourceType || (sourceType === "github" && !githubLink.trim()) || (sourceType === "local" && !projectData)}
                className="w-full px-4 py-3 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                {isPollingStatus && (
                  <svg
                    className="animate-spin h-5 w-5"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                )}
                <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 19v-7m0 0V5m0 7H5m7 0h7" />
                </svg>
                {isPollingStatus ? `Uploading... ${uploadTask.progress}%` : "Upload Project"}
              </button>

              {/* Upload Task Status */}
              {uploadTask.taskId && (
                <div className="mt-6 space-y-4">
                  {/* Task Info */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-700 rounded-lg">
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      <span className="font-medium">Task ID:</span>{" "}
                      <span className="font-mono text-xs">{uploadTask.taskId}</span>
                    </p>
                    <p className="text-sm text-gray-600 dark:text-gray-300 mt-2">
                      <span className="font-medium">Status:</span>{" "}
                      <span className="capitalize px-2 py-1 rounded text-xs font-medium"
                        style={{
                          backgroundColor: 
                            uploadTask.status === "completed" ? "#dcfce7" :
                            uploadTask.status === "failed" ? "#fee2e2" :
                            uploadTask.status === "processing" ? "#dbeafe" :
                            "#f3f4f6",
                          color:
                            uploadTask.status === "completed" ? "#166534" :
                            uploadTask.status === "failed" ? "#991b1b" :
                            uploadTask.status === "processing" ? "#1e40af" :
                            "#374151"
                        }}
                      >
                        {uploadTask.status}
                      </span>
                    </p>
                  </div>

                  {/* Progress Bar */}
                  {(uploadTask.status === "processing" || uploadTask.status === "completed") && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Progress</span>
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{uploadTask.progress}%</span>
                      </div>
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            uploadTask.status === "completed"
                              ? "bg-green-500"
                              : "bg-blue-500"
                          }`}
                          style={{ width: `${uploadTask.progress}%` }}
                        ></div>
                      </div>
                    </div>
                  )}

                  {/* Status Message */}
                  {uploadTask.message && (
                    <div className={`p-3 rounded-lg text-sm ${
                      uploadTask.status === "completed"
                        ? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-200"
                        : uploadTask.status === "failed"
                        ? "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-200"
                        : "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-200"
                    }`}>
                      {uploadTask.message}
                    </div>
                  )}

                  {/* Error Message */}
                  {uploadTask.error && (
                    <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-lg text-sm text-red-700 dark:text-red-200">
                      {uploadTask.error}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Success Message with Project Info */}
          {processStatus === "success" && projectData && (
            <div className="space-y-6">
              <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0">
                    <svg
                      className="h-5 w-5 text-green-600 dark:text-green-400 mt-0.5"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                    >
                      <path
                        fillRule="evenodd"
                        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-medium text-green-800 dark:text-green-200">
                      Success!
                    </h3>
                    <p className="text-sm text-green-700 dark:text-green-300">
                      {statusMessage}
                    </p>
                  </div>
                </div>
              </div>

              {/* Project Details */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-slate-50 dark:bg-slate-700 rounded-lg">
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                    Project Name
                  </p>
                  <p className="font-semibold text-gray-900 dark:text-white text-lg">
                    {projectData.name}
                  </p>
                </div>
                <div className="p-4 bg-slate-50 dark:bg-slate-700 rounded-lg">
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                    Total Files
                  </p>
                  <p className="font-semibold text-gray-900 dark:text-white text-lg">
                    {projectData.fileCount}
                  </p>
                </div>
                <div className="p-4 bg-slate-50 dark:bg-slate-700 rounded-lg">
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                    Total Folders
                  </p>
                  <p className="font-semibold text-gray-900 dark:text-white text-lg">
                    {projectData.folderCount}
                  </p>
                </div>
              </div>

              {/* Source Tree */}
              <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 bg-gray-50 dark:bg-slate-700">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-4">
                  Project Structure
                  <span className="text-xs font-normal text-gray-600 dark:text-gray-400 ml-2">(Click on files to view content)</span>
                </h3>
                <div className="max-h-96 overflow-y-auto font-mono text-sm">
                  <SourceTreeNode node={projectData.source} level={0} onFileClick={handleFileClick} />
                </div>
              </div>

              {/* Testing Button */}
              <button
                onClick={() => onTestingClick(projectData.source.path)}
                className="w-full mt-6 px-4 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                Start Code Testing
              </button>
            </div>
          )}

          {/* Process Error Message */}
          {processStatus === "error" && (
            <div className="mt-8 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-lg">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0">
                  <svg
                    className="h-5 w-5 text-red-600 dark:text-red-400 mt-0.5"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <div className="flex-1">
                  <h3 className="font-medium text-red-800 dark:text-red-200">
                    {statusMessage}
                  </h3>
                  {statusError && (
                    <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                      {statusError}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
      </div>

      {/* File View Modal */}
      {fileViewModal.isOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-lg shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
              <div className="flex-1">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white truncate">
                  {fileViewModal.file?.name}
                </h2>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 truncate">
                  {fileViewModal.file?.path}
                </p>
              </div>
              <button
                onClick={closeFileModal}
                className="ml-4 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 overflow-hidden flex flex-col">
              {fileViewModal.isLoading && (
                <div className="flex items-center justify-center flex-1">
                  <div className="text-center">
                    <svg className="animate-spin h-12 w-12 text-blue-600 mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <p className="text-gray-600 dark:text-gray-400 mt-4">Loading file...</p>
                  </div>
                </div>
              )}

              {fileViewModal.error && (
                <div className="flex items-center justify-center flex-1 p-6">
                  <div className="text-center">
                    <svg className="h-12 w-12 text-red-600 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4v.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-red-700 dark:text-red-200 font-medium">{fileViewModal.error}</p>
                  </div>
                </div>
              )}

              {fileViewModal.file && !fileViewModal.isLoading && !fileViewModal.error && (
                <div className="flex-1 overflow-hidden flex flex-col">
                  {/* File Info */}
                  <div className="px-6 py-3 bg-gray-50 dark:bg-slate-700 border-b border-gray-200 dark:border-gray-700">
                    <p className="text-xs text-gray-600 dark:text-gray-400">
                      Size: <span className="font-medium">{(fileViewModal.file.size / 1024).toFixed(2)} KB</span>
                      {" • "}
                      Type: <span className="font-medium">{fileViewModal.file.type}</span>
                    </p>
                  </div>

                  {/* File Content */}
                  <div className="flex-1 overflow-auto p-6 bg-gray-50 dark:bg-slate-900">
                    <pre className="font-mono text-sm text-gray-800 dark:text-gray-200 whitespace-pre-wrap break-words">
                      {fileViewModal.file.content}
                    </pre>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-6 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-3">
              <button
                onClick={closeFileModal}
                className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white font-medium rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
