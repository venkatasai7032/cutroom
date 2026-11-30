import AudioPlayback from "../../components/editor/AudioPlayback";
import GradeDefs from "../../components/editor/GradeDefs";
import EditorLayout from "../../components/editor/EditorLayout";
import ProjectPersistence from "../../components/editor/ProjectPersistence";
import PluginBridge from "../../components/editor/PluginBridge";
import UpgradeModal from "../../components/editor/UpgradeModal";

export default function EditorPage() {
  return (
    <>
      <AudioPlayback />
      <GradeDefs />
      <ProjectPersistence />
      <PluginBridge />
      <EditorLayout />
      <UpgradeModal />
    </>
  );
}