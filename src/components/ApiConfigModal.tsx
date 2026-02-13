"use client";

import { useEffect, useState } from "react";
import {
  PROVIDERS,
  PROVIDER_MODELS,
  Provider,
  testApiKey,
} from "@/lib/apiConfig";
import {
  getConfigForProvider,
  saveConfig,
  deleteConfig,
  getAllSavedConfigs,
  SavedApiConfig,
} from "@/lib/storageManager";

type TestStatus = "idle" | "loading" | "success" | "error";
type TabType = "manage" | "add";

interface ApiConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ApiConfigModal({
  isOpen,
  onClose,
}: ApiConfigModalProps) {
  const [currentTab, setCurrentTab] = useState<TabType>("manage");
  const [savedConfigs, setSavedConfigs] = useState<SavedApiConfig[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<Provider | "">(
    PROVIDERS.GEMINI
  );
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [testStatus, setTestStatus] = useState<TestStatus>("idle");
  const [testMessage, setTestMessage] = useState("");
  const [testError, setTestError] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [editingProvider, setEditingProvider] = useState<Provider | null>(null);

  // Load saved configs when modal opens
  useEffect(() => {
    if (isOpen) {
      const configs = getAllSavedConfigs();
      setSavedConfigs(configs);
      loadProviderConfig(selectedProvider as Provider);
    }
  }, [isOpen, selectedProvider]);

  const loadProviderConfig = (provider: Provider) => {
    const saved = getConfigForProvider(provider);
    if (saved) {
      setModel(saved.model);
      setApiKey(saved.apiKey);
      setEditingProvider(provider);
    } else {
      setModel("");
      setApiKey("");
      setEditingProvider(null);
    }
    setTestStatus("idle");
    setTestMessage("");
    setTestError("");
  };

  const handleProviderChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const provider = e.target.value as Provider;
    setSelectedProvider(provider);
    loadProviderConfig(provider);
  };

  const handleModelChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setModel(e.target.value);
    setTestStatus("idle");
    setTestMessage("");
    setTestError("");
  };

  const handleApiKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setApiKey(e.target.value);
    setTestStatus("idle");
    setTestMessage("");
    setTestError("");
  };

  const handleSaveConfig = () => {
    if (!selectedProvider || !model || !apiKey) {
      setTestStatus("error");
      setTestError("Please fill in all fields");
      return;
    }

    const success = saveConfig({
      provider: selectedProvider as Provider,
      model,
      apiKey,
      savedAt: Date.now(),
    });

    if (success) {
      setTestStatus("success");
      setTestMessage("Configuration saved successfully!");
      setTestError("");
      setEditingProvider(selectedProvider as Provider);
      const configs = getAllSavedConfigs();
      setSavedConfigs(configs);
    } else {
      setTestStatus("error");
      setTestMessage("Failed to save configuration");
      setTestError("Could not save to local storage");
    }
  };

  const handleTestApiKey = async () => {
    if (!selectedProvider || !model || !apiKey) {
      setTestStatus("error");
      setTestError("Please fill in all fields");
      return;
    }

    setTestStatus("loading");
    setTestMessage("");
    setTestError("");

    const result = await testApiKey(
      selectedProvider as Provider,
      model,
      apiKey
    );

    if (result.valid) {
      setTestStatus("success");
      setTestMessage("API key is valid! You can now save it.");
      setTestError("");
    } else {
      setTestStatus("error");
      setTestMessage("API key validation failed");
      setTestError(result.error || "");
    }
  };

  const handleDeleteConfig = (provider: Provider) => {
    if (confirm(`Delete configuration for ${provider}?`)) {
      deleteConfig(provider);
      const configs = getAllSavedConfigs();
      setSavedConfigs(configs);
      if (selectedProvider === provider) {
        setModel("");
        setApiKey("");
        setEditingProvider(null);
      }
      setTestStatus("success");
      setTestMessage("Configuration deleted successfully!");
    }
  };

  const availableModels =
    selectedProvider && selectedProvider in PROVIDER_MODELS
      ? PROVIDER_MODELS[selectedProvider as Provider]
      : [];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white dark:bg-slate-800 border-b border-gray-200 dark:border-gray-700 p-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            API Configuration Manager
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            <svg
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200 dark:border-gray-700 px-6">
          <div className="flex gap-8">
            <button
              onClick={() => {
                setCurrentTab("manage");
                const configs = getAllSavedConfigs();
                setSavedConfigs(configs);
              }}
              className={`py-4 px-2 font-medium border-b-2 transition-colors ${
                currentTab === "manage"
                  ? "border-blue-600 text-blue-600 dark:text-blue-400"
                  : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
              }`}
            >
              Manage Configs
            </button>
            <button
              onClick={() => setCurrentTab("add")}
              className={`py-4 px-2 font-medium border-b-2 transition-colors ${
                currentTab === "add"
                  ? "border-blue-600 text-blue-600 dark:text-blue-400"
                  : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200"
              }`}
            >
              Add/Edit Config
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Manage Tab */}
          {currentTab === "manage" && (
            <div className="space-y-4">
              {savedConfigs.length === 0 ? (
                <div className="text-center py-12">
                  <svg
                    className="mx-auto h-12 w-12 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 6v6m0 0v6m0-6h6m0 0h6m-6-6H6"
                    />
                  </svg>
                  <p className="mt-4 text-gray-600 dark:text-gray-400">
                    No configurations saved yet. Add one to get started!
                  </p>
                </div>
              ) : (
                <div className="grid gap-4">
                  {savedConfigs.map((config) => (
                    <div
                      key={config.provider}
                      className="p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <h3 className="font-semibold text-gray-900 dark:text-white capitalize">
                            {config.provider}
                          </h3>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                            Model: <span className="font-mono">{config.model}</span>
                          </p>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                            Saved:{" "}
                            {new Date(config.savedAt).toLocaleDateString()}{" "}
                            {new Date(config.savedAt).toLocaleTimeString()}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              setCurrentTab("add");
                              setSelectedProvider(config.provider);
                              loadProviderConfig(config.provider);
                            }}
                            className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() =>
                              handleDeleteConfig(config.provider)
                            }
                            className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded transition-colors"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Add/Edit Tab */}
          {currentTab === "add" && (
            <form className="space-y-6">
              {/* Provider Selection */}
              <div>
                <label
                  htmlFor="provider"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2"
                >
                  Model Provider <span className="text-red-500">*</span>
                </label>
                <select
                  id="provider"
                  value={selectedProvider}
                  onChange={handleProviderChange}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-slate-700 dark:text-white transition-colors"
                >
                  <option value="">Select a provider...</option>
                  <option value={PROVIDERS.GEMINI}>Google Gemini</option>
                  <option value={PROVIDERS.GROQ}>Groq</option>
                </select>
              </div>

              {/* Model Selection */}
              <div>
                <label
                  htmlFor="model"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2"
                >
                  Model <span className="text-red-500">*</span>
                </label>
                <select
                  id="model"
                  value={model}
                  onChange={handleModelChange}
                  disabled={!selectedProvider}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-slate-700 dark:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <option value="">
                    {selectedProvider
                      ? "Select a model..."
                      : "Select a provider first"}
                  </option>
                  {availableModels.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              {/* API Key Input */}
              <div>
                <label
                  htmlFor="apiKey"
                  className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2"
                >
                  API Key <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showApiKey ? "text" : "password"}
                    id="apiKey"
                    value={apiKey}
                    onChange={handleApiKeyChange}
                    placeholder="Enter your API key"
                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-slate-700 dark:text-white transition-colors pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                  >
                    {showApiKey ? (
                      <svg
                        className="h-5 w-5"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                        <path
                          fillRule="evenodd"
                          d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : (
                      <svg
                        className="h-5 w-5"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-14-14zM10 3C6.241 3 2.856 4.869 1 7.742V3a1 1 0 00-2 0v5a1 1 0 001 1h5a1 1 0 000-2H3.242C4.856 5.362 7.206 4 10 4c3.59 0 6.748 2.115 8.292 5.167a1 1 0 01-.977 1.457A9.002 9.002 0 0010 3z"
                          clipRule="evenodd"
                        />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* Info about current status */}
              {editingProvider && (
                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg">
                  <p className="text-sm text-blue-800 dark:text-blue-200">
                    ℹ️ Editing existing configuration for{" "}
                    <span className="font-semibold capitalize">
                      {editingProvider}
                    </span>
                  </p>
                </div>
              )}

              {/* Buttons */}
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={handleTestApiKey}
                  disabled={
                    testStatus === "loading" ||
                    !selectedProvider ||
                    !model ||
                    !apiKey
                  }
                  className="flex-1 px-4 py-2 bg-gray-600 hover:bg-gray-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  {testStatus === "loading" && (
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
                  {testStatus === "loading" ? "Testing..." : "Test API Key"}
                </button>
                <button
                  type="button"
                  onClick={handleSaveConfig}
                  disabled={!selectedProvider || !model || !apiKey}
                  className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors"
                >
                  Save Configuration
                </button>
              </div>
            </form>
          )}

          {/* Success Message */}
          {testStatus === "success" && (
            <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0">
                  <svg
                    className="h-5 w-5 text-green-600 dark:text-green-400"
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
                    {testMessage}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Error Message */}
          {testStatus === "error" && (
            <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-lg">
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0">
                  <svg
                    className="h-5 w-5 text-red-600 dark:text-red-400"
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
                    {testMessage}
                  </h3>
                  {testError && (
                    <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                      {testError}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-200 dark:border-gray-700 p-6 bg-gray-50 dark:bg-slate-700">
          <button
            onClick={onClose}
            className="w-full px-4 py-2 bg-gray-300 hover:bg-gray-400 dark:bg-slate-600 dark:hover:bg-slate-500 text-gray-900 dark:text-white font-medium rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
