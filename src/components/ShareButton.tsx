"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function ShareButton({
  label = "Partager",
  toastMessage = "Lien copié dans le presse-papiers !",
}: {
  label?: string;
  toastMessage?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      toast.success(toastMessage);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Impossible de copier le lien.");
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleCopy}
      className="shrink-0 whitespace-nowrap"
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-[#00e054]" />
      ) : (
        <Share2 className="h-3.5 w-3.5" />
      )}
      {copied ? "Copié !" : label}
    </Button>
  );
}
