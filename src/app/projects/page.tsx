import type { Metadata } from "next";
import ProjectLibrary from "../../components/projects/ProjectLibrary";

export const metadata: Metadata = {
  title: "Projects · Cutroom",
  description: "Every Cutroom project, stored on your device.",
};

export default function ProjectsPage() {
  return <ProjectLibrary />;
}
