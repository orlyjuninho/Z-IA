import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { MessageSquarePlus, Settings, LogOut, Sparkles, MessageSquare } from "lucide-react";
import { listConversations, createConversation } from "@/lib/chat.functions";
import { supabase } from "@/integrations/supabase/client";

export function AppSidebar() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const list = useServerFn(listConversations);
  const create = useServerFn(createConversation);

  const { data } = useQuery({
    queryKey: ["conversations"],
    queryFn: () => list(),
  });

  const newChat = async () => {
    const conv = await create({ data: {} });
    queryClient.invalidateQueries({ queryKey: ["conversations"] });
    navigate({ to: "/app/chat/$conversationId", params: { conversationId: conv.id } });
  };

  const logout = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-1">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 shrink-0">
            <Sparkles className="h-4 w-4 text-primary" />
          </div>
          <span className="font-display font-semibold truncate">Claude Browser</span>
        </div>
        <Button onClick={newChat} className="w-full gap-2 mt-2" size="sm">
          <MessageSquarePlus className="h-4 w-4" />
          <span className="group-data-[collapsible=icon]:hidden">Nova conversa</span>
        </Button>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Conversas</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {(data ?? []).slice(0, 30).map((c) => {
                const active = path === `/app/chat/${c.id}`;
                return (
                  <SidebarMenuItem key={c.id}>
                    <SidebarMenuButton asChild isActive={active}>
                      <Link to="/app/chat/$conversationId" params={{ conversationId: c.id }}>
                        <MessageSquare className="h-4 w-4" />
                        <span className="truncate">{c.title || "Nova conversa"}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
              {(data ?? []).length === 0 && (
                <div className="px-2 py-1 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
                  Nenhuma conversa ainda.
                </div>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild isActive={path === "/app/settings"}>
              <Link to="/app/settings">
                <Settings className="h-4 w-4" />
                <span>Configurações</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={logout}>
              <LogOut className="h-4 w-4" />
              <span>Sair</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}