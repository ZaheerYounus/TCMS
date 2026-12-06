"use client";

import { useState, useEffect, useRef } from "react";
import {
  UploadCloud,
  Smartphone,
  Check,
  Eye,
  X,
  CheckCircle2,
  Image as ImageIcon,
  Loader2
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MobileScansInbox } from "@/components/letters/MobileScansInbox";

export function base64ScanToFile(scan: any): File | null {
  if (!scan?.imageBase64) return null;
  try {
    const parts = scan.imageBase64.split(",");
    const b64 = parts.length > 1 ? parts[1] : parts[0];
    const headerMime = parts.length > 1 ? parts[0].split(":")[1]?.split(";")[0] : "";
    const mime = headerMime || scan.mimeType || "image/jpeg";
    const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : mime.includes("pdf") ? "pdf" : "jpg";
    const binaryString = atob(b64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return new File([bytes], `mobile_scan_${scan.id || Date.now()}.${ext}`, { type: mime });
  } catch (e) {
    console.warn("Base64 conversion error:", e);
    return null;
  }
}

interface LetterUploadZoneProps {
  title?: string;
  subtitle?: string;
  uploading: boolean;
  uploadSuccess: string;
  onFileSelected: (file: File, scanPreExtracted?: any) => Promise<void> | void;
}

export function LetterUploadZone({
  title = "Upload / Mobile Scan Document",
  subtitle = "Drop letter (Word .docx/.doc, PDF, Image) or pick from Mobile Inwards",
  uploading,
  uploadSuccess,
  onFileSelected,
}: LetterUploadZoneProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showMobileInbox, setShowMobileInbox] = useState(false);
  const [mobileScansList, setMobileScansList] = useState<any[]>([]);
  const [activeLoadedScan, setActiveLoadedScan] = useState<any | null>(null);
  const [viewingScanImage, setViewingScanImage] = useState<string | null>(null);
  const [newScanAlert, setNewScanAlert] = useState<any | null>(null);

  const fetchRecentMobileScans = async () => {
    try {
      const res = await fetch("/api/letters/mobile-uploads?status=ALL");
      const data = await res.json();
      if (data?.uploads && Array.isArray(data.uploads)) {
        setMobileScansList((prev) => {
          if (prev.length > 0 && data.uploads.length > prev.length) {
            const newest = data.uploads[0];
            if (newest && newest.id !== prev[0]?.id && newest.status === "PENDING") {
              setNewScanAlert(newest);
            }
          }
          return data.uploads;
        });
      }
    } catch {
      // silent
    }
  };

  useEffect(() => {
    fetchRecentMobileScans();
    const timer = setInterval(fetchRecentMobileScans, 6000);
    return () => clearInterval(timer);
  }, []);

  const handleLoadFromMobileScan = async (scan: any) => {
    if (!scan) return;
    setActiveLoadedScan(scan);
    setNewScanAlert(null);
    setShowMobileInbox(false);

    fetch("/api/letters/mobile-uploads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: scan.id, status: "PROCESSED" }),
    }).catch(() => {});

    const file = base64ScanToFile(scan);
    if (file) {
      await onFileSelected(file, scan.extractedData || undefined);
    }
  };

  return (
    <div className="space-y-2.5 no-print">
      <MobileScansInbox
        open={showMobileInbox}
        onOpenChange={setShowMobileInbox}
        onSelectScan={handleLoadFromMobileScan}
      />

      <Card className="border-dashed border-2 border-slate-300 bg-slate-50/70 hover:bg-slate-50 transition-all">
        <CardContent className="p-3.5 space-y-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.doc,.txt,.jpg,.jpeg,.png,.webp,image/*,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                onFileSelected(f);
                if (fileInputRef.current) fileInputRef.current.value = "";
              }
            }}
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div
              onClick={() => !uploading && fileInputRef.current?.click()}
              className="flex items-center gap-2.5 cursor-pointer group flex-1 min-w-0"
            >
              <div className="p-2 rounded-lg bg-orange-100 text-[#F37021] group-hover:scale-105 transition-transform shrink-0">
                {uploading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[#0B2B5E]" />
                ) : (
                  <UploadCloud className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5 flex-wrap">
                  <span>{title}</span>
                  <Badge variant="outline" className="text-[10px] bg-white text-[#F37021] border-orange-200 py-0">
                    AI Vision &amp; Docx
                  </Badge>
                </div>
                <p className="text-[11px] text-slate-500 truncate">
                  {uploading ? "Reading document & auto-populating fields..." : subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                type="button"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="h-7 text-[11px] bg-[#0B2B5E] hover:bg-[#103a7a] text-white font-bold px-2.5"
              >
                Browse
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowMobileInbox(true)}
                disabled={uploading}
                className="h-7 text-[11px] border-amber-300 bg-amber-50 hover:bg-amber-100 text-[#0B2B5E] font-bold px-2.5 flex items-center gap-1 relative"
              >
                <Smartphone className="h-3.5 w-3.5 text-[#F37021]" />
                <span>Mobile Inwards ({mobileScansList.length})</span>
                {mobileScansList.some((s) => s.status === "PENDING") && (
                  <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                )}
              </Button>
            </div>
          </div>

          {uploadSuccess && (
            <div className="text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md p-2 flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              <span>{uploadSuccess}</span>
            </div>
          )}

          {/* New Incoming Mobile Scan Alert */}
          {newScanAlert && (
            <div className="p-2 bg-gradient-to-r from-amber-500 to-orange-600 text-white rounded-lg shadow-xs flex items-center justify-between text-[11px]">
              <span className="font-semibold truncate">
                📱 New Mobile Scan: {newScanAlert.notes || newScanAlert.extractedData?.deceased || "Uploaded"}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleLoadFromMobileScan(newScanAlert)}
                  className="h-6 text-[10px] bg-white text-[#0B2B5E] hover:bg-white/90 font-bold px-2"
                >
                  ⚡ Load Now
                </Button>
                <button type="button" onClick={() => setNewScanAlert(null)} className="text-white/80 hover:text-white">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Active Loaded Scan Banner */}
          {activeLoadedScan && (
            <div className="p-2 rounded-lg bg-blue-50/90 border border-blue-200 flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={activeLoadedScan.imageBase64}
                  alt="Loaded scan"
                  onClick={() => setViewingScanImage(activeLoadedScan.imageBase64)}
                  className="h-8 w-7 rounded object-cover border border-blue-300 cursor-pointer shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-bold text-[#0B2B5E] flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3 text-emerald-600 shrink-0" />
                    <span className="truncate">Mobile Scan Applied</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setViewingScanImage(activeLoadedScan.imageBase64)}
                  className="h-6 text-[10px] px-2"
                >
                  <Eye className="h-3 w-3 mr-1" /> View Photo
                </Button>
                <button type="button" onClick={() => setActiveLoadedScan(null)} className="text-slate-400 hover:text-slate-600 p-0.5">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Quick-Pick Strip of Latest 2 Mobile Scans */}
          {mobileScansList.length > 0 && (
            <div className="pt-1 border-t border-slate-200/70 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-bold text-[#0B2B5E]">
                <span className="flex items-center gap-1">
                  <Smartphone className="h-3 w-3 text-[#F37021]" />
                  Recent Mobile Scans (موبائل ان ورڈز):
                </span>
                <button
                  type="button"
                  onClick={() => setShowMobileInbox(true)}
                  className="text-[#0B2B5E] hover:underline"
                >
                  Open Inbox ({mobileScansList.length}) &rarr;
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {mobileScansList.slice(0, 2).map((scan) => {
                  const ed = scan.extractedData || {};
                  const label = ed.deceased ? `Late ${ed.deceased}` : scan.notes || scan.category?.replace(/_/g, " ") || "Mobile Scan";
                  return (
                    <div
                      key={scan.id}
                      className="flex items-center gap-2 p-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#0B2B5E]/40 text-[10px]"
                    >
                      <img
                        src={scan.imageBase64}
                        alt="Scan"
                        onClick={() => setViewingScanImage(scan.imageBase64)}
                        className="h-9 w-8 rounded object-cover border cursor-pointer shrink-0"
                        title="Preview photo"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-slate-800 truncate">{label}</div>
                        <div className="text-slate-500 truncate">{ed.folio ? `Folio ${ed.folio}` : scan.userName}</div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        disabled={uploading}
                        onClick={() => handleLoadFromMobileScan(scan)}
                        className="h-6 text-[10px] px-2 bg-[#0B2B5E] hover:bg-[#103a7a] text-white font-bold shrink-0"
                      >
                        ⚡ Load
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Photo Inspector Modal */}
      <Dialog open={!!viewingScanImage} onOpenChange={() => setViewingScanImage(null)}>
        <DialogContent className="max-w-4xl p-3 bg-slate-950 border-slate-800 text-white">
          <DialogHeader className="p-2 pb-2 border-b border-slate-800">
            <DialogTitle className="text-sm font-bold text-white flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-amber-400" />
              Mobile Scan Inspector
            </DialogTitle>
          </DialogHeader>
          <div className="p-2 max-h-[80vh] overflow-auto flex items-center justify-center bg-black/40 rounded-lg">
            {viewingScanImage && (
              <img
                src={viewingScanImage}
                alt="Mobile scan full size"
                className="max-h-[75vh] w-auto object-contain rounded-md"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
