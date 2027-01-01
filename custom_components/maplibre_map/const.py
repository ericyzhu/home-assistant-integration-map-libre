"""Constants for the MapLibre integration."""
from __future__ import annotations

import json
import re

DOMAIN = "maplibre_map"
NAME = "MapLibre Map"
VERSION = "1.2.1"

CONF_MAP_URL = "map_url"
CONF_GCJ02 = "gcj02"
CONF_INVERT_MAP = "invert_map"

# 卡片 JS 的静态服务路径（由集成注册，自动 inject 到前端）
FRONTEND_URL = "/maplibre_map_frontend"
FRONTEND_JS = "maplibre-map-card.js"

EVENT_CONFIG_CHANGED = "maplibre_map_config_changed"

_TILE_PLACEHOLDERS = re.compile(r"\{z\}", re.IGNORECASE)


def is_valid_map_url(value: object) -> bool:
    """Validate a map URL the same way the card's buildMapStyle() does.

    Accepts:
    - inline MapLibre style JSON object (a string starting with "{")
    - http(s) / relative style.json URL
    - http(s) / relative XYZ raster tile template containing {z} {x} {y}
    """
    u = str(value or "").strip()
    if not u:
        return False
    if u.startswith("{"):
        try:
            obj = json.loads(u)
        except (TypeError, ValueError):
            return False
        return isinstance(obj, dict)
    low = u.lower()
    if not low.startswith(("http://", "https://", "/", "./")):
        return False
    if _TILE_PLACEHOLDERS.search(u):
        return bool(re.search(r"\{x\}", u, re.IGNORECASE) and re.search(r"\{y\}", u, re.IGNORECASE))
    return True
