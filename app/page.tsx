import React from "react";
import TopNavBar from "@/components/TopNavBar";
import Workspace from "@/components/Workspace";

// Customer chat and support-team console side by side (PRODUCT_SPEC.md section 3.1). The old
// "Assistant Thinking" and "Knowledge Base History" side panels are gone: their content is in
// "How this answer was made" under each reply.
export default function Home() {
  return (
    <div className="flex h-screen w-full flex-col">
      <TopNavBar />
      <Workspace />
    </div>
  );
}
