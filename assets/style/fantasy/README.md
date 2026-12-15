# 已确认的奇幻画风

用户已确认 tower-approved.png 为画风基准。使用原人物与红龙四方向图作风格参考，通过 Kedaya.ai 的 gpt-image-2 接口生成。提示词和公开生成参数一并保存，不包含凭据。

stone-floor、stone-wall、blue-rug 为该图截取的材质。地图生成器把材质铺在原有规则地形上，生成图的空间布局不直接用作通行数据。林地与新的专属道具后续沿用这套参考继续生成。

基准图以 Trilemma《The Sky-Blind Spire》的本项目场景化改编布局为参考，此图及其材质随对应改编保留 Michael Prescott 的原作署名与 CC BY-NC 3.0 许可；参见 third-party/adventures/trilemma/NOTICE.md。

地板改为 stone-floor-continuous.png：先消除原图的大范围亮度渐变，再用最小误差重叠拼接构成整幅地面；地图不再重复铺设小矩形纹理。可用 tools/continuous-style-floor.py 重新生成（依赖 Pillow 与 NumPy）。
