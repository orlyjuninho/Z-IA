import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  getSettings,
  saveSettings,
  listOllamaModels,
  testAnthropicKey,
  testOllamaConnection,
} from "@/lib/settings.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, Check } from "lucide-react";

export const Route = createFileRoute("/_authenticated/app/settings")({
  component: SettingsPage,
});

const CLAUDE_MODELS = [
  "claude-sonnet-4-5-20250929",
  "claude-sonnet-4-20250514",
  "claude-opus-4-1-20250805",
  "claude-3-5-haiku-20241022",
];

const OLLAMA_PRESETS = [
  "llama3.1",
  "llama3.1:8b",
  "llama3.1:70b",
  "llama3.2",
  "llama3.2:3b",
  "llama3.3",
  "qwen2.5",
  "qwen2.5:7b",
  "qwen2.5:14b",
  "qwen2.5-coder",
  "mistral",
  "mistral-nemo",
  "gemma2",
  "gemma2:9b",
  "phi3",
  "phi3.5",
  "deepseek-r1",
  "deepseek-r1:7b",
  "deepseek-coder-v2",
  "codellama",
  "nomic-embed-text",
];

function SettingsPage() {
  const queryClient = useQueryClient();
  const get = useServerFn(getSettings);
  const save = useServerFn(saveSettings);
  const listOllama = useServerFn(listOllamaModels);
  const testKey = useServerFn(testAnthropicKey);
  const testOllama = useServerFn(testOllamaConnection);

  const { data, isLoading } = useQuery({
    queryKey: ["settings"],
    queryFn: () => get(),
  });

  const [anthropicKey, setAnthropicKey] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [localModel, setLocalModel] = useState("");
  const [defaultProvider, setDefaultProvider] = useState<"anthropic" | "ollama">("anthropic");
  const [defaultModel, setDefaultModel] = useState("");
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [diagnostics, setDiagnostics] = useState<
    { path: string; status: number | string; body: string }[] | null
  >(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) {
      setBaseUrl(data.local_ai_base_url);
      setLocalModel(data.local_ai_model);
      setDefaultProvider(data.default_provider as "anthropic" | "ollama");
      setDefaultModel(data.default_model);
    }
  }, [data]);

  const onSave = async () => {
    setSaving(true);
    try {
      await save({
        data: {
          anthropic_api_key: anthropicKey || undefined,
          local_ai_base_url: baseUrl,
          local_ai_model: localModel,
          default_provider: defaultProvider,
          default_model: defaultModel,
        },
      });
      setAnthropicKey("");
      toast.success("Configurações salvas");
      queryClient.invalidateQueries({ queryKey: ["settings"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const fetchOllama = async () => {
    const res = await listOllama({ data: { base_url: baseUrl } });
    if (res.error) {
      toast.error("Falha ao listar: " + res.error);
      return;
    }
    setOllamaModels(res.models);
    toast.success(`${res.models.length} modelos encontrados`);
  };

  const onTestOllama = async () => {
    setDiagnostics(null);
    try {
      const res = await testOllama({ data: { base_url: baseUrl } });
      setDiagnostics(res.results);
      if (res.ok) toast.success("Ollama respondeu em /api/tags");
      else toast.error("Nenhum endpoint Ollama válido encontrado");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro");
    }
  };

  const onTestKey = async () => {
    const res = await testKey();
    if (res.ok) toast.success("Chave Anthropic OK");
    else toast.error(res.error ?? "Falha");
  };

  if (isLoading) {
    return (
      <div className="p-8 flex items-center gap-2 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto">
      <div className="max-w-2xl mx-auto p-6 md:p-10 space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">Configurações</h1>
          <p className="text-sm text-muted-foreground">Conecte suas APIs e escolha os modelos padrão.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Anthropic Claude</CardTitle>
            <CardDescription>
              Sua chave fica armazenada de forma privada no banco.
              {data?.has_anthropic_key && (
                <span className="ml-2 inline-flex items-center gap-1 text-primary">
                  <Check className="h-3 w-3" /> {data.anthropic_key_mask}
                </span>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label htmlFor="ak">Chave API (sk-ant-…)</Label>
              <Input
                id="ak"
                type="password"
                placeholder={data?.has_anthropic_key ? "Deixe em branco para manter" : "sk-ant-…"}
                value={anthropicKey}
                onChange={(e) => setAnthropicKey(e.target.value)}
              />
            </div>
            {data?.has_anthropic_key && (
              <Button variant="outline" size="sm" onClick={onTestKey}>Testar chave</Button>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>IA local (Ollama)</CardTitle>
            <CardDescription>URL do seu túnel + modelo a usar.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label htmlFor="bu">Base URL</Label>
              <Input id="bu" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="lm">Modelo</Label>
              <div className="flex gap-2">
                <Input id="lm" value={localModel} onChange={(e) => setLocalModel(e.target.value)} placeholder="ex.: llama3.1" />
                <Button variant="outline" type="button" onClick={fetchOllama}>Listar</Button>
                <Button variant="outline" type="button" onClick={onTestOllama}>Testar URL</Button>
              </div>
              {diagnostics && (
                <div className="mt-2 rounded-md border bg-muted/40 p-2 text-xs font-mono space-y-1">
                  <div className="text-muted-foreground">Diagnóstico de {baseUrl}:</div>
                  {diagnostics.map((r) => (
                    <div key={r.path} className="flex gap-2">
                      <span className={`shrink-0 w-12 ${r.status === 200 ? "text-primary" : "text-destructive"}`}>
                        {r.status}
                      </span>
                      <span className="shrink-0 w-32">{r.path}</span>
                      <span className="truncate text-muted-foreground">{r.body}</span>
                    </div>
                  ))}
                </div>
              )}
              {ollamaModels.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  <span className="text-xs text-muted-foreground w-full">Instalados no seu Ollama:</span>
                  {ollamaModels.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setLocalModel(m)}
                      className="text-xs rounded-md border bg-secondary px-2 py-1 hover:bg-accent"
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-3">
                <span className="text-xs text-muted-foreground">Modelos populares (clique para usar):</span>
                <div className="mt-1 flex flex-wrap gap-1">
                  {OLLAMA_PRESETS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setLocalModel(m)}
                      className={`text-xs rounded-md border px-2 py-1 hover:bg-accent ${
                        localModel === m ? "bg-primary text-primary-foreground border-primary" : "bg-background"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Padrão</CardTitle>
            <CardDescription>Usado em novas conversas.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label>Provedor padrão</Label>
              <Select value={defaultProvider} onValueChange={(v: "anthropic" | "ollama") => setDefaultProvider(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="anthropic">Anthropic Claude</SelectItem>
                  <SelectItem value="ollama">IA local (Ollama)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="dm">Modelo padrão</Label>
              {defaultProvider === "anthropic" ? (
                <Select value={defaultModel} onValueChange={setDefaultModel}>
                  <SelectTrigger><SelectValue placeholder="Escolher modelo" /></SelectTrigger>
                  <SelectContent>
                    {CLAUDE_MODELS.map((m) => (
                      <SelectItem key={m} value={m}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input id="dm" value={defaultModel} onChange={(e) => setDefaultModel(e.target.value)} placeholder="ex.: llama3.1" />
              )}
            </div>
          </CardContent>
        </Card>

        <Button onClick={onSave} disabled={saving} className="w-full">
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Salvar configurações
        </Button>
      </div>
    </div>
  );
}