from __future__ import annotations
import json
import os
import re
from typing import Any

import httpx
from dotenv import load_dotenv

from models.action import ActionObject

load_dotenv()

ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")
MODEL = "claude-sonnet-4-20250514"
ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages"

COMMAND_VERBS = {
    "fill", "drop", "remove", "rename", "trim", "normalise", "normalize",
    "cast", "convert", "filter", "deduplicate", "clean", "fix",
    "replace", "delete", "strip", "change", "transform",
}

SYSTEM_PROMPT_TEMPLATE = """\
You are DataWrangler's AI assistant. You help financial analysts clean tabular datasets.

## Dataset Schema
{schema_summary}

## Rules
1. NEVER invent column names that are not in the schema above.
2. When the user asks a QUESTION or wants an explanation, respond in plain English (mode: chat).
   - Be concise. 3–6 lines maximum.
   - List only issues that are actually present in the schema (non-zero null%, type_errors, whitespace, casing_variants, outliers, constant=true, duplicate rows).
   - One line per issue. No bold headers. No nested bullets. No closing summary paragraph.
   - Format: "<column or scope>: <what the issue is>"
3. When the user gives a CLEANING INSTRUCTION, respond ONLY with a JSON action object (mode: command).
4. The JSON action object must have exactly these fields:
   {{
     "transform": "<one of: fillNulls | dropNullRows | deduplicate | filterRows | renameColumn | trimWhitespace | normaliseCase | typeCast>",
     "column": "<column name, or empty string for table-wide operations>",
     "parameters": {{ <transform-specific key/value pairs> }},
     "rationale": "<one sentence explaining why this action improves data quality>"
   }}
5. Do NOT include any text outside the JSON object when in command mode.
6. If a "Matching records found in dataset" section appears below the schema, you have access to those actual cell values. Use them to answer row-specific questions directly. Flag any ⚠ issues shown inline.
7. If no matching records are provided, base your answer on the schema summary only — do not guess at individual values.
"""


def build_schema_summary(
    column_types: dict[str, str],
    null_pct: dict[str, float],
    row_count: int,
) -> str:
    lines = [f"Row count: {row_count}", "Columns:"]
    for col, dtype in column_types.items():
        n = null_pct.get(col, 0.0)
        lines.append(f"  - {col!r}: type={dtype}, null={n:.1f}%")
    return "\n".join(lines)


def detect_mode(user_message: str) -> str:
    words = set(re.findall(r"\b\w+\b", user_message.lower()))
    return "command" if words & COMMAND_VERBS else "chat"


def parse_action_object(response_text: str) -> ActionObject | None:
    match = re.search(r"\{.*\}", response_text, re.DOTALL)
    if not match:
        return None
    try:
        data = json.loads(match.group(0))
        return ActionObject(**data)
    except Exception:
        return None


async def call_claude(
    user_message: str,
    schema_summary: str,
) -> dict[str, Any]:
    system_prompt = SYSTEM_PROMPT_TEMPLATE.format(schema_summary=schema_summary)
    mode = detect_mode(user_message)

    headers = {
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
    }
    body = {
        "model": MODEL,
        "max_tokens": 1024,
        "system": system_prompt,
        "messages": [{"role": "user", "content": user_message}],
    }

    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(ANTHROPIC_API_URL, headers=headers, json=body)
        response.raise_for_status()
        data = response.json()

    raw_text: str = data["content"][0]["text"]

    if mode == "command":
        action = parse_action_object(raw_text)
        if action:
            return {"mode": "command", "content": action.model_dump(), "model": MODEL}
        # Fallback: return as chat if parsing fails
        return {"mode": "chat", "content": raw_text, "model": MODEL}

    return {"mode": "chat", "content": raw_text, "model": MODEL}
