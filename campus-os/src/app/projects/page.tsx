import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function ProjectsPage() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Project Manager</CardTitle>
          <Badge variant="outline">Milestone 5</Badge>
        </div>
        <CardDescription>
          Track personal and academic projects along with their milestones.
        </CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        This page will connect to{" "}
        <code className="rounded bg-muted px-1 py-0.5 text-foreground">
          /api/projects
        </code>{" "}
        and{" "}
        <code className="rounded bg-muted px-1 py-0.5 text-foreground">
          /api/milestones
        </code>{" "}
        in Milestone 5.
      </CardContent>
    </Card>
  );
}
