"""
LLM Provider and Factory Configuration for WorldGames AI.
Modular abstraction for NVIDIA NIM and OpenAI-compatible endpoints using LangChain.
"""

from typing import Optional
from langchain_openai import ChatOpenAI
from langchain_core.runnables import Runnable, RunnableLambda
from openai import APIStatusError, APIConnectionError
from app.config import get_settings
from app.utils.logging import logger


def get_chat_llm(
    model_name: Optional[str] = None,
    temperature: Optional[float] = None,
    max_tokens: Optional[int] = None,
    timeout: Optional[int] = None,
) -> Runnable:
    """
    Factory function to instantiate the configured Chat LLM.
    Defaults to NVIDIA NIM via OpenAI-compatible API specifications.
    """
    settings = get_settings()

    selected_model = model_name or settings.NVIDIA_MODEL_NAME
    selected_temp = temperature if temperature is not None else settings.LLM_TEMPERATURE
    selected_tokens = max_tokens or settings.LLM_MAX_TOKENS
    selected_timeout = timeout or settings.LLM_TIMEOUT

    logger.debug(
        f"Initializing ChatOpenAI instance: model={selected_model}, "
        f"base_url={settings.NVIDIA_BASE_URL}, temp={selected_temp}"
    )

    options = dict(
        api_key=settings.NVIDIA_API_KEY,
        base_url=settings.NVIDIA_BASE_URL,
        temperature=selected_temp,
        max_tokens=selected_tokens,
        timeout=selected_timeout,
        max_retries=2,
    )
    primary_extra = {"chat_template_kwargs": {"enable_thinking": False}} if selected_model == "nvidia/nemotron-3.5-lightning-30b-a3b" else {}
    primary = ChatOpenAI(model=selected_model, extra_body=primary_extra, **options)
    fallback = settings.NVIDIA_FALLBACK_MODEL
    if model_name or settings.NVIDIA_BASE_URL.rstrip("/") != "https://integrate.api.nvidia.com/v1":
        return primary

    backups = []
    if fallback and fallback != selected_model:
        extra = {}
        if fallback == "nvidia/nemotron-3.5-lightning-30b-a3b":
            extra = {"chat_template_kwargs": {"enable_thinking": False}}
        backups.append(ChatOpenAI(model=fallback, extra_body=extra, **options))

    if settings.GROQ_API_KEY.strip():
        groq = ChatOpenAI(
            model="openai/gpt-oss-120b",
            api_key=settings.GROQ_API_KEY.strip(),
            base_url="https://api.groq.com/openai/v1",
            temperature=selected_temp,
            # Allow room for reasoning even on short SEO and health requests.
            max_tokens=selected_tokens + 512,
            extra_body={"reasoning_effort": "low", "include_reasoning": False},
            timeout=selected_timeout,
            max_retries=0,
        )

        def validate_reply(reply):
            if not reply.content or reply.response_metadata.get("finish_reason") == "length":
                raise ValueError("Groq returned an empty or truncated response")
            return reply

        backups.append(groq | RunnableLambda(validate_reply))

    if not backups:
        return primary
    # NVIDIA reports a degraded function as HTTP 400, bypassing SDK retries.
    return primary.with_fallbacks(
        backups, exceptions_to_handle=(APIStatusError, APIConnectionError, ValueError)
    )


async def check_llm_connection() -> dict:
    """
    Tests connectivity to the NVIDIA NIM endpoint by sending a minimal test prompt.
    Returns status, latency in milliseconds, and the sample response.
    """
    import time

    settings = get_settings()

    if not settings.NVIDIA_API_KEY or settings.NVIDIA_API_KEY.startswith("nvapi-placeholder"):
        return {
            "status": "warning",
            "message": "NVIDIA_API_KEY is not configured or using default placeholder. Please set your key in .env file.",
            "latency_ms": 0,
        }

    try:
        llm = get_chat_llm(max_tokens=20, temperature=0.1)
        start_time = time.time()
        response = await llm.ainvoke("Respond with single word: 'Ready'")
        latency_ms = round((time.time() - start_time) * 1000, 2)
        actual_model = response.response_metadata.get("model_name") or settings.NVIDIA_MODEL_NAME
        return {
            "status": "ok" if actual_model == settings.NVIDIA_MODEL_NAME else "warning",
            "model": actual_model,
            "configured_model": settings.NVIDIA_MODEL_NAME,
            "response": response.content.strip(),
            "latency_ms": latency_ms,
        }
    except Exception as e:
        logger.error(f"NVIDIA NIM connection check failed: {e}")
        return {
            "status": "error",
            "model": settings.NVIDIA_MODEL_NAME,
            "message": str(e),
            "latency_ms": 0,
        }
