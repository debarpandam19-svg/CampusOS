import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function LearningPage() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Learning Tracker</CardTitle>
          <Badge variant="outline">Milestone 4</Badge>
        </div>
        <CardDescription>
          Organise subjects into topics and monitor your learning progress.
        </CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        This page will connect to{" "}
        <code className="rounded bg-muted px-1 py-0.5 text-foreground">
          /api/subjects
        </code>{" "}
        and{" "}
        <code className="rounded bg-muted px-1 py-0.5 text-foreground">
          /api/topics
        </code>{" "}
        in Milestone 4.
      </CardContent>
    </Card>
  );
}
