import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export async function POST(req: NextRequest) {
    try {
        const { url } = await req.json();

        if (!url || typeof url !== "string") {
            return NextResponse.json({ error: "url is required" }, { status: 400 });
        }

        // Validate URL
        let parsedUrl: URL;
        try {
            parsedUrl = new URL(url);
        } catch {
            return NextResponse.json({ error: "Invalid URL" }, { status: 400 });
        }

        if (!["http:", "https:"].includes(parsedUrl.protocol)) {
            return NextResponse.json({ error: "Only HTTP/HTTPS URLs are supported" }, { status: 400 });
        }

        const response = await fetch(url, {
            headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Accept-Language": "en-US,en;q=0.5",
            },
            signal: AbortSignal.timeout(10000),
        });

        if (!response.ok) {
            return NextResponse.json({ error: `Failed to fetch URL: ${response.status} ${response.statusText}` }, { status: 502 });
        }

        const html = await response.text();

        // --- Step 1: Try JSON-LD structured data first (works on Naukri, LinkedIn, etc.) ---
        let jsonLdText = "";
        const jsonLdMatches = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
        for (const match of jsonLdMatches) {
            try {
                const parsed = JSON.parse(match[1]);
                const entries = Array.isArray(parsed) ? parsed : [parsed];
                for (const entry of entries) {
                    if (entry["@type"] === "JobPosting") {
                        const parts: string[] = [];
                        if (entry.title) parts.push(`Job Title: ${entry.title}`);
                        if (entry.hiringOrganization?.name) parts.push(`Company: ${entry.hiringOrganization.name}`);
                        if (entry.jobLocation?.address?.addressLocality) parts.push(`Location: ${entry.jobLocation.address.addressLocality}`);
                        if (entry.description) parts.push(`Description: ${entry.description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}`);
                        if (entry.skills) parts.push(`Skills: ${Array.isArray(entry.skills) ? entry.skills.join(", ") : entry.skills}`);
                        if (entry.qualifications) parts.push(`Qualifications: ${entry.qualifications}`);
                        if (entry.responsibilities) parts.push(`Responsibilities: ${entry.responsibilities}`);
                        if (entry.experienceRequirements) parts.push(`Experience: ${typeof entry.experienceRequirements === "string" ? entry.experienceRequirements : JSON.stringify(entry.experienceRequirements)}`);
                        if (parts.length > 0) {
                            jsonLdText = parts.join("\n\n");
                        }
                    }
                }
            } catch {
                // invalid JSON-LD block, skip
            }
        }

        if (jsonLdText.length >= 200) {
            if (jsonLdText.length > 50000) jsonLdText = jsonLdText.substring(0, 50000);
            return NextResponse.json({ text: jsonLdText });
        }

        // --- Step 2: Fall back to visible HTML text extraction ---
        let text = html
            .replace(/<script[\s\S]*?<\/script>/gi, " ")
            .replace(/<style[\s\S]*?<\/style>/gi, " ")
            .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
            .replace(/<header[\s\S]*?<\/header>/gi, " ")
            .replace(/<footer[\s\S]*?<\/footer>/gi, " ");

        // Strip all remaining HTML tags
        text = text.replace(/<[^>]+>/g, " ");

        // Decode common HTML entities
        text = text
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&nbsp;/g, " ")
            .replace(/&#x27;/g, "'")
            .replace(/&#x2F;/g, "/");

        // Collapse whitespace
        text = text.replace(/\s+/g, " ").trim();

        // Limit to 50k chars to stay within Gemini token limits
        if (text.length > 50000) {
            text = text.substring(0, 50000);
        }

        if (text.length < 100) {
            return NextResponse.json({ error: "Could not extract meaningful content from this URL. The page may require JavaScript rendering. Please paste the job description text manually." }, { status: 422 });
        }

        return NextResponse.json({ text });
    } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to fetch URL";
        if (msg.includes("timeout") || msg.includes("abort")) {
            return NextResponse.json({ error: "Request timed out. The site took too long to respond. Please paste the job description text manually." }, { status: 504 });
        }
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}
