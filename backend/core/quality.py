from __future__ import annotations
from typing import Any
import pandas as pd
from core.type_detect import detect_types


def compute_quality(df: pd.DataFrame) -> dict[str, Any]:
    column_types = detect_types(df)
    null_pct: dict[str, float] = {}
    type_errors: dict[str, int] = {}

    for col in df.columns:
        total = len(df)
        null_count = df[col].isna().sum()
        null_pct[col] = round(null_count / total * 100, 2) if total else 0.0

        detected = column_types.get(col, "STR")
        if detected in ("INT", "FLOAT"):
            numeric = pd.to_numeric(df[col], errors="coerce")
            type_errors[col] = int((df[col].notna() & numeric.isna()).sum())
        else:
            type_errors[col] = 0

    dupe_count = int(df.duplicated().sum())

    return {
        "columnTypes": column_types,
        "nullPct": null_pct,
        "dupeCount": dupe_count,
        "typeErrors": type_errors,
        "totalIssues": sum(1 for v in null_pct.values() if v > 0)
                      + dupe_count
                      + sum(type_errors.values()),
    }
