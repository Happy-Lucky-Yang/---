# Gaokao Atlas · 中国新高考时空数据可视化



华东师范大学 DataVis 2026 课程大作业级可视化：3D 中国地图（含台湾）+ 多视图联动 + 时空演变。



## 快速启动



双击 **`start.bat`**，浏览器打开 **http://localhost:8080**



或：



```bash

cd gaokao-viz

python -m http.server 8080

```



> 必须带 `:8080`，不要双击 HTML 文件。



## 页面结构



| 文件 | 说明 |

|------|------|

| `index.html` | 首页（曲线导航 + 纸飞机视觉 + 虚化 3D 地图背景） |

| `map.html` | 各省高考人数分布（3D 地图主视图） |

| `trends.html` | AI 趋势分析（默认打开趋势面板） |

| `policy.html` | 教育改革政策影响（默认打开传导/政策面板） |

| `main.html` | 兼容跳转 → `map.html` |



## 功能



| 模块 | 说明 |

|------|------|

| **3D 地图** | ECharts GL map3D，圆角 bevel 平滑挤出，区域高度=规模指标，颜色=比率指标 |

| **2D 降级** | 3D 失败或点击「切换 2D/3D」时使用稳定 2D 地图 |

| **台湾/港澳** | 完整中国地图轮廓（含台湾省） |

| **直方图** | 6 档分布 + 五数概括 |

| **雷达图** | 省份多维指标 |

| **趋势/排名/传导/对比** | 侧边多 Tab 联动 |



## 技术栈



- ECharts 5.5 + ECharts GL（3D，可选）

- 原生 JavaScript

- 数据：`data/gaokao-data.json` + `data/china-geo.json`



参考课程：[数据可视化 2026](http://chenhui.li/courses/datavis2026.html)

