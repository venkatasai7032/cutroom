import AudioPlayback from "../../components/editor/AudioPlayback";
import AudioMixPlayback from "../../components/editor/AudioMixPlayback";
import Notice from "../../components/editor/Notice";
import GradeDefs from "../../components/editor/GradeDefs";
import EditorLayout from "../../components/editor/EditorLayout";
import ProjectPersistence from "../../components/editor/ProjectPersistence";
import PwaRegister from "../../components/editor/PwaRegister";
import PluginBridge from "../../components/editor/PluginBridge";
import DesktopOnlyHelp from "../../components/editor/DesktopOnlyHelp";
import DropImport from "../../components/editor/DropImport";

export default function EditorPage() {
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
      <DesktopOnlyHelp />
      <DropImport />
    </>
  );
}
