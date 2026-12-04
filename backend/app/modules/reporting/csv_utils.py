"""CSV parsing and formatting utilities."""
import csv
import io
from typing import List


def parse_csv_rows(raw_text: str) -> List[dict]:
    """Parse CSV text into normalized dictionary rows, skipping `#` comment lines.

    Args:
        raw_text: Raw CSV content (may include BOM and `#` comment lines)

    Returns:
        List of dictionaries with normalized lowercase keys
    """
    cleaned = raw_text.lstrip("\ufeff")
    lines = cleaned.splitlines()
    start_idx = 0
    while start_idx < len(lines):
        stripped = lines[start_idx].strip()
        if not stripped or stripped.startswith("#") or (stripped.startswith('"#') and stripped.count('"') <= 2):
            start_idx += 1
        else:
            break
    if start_idx >= len(lines):
        return []

    effective_text = "\n".join(lines[start_idx:]).strip()
    if not effective_text:
        return []

    first_line = lines[start_idx]
    delimiter = ";" if first_line.count(";") >= first_line.count(",") else ","

    reader = csv.DictReader(io.StringIO(effective_text), delimiter=delimiter)
    rows = []
    for r in reader:
        normalized = {(k or "").strip().lower(): (v or "").strip() for k, v in r.items() if k}
        non_empty_vals = [v for v in normalized.values() if v]
        if not non_empty_vals:
            continue
        if len(non_empty_vals) == 1 and non_empty_vals[0].startswith("#"):
            continue
        rows.append(normalized)
    return rows


def split_list_field(val: str) -> List[str]:
    """Split comma or pipe-separated string into list.
    
    Args:
        val: String with comma or pipe separators
        
    Returns:
        List of stripped non-empty strings
    """
    if not val:
        return []
    return [x.strip() for x in val.replace("|", ",").split(",") if x.strip()]


def clean_name(name: str | None) -> str:
    """Remove [Fictif] markers and whitespace from names.
    
    Args:
        name: Name string potentially containing markers
        
    Returns:
        Cleaned name string
    """
    return (name or "").replace(" [Fictif]", "").strip()
