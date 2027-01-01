# 🗺️ ha-map-libre · MapLibre 地图卡片（MapLibre 集成）

> Home Assistant 自定义集成 + 地图卡片：**MapLibre** 渲染，地图源不再内置——地图 URL 通过 Home Assistant 的**配置流程（config entry）**设置，卡片从集成读取，不再写入浏览器本地存储。交互与视觉对齐官方 `hui-map-card`。

[![HACS Default](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://hacs.xyz)
[![latest](https://img.shields.io/github/v/release/RockJesus/ha-map-cn?display_name=tag)](https://github.com/RockJesus/ha-map-cn/releases/latest)
[![HACS Action](https://github.com/RockJesus/ha-map-cn/actions/workflows/hacs.yaml/badge.svg)](https://github.com/RockJesus/ha-map-cn/actions/workflows/hacs.yaml)
[![Lint](https://github.com/RockJesus/ha-map-cn/actions/workflows/lint.yml/badge.svg)](https://github.com/RockJesus/ha-map-cn/actions/workflows/lint.yml)
[![license](https://img.shields.io/github/license/RockJesus/ha-map-cn)](LICENSE)

**一键安装**（市场 → 浏览并搜索「China Map Card」）：

[![Open in 市场](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=RockJesus&repo=ha-map-libre&category=dashboard)

---

## ✨ 特性

- 🗺️ **MapLibre 底图 + 集成配置地图 URL**：已移除全部内置地图源；地图 URL（MapLibre `style.json` 地址、内联 style JSON 或 XYZ 瓦片模板 `.../{z}/{x}/{y}.png`）在 HA 的**集成配置流程**里填写，保存在 config entry 中，所有浏览器/设备共用
- 🧭 **坐标系可选纠偏**：底图是 GCJ-02（高德 / 腾讯等国内瓦片）时在集成配置流程里打开「坐标系纠偏」，标记 / 轨迹 / 圈层自动 WGS84 → GCJ-02
- 📱 **移动端打磨**：底部抽屉（对齐官方 `ha-snap-bottom-sheet`）、双指平滑捏合、长按才允许拖家位置/半径
- 🧭 **交互对齐官方**：点标记 = 聚焦飞行，再点 = 详情；人 / 设备 / 区域三 Tab 概览、最近活动时间线、GPS 精度圈
- 🧭 **找车罗盘**：点开人 / 设备详情，罗盘显示直线距离与所在区域，箭头实时指向目标；支持跟随手机指南针朝向、北向朝上两种模式（`self_entity` 可指定罗盘「我」的实体）
- 📍 **家的位置直接编辑**：地图上长按拖动家图标/半径手柄，松手自动写回 HA「我的家」的位置与半径
- ➕ **卡片内添加地点**：工具栏「添加地点」→ 轻点地图选点，或直接粘贴 `lat,lng`（橙色预览针可对照，长按可拖动微调）→ 填名称/图标/半径 → 直接建成 HA 区域（`zone.*`），建完可接着加下一个；表单实时显示距家距离与方位；也支持把「我的家」挪到所选位置
- 📍 **地址查坐标**：取点表单填地址就够——停手 400ms 自动查（也能回车/点按钮），用高德 Web 服务地理编码落到地图上；一次查出多条（同名路、多个门牌）会列成候选让你点选，每条带「距家 x km · 方位」
- 👆 **长按地图反查地址**：取点模式下长按地图 0.6 秒，就地落针并调逆地理编码，把「附近 POI / 完整地址」写进名称与地址行（名字自己填过就不覆盖）；同一位置 5 分钟内走缓存不重复打接口；同样需要高德「Web 服务」Key
- ⚙️ **设置面板可调**：吸附开关与吸附半径（像素）都在卡片「地图设置 → 取点」里，还有「预览吸附范围」按钮——点一下就在每个人/设备周围画出吸附圈，6 秒后自动隐藏
- 🧲 **取点吸附**：点地图或拖预览针时，指针附近有人/设备就落到它的坐标上，针变绿并换成「已吸附」图标、半径圈转实线、被吸附对象外面多一圈聚光环，表单提示「已吸附到「某某」」（`snap_place: false` 可关，`snap_px` 调吸附半径）
- ✏️ **卡片内编辑地点**：区域详情里的铅笔图标改名/改图标/改半径（`zone/update`）
- 🗑 **卡片内删除地点**：区域详情里的垃圾桶图标，确认后删除该 `zone.*`，删前提示区域内是否还有对象（`zone.home` 不提供）
- 🛰️ **轨迹线**：自动订阅 `history/stream`，悬停显示时间
- 🎨 **暗色主题**：跟随 HA；浅色栅格底图可打开 `invert_map` 用反色滤镜近似暗色
- 📦 **集成自带前端**：MapLibre GL JS 随卡片打包进 `map-libre-card.js`，集成自动注册静态路径与模块 URL，不需要手动加 Lovelace 资源

## 📸 截图

![桌面布局](images/layout-desktop.jpg)

## 🚀 安装

**HACS 自定义仓库（推荐）**

1. HACS → 右上角 ⋮ → 添加自定义仓库 → 填 `https://github.com/ericyzhu/home-assistant-integration-map-libre`，类别选 **Integration**；
2. 下载集成「**MapLibre**」并**重启 Home Assistant**；
3. 设置 → 设备与服务 → 添加集成 → 搜「**MapLibre**」→ 在配置流程里填写**地图 URL**（以及是否开启 GCJ-02 纠偏 / 深色反色）；
4. 刷新浏览器后，集成会自动把 `map-libre-card.js` 作为前端模块加载，在仪表盘添加卡片时选「MapLibre 地图卡片」即可，**不需要手动添加 Lovelace 资源**。

> 如果你之前按旧版本把 `/local/map-libre-card.js` 加进过 Lovelace 资源，请删掉那条旧资源，避免重复加载旧卡片。

## 🧭 为什么需要它 / 地图 URL 从哪来

官方 `type: map` 的瓦片请求由 HA 服务器发起，底图样式也固定。本卡片内置 **MapLibre GL JS**，底图完全由**浏览器直连**你提供的地图 URL：

| | 官方 `type: map` | 本卡片 |
|---|---|---|
| 底图渲染 | MapLibre（官方） | MapLibre（打包在卡片里） |
| 底图来源 | 固定 OSMF 矢量瓦片 | **你自己的地图 URL**（样式 JSON 或 XYZ 瓦片模板） |
| 请求发起方 | HA 服务器 | 你的浏览器 |
| 需要改 HA 源码 | — | 否 |
| 安装方式 | 内置 | 市场 / 手动放一个 js |
| 标记偏移 | 无 | 可选 `gcj02` 纠偏 |

**地图 URL 支持两种写法**：

1. **MapLibre 样式地址**：`https://example.com/style.json`（矢量或栅格样式均可，返回标准 MapLibre Style JSON）；也可以直接粘贴一段以 `{` 开头的 style JSON。
2. **XYZ 栅格瓦片模板**：`https://example.com/{z}/{x}/{y}.png`（必须同时含 `{z}` `{x}` `{y}`），卡片会自动包成一层 raster 样式。

## 🧙 安装后的地图 URL 设置流程（HA 配置流程 / config entry）

卡片**不再内置任何地图源**，也**不再把地图 URL 存进浏览器 localStorage 或卡片 YAML**。地图 URL 保存在 Home Assistant 的**集成配置项（config entry）**里：

1. 安装并重启后，进入 **设置 → 设备与服务 → 添加集成**，搜索并选择「**MapLibre**」；
2. 在配置流程的「**设置地图 URL**」页面填写地图 URL（MapLibre `style.json` 地址或 `{z}/{x}/{y}` 瓦片模板），按需勾选：
   - **坐标系纠偏（GCJ-02 底图）**：高德 / 腾讯瓦片等 GCJ-02 底图打开；
   - **深色模式反色底图**：浅色栅格图源在深色主题下可打开；
3. 提交后配置写入该集成条目（`.storage/core.config_entries`），所有浏览器/设备共享；
4. 卡片通过 `map_libre/get_config` WebSocket 命令读取配置并加载地图；配置变更时集成会广播 `map_libre_config_changed`，已打开的卡片自动重新读取。

**修改地图 URL**：设置 → 设备与服务 → MapLibre→ 点「**配置**」，在选项流程里改动即可（也可点卡片设置抽屉里的「打开集成配置」按钮跳转）。如果样式加载失败，地图顶部会显示错误条，带「修改 URL」（打开集成页面）与「重试」按钮。

> 卡片在未检测到集成时会显示提示面板，说明如何安装/添加集成，不再提供浏览器内输入框。

---


## 配置

### 图形界面（推荐）

在仪表盘编辑模式下点卡片的「编辑」，弹出的是**完整可视化编辑器**，无需写 YAML：

| 表单区域 | 可设置 |
|---|---|
| 标题 | 卡片顶部标题，留空则不显示标题栏 |
| 地图 URL | 由 Home Assistant 集成配置流程管理（编辑器中不再提供输入框） |
| （提示）坐标系 / 反色 | 同样在集成的「配置」流程里修改 |
| 显示哪些标记 | 自动显示全部 / 显示区域 / 标记聚合 / 标记状态行 / 首次自动缩放 |
| 指定实体 | 选 domain 过滤 → 下拉选实体 → 点「添加」；已添加的显示为标签可逐个删除。**关掉「自动显示全部」时才出现** |
| 罗盘原点 | 找车 / 找人罗盘的「我」实体；留空自动取第一个有坐标的人 / 设备，兜底家 |
| 默认缩放级别 | 关掉「首次自动缩放」时生效 |
| 卡片高度 | 像素值，改完预览实时变化 |

所有改动即时通过 `config-changed` 回传，点「保存」才落盘。

### YAML

最小可用：

```yaml
type: custom:map-libre-card
show_all: true
```

> 地图 URL、GCJ-02 纠偏、深色反色底图**不在卡片 YAML 里配置**，统一走「MapLibre」集成的配置流程。

完整字段：

```yaml
type: custom:map-libre-card
title: 家人位置               # 可选，显示顶部标题栏
height: 400                  # 卡片高度（px），默认 360


entities:                    # 指定实体；不填则配合 show_all
  - person.me
  - entity: device_tracker.car   # 对象形式：逐实体覆盖显示
    name: 家里那台
    color: "#e53935"
    label_mode: attribute
    attribute: battery_level
    unit: "%"
show_all: false              # true = 自动列出所有 person./device_tracker./geo_location.
show_zones: false            # true = 显示 zone.* 区域图标
show_status: true            # 标记下方状态行（在家 / 离线 / 速度 / 电量），默认开
show_accuracy: true          # 显示 gps_accuracy 精度圈（官方行为），默认开
geo_location_sources: []     # 按 source 过滤 geo_location 实体
self_entity: ""              # 罗盘定位「我」的实体；留空自动取第一个有坐标的人/设备，兜底家

layout: auto                 # auto(默认) | full | compact
fullscreen: true             # 等价 layout: full
show_cluster: true           # 标记聚合（默认开）；相近标记合并成气泡
show_labels: true            # 标记下方显示名称
persist: true                # 允许抽屉改动存到浏览器；false = 只在本次浏览有效
fit_entities: true           # 首次自动缩放到所有实体
default_zoom: 12             # fit_entities: false 时生效

hours_to_show: 0             # >0 时绘制轨迹线（0=关闭，24=最近24小时）
track_width: 3               # 轨迹线宽
track_opacity: 0.85          # 轨迹不透明度

# —— 外观（v1.0.x 新增）——
theme_mode: auto             # auto(跟随 HA 主题) | light | dark
label_mode: name             # name | state | attribute | none（可逐实体覆盖）
aspect_ratio: ""             # 如 "16:9"；填了忽略 height
show_zone_radius: true       # 按 zone.radius 画虚线半径圈
snap_place: true             # 取点时指针附近有人/设备就吸附到它的坐标
amap_web_key: ""             # 高德「Web 服务」类型 Key，用于取点时按地址查坐标（可留空，面板里也能填）
snap_px: 44                  # 吸附半径（屏幕像素，10–120，随缩放自动换算成米；也可在设置面板里改，面板里有「预览吸附范围」按钮）
fit_zones: false             # 自动缩放时把半径圈算进视野
dedupe_trackers: true        # person 已覆盖的 device_tracker 不再单独画点
respect_hidden: true         # 跳过实体注册表里隐藏的实体（hidden_by 非空，v1.1.4）
```

> 完整字段以 `setConfig` 默认值为准（[源码](src/card.js)）；抽屉与可视化编辑器改过的选项会存在浏览器本地，优先于 YAML，`persist: false` 可关闭这一行为（地图 URL 不在此列，始终来自集成 config entry）。

### 条件显示（conditions，v1.1.4）

和官方条件卡片同一语义：`conditions` 里每一条都满足才渲染这张卡，否则整张卡隐藏：

```yaml
conditions:
  - entity: binary_sensor.workday      # 状态匹配
    state: "on"
  - entity: person.zhangsan            # 状态不匹配
    state_not: "home"
  - entity: sensor.car_battery         # 属性匹配（attribute 指定取值来源）
    attribute: battery_level
    state: "80"
```

支持 `state` / `state_not` / `attribute` 三种字段；实体不存在视为不满足；`conditions` 缺省或为空数组时永远显示。只写 YAML，图形编辑器暂不提供这一项。

### geo_location 来源与逐实体写法（v1.1.5）

`entities` 对象条目新增三个字段：

```yaml
entities:
  - entity: sensor.car                # 数值标签加单位
    label_mode: attribute
    attribute: battery_level
    unit: "%"
  - source: nmap                      # 不写 entity：纳入该来源的全部 geo_location 实体
    label_mode: state
  - entity: person.zhangsan
    focus: true                       # 首帧渲染后把视野聚焦到它（URL 深链优先）
```

`source` 写法等价于全局 `geo_location_sources`，但可以只给这一路来源设置 `label_mode` / `name` / `color`。编辑器列表里 source 条目显示为「geo_location 来源：xxx」，可单独移除。

### 地图 URL 与坐标系

卡片**不再内置任何地图源**（高德 / 天地图 / OSM / Esri / 实时路况等内置底图已全部移除），统一交给 MapLibre 渲染集成 config entry 里配置的 URL：

| 写法 | 示例 | 说明 |
|---|---|---|
| MapLibre 样式地址 | `https://example.com/style.json` | 标准 MapLibre Style JSON，矢量/栅格皆可 |
| 内联样式 JSON | `{"version":8,"sources":{...},"layers":[...]}` | 直接粘贴样式 JSON 字符串 |
| XYZ 瓦片模板 | `https://example.com/{z}/{x}/{y}.png` | 必须是 256px XYZ 栅格瓦片，自动包成 raster 样式 |

- 底图使用 **GCJ-02** 坐标系（高德 / 腾讯等国内瓦片）时，在集成配置流程里打开「坐标系纠偏」，标记 / 轨迹 / 圈层会自动做 WGS84 → GCJ-02 转换。
- 其它底图（OSM、天地图、自建矢量样式等）保持关闭即可。
- 加载失败时地图顶部会出现错误条（提示原因 +「修改 URL」（跳转集成页面）「重试」），方便排查地址或跨域问题。

---

## 轨迹线

设置 `hours_to_show: 24`（或任意小时数）即可在地图上画出实体的历史轨迹：

- 通过 WebSocket `history/stream` 订阅，数据实时推送，不用反复轮询 REST
- 每个实体按颜色区分，颜色优先取卡片配置里的 `color`，其次实体属性，最后默认蓝
- 集成配置开启「坐标系纠偏」时轨迹点自动做 GCJ-02 纠偏，**和标记一样不会偏移**
- 轨迹超出视口时由 SVG 裁剪，不会画出跨省直线
- 沿线每 90px 画一个小三角**指示行进方向**，随平移/缩放实时重算，带白色描边不与轨迹线混淆
- 卡片从仪表盘移除时自动取消订阅，不留后台连接

> 前提：实体有历史记录。刚装的 HA 或刚接入的设备需要等一段时间才有数据。

## 交互（对齐官方 hui-map-card）

![聚焦飞行 / 精度圈 / 轨迹方向箭头](images/interact-official.jpg)

### 点击标记 = 聚焦，再点 = 详情

和官方一致，点击标记不再直接弹窗：

| 操作 | 行为 |
|---|---|
| 第一次点标记 | 地图**平滑飞到**该实体（已在视野内则只平移不缩放），标记加主题色光环，**面板切到该实体的「最近活动」** |
| 再点同一标记 | 打开 more-info 详情弹窗 |
| 点地图空白处 / 按 `Esc` | 取消选中，光环消失，详情退回列表 |
| 点概览列表项 | 同上：首次聚焦并看最近活动，再次打开详情 |

飞行时长 550ms，easeInOutQuad；**飞行途中用鼠标拖动或滚轮会立即接管**，不会和动画抢方向。
全屏且面板展开时，飞行落点会往面板对侧偏移，保证标记不被遮挡。

### 最近活动（对齐官方 overview 的 activity 时间线）

点标记/列表项后，面板显示该实体的详情头部（名字 + `状态 · 相对时间`）和**最近 24 小时活动**：

| 元素 | 规则 |
|---|---|
| 数据源 | WebSocket `history/history_during_period`（和官方 `fetchDateWS` 同一条消息） |
| 时间窗 | 最近 **24 小时** |
| 条目 | 只取**状态变化**，跳过 `unavailable` / `unknown`（掉线不算活动） |
| 排序 | 最新在上 |
| 条数 | 最多 **20** 条，默认显示 **5** 条，超出显示「显示全部 N 条」 |
| 每行 | 头像（`entity_picture` → 首字母）、状态文字（`在家` / `离家` / `在 公司`）、`HH:MM · 相对时间` |
| 选中区域 `zone.*` | 改为显示**人员进出记录**：`我 进入 · 21:03 · 5 小时前` |

没有历史数据（新装的 HA、集成未记录）时显示「最近 24 小时没有活动」；`history` 集成被禁用或查询失败时显示「活动记录不可用」。

### 找车罗盘

点人 / 设备标记或列表项打开详情后，活动记录上方出现罗盘：

| 元素 | 规则 |
|---|---|
| 距离 | 罗盘原点到目标的直线球面距离，自动换算 m / km |
| 徽标 | 目标当前所在区域名（如「在 小区名」）；取不到则隐藏 |
| 箭头 | 从「我」指向目标的方向，随实体位置刷新 |
| 模式 | **指南针**：箭头跟随手机传感器朝向转动（进入罗盘时如 iOS 需要授权会自动弹出请求，拒绝后退回北向朝上）；**北向朝上**：箭头按绝对方位角显示，不依赖传感器 |
| 罗盘原点 | 默认取第一个有坐标的人 / 设备；`self_entity` 指定后优先用该实体；都没有时兜底「我的家」 |

区域（`zone.*`）详情不显示罗盘；离线或无坐标实体显示一行空态说明。传感器拿不到朝向时自动退回北向朝上，并在罗盘下方提示。

### 键盘快捷键

地图获得焦点后（点一下地图即可）：

| 按键 | 行为 |
|---|---|
| `+` / `-` | 放大 / 缩小一级 |
| `方向键` | 平移（`Shift` + 方向键 = 大步） |
| `Esc` | 取消选中 |

### GPS 精度圈

实体带 `gps_accuracy`（米）时自动画一圈半透明范围，和官方的精度可视化一致：

- 半径按当前纬度实时换算成像素，缩放时跟着变
- 颜色跟随实体配色（`entities[].color` → 属性 `color` → 按域默认色）
- 开启坐标系纠偏时圆心与该实体标记一起做 GCJ-02 纠偏，不会和标记错位
- `zone.*` 不画；半径小于 2px 或大到超出视口 3 倍时自动跳过
- 关掉：设置抽屉关「GPS 精度圈」，或 YAML 写 `show_accuracy: false`

## 标记状态行

每个标记下方除了名称，还有一行**短状态**，一眼看出谁在哪、设备还有没有电：

![标记状态行](images/marker-status.jpg)

| 实体状态 | 标记显示 |
|---|---|
| 在某个 `zone.*` 里 | 区域名，如 `在家` / `公司` |
| `home` | `在家` |
| `not_home` 且无速度 | `离家 · 4 分钟前` |
| 有 `speed` 属性 | `51 km/h`（属性为 mph 时显示 mph） |
| 有 `battery_level` 属性 | `电量 23%` |
| `unavailable` / `unknown` | `离线` + **整个头像灰显半透明** |

判定优先级：离线 > 区域名 > 速度 > 电量 > 离家 > 相对时间（`last_updated`，取不到时退回 `last_changed`）。区域类标记（家/公司图标）不显示状态行。

关掉：抽屉里取消「标记显示状态」，或 YAML 写 `show_status: false`。

## 布局：自动全屏 / 占满仪表盘

把卡片放进 **panel 视图**（仪表盘 → 编辑 → 视图类型选「面板」），它会自动铺满整屏，
行为和官方地图卡片一致。

| 视图类型 | 卡片表现 |
|---|---|
| **panel（面板）** | 地图铺满整屏，右侧悬浮控件，左上角（手机为底部）概览面板 |
| sections / grid | 未配 `height` 时自动填满网格格子；配了 `height` 才固定 px |
| masonry（列布局） | 按 `height`（默认 360px）给固定高度，底部抽屉默认收起 |
| sections + `fill: true` | 地图脱离文档流铺满视口——**在 sections 视图里也能全屏**，不必改成面板视图 |
| 任意（`layout: full`） | 强制按全屏布局渲染 |
| 任意（点左下/左上 ⛶ 按钮） | 立刻全屏，再点或按 `Esc` 退出——**不改 YAML 也能全屏** |

| 手机（底部抽屉） | 桌面（左侧浮层） |
|---|---|
| ![phone](images/layout-phone.jpg) | ![desktop](images/layout-desktop.jpg) |

判定逻辑（v0.9.4 重写）：

1. 先看 **`hui-card` 给卡片元素赋的 `layout` 属性**——panel 视图里它会被设成 `"panel"`，
   这是官方 `hui-map-card` 用的同一个信号（比爬 DOM 可靠，因为卡片挂在 shadow root 里，
   往上的 `parentElement` 会直接断掉）；
2. 没有这个信号时，再**穿透 shadow root** 往上找 `hui-panel-view` / `hui-grid-section`；
3. 判定为全屏但**实测没占满视口**时（panel 视图不给高度、sections 格子只有 410px），
   自动升级为 `position:fixed` 真正铺满——不用你再手动补 `fill`。

高度取值优先级（v1.9.3）：全屏/panel → `100%`；`aspect_ratio` → 按比例；
YAML 显式 `height` → 固定 px；都没配时，sections/grid/panel 填 `100%` 跟随容器，
masonry 列布局兜底 360px（列布局父容器没有确定高度，不能填百分比）。

想强制指定用 `layout`：

```yaml
type: custom:map-libre-card
layout: full      # full=铺满 | compact=固定高度 | 不填=自动判断
```

**视图是 sections（网格）、卡片被困在固定高度格子里？** 三种办法任选：

```yaml
type: custom:map-libre-card
fill: true        # 写法一：YAML 强制铺满（最稳）
```

- 写法二：点卡片上的 ⛶ 全屏按钮，`Esc` 或再点一次退出（无需改 YAML）
- 写法三：可视化编辑器里「显示模式」选「总是铺满全屏」

### 概览面板（对齐官方 hui-map-overview）

| 特性 | 说明 |
|---|---|
| 三个标签 | **人 / 设备 / 区域**，只显示有内容的标签 |
| 列表项 | 头像或首字母 + 名称 + 「在 某区域 · 4 分钟前」 |
| 点击列表项 | 打开该实体的 more-info 弹窗 |
| 展开/收起 | 点手柄或底部那条遮罩；手机上是底部抽屉，桌面是左上浮层 |
| 缩放自适应 | 自动适配视野时会把面板占的区域让出来，标记不会被盖住 |

### 控件（对齐官方）

右侧竖排：`+` / `−` 成组 → 显示全部 → 聚合开关 → 设置。
按压缩放控件位置：panel 全屏在**右侧**（官方行为，避开左侧概览面板），紧凑卡片在**左侧**。

### 卡片内添加地点

不用离开仪表盘，直接在卡片里建新的区域（`zone.*`）：

1. 点工具栏的「添加地点」（定位针 + 加号）按钮，地图进入取点模式（十字光标 + 顶部提示条）
2. **轻点地图**选位置：图上立刻出现橙色预览针 + 当前半径圈；集成开启坐标系纠偏时卡片会把你点到的位置从底图坐标换算回 WGS84 再写入，不会偏
3. 表单从底部浮出（不挡地图）：填 **名称**（必填，默认给一个不与现有区域重名的「新地点」）、**图标**（`mdi:xxx`，可留空）、**半径**（20–100000 米，默认 100，改完预览圈跟着变）
4. 对位置不满意有三种改法：**再点地图**重新选点、或**长按橙色预览针直接拖**微调（拖动时坐标实时回显）；已填的名称不会被覆盖
5. 也可以填 **「地址」**：停手约 0.4 秒自动查（回车或点「查地址坐标」也行）：调高德地理编码落点（返回的 GCJ-02 会自动转 WGS84 存储），名称空着时用格式化地址回填；查出多条会在下面列成候选，点哪条落哪条；没配 Key 会提示去设置里填
6. 或者**长按地图**（取点模式下按住 0.6 秒）：就地落针并反查地址，POI 名填进名称、完整地址填进地址行
7. 也可以直接在表单的 **「坐标」** 一行粘贴 `lat,lng`（逗号、空格、全角逗号、带括号都认），回车即把针挪过去并把视野飞过去
6. 点地图/拖针时若指针附近有人或设备，会自动吸附到它的坐标：预览针变绿、图标换成「已吸附」、半径圈由虚线转实线，表单同步提示「已吸附到「某某」」
7. 表单里会显示 **「距家 xx km · 东北」**，用来核对是不是点到了想点的地方（15 米内显示「就在家附近」）
8. 点「创建」：调用 HA 的 `zone/create` 建区域，卡片同时打开区域显示并立刻画出新区域
8. **可以连续加**：创建后仍停在取点模式，提示条变成「已添加…继续点地图加下一个」，点「完成」才退出；回车=创建，Esc=退回取点

想看位置可勾 **「设为家位置」**：此时不新建区域，只把「我的家」挪到选点位置（等同拖动家图标松手后的写回）。

新区域和其他区域完全等价，之后可在「设置 → 区域与地点」里编辑，也可以继续在卡片上显示/隐藏。

**区域里现在有谁**：区域详情顶部会列出「当前在区域内：小明、小红」，没人时显示「当前区域里没有人」，不用去翻实体状态。

**编辑地点**：区域详情标题栏的铅笔图标打开内联表单，可改 **名称 / 图标 / 半径**，保存走 `zone/update`，标题栏与地图上的区域圈立即刷新。`zone.home` 与人员/设备详情不提供编辑入口。

**删除地点**：区域详情标题栏的垃圾桶图标 → 面板内先弹确认条（若当前有人/设备正处在该区域，会提示「当前有 N 个对象在这个区域里」；若有自动化/脚本引用了这个区域，会把它们的名字列出来）→ 确认后调用 `zone/delete`。`zone.home`（我的家）是核心区域，不给删除入口。

## 标记聚合

相近的标记会自动合并成一个气泡，避免 8 个设备叠在同一个点上只见最上面那个。

- 屏幕上 **60px 内**的标记归为一组，气泡最多 3 个头像（边框用实体配色），超出显示 `+N`
- **点击气泡**以点击位置为锚点放大两级，成员就地拆开
- `zone.*`（家 / 公司）不参与聚合，永远单独显示
- 关掉：抽屉里取消「标记聚合」，或 YAML 写 `show_cluster: false`

## 卡片内设置抽屉

点卡片左上角 ⚙ 打开右侧抽屉，不用进编辑模式就能改：轨迹时长、显示区域、**标记聚合**、**显示名称** 等；地图 URL 一栏只读显示当前集成配置的 URL，旁边有「打开集成配置（修改地图 URL）」按钮跳转到集成页面。

改动即时生效，并**自动保存在浏览器本地**（`localStorage`）——刷新页面、切到别的视图再回来都还在。

| 行为 | 说明 |
|---|---|
| 存储位置 | 浏览器 `localStorage`，键名 `map-libre-card:<仪表盘路径>#v<视图>c<卡片序号>` |
| 生效范围 | 仅当前浏览器，不同步到服务器、不影响其他设备 |
| 与 YAML 的优先级 | 本地保存的值覆盖 YAML 里的同名键 |
| 一键还原 | 抽屉底部「恢复默认」→ 清除本地记录，回到 YAML 配置 |
| 家的位置 | 抽屉里点「定位到我的位置」用浏览器定位（需授权），或填经纬度、直接拖地图上的家图标 |
| 关闭持久化 | 卡片配置里加 `persist: false`，抽屉改动就只在本次浏览有效 |

> 为什么不用 HA 自己的保存？卡片点击 ⚙ 属于浏览态操作，直接写仪表盘配置要触发 `config-changed` 并由编辑模式接管，普通视图下点了会把整张仪表盘切进编辑态。用 `localStorage` 既能"记住我的选择"，又不会动到 `/config/.storage`。

## 关于坐标偏移（重要）

HA 里的实体坐标是 **WGS84**。高德 / 腾讯等国内底图使用 **GCJ-02**，两者在国内相差 **300~600 米**（北京约 556 米，方向东北）。

本卡片不再自动猜测底图坐标系：当你的地图 URL 是 GCJ-02 底图时，在集成配置流程里打开「坐标系纠偏」，卡片会把标记、轨迹、精度圈、区域圈坐标做 WGS84 → GCJ-02 转换。OSM、天地图、自建矢量样式通常是 WGS84，保持关闭即可。

> 参考：天安门 WGS84 (39.9087, 116.3975) 纠偏为 GCJ-02 (39.910103, 116.403744)，偏移 556 米。

---

## 隐私

- 底图瓦片 / 样式请求只发往你配置的地图 URL 对应的服务，**不包含任何实体数据**
- 实体位置只在你自己的浏览器里渲染，不会上传到任何第三方
- 历史轨迹走你自家 HA 的 WebSocket（`history/stream`），不经过外部服务
- 唯一可选的对外请求是底图本身（以及你主动使用的地址查坐标功能）

## 常见问题

**全新安装后地图一片空白、镜头停在阿姆斯特丹？**
全新 HAOS 的「我的家」可能仍是出厂默认坐标（阿姆斯特丹），而国内底图在境外没有瓦片。首屏定位优先级：带坐标的人员/设备/地理定位实体（App 上报位置）→ 浏览器当前定位 → 静态「我的家」→ 默认中心；卡片自填坐标优先于区域「我的家」。没有 App 上报位置时，首次打开会先尝试浏览器定位飞到当前位置（仅本次会话视野，不写回 HA「我的家」，被拒绝/超时则回退静态家或默认中心）。家房子标记跟随同一优先级落点：有 App 上报位置或浏览器定位时画在该当前位置，仅两者都没有时才画静态「我的家」；跟随态的房子不可拖拽、不写回 HA 家区域。仍未取得任何位置（无追踪实体、浏览器也未定位成功）时，地图顶部会出现新用户引导条，点「定位到我的位置」按钮即可把家标到当前位置（与设置抽屉内按钮同一入口），可手动关闭本会话不再提示。可在设置抽屉点「定位到我的位置」用浏览器定位写回家区域，或在 HA 设置 → 区域与地点里改正家坐标。

**底图还是不出来？**
先看卡片顶部错误条；F12 → Network / Console 看地图 URL 的请求。常见原因：地址写错、样式 JSON 缺 `sources/layers`、瓦片服务不允许跨域（CORS）或拦截了浏览器 UA。点错误条上的「修改 URL」改地址后重试。

**标记位置偏了几百米？**
说明底图是 GCJ-02 坐标系但没开纠偏（或反过来给 WGS84 底图开了纠偏）。高德 / 腾讯瓦片在集成配置里打开「坐标系纠偏」，其它底图关掉。

**能显示轨迹吗？**
能。配置 `hours_to_show: 24`（或抽屉里选轨迹时长）即按 `history/stream` 订阅历史并画折线，详见「轨迹线」章节。

**标记下面那行小字是什么？**
实体状态摘要：在家 / 区域名 / 离家+时间 / 车速 / 电量，失联实体显示「离线」并灰显。不想要就设 `show_status: false`，详见「标记状态行」。

**标记图标为什么是方块/放大镜？**
卡片按实体域给默认图标：`person.*` → 人像，`device_tracker.*` → 手机，其余 → 定位针。若实体自带 `icon` 属性会优先用它的。方块说明 HA 前端没加载出 MDI 图标字体，刷新页面即可。

**左下角比例尺会跟着缩放变吗？**
会。按当前纬度的墨卡托比例实时换算，自动取 1/2/2.5/5 × 10^n 的整齐距离。

**左上角第三个按钮是什么？**
「显示全部」——把视野重新适配到所有标记，拖动/缩放跑偏后一键复位。

**性能和官方比如何？**
底图与官方一样由 MapLibre 渲染（打包在卡片内，单文件约 1.8 MB）；标记 / 轨迹 / 圈层仍走轻量 DOM 覆盖层，平移缩放时由 MapLibre 的 project() 实时换算像素位置。

---

## 发布与兼容（HA 自定义卡片规范）

| 项目 | 取值 |
|---|---|
| 卡片类型 | `custom:map-libre-card`（`window.customCards` 注册，带 `preview` 与文档链接） |
| 资源类型 | **JavaScript Module**（单文件 ESM，已内置 MapLibre GL JS） |
| 集成 | `custom_components/map_libre/`（config flow + options flow + WebSocket `map_libre/get_config`） |
| 配置存储 | Home Assistant config entry（`.storage/core.config_entries`），不写浏览器 localStorage / 卡片 YAML |
| 前端加载 | 集成通过 `frontend.add_extra_js_url` 自动加载 `map_libre_frontend/map-libre-card.js`，卡片构建产物放在 `custom_components/map_libre/frontend/` |
| 市场元数据 | `hacs.json`：`name` / `render_readme` / `homeassistant`（类别 Integration） |
| 最低 HA | 2025.1 |
| 仓库元数据 | 描述 + topics（`hacs` / `home-assistant` / `lovelace` / `custom-card` / `integration`），CI 跑 HACS Action 与 ESLint |
| 编辑器 | `getConfigElement()` 返回 `map-libre-card-editor`；`getStubConfig()` 提供默认配置 |

> 前端 JS 也可以手动作为 Lovelace 资源加载：`/map_libre_frontend/map-libre-card.js`（类型 JavaScript Module），但正常安装集成后会自动加载，无需手动添加。

## 开发

源码在 `src/` 下，`src/main.js` 是构建入口；依赖 `maplibre-gl`（底图渲染，esbuild 打包进单文件），构建产物是 `custom_components/map_libre/frontend/map-libre-card.js`（提交进仓库）。

要脱离 HA 调样式，给卡片喂一份假数据即可：`card.setConfig({...})` 之后设 `card.hass = { states: {...} }`，标记和区域就会渲染；依赖 `callWS` 的轨迹、历史、实体注册表会自动跳过，不会报错。

构建与检查：`pnpm install` 后，`pnpm lint`（ESLint，零告警是发布门槛）、`pnpm build`（esbuild 把 `src/` 与 maplibre-gl 打成 `custom_components/map_libre/frontend/map-libre-card.js`，`--loader:.css=text` 把 MapLibre CSS 内联进 bundle；产物要提交进仓库）。Python 侧改完可跑 `python3 -m py_compile custom_components/map_libre/*.py`。

文件结构：

```
custom_components/map_libre/   # HA 集成（HACS 安装这个目录）
  __init__.py                  # 注册静态路径、自动加载前端模块、WebSocket map_libre/get_config
  config_flow.py               # 初始配置流程（设置地图 URL）+ options flow（修改地图 URL）
  const.py                     # 常量与地图 URL 校验
  manifest.json                # 集成清单
  translations/                # 中文 / 英文配置流程文案
  frontend/map-libre-card.js   # 构建产物：esbuild 打包 src/ + MapLibre（提交进仓库）
src/main.js                    # 构建入口：注册卡片与编辑器两个自定义元素
src/shared.js                  # 共享常量与工具（地图 URL → MapLibre 样式 / GCJ-02 纠偏 / 布局 / 图标 / 本地存储）
src/engine.js                  # MapLibreEngine：MapLibre 底图 + DOM 覆盖层（标记 / 聚合 / 轨迹 / 圈层）
src/card.js                    # Lovelace 卡片主类（通过 hass.callWS 从集成读取地图配置）
src/editor.js                  # 可视化编辑器
hacs.json                      # 市场元数据（Integration 类别）
.hacsignore                    # 市场下载时排除的文件
eslint.config.mjs              # ESLint 平面配置
images/                        # README 截图
.github/workflows/             # HACS 校验 + ESLint
```

---

## 版本号规则

版本号固定 `vX.Y.Z` 三段，**逐位进位**：每一位只允许 `0–9`，满十进一，永远不出现 `v0.9.10`、`v1.10.0` 这种两位数段。

| 当前 | 下一版 |
|---|---|
| v0.9.8 | v0.9.9 |
| v0.9.9 | **v1.0.0** |
| v1.0.9 | v1.1.0 |
| v1.9.9 | v2.0.0 |

一次发布 = 三处同步：`src/shared.js` 的 `CARD_VERSION` / `src/main.js` 的 `console.info` 版本串 / `custom_components/map_libre/const.py` 与 `manifest.json` 的版本串，本 README 的版本历史新增一条（如有），同名 git tag + GitHub Release。

---

## 已知限制

1. **产物较大**：MapLibre GL JS 随卡片打包，`custom_components/map_libre/frontend/map-libre-card.js` 约 1.8 MB（单文件、自包含，无 CDN 依赖）。
2. **聚合为屏幕像素贪心算法**：不做层级金字塔，缩放到不同级别时每次重算；实体过千会有明显卡顿（DOM 标记方案的天花板）。
3. **底图依赖你的地图 URL**：卡片不提供任何默认地图；样式 / 瓦片的可用性、CORS、配额由对应服务决定。
4. **深色反色是 CSS 滤镜**：集成里的「深色模式反色底图」对浅色栅格底图近似暗色，矢量样式建议直接用自带的暗色 style 或在样式里配色。

### 后续可做（未排期）

- 尊重实体注册表的 `hidden` 标志（官方 `_getAllEntities` 会跳过用户在 UI 里隐藏的实体），需额外拉一次 `config/entity_registry/list`
- `conditions` 条件显示（官方 `_meetsConditions`）
- `geo_location_sources` 的对象形式（`source` / `label_mode` / `attribute` / `unit` / `focus`）

## License

MIT
