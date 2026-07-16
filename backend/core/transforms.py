from __future__ import annotations
import time
import warnings
from typing import Any
import numpy as np
import pandas as pd


def _meta(df_before: pd.DataFrame, df_after: pd.DataFrame, t0: float) -> dict[str, Any]:
    return {
        "rowCountBefore": len(df_before),
        "rowCountAfter": len(df_after),
        "durationMs": round((time.perf_counter() - t0) * 1000, 3),
    }


def fill_nulls(
    df: pd.DataFrame, column: str, parameters: dict[str, Any]
) -> tuple[pd.DataFrame, dict[str, Any]]:
    t0 = time.perf_counter()
    method = parameters.get("method", "constant")
    df_out = df.copy()
    if method == "mean":
        fill_val = pd.to_numeric(df_out[column], errors="coerce").mean()
    elif method == "median":
        fill_val = pd.to_numeric(df_out[column], errors="coerce").median()
    elif method == "mode":
        mode_series = df_out[column].dropna().mode()
        fill_val = mode_series.iloc[0] if not mode_series.empty else None
    else:  # constant
        fill_val = parameters.get("value", "")
    df_out[column] = df_out[column].fillna(fill_val)
    return df_out, _meta(df, df_out, t0)


def drop_null_rows(
    df: pd.DataFrame, column: str, parameters: dict[str, Any]
) -> tuple[pd.DataFrame, dict[str, Any]]:
    t0 = time.perf_counter()
    subset = [column] if column else None
    df_out = df.dropna(subset=subset).reset_index(drop=True)
    return df_out, _meta(df, df_out, t0)


def deduplicate(
    df: pd.DataFrame, column: str, parameters: dict[str, Any]
) -> tuple[pd.DataFrame, dict[str, Any]]:
    t0 = time.perf_counter()
    subset = [column] if column else None
    df_out = df.drop_duplicates(subset=subset, keep="first").reset_index(drop=True)
    return df_out, _meta(df, df_out, t0)


def filter_rows(
    df: pd.DataFrame, column: str, parameters: dict[str, Any]
) -> tuple[pd.DataFrame, dict[str, Any]]:
    t0 = time.perf_counter()
    operator = parameters.get("operator", "equals")
    value = parameters.get("value", "")
    col_series = df[column]

    numeric_col = pd.to_numeric(col_series, errors="coerce")
    is_numeric = numeric_col.notna().all()

    if is_numeric:
        try:
            num_val = float(value)
        except (ValueError, TypeError):
            num_val = None
    else:
        num_val = None

    if operator == "equals":
        mask = col_series.astype(str) == str(value)
    elif operator == "notEquals":
        mask = col_series.astype(str) != str(value)
    elif operator == "contains":
        mask = col_series.astype(str).str.contains(str(value), na=False)
    elif operator == "greaterThan" and num_val is not None:
        mask = numeric_col > num_val
    elif operator == "lessThan" and num_val is not None:
        mask = numeric_col < num_val
    else:
        mask = pd.Series([True] * len(df), index=df.index)

    df_out = df[mask].reset_index(drop=True)
    return df_out, _meta(df, df_out, t0)


def rename_column(
    df: pd.DataFrame, column: str, parameters: dict[str, Any]
) -> tuple[pd.DataFrame, dict[str, Any]]:
    t0 = time.perf_counter()
    new_name = parameters.get("newName", column)
    df_out = df.rename(columns={column: new_name})
    return df_out, _meta(df, df_out, t0)


def trim_whitespace(
    df: pd.DataFrame, column: str, parameters: dict[str, Any]
) -> tuple[pd.DataFrame, dict[str, Any]]:
    t0 = time.perf_counter()
    df_out = df.copy()
    df_out[column] = df_out[column].astype(str).str.strip()
    return df_out, _meta(df, df_out, t0)


def normalise_case(
    df: pd.DataFrame, column: str, parameters: dict[str, Any]
) -> tuple[pd.DataFrame, dict[str, Any]]:
    t0 = time.perf_counter()
    mode = parameters.get("mode", "lower")
    df_out = df.copy()
    if mode == "upper":
        df_out[column] = df_out[column].astype(str).str.upper()
    elif mode == "title":
        df_out[column] = df_out[column].astype(str).str.title()
    else:  # lower
        df_out[column] = df_out[column].astype(str).str.lower()
    return df_out, _meta(df, df_out, t0)


def type_cast(
    df: pd.DataFrame, column: str, parameters: dict[str, Any]
) -> tuple[pd.DataFrame, dict[str, Any]]:
    t0 = time.perf_counter()
    target = parameters.get("target", "str")
    df_out = df.copy()
    failed_cells: list[int] = []

    def _cast(idx_val: tuple[Any, Any]) -> Any:
        idx, val = idx_val
        if pd.isna(val):
            return val
        try:
            if target == "int":
                return int(float(str(val)))
            elif target == "float":
                return float(str(val))
            elif target == "bool":
                return str(val).strip().lower() in {"true", "1", "yes"}
            else:  # str
                return str(val)
        except (ValueError, TypeError):
            failed_cells.append(idx)
            return np.nan

    new_vals = [_cast((i, v)) for i, v in enumerate(df_out[column])]
    df_out[column] = new_vals
    meta = _meta(df, df_out, t0)
    meta["failedCells"] = failed_cells
    return df_out, meta


# ── Dispatch table ─────────────────────────────────────────────────────────────

TRANSFORM_MAP: dict[str, Any] = {
    "fillNulls": fill_nulls,
    "dropNullRows": drop_null_rows,
    "deduplicate": deduplicate,
    "filterRows": filter_rows,
    "renameColumn": rename_column,
    "trimWhitespace": trim_whitespace,
    "normaliseCase": normalise_case,
    "typeCast": type_cast,
}


def apply_transform(
    df: pd.DataFrame, transform: str, column: str, parameters: dict[str, Any]
) -> tuple[pd.DataFrame, dict[str, Any]]:
    fn = TRANSFORM_MAP.get(transform)
    if fn is None:
        raise ValueError(f"Unknown transform: {transform!r}. Valid: {list(TRANSFORM_MAP)}")
    return fn(df, column, parameters)
