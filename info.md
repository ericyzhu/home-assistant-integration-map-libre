# MapLibre 地图卡片

基于 **MapLibre GL JS** 的 Home Assistant 集成与 Lovelace 地图卡片 `custom:maplibre-map-card`。

- 地图源完全可配置：在集成配置流程中填写 MapLibre `style.json`、内联样式 JSON 或 `{z}/{x}/{y}` 栅格瓦片模板，配置保存在集成 config entry 中，所有浏览器和设备共享。
- 集成自带前端并自动加载卡片，无需手动添加 Lovelace 资源。
- 支持人员 / 设备 / 区域概览、标记聚合与状态行、GPS 精度圈、历史轨迹、找车罗盘、区域创建/编辑/删除、家位置拖动、GCJ-02 纠偏与深色反色。
- 移动端底部抽屉、桌面浮层、全屏 / panel 视图自适应。

安装：在 HACS / Marketplace 添加自定义仓库 `https://github.com/ericyzhu/home-assistant-integration-maplibre-map`，安装 **MapLibre Map** 后重启 Home Assistant，再添加「MapLibre Map」集成并填写地图 URL。
