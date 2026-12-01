# 希尔达：黄昏的回声·归途 V5.0

> 2.5D 北欧水粉绘本箱庭解谜冒险游戏（极境箱庭重制版）

沿着一封雨夜折纸鹤急信，与希尔达、枝枝、大卫、芙丽达和阿尔弗一同穿行雨中特洛尔堡、幽林断桥、地下回流水泵、雾谷索道与北山巨型水钟塔，在 6 大章、47 处手绘风箱庭场景与 27 个微缩机关工作台中解开水钟异象，护送迷路的小石巨魔回家，直到破晓时分全员团聚。

- **在线试玩（GitHub Pages）**：https://kingbright.github.io/hilda-homeward/
- **个人 NAS 镜像**：https://games.hackerlife.fun:8443/hilda/

---

## V5.0 核心特性

### 1. PixiJS 8 WebGPU / WebGL2 与 6 层视差水粉绘本舞台
- 基于 **PixiJS 8**（优先 WebGPU，自动回退 WebGL2）构建 2.5D 绘本舞台，搭配 **6 层景深视差**、纸纹着墨着色器与平滑相机缩放/聚焦。
- 实时动态环境系统：细雨涟漪、雷暴闪光、蒸汽烟雾、萤光山雾、暖炉火光与破晓光束随剧情状态无缝演进。
- 支持导航网格（NavMesh）点击寻路、景深缩放与跨场景资产预加载。

### 2. 9 名高表现力角色微表情与环境微互动
收录全 9 名核心角色：**希尔达、枝枝、大卫、芙丽达、阿尔弗、乔安娜（妈妈）、小石巨魔、巨魔妈妈、沃夫**。
- 对话与舞台共享多情绪表情板、双向注视与口型/姿态反馈。
- 角色会自主响应环境事件：雷声惊颤、壁炉烤手打盹、雨中整围巾、靠近未解机关或素描点时触发气泡提示与微动作（如枝枝嗅探刨地、大卫紧抓背带、芙丽达翻阅手记）。

### 3. 6 大章 · 47 场景箱庭结构
| 章节 | 标题 | 场景数 | 机关数 | 核心篇章主题 |
| --- | --- | :---: | :---: | --- |
| 第一章 | 雨夜特洛尔堡与北门街区 | 6 | 4 | 折纸鹤急信、星象铜盘与雨夜北门 |
| 第二章 | 幽林断桥与精灵树根库 | 7 | 4 | 逆流溪水、峡谷飞钩、精灵邮局与双层树根库 |
| 第三章 | 地下回流水泵与旧水道迷宫 | 7 | 4 | 跨室联动水压、蒸汽泄压、滤网清理与巨闸重启 |
| 第四章 | 雾谷索道与石魔回声庇护所 | 8 | 5 | 铸铁砝码缆车、柔光提灯与五音石琴安抚幼魔 |
| 第五章 | 北山巨型水钟塔 | 9 | 5 | 五层垂直蒸汽巨构、行星齿轮组与三方共振重启 |
| 第六章 | 风暴屋顶营救与破晓归途 | 10 | 5 | 双锚绳索营救、摩斯光栅招引沃夫与破晓灯廊团聚 |
| **合计** | **全 6 章箱庭旅程** | **47** | **27** | 另含 **18 处风物素描手账** 与多段动态音景 |

### 4. 27 个微缩机关工作台
每个主线节点均配有独立的物理/机械互动工作台，涵盖：
- **光学与密码**：折纸透光、星象三环铜盘、提灯柔光调节、棱镜分光、摩斯光栅信标
- **水力与气动**：跨室水路管网、阀门互锁、蒸汽压力平衡、气动邮管分拣
- **精密机械**：行星差速齿轮、钟摆擒纵器、游标滑梯、棘轮绞盘、滑轮配重、铸铁砝码天平
- **声学与绳索**：五音石琴共振、音叉声波调谐、峡谷绳钩抛投、风暴双锚三角受力

### 5. 离线存档与无障碍体验
- **双层本地存档**：IndexedDB + LocalStorage 自动保存，支持章节直达与 JSON 存档导入/导出。
- **动态合成音景**：基于 Web Audio API 的实时章节配乐与机关音效，提供主音量、音乐、音效独立滑块与一键静音。
- **友好交互**：支持柔和动态（Reduced Motion）模式、键盘快捷键与热点高亮脉冲，所有谜题均可在静音状态下纯视觉解开。

---

## 操作指南

| 操作 | 键位 / 方式 |
| --- | --- |
| 移动与探索 | 点击场景地面移动，点击道具、人物或机关进行交互 |
| 显露可交互热点 | 按 `H`（触发 3 秒热点光晕脉冲） |
| 打开箱庭地图 / 快速移动 | 按 `M` |
| 打开素描手账与线索 | 按 `J` |
| 打开 / 收起背包抽屉 | 按 `I` |
| 切换聚焦观察镜头 | 按 `F` |
| 推进对话 / 关闭面板 / 暂停 | 点击对白栏或按 `Space` / `Enter`；按 `Esc` 暂停或返回 |

---

## 技术栈与项目结构

- **核心框架**：PixiJS 8 + React 19 + TypeScript 5 + Zustand 5 + Vite 6 + Vitest 3
- **运行要求**：Node.js 22+

```text
hilda-homeward/
├── public/assets/           # 角色立绘与表情板、6 章 47 场景绘本底图、道具与 UI 美术资源（WebP）
├── src/
│   ├── engine/
│   │   ├── pixi/            # PixiJS 8 舞台引擎、相机、粒子天气、水粉着色器、人偶与微反应
│   │   ├── nav/             # NavMesh 寻路
│   │   ├── audio/           # Web Audio 动态音景与机关音效合成器
│   │   └── save/            # IndexedDB / LocalStorage 存档与导出管理
│   ├── content/
│   │   ├── chapters/        # 第 1–6 章共 47 场景、27 机关、线索与 18 素描完整数据
│   │   ├── cast.ts          # 9 名角色档案、色板、表情裁切与环境互动规则
│   │   └── items.ts         # 道具目录与合成配方
│   ├── puzzles/             # 27 个微缩机关工作台与纯函数求解校验器
│   ├── state/               # Zustand 5 全局游戏状态机与类型定义
│   └── ui/                  # 箱庭地图、对话窗、背包抽屉、素描手账、暂停设置与标题页
├── tests/                   # Vitest 单元测试
├── tools/
│   ├── deploy-nas.sh        # NAS 零备份纯替换部署与线上验活脚本
│   └── art-pipeline/        # 美术提示词清单与 WebP 转换管线
├── deploy.sh                # 根目录一键部署入口
└── .github/workflows/       # GitHub Actions 质量门禁（quality.yml）与 Pages 自动发布（deploy-pages.yml）
```

---

## 本地开发、测试与部署

以下命令均基于本机绝对路径 `/Users/jinliang/workspace/hilda-homeward`，可直接复制执行：

```bash
# 1. 安装依赖
npm --prefix /Users/jinliang/workspace/hilda-homeward ci

# 2. 启动本地开发服务器（默认 http://127.0.0.1:5173）
npm --prefix /Users/jinliang/workspace/hilda-homeward run dev

# 3. 执行完整质量门禁（类型检查 + 单元测试 + Vite 生产构建）
npm --prefix /Users/jinliang/workspace/hilda-homeward run check

# 4. 仅运行单元测试或预览生产包
npm --prefix /Users/jinliang/workspace/hilda-homeward test
npm --prefix /Users/jinliang/workspace/hilda-homeward run preview
```

### 一键部署至个人 NAS

采用**零备份纯替换**原则：先本地运行 `npm run check`，再优先通过内网 SSH（回退公网 SSH）清理旧版遗留文件并以 `rsync -az --delete` 同步 `dist/` 至 `/var/www/games/hilda/` 与 `/volume1/web/games/hilda/`，最后使用 `curl --fail` 校验线上首页与关键构建资源返回 HTTP 200 且内容哈希精确一致。

```bash
# 默认一键执行：构建校验 + 同步部署 + 线上验活
/Users/jinliang/workspace/hilda-homeward/deploy.sh

# 仅演练同步变更（不写入远程文件）
/Users/jinliang/workspace/hilda-homeward/deploy.sh --dry-run

# 复用已通过校验的 dist/ 快速部署
/Users/jinliang/workspace/hilda-homeward/deploy.sh --skip-check
```

### GitHub Pages 自动发布

每次推送至 `main` 分支后，`.github/workflows/deploy-pages.yml` 会自动在 Node 22 环境执行 `npm ci && npm run check`，并将 `dist/` 构建产物通过 `actions/deploy-pages@v4` 发布至 https://kingbright.github.io/hilda-homeward/。

---

## 非官方同人说明

本项目为**非官方同人二创游戏**，仅供技术交流与同好免费试玩。

- 《Hilda（希尔达）》角色、名称与世界观版权归原作作者 **Luke Pearson** 及相关版权方所有。
- 本项目的剧情编排、对白文本、机关谜题代码、程序化合成音效及交互体验为独立创作，未包含任何官方动画视频片段或原声录音。
- 请勿将本项目用于任何商业发行或盈利用途。
