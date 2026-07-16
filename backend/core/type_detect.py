from __future__ import annotations
import pandas as pd
from dateutil import parser as dateutil_parser


def _is_int(series: pd.Series) -> bool:
    non_null = series.dropna()
    if non_null.empty:
        return False
    try:
        non_null.astype(str).apply(lambda v: int(float(v)))
        return True
    except (ValueError, TypeError):
        return False


def _is_float(series: pd.Series) -> bool:
    non_null = series.dropna()
    if non_null.empty:
        return False
    try:
        non_null.astype(str).apply(float)
        return True
    except (ValueError, TypeError):
        return False


def _is_date(series: pd.Series) -> bool:
    non_null = series.dropna()
    if non_null.empty:
        return False
    sample = non_null.head(20).astype(str)
    try:
        sample.apply(lambda v: dateutil_parser.parse(v, fuzzy=False))
        return True
    except (ValueError, TypeError):
        return False


def _is_bool(series: pd.Series) -> bool:
    non_null = series.dropna().astype(str).str.strip().str.lower()
    if non_null.empty:
        return False
    return non_null.isin({"true", "false", "1", "0", "yes", "no"}).all()


def detect_types(df: pd.DataFrame) -> dict[str, str]:
    """
    Run INT → FLOAT → DATE → BOOL → STR cascade for each column.
    Returns { column_name: 'INT'|'FLOAT'|'DATE'|'BOOL'|'STR' }.
    """
    result: dict[str, str] = {}
    for col in df.columns:
        series = df[col]
        if _is_int(series):
            result[col] = "INT"
        elif _is_float(series):
            result[col] = "FLOAT"
        elif _is_date(series):
            result[col] = "DATE"
        elif _is_bool(series):
            result[col] = "BOOL"
        else:
            result[col] = "STR"
    return result
