import { useState } from "react";
import { useLocation, Link } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { apiRequest } from "@/lib/queryClient";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { AppHeader } from "@/components/app-header";
import { LogoTile } from "@/components/logo";
import {
  loadRecentEvents,
  recordRecentEvent,
  removeRecentEvent,
  type RecentEventEntry,
} from "@/lib/recent-events";
import { EVENT_TYPE_ICON, formatShortDate } from "@/lib/schedule";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Coins,
  HelpCircle,
  KeyRound,
  PlusCircle,
  QrCode,
  Users,
  X,
} from "lucide-react";
import type { Event, Member } from "@shared/schema";
import { SPRING, SPRING_SLOW, fadeUp } from "@/lib/motion";

const FEATURES = [
  { icon: KeyRound, label: "合言葉だけで参加" },
  { icon: Coins, label: "1円単位でピッタリ精算" },
  { icon: QrCode, label: "QRでサッと共有" },
] as const;

export default function Home() {
  const [, setLocation] = useLocation();
  const [keyword, setKeyword] = useState("");
  const [recentEvents, setRecentEvents] = useState<RecentEventEntry[]>(() => loadRecentEvents());
  const { toast } = useToast();

  const joinMutation = useMutation({
    mutationFn: async (kw: string) => {
      const res = await apiRequest("POST", "/api/events/join", { keyword: kw });
      return res.json() as Promise<{ event: Event; members: Member[] }>;
    },
    onSuccess: (data) => {
      setRecentEvents(recordRecentEvent(data.event));
      setLocation(`/event/${data.event.id}`);
    },
    onError: (err: Error) => {
      toast({
        title: "イベントが見つかりません",
        description: err.message.includes("404") ? "合言葉が間違っています" : err.message,
        variant: "destructive",
      });
    },
  });

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyword.trim()) return;
    joinMutation.mutate(keyword.trim());
  };

  const handleRemoveRecent = (eventId: number) => {
    setRecentEvents(removeRecentEvent(eventId));
  };

  return (
    <div className="relative isolate flex min-h-screen flex-col bg-background">

      <AppHeader
        title={
          <span className="font-display text-base font-bold tracking-tight text-foreground">
            Warikan Master
          </span>
        }
        actions={
          <Link href="/help">
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              data-testid="button-help"
              aria-label="ヘルプ"
            >
              <HelpCircle className="h-4 w-4" />
            </Button>
          </Link>
        }
      />

      {/* Main */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-lg space-y-4 lg:max-w-3xl">
          {/* Hero */}
          <motion.div
            className="mb-10 text-center"
            {...fadeUp}
            transition={SPRING_SLOW}
          >
            <LogoTile className="mx-auto mb-6 h-20 w-20" />
            <p className="mb-3 font-display text-[11px] font-semibold uppercase tracking-[0.3em] text-primary">
              Split bills, beautifully
            </p>
            <h1 className="mb-3 text-3xl font-black tracking-tight text-foreground">
              割り勘マスター
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              旅行・食事の割り勘をかんたんに。<br />
              合言葉でグループに参加しましょう。
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {FEATURES.map(({ icon: Icon, label }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs backdrop-blur-sm"
                >
                  <Icon className="h-3 w-3 text-primary" />
                  {label}
                </span>
              ))}
            </div>
          </motion.div>

          {/* 最近開いたイベント（端末ローカル履歴：合言葉の再入力なしでワンタップ復帰） */}
          {recentEvents.length > 0 && (
            <motion.div {...fadeUp} transition={{ ...SPRING, delay: 0.06 }}>
              <Card data-testid="card-recent-events" className="rounded-3xl">
                <CardHeader className="pb-2.5 pt-4">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm font-bold">最近開いたイベント</CardTitle>
                  </div>
                  <CardDescription className="text-xs">
                    この端末で開いたイベントにワンタップで戻れます
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-1.5 pb-4">
                  {recentEvents.map((item) => {
                    const TypeIcon = EVENT_TYPE_ICON[item.type];
                    const dateRange = item.startDate
                      ? `${formatShortDate(item.startDate)}${item.endDate && item.endDate !== item.startDate ? ` 〜 ${formatShortDate(item.endDate)}` : ""}`
                      : null;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 rounded-2xl border border-border/70 bg-accent/35 p-2 transition-colors hover:bg-accent/70"
                        data-testid={`recent-event-${item.id}`}
                      >
                        <button
                          type="button"
                          onClick={() => setLocation(`/event/${item.id}`)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <TypeIcon className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-semibold text-foreground">{item.name}</span>
                              {item.isSettled && (
                                <Badge variant="secondary" className="gap-0.5 px-1.5 py-0 text-[10px] text-positive">
                                  <CheckCircle2 className="h-2.5 w-2.5" />
                                  精算済み
                                </Badge>
                              )}
                            </span>
                            <span className="block truncate text-[11px] text-muted-foreground">
                              合言葉: {item.keyword}
                              {dateRange ? ` · ${dateRange}` : ""}
                            </span>
                          </span>
                          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                        </button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveRecent(item.id)}
                          className="h-7 w-7 shrink-0 rounded-full text-muted-foreground hover:text-foreground"
                          aria-label={`${item.name}を履歴から削除`}
                          data-testid={`button-remove-recent-${item.id}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Join / Create Cards — PC では横並び */}
          <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-stretch lg:gap-5 lg:space-y-0">
          <motion.div {...fadeUp} transition={{ ...SPRING, delay: 0.1 }} className="lg:h-full">
            <Card data-testid="card-join" className="rounded-3xl shadow-lg lg:h-full">
              <CardHeader className="pb-3">
                <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <KeyRound className="h-5 w-5" />
                </div>
                <CardTitle className="text-base">イベントに参加する</CardTitle>
                <CardDescription className="text-sm">合言葉を入力してイベントに参加します</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleJoin} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="keyword" className="text-sm">合言葉</Label>
                    <Input
                      id="keyword"
                      data-testid="input-keyword"
                      placeholder="例：osaka2024"
                      value={keyword}
                      onChange={(e) => setKeyword(e.target.value)}
                      disabled={joinMutation.isPending}
                      autoComplete="off"
                      // 合言葉の照合は完全一致。モバイルの自動大文字化・自動修正が
                      // 効くと "kyoto2026" が "Kyoto2026" になって参加できなくなる。
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      className="h-12 text-center font-display text-base font-semibold tracking-wide"
                    />
                  </div>
                  <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={joinMutation.isPending || !keyword.trim()}
                    data-testid="button-join"
                  >
                    {joinMutation.isPending ? "参加中..." : (
                      <>
                        参加する
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </motion.div>

          {/* Create Card */}
          <motion.div {...fadeUp} transition={{ ...SPRING, delay: 0.18 }} className="lg:h-full">
            <Card data-testid="card-create" className="rounded-3xl lg:h-full">
              <CardHeader className="pb-3">
                <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                  <PlusCircle className="h-5 w-5" />
                </div>
                <CardTitle className="text-base">新しいイベントを作成する</CardTitle>
                <CardDescription className="text-sm">
                  旅行や食事のイベントを作って、みんなを招待しましょう
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  size="lg"
                  className="w-full"
                  variant="outline"
                  onClick={() => setLocation("/create")}
                  data-testid="button-go-create"
                >
                  <Users className="h-4 w-4" />
                  イベントを作る
                </Button>
              </CardContent>
            </Card>
          </motion.div>
          </div>

          {/* Admin link */}
          <motion.div
            className="pt-2 text-center"
            {...fadeUp}
            transition={{ ...SPRING, delay: 0.26 }}
          >
            <button
              onClick={() => setLocation("/admin")}
              className="text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
              data-testid="link-admin"
            >
              管理者ログイン
            </button>
          </motion.div>
        </div>
      </main>
    </div>
  );
}
