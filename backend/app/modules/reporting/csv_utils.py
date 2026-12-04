"""CSV parsing and formatting utilities."""
import csv
import io
from typing import List


def parse_csv_rows(raw_text: str) -> List[dict]:
    """Parse CSV text into normalized dictionary rows.
    
    Args:
        raw_text: Raw CSV content (may include BOM)
        
    Returns:
        List of dictionaries with normalized lowercase keys
    """
    cleaned = raw_text.lstrip("\ufeff").strip()
    if not cleaned:
        return []
    
    first_line = cleaned.splitlines()[0]
    delimiter = ";" if first_line.count(";") >= first_line.count(",") else ","
    
    reader = csv.DictReader(io.StringIO(cleaned), delimiter=delimiter)
    rows = []
    for r in reader:
        normalized = {(k or "").strip().lower(): (v or "").strip() for k, v in r.items() if k}
        if any(normalized.values()):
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
