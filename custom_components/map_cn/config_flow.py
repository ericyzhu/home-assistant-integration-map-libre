"""Config flow for 中国地图（MapLibre）."""
from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback

from .const import (
    CONF_GCJ02,
    CONF_INVERT_MAP,
    CONF_MAP_URL,
    DOMAIN,
    NAME,
    is_valid_map_url,
)


def _schema(defaults: dict[str, Any]) -> vol.Schema:
    return vol.Schema(
        {
            vol.Required(
                CONF_MAP_URL, default=str(defaults.get(CONF_MAP_URL, ""))
            ): str,
            vol.Optional(
                CONF_GCJ02, default=bool(defaults.get(CONF_GCJ02, False))
            ): bool,
            vol.Optional(
                CONF_INVERT_MAP, default=bool(defaults.get(CONF_INVERT_MAP, False))
            ): bool,
        }
    )


def _validate(user_input: dict[str, Any]) -> tuple[dict[str, Any] | None, dict[str, str]]:
    url = str(user_input.get(CONF_MAP_URL, "")).strip()
    if not is_valid_map_url(url):
        return None, {CONF_MAP_URL: "invalid_url"}
    return (
        {
            CONF_MAP_URL: url,
            CONF_GCJ02: bool(user_input.get(CONF_GCJ02, False)),
            CONF_INVERT_MAP: bool(user_input.get(CONF_INVERT_MAP, False)),
        },
        {},
    )


class HaCnMapConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle the initial config flow (设置地图 URL)."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        errors: dict[str, str] = {}
        if user_input is not None:
            data, errors = _validate(user_input)
            if data is not None:
                return self.async_create_entry(title=NAME, data=data)
        return self.async_show_form(
            step_id="user",
            data_schema=_schema(user_input or {}),
            errors=errors,
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return HaCnMapOptionsFlow()


class HaCnMapOptionsFlow(OptionsFlow):
    """Allow editing the map URL / coordinate options later."""

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        entry = self.config_entry
        current = {**entry.data, **entry.options}
        errors: dict[str, str] = {}
        if user_input is not None:
            data, errors = _validate(user_input)
            if data is not None:
                return self.async_create_entry(title="", data=data)
        return self.async_show_form(
            step_id="init",
            data_schema=_schema({**current, **(user_input or {})}),
            errors=errors,
        )
