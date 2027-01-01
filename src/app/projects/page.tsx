import type { Metadata } from "next";
import ProjectLibrary from "../../components/projects/ProjectLibrary";
import AdSlot from "../../components/ads/AdSlot";

export const metadata: Metadata = {
  title: "Projects · Cutroom",
  description: "Every Cutroom project, stored on your device.",
};

export default function ProjectsPage() {
  return (
    <>
      <ProjectLibrary />
      <div className="bg-neutral-950 px-4 pb-12">
        <AdSlot
          slotId={process.env.NEXT_PUBLIC_ADSENSE_SLOT_PROJECTS}
          className="mx-auto w-full max-w-3xl"
        />
      </div>
    </>
  );
}
