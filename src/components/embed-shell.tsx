"use client";

import { useEffect, useState, type ReactNode } from "react";
import { postToParent, setEmbed } from "@/lib/client/api";

/**
 * Wraps an embedded page (an iframe on LearningPanda): holds the session in memory for API calls, tells
 * the parent page it is ready, and reports its height so the iframe can grow with the content.
 */
export function EmbedShell({ session, origins, page, children }: { session: string; origins: string[]; page: "kit" | "plan"; children: ReactNode }) {
  // Set before the children make any request.
  useState(() => {
    setEmbed(session, origins);
    return true;
  });
  useEffect(() => {
    postToParent({ type: "ptc:ready", page });
    let last = 0;
    const ro = new ResizeObserver(() => {
      const h = Math.ceil(document.documentElement.scrollHeight);
      if (Math.abs(h - last) > 4) {
        last = h;
        postToParent({ type: "ptc:resize", height: h });
      }
    });
    ro.observe(document.body);
    return () => ro.disconnect();
  }, [page]);
  return <>{children}</>;
}
