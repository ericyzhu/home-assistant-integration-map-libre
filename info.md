# MapLibre 地图卡片 (China Map Card)

基于 **MapLibre GL JS** 的 Home Assistant 集成 + 地图卡片：不再内置任何地图源，地图 URL 保存在 Home Assistant 的集成配置项（config entry）里。

- 安装集成后，在 **设置 → 设备与服务 → 添加集成 → MapLibre** 的配置流程中填写地图 URL：MapLibre 样式地址（`style.json`）或 XYZ 瓦片模板（`https://example.com/{z}/{x}/{y}.png`）。
- 地图 URL、GCJ-02 坐标系纠偏、深色模式反色底图都在集成里管理（之后在该集成的「配置」里修改），不再写入浏览器 localStorage 或卡片 YAML；卡片自动加载，无需手动添加 Lovelace 资源。
- 交互与布局对齐官方 `hui-map-card`：panel 视图自动铺满、底部/侧边概览面板、人员/设备/区域三个标签页。
- 地图上可直接拖「家」的图标改位置、拖半径圈右侧白点改半径，松手即存到卡片配置。
- 标记聚合、状态行、精度圈、轨迹线、全屏布局。

安装：在市场里浏览搜索，或添加自定义仓库（类别 Lovelace / Dashboard）；也可手动把 release 里的 `maplibre-map-card.js` 放进 `/config/www/` 并添加 JavaScript Module 资源。
