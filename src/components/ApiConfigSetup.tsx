"use client";

import { useState } from "react";
import {
  PROVIDERS,
  PROVIDER_MODELS,
  ApiKeyConfig,
  testApiKey,
  Provider,
} from "@/lib/apiConfig";

type TestStatus = "idle" | "loading" | "success" | "error";

export default function ApiConfigSetup() {
  const [config, setConfig] = useState<ApiKeyConfig>({
    provider: "",
    model: "",
    apiKey: "",
  });

  const [testStatus, setTestStatus] = useState<TestStatus>("idle");
  const [testMessage, setTestMessage] = useState("");
  const [testError, setTestError] = useState("");

  const handleProviderChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const provider = e.target.value as Provider;
    setConfig({
      provider,
      model: "", // Reset model when provider changes
      apiKey: config.apiKey,
    });
    setTestStatus("idle");
    setTestMessage("");
    setTestError("");
  };

  const handleModelChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setConfig({
      ...config,
      model: e.target.value,
    });
    setTestStatus("idle");
    setTestMessage("");
    setTestError("");
  };

  const handleApiKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setConfig({
      ...config,
      apiKey: e.target.value,
    });
    setTestStatus("idle");
    setTestMessage("");
    setTestError("");
  };

  const handleTestApiKey = async () => {
    if (!config.provider || !config.model || !config.apiKey) {
      setTestStatus("error");
      setTestError("Please fill in all fields");
      return;
    }

    setTestStatus("loading");
    setTestMessage("");
    setTestError("");

    const result = await testApiKey(
      config.provider,
      config.model,
      config.apiKey
    );

    if (result.valid) {
      setTestStatus("success");
      setTestMessage(result.message);
      setTestError("");
    } else {
      setTestStatus("error");
      setTestMessage(result.message);
      setTestError(result.error || "");
    }
  };

  const availableModels =
    config.provider && config.provider in PROVIDER_MODELS
      ? PROVIDER_MODELS[config.provider as Provider]
      : [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl p-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
              API Configuration
            </h1>
            <p className="text-gray-600 dark:text-gray-300">
              Configure your AI model provider and API key
            </p>
          </div>

          {/* Form */}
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
                value={config.provider}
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
                value={config.model}
                onChange={handleModelChange}
                disabled={!config.provider}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-slate-700 dark:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <option value="">
                  {config.provider
                    ? "Select a model..."
                    : "Select a provider first"}
                </option>
                {availableModels.map((model) => (
                  <option key={model} value={model}>
                    {model}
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
              <input
                type="password"
                id="apiKey"
                value={config.apiKey}
                onChange={handleApiKeyChange}
                placeholder="Enter your API key"
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-slate-700 dark:text-white transition-colors"
              />
            </div>

            {/* Test Button */}
            <button
              type="button"
              onClick={handleTestApiKey}
              disabled={testStatus === "loading" || !config.provider || !config.model || !config.apiKey}
              className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2"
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
          </form>

          {/* Success Message */}
          {testStatus === "success" && (
            <div className="mt-6 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg">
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
            <div className="mt-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-lg">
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

          {/* Info Box */}
          <div className="mt-8 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg">
            <p className="text-sm text-blue-800 dark:text-blue-200">
              ℹ️ Your API keys are tested against your FastAPI backend running on
              localhost:8000. Make sure the backend is running before testing.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
