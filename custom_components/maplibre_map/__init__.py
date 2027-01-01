"""MapLibreintegration: map URL stored in a HA config entry."""
from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv

from .const import (
    CONF_GCJ02,
    CONF_INVERT_MAP,
    CONF_MAP_URL,
    DOMAIN,
    EVENT_CONFIG_CHANGED,
    FRONTEND_JS,
    FRONTEND_URL,
    VERSION,
)

_LOGGER = logging.getLogger(__name__)
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


@callback
def entry_config(hass: HomeAssistant) -> dict[str, Any] | None:
    """Return the merged map configuration from the single config entry, if any."""
    entry = next(iter(hass.config_entries.async_entries(DOMAIN)), None)
    if entry is None:
        return None
    data = {**entry.data, **entry.options}
    return {
        CONF_MAP_URL: str(data.get(CONF_MAP_URL, "")),
        CONF_GCJ02: bool(data.get(CONF_GCJ02, False)),
        CONF_INVERT_MAP: bool(data.get(CONF_INVERT_MAP, False)),
    }


@callback
def _notify(hass: HomeAssistant) -> None:
    """Let open dashboards know they should re-read the map configuration."""
    hass.bus.async_fire(EVENT_CONFIG_CHANGED, entry_config(hass) or {})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/get_config"})
@websocket_api.async_response
async def websocket_get_config(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return the map config entry contents to the Lovelace card."""
    connection.send_result(msg["id"], entry_config(hass))


async def async_setup(hass: HomeAssistant, config: dict[str, Any]) -> bool:
    """Register static frontend files, extra module and the WebSocket API."""
    frontend_dir = Path(__file__).parent / "frontend"
    try:
        await hass.http.async_register_static_paths(
            [StaticPathConfig(FRONTEND_URL, str(frontend_dir), False)]
        )
    except AttributeError:  # pragma: no cover - older HA core
        hass.http.register_static_path(FRONTEND_URL, str(frontend_dir), False)

    try:
        add_extra_js_url(hass, f"{FRONTEND_URL}/{FRONTEND_JS}?v={VERSION}")
    except KeyError:  # pragma: no cover - frontend not set up
        _LOGGER.warning("frontend 未就绪，无法自动加载地图卡片模块")

    websocket_api.async_register_command(hass, websocket_get_config)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up the config entry."""
    entry.async_on_unload(entry.add_update_listener(_async_entry_updated))
    _notify(hass)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload the config entry."""
    _notify(hass)
    return True


async def _async_entry_updated(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Notify frontend cards after options changed."""
    _notify(hass)
