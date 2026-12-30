# UI 与 Figma 同步说明

## Web 控制台当前实现

`src/web` 锁定 `@eacsu/mina-ui@0.5.0-alpha.0`、`@eacsu/mina-audio@0.3.0-alpha.0` 和 `@eacsu/mina-charts@0.5.0-alpha.1`。`pnpm-workspace.yaml` 只对这三个版本放宽发布时间限制，升级后用 `pnpm install --frozen-lockfile` 验证锁文件。

设计源引用 [Mina UI · Audio · Charts 组件库](https://www.figma.com/design/PVKEeGAfwroDF1QWawAwCr) 的已发布实例。公共按钮、输入框和卡片保留业务组件外层，以延续原型链接、主题和文字覆盖。Figma 使用示例数据，交互行为以应用和测试为准。

- `main.tsx` 引入组件库样式。`WorkspaceTheme.tsx` 提供主题、浮层和通知，并同步页面配色及站点图标。主题偏好保存在 `audio-harness.theme`，默认白垣。右键主题按钮或聚焦后按 Shift+F10 可在跟随系统和手动选择之间切换。
- 业务样式使用 `src/web/src/styles/av.tokens.json` 与 `theme.css.ts`。白垣主背景为 `#F8F7F2`，次级表面为 `#EEECE5`，苍渊主背景为 `#080A0D`。两种主题共享布局与草稿状态。
- 固定选项通过 `ChoiceField` 组合 Mina 的 `Field` 和 `Select`，支持清空绑定和显示已失效的资源。模型与音色允许自由输入，保留基于 `Input` 的候选列表。多行编辑器通过 `Field` 关联标签、说明和校验错误。
- 画布使用 React Flow 与 ELK。桌面端节点属性停靠在画布旁，配置节点时仍可平移和缩放画布。宽度不超过 1100 px 时，工具侧栏和节点属性分别使用 `Drawer` 和 `Inspector`。
- 升级组件库后，在 `src/web` 运行 `pnpm lint`、`pnpm test` 和 `pnpm build`。检查弹窗内的下拉框，第一次按 Esc 应只收起选项，第二次按 Esc 才关闭弹窗并将焦点还给触发按钮。

## Figma 设计入口

[Audio Harness · UI](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC) 按业务模块维护设计源和演示。下表列出正式页面，另有一页白垣布局对照草稿。

| 页面 | 入口与内容 |
| --- | --- |
| [10 · 语音工作流](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=88-11767) | `/audio-workflows` 列表，`/audio-workflows/:id` 概览，查询参数 `tab` 可选 `build`、`access`、`test`、`history` |
| [20 · 语音智能体](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=88-11768) | `/voice-agents` 列表，`/voice-agents/new` 创建及 `/voice-agents/:id/:stage` 各阶段 |
| [30 · 推理引擎](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=19-62) | `/engines` 卡片目录，`/engines/:engineId` 详情及管理面板 |
| [40 · 智能体后端](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=88-11769) | `/agent-backends` 后端与连接配置 |
| [50 · 向量检索](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=177-573) | `/vectors` 空间、登记、检索和音频样本 |
| [60 · 接入与运行](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=88-11770) | `/runtime` 运行状态和接入信息 |
| [80 · 设计基础](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=19-61) | 双主题色板、字体、间距与控件对照 |
| [81 · 公共组件](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=88-11766) | 通用控件、应用导航、业务面板和状态 |
| [82 · 品牌标志](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=520-5514) | 项目标志与主题图标 |
| [90 · 移动端](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=177-574) | 窄屏布局和移动端组件，部分预览位于各业务页 |
| [99 · 分页与维护规则](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=0-1) | 按模块管理设计源和演示的约定 |

## 2026-12-29 · 推理引擎卡片目录

[同步版本](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?version-id=2438423628857967252) · [引擎卡片](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=691-25424) · [卡片操作](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=695-25070)

| 主题 | 桌面 | 窄屏 |
| --- | --- | --- |
| 白垣 | [桌面卡片](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=20-1370) | [窄屏卡片](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=543-9620) |
| 苍渊 | [桌面卡片](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=187-8558) | [窄屏卡片](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=546-12810) |

- 引擎目录沿用 Mina UI `ResourceCard` 的 332 × 196 比例。页签与卡片共用七类能力图标，正文显示能力、协议和地址，底部显示探测状态与延迟。停用或检测中隐藏旧延迟。
- 搜索、分类、状态和排序作用于整个目录。按 `CardGrid` 的实际列数及可容纳的完整排数分页。从详情返回保留筛选、页码和焦点。
- 点击卡片进入详情。右键或「⋯」可编辑、复检、查看引用、启停和删除。Figma 展示菜单和引用跳转，写入行为在 Web 控制台验证。

## 2026-12-29 · ASR 软提示词

[同步版本](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?version-id=2438407055111674843) · [引擎详情与操作](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=683-24952) · [ASR 高级设置](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=332-10009)

- 仅在 ASR 引擎详情提供软提示词目录。桌面和窄屏共用 Mina 的 `ResourceCard`、`SearchInput`、`Dropdown` 与 `ContextMenu`。卡片展示 ID、描述、加载状态和虚拟令牌数。详情可查看完整说明和已知引用。
- 上传和替换使用同一表单。替换时锁定 ID。删除弹窗展示调用影响及草稿、活动版本和智能体固定版本的引用，用户确认后才卸载。
- 主转写和说话人转写的默认值使用 `Select` 独立选择。测试使用已发布的工作流修订，智能体使用其固定版本。在线转写不展示这个选项。UxSpeech 可在编辑配置时关联管理地址。

## 2026-12-27 · 语音工作流与智能体卡片

[改版前版本](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?version-id=2433102928864543605) · [卡片版](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?version-id=2433091522525044185) · [公共资源卡片与筛选栏](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=657-10816)

| 资源 | 桌面白垣 / 苍渊 | 窄屏白垣 / 苍渊 | 点击后进入 |
| --- | --- | --- | --- |
| 语音工作流 | [白垣](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=20-2) / [苍渊](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=187-2578) | [白垣](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=545-16536) / [苍渊](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=545-16720) | 概览页，活动版本优先，未发布时显示草稿 |
| 语音智能体 | [白垣](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=20-314) / [苍渊](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=187-5024) | [白垣](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=659-18799) / [苍渊](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=659-18920) | 构建页，显示当前草稿 |

- 两页使用 Mina UI 的 `ResourceCard` 和 `CardGrid`。宽高比沿用 Mina 设计组件的 332 × 196。网格按可用宽度排成一至四列，多列间距 16 px，单列 12 px。名称最多两行，发布状态与更新时间分列卡片底部。页面宽度不超过 380 px 时搜索和排序分行。卡片仅显示名称、描述、发布状态和更新时间。未填写描述时留空。
- `SearchInput` 在本地匹配名称、Slug 和描述，默认按最近更新排序，可切换到名称升序。搜索无结果时可以清空条件。智能体首次创建引导只在资源列表为空时出现。
- 列表不再请求 `include_summary=true`。工作流拓扑与智能体绑定信息在详情页查看。
- 点击卡片进入工作流概览或智能体构建页。右键和 Shift+F10 打开 `ContextMenu`，右上角的更多操作使用 `Dropdown`，两者共用删除逻辑。Figma 的卡片链接到同主题示例详情，更多操作展示菜单，点击删除仅收起原型浮层。

## 历史记录 · 2026-12-27 推理引擎列表

[同步版本](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?version-id=2437725679496428329) · [桌面列表](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=20-1370) · [窄屏列表](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=546-12810)

- 能力筛选使用 Mina UI 的 `ViewSwitcher`，七类能力与列表行共用图标。空间不足时筛选项分行展示。
- 列表按视口内可容纳的完整行数分页。页脚用 Mina 的 `Button` 和 `Select` 提供上一页、直接跳页和下一页。仅一页时隐藏翻页控件。
- 搜索、筛选与排序作用于完整引擎目录，变更时回到首页。从详情返回保留原页和筛选条件。Figma 展示第一页，实际每页数量随可用高度调整。

## 2026-12-27 · 引擎、音频与运行面板

- [引擎登记](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=546-14841) 支持 UxSpeech gRPC 和 AHA Realtime WebSocket。[ASR 高级设置](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=332-10009) 可指定节点默认软提示词名称。编排页仅在需要向量空间的配置中读取相关资源。
- [工作流测试](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=428-15352) 和 [智能体测试](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=98-6859) 使用 `Select` 与 `EventLog`。开启 AHA v1 后可继承、指定或清除软提示词，见[会话软提示词](realtime-api/aha-v1.md#会话软提示词)。
- [向量空间音频样本](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=367-6959) 引用 Mina Audio 的 `AudioPlayer` 与 `AudioPreview`。[运行容量表](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=428-23493) 引用 Mina Charts 的 `ColumnTable`。

## 2026-12-15 · Mina UI 同步

[同步前版本](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?version-id=2429043730026990472) · [同步后版本](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?version-id=2433085534251532767)

- [公共控件](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=125-330) 保留现有组件 ID，更新主次按钮、输入框、选择框、图标按钮和主题切换共 39 个变体。白垣的主背景和次级表面继续引用原色 `paleStone` 和 `ivory`。13 个语义色已映射至组件库的 CSS 变量。选择框使用新增的 `color/inputBorder` 和 `color/inputBorderFocus`，各自引用两套主题的原色。
- [应用导航](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=103-370) 的 12 个变体沿用原有入口。桌面链接间距为 24 px，宽度不超过 900 px 时由当前入口打开导航抽屉。白垣显示太阳，苍渊显示月亮。跟随系统的状态及键盘切换可在应用中验证。
- [新建工作流](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=101-5953) 使用 560 px 弹窗，模板引用 Select 主组件。白垣和苍渊的创建动作已对齐到新按钮位置。[窄屏列表](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=545-16536) 将标题和新建操作放在同一行，列表保留名称、Slug 和更多操作。
- [工作流](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=623-8123) 和 [语音智能体](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=623-12253) 的放弃更改提示同步到 420 px 的 ConfirmDialog。两处都保留了继续编辑和确认放弃的原型动作。
- 其他业务画面通过公共实例继承本次更新。图节点、音频控件、业务数据和独立草稿沿用各自的设计源。

前端检查通过 `pnpm lint`、`pnpm build` 和 18 个测试文件中的 240 项测试。Chromium 使用模拟 API 检查了 18 个路由在 390、768、1280、1440 px 下的双主题布局，并检查了弹窗焦点、嵌套选择框和画布缩放。真实麦克风和推理会话未覆盖。

## 语音工作流设计源

[当前正式画面](https://www.figma.com/design/qBnI3bpm5ULOfoy2ZZrJIC?node-id=428-12739) 包含列表、概览、构建、接入、测试和历史。以下编号用于在设计文件中定位主组件及对应预览。

| 画面 | 白垣设计源 | 苍渊设计源或实例 |
| --- | --- | --- |
| 列表 | 428:16450 | 428:16608 |
| 概览 | 563:5965 | 563:7756 |
| 构建 | 428:12995 | 428:14431 |
| 接入 | 428:15773 | 428:15959 |
| 测试 | 428:15352 | 428:15570 |
| 历史 | 428:16133 | 428:16293 |

- 工作流名称与构建、接入、测试、历史统一放在顶部阶段导航；左侧节点目录、对象上下文与底部保存状态分别承接对应任务。
- 构建页采用流程画布工具栏、底部类型图例与测试控制台入口，保留完整画布、缩放、自动排列、节点搜索、模板、校验和节点参数编辑。
- 工作流图按真实草稿展示全部节点、端口和连接，不固定为设计示例中的 6 / 12 个节点。ASR 属性仅显示接口实际支持的字段，不为设计样例增加尚无契约的识别语言或输出模式参数。
- 端口、连线和图例共享新版 Figma 类型家族配色，独立于品牌与业务状态色；品牌原始色板不变，产品背景与次级表面按当前 Figma 语义色同步。图标直接复用本轮设计导出的本地 SVG。
- 接入页改为连续的发布与端点列表；测试页集中呈现转写、运行诊断和协议事件。未发布、保存失败、版本冲突及真实测试错误继续使用已有恢复路径。
- 历史页展示真实版本、引擎快照和发布时间。当前历史接口没有原始草稿修订字段，不能将发布版本号当作草稿修订号；缺失发布时间显示「—」。恢复为草稿前需要保存当前修改。

## 变量、组件与维护方式

- Figma Semantic 集合为 `VariableCollectionId:19:82`，白垣模式为 `19:9`，苍渊模式为 `19:10`。双主题预览沿用各自的显式模式，公共控件通过语义变量继承主题。
- 正文 14 px，常规／紧凑控件高 40／32 px，控件、卡片和弹窗的圆角分别为 6、8 和 12 px，间距按 8 px 基准组织。字体为 Inter、Noto Sans SC、Cousine。白垣主按钮为墨骨／石素，苍渊为初光／深渊。
- 组件库统一维护 Primary `19:134`、Secondary `19:151`、Input `19:172`、Status `19:175`、AppHeader `103:370`、DirectLink `49:10321`、QuickView `52:14403`、Editor `104:167`、Details `104:207`、Catalog `104:198`，并保留图节点与业务状态组件。
- 业务布局修改对应业务页的设计源，复用控件修改组件库，主题修改变量。演示实例只承载示例数据及必要的原型连接；不得以解绑实例、复制整屏或新增版本页代替同步。
- 每次变更先确认受影响节点，再按业务区域读取和修改；保留已有节点 ID。检查业务预览、浮层和窄屏布局，核对组件引用、同页跳转、画布重叠及长文本。
- 所有画面由可编辑文字、自动布局、组件实例与矢量组成，不使用整页截图铺底。Figma 原型演示代表性流程，保存与请求结果为示例；实际生命周期以应用接口和测试为准。本项目没有自动将代码推送到 Figma 的同步服务。

## 历史记录 · 推理引擎列表与诊断

以下保留 2026-10-01 的布局和验证数据。文件重新分页后，原型节点编号和密度记录仅供追溯。当前入口见上方的 Figma 设计入口。

### 密度与操作

`pages/EngineConsolePage.tsx` 和 `features/engines/console.css.ts` 负责引擎页本次调整，共享顶部导航与其他业务页不受影响。

- 引擎页顶部留白为 24 px；标题保留说明，移除装饰眉题。刷新、复检全部已启用引擎、注册引擎常显。
- 健康统计使用按内容宽度排列的 32 px 筛选按钮，数量不可用时显示「—」。异常数量大于零时才显示警示图标与加粗计数；选中项有背景和底部指示。
- 搜索、能力、排序与结果数量合并为列表工具栏，搜索宽度在可用空间内为 320–480 px。能力和排序使用紧凑固定宽度，不另设重复的状态下拉框。
- 桌面内容上限 1120 px，表头 32 px、普通行 64 px。名称占 24%，能力／状态／时间／操作列为 96／96／176／120 px，地址使用剩余空间。长名称和诊断消息可以增高。
- 编辑和复检保持一次点击可达，使用常显轻量文字按钮；名称打开详情。地址在表格内省略溢出内容，在详情中完整显示。
- 默认显示全部、按创建顺序排列。复检不自动重置筛选或改变排序。每页 50 条，接口分页读取完整目录后再执行搜索、筛选与统计；读取失败保留旧目录并暂停统计。
- ≤900 px 保留紧凑列表与全宽抽屉；≤600 px 搜索独占一行。窄屏操作目标为 40 px，保留名称、能力、状态和操作，地址与探测时间可进入详情查看。

### Figma 对应与示例交互

- 桌面设计源 `98:4800`、业务预览 `20:1370`、全局演示 `110:2717`；窄屏设计源 `100:7159`、预览 `68:13178`。设计源内有 19 条示例：健康 12、异常 4、停用 3。
- 状态筛选共用 Prototype 集合中的 `engineFilter/*` 变量，切换行可见性、选中指示和结果计数；零结果有清空筛选入口。
- 异常筛选中的 ASR-8 提供编辑和复检示例。全局演示中的编辑、复检中、复检失败浮层为 `145:5412`、`145:5488`、`145:5565`；本业务演示对应 `145:14217`、`145:14293`、`145:14370`。这些浮层引用现有面板组件，使用 ASR-8 的名称、Slug、地址和异常诊断信息。
- 原有注册、ASR-1 编辑、详情、引用阻断、模型／音色目录、保存失败与恢复示例继续通过共享面板呈现。原型搜索框和部分目录操作仅表达布局，不替代实际应用的完整数据交互。

### 保留的真实行为

注册与编辑继续通过 `EngineEditor` 执行字段校验、只 PATCH 变化项、未保存修改保护及失败保留；保存并复检失败不会撤销已保存配置。`EngineDetails` 按需读取诊断、引用、模型及音色目录，停用和删除前重新检查引用。单引擎操作按 ID 加锁，全量复检期间禁止配置写入。

快捷查看继续复用 `getEngine`／`probeEngine`，复检后重新读取资产；检查器、草稿和画布位置保持。模态支持键盘焦点管理和关闭后返回触发器。前端和本次调整均不显式加载 `.env`。

## 验证记录（2026-10-01）

本轮使用浏览器接口拦截提供 19 条混合状态记录，未写入真实服务，也未连接真实推理引擎。以下高度为浏览器 CSS 视口、100% 缩放；首屏计数只统计无诊断消息展开时完整可见的普通记录。

| 视口 | 首条数据顶部 | 普通行高 | 完整可见记录 |
| --- | --- | --- | --- |
| 1920 × 960 | 296.3 px | 64 px | 10 |
| 1440 × 900 | 296.3 px | 64 px | 9 |
| 1024 × 768 | 352.3 px | 64 px | 6 |
| 901 × 768 | 352.3 px | 64 px | 6 |
| 390 × 844 | 400.8 px | 148.5 px（窄屏） | 2 |

- Chromium 验证 1920×960、1440×900、1024×768、901×768、390×844、320×700，以及等效 200% 缩放的 960×480 CSS 视口，两主题共 14 组；无页面横向溢出。验证异常筛选、组合搜索／能力筛选、零结果恢复、直接编辑、Esc 关闭、焦点返回与停用复检禁用。
- 两主题另验证名称排序、长名称、长地址、旧探测时间、详情、复检失败与重试、全部复检、目录读取失败时旧数据与统计暂停，以及重新加载恢复。
- 新增混合状态筛选回归测试；引擎页 37 项测试通过。`pnpm --dir src/web test` 全量 16 个文件、172 项测试通过；`pnpm --dir src/web lint` 和 `pnpm --dir src/web build` 通过。构建保留既有 ELK 异步包超过 500 kB 的提示。
- Figma 核对桌面、窄屏、苍渊异常筛选和 ASR-8 诊断面板截图；受影响业务页及全局演示均无重叠、分区越界、失效引用或无效跳转；全局演示的 15 个主画面全部可达，保留 4 个流程入口。

旧迁移、顶部导航和快捷查看的历史验证记录保存在 Git 历史中。
