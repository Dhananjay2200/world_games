def classify_crawler(user_agent: str) -> tuple[str, str]:
    ua = user_agent.lower()
    if "oai-searchbot" in ua or "chatgpt-user" in ua or "gptbot" in ua:
        return "ChatGPT (AI Crawler)", "ai_crawler"
    if "perplexitybot" in ua or "perplexity-user" in ua:
        return "Perplexity (AI Crawler)", "ai_crawler"
    if "claudebot" in ua or "claude-web" in ua or "anthropic-ai" in ua:
        return "Claude (AI Crawler)", "ai_crawler"
    if "google-extended" in ua:
        return "Gemini / Google-Extended", "ai_crawler"
    if "meta-externalagent" in ua or "facebookbot" in ua:
        return "Meta AI (AI Crawler)", "ai_crawler"
    if "applebot-extended" in ua:
        return "Apple AI (AI Crawler)", "ai_crawler"
    if "amazonbot" in ua:
        return "Amazonbot (AI Crawler)", "ai_crawler"
    if "bytespider" in ua:
        return "Bytespider (AI Crawler)", "ai_crawler"
    if "ccbot" in ua:
        return "CCBot (AI Crawler)", "ai_crawler"
    if "cohere-ai" in ua:
        return "Cohere (AI Crawler)", "ai_crawler"
    if "youbot" in ua:
        return "You.com (AI Crawler)", "ai_crawler"
    if "grok" in ua or "xai" in ua:
        return "Grok / xAI (AI Crawler)", "ai_crawler"

    if "googlebot" in ua:
        return "Googlebot", "search_crawler"
    if "bingbot" in ua:
        return "Bingbot", "search_crawler"
    if "duckduckbot" in ua:
        return "DuckDuckBot", "search_crawler"
    if "applebot" in ua:
        return "Applebot", "search_crawler"
    if "yandexbot" in ua:
        return "YandexBot", "search_crawler"
    if any(b in ua for b in ("bot/", "crawler", "spider")):
        return "Web Crawler", "search_crawler"

    return "", ""
