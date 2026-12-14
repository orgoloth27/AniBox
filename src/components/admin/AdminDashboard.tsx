"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type ChangeEvent,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Database,
  ExternalLink,
  ImagePlus,
  Inbox,
  LayoutDashboard,
  Loader2,
  Mail,
  Megaphone,
  RefreshCw,
  Save,
  Search,
  Shield,
  ShieldCheck,
  Sliders,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AdminAnalyticsCharts,
  downloadCsv,
  type AdminAnalyticsData,
} from "@/components/admin/AdminAnalyticsCharts";

interface OverviewData {
  usersCount: number;
  entriesCount: number;
  mediaCount: number;
  unreadMessagesCount: number;
  totalMessagesCount: number;
  serviceRoleConfigured: boolean;
  resendConfigured: boolean;
  analytics?: AdminAnalyticsData;
}

interface SiteSettingsData {
  id: number;
  site_name: string;
  banner_enabled: boolean;
  banner_text: string;
  banner_image_url: string | null;
  banner_layout: "compact" | "hero";
  banner_cta_label: string | null;
  banner_cta_url: string | null;
  updated_at: string | null;
}

interface MediaCacheRow {
  anilist_id: number;
  media_type: string;
  title_romaji: string;
  title_english: string | null;
  cover_url: string | null;
  season_year: number | null;
  episodes: number | null;
  chapters: number | null;
  updated_at: string;
}

interface EntryModerationRow {
  id: string;
  user_id: string;
  anilist_id: number;
  status: string;
  rating: number | null;
  review: string | null;
  updated_at: string;
}

interface ContactMessageRow {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "new" | "read" | "archived";
  created_at: string;
}

interface ProfileRow {
  id: string;
  email: string | null;
  username: string | null;
  role: "user" | "admin";
  created_at: string;
}

function formatDateFr(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function AdminDashboard({
  adminEmail,
  adminUsername,
}: {
  adminEmail: string;
  adminUsername: string;
}) {
  const [activeTab, setActiveTab] = useState("overview");

  // Overview state
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);

  // Settings state
  const [settings, setSettings] = useState<SiteSettingsData>({
    id: 1,
    site_name: "AniBox",
    banner_enabled: false,
    banner_text: "",
    banner_image_url: null,
    banner_layout: "compact",
    banner_cta_label: null,
    banner_cta_url: null,
    updated_at: null,
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Media & Moderation state
  const [mediaQuery, setMediaQuery] = useState("");
  const [mediaRows, setMediaRows] = useState<MediaCacheRow[]>([]);
  const [entryRows, setEntryRows] = useState<EntryModerationRow[]>([]);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [editingMediaId, setEditingMediaId] = useState<number | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  // Messages state
  const [messages, setMessages] = useState<ContactMessageRow[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // Users state
  const [users, setUsers] = useState<ProfileRow[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [canDeleteUsers, setCanDeleteUsers] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const res = await fetch("/api/admin/overview");
      const data = await res.json();
      if (res.ok) setOverview(data);
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  const loadMedia = useCallback(async (q = "") => {
    setLoadingMedia(true);
    try {
      const url = q.trim()
        ? `/api/admin/media?q=${encodeURIComponent(q.trim())}`
        : "/api/admin/media";
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok) {
        setMediaRows(data.media ?? []);
        setEntryRows(data.entries ?? []);
      }
    } finally {
      setLoadingMedia(false);
    }
  }, []);

  const loadMessages = useCallback(async () => {
    setLoadingMessages(true);
    try {
      const res = await fetch("/api/admin/messages");
      const data = await res.json();
      if (res.ok) setMessages(data.messages ?? []);
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      if (res.ok) {
        setUsers(data.users ?? []);
        setCurrentUserId(data.currentUserId ?? "");
        setCanDeleteUsers(Boolean(data.canDeleteUsers));
      }
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [ovRes, setRes, msgRes] = await Promise.all([
          fetch("/api/admin/overview"),
          fetch("/api/admin/settings"),
          fetch("/api/admin/messages"),
        ]);
        if (cancelled) return;
        const [ovData, setData, msgData] = await Promise.all([
          ovRes.json().catch(() => null),
          setRes.json().catch(() => null),
          msgRes.json().catch(() => null),
        ]);
        if (cancelled) return;
        if (ovRes.ok && ovData) setOverview(ovData);
        if (setRes.ok && setData?.settings) setSettings(setData.settings);
        if (msgRes.ok && msgData) setMessages(msgData.messages ?? []);
      } finally {
        if (!cancelled) setLoadingOverview(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function handleTabChange(nextTab: string) {
    setActiveTab(nextTab);
    if (nextTab === "media" && mediaRows.length === 0) {
      void loadMedia();
    } else if (nextTab === "users" && users.length === 0) {
      void loadUsers();
    } else if (nextTab === "messages") {
      void loadMessages();
    }
  }

  async function handleSaveSettings() {
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          site_name: settings.site_name,
          banner_enabled: settings.banner_enabled,
          banner_text: settings.banner_text,
          banner_layout: settings.banner_layout,
          banner_image_url: settings.banner_image_url,
          banner_cta_label: settings.banner_cta_label,
          banner_cta_url: settings.banner_cta_url,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Erreur lors de l'enregistrement.");
        return;
      }
      setSettings(data.settings);
      toast.success("Paramètres enregistrés et publiés sur le site !");
    } catch {
      toast.error("Erreur réseau lors de l'enregistrement des paramètres.");
    } finally {
      setSavingSettings(false);
    }
  }

  async function uploadBannerFile(file: File) {
    if (/\.(heic|heif)$/i.test(file.name) || /image\/hei[cf]/i.test(file.type)) {
      toast.error(
        "Format HEIC/HEIF (iPhone) non supporté. Convertis l'image en JPG, PNG ou WebP avant l'envoi."
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("L'image dépasse la limite de 5 Mo.");
      return;
    }
    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Échec de l'upload.");
        return;
      }
      setSettings((prev) => ({ ...prev, banner_image_url: data.url }));
      toast.success("Image uploadée dans Supabase Storage ! Pense à enregistrer.");
    } catch {
      toast.error("Erreur réseau pendant l'upload de l'image.");
    } finally {
      setUploadingImage(false);
    }
  }

  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void uploadBannerFile(file);
    e.target.value = "";
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void uploadBannerFile(file);
  }

  async function handleSaveMediaTitle(row: MediaCacheRow) {
    const res = await fetch("/api/admin/media", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        anilist_id: row.anilist_id,
        title_romaji: editingTitle,
        title_english: row.title_english,
        cover_url: row.cover_url,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Impossible de modifier ce média.");
      return;
    }
    setMediaRows((prev) =>
      prev.map((m) => (m.anilist_id === row.anilist_id ? data.media : m))
    );
    setEditingMediaId(null);
    toast.success("Titre mis à jour.");
  }

  async function handleDeleteEntry(entryId: string) {
    if (!window.confirm("Supprimer définitivement cette entrée utilisateur ?")) {
      return;
    }
    const res = await fetch(
      `/api/admin/media?entryId=${encodeURIComponent(entryId)}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || "Impossible de supprimer l'entrée.");
      return;
    }
    setEntryRows((prev) => prev.filter((e) => e.id !== entryId));
    toast.success("Entrée supprimée.");
    void loadOverview();
  }

  async function handleUpdateMessageStatus(
    id: string,
    status: "new" | "read" | "archived"
  ) {
    const res = await fetch("/api/admin/messages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Erreur mise à jour.");
      return;
    }
    setMessages((prev) => prev.map((m) => (m.id === id ? data.message : m)));
    toast.success(
      status === "read"
        ? "Message marqué comme lu."
        : status === "archived"
        ? "Message archivé."
        : "Message marqué non lu."
    );
    void loadOverview();
  }

  async function handleDeleteMessage(id: string) {
    if (!window.confirm("Supprimer définitivement ce message de contact ?")) {
      return;
    }
    const res = await fetch(
      `/api/admin/messages?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      toast.error("Impossible de supprimer le message.");
      return;
    }
    setMessages((prev) => prev.filter((m) => m.id !== id));
    toast.success("Message supprimé.");
    void loadOverview();
  }

  async function handleToggleUserRole(user: ProfileRow) {
    const nextRole = user.role === "admin" ? "user" : "admin";
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: user.id, role: nextRole }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Impossible de modifier le rôle.");
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === user.id ? data.user : u)));
    toast.success(
      nextRole === "admin"
        ? "Utilisateur promu administrateur."
        : "Rôle administrateur retiré."
    );
  }

  async function handleDeleteUser(user: ProfileRow) {
    if (
      !window.confirm(
        `Supprimer définitivement le compte ${user.email || user.username || user.id} ?`
      )
    ) {
      return;
    }
    const res = await fetch(
      `/api/admin/users?id=${encodeURIComponent(user.id)}`,
      { method: "DELETE" }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(data.error || "Impossible de supprimer le compte.");
      return;
    }
    setUsers((prev) => prev.filter((u) => u.id !== user.id));
    toast.success("Compte supprimé.");
    void loadOverview();
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#00e054]/15 text-[#00e054]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Administration
            </h1>
            <Badge>Back-office</Badge>
          </div>
          <p className="text-sm text-slate-400">
            Connecté en tant que{" "}
            <span className="font-medium text-slate-200">{adminUsername}</span>{" "}
            ({adminEmail})
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/contact" target="_blank">
              <Mail className="h-4 w-4" />
              Page Contact
              <ExternalLink className="h-3.5 w-3.5 opacity-60" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              Voir le site
            </Link>
          </Button>
        </div>
      </header>

      {/* Main 5-Tab Workspace */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <TabsList className="w-full justify-start">
          <TabsTrigger value="overview">
            <LayoutDashboard className="h-4 w-4" />
            Tableau de bord
          </TabsTrigger>
          <TabsTrigger value="settings">
            <Sliders className="h-4 w-4" />
            Identité &amp; Bannière
          </TabsTrigger>
          <TabsTrigger value="media">
            <Database className="h-4 w-4" />
            Catalogue &amp; Modération
          </TabsTrigger>
          <TabsTrigger value="messages">
            <Inbox className="h-4 w-4" />
            Messages
            {(overview?.unreadMessagesCount ?? 0) > 0 && (
              <span className="ml-1 rounded-full bg-red-500 px-1.5 py-0.2 text-[11px] font-bold text-white">
                {overview?.unreadMessagesCount}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="users">
            <Users className="h-4 w-4" />
            Utilisateurs
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: OVERVIEW */}
        <TabsContent value="overview" className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Utilisateurs inscrits</CardDescription>
                <CardTitle className="text-3xl">
                  {loadingOverview ? "…" : overview?.usersCount ?? 0}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Entrées journal</CardDescription>
                <CardTitle className="text-3xl">
                  {loadingOverview ? "…" : overview?.entriesCount ?? 0}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Médias en cache</CardDescription>
                <CardTitle className="text-3xl">
                  {loadingOverview ? "…" : overview?.mediaCount ?? 0}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Messages non lus</CardDescription>
                <CardTitle className="text-3xl text-[#00e054]">
                  {loadingOverview ? "…" : overview?.unreadMessagesCount ?? 0}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>État des services</CardTitle>
              <CardDescription>
                Vérification rapide des variables serveur sur cet environnement.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Badge variant={overview?.resendConfigured ? "default" : "warning"}>
                Resend Contact :{" "}
                {overview?.resendConfigured ? "Configuré" : "À configurer (ADMIN_CONTACT_EMAIL)"}
              </Badge>
              <Badge
                variant={overview?.serviceRoleConfigured ? "default" : "warning"}
              >
                Suppression comptes :{" "}
                {overview?.serviceRoleConfigured
                  ? "Active"
                  : "Clé SUPABASE_SERVICE_ROLE_KEY absente"}
              </Badge>
              <Badge variant="default">Storage site-assets : Actif</Badge>
            </CardContent>
          </Card>

          {overview?.analytics && (
            <AdminAnalyticsCharts
              analytics={overview.analytics}
              exportingUsers={loadingUsers}
              onExportMessages={() => {
                downloadCsv(
                  `anibox-messages-${new Date().toISOString().slice(0, 10)}.csv`,
                  ["Date", "Nom", "Email", "Sujet", "Statut", "Message"],
                  messages.map((m) => [
                    m.created_at,
                    m.name,
                    m.email,
                    m.subject,
                    m.status,
                    m.message,
                  ])
                );
                toast.success(`${messages.length} message(s) exporté(s) en CSV.`);
              }}
              onExportUsers={async () => {
                let list = users;
                if (list.length === 0) {
                  setLoadingUsers(true);
                  try {
                    const res = await fetch("/api/admin/users");
                    const data = await res.json().catch(() => null);
                    if (!res.ok || !Array.isArray(data?.users)) {
                      toast.error(
                        "Impossible de charger la liste des utilisateurs pour l'export."
                      );
                      return;
                    }
                    list = data.users as ProfileRow[];
                    setUsers(list);
                  } catch {
                    toast.error("Erreur réseau lors de l'export CSV.");
                    return;
                  } finally {
                    setLoadingUsers(false);
                  }
                }
                downloadCsv(
                  `anibox-utilisateurs-${new Date().toISOString().slice(0, 10)}.csv`,
                  ["ID", "Pseudo", "Email", "Rôle", "Inscrit le"],
                  list.map((u) => [
                    u.id,
                    u.username ?? "",
                    u.email ?? "",
                    u.role,
                    u.created_at,
                  ])
                );
                toast.success(`${list.length} utilisateur(s) exporté(s) en CSV.`);
              }}
            />
          )}
        </TabsContent>

        {/* TAB 2: IDENTITY & BANNER */}
        <TabsContent value="settings" className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Identité &amp; Bannière d&apos;annonce</CardTitle>
              <CardDescription>
                Modifie le bandeau affiché en temps réel en haut de la page
                d&apos;accueil (promotion, actualité, événement…).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="site-name">Nom du site</Label>
                  <Input
                    id="site-name"
                    value={settings.site_name}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, site_name: e.target.value }))
                    }
                    maxLength={80}
                  />
                </div>
                <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#14181c] px-4 py-3">
                  <div>
                    <p className="text-sm font-medium text-white">
                      Afficher la bannière publique
                    </p>
                    <p className="text-xs text-slate-400">
                      Visible immédiatement en haut du site
                    </p>
                  </div>
                  <Switch
                    checked={settings.banner_enabled}
                    onCheckedChange={(checked) =>
                      setSettings((s) => ({ ...s, banner_enabled: checked }))
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="banner-text">Texte de la bannière</Label>
                <Input
                  id="banner-text"
                  placeholder="Ex. Nouvelle saison d'automne disponible ! Découvre les nouveautés."
                  value={settings.banner_text}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, banner_text: e.target.value }))
                  }
                  maxLength={280}
                />
              </div>

              {/* Banner layout + optional CTA */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Format d&apos;affichage</Label>
                  <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-800 bg-[#14181c] p-1">
                    <button
                      type="button"
                      onClick={() =>
                        setSettings((s) => ({ ...s, banner_layout: "compact" }))
                      }
                      className={`rounded-md py-1.5 text-xs font-medium transition ${
                        settings.banner_layout === "compact"
                          ? "bg-[#2c3440] text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      Bandeau compact
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSettings((s) => ({ ...s, banner_layout: "hero" }))
                      }
                      className={`rounded-md py-1.5 text-xs font-medium transition ${
                        settings.banner_layout === "hero"
                          ? "bg-[#2c3440] text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      Bannière visuelle
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="banner-cta-label">
                    Bouton CTA <span className="text-slate-500">(optionnel)</span>
                  </Label>
                  <Input
                    id="banner-cta-label"
                    placeholder="Ex. Nous contacter"
                    value={settings.banner_cta_label ?? ""}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        banner_cta_label: e.target.value || null,
                      }))
                    }
                    maxLength={60}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="banner-cta-url">
                    Lien du bouton <span className="text-slate-500">(/... ou https://)</span>
                  </Label>
                  <Input
                    id="banner-cta-url"
                    placeholder="Ex. /contact"
                    value={settings.banner_cta_url ?? ""}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        banner_cta_url: e.target.value || null,
                      }))
                    }
                    maxLength={500}
                  />
                </div>
              </div>

              {/* Drag & drop upload zone */}
              <div className="space-y-2">
                <Label>Visuel / icône de bannière (Supabase Storage)</Label>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                    isDragging
                      ? "border-[#00e054] bg-emerald-500/10"
                      : "border-slate-700 bg-[#14181c]/70 hover:border-slate-600"
                  }`}
                >
                  {settings.banner_image_url ? (
                    <div className="flex flex-col items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={settings.banner_image_url}
                        alt="Aperçu bannière"
                        className="h-20 w-20 rounded-lg object-cover ring-1 ring-slate-700"
                      />
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={uploadingImage}
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Upload className="h-3.5 w-3.5" />
                          Remplacer
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setSettings((s) => ({
                              ...s,
                              banner_image_url: null,
                            }))
                          }
                        >
                          <X className="h-3.5 w-3.5" />
                          Retirer
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-800 text-slate-300">
                        {uploadingImage ? (
                          <Loader2 className="h-5 w-5 animate-spin text-[#00e054]" />
                        ) : (
                          <ImagePlus className="h-5 w-5" />
                        )}
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-slate-200">
                          Glisse-dépose une image ici
                        </p>
                        <p className="text-xs text-slate-400">
                          PNG, JPEG, WEBP ou GIF — max 5 Mo
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={uploadingImage}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        Choisir un fichier
                      </Button>
                    </>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={handleFileInputChange}
                  />
                </div>
              </div>

              {/* Live Preview */}
              <div className="space-y-1.5">
                <Label>Aperçu en direct</Label>
                {!settings.banner_enabled ? (
                  <div className="rounded-lg border border-slate-800 bg-[#14181c] px-4 py-3 text-center text-xs text-slate-500">
                    Bannière désactivée — non visible sur le site public.
                  </div>
                ) : settings.banner_layout === "hero" ? (
                  <div className="relative overflow-hidden rounded-lg border border-emerald-500/25 bg-[#141a20] px-5 py-5">
                    {settings.banner_image_url && (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={settings.banner_image_url}
                          alt=""
                          className="absolute inset-0 h-full w-full object-cover opacity-35"
                        />
                        <div className="absolute inset-0 bg-gradient-to-r from-[#0e1318]/95 via-[#0e1318]/75 to-[#0e1318]/85" />
                      </>
                    )}
                    <div className="relative flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#00e054]/15 text-[#00e054]">
                          <Megaphone className="h-4 w-4" />
                        </span>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-widest text-[#00e054]">
                            Annonce
                          </p>
                          <p className="text-sm font-semibold text-white">
                            {settings.banner_text || "(Ajoute un texte de bannière)"}
                          </p>
                        </div>
                      </div>
                      {settings.banner_cta_label && settings.banner_cta_url && (
                        <span className="rounded-full bg-[#00e054] px-3 py-1 text-xs font-semibold text-[#0b1015]">
                          {settings.banner_cta_label} →
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-emerald-500/25 bg-gradient-to-r from-emerald-500/15 via-[#1b2228] to-sky-500/15 px-4 py-2.5 text-sm">
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      {settings.banner_image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={settings.banner_image_url}
                          alt=""
                          className="h-7 w-7 rounded-md object-cover"
                        />
                      ) : (
                        <Megaphone className="h-4 w-4 text-[#00e054]" />
                      )}
                      <span className="font-medium text-slate-100">
                        {settings.banner_text || "(Ajoute un texte de bannière)"}
                      </span>
                      {settings.banner_cta_label && settings.banner_cta_url && (
                        <span className="rounded-full bg-[#00e054] px-3 py-0.5 text-xs font-semibold text-[#0b1015]">
                          {settings.banner_cta_label} →
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <Button onClick={handleSaveSettings} disabled={savingSettings}>
                  {savingSettings ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Enregistrement...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Enregistrer et publier
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: CATALOGUE & MODERATION */}
        <TabsContent value="media" className="space-y-5">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Catalogue en cache ({mediaRows.length})</CardTitle>
                <CardDescription>
                  Corrige un titre ou recherche une œuvre mise en cache.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  placeholder="Rechercher un titre..."
                  value={mediaQuery}
                  onChange={(e) => setMediaQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void loadMedia(mediaQuery);
                  }}
                  className="w-56"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void loadMedia(mediaQuery)}
                  disabled={loadingMedia}
                >
                  <Search className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {loadingMedia ? (
                <p className="py-6 text-center text-sm text-slate-400">
                  Chargement...
                </p>
              ) : mediaRows.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-400">
                  Aucun média en cache pour cette recherche.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ID</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Titre</TableHead>
                      <TableHead>Année</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mediaRows.map((row) => (
                      <TableRow key={row.anilist_id}>
                        <TableCell className="font-mono text-xs text-slate-400">
                          {row.anilist_id}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{row.media_type}</Badge>
                        </TableCell>
                        <TableCell>
                          {editingMediaId === row.anilist_id ? (
                            <Input
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              className="h-8"
                            />
                          ) : (
                            <div>
                              <span className="font-medium text-white">
                                {row.title_romaji}
                              </span>
                              {row.title_english &&
                                row.title_english !== row.title_romaji && (
                                  <p className="text-xs text-slate-400">
                                    {row.title_english}
                                  </p>
                                )}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>{row.season_year ?? "—"}</TableCell>
                        <TableCell className="text-right">
                          {editingMediaId === row.anilist_id ? (
                            <div className="inline-flex gap-1">
                              <Button
                                size="sm"
                                onClick={() => void handleSaveMediaTitle(row)}
                              >
                                <Check className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setEditingMediaId(null)}
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingMediaId(row.anilist_id);
                                setEditingTitle(row.title_romaji);
                              }}
                            >
                              Modifier
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Modération des entrées ({entryRows.length})</CardTitle>
              <CardDescription>
                Dernières entrées journal enregistrées par les utilisateurs.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {entryRows.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-400">
                  Aucune entrée à modérer.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Média ID</TableHead>
                      <TableHead>Statut</TableHead>
                      <TableHead>Note</TableHead>
                      <TableHead>Avis</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Modérer</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {entryRows.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="font-mono text-xs">
                          #{entry.anilist_id}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{entry.status}</Badge>
                        </TableCell>
                        <TableCell>
                          {entry.rating ? `${entry.rating}/5` : "—"}
                        </TableCell>
                        <TableCell className="max-w-xs truncate text-slate-300">
                          {entry.review || "—"}
                        </TableCell>
                        <TableCell className="text-xs text-slate-400">
                          {formatDateFr(entry.updated_at)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => void handleDeleteEntry(entry.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: CONTACT MESSAGES */}
        <TabsContent value="messages" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Messages de contact ({messages.length})</CardTitle>
                <CardDescription>
                  Boîte de réception des demandes envoyées via /contact.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadMessages()}
                disabled={loadingMessages}
              >
                <RefreshCw className="h-4 w-4" />
                Actualiser
              </Button>
            </CardHeader>
            <CardContent>
              {loadingMessages ? (
                <p className="py-8 text-center text-sm text-slate-400">
                  Chargement des messages...
                </p>
              ) : messages.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-400">
                  Aucun message reçu pour le moment.
                </p>
              ) : (
                <div className="space-y-3">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className="rounded-xl border border-slate-800 bg-[#14181c] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-white">
                              {msg.name}
                            </span>
                            <span className="text-xs text-slate-400">
                              &lt;{msg.email}&gt;
                            </span>
                            <Badge
                              variant={
                                msg.status === "new"
                                  ? "default"
                                  : msg.status === "read"
                                  ? "secondary"
                                  : "outline"
                              }
                            >
                              {msg.status === "new"
                                ? "Nouveau"
                                : msg.status === "read"
                                ? "Lu"
                                : "Archivé"}
                            </Badge>
                          </div>
                          {msg.subject && (
                            <p className="mt-0.5 text-sm font-medium text-emerald-300">
                              {msg.subject}
                            </p>
                          )}
                        </div>
                        <span className="text-xs text-slate-500">
                          {formatDateFr(msg.created_at)}
                        </span>
                      </div>

                      <p className="whitespace-pre-wrap text-sm text-slate-200 leading-relaxed">
                        {msg.message}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button asChild size="sm" variant="outline">
                          <a
                            href={`mailto:${encodeURIComponent(
                              msg.email
                            )}?subject=${encodeURIComponent(
                              `Re: ${msg.subject || "Votre message"}`
                            )}`}
                          >
                            <Mail className="h-3.5 w-3.5" />
                            Répondre
                          </a>
                        </Button>
                        {msg.status !== "read" && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              void handleUpdateMessageStatus(msg.id, "read")
                            }
                          >
                            <Check className="h-3.5 w-3.5" />
                            Marquer lu
                          </Button>
                        )}
                        {msg.status !== "archived" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              void handleUpdateMessageStatus(msg.id, "archived")
                            }
                          >
                            Archiver
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="destructive"
                          className="ml-auto"
                          onClick={() => void handleDeleteMessage(msg.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Supprimer
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 5: USERS */}
        <TabsContent value="users">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Utilisateurs ({users.length})</CardTitle>
                <CardDescription>
                  Gère les accès administrateur (protection anti-verrouillage
                  active).
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadUsers()}
                disabled={loadingUsers}
              >
                <RefreshCw className="h-4 w-4" />
                Actualiser
              </Button>
            </CardHeader>
            <CardContent>
              {loadingUsers ? (
                <p className="py-8 text-center text-sm text-slate-400">
                  Chargement des utilisateurs...
                </p>
              ) : users.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-400">
                  Aucun utilisateur trouvé.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Pseudo</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Rôle</TableHead>
                      <TableHead>Inscrit le</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => {
                      const isSelf = u.id === currentUserId;
                      return (
                        <TableRow key={u.id}>
                          <TableCell className="font-medium text-white">
                            {u.username || "—"}
                            {isSelf && (
                              <span className="ml-2 text-xs text-emerald-400">
                                (toi)
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-slate-300">
                            {u.email || "—"}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                u.role === "admin" ? "default" : "secondary"
                              }
                            >
                              {u.role === "admin" ? "Admin" : "Utilisateur"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-slate-400">
                            {formatDateFr(u.created_at)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isSelf}
                                onClick={() => void handleToggleUserRole(u)}
                              >
                                <Shield className="h-3.5 w-3.5" />
                                {u.role === "admin"
                                  ? "Retirer admin"
                                  : "Passer admin"}
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                disabled={isSelf || !canDeleteUsers}
                                title={
                                  !canDeleteUsers
                                    ? "Configure SUPABASE_SERVICE_ROLE_KEY pour activer la suppression"
                                    : isSelf
                                    ? "Impossible de supprimer ton propre compte"
                                    : "Supprimer ce compte"
                                }
                                onClick={() => void handleDeleteUser(u)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
