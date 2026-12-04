# 设计：档位图标参数化

## 映射

| 类别 | 图标 | 差异来源 |
|---|---|---|
| `strokeWidth` | `width:<key>` | 单横线，粗细 `1.1 + 5.3 × (tier/7.72)^0.55` |
| `opacity` | `opacity:<key>` | 同一个圆，`fillOpacity = key/100` |
| `fontSize` | `fontSize:<key>` | 同一枚 A，字号 11 / 13.5 / 16 / 18.5 |
| `roughness` | `roughness:<key>` | 直线 / 缓波 / 锯齿三种路径 |

## 为什么不把 icon 写进设置值

二级取值来自 `layout.values[category]`（设置里可自定义、可排序），出厂选项的
`icon` 字段在自定义后被替换成用户条目。因此 `style-wheel.js` 新增
`optionIcon(category, option)`：按类别与 key 动态生成图标名；找不到对应参数化
图标时回落 `option.icon || 类别图标`。

## 验证

1. UI 回归：进入宽度二级，断言七个 slot 的 `svg.innerHTML` 互不相同（216/216）。
2. 离屏截图宽度环：粗细从发丝到最粗肉眼可分。
3. 透明度/字号/粗糙度各自一目了然。
