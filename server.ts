import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // GitHub Proxy API
  app.all("/api/github/*", async (req, res) => {
    const params = req.params as Record<string, string>;
    const githubPath = params['0'] || '';
    const queryString = req.url.includes("?") ? req.url.substring(req.url.indexOf("?")) : "";
    const targetUrl = `https://api.github.com/${githubPath}${queryString}`;

    const githubToken = req.headers["authorization"] || req.headers["x-github-token"];

    const headers: Record<string, string> = {
      "Accept": "application/vnd.github.v3+json",
      "User-Agent": "GitHub-Project-Hub-App",
    };

    if (githubToken) {
      if (typeof githubToken === 'string') {
        headers["Authorization"] = githubToken.startsWith("Bearer ") || githubToken.startsWith("token ") 
          ? githubToken 
          : `Bearer ${githubToken}`;
      }
    }

    try {
      const fetchOptions: RequestInit = {
        method: req.method,
        headers,
      };

      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && req.body) {
        fetchOptions.body = JSON.stringify(req.body);
      }

      const response = await fetch(targetUrl, fetchOptions);
      const data = await response.text();

      // Forward rate limit headers if present
      const remaining = response.headers.get("x-ratelimit-remaining");
      const limit = response.headers.get("x-ratelimit-limit");
      const reset = response.headers.get("x-ratelimit-reset");
      if (remaining) res.setHeader("x-ratelimit-remaining", remaining);
      if (limit) res.setHeader("x-ratelimit-limit", limit);
      if (reset) res.setHeader("x-ratelimit-reset", reset);

      res.status(response.status);
      
      // Try to parse as JSON, otherwise send text
      try {
        const jsonData = JSON.parse(data);
        res.json(jsonData);
      } catch {
        res.send(data);
      }
    } catch (error: any) {
      console.error("GitHub Proxy Error:", error);
      res.status(500).json({ error: error.message || "Failed to communicate with GitHub API" });
    }
  });

  // Live Repo Raw HTML / Asset Preview Endpoint
  app.get("/api/live-preview/:owner/:repo", async (req, res) => {
    const { owner, repo } = req.params;
    const githubToken = req.headers["authorization"] || req.headers["x-github-token"];
    const headers: Record<string, string> = {
      "User-Agent": "GitHub-Project-Hub-App",
      "Accept": "application/vnd.github.v3.raw"
    };
    if (githubToken && typeof githubToken === 'string') {
      headers["Authorization"] = githubToken.startsWith("Bearer ") || githubToken.startsWith("token ") 
        ? githubToken 
        : `Bearer ${githubToken}`;
    }

    try {
      // Try root index.html first
      let rawRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/index.html`, { headers });
      if (!rawRes.ok) {
        // Try public/index.html
        rawRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/public/index.html`, { headers });
      }
      if (!rawRes.ok) {
        // Try dist/index.html
        rawRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/dist/index.html`, { headers });
      }

      if (rawRes.ok) {
        let html = await rawRes.text();
        // Inject base tag so relative assets try to resolve or show gracefully
        if (!html.includes("<base ")) {
          html = html.replace("<head>", `<head><base href="https://raw.githubusercontent.com/${owner}/${repo}/HEAD/">`);
        }
        res.setHeader("Content-Type", "text/html; charset=utf-8");
        return res.send(html);
      }

      return res.status(404).json({ error: "No index.html found in root, public/, or dist/ directory." });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || "Failed to load repo files" });
    }
  });

  // AI Insights Endpoint
  app.post("/api/ai/analyze-repo", async (req, res) => {
    try {
      const { repoName, description, language, topics, readme } = req.body;

      const prompt = `You are an expert software architect and code reviewer. Analyze the following GitHub repository and provide structured insights:
Repository Name: ${repoName}
Primary Language: ${language || 'Not specified'}
Description: ${description || 'No description provided'}
Topics: ${topics ? topics.join(', ') : 'None'}
README Content (excerpt): ${readme ? readme.substring(0, 3000) : 'No README available'}

Please provide a JSON response with the following structure:
{
  "summary": "A concise professional summary of what this project does and its core value proposition.",
  "architecture": "Analysis of the likely architecture, tech stack, and structure.",
  "healthScore": 85,
  "strengths": ["strength 1", "strength 2"],
  "improvements": ["improvement 1", "improvement 2"],
  "securityNotes": "Any security best practices or potential risks observed."
}`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          systemInstruction: "You are an expert software engineering assistant. Always output valid JSON matching the requested schema."
        }
      });

      const text = response.text || "{}";
      const json = JSON.parse(text);
      res.json(json);
    } catch (error: any) {
      console.error("AI Analysis Error:", error);
      res.status(500).json({ error: error.message || "Failed to generate AI analysis" });
    }
  });

  // AI Chat Endpoint for Repo Assistance
  app.post("/api/ai/chat", async (req, res) => {
    try {
      const { message, repoContext } = req.body;

      const prompt = `You are assisting the user with their GitHub repository:
Repository: ${repoContext?.name || 'Unknown'}
Description: ${repoContext?.description || ''}
Language: ${repoContext?.language || ''}

User question: ${message}`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction: "You are a helpful coding assistant specialized in GitHub repositories, debugging, code explanation, and software design."
        }
      });

      res.json({ reply: response.text });
    } catch (error: any) {
      console.error("AI Chat Error:", error);
      res.status(500).json({ error: error.message || "Failed to generate AI response" });
    }
  });

  // Vite middleware for frontend in development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.resolve(distPath, "index.html"));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
