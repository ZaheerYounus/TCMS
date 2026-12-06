"use client";

import { Maximize2, Minimize2, ExternalLink, FileSignature } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useDedicatedMode } from "@/components/layout/DedicatedModeContext";

interface DedicatedWorkspaceBarProps {
  title: string;
  subtitle?: string;
  getSnapshot?: () => Record<string, any>;
}

export function DedicatedWorkspaceBar({
  title,
  subtitle,
  getSnapshot,
}: DedicatedWorkspaceBarProps) {
  const { isDedicated, setDedicated, openInNewTab } = useDedicatedMode();

  if (isDedicated) {
    return (
      <div className="sticky top-0 z-40 bg-[#0B2B5E] text-white px-4 py-2 shadow-md flex flex-wrap items-center justify-between gap-2 no-print border-b-2 border-[#F37021]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 rounded-lg bg-[#F37021] text-white shrink-0">
            <FileSignature className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-xs sm:text-sm font-extrabold truncate">{title}</h2>
              <Badge className="bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 text-[10px] py-0 hidden sm:inline-flex">
                Dedicated Focus Workspace
              </Badge>
            </div>
            {subtitle && (
              <p className="text-[11px] text-blue-200 truncate">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => openInNewTab(getSnapshot ? getSnapshot() : undefined)}
            className="h-7 text-[11px] text-blue-100 hover:text-white hover:bg-white/10 gap-1.5"
            title="Open this letter in a dedicated browser tab"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Open in New Tab</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setDedicated(false)}
            className="h-7 text-[11px] bg-white text-[#0B2B5E] hover:bg-slate-100 font-bold gap-1.5"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            <span>Exit Dedicated View</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-3 border-b border-slate-200/80 no-print">
      <div className="min-w-0">
        <h2 className="text-sm font-extrabold text-[#0B2B5E] truncate">{title}</h2>
        {subtitle && (
          <p className="text-[11px] text-slate-500 truncate">{subtitle}</p>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setDedicated(true)}
          className="h-7 text-[11px] border-[#0B2B5E]/30 text-[#0B2B5E] hover:bg-blue-50 font-semibold gap-1.5"
          title="Expand to full dedicated workspace without menus"
        >
          <Maximize2 className="h-3.5 w-3.5 text-[#F37021]" />
          <span>Dedicated Fullscreen</span>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => openInNewTab(getSnapshot ? getSnapshot() : undefined)}
          className="h-7 text-[11px] border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold gap-1"
          title="Open in a clean new browser tab"
        >
          <ExternalLink className="h-3 w-3" />
          <span className="hidden sm:inline">New Tab</span>
        </Button>
      </div>
    </div>
  );
}
