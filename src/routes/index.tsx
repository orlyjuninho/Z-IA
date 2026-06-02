import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sparkles, MessageSquare, Cpu, FolderKanban } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Claude Browser — Seu cliente Claude + IA local" },
      { name: "description", content: "Converse com Claude e sua IA local, organize por projetos, gere artefatos." },
    ],
  }),
  component: Landing,
});

function Landing() {
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/app", replace: true });
    });
  }, [navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-accent/20">
      <div className="container mx-auto px-4 py-20 max-w-5xl">
        <div className="text-center space-y-6">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-primary/10">
            <Sparkles className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-5xl md:text-6xl font-bold tracking-tight">
            Seu próprio <span className="text-primary">Claude Browser</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Converse com Claude usando sua API, alterne para sua IA local via Ollama,
            organize por projetos e gere artefatos para download.
          </p>
          <div className="flex gap-3 justify-center">
            <Button size="lg" onClick={() => navigate({ to: "/auth" })}>
              Começar agora
            </Button>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6 mt-20">
          <Feature icon={MessageSquare} title="Chat com streaming" desc="Respostas em tempo real do Claude ou da sua IA local, com markdown e código." />
          <Feature icon={Cpu} title="IA local + Claude" desc="Alterne entre Anthropic API e seu Ollama através do seu túnel privado." />
          <Feature icon={FolderKanban} title="Projetos & Artefatos" desc="Contexto fixo por projeto e geração de PDF/Markdown para download." />
        </div>
      </div>
    </div>
  );
}

function Feature({ icon: Icon, title, desc }: { icon: typeof Sparkles; title: string; desc: string }) {
  return (
    <div className="rounded-2xl border bg-card p-6 space-y-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
        <Icon className="h-5 w-5 text-primary" />
      </div>
      <h3 className="font-semibold">{title}</h3>
      <p className="text-sm text-muted-foreground">{desc}</p>
    </div>
  );
}
