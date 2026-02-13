import { ApiKeyConfig, Provider } from "./apiConfig";

const STORAGE_KEY = "inspectrai_api_configs";

export interface SavedApiConfig {
  provider: Provider;
  model: string;
  apiKey: string;
  savedAt: number;
}

export interface StorageData {
  configs: SavedApiConfig[];
}

// Initialize localStorage if needed
function ensureStorage(): StorageData {
  try {
    const existing = localStorage.getItem(STORAGE_KEY);
    if (existing) {
      return JSON.parse(existing);
    }
  } catch (error) {
    console.error("Error reading localStorage:", error);
  }
  return { configs: [] };
}

// Get all saved configs
export function getAllSavedConfigs(): SavedApiConfig[] {
  const data = ensureStorage();
  return data.configs || [];
}

// Get config for a specific provider
export function getConfigForProvider(provider: Provider): SavedApiConfig | null {
  const configs = getAllSavedConfigs();
  const config = configs.find((c) => c.provider === provider);
  return config || null;
}

// Save or update config for a provider
export function saveConfig(config: SavedApiConfig): boolean {
  try {
    const data = ensureStorage();
    const existingIndex = data.configs.findIndex(
      (c) => c.provider === config.provider
    );

    if (existingIndex >= 0) {
      // Update existing
      data.configs[existingIndex] = {
        ...config,
        savedAt: Date.now(),
      };
    } else {
      // Add new
      data.configs.push({
        ...config,
        savedAt: Date.now(),
      });
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error("Error saving to localStorage:", error);
    return false;
  }
}

// Delete config for a provider
export function deleteConfig(provider: Provider): boolean {
  try {
    const data = ensureStorage();
    data.configs = data.configs.filter((c) => c.provider !== provider);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error("Error deleting from localStorage:", error);
    return false;
  }
}

// Clear all configs
export function clearAllConfigs(): boolean {
  try {
    localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch (error) {
    console.error("Error clearing localStorage:", error);
    return false;
  }
}
