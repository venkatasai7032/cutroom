import AudioPlayback from "../../components/editor/AudioPlayback";
import EditorLayout from "../../components/editor/EditorLayout";
import UpgradeModal from "../../components/editor/UpgradeModal";

export default function EditorPage() {
  return (
    <>
      <AudioPlayback />
      <EditorLayout />
      <UpgradeModal />
    </>
  );
}