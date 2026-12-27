"use client";

import { use } from "react";
import ClassroomRoom from "@/components/ClassroomRoom";

export default function TeacherClassroomPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const { lessonId } = use(params);
  return <ClassroomRoom lessonId={lessonId} backHref="/dashboard/schedule" />;
}
