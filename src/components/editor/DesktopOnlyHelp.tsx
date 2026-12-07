"use client";

import { useIsMobile } from "../../lib/useIsMobile";
import HelpButton from "./HelpButton";

/** Renders HelpButton only on desktop; hidden on mobile so it never covers
 * the mobile toolbar. */
export default function DesktopOnlyHelp() {
  const isMobile = useIsMobile();
  if (isMobile) return null;
  return <HelpButton />;
}
