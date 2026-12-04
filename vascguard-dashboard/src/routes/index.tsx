import { createFileRoute } from "@tanstack/react-router";

import { RobotFace } from "@/components/vascguard/robot-face";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "VascGuard AI — หน้าจอหุ่นยนต์" }] }),
  component: RobotFace,
});
