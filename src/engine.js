/* ---- MapLibreEngine：MapLibre GL JS 底图引擎（投影/平移/缩放/标记/聚合/轨迹） ----
   底图由用户配置的地图 URL（MapLibre 样式 JSON 地址 / XYZ 瓦片模板）提供，
   卡片本身不再内置任何地图源。标记 / 轨迹 / 圈层 / 聚合仍是轻量 DOM 覆盖层，
   位置由 MapLibre 的 project() 换算到屏幕像素。 */

import maplibregl from "maplibre-gl";
import maplibreCss from "maplibre-gl/dist/maplibre-gl.css";
import { CLUSTER_RADIUS_PX, CLUSTER_MAX_AVATAR, buildMapStyle } from "./shared.js";

const MAPLIBRE_CSS = maplibreCss;

class MapLibreEngine extends EventTarget {
  static MIN_ZOOM = 1;
  static MAX_ZOOM = 19;
  static clampZoom(z) {
    return Math.max(MapLibreEngine.MIN_ZOOM, Math.min(MapLibreEngine.MAX_ZOOM, z));
  }
  // MapLibre 的 zoom 0 世界宽 512px；本引擎沿用 256px 瓦片的 XYZ 缩放级（z = mapZoom + 1）
  static _toMapZoom(z) { return z - 1; }
  static _fromMapZoom(z) { return z + 1; }

  /* ---- Web Mercator（与 MapLibre 同一套投影，用于未加载样式时的兜底计算） ---- */
  static project(lat, lng) {
    const clamp = Math.max(-85.05112878, Math.min(85.05112878, lat));
    const rad = (clamp * Math.PI) / 180;
    const s = Math.sin(rad);
    return { x: (lng + 180) / 360, y: 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI) };
  }
  static tileXY(lat, lng, z) {
    const p = MapLibreEngine.project(lat, lng);
    const n = 2 ** z;
    return { x: p.x * n, y: p.y * n };
  }

  constructor(container) {
    super();
    this.container = container;
    // MapLibre 画布容器（底层）
    this.gl = document.createElement("div");
    this.gl.className = "cmc-gl";
    // 标签层 / 标记层 / 聚合层 / 轨迹层（DOM 覆盖，位于画布之上）
    this.labelLayer = document.createElement("div");
    this.labelLayer.className = "cmc-labels";
    this.markerLayer = document.createElement("div");
    this.markerLayer.className = "cmc-markers";
    this.pathLayer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    this.pathLayer.classList.add("cmc-paths");
    this.pathLayer.style.cssText =
      "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3;overflow:hidden";
    this.pathLayer.setAttribute("preserveAspectRatio", "none");
    this._pathGroups = new Map(); // entityId -> <path>
    this._hitGroup = null;        // 轨迹点悬停命中层
    this.onTrackHover = null;     // (info | null) => void，由卡片接管 tooltip
    this._paths = [];             // [{entityId, color, points}]
    this._markers = [];
    this._markerEls = [];
    this._accCircles = [];
    // 聚合层：位于标记之上，承载多成员气泡
    this.clusterLayer = document.createElement("div");
    this.clusterLayer.className = "cmc-clusters";
    this.gl.style.cssText = "position:absolute;inset:0;z-index:0;";
    this.labelLayer.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:4";
    this.markerLayer.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:5";
    this.clusterLayer.style.cssText = "position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:6";
    // 比例尺由卡片渲染在 shadow DOM，引擎通过 setScaleEl 拿到引用
    this.scaleEl = null;
    container.appendChild(this.gl);
    container.appendChild(this.pathLayer);
    container.appendChild(this.labelLayer);
    container.appendChild(this.markerLayer);
    container.appendChild(this.clusterLayer);

    this.zoom = 12;
    this.center = { lat: 39.9042, lng: 116.4074 }; // 默认北京
    this._map = null;
    this._mapUrl = "";
    this._styleLoaded = false;
    this._styleFailed = false;
    this._styleTimer = null;
    this._readonly = false; // 预览态：静态底图，不接管拖拽/缩放/选中
    this._userMoved = false;
    this._selectedEntity = null;
    this._picking = false;
    this._lastTap = {};
    this._suppressClickUntil = 0;
    this._homeLocked = false;
    this._suspendedPointers = new Set();
    this._releaseGesturePointer = () => {};
    this._attachBaseHandlers();
  }

  /* ---- MapLibre 实例 ---- */
  initMap(mapUrl) {
    const style = buildMapStyle(mapUrl);
    if (!style) return false;
    this._destroyMap();
    this._mapUrl = String(mapUrl || "").trim();
    this._styleLoaded = false;
    this._styleFailed = false;
    let map;
    try {
      map = new maplibregl.Map({
        container: this.gl,
        style,
        center: [this.center.lng, this.center.lat],
        zoom: MapLibreEngine._toMapZoom(this.zoom),
        minZoom: 0,
        maxZoom: 22,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        keyboard: false, // 键盘快捷键由本引擎自己处理
        renderWorldCopies: true,
        fadeDuration: 0,
      });
    } catch (e) {
      this._styleFailed = true;
      this.dispatchEvent(new CustomEvent("style-error", {
        detail: { message: String(e?.message || e), url: this._mapUrl },
      }));
      return false;
    }
    this._map = map;
    try { map.touchZoomRotate.disableRotation(); } catch { /* 老版本无此方法 */ }
    map.on("move", () => this._syncFromMap());
    map.on("click", (e) => this._onMapClick(e));
    map.on("style.load", () => {
      if (this._map !== map) return;
      this._styleLoaded = true;
      if (this._styleTimer) { clearTimeout(this._styleTimer); this._styleTimer = null; }
      try { map.resize(); } catch { /* 容器可能已移除 */ }
      this._syncFromMap();
      this.dispatchEvent(new CustomEvent("style-loaded"));
    });
    map.on("error", (e) => {
      if (this._map !== map || this._styleLoaded) return;
      this._styleFailed = true;
      const err = e?.error;
      const msg = String(err?.message || err?.statusText || "地图样式加载失败");
      if (this._styleTimer) { clearTimeout(this._styleTimer); this._styleTimer = null; }
      this.dispatchEvent(new CustomEvent("style-error", {
        detail: { message: msg, url: this._mapUrl },
      }));
    });
    this._styleTimer = setTimeout(() => {
      if (this._map !== map || this._styleLoaded) return;
      this._styleFailed = true;
      this.dispatchEvent(new CustomEvent("style-error", {
        detail: { message: "地图样式加载超时（15 秒）", url: this._mapUrl },
      }));
    }, 15000);
    if (this._readonly) this.setReadOnly(true);
    return true;
  }

  _destroyMap() {
    if (this._styleTimer) { clearTimeout(this._styleTimer); this._styleTimer = null; }
    const m = this._map;
    this._map = null;
    this._styleLoaded = false;
    if (m) { try { m.remove(); } catch { /* 已随 DOM 移除 */ } }
  }

  destroy() {
    this._destroyMap();
    if (this._ro) { try { this._ro.disconnect(); } catch { /* noop */ } this._ro = null; }
    if (this._longPressTimer) { clearTimeout(this._longPressTimer); this._longPressTimer = null; }
  }

  _syncFromMap() {
    if (!this._map) return;
    const c = this._map.getCenter();
    if (c && Number.isFinite(c.lat) && Number.isFinite(c.lng)) {
      this.center = { lat: c.lat, lng: c.lng };
    }
    const z = this._map.getZoom();
    if (Number.isFinite(z)) this.zoom = MapLibreEngine._fromMapZoom(z);
    this.render();
  }

  _onMapClick(e) {
    if (this._readonly) return;
    const now = Date.now();
    if (now < (this._suppressClickUntil || 0)) return;
    const lat = e?.lngLat?.lat, lng = e?.lngLat?.lng;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    if (this._picking) {
      this.onPlacePick?.({ lat, lng });
      return;
    }
    if (this._selectedEntity) {
      this.setSelected(null);
      this.dispatchEvent(new CustomEvent("selection-cleared"));
    }
  }

  /* ---- 统一屏幕投影 ---- */
  _projectScreen(lat, lng, w, h) {
    if (this._map) {
      try {
        const p = this._map.project([lng, lat]);
        if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
          return { x: p.x, y: p.y, inside: true };
        }
      } catch { /* 样式/尺寸尚未就绪时退回兜底计算 */ }
    }
    const c = MapLibreEngine.project(this.center.lat, this.center.lng);
    const n = 2 ** this.zoom;
    const p = MapLibreEngine.project(lat, lng);
    return {
      x: (p.x - c.x) * n * 256 + w / 2,
      y: (p.y - c.y) * n * 256 + h / 2,
      inside: true,
    };
  }

  /* 屏幕坐标（clientX/clientY）→ 底图坐标系经纬度（拖动家图标 / 取点用） */
  latLngAt(clientX, clientY) {
    const r = this.container.getBoundingClientRect();
    const x = clientX - r.left, y = clientY - r.top;
    if (this._map) {
      try {
        const ll = this._map.unproject([x, y]);
        if (ll && Number.isFinite(ll.lat) && Number.isFinite(ll.lng)) return { lat: ll.lat, lng: ll.lng };
      } catch { /* 退回兜底计算 */ }
    }
    const w = this.container.clientWidth || 400;
    const h = this.container.clientHeight || 300;
    const c = MapLibreEngine.project(this.center.lat, this.center.lng);
    const n = 2 ** this.zoom;
    const wx = c.x + (x - w / 2) / (n * 256);
    const wy = c.y + (y - h / 2) / (n * 256);
    const lng = wx * 360 - 180;
    const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * wy))) * 180) / Math.PI;
    return { lat, lng };
  }

  setView(lat, lng, zoom) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    if (zoom != null && !Number.isFinite(zoom)) zoom = null;
    this.center = { lat, lng };
    if (zoom != null) this.zoom = MapLibreEngine.clampZoom(zoom);
    if (this._map) {
      try {
        this._map.jumpTo({ center: [lng, lat], zoom: MapLibreEngine._toMapZoom(this.zoom) });
      } catch { /* noop */ }
    }
    this.render();
  }

  /* 预览只读：选择器/编辑器弹窗里的静态缩略图，不响应任何地图手势 */
  setReadOnly(on) {
    this._readonly = !!on;
    if (this.container) this.container.style.touchAction = on ? "auto" : "none";
    if (this._map) {
      const fn = on ? "disable" : "enable";
      for (const h of [this._map.dragPan, this._map.scrollZoom, this._map.doubleClickZoom,
        this._map.boxZoom, this._map.touchZoomRotate]) {
        try { h?.[fn]?.(); } catch { /* noop */ }
      }
      if (!on) { try { this._map.touchZoomRotate.disableRotation(); } catch { /* noop */ } }
    }
  }

  /* 平滑飞行：官方点击标记 / 点击列表项时地图以动画平移+缩放到目标。
     视野里已经能看到目标时不缩放，只平移（官方 #54774 的"聚焦飞行语义"）；
     opts.forceZoom=true（用户主动点选实体）时一律缩放到目标级别 */
  flyTo(lat, lng, zoom, duration = 550, opts = {}) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    if (zoom != null && !Number.isFinite(zoom)) zoom = null;
    const toZ = MapLibreEngine.clampZoom(zoom ?? this.zoom);
    if (!this._map) { this.setView(lat, lng, zoom); return; }
    const w = this.container.clientWidth || 400;
    const h = this.container.clientHeight || 300;
    let px = w / 2, py = h / 2;
    try {
      const p = this._map.project([lng, lat]);
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) { px = p.x; py = p.y; }
    } catch { /* noop */ }
    const inView = px > 40 && px < w - 40 && py > 60 && py < h - 40;
    const targetZ = opts.forceZoom ? toZ : (inView ? this.zoom : toZ);
    if (Math.abs(targetZ - this.zoom) < 0.001 && Math.hypot(px - w / 2, py - h / 2) < 2) return;
    try { this._map.stop(); } catch { /* noop */ }
    try {
      this._map.easeTo({
        center: [lng, lat],
        zoom: MapLibreEngine._toMapZoom(targetZ),
        duration: Math.max(0, duration),
        essential: true,
      });
    } catch {
      this.setView(lat, lng, targetZ);
    }
  }

  render() {
    // 尺寸还没量出来时用兜底值会让比例尺/位置算错，等一帧再来
    if (!this.container.clientWidth || !this.container.clientHeight) this._scheduleRenderRetry();
    const w = this.container.clientWidth || 400;
    const h = this.container.clientHeight || 300;
    this._layoutMarkers(w, h);
    this._layoutPaths(w, h);
    this._layoutCircles();
    this._updateScale(w);
  }

  /* 容器还没有尺寸时（0×0，常见于刚挂载/切视图），等下一帧再画 */
  _scheduleRenderRetry() {
    if (this._retryTimer) return;
    this._retryTimer = setTimeout(() => {
      this._retryTimer = null;
      if (!this.container.isConnected) return;
      if (this.container.clientWidth > 0 && this.container.clientHeight > 0) {
        try { this._map?.resize(); } catch { /* noop */ }
        this.render();
      }
    }, 120);
  }

  /* 比例尺：取一个整齐的距离，换算成屏幕像素宽度 */
  _updateScale(w) {
    if (!this.scaleEl) return;
    if (!Number.isFinite(this.zoom) || !Number.isFinite(this.center.lat)) return;
    const lat = this.center.lat;
    const mPerPx =
      (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** this.zoom;
    if (!Number.isFinite(mPerPx) || mPerPx <= 0) return;
    const targetPx = Math.min(120, w * 0.28);
    const rawM = mPerPx * targetPx;
    const pow = 10 ** Math.floor(Math.log10(rawM));
    const norm = rawM / pow;
    // 标准比例尺档位 1 / 2 / 2.5 / 5 × 10^n
    const nice = norm >= 5 ? 5 : norm >= 2.5 ? 2.5 : norm >= 2 ? 2 : 1;
    const meters = nice * pow;
    const px = meters / mPerPx;
    this.scaleEl.style.width = `${Math.round(px)}px`;
    const km = meters >= 1000;
    const val = km ? meters / 1000 : meters;
    const label = Number.isInteger(val) ? String(val) : val.toFixed(1).replace(/0$/, "").replace(/\.$/, "");
    this.scaleEl.textContent = `${label} ${km ? "km" : "m"}`;
  }

  /* ---- 标记 ---- */
  setMarkers(markers, opts) {
    // markers: [{lat,lng,html,label,icon,sub,entityId,picture,color,home,clusterable,offline,selected}]
    this._markers = markers;
    // 首次调用时 _markerEls 还没建过，不能直接 forEach
    (this._markerEls || []).forEach((el) => el.classList.remove("is-selected"));
    this._selectedEntity = null;
    this._clusterOn = !!opts?.cluster;
    this.markerLayer.innerHTML = "";
    this.labelLayer.innerHTML = "";
    this._markerEls = markers.map((m) => {
      const el = document.createElement("div");
      el.className = "cmc-marker";
      el.style.cssText =
        "position:absolute;transform:translate(-50%,-100%);pointer-events:auto;cursor:pointer;text-align:center";
      // 用 DOM 构建，避免 entity_picture 里的引号把 innerHTML 拼断
      if (m.home) {
        const hm = document.createElement("div");
        hm.className = "cmc-home";
        const hic = document.createElement("ha-icon");
        hic.setAttribute("icon", m.icon || "mdi:home");
        hm.appendChild(hic);
        el.appendChild(hm);
        // 区域也要名字（官方 zone 标记带区域名），否则一排图标分不清是家还是公司
        if (m.label) {
          const lb = document.createElement("div");
          lb.className = "cmc-label";
          lb.textContent = m.label;
          el.appendChild(lb);
        }
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          // 拖动结束后浏览器仍会补一次 click，用标记位吞掉，别误开详情
          if (el.dataset.dragged === "1" || Date.now() < (this._suppressClickUntil || 0)) {
            el.dataset.dragged = "";
            return;
          }
          this.dispatchEvent(new CustomEvent("marker-click", { detail: { entityId: m.entityId } }));
        });
        this._attachMarkerDrag(el, m);
        this.markerLayer.appendChild(el);
        return el;
      }
      if (m.picture) {
        const img = document.createElement("img");
        img.src = m.picture;
        img.referrerPolicy = "no-referrer";
        img.alt = "";
        // Firefox 默认会把图片当原生可拖拽对象：按下拖动会变成拖图片而不是拖地图
        img.draggable = false;
        img.style.userSelect = "none";
        el.appendChild(img);
      } else {
        const fb = document.createElement("div");
        fb.className = "cmc-fallback";
        if (m.color) fb.style.background = m.color;
        const ic = document.createElement("ha-icon");
        ic.setAttribute("icon", m.icon || "mdi:map-marker");
        fb.appendChild(ic);
        el.appendChild(fb);
      }
      if (m.label) {
        const lb = document.createElement("div");
        lb.className = "cmc-label";
        lb.textContent = m.label;
        // 灰显语义：实体失联（unavailable / unknown）时整枚标记降透明度
        if (m.offline) {
          el.classList.add("is-offline");
          lb.style.opacity = ".55";
          el.title = `${m.label}（离线）`;
        }
        el.appendChild(lb);
        // 状态行：官方 hui-map-marker 在名称下方给一行短状态（在家 / 5 分钟前 / 45 km/h）
        if (m.sub) {
          const sb = document.createElement("div");
          sb.className = "cmc-label cmc-label-sub";
          sb.textContent = m.sub;
          el.appendChild(sb);
        }
      }
      if (m.entityId) {
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          this.dispatchEvent(new CustomEvent("marker-click", { detail: { entityId: m.entityId } }));
        });
      }
      this.markerLayer.appendChild(el);
      return el;
    });
    // 选中态在 setMarkers 重建 DOM 后要补回来（_update 每次都重建）
    if (this._selectedEntity) {
      const idx = this._markers.findIndex((m) => m.entityId === this._selectedEntity);
      if (idx >= 0) this._markerEls[idx]?.classList.add("is-selected");
      else this._selectedEntity = null;
    }
    this._layoutMarkers();
  }

  /* 选中 / 取消选中实体：官方聚焦语义，标记加光环 */
  setSelected(entityId) {
    this._selectedEntity = entityId || null;
    // 可能在 setMarkers 之前被调用（如重建后恢复选中态），两个数组都要兜底
    (this._markerEls || []).forEach((el, i) => {
      el.classList.toggle("is-selected", !!entityId && this._markers?.[i]?.entityId === entityId);
    });
  }

  /* ---- 轨迹 ---- */
  setPaths(paths) {
    // paths: [{ entityId, color, points:[{lat,lng}] }]（坐标为最终投影所用坐标系）
    this._paths = paths || [];
    const keep = new Set();
    this._paths.forEach((p) => {
      let el = this._pathGroups.get(p.entityId);
      if (!el) {
        el = document.createElementNS("http://www.w3.org/2000/svg", "path");
        el.setAttribute("fill", "none");
        el.setAttribute("stroke-linecap", "round");
        el.setAttribute("stroke-linejoin", "round");
        el.setAttribute("vector-effect", "non-scaling-stroke");
        this.pathLayer.appendChild(el);
        this._pathGroups.set(p.entityId, el);
      }
      el.setAttribute("stroke", p.color);
      el.setAttribute("stroke-width", String(p.width || 3));
      el.setAttribute("opacity", String(p.opacity ?? 0.85));
      if (p.dashed) el.setAttribute("stroke-dasharray", "6 5");
      else el.removeAttribute("stroke-dasharray");
      keep.add(p.entityId);
    });
    this._pathGroups.forEach((el, id) => {
      if (!keep.has(id)) { el.remove(); this._pathGroups.delete(id); }
    });
    const w = this.container.clientWidth || 400;
    const h = this.container.clientHeight || 300;
    this._layoutPaths(w, h);
  }

  /* ---- 精度圈：官方按 gps_accuracy 画的半透明圆（WGS84 半径，米） ---- */
  setAccuracyCircles(circles) {
    // circles: [{entityId, lat, lng, radius(m), color}]
    this._accCircles = circles || [];
    this._layoutCircles();
  }

  _layoutCircles() {
    this._circleGroup?.remove();
    const list = this._accCircles;
    if (!list || !list.length) return;
    const w = this.container.clientWidth || 400;
    const h = this.container.clientHeight || 300;
    const group = this._circleGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
    this.pathLayer.appendChild(group);
    for (const ci of list) {
      if (!Number.isFinite(ci.lat) || !Number.isFinite(ci.lng) || !Number.isFinite(ci.radius)) continue;
      const s = this._projectScreen(ci.lat, ci.lng, w, h);
      const x = s.x, y = s.y;
      const n = 2 ** this.zoom;
      // 米 → 像素：当前纬度下 1 像素的米数
      const mPerPx = (156543.03392 * Math.cos((ci.lat * Math.PI) / 180)) / n;
      const r = ci.radius / mPerPx;
      const drawCircle = Number.isFinite(r) && r >= 2 && r <= Math.max(w, h) * 3;
      if (drawCircle) {
        const el = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        el.setAttribute("cx", x.toFixed(1));
        el.setAttribute("cy", y.toFixed(1));
        el.setAttribute("r", r.toFixed(1));
        el.setAttribute("fill", ci.color || "#03a9f4");
        el.setAttribute("fill-opacity", String(ci.fillOpacity ?? 0.10));
        el.setAttribute("stroke", ci.color || "#03a9f4");
        el.setAttribute("stroke-opacity", String(ci.strokeOpacity ?? 0.30));
        el.setAttribute("stroke-width", String(ci.strokeWidth ?? 1.5));
        if (ci.dashed) el.setAttribute("stroke-dasharray", "5 4");
        group.appendChild(el);
      }
      if (ci.handle) {
        // 手柄位置：有半径圈时贴在圈右缘；半径太小画不出圈时，固定在 home 图标右侧 22px 处，
        // 保证缩放到全国视图也能长按到它
        const hx = drawCircle ? x + r : x + 22;
        const hy = y;
        const hd = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        hd.setAttribute("cx", hx.toFixed(1));
        hd.setAttribute("cy", hy.toFixed(1));
        hd.setAttribute("r", "7");
        hd.setAttribute("fill", "#fff");
        hd.setAttribute("stroke", ci.color || "#03a9f4");
        hd.setAttribute("stroke-width", "2");
        hd.setAttribute("style", "cursor:ew-resize;pointer-events:all");
        hd.setAttribute("class", "cmc-radius-handle");
        group.appendChild(hd);
        // 隐形大点击热区（28px），手机好按
        const hit = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        hit.setAttribute("cx", hx.toFixed(1));
        hit.setAttribute("cy", hy.toFixed(1));
        hit.setAttribute("r", "18");
        hit.setAttribute("fill", "rgba(0,0,0,0)");
        hit.setAttribute("style", "pointer-events:all");
        group.appendChild(hit);
        this._attachRadiusHandle(hd, hit, ci, x, y, mPerPx);
      }
    }
  }

  clearPaths() {
    this._pathGroups.forEach((el) => el.remove());
    this._pathGroups.clear();
    // 方向箭头与悬停命中圆也在轨迹层里，必须一并移除，避免关掉轨迹后地图上还残留元素
    this._arrowGroup?.remove();
    this._arrowGroup = null;
    this._hitGroup?.remove();
    this._hitGroup = null;
    this._paths = [];
  }

  _layoutPaths(w, h) {
    if (!this._paths.length) {
      this._arrowGroup?.remove();
      this._hitGroup?.remove();
      this._hitGroup = null;
      return;
    }
    // 大范围时不划线而是靠 SVG 裁剪；只有极端遥远（跨半球）才断开避免坐标溢出
    const margin = 4000;
    // 方向箭头：沿轨迹每隔 ~90px 放一个小三角，随平移缩放重算
    this._arrowGroup?.remove();
    const arrowGroup = this._arrowGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
    this.pathLayer.appendChild(arrowGroup);
    this._hitGroup?.remove();
    this._hitGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
    this.pathLayer.appendChild(this._hitGroup);
    const SPACING = 90, ARROW = 7; // 箭头半边长 px（6px 以下在高分屏上几乎看不见）
    this._paths.forEach((p) => {
      const el = this._pathGroups.get(p.entityId);
      if (!el) return;
      let d = "";
      let drawing = false;
      const screen = []; // [{x,y}] 供箭头取点
      for (const pt of p.points) {
        const s = this._projectScreen(pt.lat, pt.lng, w, h);
        const x = s.x, y = s.y;
        // 超出视口太多时断线，避免坐标溢出画出跨屏长线
        if (!s.inside || x < -margin || x > w + margin || y < -margin || y > h + margin) {
          drawing = false;
          screen.length = 0;
          continue;
        }
        screen.push({ x, y, t: pt.t });
        d += `${drawing ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
        drawing = true;
      }
      el.setAttribute("d", d);
      // 轨迹点悬停：抽稀成屏幕距离 ≥14px 的透明命中圆（几百个点各建一个元素会拖慢渲染）
      if (screen.some((q) => q.t != null)) {
        let lx = -1e9, ly = -1e9, made = 0;
        for (const q of screen) {
          if (q.t == null) continue;
          if (Math.hypot(q.x - lx, q.y - ly) < 14) continue;
          if (made >= 80) break;
          lx = q.x; ly = q.y; made++;
          const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
          dot.setAttribute("cx", q.x.toFixed(1));
          dot.setAttribute("cy", q.y.toFixed(1));
          dot.setAttribute("r", "7");
          dot.setAttribute("fill", "transparent");
          dot.setAttribute("style", "pointer-events:all");
          const when = q.t;
          dot.addEventListener("mouseenter", (e) =>
            this.onTrackHover?.({ x: e.clientX, y: e.clientY, t: when, entityId: p.entityId, color: p.color }));
          dot.addEventListener("mouseleave", () => this.onTrackHover?.(null));
          this._hitGroup.appendChild(dot);
        }
      }
      // 沿折线按累计弧长取点放箭头；点太少或全在屏外则跳过
      if (screen.length < 2) return;
      const segs = [];
      let total = 0;
      for (let i = 1; i < screen.length; i++) {
        const len = Math.hypot(screen[i].x - screen[i-1].x, screen[i].y - screen[i-1].y);
        if (len > 0.5) { segs.push({ a: screen[i-1], b: screen[i], len }); total += len; }
      }
      if (total < SPACING) return;
      let placed = 0;
      for (const _seg of segs) {
        while (placed + SPACING / 2 < total) {
          const target = placed + SPACING / 2;
          // 找到 target 落在的线段
          let acc = 0, seg = null, t = 0;
          for (const sg of segs) {
            if (acc + sg.len >= target) { seg = sg; t = (target - acc) / sg.len; break; }
            acc += sg.len;
          }
          if (!seg) break;
          const x = seg.a.x + (seg.b.x - seg.a.x) * t;
          const y = seg.a.y + (seg.b.y - seg.a.y) * t;
          const ang = Math.atan2(seg.b.y - seg.a.y, seg.b.x - seg.a.x) * 180 / Math.PI;
          const tri = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
          tri.setAttribute("points", `${ARROW},0 ${-ARROW * 0.7},${-ARROW * 0.8} ${-ARROW * 0.7},${ARROW * 0.8}`);
          tri.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)})`);
          tri.setAttribute("fill", p.color);
          // 描一圈浅色的边，避免箭头和同色轨迹线糊在一起
          tri.setAttribute("stroke", "rgba(255,255,255,.85)");
          tri.setAttribute("stroke-width", "1");
          tri.setAttribute("opacity", String(Math.min(1, (p.opacity ?? 0.85) + 0.1)));
          arrowGroup.appendChild(tri);
          placed += SPACING;
          if (placed >= total) break;
        }
        break; // 只遍历一次，placed 累计到 total 即止
      }
    });
  }

  _layoutMarkers(w, h) {
    if (!this._markers || !this._markerEls) return;
    w = w || this.container.clientWidth || 400;
    h = h || this.container.clientHeight || 300;
    this._vw = w; this._vh = h;
    const screen = [];
    this._markers.forEach((m, i) => {
      const s = this._projectScreen(m.lat, m.lng, w, h);
      const el = this._markerEls[i];
      if (!el) return;
      const offscreen = !s.inside || s.x < -60 || s.x > w + 60 || s.y < -80 || s.y > h + 60;
      el.style.left = `${s.x}px`;
      el.style.top = `${s.y}px`;
      el.style.display = offscreen ? "none" : "";
      el.style.visibility = "";
      screen.push({ marker: m, el, x: s.x, y: s.y, offscreen });
    });
    this._applyClusters(screen);
  }

  /* 贪心聚类：屏幕像素距离 <= CLUSTER_RADIUS_PX 的标记归为一组，单成员组不聚合 */
  _applyClusters(screen) {
    this.clusterLayer.innerHTML = "";
    if (!this._clusterOn) return;

    const groups = [];
    for (const entry of screen) {
      if (entry.offscreen || !entry.marker.clusterable) continue;
      let joined = false;
      for (const g of groups) {
        const dx = g.x - entry.x;
        const dy = g.y - entry.y;
        if (Math.hypot(dx, dy) <= CLUSTER_RADIUS_PX) {
          g.members.push(entry);
          const k = g.members.length;
          g.x = (g.x * (k - 1) + entry.x) / k;
          g.y = (g.y * (k - 1) + entry.y) / k;
          joined = true;
          break;
        }
      }
      if (!joined) groups.push({ members: [entry], x: entry.x, y: entry.y });
    }

    this._clusters = [];
    for (const g of groups) {
      if (g.members.length < 2) continue;
      // 质心可能被拽出视口（成员分布很散时），那就保持原样不聚合
      if (g.x < 0 || g.x > this._vw || g.y < 0 || g.y > this._vh) continue;
      g.members.forEach((m) => (m.el.style.visibility = "hidden"));
      const bubble = this._createClusterEl(g);
      bubble.style.left = `${g.x}px`;
      bubble.style.top = `${g.y}px`;
      this.clusterLayer.appendChild(bubble);
      this._clusters.push({ x: g.x, y: g.y, members: g.members.map((m) => m.marker) });
    }
  }

  /* 区域图标拖动（仅 zone.home）：必须长按 180ms 才进入可拖状态，防止误触。
     拖动期间只更新内存坐标，松手由卡片落盘 */
  _attachMarkerDrag(el, m) {
    if (!m.draggable) return;
    el.style.cursor = "grab";
    const LONG_PRESS = 180;
    let armTimer = null;
    let armed = false;
    let startPt = { x: 0, y: 0 };
    const clearArm = () => {
      if (armTimer) { clearTimeout(armTimer); armTimer = null; }
      armed = false;
      el.classList.remove("cmc-armed");
    };
    const move = (e) => {
      // arm 之前：手指稍微一动就取消长按（把这一次触摸当成普通点按，不吞地图 pan）
      if (!armed) {
        if (Math.hypot(e.clientX - startPt.x, e.clientY - startPt.y) > 8) clearArm();
        return;
      }
      if (!this._dragMarker) return;
      const ll = this.latLngAt(e.clientX, e.clientY);
      if (!ll) return;
      m.lat = ll.lat; m.lng = ll.lng;
      if (el.isConnected) {
        const r = this.container.getBoundingClientRect();
        el.style.left = `${(e.clientX - r.left).toFixed(1)}px`;
        el.style.top = `${(e.clientY - r.top).toFixed(1)}px`;
      }
      if (!this._dragMoved && Math.hypot(e.clientX - this._dragStart.x, e.clientY - this._dragStart.y) > 4) {
        this._dragMoved = true;
        el.dataset.dragged = "1";
      }
      // 实时同步 home 半径圈位置（拖动 home 时圈要跟手，别等松手才跳）
      const circ = (this._accCircles || []).find((c) => c.entityId === m.entityId);
      if (circ) { circ.lat = ll.lat; circ.lng = ll.lng; this._layoutCircles(); }
      this.dispatchEvent(new CustomEvent("marker-drag", { detail: { entityId: m.entityId, lat: ll.lat, lng: ll.lng, phase: "move" } }));
    };
    const end = (e) => {
      clearArm();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      if (this._suspendedPointers) this._suspendedPointers.delete(e?.pointerId);
      try { this.container.releasePointerCapture(e?.pointerId); } catch { /* noop */ }
      if (!this._dragMarker) return;
      this._dragMarker = null;
      el.style.cursor = "grab";
      // 松手后卡片会 _update() 重建标记，浏览器补发的 click 可能落在新元素上，
      // 用一个短时间窗统一吞掉，避免拖动后误开详情
      if (this._dragMoved) this._suppressClickUntil = Date.now() + 400;
      this.dispatchEvent(new CustomEvent("marker-drag", { detail: { entityId: m.entityId, lat: m.lat, lng: m.lng, phase: "end" } }));
    };
    el.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      // 不立即 stopPropagation/preventDefault：arm 之前让地图正常响应 pan/click
      armed = false;
      this._dragMoved = false;
      startPt = { x: e.clientX, y: e.clientY };
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
      armTimer = setTimeout(() => {
        if (this._homeLocked && m.entityId === "zone.home") return; // 取点预览针不受「锁定家」影响
        armed = true;
        this._dragMarker = m.entityId;
        this._dragMoved = false;
        this._dragStart = { x: startPt.x, y: startPt.y };
        el.style.cursor = "grabbing";
        el.classList.add("cmc-armed");
        // 告诉地图手势：这根手指不再触发 pan/pinch，并把 pointer capture 从容器转到标记上
        if (this._suspendedPointers) this._suspendedPointers.add(e.pointerId);
        this._releaseGesturePointer?.(e.pointerId);
        try { this.container.releasePointerCapture(e.pointerId); } catch { /* noop */ }
        try { el.setPointerCapture(e.pointerId); } catch { /* noop */ }
        this.dispatchEvent(new CustomEvent("marker-drag", { detail: { entityId: m.entityId, phase: "start" } }));
      }, LONG_PRESS);
    });
  }

  /* 半径手柄拖动：必须长按 180ms 才进入可拖状态，防止误触。
     跟着指针到圆心的距离算米数，实时改圆，松手由卡片落盘 */
  _attachRadiusHandle(handle, hitEl, ci, cx, cy, mPerPx0) {
    const LONG_PRESS = 180;
    let active = false;
    let armed = false;
    let armTimer = null;
    let startPt = { x: 0, y: 0 };
    const clearArm = () => {
      if (armTimer) { clearTimeout(armTimer); armTimer = null; }
      armed = false;
      handle.classList.remove("cmc-armed");
    };
    const move = (e) => {
      if (!armed) {
        if (Math.hypot(e.clientX - startPt.x, e.clientY - startPt.y) > 8) clearArm();
        return;
      }
      if (!active) return;
      const r = this.container.getBoundingClientRect();
      const px = e.clientX - r.left, py = e.clientY - r.top;
      const mPerPx = mPerPx0 || (156543.03392 * Math.cos((ci.lat * Math.PI) / 180)) / 2 ** this.zoom;
      const meters = Math.max(20, Math.round(Math.hypot(px - cx, py - cy) * mPerPx));
      if (!Number.isFinite(meters)) return;
      ci.radius = meters;
      // 实时更新 SVG 圆半径（不等 _layoutCircles 重建），跟手不延迟
      const newR = meters / mPerPx;
      if (Number.isFinite(newR) && newR >= 2) {
        const parent = handle.parentNode;
        if (parent) {
          for (const child of parent.children) {
            if (child.tagName === "circle" && child !== handle && child !== hitEl &&
                child.getAttribute("fill") === (ci.color || "#03a9f4")) {
              child.setAttribute("r", newR.toFixed(1));
              break;
            }
          }
        }
      }
      // 同步更新可见手柄位置（贴在新半径边缘）
      handle.setAttribute("cx", (cx + newR).toFixed(1));
      hitEl.setAttribute("cx", (cx + newR).toFixed(1));
      this.dispatchEvent(new CustomEvent("circle-radius", { detail: { entityId: ci.entityId, radius: meters, phase: "move" } }));
    };
    const end = (e) => {
      clearArm();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      if (this._suspendedPointers) this._suspendedPointers.delete(e?.pointerId);
      try { this.container.releasePointerCapture(e?.pointerId); } catch { /* noop */ }
      if (!active) return;
      active = false;
      this.dispatchEvent(new CustomEvent("circle-radius", { detail: { entityId: ci.entityId, radius: ci.radius, phase: "end" } }));
    };
    const onDown = (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      armed = false;
      active = false;
      startPt = { x: e.clientX, y: e.clientY };
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
      armTimer = setTimeout(() => {
        if (this._homeLocked) return;
        armed = true;
        active = true;
        handle.classList.add("cmc-armed");
        if (this._suspendedPointers) this._suspendedPointers.add(e.pointerId);
        this._releaseGesturePointer?.(e.pointerId);
        try { this.container.releasePointerCapture(e.pointerId); } catch { /* noop */ }
        try { hitEl.setPointerCapture(e.pointerId); } catch { /* noop */ }
        this.dispatchEvent(new CustomEvent("circle-radius", { detail: { entityId: ci.entityId, radius: ci.radius, phase: "start" } }));
      }, LONG_PRESS);
    };
    handle.addEventListener("pointerdown", onDown);
    hitEl.addEventListener("pointerdown", onDown);
  }

  _createClusterEl(g) {
    const el = document.createElement("div");
    el.className = "cmc-cluster";
    el.style.cssText =
      "position:absolute;transform:translate(-50%,-130%);pointer-events:auto;cursor:pointer;display:flex;align-items:center;filter:drop-shadow(0 2px 3px rgba(0,0,0,.4));";
    const shown = g.members.slice(0, CLUSTER_MAX_AVATAR);
    // 全是"没有位置"的实体（比如同一个家里但没坐标的设备）：直接显示数量，别画一堆空头像
    const useCount = g.members.every((m) => !m.marker.picture && !(m.marker.short || "").trim());
    if (useCount) {
      const c0 = document.createElement("div");
      c0.className = "cmc-cluster-count";
      c0.style.minWidth = "36px"; c0.style.height = "36px"; c0.style.borderRadius = "18px";
      c0.style.fontSize = "13px";
      c0.textContent = String(g.members.length);
      el.appendChild(c0);
    } else {
      shown.forEach((m, i) => {
        const a = document.createElement("div");
        a.className = "cmc-cluster-avatar";
        a.style.borderColor = m.marker.color || "#58a6f0";
        if (i) a.style.marginLeft = "-8px";
        const pic = m.marker.picture;
        if (pic) {
          const img = document.createElement("img");
          img.src = pic;
          img.referrerPolicy = "no-referrer";
          img.draggable = false;
          img.style.cssText = "width:100%;height:100%;border-radius:50%;object-fit:cover;user-select:none";
          a.appendChild(img);
        } else {
          a.textContent = (m.marker.short || "").slice(0, 1) || "•";
        }
        el.appendChild(a);
      });
      const extra = g.members.length - shown.length;
      if (extra > 0) {
        const c = document.createElement("div");
        c.className = "cmc-cluster-count";
        c.style.marginLeft = "-6px";
        c.textContent = `+${extra}`;
        el.appendChild(c);
      }
    }
    el.title = g.members.map((m) => m.marker.short).join("、");
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      // 点聚合气泡：放大两级把成员拆开
      this.dispatchEvent(
        new CustomEvent("cluster-click", {
          detail: { entityIds: g.members.map((m) => m.marker.entityId).filter(Boolean), count: g.members.length },
        })
      );
      this._userMoved = true;
      this.setZoom(Math.min(this.zoom + 2, MapLibreEngine.MAX_ZOOM), { anchor: { x: g.x, y: g.y } });
    });
    return el;
  }

  /* ---- 交互（底图手势由 MapLibre 接管；这里只处理容器级基础行为） ---- */
  _attachBaseHandlers() {
    const el = this.container;
    el.style.touchAction = "none";
    // Firefox：图片默认是原生可拖拽对象，按下拖动会拖走图片而不是地图。
    // 这里兜底阻止整个地图容器里任何 dragstart（标记图片自身也设了 draggable=false）。
    el.addEventListener("dragstart", (e) => e.preventDefault());

    // 取点模式下的「长按地图」：600ms 不动就地反查地址
    let longId = null;
    let longStart = null;
    const cancelLong = () => {
      if (this._longPressTimer) { clearTimeout(this._longPressTimer); this._longPressTimer = null; }
      longId = null; longStart = null;
    };
    el.addEventListener("pointerdown", (e) => {
      if (this._readonly || !this._picking) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      cancelLong();
      longId = e.pointerId;
      longStart = { x: e.clientX, y: e.clientY };
      this._longPressTimer = setTimeout(() => {
        this._longPressTimer = null;
        if (longId !== e.pointerId || !this._picking) return;
        const ll = this.latLngAt(e.clientX, e.clientY);
        if (!ll) return;
        this._suppressClickUntil = Date.now() + 800;
        this.onPlaceLongPress?.({ lat: ll.lat, lng: ll.lng, x: e.clientX, y: e.clientY });
        longId = null;
      }, 600);
    });
    el.addEventListener("pointermove", (e) => {
      if (!longStart || e.pointerId !== longId) return;
      if (Math.hypot(e.clientX - longStart.x, e.clientY - longStart.y) > 10) cancelLong();
    });
    el.addEventListener("pointerup", () => cancelLong());
    el.addEventListener("pointercancel", () => cancelLong());

    // 键盘快捷键（对齐官方 ha-map）：+/- 缩放、方向键平移、Esc 清除选中
    el.tabIndex = 0;
    el.style.outline = "none";
    el.addEventListener("pointerdown", () => {
      try { el.focus({ preventScroll: true }); } catch { /* noop */ }
    });
    el.addEventListener("keydown", (e) => {
      if (this._readonly) return;
      const step = e.shiftKey ? 10 : 4; // Shift+方向键 = 大步平移
      // 方向键语义 = 视野朝该方向移动（按 → 看东边，内容往左滑），与拖拽/官方一致
      let dx = 0, dy = 0;
      if (e.key === "ArrowLeft") dx = step;
      else if (e.key === "ArrowRight") dx = -step;
      else if (e.key === "ArrowUp") dy = step;
      else if (e.key === "ArrowDown") dy = -step;
      else if (e.key === "+" || e.key === "=") { e.preventDefault(); this.setZoom(this.zoom + 1); return; }
      else if (e.key === "-" || e.key === "_") { e.preventDefault(); this.setZoom(this.zoom - 1); return; }
      else if (e.key === "Escape") {
        if (this._selectedEntity) {
          this.setSelected(null);
          this.dispatchEvent(new CustomEvent("selection-cleared"));
          e.preventDefault();
        }
        return;
      } else return;
      e.preventDefault();
      this._panBy(dx, dy);
    });

    // 容器尺寸变化时通知 MapLibre 并重排覆盖层
    if (typeof ResizeObserver === "function") {
      this._ro = new ResizeObserver(() => {
        if (this._roFrame) return;
        this._roFrame = requestAnimationFrame(() => {
          this._roFrame = 0;
          try { this._map?.resize(); } catch { /* noop */ }
          this.render();
        });
      });
      try { this._ro.observe(el); } catch { /* noop */ }
    }
  }

  _panBy(dx, dy) {
    this._userMoved = true;
    const c = MapLibreEngine.tileXY(this.center.lat, this.center.lng, this.zoom);
    const n = 2 ** this.zoom;
    const lng = ((c.x * 256 - dx) / 256 / n) * 360 - 180;
    const my = (c.y * 256 - dy) / 256 / n;
    const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * my))) * 180) / Math.PI;
    this.setView(lat, lng);
  }

  setZoom(z, opts) {
    this._userMoved = true;
    const next = MapLibreEngine.clampZoom(z);
    if (this._map) {
      const o = { zoom: MapLibreEngine._toMapZoom(next), duration: 0 };
      if (opts?.anchor) o.around = [opts.anchor.x, opts.anchor.y];
      try { this._map.easeTo(o); } catch { this.zoom = next; this.render(); }
      this._syncFromMap();
      return;
    }
    this.zoom = next;
    this.render();
  }

  fitBounds(points, padding = 40) {
    if (!points?.length) return;
    // 支持不对称 padding：{top,right,bottom,left}（数值 px）。手机上底部抽屉盖地图，
    // 视野要把中心往上抬，避免 home 标记被抽屉挡住
    const pad = typeof padding === "object" ? padding : { top: padding, right: padding, bottom: padding, left: padding };
    const base = {
      top: pad.top ?? 40, right: pad.right ?? 40, bottom: pad.bottom ?? 40, left: pad.left ?? 40,
    };
    if (points.length === 1) { this.setView(points[0].lat, points[0].lng, 14); return; }
    const w = this.container.clientWidth || 400;
    const h = this.container.clientHeight || 300;
    // 多枚标记重合时"能装下"会一路解到最大层级，视觉上等于跳到一栋楼；
    // 按卡片宽度给个上限（宽卡片 16 级，手机窄卡片 15 级），簇内差异再靠聚合气泡表现。
    const fitCap = Math.max(MapLibreEngine.MIN_ZOOM, Math.min(16, Math.round(w / 140) + 11));
    if (this._map) {
      let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
      points.forEach((p) => {
        if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return;
        minLat = Math.min(minLat, p.lat); maxLat = Math.max(maxLat, p.lat);
        minLng = Math.min(minLng, p.lng); maxLng = Math.max(maxLng, p.lng);
      });
      if (minLng <= maxLng && minLat <= maxLat) {
        try {
          this._map.fitBounds([[minLng, minLat], [maxLng, maxLat]], {
            padding: { top: base.top, right: base.right, bottom: base.bottom, left: base.left },
            maxZoom: MapLibreEngine._toMapZoom(fitCap),
            duration: 0,
          });
          this._syncFromMap();
          return;
        } catch { /* 退回兜底计算 */ }
      }
    }
    // 兜底：没有 MapLibre 实例（或尚未建好）时按旧算法算视野
    let minX = 1, maxX = 0, minY = 1, maxY = 0;
    points.forEach((p) => {
      const t = MapLibreEngine.project(p.lat, p.lng);
      minX = Math.min(minX, t.x); maxX = Math.max(maxX, t.x);
      minY = Math.min(minY, t.y); maxY = Math.max(maxY, t.y);
    });
    let best = MapLibreEngine.MIN_ZOOM;
    for (let z = MapLibreEngine.MAX_ZOOM; z >= MapLibreEngine.MIN_ZOOM; z--) {
      const n = 2 ** z;
      if ((maxX - minX) * n * 256 < w - base.left - base.right &&
          (maxY - minY) * n * 256 < h - base.top - base.bottom) { best = z; break; }
    }
    best = Math.min(best, fitCap);
    const n = 2 ** best;
    const cxWorld = (minX + maxX) / 2 + (base.right - base.left) / 2 / n / 256;
    const cyWorld = (minY + maxY) / 2 + (base.bottom - base.top) / 2 / n / 256;
    const lat = (Math.atan(Math.sinh(Math.PI * (1 - 2 * cyWorld))) * 180) / Math.PI;
    const lng = cxWorld * 360 - 180;
    this.setView(lat, lng, best);
  }
}

export { MapLibreEngine, MAPLIBRE_CSS };
