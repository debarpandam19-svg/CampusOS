import {
  LayoutDashboard,
  CheckSquare,
  BookOpen,
  FolderKanban,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  description: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/",
    icon: LayoutDashboard,
    description: "Daily overview and upcoming deadlines",
  },
  {
    label: "Tasks",
    href: "/tasks",
    icon: CheckSquare,
    description: "Assignments, reminders, and priorities",
  },
  {
    label: "Learning",
    href: "/learning",
    icon: BookOpen,
    description: "Subjects, topics, and study progress",
  },
  {
    label: "Projects",
    href: "/projects",
    icon: FolderKanban,
    description: "Academic and personal project milestones",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    description: "Workspace, Campus Mentor, and account preferences",
  },
];
