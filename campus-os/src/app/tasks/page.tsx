import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function TasksPage() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Task Manager</CardTitle>
          <Badge variant="outline">Milestone 3</Badge>
        </div>
        <CardDescription>
          Create, edit, prioritize, and complete assignments and reminders.
        </CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        This page will connect to Supabase PostgreSQL via{" "}
        <code className="rounded bg-muted px-1 py-0.5 text-foreground">
          /api/tasks
        </code>{" "}
        in Milestone 3.
      </CardContent>
    </Card>
  );
}
