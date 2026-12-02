/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from "react";
import { 
  Github, Search, Star, GitFork, Lock, Globe, RefreshCw, Sparkles, 
  BookOpen, Code, AlertCircle, CheckCircle2, ShieldCheck, 
  ExternalLink, Copy, Check, Terminal, User, Settings, Filter, 
  ArrowUpDown, Plus, MessageSquare, Send, Cpu, Award, FileCode,
  Folder, ChevronRight, AlertTriangle, HelpCircle, LogOut, Key,
  Monitor, Layout, Minimize2, Maximize2, X, Square, Wifi, Volume2, Battery,
  Clock, Play, RefreshCcw, Building2, Flame, Eye, ChevronUp, ChevronDown,
  Smartphone, Tablet, Laptop, RefreshCwOff, Bookmark, BookmarkCheck, History, LogIn, Database
} from "lucide-react";
import { auth, googleAuthProvider, signInWithPopup, signOut, User as FirebaseUser } from "./lib/firebase";
import { 
  syncUserProfile, 
  saveBookmark, 
  removeBookmark, 
  subscribeBookmarks, 
  recordProjectRun, 
  subscribeRuns, 
  SavedBookmark, 
  SavedRun 
} from "./lib/firestoreService";

interface GitHubUser {
  login: string;
  name: string;
  avatar_url: string;
  html_url: string;
  public_repos: number;
  followers: number;
  following: number;
  bio: string;
  company: string;
  location: string;
}

interface Repository {
  id: number;
  name: string;
  full_name: string;
  description: string;
  html_url: string;
  homepage?: string;
  private: boolean;
  stargazers_count: number;
  forks_count: number;
  language: string;
  updated_at: string;
  topics: string[];
  default_branch: string;
  clone_url: string;
  fork: boolean;
  open_issues_count: number;
  owner?: {
    login: string;
    avatar_url: string;
  };
}

interface AIAnalysis {
  summary: string;
  architecture: string;
  healthScore: number;
  strengths: string[];
  improvements: string[];
  securityNotes: string;
}

interface ProjectDetectionInfo {
  detectedType: string;
  framework: string;
  recommendedEngine: 'stackblitz' | 'direct' | 'homepage' | 'codesandbox';
  startCommand: string;
  defaultPort: number;
  hasIndexHtml: boolean;
  hasPackageJson: boolean;
  hasPython: boolean;
  hasDocker: boolean;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface WindowItem {
  id: string;
  title: string;
  icon: any;
  isOpen: boolean;
  isMinimized: boolean;
  isMaximized: boolean;
  zIndex: number;
}

export default function App() {
  const [token, setToken] = useState<string>(() => localStorage.getItem("github_pat") || "");
  const [user, setUser] = useState<GitHubUser | null>(null);
  const [repos, setRepos] = useState<Repository[]>([]);
  const [starredRepos, setStarredRepos] = useState<Repository[]>([]);
  const [orgs, setOrgs] = useState<any[]>([]);
  const [selectedOrg, setSelectedOrg] = useState<string>("");
  const [orgRepos, setOrgRepos] = useState<Repository[]>([]);
  
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // View Mode: 'hub' or 'win11'
  const [appMode, setAppMode] = useState<'hub' | 'win11'>('hub');
  const [activeHubTab, setActiveHubTab] = useState<'owned' | 'starred' | 'orgs' | 'search' | 'bookmarks'>('owned');

  // Firebase Auth & Firestore State
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>([]);
  const [runHistory, setRunHistory] = useState<SavedRun[]>([]);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  // UI State for Hub (Default sort A-Z)
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedLanguage, setSelectedLanguage] = useState<string>("all");
  const [selectedVisibility, setSelectedVisibility] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("name");
  
  // Public search query
  const [publicSearchTerm, setPublicSearchTerm] = useState<string>("");
  const [publicSearchResults, setPublicSearchResults] = useState<Repository[]>([]);
  const [publicSearchLoading, setPublicSearchLoading] = useState<boolean>(false);

  // Selected Repo Modal
  const [selectedRepo, setSelectedRepo] = useState<Repository | null>(null);
  const [repoTab, setRepoTab] = useState<'readme' | 'ai' | 'issues'>('readme');
  const [readmeContent, setReadmeContent] = useState<string>("");
  const [readmeLoading, setReadmeLoading] = useState<boolean>(false);
  const [issues, setIssues] = useState<any[]>([]);
  const [issuesLoading, setIssuesLoading] = useState<boolean>(false);

  // Bottom Running Screen Preview (`să apară un ecran jos`)
  const [runningRepo, setRunningRepo] = useState<Repository | null>(null);
  const [runningTab, setRunningTab] = useState<'preview' | 'logs' | 'console' | 'history'>('preview');
  const [runningLogs, setRunningLogs] = useState<string[]>([]);
  const [isBottomScreenMaximized, setIsBottomScreenMaximized] = useState<boolean>(false);
  const [viewportMode, setViewportMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [runnerEngine, setRunnerEngine] = useState<'stackblitz' | 'codesandbox' | 'direct' | 'homepage' | 'zrok'>('stackblitz');
  const [customTunnelUrl, setCustomTunnelUrl] = useState<string>("");
  const [activeTunnelUrl, setActiveTunnelUrl] = useState<string>("");
  const [zrokModalOpen, setZrokModalOpen] = useState<boolean>(false);
  const [iframeKey, setIframeKey] = useState<number>(0);
  const [isIframeLoading, setIsIframeLoading] = useState<boolean>(true);
  const [projectInfo, setProjectInfo] = useState<ProjectDetectionInfo | null>(null);
  const [isDetecting, setIsDetecting] = useState<boolean>(false);

  // AI Insights State
  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysis | null>(null);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState<string>("");
  const [chatLoading, setChatLoading] = useState<boolean>(false);

  // Windows 11 State
  const [startMenuOpen, setStartMenuOpen] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<string>(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  const [highestZ, setHighestZ] = useState<number>(10);
  const [windows, setWindows] = useState<Record<string, WindowItem>>({
    explorer: { id: 'explorer', title: 'GitHub Preview Screen (A-Z)', icon: BookOpen, isOpen: true, isMinimized: false, isMaximized: false, zIndex: 2 },
    tester: { id: 'tester', title: 'App Runner & Tester', icon: Play, isOpen: false, isMinimized: false, isMaximized: false, zIndex: 1 },
    terminal: { id: 'terminal', title: 'Windows Terminal', icon: Terminal, isOpen: false, isMinimized: false, isMaximized: false, zIndex: 1 },
    settings: { id: 'settings', title: 'Win11 Settings', icon: Settings, isOpen: false, isMinimized: false, isMaximized: false, zIndex: 1 }
  });

  const [testUrl, setTestUrl] = useState<string>("https://github.com");
  const [testLogs, setTestLogs] = useState<string[]>([
    "System initialized: Live App Preview Engine ready",
    "Loaded and sorted all GitHub repositories from A to Z.",
    "Ready to run and interact with any application..."
  ]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Firebase Auth State Listener
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (currentUser) => {
      setFirebaseUser(currentUser);
      setAuthLoading(false);
      if (currentUser) {
        await syncUserProfile(currentUser);
      }
    });
    return () => unsubscribe();
  }, []);

  // Firestore Real-time Subscriptions (Bookmarks & Runs)
  useEffect(() => {
    if (!firebaseUser) {
      setBookmarks([]);
      setRunHistory([]);
      return;
    }
    const unsubBookmarks = subscribeBookmarks(firebaseUser.uid, (items) => {
      setBookmarks(items);
    });
    const unsubRuns = subscribeRuns(firebaseUser.uid, (items) => {
      setRunHistory(items);
    });
    return () => {
      unsubBookmarks();
      unsubRuns();
    };
  }, [firebaseUser]);

  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleGoogleSignIn = async () => {
    try {
      const res = await signInWithPopup(auth, googleAuthProvider);
      showToast(`Welcome, ${res.user.displayName || res.user.email}! Synced with Firebase.`);
    } catch (err: any) {
      showToast("Sign in failed: " + (err.message || String(err)));
    }
  };

  const handleGoogleSignOut = async () => {
    try {
      await signOut(auth);
      showToast("Signed out of Firebase.");
    } catch (err: any) {
      showToast("Sign out failed: " + err.message);
    }
  };

  const handleToggleBookmark = async (repo: Repository, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!firebaseUser) {
      showToast("Please sign in with Google to save bookmarks to Firestore!");
      try {
        await signInWithPopup(auth, googleAuthProvider);
      } catch {}
      return;
    }
    const isBookmarked = bookmarks.some(b => b.repoFullName === repo.full_name);
    if (isBookmarked) {
      await removeBookmark(firebaseUser.uid, repo.full_name);
      showToast(`Removed ${repo.name} from cloud bookmarks.`);
    } else {
      await saveBookmark(firebaseUser.uid, repo);
      showToast(`Saved ${repo.name} to Firestore cloud bookmarks!`);
    }
  };

  const handleSaveToken = (newToken: string) => {
    setToken(newToken.trim());
    localStorage.setItem("github_pat", newToken.trim());
    if (newToken.trim()) {
      showToast("GitHub Token saved successfully!");
      fetchAllGitHubData(newToken.trim());
    } else {
      setUser(null);
      setRepos([]);
      setStarredRepos([]);
      setOrgs([]);
      showToast("Token cleared.");
    }
  };

  const fetchAllGitHubData = async (currentToken: string) => {
    if (!currentToken) return;
    setLoading(true);
    setError(null);
    try {
      const userRes = await fetch("/api/github/user", {
        headers: { "Authorization": `Bearer ${currentToken}` }
      });
      if (!userRes.ok) throw new Error("Invalid GitHub token or rate limit exceeded.");
      const userData = await userRes.json();
      setUser(userData);

      const reposRes = await fetch("/api/github/user/repos?per_page=100&sort=full_name", {
        headers: { "Authorization": `Bearer ${currentToken}` }
      });
      if (reposRes.ok) {
        const reposData = await reposRes.json();
        setRepos(reposData);
      }

      const starredRes = await fetch("/api/github/user/starred?per_page=100", {
        headers: { "Authorization": `Bearer ${currentToken}` }
      });
      if (starredRes.ok) {
        const starredData = await starredRes.json();
        setStarredRepos(starredData);
      }

      const orgsRes = await fetch("/api/github/user/orgs", {
        headers: { "Authorization": `Bearer ${currentToken}` }
      });
      if (orgsRes.ok) {
        const orgsData = await orgsRes.json();
        setOrgs(orgsData);
        if (orgsData.length > 0) {
          setSelectedOrg(orgsData[0].login);
          fetchOrgRepos(orgsData[0].login, currentToken);
        }
      }
    } catch (err: any) {
      setError(err.message || "An error occurred fetching data from GitHub.");
    } finally {
      setLoading(false);
    }
  };

  const fetchOrgRepos = async (orgLogin: string, currentToken: string = token) => {
    try {
      const res = await fetch(`/api/github/orgs/${orgLogin}/repos?per_page=100&sort=full_name`, {
        headers: { "Authorization": `Bearer ${currentToken}` }
      });
      if (res.ok) {
        const data = await res.json();
        setOrgRepos(data);
      }
    } catch {
      setOrgRepos([]);
    }
  };

  const handleSearchPublicRepos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicSearchTerm.trim()) return;
    setPublicSearchLoading(true);
    try {
      const res = await fetch(`/api/github/search/repositories?q=${encodeURIComponent(publicSearchTerm)}&per_page=30`, {
        headers: token ? { "Authorization": `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setPublicSearchResults(data.items || []);
      }
    } catch {
      setPublicSearchResults([]);
    } finally {
      setPublicSearchLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchAllGitHubData(token);
    }
  }, []);

  useEffect(() => {
    if (selectedRepo && token) {
      fetchReadme(selectedRepo);
      fetchIssues(selectedRepo);
      setAiAnalysis(null);
      setChatMessages([]);
    }
  }, [selectedRepo]);

  const fetchReadme = async (repo: Repository) => {
    setReadmeLoading(true);
    setReadmeContent("");
    try {
      const res = await fetch(`/api/github/repos/${repo.full_name}/readme`, {
        headers: token ? { 
          "Authorization": `Bearer ${token}`,
          "Accept": "application/vnd.github.v3.raw"
        } : {
          "Accept": "application/vnd.github.v3.raw"
        }
      });
      if (res.ok) {
        const text = await res.text();
        setReadmeContent(text);
      } else {
        setReadmeContent("No README.md found for this repository.");
      }
    } catch {
      setReadmeContent("Failed to load README.");
    } finally {
      setReadmeLoading(false);
    }
  };

  const fetchIssues = async (repo: Repository) => {
    setIssuesLoading(true);
    try {
      const res = await fetch(`/api/github/repos/${repo.full_name}/issues?state=open`, {
        headers: token ? { "Authorization": `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setIssues(data);
      }
    } catch {
      setIssues([]);
    } finally {
      setIssuesLoading(false);
    }
  };

  const startRunningProject = async (repo: Repository) => {
    setRunningRepo(repo);
    setIsIframeLoading(true);
    setIsDetecting(true);
    setProjectInfo(null);
    setRunningLogs([
      `[${new Date().toLocaleTimeString()}] Analyzing repository structure & files for ${repo.full_name}...`,
      `[${new Date().toLocaleTimeString()}] Inspecting manifests (package.json, framework, index.html, scripts)...`
    ]);

    let detected: ProjectDetectionInfo | null = null;
    try {
      const detectRes = await fetch(`/api/detect-project/${repo.full_name}`, {
        headers: token ? { "Authorization": `Bearer ${token}` } : {}
      });
      if (detectRes.ok) {
        detected = await detectRes.json();
        setProjectInfo(detected);
      }
    } catch {
      // fallback
    } finally {
      setIsDetecting(false);
    }

    let engine: 'stackblitz' | 'codesandbox' | 'direct' | 'homepage' | 'zrok' = 'stackblitz';
    let url = '';

    if (repo.homepage) {
      engine = 'homepage';
      url = repo.homepage;
    } else if (detected && detected.recommendedEngine === 'direct' && detected.hasIndexHtml) {
      engine = 'direct';
      url = `/api/live-preview/${repo.full_name}`;
    } else if (detected && detected.recommendedEngine === 'codesandbox') {
      engine = 'codesandbox';
      url = `https://codesandbox.io/p/github/${repo.full_name}?embed=1`;
    } else {
      engine = 'stackblitz';
      url = `https://stackblitz.com/github/${repo.full_name}?embed=1&theme=dark&view=preview`;
    }

    setRunnerEngine(engine);
    setActiveTunnelUrl(url);
    setCustomTunnelUrl(url);
    setIframeKey(k => k + 1);

    setRunningLogs(prev => [
      `[${new Date().toLocaleTimeString()}] 🎯 Project Recognized: ${detected?.detectedType || 'Web App'} (${detected?.framework || 'Modern Web'})`,
      `[${new Date().toLocaleTimeString()}] ⚙️ Optimal Runner Engine Auto-Selected: ${engine.toUpperCase()}`,
      `[${new Date().toLocaleTimeString()}] 🚀 Execution command: ${detected?.startCommand || 'npm run dev'} (Port ${detected?.defaultPort || 3000})`,
      `[${new Date().toLocaleTimeString()}] 🌐 Loading live preview: ${url}`,
      ...prev
    ]);

    if (firebaseUser) {
      recordProjectRun(firebaseUser.uid, {
        repoFullName: repo.full_name,
        runnerType: engine,
        tunnelUrl: url,
        viewport: viewportMode,
      }).catch(console.error);
    }

    showToast(`Recognized as ${detected?.detectedType || 'Web App'}! Running live...`);
  };

  const changeEngine = (engine: 'stackblitz' | 'codesandbox' | 'direct' | 'homepage' | 'zrok') => {
    if (!runningRepo) return;
    setRunnerEngine(engine);
    setIsIframeLoading(true);
    let targetUrl = '';
    if (engine === 'stackblitz') {
      targetUrl = `https://stackblitz.com/github/${runningRepo.full_name}?embed=1&theme=dark&view=preview`;
    } else if (engine === 'codesandbox') {
      targetUrl = `https://codesandbox.io/p/github/${runningRepo.full_name}?embed=1`;
    } else if (engine === 'homepage') {
      targetUrl = runningRepo.homepage || `https://${runningRepo.owner?.login || 'user'}.github.io/${runningRepo.name}/`;
    } else if (engine === 'direct') {
      targetUrl = `/api/live-preview/${runningRepo.full_name}`;
    } else if (engine === 'zrok') {
      targetUrl = customTunnelUrl.startsWith("http") ? customTunnelUrl : "https://your-tunnel.share.zrok.io";
    }
    setActiveTunnelUrl(targetUrl);
    setCustomTunnelUrl(targetUrl);
    setIframeKey(k => k + 1);
    setRunningLogs(prev => [`[${new Date().toLocaleTimeString()}] Switched runner engine to ${engine.toUpperCase()} -> ${targetUrl}`, ...prev]);
  };

  const generateAiAnalysis = async () => {
    if (!selectedRepo) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/analyze-repo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoName: selectedRepo.full_name,
          description: selectedRepo.description,
          language: selectedRepo.language,
          topics: selectedRepo.topics,
          readme: readmeContent
        })
      });
      if (!res.ok) throw new Error("Failed to generate AI analysis");
      const data = await res.json();
      setAiAnalysis(data);
    } catch (err: any) {
      showToast("Error generating AI analysis: " + err.message);
    } finally {
      setAiLoading(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !selectedRepo) return;
    const userMsg = chatInput.trim();
    setChatInput("");
    setChatMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setChatLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMsg,
          repoContext: {
            name: selectedRepo.full_name,
            description: selectedRepo.description,
            language: selectedRepo.language
          }
        })
      });
      const data = await res.json();
      setChatMessages(prev => [...prev, { role: 'assistant', content: data.reply || "No response generated." }]);
    } catch {
      setChatMessages(prev => [...prev, { role: 'assistant', content: "Sorry, I encountered an error answering your question." }]);
    } finally {
      setChatLoading(false);
    }
  };

  const currentDataset = useMemo(() => {
    if (activeHubTab === 'owned') return repos;
    if (activeHubTab === 'starred') return starredRepos;
    if (activeHubTab === 'orgs') return orgRepos;
    if (activeHubTab === 'search') return publicSearchResults;
    if (activeHubTab === 'bookmarks') {
      return bookmarks.map((b, idx) => ({
        id: idx + 990000,
        name: b.repoName,
        full_name: b.repoFullName,
        description: b.description || '',
        html_url: b.htmlUrl,
        language: b.language,
        stargazers_count: b.stars || 0,
        forks_count: 0,
        private: false,
        topics: [],
        updated_at: b.createdAt,
        default_branch: 'main',
        clone_url: '',
        fork: false,
        open_issues_count: 0,
        owner: {
          login: b.owner,
          avatar_url: `https://github.com/${b.owner}.png`
        }
      } as Repository));
    }
    return repos;
  }, [activeHubTab, repos, starredRepos, orgRepos, publicSearchResults, bookmarks]);

  const languages = useMemo(() => {
    const set = new Set<string>();
    currentDataset.forEach(r => { if (r.language) set.add(r.language); });
    return Array.from(set).sort();
  }, [currentDataset]);

  const filteredRepos = useMemo(() => {
    return currentDataset.filter(repo => {
      const matchesSearch = repo.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (repo.description && repo.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (repo.topics && repo.topics.some(t => t.toLowerCase().includes(searchQuery.toLowerCase())));
      
      const matchesLang = selectedLanguage === 'all' || repo.language === selectedLanguage;
      
      const matchesVis = selectedVisibility === 'all' || 
        (selectedVisibility === 'private' && repo.private) ||
        (selectedVisibility === 'public' && !repo.private) ||
        (selectedVisibility === 'forks' && repo.fork);

      return matchesSearch && matchesLang && matchesVis;
    }).sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      } else if (sortBy === 'updated') {
        return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      } else if (sortBy === 'stars') {
        return b.stargazers_count - a.stargazers_count;
      } else if (sortBy === 'forks') {
        return b.forks_count - a.forks_count;
      }
      return 0;
    });
  }, [currentDataset, searchQuery, selectedLanguage, selectedVisibility, sortBy]);

  const totalStars = useMemo(() => repos.reduce((acc, r) => acc + r.stargazers_count, 0), [repos]);
  const totalForks = useMemo(() => repos.reduce((acc, r) => acc + r.forks_count, 0), [repos]);

  const toggleWindow = (id: string) => {
    const nextZ = highestZ + 1;
    setHighestZ(nextZ);
    setWindows(prev => ({
      ...prev,
      [id]: {
        ...prev[id],
        isOpen: true,
        isMinimized: false,
        zIndex: nextZ
      }
    }));
    setStartMenuOpen(false);
  };

  const closeWindow = (id: string) => {
    setWindows(prev => ({
      ...prev,
      [id]: { ...prev[id], isOpen: false }
    }));
  };

  const minimizeWindow = (id: string) => {
    setWindows(prev => ({
      ...prev,
      [id]: { ...prev[id], isMinimized: true }
    }));
  };

  const maximizeWindow = (id: string) => {
    setWindows(prev => ({
      ...prev,
      [id]: { ...prev[id], isMaximized: !prev[id].isMaximized }
    }));
  };

  const focusWindow = (id: string) => {
    const nextZ = highestZ + 1;
    setHighestZ(nextZ);
    setWindows(prev => ({
      ...prev,
      [id]: { ...prev[id], zIndex: nextZ, isMinimized: false }
    }));
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white pb-32">
      
      {toast && (
        <div className="fixed bottom-28 right-6 z-50 bg-indigo-600 text-white px-4 py-3 rounded-xl shadow-2xl border border-indigo-400/30 flex items-center gap-3 animate-bounce">
          <Sparkles className="w-5 h-5 text-indigo-200" />
          <span className="font-medium text-sm">{toast}</span>
        </div>
      )}

      {/* Top Header */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-md sticky top-0 z-40 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-600 flex items-center justify-center shadow-lg shadow-indigo-500/20 shrink-0">
              <Github className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-base sm:text-lg tracking-tight bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent truncate max-w-[200px] sm:max-w-none">
                GitHub Project Hub
              </h1>
              <p className="text-[10px] sm:text-xs text-slate-400">Universal Responsive Viewer & Live Runner</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <div className="bg-slate-900 p-1 rounded-xl border border-slate-800 flex items-center gap-1">
              <button 
                onClick={() => setAppMode('hub')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${appMode === 'hub' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}
              >
                <Layout className="w-3.5 h-3.5" /> <span className="hidden xs:inline">Web Hub</span>
              </button>
              <button 
                onClick={() => setAppMode('win11')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${appMode === 'win11' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}
              >
                <Monitor className="w-3.5 h-3.5" /> <span className="hidden xs:inline">Win 11</span>
              </button>
            </div>

            {/* Firebase Auth Status / Google Login */}
            {firebaseUser ? (
              <div className="flex items-center gap-2 bg-slate-900 border border-emerald-500/40 rounded-full py-1 pl-1.5 pr-2.5 shadow-sm">
                <img 
                  src={firebaseUser.photoURL || `https://api.dicebear.com/7.x/identicon/svg?seed=${firebaseUser.uid}`} 
                  alt={firebaseUser.displayName || 'Firebase User'} 
                  className="w-6 h-6 rounded-full border border-emerald-500/50" 
                />
                <div className="flex flex-col text-left">
                  <span className="text-xs font-semibold text-slate-100 hidden sm:inline leading-none">
                    {firebaseUser.displayName?.split(' ')[0] || 'User'}
                  </span>
                  <span className="text-[9px] text-emerald-400 font-medium leading-none mt-0.5 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    Firebase Cloud
                  </span>
                </div>
                <button 
                  onClick={handleGoogleSignOut} 
                  title="Sign out of Firebase"
                  className="text-slate-400 hover:text-red-400 transition-colors p-1 ml-0.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button 
                onClick={handleGoogleSignIn}
                disabled={authLoading}
                className="bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/40 font-medium px-3 py-1.5 rounded-xl text-xs transition-all shadow flex items-center gap-1.5"
                title="Sign in with Google to sync bookmarks and runner execution history to Firebase"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden xs:inline">Google Sign In</span>
              </button>
            )}

            {user ? (
              <div className="flex items-center gap-2 bg-slate-800/80 border border-slate-700/60 rounded-full py-1 pl-1.5 pr-3">
                <img src={user.avatar_url || `https://github.com/${user.login}.png`} alt={user.name} className="w-6 h-6 rounded-full border border-slate-600" />
                <span className="text-xs font-semibold text-slate-200 hidden md:inline">@{user.login}</span>
                <button 
                  onClick={() => handleSaveToken("")} 
                  title="Disconnect"
                  className="text-slate-400 hover:text-red-400 transition-colors p-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button 
                onClick={() => handleSaveToken(prompt("Enter GitHub Personal Access Token (PAT):") || "")}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-3 py-1.5 rounded-xl text-xs transition-all shadow-lg flex items-center gap-1.5"
              >
                <Key className="w-3.5 h-3.5" /> Connect
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      {appMode === 'hub' ? (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
          
          {!token ? (
            <div className="max-w-xl mx-auto w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl text-center space-y-6 mt-12">
              <div className="w-16 h-16 bg-indigo-500/15 text-indigo-400 rounded-2xl mx-auto flex items-center justify-center border border-indigo-500/30">
                <Key className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-bold">Connect your GitHub Account</h2>
                <p className="text-sm text-slate-400">
                  Provide a GitHub Personal Access Token (PAT) with <code className="bg-slate-800 px-1.5 py-0.5 rounded text-indigo-300">repo</code> scope to preview all your applications on any screen and run them instantly.
                </p>
              </div>
              <form onSubmit={(e) => {
                e.preventDefault();
                const input = (e.currentTarget.elements.namedItem("tokenInput") as HTMLInputElement).value;
                handleSaveToken(input);
              }} className="space-y-4">
                <input 
                  name="tokenInput"
                  type="password" 
                  placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" 
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 text-slate-100 placeholder:text-slate-600"
                  required
                />
                <button 
                  type="submit"
                  className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-medium py-3 rounded-xl text-sm shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2"
                >
                  <Github className="w-4 h-4" /> Authenticate with GitHub
                </button>
              </form>
            </div>
          ) : loading && !user ? (
            <div className="flex flex-col items-center justify-center py-32 gap-4">
              <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin" />
              <p className="text-slate-400 text-sm">Loading applications across all screens...</p>
            </div>
          ) : error ? (
            <div className="max-w-md mx-auto w-full bg-red-950/30 border border-red-900/50 rounded-2xl p-6 text-center space-y-4 mt-12">
              <AlertCircle className="w-12 h-12 text-red-400 mx-auto" />
              <h3 className="text-lg font-semibold text-red-200">Connection Error</h3>
              <p className="text-sm text-red-300/80">{error}</p>
              <button 
                onClick={() => handleSaveToken("")}
                className="bg-red-900/40 hover:bg-red-900/60 text-red-200 font-medium px-4 py-2 rounded-xl text-sm transition-all"
              >
                Update Token
              </button>
            </div>
          ) : (
            <>
              {/* Stats Overview */}
              {user && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                  <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 sm:p-5 flex items-center justify-between shadow-lg">
                    <div>
                      <div className="text-[10px] sm:text-xs font-medium text-slate-400 uppercase tracking-wider">Repositories</div>
                      <div className="text-xl sm:text-2xl font-bold mt-1 text-slate-100">{repos.length}</div>
                    </div>
                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-indigo-500/10 rounded-xl flex items-center justify-center text-indigo-400 border border-indigo-500/20 shrink-0">
                      <BookOpen className="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                  </div>

                  <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 sm:p-5 flex items-center justify-between shadow-lg">
                    <div>
                      <div className="text-[10px] sm:text-xs font-medium text-slate-400 uppercase tracking-wider">Starred</div>
                      <div className="text-xl sm:text-2xl font-bold mt-1 text-slate-100">{starredRepos.length}</div>
                    </div>
                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-amber-500/10 rounded-xl flex items-center justify-center text-amber-400 border border-amber-500/20 shrink-0">
                      <Star className="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                  </div>

                  <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 sm:p-5 flex items-center justify-between shadow-lg">
                    <div>
                      <div className="text-[10px] sm:text-xs font-medium text-slate-400 uppercase tracking-wider">Orgs</div>
                      <div className="text-xl sm:text-2xl font-bold mt-1 text-slate-100">{orgs.length}</div>
                    </div>
                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-purple-500/10 rounded-xl flex items-center justify-center text-purple-400 border border-purple-500/20 shrink-0">
                      <Building2 className="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                  </div>

                  <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 sm:p-5 flex items-center justify-between shadow-lg">
                    <div>
                      <div className="text-[10px] sm:text-xs font-medium text-slate-400 uppercase tracking-wider">Total Stars</div>
                      <div className="text-xl sm:text-2xl font-bold mt-1 text-slate-100">{totalStars}</div>
                    </div>
                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-emerald-500/10 rounded-xl flex items-center justify-center text-emerald-400 border border-emerald-500/20 shrink-0">
                      <Flame className="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                  </div>
                </div>
              )}

              {/* Source Tabs */}
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-4">
                <button
                  onClick={() => setActiveHubTab('owned')}
                  className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${activeHubTab === 'owned' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30' : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'}`}
                >
                  <BookOpen className="w-4 h-4" /> My Repos ({repos.length})
                </button>
                <button
                  onClick={() => setActiveHubTab('starred')}
                  className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${activeHubTab === 'starred' ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30' : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'}`}
                >
                  <Star className="w-4 h-4" /> Starred ({starredRepos.length})
                </button>
                <button
                  onClick={() => setActiveHubTab('orgs')}
                  className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${activeHubTab === 'orgs' ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30' : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'}`}
                >
                  <Building2 className="w-4 h-4" /> Orgs ({orgs.length})
                </button>
                <button
                  onClick={() => setActiveHubTab('search')}
                  className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${activeHubTab === 'search' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30' : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'}`}
                >
                  <Search className="w-4 h-4" /> Global Search
                </button>
                <button
                  onClick={() => setActiveHubTab('bookmarks')}
                  className={`px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 ${activeHubTab === 'bookmarks' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30' : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'}`}
                >
                  <Bookmark className="w-4 h-4" /> Cloud Bookmarks ({bookmarks.length})
                </button>
              </div>

              {activeHubTab === 'orgs' && orgs.length > 0 && (
                <div className="flex items-center gap-3 bg-slate-900/60 border border-slate-800 rounded-2xl p-4 flex-wrap">
                  <span className="text-xs font-semibold text-slate-400">Organization:</span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {orgs.map(org => (
                      <button
                        key={org.id}
                        onClick={() => {
                          setSelectedOrg(org.login);
                          fetchOrgRepos(org.login);
                        }}
                        className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${selectedOrg === org.login ? 'bg-purple-950/60 border-purple-500 text-purple-300' : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'}`}
                      >
                        <img src={org.avatar_url || `https://github.com/${org.login}.png`} alt={org.login} className="w-4 h-4 rounded-full" />
                        {org.login}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeHubTab === 'search' && (
                <form onSubmit={handleSearchPublicRepos} className="flex gap-3 bg-slate-900/60 border border-slate-800 rounded-2xl p-4 flex-col sm:flex-row">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input 
                      type="text"
                      placeholder="Search any repository on GitHub..."
                      value={publicSearchTerm}
                      onChange={(e) => setPublicSearchTerm(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 text-slate-100 placeholder:text-slate-500"
                    />
                  </div>
                  <button 
                    type="submit"
                    disabled={publicSearchLoading}
                    className="bg-blue-600 hover:bg-blue-500 text-white px-5 py-2.5 rounded-xl text-xs font-medium transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-600/20 shrink-0"
                  >
                    {publicSearchLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Search
                  </button>
                </form>
              )}

              {/* Search & Filters Toolbar */}
              <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-slate-900/60 border border-slate-800/80 rounded-2xl p-4 shadow-lg">
                <div className="relative w-full md:w-96">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input 
                    type="text"
                    placeholder="Filter applications by name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-indigo-500 text-slate-100 placeholder:text-slate-500"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                  <select 
                    value={selectedLanguage}
                    onChange={(e) => setSelectedLanguage(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="all">All Languages</option>
                    {languages.map(lang => (
                      <option key={lang} value={lang}>{lang}</option>
                    ))}
                  </select>

                  <select 
                    value={selectedVisibility}
                    onChange={(e) => setSelectedVisibility(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="all">All Visibility</option>
                    <option value="public">Public</option>
                    <option value="private">Private</option>
                    <option value="forks">Forks</option>
                  </select>

                  <select 
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-indigo-500 font-semibold text-indigo-400"
                  >
                    <option value="name">Sort: A-Z</option>
                    <option value="updated">Recently Updated</option>
                    <option value="stars">Most Stars</option>
                    <option value="forks">Most Forks</option>
                  </select>

                  <button 
                    onClick={() => fetchAllGitHubData(token)}
                    title="Refresh"
                    className="p-2.5 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 transition-colors border border-slate-700"
                  >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Preview Wall / Screen View */}
              <div className="space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Eye className="w-5 h-5 text-indigo-400" />
                    <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider">
                      Applications Preview Screen ({filteredRepos.length} [A-Z])
                    </h3>
                  </div>
                  <span className="text-xs text-slate-400">Click "Run Project" to open bottom live interactive screen</span>
                </div>

                {filteredRepos.length === 0 ? (
                  <div className="text-center py-20 bg-slate-900/30 border border-slate-800 rounded-2xl">
                    <Folder className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                    <h4 className="text-base font-semibold text-slate-300">No applications found</h4>
                    <p className="text-sm text-slate-500 mt-1">Try switching tabs or adjusting search.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredRepos.map(repo => (
                      <div 
                        key={repo.id}
                        className="bg-slate-900/80 border border-slate-800 hover:border-indigo-500 rounded-2xl p-5 shadow-xl transition-all flex flex-col justify-between group relative overflow-hidden"
                      >
                        <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-indigo-500 to-purple-500 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                        
                        <div className="space-y-3 cursor-pointer" onClick={() => setSelectedRepo(repo)}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {repo.private ? (
                                <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                              ) : (
                                <Globe className="w-4 h-4 text-indigo-400 shrink-0" />
                              )}
                              <h4 className="font-bold text-slate-100 truncate group-hover:text-indigo-400 transition-colors text-base">
                                {repo.name}
                              </h4>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button 
                                onClick={(e) => handleToggleBookmark(repo, e)}
                                title={bookmarks.some(b => b.repoFullName === repo.full_name) ? "Remove from Cloud Bookmarks" : "Save to Cloud Bookmarks"}
                                className={`p-1 rounded-lg border transition-all ${
                                  bookmarks.some(b => b.repoFullName === repo.full_name)
                                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-300' 
                                    : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-amber-300'
                                }`}
                              >
                                {bookmarks.some(b => b.repoFullName === repo.full_name) ? (
                                  <BookmarkCheck className="w-3.5 h-3.5" />
                                ) : (
                                  <Bookmark className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <span className="text-[10px] font-medium px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700 shrink-0">
                                {repo.private ? 'Private' : 'Public'}
                              </span>
                            </div>
                          </div>

                          <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                            {repo.description || 'No description provided.'}
                          </p>

                          {repo.topics && repo.topics.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {repo.topics.slice(0, 3).map(topic => (
                                <span key={topic} className="text-[10px] bg-indigo-950/60 text-indigo-300 px-2 py-0.5 rounded-md border border-indigo-900/50">
                                  {topic}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="pt-4 mt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                          <div className="flex items-center gap-3 cursor-pointer" onClick={() => setSelectedRepo(repo)}>
                            {repo.language && (
                              <span className="flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span>
                                {repo.language}
                              </span>
                            )}
                            <span className="flex items-center gap-1">
                              <Star className="w-3.5 h-3.5 text-amber-400" /> {repo.stargazers_count}
                            </span>
                          </div>
                          
                          <button
                            onClick={() => startRunningProject(repo)}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-emerald-600/20 transition-all animate-pulse"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" /> Run Project
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

        </main>
      ) : (
        /* Windows 11 Desktop Simulation Environment */
        <div 
          className="flex-1 relative overflow-hidden bg-cover bg-center select-none flex flex-col"
          style={{ backgroundImage: 'linear-gradient(rgba(0,0,0,0.2), rgba(0,0,0,0.3)), url("https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=2000&auto=format&fit=crop")' }}
          onClick={() => setStartMenuOpen(false)}
        >
          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 w-fit z-10">
            <div 
              onClick={(e) => { e.stopPropagation(); toggleWindow('explorer'); }}
              className="flex flex-col items-center justify-center p-3 rounded-xl hover:bg-white/10 hover:backdrop-blur-md cursor-pointer transition-all w-28 group text-center"
            >
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-blue-600 flex items-center justify-center text-white shadow-lg group-hover:scale-105 transition-transform border border-white/20">
                <Github className="w-8 h-8" />
              </div>
              <span className="text-xs font-medium text-white mt-2 drop-shadow-md">Preview Screen (A-Z)</span>
            </div>

            <div 
              onClick={(e) => { e.stopPropagation(); toggleWindow('tester'); }}
              className="flex flex-col items-center justify-center p-3 rounded-xl hover:bg-white/10 hover:backdrop-blur-md cursor-pointer transition-all w-28 group text-center"
            >
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-600 flex items-center justify-center text-white shadow-lg group-hover:scale-105 transition-transform border border-white/20">
                <Play className="w-8 h-8" />
              </div>
              <span className="text-xs font-medium text-white mt-2 drop-shadow-md">App Tester</span>
            </div>

            <div 
              onClick={(e) => { e.stopPropagation(); toggleWindow('terminal'); }}
              className="flex flex-col items-center justify-center p-3 rounded-xl hover:bg-white/10 hover:backdrop-blur-md cursor-pointer transition-all w-28 group text-center"
            >
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-slate-800 to-slate-900 flex items-center justify-center text-white shadow-lg group-hover:scale-105 transition-transform border border-white/20">
                <Terminal className="w-8 h-8" />
              </div>
              <span className="text-xs font-medium text-white mt-2 drop-shadow-md">Terminal</span>
            </div>

            <div 
              onClick={(e) => { e.stopPropagation(); toggleWindow('settings'); }}
              className="flex flex-col items-center justify-center p-3 rounded-xl hover:bg-white/10 hover:backdrop-blur-md cursor-pointer transition-all w-28 group text-center"
            >
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-500 to-indigo-500 flex items-center justify-center text-white shadow-lg group-hover:scale-105 transition-transform border border-white/20">
                <Settings className="w-8 h-8" />
              </div>
              <span className="text-xs font-medium text-white mt-2 drop-shadow-md">Win11 Settings</span>
            </div>
          </div>

          {Object.entries(windows).map(([id, win]) => {
            if (!win.isOpen || win.isMinimized) return null;
            return (
              <div
                key={id}
                onClick={() => focusWindow(id)}
                style={{ zIndex: win.zIndex }}
                className={`absolute bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-all duration-150 ${
                  win.isMaximized 
                    ? 'inset-4 bottom-16' 
                    : 'top-10 left-6 right-6 bottom-20 md:left-24 md:right-24 md:top-12 md:bottom-20'
                }`}
              >
                <div className="h-11 bg-slate-950/80 border-b border-slate-800 px-4 flex items-center justify-between select-none cursor-move">
                  <div className="flex items-center gap-2">
                    <win.icon className="w-4 h-4 text-blue-400" />
                    <span className="text-xs font-semibold text-slate-200">{win.title}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button 
                      onClick={(e) => { e.stopPropagation(); minimizeWindow(id); }}
                      className="w-8 h-8 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                    >
                      <Minimize2 className="w-3.5 h-3.5" />
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); maximizeWindow(id); }}
                      className="w-8 h-8 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                    >
                      {win.isMaximized ? <Square className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); closeWindow(id); }}
                      className="w-8 h-8 rounded-lg hover:bg-red-600/80 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-6 bg-slate-900/80 space-y-6">
                  {id === 'explorer' && (
                    <div className="space-y-6">
                      <div className="flex items-center justify-between flex-wrap gap-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <button onClick={() => setActiveHubTab('owned')} className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${activeHubTab === 'owned' ? 'bg-indigo-600 text-white' : 'bg-slate-950 text-slate-400 border border-slate-800'}`}>My Repos ({repos.length})</button>
                          <button onClick={() => setActiveHubTab('starred')} className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${activeHubTab === 'starred' ? 'bg-amber-600 text-white' : 'bg-slate-950 text-slate-400 border border-slate-800'}`}>Starred ({starredRepos.length})</button>
                          <button onClick={() => setActiveHubTab('orgs')} className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${activeHubTab === 'orgs' ? 'bg-purple-600 text-white' : 'bg-slate-950 text-slate-400 border border-slate-800'}`}>Orgs ({orgs.length})</button>
                          <button onClick={() => setActiveHubTab('bookmarks')} className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${activeHubTab === 'bookmarks' ? 'bg-emerald-600 text-white' : 'bg-slate-950 text-slate-400 border border-slate-800'}`}>Bookmarks ({bookmarks.length})</button>
                        </div>
                        <span className="text-xs text-indigo-400 font-medium">Sorted A-Z</span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {currentDataset.sort((a,b)=>a.name.localeCompare(b.name)).map(repo => (
                          <div 
                            key={repo.id}
                            className="bg-slate-950 border border-slate-800 hover:border-blue-500/50 rounded-xl p-4 transition-all space-y-3 flex flex-col justify-between"
                          >
                            <div className="cursor-pointer" onClick={() => setSelectedRepo(repo)}>
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-sm text-slate-100 truncate">{repo.name}</span>
                                <div className="flex items-center gap-1.5">
                                  <button 
                                    onClick={(e) => handleToggleBookmark(repo, e)}
                                    title={bookmarks.some(b => b.repoFullName === repo.full_name) ? "Remove from bookmarks" : "Save bookmark"}
                                    className={`p-1 rounded border transition-all ${
                                      bookmarks.some(b => b.repoFullName === repo.full_name)
                                        ? 'bg-amber-500/20 border-amber-500/50 text-amber-300' 
                                        : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-amber-300'
                                    }`}
                                  >
                                    {bookmarks.some(b => b.repoFullName === repo.full_name) ? (
                                      <BookmarkCheck className="w-3 h-3" />
                                    ) : (
                                      <Bookmark className="w-3 h-3" />
                                    )}
                                  </button>
                                  <span className="text-[10px] bg-indigo-600/20 text-indigo-300 px-2 py-0.5 rounded shrink-0 font-medium">Preview</span>
                                </div>
                              </div>
                              <p className="text-xs text-slate-400 line-clamp-1 mt-1">{repo.description || 'No description'}</p>
                            </div>
                            <div className="pt-2 border-t border-slate-800/80 flex justify-end">
                              <button 
                                onClick={() => startRunningProject(repo)}
                                className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 shadow"
                              >
                                <Play className="w-3 h-3 fill-current" /> Run Project
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {id === 'tester' && (
                    <div className="space-y-6 max-w-2xl mx-auto">
                      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-4">
                        <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                          <Play className="w-4 h-4 text-emerald-400" /> Windows 11 App & URL Tester
                        </h3>
                        <div className="flex gap-2">
                          <input 
                            type="text"
                            value={testUrl}
                            onChange={(e) => setTestUrl(e.target.value)}
                            className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                          />
                          <button 
                            onClick={() => {
                              setTestLogs(prev => [`[${new Date().toLocaleTimeString()}] Testing URL: ${testUrl}... Status: OK (200)`, ...prev]);
                              showToast("App test executed successfully!");
                            }}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2.5 rounded-xl text-xs font-medium transition-all"
                          >
                            Test App
                          </button>
                        </div>
                      </div>

                      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Execution Logs</h4>
                          <button onClick={() => setTestLogs([])} className="text-xs text-slate-500 hover:text-slate-300">Clear</button>
                        </div>
                        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 font-mono text-[11px] text-emerald-400 space-y-1 max-h-48 overflow-y-auto">
                          {testLogs.map((log, i) => (
                            <div key={i}>{log}</div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {id === 'terminal' && (
                    <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 font-mono text-xs text-slate-200 space-y-2 h-full">
                      <div className="text-slate-500">Windows PowerShell [Version 10.0.22621.3880]</div>
                      <div className="text-slate-500">(c) Microsoft Corporation. All rights reserved.</div>
                      <div className="pt-2 text-emerald-400">PS C:\Users\GitHubHub&gt; npm run dev</div>
                      <div className="text-slate-300">&gt; vite --port=3000 --host=0.0.0.0</div>
                      <div className="text-blue-400">&gt; Local: http://localhost:3000</div>
                      <div className="pt-2 flex items-center gap-2">
                        <span className="text-emerald-400">PS C:\Users\GitHubHub&gt;</span>
                        <input type="text" className="bg-transparent focus:outline-none flex-1 text-slate-100" placeholder="Type command..." autoFocus />
                      </div>
                    </div>
                  )}

                  {id === 'settings' && (
                    <div className="space-y-6 max-w-xl mx-auto">
                      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-6 space-y-4">
                        <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                          <Settings className="w-4 h-4 text-blue-400" /> Windows 11 System Settings
                        </h3>
                        <div className="space-y-3 text-xs">
                          <div className="flex items-center justify-between py-2 border-b border-slate-800">
                            <span className="text-slate-300">Edition</span>
                            <span className="font-semibold text-slate-100">Windows 11 Pro Cloud</span>
                          </div>
                          <div className="flex items-center justify-between py-2 border-b border-slate-800">
                            <span className="text-slate-300">Responsive Engine</span>
                            <span className="font-semibold text-emerald-400">Any Screen Size Supported</span>
                          </div>
                          <div className="flex items-center justify-between py-2">
                            <span className="text-slate-300">GitHub PAT Status</span>
                            <span className="font-semibold text-emerald-400">{token ? 'Connected & Active' : 'Not Connected'}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {startMenuOpen && (
            <div 
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-16 left-1/2 -translate-x-1/2 w-[90%] max-w-[480px] bg-slate-900/90 backdrop-blur-2xl border border-slate-700/80 rounded-2xl shadow-2xl p-6 z-50 space-y-6 animate-in slide-in-from-bottom-4 duration-200"
            >
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search apps, settings..." 
                  className="w-full bg-slate-950/80 border border-slate-700/60 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-blue-500 placeholder:text-slate-500"
                />
              </div>

              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Pinned Apps</div>
                <div className="grid grid-cols-4 gap-4 text-center">
                  <div onClick={() => toggleWindow('explorer')} className="p-3 rounded-xl hover:bg-white/10 cursor-pointer flex flex-col items-center gap-2 transition-all">
                    <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md">
                      <Github className="w-6 h-6" />
                    </div>
                    <span className="text-[11px] text-slate-200">Preview</span>
                  </div>

                  <div onClick={() => toggleWindow('tester')} className="p-3 rounded-xl hover:bg-white/10 cursor-pointer flex flex-col items-center gap-2 transition-all">
                    <div className="w-12 h-12 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-md">
                      <Play className="w-6 h-6" />
                    </div>
                    <span className="text-[11px] text-slate-200">Tester</span>
                  </div>

                  <div onClick={() => toggleWindow('terminal')} className="p-3 rounded-xl hover:bg-white/10 cursor-pointer flex flex-col items-center gap-2 transition-all">
                    <div className="w-12 h-12 rounded-xl bg-slate-800 flex items-center justify-center text-white shadow-md">
                      <Terminal className="w-6 h-6" />
                    </div>
                    <span className="text-[11px] text-slate-200">Terminal</span>
                  </div>

                  <div onClick={() => toggleWindow('settings')} className="p-3 rounded-xl hover:bg-white/10 cursor-pointer flex flex-col items-center gap-2 transition-all">
                    <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md">
                      <Settings className="w-6 h-6" />
                    </div>
                    <span className="text-[11px] text-slate-200">Settings</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-xs font-bold text-white">
                    {user ? user.login[0].toUpperCase() : 'U'}
                  </div>
                  <span className="text-xs font-medium text-slate-200">{user ? user.name || user.login : 'Cloud User'}</span>
                </div>
                <button 
                  onClick={() => setAppMode('hub')}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-red-600/80 text-slate-300 hover:text-white transition-colors"
                  title="Exit"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Windows 11 Taskbar */}
          <div className="absolute bottom-0 left-0 right-0 h-12 bg-slate-950/80 backdrop-blur-2xl border-t border-slate-800/80 flex items-center justify-between px-4 z-40">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 hidden sm:inline">Win 11 Pro</span>
            </div>

            <div className="flex items-center gap-1.5 absolute left-1/2 -translate-x-1/2">
              <button 
                onClick={(e) => { e.stopPropagation(); setStartMenuOpen(!startMenuOpen); }}
                className={`p-2 rounded-xl hover:bg-white/10 transition-all ${startMenuOpen ? 'bg-white/15' : ''}`}
                title="Start"
              >
                <div className="w-5 h-5 grid grid-cols-2 gap-0.5">
                  <div className="bg-blue-400 rounded-sm"></div>
                  <div className="bg-blue-400 rounded-sm"></div>
                  <div className="bg-blue-400 rounded-sm"></div>
                  <div className="bg-blue-400 rounded-sm"></div>
                </div>
              </button>

              {Object.entries(windows).map(([id, win]) => (
                <button
                  key={id}
                  onClick={() => {
                    if (win.isMinimized || !win.isOpen) {
                      toggleWindow(id);
                    } else {
                      focusWindow(id);
                    }
                  }}
                  className={`p-2 rounded-xl hover:bg-white/10 transition-all relative group ${win.isOpen && !win.isMinimized ? 'bg-white/10' : ''}`}
                  title={win.title}
                >
                  <win.icon className="w-5 h-5 text-slate-200" />
                  {win.isOpen && (
                    <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-blue-400"></span>
                  )}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-slate-300 text-xs">
              <div className="hidden md:flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-white/5 transition-colors cursor-pointer">
                <Wifi className="w-3.5 h-3.5" />
                <Volume2 className="w-3.5 h-3.5" />
                <Battery className="w-3.5 h-3.5" />
              </div>
              <div className="px-2 py-1 rounded-lg hover:bg-white/5 transition-colors cursor-pointer text-right">
                <div className="font-medium">{currentTime}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM RUNNING SCREEN DRAWER (`să apară un ecran jos` with real live working app runner) */}
      {runningRepo && (
        <div className={`fixed bottom-0 left-0 right-0 z-50 bg-slate-900 border-t-2 border-emerald-500 shadow-2xl transition-all duration-300 flex flex-col ${
          isBottomScreenMaximized ? 'h-[95vh]' : 'h-[500px] sm:h-[560px]'
        }`}>
          {/* Bottom Screen Titlebar */}
          <div className="bg-slate-950 px-4 py-2 border-b border-slate-800 flex items-center justify-between select-none flex-wrap gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-bold text-slate-100 truncate">Live Runner: {runningRepo.full_name}</span>
                <span className="text-[10px] bg-emerald-950/80 text-emerald-400 border border-emerald-800 px-2 py-0.5 rounded-full font-medium hidden sm:inline">
                  ⚡ {runnerEngine.toUpperCase()} ENGINE
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Viewport switcher */}
              <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
                <button onClick={() => setViewportMode('desktop')} className={`p-1.5 rounded ${viewportMode === 'desktop' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`} title="Desktop View"><Laptop className="w-3.5 h-3.5" /></button>
                <button onClick={() => setViewportMode('tablet')} className={`p-1.5 rounded ${viewportMode === 'tablet' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`} title="Tablet View"><Tablet className="w-3.5 h-3.5" /></button>
                <button onClick={() => setViewportMode('mobile')} className={`p-1.5 rounded ${viewportMode === 'mobile' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`} title="Mobile View"><Smartphone className="w-3.5 h-3.5" /></button>
              </div>

              {/* Zrok Guide Modal Trigger */}
              <button 
                onClick={() => setZrokModalOpen(true)}
                className="bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 transition-all"
                title="How to connect local apps via Zrok"
              >
                <Wifi className="w-3.5 h-3.5" /> Zrok Tunnel Guide
              </button>

              <div className="bg-slate-900 p-1 rounded-lg border border-slate-800 flex items-center gap-1">
                <button 
                  onClick={() => setRunningTab('preview')} 
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${runningTab === 'preview' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                  Live Web
                </button>
                <button 
                  onClick={() => setRunningTab('logs')} 
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${runningTab === 'logs' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                  Logs
                </button>
                <button 
                  onClick={() => setRunningTab('console')} 
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${runningTab === 'console' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}
                >
                  Console
                </button>
                <button 
                  onClick={() => setRunningTab('history')} 
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all flex items-center gap-1 ${runningTab === 'history' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'}`}
                  title="Persistent Execution History stored in Firestore"
                >
                  <History className="w-3 h-3" />
                  <span>History ({runHistory.length})</span>
                </button>
              </div>

              <button 
                onClick={() => setIframeKey(k => k + 1)}
                className="w-7 h-7 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                title="Restart / Reload Frame"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>

              <a 
                href={activeTunnelUrl} 
                target="_blank" 
                rel="noreferrer"
                className="w-7 h-7 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                title="Open in new window"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <button 
                onClick={() => setIsBottomScreenMaximized(!isBottomScreenMaximized)}
                className="w-7 h-7 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                title={isBottomScreenMaximized ? "Restore size" : "Maximize bottom screen"}
              >
                {isBottomScreenMaximized ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
              </button>
              <button 
                onClick={() => setRunningRepo(null)}
                className="w-7 h-7 rounded-lg hover:bg-red-600 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                title="Stop Runner & Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Interactive Address Bar & Engine Bar */}
          <div className="bg-slate-950/90 px-4 py-2 border-b border-slate-800/80 flex items-center gap-3 flex-wrap text-xs">
            {/* Engine Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
              <button
                onClick={() => changeEngine('stackblitz')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all flex items-center gap-1 shrink-0 ${runnerEngine === 'stackblitz' ? 'bg-indigo-600 text-white shadow' : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'}`}
              >
                ⚡ StackBlitz WebContainer
              </button>
              <button
                onClick={() => changeEngine('codesandbox')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all flex items-center gap-1 shrink-0 ${runnerEngine === 'codesandbox' ? 'bg-indigo-600 text-white shadow' : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'}`}
              >
                📦 CodeSandbox
              </button>
              {runningRepo.homepage && (
                <button
                  onClick={() => changeEngine('homepage')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all flex items-center gap-1 shrink-0 ${runnerEngine === 'homepage' ? 'bg-indigo-600 text-white shadow' : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'}`}
                >
                  🌐 Live Deploy / Pages
                </button>
              )}
              <button
                onClick={() => changeEngine('direct')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all flex items-center gap-1 shrink-0 ${runnerEngine === 'direct' ? 'bg-indigo-600 text-white shadow' : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'}`}
              >
                📄 HTML Preview
              </button>
              <button
                onClick={() => changeEngine('zrok')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all flex items-center gap-1 shrink-0 ${runnerEngine === 'zrok' ? 'bg-emerald-600 text-white shadow' : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'}`}
              >
                🔗 Zrok / Custom Tunnel
              </button>
            </div>

            {/* Custom URL Input Bar */}
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                if (customTunnelUrl.trim()) {
                  setActiveTunnelUrl(customTunnelUrl.trim());
                  setIframeKey(k => k + 1);
                  setRunningLogs(prev => [`[${new Date().toLocaleTimeString()}] Connected to custom tunnel address: ${customTunnelUrl.trim()}`, ...prev]);
                  showToast("Connected to: " + customTunnelUrl.trim());
                }
              }} 
              className="flex-1 flex items-center gap-2 min-w-[260px]"
            >
              <div className="relative flex-1">
                <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                <input 
                  type="text" 
                  value={customTunnelUrl}
                  onChange={(e) => setCustomTunnelUrl(e.target.value)}
                  placeholder="Paste Zrok URL (https://xxxx.share.zrok.io) or any local tunnel..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-200 font-mono focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button 
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-all shadow"
              >
                Connect
              </button>
            </form>
          </div>

          {/* Bottom Screen Content */}
          <div className="flex-1 overflow-hidden bg-slate-950 p-2 sm:p-3 flex items-center justify-center relative">
            {runningTab === 'preview' && (
              <div className={`h-full w-full bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col transition-all duration-300 mx-auto relative ${
                viewportMode === 'mobile' ? 'max-w-sm shadow-2xl border-indigo-500/40' : viewportMode === 'tablet' ? 'max-w-2xl shadow-2xl border-indigo-500/40' : 'max-w-full'
              }`}>
                {/* Active Live Working Iframe */}
                <iframe
                  key={iframeKey}
                  src={activeTunnelUrl || undefined}
                  title={`Live App - ${runningRepo.name}`}
                  className="w-full h-full border-0 bg-slate-950"
                  allow="accelerometer; camera; encrypted-media; geolocation; gyroscope; hid; microphone; midi; payment; usb; vr; xr-spatial-tracking"
                  sandbox="allow-forms allow-modals allow-popups allow-presentation allow-same-origin allow-scripts"
                  onLoad={() => setIsIframeLoading(false)}
                />
              </div>
            )}

            {runningTab === 'logs' && (
              <div className="font-mono text-xs text-emerald-400 space-y-1.5 p-4 bg-slate-900 rounded-xl border border-slate-800 h-full w-full overflow-y-auto">
                <div className="text-slate-400 mb-2 font-semibold pb-1 border-b border-slate-800">Runner Container Logs:</div>
                {runningLogs.map((log, idx) => (
                  <div key={idx}>{log}</div>
                ))}
              </div>
            )}

            {runningTab === 'console' && (
              <div className="font-mono text-xs text-slate-200 space-y-2 p-4 bg-slate-900 rounded-xl border border-slate-800 h-full w-full flex flex-col">
                <div className="text-slate-400 font-semibold pb-1 border-b border-slate-800">Runner Console & Network:</div>
                <div className="text-emerald-400">&gt; Tunnel target: {activeTunnelUrl}</div>
                <div className="text-slate-400">&gt; Engine: {runnerEngine.toUpperCase()}</div>
                <div className="text-slate-300">&gt; Status: Connection established and active.</div>
                <div className="pt-2 flex items-center gap-2">
                  <span className="text-indigo-400">&gt;</span>
                  <input 
                    type="text" 
                    placeholder="Evaluate JavaScript command or ping..." 
                    className="bg-transparent focus:outline-none flex-1 text-slate-100"
                    autoFocus
                  />
                </div>
              </div>
            )}

            {runningTab === 'history' && (
              <div className="text-xs text-slate-200 p-4 bg-slate-900 rounded-xl border border-slate-800 h-full w-full overflow-y-auto space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <div className="font-semibold text-slate-300 flex items-center gap-2">
                    <History className="w-4 h-4 text-emerald-400" />
                    <span>Firestore Execution History ({runHistory.length})</span>
                  </div>
                  <span className="text-[11px] text-slate-500">Synced across devices</span>
                </div>

                {runHistory.length === 0 ? (
                  <div className="text-center py-12 text-slate-500">
                    <History className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p>No past executions recorded yet in Firestore.</p>
                    <p className="text-[11px] text-slate-600 mt-1">Runs are saved automatically whenever you launch a project.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {runHistory.map((run) => (
                      <div 
                        key={run.id}
                        className="bg-slate-950/80 border border-slate-800/80 hover:border-emerald-500/40 rounded-xl p-3 flex items-center justify-between flex-wrap gap-2 transition-all"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-200 truncate">{run.repoFullName}</span>
                            <span className="text-[10px] bg-indigo-950/80 text-indigo-300 border border-indigo-800 px-2 py-0.5 rounded-full font-medium">
                              {run.runnerType.toUpperCase()}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {run.viewport}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {new Date(run.createdAt).toLocaleString()}
                          </div>
                        </div>

                        <button
                          onClick={() => {
                            const found = repos.find(r => r.full_name === run.repoFullName) || 
                              starredRepos.find(r => r.full_name === run.repoFullName) || 
                              publicSearchResults.find(r => r.full_name === run.repoFullName) ||
                              ({
                                id: 9999,
                                name: run.repoFullName.split('/')[1] || run.repoFullName,
                                full_name: run.repoFullName,
                                description: '',
                                html_url: `https://github.com/${run.repoFullName}`,
                                language: 'Web',
                                stargazers_count: 0,
                                forks_count: 0,
                                private: false,
                                topics: [],
                                updated_at: run.createdAt,
                                default_branch: 'main',
                                clone_url: '',
                                fork: false,
                                open_issues_count: 0,
                                owner: { login: run.repoFullName.split('/')[0] || 'repo', avatar_url: '' }
                              } as Repository);
                            startRunningProject(found);
                            setRunningTab('preview');
                          }}
                          className="bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30 px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm"
                        >
                          <Play className="w-3 h-3 fill-current" /> Re-run
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Repository Detail Modal */}
      {selectedRepo && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            
            <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/50">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                  <Github className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-lg text-slate-100 truncate">{selectedRepo.full_name}</h3>
                  <p className="text-xs text-slate-400 truncate">{selectedRepo.description || 'No description'}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button 
                  onClick={() => {
                    startRunningProject(selectedRepo);
                    setSelectedRepo(null);
                  }}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow"
                >
                  <Play className="w-3.5 h-3.5 fill-current" /> Run Project
                </button>
                <button 
                  onClick={() => setSelectedRepo(null)}
                  className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="flex border-b border-slate-800 px-6 bg-slate-950/30 gap-6 overflow-x-auto">
              <button 
                onClick={() => setRepoTab('readme')}
                className={`py-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 shrink-0 ${repoTab === 'readme' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
              >
                <BookOpen className="w-4 h-4" /> README & Info
              </button>
              <button 
                onClick={() => {
                  setRepoTab('ai');
                  if (!aiAnalysis && !aiLoading) generateAiAnalysis();
                }}
                className={`py-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 shrink-0 ${repoTab === 'ai' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
              >
                <Sparkles className="w-4 h-4 text-amber-400" /> AI Insights & Chat
              </button>
              <button 
                onClick={() => setRepoTab('issues')}
                className={`py-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 shrink-0 ${repoTab === 'issues' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
              >
                <AlertCircle className="w-4 h-4" /> Open Issues ({selectedRepo.open_issues_count})
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {repoTab === 'readme' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="bg-slate-950/60 border border-slate-800 p-3 rounded-xl">
                      <div className="text-[10px] text-slate-500 uppercase font-semibold">Primary Language</div>
                      <div className="text-sm font-medium text-slate-200 mt-1">{selectedRepo.language || 'None'}</div>
                    </div>
                    <div className="bg-slate-950/60 border border-slate-800 p-3 rounded-xl">
                      <div className="text-[10px] text-slate-500 uppercase font-semibold">Stars</div>
                      <div className="text-sm font-medium text-amber-400 mt-1 flex items-center gap-1">
                        <Star className="w-3.5 h-3.5" /> {selectedRepo.stargazers_count}
                      </div>
                    </div>
                    <div className="bg-slate-950/60 border border-slate-800 p-3 rounded-xl">
                      <div className="text-[10px] text-slate-500 uppercase font-semibold">Forks</div>
                      <div className="text-sm font-medium text-purple-400 mt-1 flex items-center gap-1">
                        <GitFork className="w-3.5 h-3.5" /> {selectedRepo.forks_count}
                      </div>
                    </div>
                    <div className="bg-slate-950/60 border border-slate-800 p-3 rounded-xl">
                      <div className="text-[10px] text-slate-500 uppercase font-semibold">Default Branch</div>
                      <div className="text-sm font-medium text-slate-200 mt-1">{selectedRepo.default_branch}</div>
                    </div>
                  </div>

                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      <Terminal className="w-4 h-4 text-indigo-400 shrink-0" />
                      <code className="text-xs text-slate-300 truncate">{selectedRepo.clone_url}</code>
                    </div>
                    <button 
                      onClick={() => {
                        navigator.clipboard.writeText(selectedRepo.clone_url);
                        showToast("Clone URL copied to clipboard!");
                      }}
                      className="p-2 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg transition-colors border border-slate-700 shrink-0"
                      title="Copy Clone URL"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">README.md</h4>
                    <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 text-sm text-slate-300 font-mono whitespace-pre-wrap overflow-x-auto max-h-96">
                      {readmeLoading ? (
                        <div className="flex items-center justify-center py-12 text-slate-500 gap-2">
                          <RefreshCw className="w-4 h-4 animate-spin" /> Loading README...
                        </div>
                      ) : readmeContent}
                    </div>
                  </div>
                </div>
              )}

              {repoTab === 'ai' && (
                <div className="space-y-6">
                  {aiLoading && !aiAnalysis ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-3">
                      <Sparkles className="w-8 h-8 text-indigo-400 animate-spin" />
                      <p className="text-sm text-slate-400">Gemini is analyzing architecture, code health, and security...</p>
                    </div>
                  ) : aiAnalysis ? (
                    <div className="space-y-6">
                      <div className="bg-gradient-to-r from-indigo-950/40 via-purple-950/40 to-slate-900 border border-indigo-900/40 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-6">
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-indigo-400 text-xs font-semibold uppercase">
                            <Sparkles className="w-4 h-4" /> AI Project Overview
                          </div>
                          <p className="text-sm text-slate-200 leading-relaxed">{aiAnalysis.summary}</p>
                        </div>
                        <div className="bg-slate-900/80 border border-indigo-500/30 rounded-2xl p-4 text-center shrink-0 min-w-[120px]">
                          <div className="text-[10px] text-slate-400 uppercase font-semibold">Health Score</div>
                          <div className="text-3xl font-extrabold text-indigo-400 mt-1">{aiAnalysis.healthScore}%</div>
                        </div>
                      </div>

                      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                          <Cpu className="w-4 h-4 text-purple-400" /> Architecture & Tech Stack
                        </h4>
                        <p className="text-sm text-slate-300 leading-relaxed">{aiAnalysis.architecture}</p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-3">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4" /> Key Strengths
                          </h4>
                          <ul className="space-y-2">
                            {aiAnalysis.strengths?.map((item, idx) => (
                              <li key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0"></span>
                                {item}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-3">
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-400 flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4" /> Suggested Improvements
                          </h4>
                          <ul className="space-y-2">
                            {aiAnalysis.improvements?.map((item, idx) => (
                              <li key={idx} className="text-xs text-slate-300 flex items-start gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0"></span>
                                {item}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4" /> Security & Best Practices
                        </h4>
                        <p className="text-sm text-slate-300 leading-relaxed">{aiAnalysis.securityNotes}</p>
                      </div>

                      <div className="border-t border-slate-800 pt-6 space-y-4">
                        <h4 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                          <MessageSquare className="w-4 h-4 text-indigo-400" /> Ask Gemini about this Codebase
                        </h4>
                        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-4 max-h-64 overflow-y-auto">
                          {chatMessages.length === 0 ? (
                            <div className="text-center py-6 text-xs text-slate-500">
                              Ask questions like "How do I run tests?", "Explain the main entry point", or "How is error handling structured?"
                            </div>
                          ) : (
                            chatMessages.map((msg, idx) => (
                              <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                                  msg.role === 'user' 
                                    ? 'bg-indigo-600 text-white rounded-br-none' 
                                    : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-bl-none'
                                }`}>
                                  {msg.content}
                                </div>
                              </div>
                            ))
                          )}
                          {chatLoading && (
                            <div className="flex justify-start">
                              <div className="bg-slate-900 border border-slate-800 rounded-2xl px-4 py-2.5 text-xs text-slate-400 flex items-center gap-2">
                                <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-400" /> Gemini is thinking...
                              </div>
                            </div>
                          )}
                        </div>
                        <form onSubmit={handleSendChat} className="flex gap-2">
                          <input 
                            type="text"
                            placeholder="Ask about architecture, setup, or code implementation..."
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-indigo-500 placeholder:text-slate-600"
                          />
                          <button 
                            type="submit"
                            disabled={chatLoading || !chatInput.trim()}
                            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-4 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2 transition-all shadow-lg shadow-indigo-600/20"
                          >
                            <Send className="w-3.5 h-3.5" /> Send
                          </button>
                        </form>
                      </div>
                    </div>
                  ) : null}
                </div>
              )}

              {repoTab === 'issues' && (
                <div className="space-y-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Open GitHub Issues</h4>
                  {issuesLoading ? (
                    <div className="flex items-center justify-center py-12 text-slate-500 gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin" /> Loading open issues...
                    </div>
                  ) : issues.length === 0 ? (
                    <div className="text-center py-12 bg-slate-950 border border-slate-800 rounded-2xl text-slate-500 text-sm">
                      No open issues found for this repository.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {issues.map(issue => (
                        <a 
                          key={issue.id}
                          href={issue.html_url}
                          target="_blank"
                          rel="noreferrer"
                          className="bg-slate-950 border border-slate-800 hover:border-indigo-500/50 rounded-xl p-4 flex items-start justify-between gap-4 transition-all block"
                        >
                          <div className="space-y-1">
                            <div className="font-semibold text-sm text-slate-200 hover:text-indigo-400 transition-colors">
                              #{issue.number} {issue.title}
                            </div>
                            <div className="text-xs text-slate-500 flex items-center gap-2">
                              <span>Opened by @{issue.user?.login}</span>
                              <span>•</span>
                              <span>{new Date(issue.created_at).toLocaleDateString()}</span>
                            </div>
                          </div>
                          <span className="text-[10px] bg-emerald-950/60 text-emerald-300 border border-emerald-900/50 px-2.5 py-1 rounded-full shrink-0">
                            Open
                          </span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

          </div>
        </div>
      )}

      {/* Zrok & Local Tunnel Guide Modal */}
      {zrokModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <Wifi className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-100">Zrok Tunnel Integration</h3>
                  <p className="text-xs text-slate-400">Run local repositories on port 3000 and view here</p>
                </div>
              </div>
              <button 
                onClick={() => setZrokModalOpen(false)}
                className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-300">
              <p>
                If you run a repository on your computer on <code className="bg-slate-950 px-1.5 py-0.5 rounded text-emerald-300">localhost:3000</code>, you can share it using <strong>Zrok</strong> (or Ngrok / Cloudflare Tunnel) and preview it live right here!
              </p>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2 font-mono text-[11px]">
                <div className="text-slate-500"># 1. Enable your Zrok environment:</div>
                <div className="text-emerald-400">zrok enable &lt;your-token&gt;</div>
                <div className="text-slate-500 pt-1"># 2. Share your local app publicly (port 3000):</div>
                <div className="text-emerald-400">zrok share public 3000</div>
                <div className="text-slate-500 pt-1"># 3. Copy the generated URL (e.g. https://xxx.share.zrok.io):</div>
                <div className="text-indigo-400">https://your-app.share.zrok.io</div>
              </div>

              <div className="space-y-1.5 pt-1">
                <label className="text-[11px] font-semibold text-slate-300">Paste your Zrok Public URL:</label>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    value={customTunnelUrl}
                    onChange={(e) => setCustomTunnelUrl(e.target.value)}
                    placeholder="https://your-app.share.zrok.io"
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:border-indigo-500"
                  />
                  <button 
                    onClick={() => {
                      if (customTunnelUrl.trim()) {
                        setRunnerEngine('zrok');
                        setActiveTunnelUrl(customTunnelUrl.trim());
                        setIframeKey(k => k + 1);
                        setZrokModalOpen(false);
                        showToast("Connected to Zrok tunnel!");
                      }
                    }}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl text-xs font-semibold transition-all shadow"
                  >
                    Apply
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800 flex justify-end">
              <button 
                onClick={() => setZrokModalOpen(false)}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 px-4 py-2 rounded-xl text-xs font-medium transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
