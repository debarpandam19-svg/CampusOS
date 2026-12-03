import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NAV_ITEMS } from "@/components/layout/nav-items";

export default function DashboardPage() {
  const modules = NAV_ITEMS.filter((item) => item.href !== "/");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            Welcome to CAMPUS OS
          </h2>
          <p className="text-sm text-muted-foreground">
            Your personal command centre for college life, learning, and
            projects.
          </p>
        </div>
        <Badge variant="secondary">Milestone 1: App Shell Ready</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {modules.map((mod) => {
          const Icon = mod.icon;
          return (
            <Card key={mod.href} className="flex flex-col justify-between">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{mod.label}</CardTitle>
                  <Icon className="size-4 text-muted-foreground" />
                </div>
                <CardDescription>{mod.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <Link href={mod.href}>
                  <Button variant="outline" size="sm" className="w-full">
                    Open {mod.label}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
