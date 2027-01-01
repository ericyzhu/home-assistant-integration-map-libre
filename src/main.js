/**
 * MapLibre 地图卡片（China Map Card）for Home Assistant — 源码入口
 *
 * 这是构建前的源码入口：import 卡片主类与可视化编辑器并注册自定义元素。
 * 发布产物 maplibre-map-card.js 由 esbuild 把 src/ 打成单文件（`pnpm build`），
 * HA 的 Lovelace 资源只加载那一个文件。
 *
 * 底图渲染：MapLibre GL JS（随卡片一起打包）。卡片不内置任何地图源，
 * 地图 URL 由用户配置（MapLibre 样式地址或 XYZ 瓦片模板），首次添加时卡片上会弹出设置向导。
 *
 * 最小配置：
 *   type: custom:maplibre-map-card
 *   map_url: https://example.com/style.json
 *   entities:
 *     - person.me
 */

import { MaplibreMapCard } from "./card.js";
import { MaplibreMapCardEditor } from "./editor.js";

// 资源被重复加载（误配多条 Lovelace 资源）时，二次 define 同名标签会抛
// DOMException 并中断当前模块（编辑器注册 / 条目 / 版本日志都不会落地）。
// 先判空：已注册则跳过 define，保留先注册的类，不覆盖。
if (!customElements.get("maplibre-map-card")) {
  customElements.define("maplibre-map-card", MaplibreMapCard);
}
if (!customElements.get("maplibre-map-card-editor")) {
  customElements.define("maplibre-map-card-editor", MaplibreMapCardEditor);
}

// 让 HA 识别为 Lovelace 卡片（卡片选择器 / 编辑器占位）；按标签判重，避免重复加载时追加多条。
window.customCards = window.customCards || [];
if (!window.customCards.some((entry) => entry && entry.type === "maplibre-map-card")) {
  window.customCards.push({
    type: "maplibre-map-card",
    name: "MapLibre 地图卡片",
    description: "基于 MapLibre 的 HA 地图卡片，地图 URL 可配置",
    preview: true,
    documentationURL: "https://github.com/ericyzhu/home-assistant-integration-maplibre-map#readme",
  });
}

console.info("%c maplibre-map-card v1.2.1 ", "background:#e53935;color:#fff;padding:2px 4px;border-radius:3px 0 0 3px", "background:#424242;color:#fff;padding:2px 4px;border-radius:0 3px 3px 0");
