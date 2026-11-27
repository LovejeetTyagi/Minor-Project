import logging
import os
import re
from google import genai
from google.genai import types

logger = logging.getLogger(__name__)


def rule_based_guidance(values: dict, result: dict) -> list[str]:
    """Deterministic fallback that always works offline or without an API key."""
    tips = [
        "Share these clinical values with a qualified physician for medical interpretation."
    ]

    trestbps = values.get("trestbps", 0)
    chol = values.get("chol", 0)
    thalach = values.get("thalach", 999)
    oldpeak = values.get("oldpeak", 0)
    exang = values.get("exang", 0)

    if trestbps >= 140:
        tips.append("Resting blood pressure (trestbps) is high; ask how BP monitoring and sodium habits are evaluated.")
    elif trestbps >= 130:
        tips.append("Resting blood pressure (trestbps) is mildly elevated; ask what target range applies.")

    if chol >= 240:
        tips.append("Cholesterol (chol) is elevated; ask whether a full lipid profile (LDL, HDL, triglycerides) is relevant.")

    if exang == 1 or oldpeak >= 2.0:
        tips.append("Exercise-induced symptoms or ST depression (oldpeak) appear in the inputs; ask how stress test findings are read.")
    elif thalach < 120:
        tips.append("Peak heart rate (thalach) is relatively low; ask how age-expected heart rate is assessed.")

    return tips[:4]


def _clean_bullets(raw_text: str) -> list[str]:
    lines = []
    for line in (raw_text or "").splitlines():
        cleaned = re.sub(r"^\s*(?:[-*•]+|\d+[.)])\s*", "", line).strip()
        cleaned = re.sub(r"\*\*", "", cleaned).strip()
        if not cleaned or cleaned.endswith(":") or cleaned.lower().startswith("here are"):
            continue
        if len(cleaned) > 260:
            cut = cleaned[:260].rsplit(" ", 1)[0].rstrip(" ,;:-")
            cleaned = (cut or cleaned[:260]) + "..."
        if len(cleaned) >= 12:
            lines.append(cleaned)
        if len(lines) == 4:
            break
    return lines


def generate_guidance(values: dict, result: dict) -> dict:
    """Returns {'points': [...], 'source': 'ai' | 'fallback'} and never raises."""
    fallback_points = rule_based_guidance(values, result)
    api_key = (os.getenv("GEMINI_API_KEY") or "").strip()

    if not api_key:
        return {"points": fallback_points, "source": "fallback"}

    prompt = (
        "You are a study assistant for a college machine-learning demo on the UCI Heart dataset. "
        "Do NOT diagnose or prescribe treatment. "
        "Using ONLY the inputs and model output below, write 3 or 4 short, plain-language bullet points "
        "explaining which clinical features stand out and what questions a student or patient could ask a doctor.\n"
        f"Model output: {result.get('label')} ({result.get('percent')}%, risk={result.get('risk')})\n"
        f"Clinical inputs: {values}"
    )

    try:
        client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(
                api_version="v1beta",
                timeout=15000,
            ),
        )
        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.3,
                max_output_tokens=600,
                thinking_config=types.ThinkingConfig(thinking_budget=0),
            ),
        )
        points = _clean_bullets(getattr(response, "text", ""))
        if points:
            return {"points": points, "source": "ai"}
    except Exception as exc:
        logger.warning("Gemini guidance fallback triggered: %s", exc)

    return {"points": fallback_points, "source": "fallback"}