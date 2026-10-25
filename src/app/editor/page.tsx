import AudioPlayback from "../../components/editor/AudioPlayback";
import EditorLayout from "../../components/editor/EditorLayout";
import ProjectPersistence from "../../components/editor/ProjectPersistence";
import UpgradeModal from "../../components/editor/UpgradeModal";

export default function EditorPage() {
  return (
    <>
      <AudioPlayback />
      <ProjectPersistence />
      <EditorLayout />
      <UpgradeModal />
    </>
  );
}