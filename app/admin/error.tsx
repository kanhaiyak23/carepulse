"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto flex h-screen max-w-md flex-col items-center justify-center space-y-6 text-center">
      <h1 className="header">Couldn&apos;t load appointments</h1>
      <p className="text-dark-700">The database didn&apos;t respond. Please try again in a moment.</p>
      <div className="flex gap-4">
        <Button className="shad-primary-btn" onClick={reset}>Try again</Button>
        <Button variant="outline" asChild><Link href="/">Home</Link></Button>
      </div>
    </div>
  );
}
