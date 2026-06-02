import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listConversations, createConversation } from "@/lib/chat.functions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MessageSquare, Plus, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/app/")({
  component: AppHome,
});

function AppHome() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const list = useServerFn(listConversations);
  const create = useServerFn(createConversation);
  const { data, isLoading } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => list(),
  });

  const newChat = async () => {
    const conv = await create({ data: {} });
    queryClient.invalidateQueries({ queryKey: ["conversations"] });
    navigate({ to: "/app/chat/$conversationId", params: { conversationId: conv.id } });
  };

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-3xl mx-auto p-6 md:p-10">
        <div className="text-center mb-10">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
            <Sparkles className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-3xl font-semibold">Como posso ajudar hoje?</h1>
          <p className="mt-2 text-muted-foreground">
            Crie uma nova conversa ou continue de onde parou.
          </p>
          <Button size="lg" className="mt-5 gap-2" onClick={newChat}>
            <Plus className="h-4 w-4" /> Nova conversa
          </Button>
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando…</p>
        ) : (data ?? []).length === 0 ? (
          <p className="text-center text-sm text-muted-foreground">
            Nenhuma conversa ainda. Que tal começar uma?
          </p>
        ) : (
          <div className="grid gap-2">
            <h2 className="text-sm font-semibold text-muted-foreground mb-1">Recentes</h2>
            {(data ?? []).map((c) => (
              <Card key={c.id} className="p-0 hover:bg-accent/40 transition-colors">
                <Link
                  to="/app/chat/$conversationId"
                  params={{ conversationId: c.id }}
                  className="flex items-center gap-3 p-3"
                >
                  <MessageSquare className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-sm">
                      {c.title || "Nova conversa"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {c.provider} · {c.model || "padrão"}
                    </div>
                  </div>
                </Link>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}