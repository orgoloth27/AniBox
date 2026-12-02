"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="dark"
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast:
            "bg-[#1b2228] text-slate-100 border border-slate-700/90 shadow-lg",
          description: "text-slate-400",
          actionButton: "bg-[#00e054] text-[#09120c]",
          cancelButton: "bg-slate-800 text-slate-200",
        },
      }}
      {...props}
    />
  );
}
