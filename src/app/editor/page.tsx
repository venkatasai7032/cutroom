import AudioPlayback from "../../components/editor/AudioPlayback";
import AudioMixPlayback from "../../components/editor/AudioMixPlayback";
import Notice from "../../components/editor/Notice";
import GradeDefs from "../../components/editor/GradeDefs";
import EditorLayout from "../../components/editor/EditorLayout";
import ProjectPersistence from "../../components/editor/ProjectPersistence";
import PwaRegister from "../../components/editor/PwaRegister";
import PluginBridge from "../../components/editor/PluginBridge";
import HelpButton from "../../components/editor/HelpButton";
import DropImport from "../../components/editor/DropImport";
import { useIsMobile } from "../../lib/useIsMobile";

export default function EditorPage() {
  const isMobile = useIsMobile();
  return (
    <>
      <AudioPlayback />
      <AudioMixPlayback />
      <Notice />
      <GradeDefs />
      <ProjectPersistence />
      <PwaRegister />
      <PluginBridge />
      <EditorLayout />
      {!isMobile && <HelpButton />}
      <DropImport />
    </>
  );
}
