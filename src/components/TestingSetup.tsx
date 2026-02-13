"use client";

import { useState, useEffect, useCallback } from "react";
import { 
  sendStaticTesting, 
  sendDynamicTesting, 
  sendSQLOptimization,
  getDynamicTestingStatus,
  TestingType,
  StaticTestingRequest,
  DynamicTestingRequest,
  SQLOptimizationRequest,
  DynamicTestingStatusData
} from "@/lib/projectSourceApi";

interface TestingSetupProps {
  projectPath: string;
  onBackClick: () => void;
}

type VenvType = "venv" | "conda";

export default function TestingSetup({ projectPath, onBackClick }: TestingSetupProps) {
  const [testingType, setTestingType] = useState<TestingType | "">("static");
  const [folderPath, setFolderPath] = useState("");
  const [venvType, setVenvType] = useState<VenvType>("venv");
  const [venvName, setVenvName] = useState("");
  const [installDependencies, setInstallDependencies] = useState(false);
  const [projectRunCommand, setProjectRunCommand] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [submitMessage, setSubmitMessage] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [taskId, setTaskId] = useState("");
  const [dynamicStatus, setDynamicStatus] = useState<DynamicTestingStatusData | null>(null);
  const [dynamicStatusError, setDynamicStatusError] = useState("");
  const [dynamicStatusLoading, setDynamicStatusLoading] = useState(false);
  const [isStatusPolling, setIsStatusPolling] = useState(false);

  const getStatusProgress = (status: string) => {
    const normalized = status.toLowerCase();
    if (["completed", "success", "done"].includes(normalized)) return "100%";
    if (["failed", "error", "cancelled", "canceled"].includes(normalized)) return "100%";
    if (["running", "processing", "in_progress", "in-progress"].includes(normalized)) return "60%";
    if (["queued", "pending", "starting"].includes(normalized)) return "20%";
    return "40%";
  };

  const getStatusTone = (status: string) => {
    const normalized = status.toLowerCase();
    if (["completed", "success", "done"].includes(normalized)) return "border-emerald-200 bg-emerald-50 text-emerald-700";
    if (["failed", "error", "cancelled", "canceled"].includes(normalized)) return "border-red-200 bg-red-50 text-red-700";
    if (["running", "processing", "in_progress", "in-progress"].includes(normalized)) return "border-blue-200 bg-blue-50 text-blue-700";
    if (["queued", "pending", "starting"].includes(normalized)) return "border-amber-200 bg-amber-50 text-amber-700";
    return "border-slate-200 bg-slate-50 text-slate-700";
  };

  // Set folder path from props on mount
  useEffect(() => {
    if (projectPath) {
      setFolderPath(projectPath);
    }
  }, [projectPath]);

  const fetchDynamicStatus = useCallback(async () => {
    setDynamicStatusLoading(true);
    setDynamicStatusError("");

    const result = await getDynamicTestingStatus();

    if (result.success && result.data) {
      setDynamicStatus((prevStatus) => {
        if (!prevStatus) return result.data;
        const isIdle = result.data.status.toLowerCase() === "idle";
        if (!isIdle) return result.data;

        const preferExisting = <T,>(nextValue: T | null | undefined, previousValue: T | null | undefined) => {
          if (Array.isArray(nextValue)) {
            return nextValue.length > 0 ? nextValue : previousValue;
          }
          return nextValue ?? previousValue;
        };

        return {
          ...result.data,
          error_count:
            typeof result.data.error_count === "number"
              ? result.data.error_count
              : (prevStatus.error_count ?? null),
          current_error: preferExisting(result.data.current_error, prevStatus.current_error),
          last_error: preferExisting(result.data.last_error, prevStatus.last_error),
          recent_errors: preferExisting(result.data.recent_errors, prevStatus.recent_errors),
          all_errors: preferExisting(result.data.all_errors, prevStatus.all_errors),
        };
      });
    } else {
      setDynamicStatusError(result.error || result.message);
    }

    setDynamicStatusLoading(false);
  }, []);

  useEffect(() => {
    setDynamicStatus(null);
    setDynamicStatusError("");
    if (testingType === "dynamic") {
      setIsStatusPolling(true);
      void fetchDynamicStatus();
    } else {
      setIsStatusPolling(false);
    }
  }, [fetchDynamicStatus, testingType]);

  useEffect(() => {
    if (!isStatusPolling || testingType !== "dynamic") return;

    const interval = setInterval(() => {
      void fetchDynamicStatus();
    }, 1500);

    return () => clearInterval(interval);
  }, [fetchDynamicStatus, isStatusPolling, testingType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate required fields
    if (!testingType) {
      setSubmitError("Please select a testing type");
      return;
    }

    if (!folderPath.trim()) {
      setSubmitError("Please enter the folder path");
      return;
    }

    if (testingType === "dynamic") {
      if (!venvName.trim()) {
        setSubmitError("Please enter a venv name");
        return;
      }
      if (!projectRunCommand.trim()) {
        setSubmitError("Please enter a project run command");
        return;
      }
    }

    setIsLoading(true);
    setSubmitMessage("");
    setSubmitError("");
    setTaskId("");

    let result;

    if (testingType === "static") {
      const request: StaticTestingRequest = {
        folder_path: folderPath.trim(),
      };
      result = await sendStaticTesting(request);
    } else if (testingType === "dynamic") {
      const request: DynamicTestingRequest = {
        folder_path: folderPath.trim(),
        venv_type: venvType,
        venv_name: venvName.trim(),
        install_dependencies: installDependencies,
        project_run_command: projectRunCommand.trim(),
      };
      result = await sendDynamicTesting(request);
    } else if (testingType === "sql") {
      const request: SQLOptimizationRequest = {
        folder_path: folderPath.trim(),
      };
      result = await sendSQLOptimization(request);
    } else {
      setIsLoading(false);
      setSubmitError("Invalid testing type");
      return;
    }

    setIsLoading(false);

    if (result.success) {
      setSubmitMessage(result.message);
      if (result.task_id) {
        setTaskId(result.task_id);
      }
      if (testingType === "dynamic") {
        setIsStatusPolling(true);
        void fetchDynamicStatus();
      }
      // Reset form (keep folder path)
      setVenvName("");
      setInstallDependencies(false);
      setProjectRunCommand("");
    } else {
      setSubmitError(result.error || result.message);
    }
  };

  const errorList = (
    dynamicStatus?.recent_errors && dynamicStatus.recent_errors.length > 0
      ? dynamicStatus.recent_errors
      : dynamicStatus?.all_errors ?? []
  ).filter((errorItem) => {
    const message = errorItem.message?.trim();
    const file = errorItem.file?.trim();
    if (!message || message.toLowerCase() === "no details provided") return false;
    if (!file) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <button
          onClick={onBackClick}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-white transition-colors"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Source
        </button>
        <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Testing Center</p>
      </div>

      <div className="bg-white/90 dark:bg-slate-800 rounded-2xl border border-slate-200/70 dark:border-slate-700 shadow-sm p-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
              Code Testing
            </h1>
            <p className="text-gray-600 dark:text-gray-300">
              Configure and run different types of code analysis and testing
            </p>
          </div>

          <div className={`grid gap-8 ${testingType === "dynamic" ? "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" : ""}`}>
            {/* Testing Type Selection */}
            <form onSubmit={handleSubmit} className="space-y-8">
              {/* Testing Type */}
              <div>
                <label className="block text-sm font-semibold text-gray-900 dark:text-white mb-4">
                  Testing Type <span className="text-red-500">*</span>
                </label>
                <div className="space-y-3">
                  <div className="flex items-center">
                    <input
                      type="radio"
                      id="static"
                      name="testingType"
                      value="static"
                      checked={testingType === "static"}
                      onChange={(e) => setTestingType(e.target.value as TestingType)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 cursor-pointer"
                    />
                    <label htmlFor="static" className="ml-3 block text-sm font-medium text-gray-700 dark:text-gray-200 cursor-pointer">
                      Static Code Testing
                      <span className="text-xs text-gray-500 dark:text-gray-400 ml-2">(Analyze code without execution)</span>
                    </label>
                  </div>

                  <div className="flex items-center">
                    <input
                      type="radio"
                      id="dynamic"
                      name="testingType"
                      value="dynamic"
                      checked={testingType === "dynamic"}
                      onChange={(e) => setTestingType(e.target.value as TestingType)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 cursor-pointer"
                    />
                    <label htmlFor="dynamic" className="ml-3 block text-sm font-medium text-gray-700 dark:text-gray-200 cursor-pointer">
                      Dynamic Code Testing
                      <span className="text-xs text-gray-500 dark:text-gray-400 ml-2">(Execute and analyze runtime behavior)</span>
                    </label>
                  </div>

                  <div className="flex items-center">
                    <input
                      type="radio"
                      id="sql"
                      name="testingType"
                      value="sql"
                      checked={testingType === "sql"}
                      onChange={(e) => setTestingType(e.target.value as TestingType)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 cursor-pointer"
                    />
                    <label htmlFor="sql" className="ml-3 block text-sm font-medium text-gray-700 dark:text-gray-200 cursor-pointer">
                      SQL Query Optimization
                      <span className="text-xs text-gray-500 dark:text-gray-400 ml-2">(Analyze database queries for performance)</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Common Fields */}
              <div>
                <label htmlFor="folderPath" className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">
                  Folder Path <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  id="folderPath"
                  value={folderPath}
                  readOnly
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-gray-300 cursor-not-allowed transition-colors"
                />
                <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                  Auto-populated from your selected project source
                </p>
              </div>

              {/* Dynamic Testing Fields */}
              {testingType === "dynamic" && (
                <div className="space-y-6 p-6 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg">
                  <h3 className="font-semibold text-gray-900 dark:text-white mb-4">
                    Dynamic Testing Configuration
                  </h3>

                  {/* Venv Type */}
                  <div>
                    <label htmlFor="venvType" className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">
                      Virtual Environment Type <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="venvType"
                      value={venvType}
                      onChange={(e) => setVenvType(e.target.value as VenvType)}
                      className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-slate-700 dark:text-white transition-colors cursor-pointer"
                    >
                      <option value="venv">Python venv</option>
                      <option value="conda">Conda</option>
                    </select>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                      Select the type of virtual environment you're using
                    </p>
                  </div>

                  {/* Venv Name */}
                  <div>
                    <label htmlFor="venvName" className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">
                      Virtual Environment Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="venvName"
                      value={venvName}
                      onChange={(e) => setVenvName(e.target.value)}
                      placeholder="venv, .venv, env, etc."
                      className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-slate-700 dark:text-white transition-colors"
                    />
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                      Name of the virtual environment folder
                    </p>
                  </div>

                  {/* Install Dependencies */}
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      id="installDependencies"
                      checked={installDependencies}
                      onChange={(e) => setInstallDependencies(e.target.checked)}
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded cursor-pointer"
                    />
                    <label htmlFor="installDependencies" className="block text-sm font-medium text-gray-700 dark:text-gray-200 cursor-pointer">
                      Install Dependencies Before Testing
                    </label>
                  </div>

                  {/* Project Run Command */}
                  <div>
                    <label htmlFor="projectRunCommand" className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2">
                      Project Run Command <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      id="projectRunCommand"
                      value={projectRunCommand}
                      onChange={(e) => setProjectRunCommand(e.target.value)}
                      placeholder="python app.py or npm start"
                      className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-slate-700 dark:text-white transition-colors"
                    />
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                      Command to run your application for testing
                    </p>
                  </div>
                </div>
              )}

              {/* Static/SQL Info Box */}
              {testingType === "static" || testingType === "sql" ? (
                <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg">
                  <p className="text-sm text-green-800 dark:text-green-200">
                    ✓ {testingType === "static" ? "Static Code Testing" : "SQL Query Optimization"} requires only the folder path.
                    No additional configuration needed.
                  </p>
                </div>
              ) : null}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full px-4 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                {isLoading && (
                  <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                {isLoading ? "Submitting..." : "Start Testing"}
              </button>

              {/* Success Message */}
              {submitMessage && (
                <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg">
                  <div className="flex items-start gap-3">
                    <svg className="h-5 w-5 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    <div>
                      <h3 className="font-medium text-green-800 dark:text-green-200">
                        Success!
                      </h3>
                      <p className="text-sm text-green-700 dark:text-green-300 mt-1">
                        {submitMessage}
                      </p>
                      {taskId && (
                        <p className="text-xs text-green-600 dark:text-green-400 mt-2">
                          Task ID: <span className="font-mono">{taskId}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Error Message */}
              {submitError && (
                <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-lg">
                  <div className="flex items-start gap-3">
                    <svg className="h-5 w-5 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                    <div>
                      <h3 className="font-medium text-red-800 dark:text-red-200">
                        Error
                      </h3>
                      <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                        {submitError}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </form>

            {testingType === "dynamic" && (
              <aside className="space-y-4">
                <div className="p-5 bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-700 rounded-lg">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Dynamic Testing Status
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Updates from /dynamic-testing/status
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void fetchDynamicStatus()}
                      disabled={dynamicStatusLoading}
                      className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors disabled:cursor-not-allowed"
                    >
                      {dynamicStatusLoading ? "Refreshing..." : "Refresh"}
                    </button>
                  </div>

                  {dynamicStatusError && (
                    <div className="mt-4 text-xs text-red-600 dark:text-red-400">
                      {dynamicStatusError}
                    </div>
                  )}

                  {dynamicStatus ? (
                    <div className="mt-4 space-y-4 text-sm text-slate-700 dark:text-slate-200">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className={`text-xs font-semibold px-2 py-1 rounded-full border ${getStatusTone(dynamicStatus.status)}`}>
                          {dynamicStatus.status}
                        </span>
                        {isStatusPolling && (
                          <span className="text-[11px] uppercase tracking-[0.2em] text-emerald-600">Auto-refreshing</span>
                        )}
                      </div>

                      <div>
                        <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Progress</p>
                        <div className="mt-2 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-600 transition-all"
                            style={{ width: getStatusProgress(dynamicStatus.status) }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3">
                        <div>
                          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Current Agent</p>
                          <p className="font-semibold">{dynamicStatus.current_agent || "-"}</p>
                        </div>
                        <div>
                          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Message</p>
                          <p className="font-semibold">{dynamicStatus.message || "-"}</p>
                        </div>
                        <div>
                          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Updated At</p>
                          <p className="font-semibold">{dynamicStatus.updated_at || "-"}</p>
                        </div>
                        <div>
                          <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Total Errors</p>
                          <p className="font-semibold">
                            {typeof dynamicStatus.error_count === "number"
                              ? dynamicStatus.error_count
                              : dynamicStatus.all_errors?.length ??
                                dynamicStatus.recent_errors?.length ?? "-"}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-4 text-xs text-slate-600 dark:text-slate-400">
                      Status is idle. Waiting for updates...
                    </p>
                  )}
                </div>

                {dynamicStatus?.current_error ? (
                  <div className="p-5 bg-white dark:bg-slate-900/60 border border-amber-200 dark:border-amber-700 rounded-lg">
                    <div className="flex items-center justify-between gap-3">
                      <h4 className="text-sm font-semibold text-amber-700 dark:text-amber-300">Current Error</h4>
                      <span className="text-xs text-amber-500">{dynamicStatus.current_error.exception || "Error"}</span>
                    </div>
                    <div className="mt-3 space-y-2 text-xs text-slate-700 dark:text-slate-200">
                      <p className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                        {dynamicStatus.current_error.message || "No message provided."}
                      </p>
                      <div className="grid grid-cols-1 gap-2">
                        <div>
                          <span className="text-slate-500">Source:</span> {dynamicStatus.current_error.source || "-"}
                        </div>
                        <div>
                          <span className="text-slate-500">Location:</span>{" "}
                          {dynamicStatus.current_error.file || "-"}
                          {typeof dynamicStatus.current_error.line === "number" ? `:${dynamicStatus.current_error.line}` : ""}
                        </div>
                        <div>
                          <span className="text-slate-500">Function:</span> {dynamicStatus.current_error.function || "-"}
                        </div>
                      </div>
                      {dynamicStatus.current_error.snippet && (
                        <pre className="mt-2 max-h-28 overflow-auto rounded-md bg-slate-100 dark:bg-slate-800 p-2 text-[11px] text-slate-700 dark:text-slate-200">
                          {dynamicStatus.current_error.snippet}
                        </pre>
                      )}
                      {dynamicStatus.current_error.raw && (
                        <pre className="mt-2 max-h-28 overflow-auto rounded-md bg-slate-900 p-2 text-[11px] text-slate-100">
                          {dynamicStatus.current_error.raw}
                        </pre>
                      )}
                    </div>
                  </div>
                ) : null}

                {dynamicStatus?.last_error ? (
                  <div className="p-5 bg-white dark:bg-slate-900/60 border border-red-200 dark:border-red-700 rounded-lg">
                    <div className="flex items-center justify-between gap-3">
                      <h4 className="text-sm font-semibold text-red-700 dark:text-red-300">Last Error</h4>
                      <span className="text-xs text-red-500">{dynamicStatus.last_error.exception || "RuntimeError"}</span>
                    </div>
                    <div className="mt-3 space-y-2 text-xs text-slate-700 dark:text-slate-200">
                      <p className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                        {dynamicStatus.last_error.message || "No message provided."}
                      </p>
                      <div className="grid grid-cols-1 gap-2">
                        <div>
                          <span className="text-slate-500">Source:</span> {dynamicStatus.last_error.source || "-"}
                        </div>
                        <div>
                          <span className="text-slate-500">Location:</span>{" "}
                          {dynamicStatus.last_error.file || "-"}
                          {typeof dynamicStatus.last_error.line === "number" ? `:${dynamicStatus.last_error.line}` : ""}
                        </div>
                        <div>
                          <span className="text-slate-500">Function:</span> {dynamicStatus.last_error.function || "-"}
                        </div>
                      </div>
                      {dynamicStatus.last_error.snippet && (
                        <pre className="mt-2 max-h-28 overflow-auto rounded-md bg-slate-100 dark:bg-slate-800 p-2 text-[11px] text-slate-700 dark:text-slate-200">
                          {dynamicStatus.last_error.snippet}
                        </pre>
                      )}
                      {dynamicStatus.last_error.raw && (
                        <pre className="mt-2 max-h-28 overflow-auto rounded-md bg-slate-900 p-2 text-[11px] text-slate-100">
                          {dynamicStatus.last_error.raw}
                        </pre>
                      )}
                    </div>
                  </div>
                ) : null}

                {errorList.length > 0 ? (
                  <div className="p-5 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-lg">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Errors</h4>
                    <div className="mt-3 space-y-3 max-h-72 overflow-auto">
                      {errorList.map((errorItem, index) => (
                        <div key={`${errorItem.file || "error"}-${index}`} className="rounded-md border border-slate-200 dark:border-slate-700 p-3">
                          <div className="flex items-start justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {errorItem.exception || "Error"}
                            </span>
                            <span>
                              {errorItem.file || "-"}
                              {typeof errorItem.line === "number" ? `:${errorItem.line}` : ""}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-700 dark:text-slate-200">
                            {errorItem.message || "No details provided."}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </aside>
            )}
          </div>
      </div>
    </div>
  );
}
