# 螺纹参数表 · Thread Reference

[![release](https://img.shields.io/github/v/release/WenjayWu/thread-params)](https://github.com/WenjayWu/thread-params/releases/latest)
[![license](https://img.shields.io/github/license/WenjayWu/thread-params)](LICENSE)

一个离线、单文件的螺纹尺寸查询工具：选规格 → 看四张图 → 抄参数。不联网、不装环境、不生成模型。

![主界面](docs/screenshots/main.png)

<sub>左侧选规格，右侧四张工程图；顶部可切换 mm / inch、打印或导出 SVG。</sub>

## 下载

到 [Releases](https://github.com/WenjayWu/thread-params/releases/latest) 取最新版，三种形态任选：

| 文件 | 适用场景 | 用起来是什么样 |
|---|---|---|
| `thread-params-<版本>-setup-x64.exe` | 想在 SolidWorks 旁边常驻 | 装到用户目录（不弹管理员），开始菜单 + 桌面快捷方式，启动即置顶小窗 |
| `thread-params-<版本>-portable-x64.exe` | 不想安装、U 盘带走 | 双击直接运行，不写注册表 |
| `thread-params-<版本>.html` | 只想查个数，或用 Mac / Linux | 任何浏览器双击打开，无外部依赖 |

> 两个 exe 没有代码签名，首次运行 SmartScreen 会提示「未知发布者」：点「更多信息 → 仍要运行」即可。介意的话直接用 HTML 版。

装好之后是桌面置顶小窗，窗口收窄会自动切成紧凑栏：

![置顶小窗](docs/screenshots/compact.png)

---

## 一、覆盖范围

| 系列 | 范围 | 说明 |
|---|---|---|
| 公制 M | M1 – M64 共 38 档粗牙 + 每档 1–2 个优选细牙 | ISO 261 / ISO 262 |
| 统一 UNC | #1 – 1-1/2 | ASME B1.1 |
| 统一 UNF | #0 – 1-1/2 | 含 10-32（微型气动阀常用） |
| 统一 UNEF | #12 – 1-1/2 | |
| 管螺纹 G | 1/16 – 4 | BSPP，平行，55° |
| 管螺纹 R | 1/16 – 4 | BSPT，锥 1:16，55° |
| NPT | 1/16 – 2 | ASME B1.20.1 表值 |
| NPTF | 1/16 – 2 | 干密封，基本尺寸同 NPT |

合计 168 条规格。另有「气动常用」视图，收录气动行业实际在用的 16 个端口螺纹：

`M5×0.8`、`M6×1`、`10-32 UNF`、`G1/8`、`G1/4`、`G3/8`、`G1/2`、
`R1/8`、`R1/4`、`R3/8`、`R1/2`、`NPT 1/16`、`1/8`、`1/4`、`3/8`、`1/2`

> 依据 SMC / Festo / PISCO 的接头端口规格，M5 与 10-32 UNF 属 ISO 16030 规定的小型气动端口。

---

## 二、界面

- **左侧**：`公制 M` / `气动常用` / `全部` 三个标签页；支持搜索（`M8`、`G1/4`、`NPT`、`10-32`）；「全部」页可按系列筛选。
- **右侧**：
  - ① **牙型剖面** —— 标注 P、牙顶宽 b、牙高 h、牙型角 α、d / d₂ / d₁，橙色虚线是内螺纹轮廓（外移约 9% 牙高示意间隙）。
  - ② **扫描切除刀口** —— SolidWorks 建模用：牙槽截面的槽口宽 w、槽深 h₃、槽底宽 b′、牙底圆角 R，两套方案（平底梯形 / 圆角牙底）并排对比，并给出螺旋线基准直径；图下附四步做法。
  - ③ **外螺纹侧视** —— 5 个牙距示意，标 P 与 d，锥/平行螺纹在右下角注明。
  - ④ **端视** —— d / d₂ / d₁ 三径同心圆。
  - 右侧参数表按「基本尺寸 / 加工参考 / 扫描切除刀口 / 管螺纹基准 / NPT 表值 / 来源」分组。
- **顶部**：mm / inch 全局切换；打印 / PDF（A4，只打当前规格）。
- **导出 SVG**：四张图合并成一个矢量文件，贴 Word / PPT 不失真。

---

## 三、数值口径（重要）

1. **全部是基本尺寸（basic），零公差。** 不含 6g/6H、2A/2B 等公差带。做配合件时另查公差表。
2. **d₁ 与 d₃ 不是一回事**，工具里分列：
   - `d₁` 内螺纹小径（基本值）= d − 1.082532P
   - `d₃` 外螺纹牙底（ISO 965-1 设计值）= d − 1.226869P
   - M6×1 为例：d₁ = 4.917，d₃ = 4.773，差 0.144 mm。**做螺母按 d₁，做螺栓牙底按 d₃。**
3. **底孔**是参考值：优先取标准表值；无表值时按 `d − P`（约 75% 啮合）估算，并给出按 0.1 mm 取整的就近钻头。
4. **NPT 不推导**：E1/E2/L1/L2/L4 直接取 ASME B1.20.1 表值（英寸）。NPT 的小径是按 0.8P 牙高推算的，参数表里已注明。
5. **55° 牙型**（G / R）：牙顶牙底是圆弧，`d₁` 为基本值，实际牙底比 60° 更饱满。
6. **刀口（②）按牙槽几何算**，不是独立数据：
   - 槽口宽 `w = P − b`（60° 螺纹即 0.875P）
   - 槽深 `h₃ = (d − d₃)/2`（60° 为 0.61343P，55° 为 0.64033P；NPT 取 0.8P 牙高）
   - 槽底宽 `b′ = w − 2·h₃·tan(α/2)`（60° 为 0.16667P）
   - 牙底圆角 `R`：与两侧牙侧相切、最低点落在 `d₃` 的圆弧，60° 即 `H/6 = 0.14434P`，55° 即 `0.13733P`（与 BS 84 的惠氏圆弧一致）；NPT 平底，不给圆角
   - 螺旋线基准直径 `= d − h₃ = (d + d₃)/2`：轮廓深度的中线落在螺旋线上，刀口顶边正好在大径、底边正好在 `d₃`

数据源：ISO 261 / ISO 262 / ISO 68-1 / ISO 965-1、ASME B1.1、ISO 228-1、ISO 7-1、ASME B1.20.1 / B1.20.3。

---

## 四、目录与构建

```
thread-params/
├── thread-params.html   ← 网页版交付物：单文件，双击即用（build.mjs 生成，勿手改）
├── index.html           ← 源模板（引用外部 css/js）
├── styles.css
├── data.js              ← 标准数据表（只存独立参数）
├── core.js              ← 牙型公式、四张图的轮廓采样
├── draw.js              ← 四张 SVG 工程图
├── app.js               ← 界面装配
├── build.mjs            ← 把上面五个文件内联成 thread-params.html
├── tests/
│   ├── verify.js        ← 212 项数值校验（对标准表 + 刀口几何自洽）
│   └── svg-smoke.js     ← 89 项出图冒烟测试（无浏览器，含坐标/文字越界检查）
├── desktop/             ← Electron 外壳：置顶小窗、记住位置、导出 PDF
│   ├── main.js          ← 主进程（窗口、单实例、打印）
│   ├── preload.js       ← 渲染进程桥接（contextIsolation）
│   ├── window-state.js  ← 窗口位置持久化
│   ├── stage.mjs        ← 把构建产物复制进 renderer/ 供打包
│   ├── smoke.js         ← 应用级冒烟（拉起真实窗口自检）
│   ├── test/            ← 窗口状态单元测试
│   └── package.json     ← 版本号唯一来源 + electron-builder 配置
├── .github/workflows/release.yml  ← 推 tag 自动：测试 → 构建 → 打包 → 发 Release
├── docs/screenshots/    ← README 用的界面截图
├── LICENSE              ← MIT
└── README.md
```

**改了源文件之后**（需要 Node，本机 v24）：

```powershell
node build.mjs          # 重新生成 thread-params.html
node tests/verify.js    # 数值校验，应全过
node tests/svg-smoke.js # 出图校验，应全过
```

只改 `thread-params.html` 而不动源文件，下次 build 会被覆盖——**改源，别改产物**。

---

## 五、已知限制

- 图是**示意比例**（剖面为径向局部放大），不是 1:1，不能拿来量。
- ② 刀口只针对**外螺纹**（螺栓 / 螺杆）。做螺母时轮廓是镜像（切削的是螺栓牙型），基准圆换成 `d₁`，牙顶宽也不同，别直接照抄。
- 锥螺纹（R / NPT）的刀口要沿锥面扫掠，图中尺寸按基准平面处的直径给；沿轴向直径按 1:16 变化。
- 不含螺纹长度、头型（内六角/外六角/盘头）、退刀槽、公差带。
- 不含梯形 Tr、锯齿、惠氏 BSW/BSF、ACME。
- 浏览器打印的 PDF 排版取决于浏览器的打印设置（建议 A4、默认边距、关闭页眉页脚）。

---

## 六、发版

版本号只有一个来源：`desktop/package.json` 的 `version`。

1. 改 `version`（例如 `1.1.0`），`node build.mjs` 后连同产物一起提交。
2. 打 tag 并推送：

   ```powershell
   git tag v1.1.0
   git push origin main --tags
   ```

3. GitHub Actions 自动执行：版本与 tag 一致性校验 → 构建 → 212 项数值校验 → 89 项出图冒烟 → 产物防漂移校验 → 打包 exe → 发布 Release（安装版 + 绿色版 + HTML）。

tag 必须是 `v` + `version`（`v1.1.0` 对应 `1.1.0`），不一致时 CI 直接失败，不会把错版的包装出去。

### 本地出包（不上传）

```powershell
node build.mjs
cd desktop
npm ci
npm run dist        # 产物在 desktop/dist/
```
