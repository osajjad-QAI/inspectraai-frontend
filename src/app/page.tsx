"use client";

import { useState } from "react";
import ApiConfigModal from "@/components/ApiConfigModal";
import ProjectSourceSetup from "@/components/ProjectSourceSetup";
import TestingSetup from "@/components/TestingSetup";

type CurrentView = "project" | "testing";

export default function Home() {
  const [isApiConfigOpen, setIsApiConfigOpen] = useState(false);
  const [currentView, setCurrentView] = useState<CurrentView>("project");
  const [selectedProjectPath, setSelectedProjectPath] = useState("");

  const handleTestingClick = (projectPath: string) => {
    setSelectedProjectPath(projectPath);
    setCurrentView("testing");
  };

  const navButtonClass = (view: CurrentView) =>
    `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors border disabled:opacity-50 disabled:cursor-not-allowed ${
      currentView === view
        ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-100"
        : "border-transparent text-slate-300 hover:text-white hover:bg-slate-800/70"
    }`;

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(16,185,129,0.18),_transparent_45%),radial-gradient(circle_at_20%_20%,_rgba(251,191,36,0.15),_transparent_40%)] bg-slate-50">
      <div className="h-screen grid grid-cols-1 lg:grid-cols-[260px_1fr] overflow-hidden">
        <aside className="bg-slate-950 text-slate-100 border-r border-slate-800/70 h-screen sticky top-0 overflow-hidden">
          <div className="px-6 py-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-emerald-400/20 text-emerald-200 flex items-center justify-center font-semibold">
                IN
              </div>
              <div>
                <p className="text-lg font-semibold tracking-tight">Inspectra</p>
                <p className="text-xs text-slate-400">Analysis Dashboard</p>
              </div>
            </div>
          </div>

          <div className="px-4 py-2">
            <p className="px-3 text-xs uppercase tracking-[0.2em] text-slate-500">
              Workflow
            </p>
            <div className="mt-3 space-y-2">
              <button
                className={navButtonClass("project")}
                onClick={() => setCurrentView("project")}
              >
                <span className="h-2 w-2 rounded-full bg-emerald-300"></span>
                Project Setup
              </button>
              <button
                className={navButtonClass("testing")}
                onClick={() => setCurrentView("testing")}
                disabled={!selectedProjectPath}
                title={!selectedProjectPath ? "Select a project source first" : ""}
              >
                <span className="h-2 w-2 rounded-full bg-amber-300"></span>
                Testing Center
              </button>
            </div>
          </div>

          <div className="px-6 py-6 mt-8 border-t border-slate-800/70">
            <div className="rounded-xl bg-slate-900/70 border border-slate-800 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Project</p>
              <p className="mt-2 text-sm text-slate-200 truncate">
                {selectedProjectPath || "No project selected"}
              </p>
            </div>
          </div>
        </aside>

        <div className="flex flex-col h-screen overflow-y-auto">
          <header className="px-6 lg:px-10 py-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Dashboard</p>
                <h1 className="text-3xl font-semibold text-slate-900">Project Intelligence</h1>
                <p className="text-sm text-slate-600 mt-2 max-w-xl">
                  Set up a source, upload, and launch analysis in a clean, guided flow.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => setIsApiConfigOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors"
                >
                  API Configuration
                </button>
                {currentView === "testing" && (
                  <button
                    onClick={() => setCurrentView("project")}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-white transition-colors"
                  >
                    Back to Source
                  </button>
                )}
              </div>
            </div>
          </header>

          <main className="flex-1 px-6 lg:px-10 pb-12">
            <section className="space-y-6">
              {currentView === "project" && (
                <ProjectSourceSetup onTestingClick={handleTestingClick} />
              )}
              {currentView === "testing" && (
                <TestingSetup projectPath={selectedProjectPath} onBackClick={() => setCurrentView("project")} />
              )}
            </section>
          </main>
        </div>
      </div>

      <ApiConfigModal
        isOpen={isApiConfigOpen}
        onClose={() => setIsApiConfigOpen(false)}
      />
    </div>
  );
}

