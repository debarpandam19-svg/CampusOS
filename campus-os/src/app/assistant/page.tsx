import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function AssistantPage() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>AI Assistant</CardTitle>
          <Badge variant="outline">Milestone 7</Badge>
        </div>
        <CardDescription>
          Explain concepts, summarise notes, and break down assignments with
          Gemini.
        </CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-muted-foreground">
        This page will send prompts to our server-side{" "}
        <code className="rounded bg-muted px-1 py-0.5 text-foreground">
          /api/ai
        </code>{" "}
        endpoint in Milestone 7.
      </CardContent>
    </Card>
  );
}
